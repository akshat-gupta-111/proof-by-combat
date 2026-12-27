import type { Fight } from './fight';
import type { Fighter, LawKey, Side } from './types';

/**
 * Fighting spirit: one gauge every scientist has, with nothing to set up per character.
 * It fills by taking blows, and faster by fighting well. A full gauge buys ONE of two things, both
 * on the ultimate button: break free while being beaten, or, on your feet, ignite for a few seconds.
 * Using it to survive means not having it to win, so it is a choice and never a free comeback.
 */
export const SPIRIT = {
  taken: 0.8, dealt: 0.25, counter: 22, parry: 16, lostRound: 25,
  /** ignited: seconds, damage dealt, energy regained, and how much of each hit comes back as health */
  time: 6, power: 1.15, flow: 1.4, heal: 0.3,
  /** breaking free: how far the shockwave reaches, how hard it throws the rival back, and seconds of safety after.
   *  A rival who hits from beyond its reach cannot be thrown, so then the safety lasts long enough to close in. */
  reach: 3.4, push: 7.5, safe: 0.6, safeFar: 1.3,
} as const;
export type SpiritEvent = { type: 'spirit'; side: Side; what: 'ready' | 'break' | 'ignite' | 'out' };

export class Spirit {
  readonly full: [number, number] = [0, 0];
  /** seconds of fire left */
  readonly fire: [number, number] = [0, 0];

  ready(side: Side): boolean { return this.full[side] >= 100 && this.fire[side] <= 0; }
  lit(side: Side): boolean { return this.fire[side] > 0; }
  /** Held by a blow, off your feet in the air, or frozen. Not after a counter or a parry: those stay unanswerable. */
  pinned(f: Fighter): boolean { return f.hp > 0 && (f.state === 'hit' || f.state === 'frozen' || (f.state === 'down' && f.y > 0.3)); }

  gain(s: Fight, side: Side, n: number): void {
    if (this.lit(side) || this.full[side] >= 100) return;
    this.full[side] = Math.min(100, this.full[side] + n); if (this.full[side] >= 100) s.events.push({ type: 'spirit', side, what: 'ready' });
  }
  tick(s: Fight, dt: number): void {
    for (const f of s.fighters) if (this.lit(f.side)) { this.fire[f.side] -= dt; if (!this.lit(f.side)) { this.fire[f.side] = 0; s.events.push({ type: 'spirit', side: f.side, what: 'out' }); } }
  }
  flow(f: Fighter): number { return this.lit(f.side) ? SPIRIT.flow : 1; }
  /** strikes and laws only: the big finishing moves deal the same for everybody, lit or not */
  power(a: Fighter, key: LawKey | 'strike'): number { return this.lit(a.side) && /^strike$|\.(force|field|frame)$/.test(key) ? SPIRIT.power : 1; }
  landed(s: Fight, d: Fighter, a: Fighter, dmg: number): void {
    if (this.lit(a.side) && a.hp > 0) a.hp = Math.min(100, a.hp + dmg * SPIRIT.heal);
    this.gain(s, d.side, dmg * SPIRIT.taken); this.gain(s, a.side, dmg * SPIRIT.dealt);
  }
  ignite(s: Fight, f: Fighter): boolean {
    if (!this.ready(f.side)) return false;
    this.full[f.side] = 0; this.fire[f.side] = SPIRIT.time; s.hitstop = 0.12; s.events.push({ type: 'spirit', side: f.side, what: 'ignite' }); return true;
  }
  /** Returns true once the fighter is free; the caller puts both back on their feet. */
  breakFree(s: Fight, f: Fighter): boolean {
    if (!this.ready(f.side) || !this.pinned(f)) return false;
    this.full[f.side] = 0; f.invuln = Math.abs(s.other(f).x - f.x) > SPIRIT.reach ? SPIRIT.safeFar : SPIRIT.safe; f.dilate = f.tip = f.driftT = f.juggled = 0; f.vx = 0; s.hitstop = 0.16;
    s.events.push({ type: 'spirit', side: f.side, what: 'break' }); return true;
  }
  /** Losing a round stings, and helps in the next one. */
  roundOver(s: Fight, loser: Side): void { this.fire[0] = this.fire[1] = 0; this.gain(s, loser, SPIRIT.lostRound); }
}
