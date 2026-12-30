import type { Fight, Snapshot } from '../sim/fight';
import type { GameEvent, Input, Side } from '../sim/types';
import { checksum, pack, unpack, type Controls } from './protocol';

/** How many ticks the fight may run ahead of the other player's last known controls (a quarter of a second, enough for the other side of the world with a hiccup on top). Beyond that it waits. */
export const WINDOW = 15;
const IDLE = pack({ move: 0, guard: false }), HELD = 7;
/** What decides a match is shown only once it is certain. Everything else is shown at once, on the best guess. */
const CERTAIN: ReadonlySet<GameEvent['type']> = new Set(['round', 'fight', 'ko', 'over', 'scene', 'sceneGo', 'sceneEnd', 'clash', 'clashEnd', 'home']);

/** Our own controls act this many ticks after they are pressed: one more on a long line, which means fewer corrections.
 *  Never more than two: late buttons are felt at once, a corrected rival hardly. */
export const delayFor = (ping: number): number => (ping < 90 ? 1 : 2);

export interface Hooks { read(): Input; show(e: GameEvent): void; /** remember the positions before a step, for drawing between two */ snap(): void }

/**
 * Rollback, as in Street Fighter 6 and Tekken 8. Both computers run the same deterministic fight and exchange only controls.
 * Our own buttons act at once. The other player's are guessed: they keep walking or guarding as before and press nothing new.
 * When their real controls arrive and differ, the fight goes back to that tick and is played again up to now, within one frame.
 */
export class Rollback {
  /** both players' controls for a tick that can no longer change, side 0 first; for viewers */
  tape: (a: number, b: number) => void = () => {};
  /** the next tick to play */
  tick = 0;
  /** how far a correction moved each fighter on screen; the picture lets it fade instead of jumping */
  readonly slip: [number, number, number, number] = [0, 0, 0, 0];
  /** for the tests and the connection display: corrections made, and ticks played again */
  corrections = 0; replayed = 0;
  private mine = new Map<number, number>(); private theirs = new Map<number, number>(); private used = new Map<number, number>();
  private snaps = new Map<number, Snapshot>(); private later = new Map<number, GameEvent[]>();
  private shown: { n: number; key: string }[] = []; private pool: { n: number; key: string }[] = [];
  /** ticks of ours written, ticks of ours they have, ticks of theirs we have, and ticks that can no longer change */
  private wrote = 0; private acked = 0; private have = 0; private final = 0; private wrong = Infinity;
  private lead = 0; private theirLead = 0; private owes = false; private quiet = 0;

  constructor(private side: Side, private delay: number, private send: (c: Controls) => void, private agreed: (n: number, h: number) => void) { while (this.wrote < delay) this.mine.set(this.wrote++, IDLE); }

  receive(c: Controls): void {
    if (c.v.length) this.owes = true;
    for (let i = 0; i < c.v.length; i++) {
      const t = c.n + i; if (t < this.have) continue; if (t > this.have || t > this.tick + 4 * WINDOW) break;
      this.theirs.set(t, c.v[i]); this.have++; if (t < this.tick && this.used.get(t) !== c.v[i]) this.wrong = Math.min(this.wrong, t);
    }
    this.acked = Math.max(this.acked, Math.min(c.a, this.wrote)); this.lead += (this.tick - c.f - this.lead) * 0.1; this.theirLead = c.d;
  }

  /** Correct the past if needed, then play one tick. False while the other computer is too far behind to go on. */
  frame(f: Fight, h: Hooks): boolean {
    if (this.wrong < this.tick) this.correct(f, h);
    this.settle(f, h);
    if (this.tick - this.have >= WINDOW) { h.snap(); return false; }
    if (this.wrote <= this.tick + this.delay) this.mine.set(this.wrote++, pack(h.read()));
    h.snap(); this.play(f, this.tick++, h); this.settle(f, h); this.post(); return true;
  }
  /** Call once per drawn frame, also after the match: controls are sent again until they are known to have arrived. */
  pulse(): void { if ((this.owes || this.acked < this.wrote) && ++this.quiet >= 3) this.post(); }
  /** the match has ended, on controls that both players really gave */
  over = false;
  /** Speed of our clock. Whoever is ahead slows down a little, so that both players share the guessing equally. */
  get pace(): number { return Math.min(1.05, Math.max(0.94, 1 - (this.lead - this.theirLead) * 0.01)); }

  private post(): void {
    const v: number[] = []; for (let t = this.acked; t < this.wrote && v.length < 60; t++) v.push(this.mine.get(t)!);
    this.quiet = 0; this.owes = false; this.send({ n: this.acked, v, a: this.have, f: this.tick, d: Math.round(this.lead) });
  }
  private guess(t: number): number { return this.theirs.get(t) ?? (this.have ? this.theirs.get(this.have - 1)! & HELD : IDLE); }
  private play(f: Fight, t: number, h: Hooks): void {
    this.snaps.set(t, f.save()); const a = this.mine.get(t)!, b = this.guess(t); this.used.set(t, b);
    if (this.side === 0) f.step(unpack(a), unpack(b)); else f.step(unpack(b), unpack(a));
    const wait: GameEvent[] = []; for (const e of f.drain()) if (CERTAIN.has(e.type)) wait.push(e); else this.tell(e, t, h); this.later.set(t, wait);
  }
  /** an effect that was already shown is not shown twice, even if the correction moved it by a few ticks */
  private tell(e: GameEvent, t: number, h: Hooks): void {
    const o = e as { side?: number; owner?: number; law?: string; kind?: string; key?: string; id?: string }, key = [e.type, o.side ?? o.owner, o.law ?? o.kind ?? o.key ?? o.id].join();
    const i = this.pool.findIndex((p) => p.key === key && Math.abs(p.n - t) <= WINDOW + 2); this.shown.push({ n: t, key }); if (i >= 0) this.pool.splice(i, 1); else h.show(e);
  }
  private correct(f: Fight, h: Hooks): void {
    const from = this.wrong, was = f.fighters.map((p) => [p.x, p.y]); this.wrong = Infinity; this.corrections++; this.replayed += this.tick - from;
    this.pool.push(...this.shown.filter((s) => s.n >= from)); this.shown = this.shown.filter((s) => s.n < from);
    f.load(this.snaps.get(from)!); for (let t = from; t < this.tick; t++) this.play(f, t, h);
    f.fighters.forEach((p, i) => { const dx = was[i][0] - p.x, dy = was[i][1] - p.y; if (Math.abs(dx) < 1.6) this.slip[i * 2] += dx; if (Math.abs(dy) < 1.6) this.slip[i * 2 + 1] += dy; });
  }
  /** ticks for which both players' controls are known are final: tell what waited for that, and compare notes once a second */
  private settle(f: Fight, h: Hooks): void {
    const end = Math.min(this.have, this.tick); if (this.wrong < end) return;
    for (; this.final < end; this.final++) {
      const t = this.final, s = t + 1 === this.tick ? f : this.snaps.get(t + 1)!; if (!this.over) { const a = this.mine.get(t)!, b = this.theirs.get(t)!; if (this.side === 0) this.tape(a, b); else this.tape(b, a); } if (s.phase === 'over') this.over = true; for (const e of this.later.get(t) ?? []) h.show(e);
      if ((t + 1) % 60 === 0) this.agreed(t + 1, checksum(s));
      this.later.delete(t); this.used.delete(t); this.snaps.delete(t); this.theirs.delete(t - 1);
    }
    for (const t of this.mine.keys()) { if (t >= Math.min(this.acked, this.final)) break; this.mine.delete(t); }
    while (this.shown.length && this.shown[0].n < this.tick - 2 * WINDOW) this.shown.shift(); while (this.pool.length && this.pool[0].n < this.tick - 2 * WINDOW) this.pool.shift();
  }
}
