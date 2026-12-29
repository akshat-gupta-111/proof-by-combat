import type { Fight } from './fight';
import type { Btn } from './combos';
import type { Fighter, LawKey, SealWhy } from './types';
import { BOSS, GIANT, GRIP } from './tuning';

/**
 * The final boss, in solo only (`mods.boss`, always side 1). He is strong, and he can be read:
 *  - PRIDE. After every critical hit he stops to show off. He is open then: a blow does BOSS.pride times the damage.
 *  - THE NECTAR. In legend a store of nectar kept Ravan alive until his own brother gave the secret away. Here three seals guard it.
 *    A blow during his showing off, a counter-proof or a parry breaks one.
 *  - THE NEXT HEAD. With a seal left he rises once a round. With all three broken he stays down.
 *  - THE TRUE FORM. He begins as a man with one head and two arms. At half health the other nine heads and eighteen arms come out.
 *  - THE GRIP. He reaches for the neck, which can be seen coming: jump, or hit him first. A guard does not help. Once held, only the right buttons in the right order free the player, and breaking free breaks a seal.
 *  - THE GIANT. In his true form he sometimes towers up and stomps twice. Each stomp sends a wave through the floor: jump it.
 * No chance is involved in the rules, so they can be learned.
 */
/** the hold on the player's neck: which buttons break it, how many are done, and seconds held */
export interface Grip { t: number; keys: Btn[]; n: number; limit: number }
export class Boss {
  seals: number = BOSS.seals;
  /** has he already risen in this round? */
  reborn = false;
  /** a flex is owed; it starts as soon as he is free */
  private proud = false;
  /** emotes shown so far: each one is new until all have been seen */
  shown = 0;
  /** seconds until he may reach for the neck, and until he may grow */
  grabT: number = GRIP.first; giantT: number = GIANT.first;
  grip: Grip | null = null;
  /** showing his true form: the world holds its breath */
  wake: { t: number; dur: number } | null = null;
  /** how often he has shown it in this match */
  woke = 0;
  /** seconds the change has been held back for the player's sake */
  late = 0;
  private grabs = 0;

  round(): void { this.seals = BOSS.seals; this.reborn = this.proud = false; this.grabT = GRIP.first; this.giantT = GIANT.first; this.grip = this.wake = null; this.late = 0; }

  /** a new pattern every time, the same on every computer; never the same button three times running */
  pattern(s: Fight, n: number): Btn[] {
    const B: readonly Btn[] = ['strike', 'force', 'field', 'frame'], out: Btn[] = []; let q = (s.tick * 7919 + ++this.grabs * 104729) % 2147483647;
    while (out.length < n) { q = (q * 16807) % 2147483647; const b = B[(q >> 9) % 4]; if (b !== out.at(-1) || b !== out.at(-2)) out.push(b); }
    return out;
  }

  /** he has just hurt the player */
  landed(d: Fighter, dmg: number, key: LawKey | 'strike', heavy: boolean): void { if (d.hp > 0 && ((heavy && dmg >= BOSS.crit) || /\.(ult|special)$/.test(key))) this.proud = true; }
  /** true once when it is time to show off; the last ultimate and the player's own attack come first */
  wants(s: Fight, f: Fighter): boolean {
    if (!this.proud || f.y > 0 || (f.state !== 'idle' && f.state !== 'move' && f.state !== 'guard') || s.entities.some((e) => e.owner === f.side)) return false;
    this.proud = false; return true;
  }
  break(s: Fight, f: Fighter, why: SealWhy): void {
    if (this.seals <= 0 || this.reborn) return;
    this.seals--; s.say({ type: 'seal', side: f.side, left: this.seals, why });
  }
  /** at no health: does another head take over? */
  rises(s: Fight, f: Fighter): boolean {
    if (this.reborn || this.seals <= 0) return false;
    this.reborn = true; this.proud = false; f.hp = BOSS.hp; f.invuln = BOSS.safe; f.energy = 100;
    s.entities = s.entities.filter((e) => e.owner === f.side || e.kind === 'verbox'); s.say({ type: 'reborn', side: f.side }); return true;
  }
}
