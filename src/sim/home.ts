import type { Fight } from './fight';
import type { Fighter, FighterId, Side } from './types';
import { DT, HOME, WALL } from './tuning';

/**
 * Home advantage. Something in every home ground takes the side of whoever lives there. There are two kinds:
 *  - it comes DOWN on the visitor: a mark on the floor shows where, HOME.warn seconds ahead. Walk off it, or guard.
 *  - a SPOT in the arena opens for a few seconds. The owner gains something by standing on it; the visitor closes it by standing there first.
 * With two human players nobody is the rival, so the place helps both alike (`mods.shared`): it comes down on both, and either may take the spot.
 * No chance is involved, so it stays in step on two linked computers.
 */
export type Gift = 'heal' | 'energy' | 'ult' | 'slow';
export type Help = { kind: 'down' } | { kind: 'spot'; gift: Gift };
export const HELP: Record<FighterId, Help> = {
  newton: { kind: 'down' }, galileo: { kind: 'down' }, tesla: { kind: 'down' }, archimedes: { kind: 'down' }, raman: { kind: 'down' }, hawking: { kind: 'down' },
  gupta: { kind: 'spot', gift: 'energy' }, curie: { kind: 'spot', gift: 'energy' }, ravan: { kind: 'spot', gift: 'energy' },
  noether: { kind: 'spot', gift: 'heal' }, sushruta: { kind: 'spot', gift: 'heal' },
  aryabhata: { kind: 'spot', gift: 'ult' }, patanjali: { kind: 'spot', gift: 'ult' }, ramanujan: { kind: 'spot', gift: 'ult' },
  einstein: { kind: 'spot', gift: 'slow' }, bhaskara: { kind: 'spot', gift: 'slow' },
};
export interface Offer { id: number; kind: Help['kind']; t: number; /** down: one mark per side it falls on; spot: the same place twice */ x: [number, number]; at: [boolean, boolean]; /** seconds each side has stood on the spot */ held: [number, number] }

export class Home {
  now: Offer | null = null;
  private wait: number = HOME.first; private n = 0;
  constructor(readonly place: FighterId | null, private readonly shared: boolean) {}
  round(): void { this.now = null; this.wait = HOME.first; }
  /** does the place take this fighter's side? */
  helps(f: Fighter): boolean { return this.place !== null && (this.shared || f.id === this.place); }

  step(s: Fight): void {
    if (!this.place || s.phase !== 'fight') return;
    const H = HELP[this.place], [a, b] = s.fighters, on = this.now;
    if (!on) {
      if (!this.helps(a) && !this.helps(b)) return;
      this.wait -= DT; if (this.wait > 0) return;
      const x = (this.n++ % 2 ? -1 : 1) * HOME.x, at = (d: Fighter): boolean => H.kind === 'spot' || this.helps(s.other(d));
      this.now = { id: this.n, kind: H.kind, t: 0, x: H.kind === 'spot' ? [x, x] : [mark(a), mark(b)], at: [at(a), at(b)], held: [0, 0] };
      s.say({ type: 'home', what: H.kind === 'down' ? 'warn' : 'open', side: null, x: this.now.x[this.now.at[0] ? 0 : 1] }); return;
    }
    on.t += DT;
    if (on.kind === 'down') {
      if (on.t < HOME.warn) return;
      this.end();
      for (const d of s.tick & 1 ? [b, a] : [a, b]) if (on.at[d.side]) { s.say({ type: 'home', what: 'land', side: d.side, x: on.x[d.side] }); if (Math.abs(d.x - on.x[d.side]) < HOME.wide && d.y < 1.7) s.struck(d, HOME.dmg, on.x[d.side]); }
      return;
    }
    const near = (f: Fighter): boolean => Math.abs(f.x - on.x[0]) < HOME.reach && f.y <= 0, free = (f: Fighter): boolean => f.state === 'idle' || f.state === 'move' || f.state === 'guard';
    for (const f of [a, b]) on.held[f.side] = this.helps(f) && near(f) && free(f) && !near(s.other(f)) ? on.held[f.side] + DT : 0;
    const w = on.held[0] >= HOME.hold ? a : on.held[1] >= HOME.hold ? b : null;
    if (w) { this.give(s, w, H.kind === 'spot' ? H.gift : 'energy'); this.end(); s.say({ type: 'home', what: 'take', side: w.side, x: on.x[0] }); }
    else if (on.t > HOME.open) { this.end(); s.say({ type: 'home', what: 'gone', side: null, x: on.x[0] }); }
  }
  private end(): void { this.now = null; this.wait = HOME.every; }
  private give(s: Fight, f: Fighter, g: Gift): void {
    if (g === 'heal') f.hp = Math.min(100, f.hp + HOME.heal); else if (g === 'energy') f.energy = Math.min(100, f.energy + HOME.energy); else if (g === 'ult') f.ult = Math.min(100, f.ult + HOME.ult); else { const o = s.other(f); o.dilate = Math.max(o.dilate, HOME.slow); }
  }
}
/** where it will come down: on the spot where the visitor stands now */
const mark = (f: Fighter): number => Math.max(-WALL + 0.4, Math.min(WALL - 0.4, f.x));
export type HomeEvent = { type: 'home'; what: 'warn' | 'land' | 'open' | 'take' | 'gone'; side: Side | null; x: number };
