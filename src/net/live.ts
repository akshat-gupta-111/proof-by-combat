import type { PlaceId } from '../meta/places';
import type { Checkpoint } from '../sim/fight';
import { ROSTER, type FighterId, type Input, type Mods } from '../sim/types';
import { describe, helpers, introduce } from './meet';
import { pack, unpack } from './protocol';

/**
 * Watching a match live. No picture is sent: a fight follows from its buttons alone, so viewers get those, a few bytes a second,
 * and play the same fight on their own computer, about half a second later. Whoever comes late gets the buttons so far and
 * runs through them. The player's browser sends straight to each viewer; `/api/meet` only introduces them.
 */
export interface Spec { a: FighterId; b: FighterId; c: FighterId | ''; d: FighterId | ''; place: PlaceId; sky: number; mods: Mods; at: Checkpoint | null; gold: boolean; aura: number; two: boolean }
export type LiveMsg =
  | { t: 'match'; s: Spec; /** the player's rules (`__RULES__`) */ v?: string }
  /** both players' buttons, as pairs: value, and for how many ticks in a row */
  | { t: 'in'; r: number[] }
  | { t: 'sum'; n: number; h: number }
  | { t: 'pause'; on: boolean }
  /** no fight right now; and the player has left */
  | { t: 'idle' } | { t: 'bye' };

export const SEATS = 12;
const POLL = 4000, FLUSH = 150, CHUNK = 1200, MAX_TICKS = 100_000, IDLE_LIMIT = 15 * 60_000, both = (a: number, b: number) => a | (b << 11);
/** the final boss's own moves, which never occur between two players: one more bit each */
const extra = (b: Input): number => (b.grab ? 1 << 22 : 0) | (b.giant ? 1 << 23 : 0);
const int = (v: unknown, max: number, min = 0): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const num = (v: unknown, a: number, b: number): v is number => typeof v === 'number' && v >= a && v <= b;
const who = (v: unknown): v is FighterId => ROSTER.includes(v as FighterId);

function tidyAt(v: unknown): Checkpoint | null {
  const c = v as Checkpoint | null; if (!c || !int(c.round, 3, 1) || !Array.isArray(c.spirit) || c.spirit.length !== 2 || !c.spirit.every((q) => num(q, 0, 100)) || !Array.isArray(c.who) || c.who.length !== 2) return null;
  if (!c.who.every((w) => w && int(w.wins, 1) && num(w.ult, 0, 100) && num(w.energy, 0, 100))) return null;
  return { round: c.round, spirit: [c.spirit[0], c.spirit[1]], who: c.who.map((w) => ({ wins: w.wins, ult: w.ult, energy: w.energy, special: w.special === true, called: w.called === true })) as Checkpoint['who'] };
}
/** Messages come from another computer: only what is expected passes, rebuilt field by field. */
export function parseLive(raw: string): LiveMsg | null {
  let d: Record<string, unknown>; try { d = JSON.parse(raw); } catch { return null; } if (!d || typeof d !== 'object') return null;
  switch (d.t) {
    case 'match': {
      const s = d.s as Spec, m = s?.mods; if (!s || !who(s.a) || !who(s.b) || !(s.c === '' || who(s.c)) || !(s.d === '' || who(s.d)) || !who(s.place) || !int(s.sky, 6) || !int(s.aura, 5)) return null;
      if (!m || ![m.gravity, m.energy, m.damage, m.clocks, m.edge].every((q) => num(q, 0.05, 20))) return null; const at = s.at === null ? null : tidyAt(s.at); if (s.at !== null && !at) return null;
      // `Required`, so that a new modifier cannot be forgotten here
      const mods: Required<Mods> = { gravity: m.gravity, energy: m.energy, damage: m.damage, clocks: m.clocks, edge: m.edge, boss: m.boss === true, home: who(m.home) ? m.home : null, shared: m.shared === true, talk: m.talk === true };
      return { t: 'match', v: typeof d.v === 'string' ? d.v : undefined, s: { a: s.a, b: s.b, c: s.c, d: s.d, place: s.place, sky: s.sky, aura: s.aura, gold: s.gold === true, two: s.two === true, at, mods } };
    }
    case 'in': { const r = d.r; return Array.isArray(r) && r.length % 2 === 0 && r.length <= CHUNK * 2 && r.every((q, i) => (i % 2 ? int(q, MAX_TICKS, 1) : int(q, (1 << 24) - 1))) ? { t: 'in', r: r as number[] } : null; }
    case 'sum': return int(d.n, MAX_TICKS) && int(d.h, 0xffffffff, -0xffffffff) ? { t: 'sum', n: d.n, h: d.h } : null;
    case 'pause': return { t: 'pause', on: d.on === true };
    case 'idle': case 'bye': return { t: d.t };
    default: return null;
  }
}

/** Everything pressed in a match so far. Kept for every fight, so that it can be shared at any moment. */
export class Tape {
  spec: Spec | null = null; private runs: number[] = []; private fresh: number[] = [];
  begin(s: Spec): void { this.spec = s; this.runs = []; this.fresh = []; }
  clear(): void { this.spec = null; this.runs = []; this.fresh = []; }
  press(a: Input, b: Input): void { this.add(pack(a), pack(b), extra(b)); }
  add(a: number, b: number, more = 0): void { if (!this.spec) return; const v = both(a, b) | more; for (const r of [this.runs, this.fresh]) if (r.length && r[r.length - 2] === v) r[r.length - 1]++; else r.push(v, 1); }
  /** what was added since the last call */
  take(): number[] { const r = this.fresh; this.fresh = []; return r; }
  /** all of it, in parts of a size that a data channel carries */
  *all(): Generator<number[]> { for (let i = 0; i < this.runs.length; i += CHUNK) yield this.runs.slice(i, i + CHUNK); }
}

/** The player's end: remembers the match, and once a link exists sends it to everybody who opened it. */
export class Broadcast {
  /** the link's code, empty while nothing is shared */
  code = ''; private key = ''; private tape = new Tape(); private seats = new Map<RTCDataChannel, RTCPeerConnection>(); private timer = 0; private n = 0; private sent = 0; private used = 0; private held = false; private opening: Promise<boolean> | null = null;
  constructor(private changed: () => void) { addEventListener('pagehide', () => this.stop(true)); }
  get on(): boolean { return this.code !== ''; }
  get viewers(): number { return this.seats.size; }
  get link(): string { return `${location.origin}/?watch=${this.code}`; }

  /* the match, whether shared or not */
  begin(s: Spec): void { this.flush(); this.held = false; this.tape.begin(s); this.used = performance.now(); this.tell({ t: 'match', s, v: __RULES__ }); }
  add(a: number, b: number): void { this.tape.add(a, b); }
  press(a: Input, b: Input): void { this.tape.press(a, b); }
  sum(n: number, h: number): void { if (this.seats.size && n % 300 === 0) { this.flush(); this.tell({ t: 'sum', n, h }); } }
  pause(on: boolean): void { this.held = on; this.flush(); this.tell({ t: 'pause', on }); }
  idle(): void { if (!this.tape.spec) return; this.flush(); this.tape.clear(); this.tell({ t: 'idle' }); }
  /** call once per drawn frame */
  pulse(now: number): void { if (now - this.sent > FLUSH) { this.sent = now; this.flush(); } }
  private flush(): void { const r = this.tape.take(); if (this.seats.size) for (let i = 0; i < r.length; i += CHUNK) this.tell({ t: 'in', r: r.slice(i, i + CHUNK) }); }
  private tell(m: LiveMsg): void { if (!this.seats.size) return; const s = JSON.stringify(m); for (const dc of this.seats.keys()) if (dc.readyState === 'open') dc.send(s); }

  /** Open the doors. False when the matching service cannot be reached. */
  open(): Promise<boolean> {
    if (this.on) return Promise.resolve(true);
    return (this.opening ??= (async () => { try { const r = await introduce({ do: 'stage' }); if (!r.code || !r.key) return false; this.code = r.code; this.key = r.key; this.used = performance.now(); this.n = 0; void this.doors(); this.changed(); return true; } catch { return false; } finally { this.opening = null; } })());
  }
  stop(leaving = false): void {
    if (!this.on) return; this.tell({ t: 'bye' }); const body = { do: 'unstage', code: this.code, key: this.key }; this.code = ''; clearTimeout(this.timer);
    if (leaving) navigator.sendBeacon('/api/meet', JSON.stringify(body)); else void introduce(body).catch(() => {});
    const pcs = [...this.seats.values()]; this.seats.clear(); setTimeout(() => pcs.forEach((p) => p.close()), 500); if (!leaving) this.changed();
  }
  /** let in whoever knocked. Nobody watching and nothing played for a while: close by ourselves. */
  private async doors(): Promise<void> {
    const code = this.code; if (!code) return; if (this.tape.spec || this.seats.size) this.used = performance.now(); if (performance.now() - this.used > IDLE_LIMIT) { this.stop(); return; }
    try { const r = await introduce({ do: 'doors', code, key: this.key, keep: this.n++ % 5 === 0 }); if (code !== this.code) return; if (r.gone) { this.stop(); return; } for (const k of r.in ?? []) void this.admit(k.id, k.sdp); } catch { /* try again */ }
    clearTimeout(this.timer); if (code === this.code) this.timer = window.setTimeout(() => void this.doors(), POLL);
  }
  private coming = 0;
  private async admit(id: string, sdp: string): Promise<void> {
    const back = { do: 'admit', code: this.code, key: this.key, id }; if (this.seats.size + this.coming >= SEATS) { void introduce({ ...back, full: true }).catch(() => {}); return; }
    this.coming++; const pc = new RTCPeerConnection({ iceServers: await helpers() }); let lost = 0, open = false;
    const dc = pc.createDataChannel('watch', { negotiated: true, id: 0 }), wait = window.setTimeout(() => leave(), 20_000);
    const leave = () => { clearTimeout(wait); clearTimeout(lost); if (!open) { open = true; this.coming--; } pc.close(); if (this.seats.delete(dc)) this.changed(); };
    dc.onopen = () => {
      if (open) return; open = true; this.coming--; clearTimeout(wait); if (!this.on) { pc.close(); return; }
      // the others first get what is new, so that the whole tape fits exactly before whatever comes next
      this.flush(); const say = (m: LiveMsg) => dc.send(JSON.stringify(m)); if (this.tape.spec) { say({ t: 'match', s: this.tape.spec, v: __RULES__ }); for (const r of this.tape.all()) say({ t: 'in', r }); if (this.held) say({ t: 'pause', on: true }); } else say({ t: 'idle' });
      this.seats.set(dc, pc); this.changed();
    };
    dc.onclose = leave; pc.onconnectionstatechange = () => { clearTimeout(lost); if (pc.connectionState === 'failed') leave(); else if (pc.connectionState === 'disconnected') lost = window.setTimeout(leave, 8000); };
    try { await pc.setRemoteDescription({ type: 'offer', sdp }); await introduce({ ...back, sdp: await describe(pc) }); } catch { leave(); }
  }
}

export interface Seat {
  match(s: Spec): void;
  /** no fight at the moment */
  idle(): void;
  /** it is over for good, or could not be reached */
  end(why: 'left' | 'missing' | 'full' | 'blocked' | 'version'): void;
}
/** The viewer's end: buttons come in, `next()` hands them out one tick at a time. */
export class Viewer {
  paused = false; private runs: number[] = []; private at = 0; /** ticks received and not yet played */ behind = 0; private sums = new Map<number, number>();
  private pc: RTCPeerConnection | null = null; private closed = false; private seen = false;
  constructor(readonly code: string, private on: Seat) {}

  take(m: LiveMsg): void {
    switch (m.t) {
      case 'match': this.runs = []; this.at = this.behind = 0; this.sums.clear(); this.paused = false; this.on.match(m.s); break;
      case 'in': for (let i = 0; i < m.r.length; i += 2) if (this.behind + m.r[i + 1] <= MAX_TICKS) { this.runs.push(m.r[i], m.r[i + 1]); this.behind += m.r[i + 1]; } break;
      case 'sum': this.sums.set(m.n, m.h); break;
      case 'pause': this.paused = m.on; break;
      case 'idle': this.on.idle(); break;
      case 'bye': this.finish('left'); break;
    }
  }
  next(): [Input, Input] | null {
    if (!this.behind) return null; const v = this.runs[this.at]; this.behind--; if (!--this.runs[this.at + 1]) { this.at += 2; if (this.at > 4000) { this.runs.splice(0, this.at); this.at = 0; } } const b = unpack((v >> 11) & 2047); if (v & (1 << 22)) b.grab = true; if (v & (1 << 23)) b.giant = true; return [unpack(v & 2047), b];
  }
  /** Does our fight still match theirs after tick `n`? Only looks when they told us. */
  agrees(n: number, hash: () => number): boolean { const h = this.sums.get(n); if (h === undefined) return true; this.sums.delete(n); return h === hash(); }

  close(): void { this.closed = true; this.pc?.close(); this.pc = null; }
  private finish(why: 'left' | 'missing' | 'full' | 'blocked' | 'version'): void { if (this.closed) return; this.close(); this.on.end(why); }
  /** knock, wait for the answer, connect. A dropped line is tried again; the match is then sent from its start. */
  async connect(): Promise<void> {
    const pc = (this.pc = new RTCPeerConnection({ iceServers: await helpers() })), mine = () => !this.closed && this.pc === pc; let up = false, lost = 0;
    const dc = pc.createDataChannel('watch', { negotiated: true, id: 0 }), again = () => { clearTimeout(lost); if (!mine()) return; this.pc = null; pc.close(); if (up) void this.connect(); else this.finish(this.seen ? 'left' : 'blocked'); };
    const wait = window.setTimeout(again, 30_000);
    dc.onopen = () => { up = this.seen = true; clearTimeout(wait); }; dc.onmessage = (e) => { if (!mine() || typeof e.data !== 'string' || e.data.length > 60_000) return; const m = parseLive(e.data); if (m?.t === 'match' && m.v !== __RULES__) this.finish('version'); else if (m) this.take(m); };
    dc.onclose = again; pc.onconnectionstatechange = () => { clearTimeout(lost); if (pc.connectionState === 'failed') again(); else if (pc.connectionState === 'disconnected') lost = window.setTimeout(again, 6000); };
    try {
      const sdp = await describe(pc), k = await introduce({ do: 'knock', code: this.code, sdp }); if (!mine()) return; if (!k.id) { this.finish(k.no === 'full' ? 'full' : this.seen ? 'left' : 'missing'); return; }
      for (let i = 0; i < 16; i++) {
        await new Promise((r) => setTimeout(r, 1500)); if (!mine()) return; const r = await introduce({ do: 'seat', code: this.code, id: k.id }); if (!mine()) return;
        if (r.no) { this.finish('full'); return; } if (r.sdp) { await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp }); return; }
      }
      again();
    } catch { again(); }
  }
}
