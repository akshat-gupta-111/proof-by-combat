import type { Fight } from './fight';
import type { Fighter, LawKey } from './types';
import { BOSS } from './tuning';

/**
 * The final boss, in solo only (`mods.boss`, always side 1). He is strong, and he can be read:
 *  - PRIDE. After every critical hit he stops to show off. He is open then: a blow does BOSS.pride times the damage.
 *  - THE NECTAR. In legend a store of nectar kept Ravan alive until his own brother gave the secret away. Here three seals guard it.
 *    A blow during his showing off, a counter-proof or a parry breaks one.
 *  - THE NEXT HEAD. With a seal left he rises once a round. With all three broken he stays down.
 * No chance is involved, so it can be learned.
 */
export class Boss {
  seals: number = BOSS.seals;
  /** has he already risen in this round? */
  reborn = false;
  /** a flex is owed; it starts as soon as he is free */
  private proud = false;
  /** emotes shown so far: each one is new until all have been seen */
  shown = 0;

  round(): void { this.seals = BOSS.seals; this.reborn = this.proud = false; }

  /** he has just hurt the player */
  landed(d: Fighter, dmg: number, key: LawKey | 'strike', heavy: boolean): void { if (d.hp > 0 && ((heavy && dmg >= BOSS.crit) || /\.(ult|special)$/.test(key))) this.proud = true; }
  /** true once when it is time to show off; the last ultimate and the player's own attack come first */
  wants(s: Fight, f: Fighter): boolean {
    if (!this.proud || f.y > 0 || (f.state !== 'idle' && f.state !== 'move' && f.state !== 'guard') || s.entities.some((e) => e.owner === f.side)) return false;
    this.proud = false; return true;
  }
  break(s: Fight, f: Fighter, why: 'pride' | 'counter' | 'parry'): void {
    if (this.seals <= 0 || this.reborn) return;
    this.seals--; s.say({ type: 'seal', side: f.side, left: this.seals, why });
  }
  /** at no health: does another head take over? */
  rises(s: Fight, f: Fighter): boolean {
    if (this.reborn || this.seals <= 0) return false;
    this.reborn = true; this.proud = false; f.hp = BOSS.hp; f.invuln = BOSS.safe; f.energy = 100;
    s.entities = s.entities.filter((e) => e.owner === f.side); s.say({ type: 'reborn', side: f.side }); return true;
  }
}
