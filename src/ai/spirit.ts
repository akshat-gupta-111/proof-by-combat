import type { Fight } from '../sim/fight';
import type { Fighter } from '../sim/types';

/** When the CPU spends its fighting spirit. It decides once per situation, and beginners' rivals mostly forget. */
export class SpiritSense {
  private wasPinned = false; private wait = 0;
  wants(s: Fight, me: Fighter, level: number, rng: () => number): boolean {
    if (!s.spirit.ready(me.side)) { this.wasPinned = false; this.wait = 0; return false; }
    const k = Math.min(1, level / 9), pinned = s.spirit.pinned(me), fresh = pinned && !this.wasPinned; this.wasPinned = pinned;
    // worth it to stay alive, or to stop a long string
    if (fresh) return rng() < (me.hp < 35 || me.juggled > 2 ? 0.15 + 0.6 * k : 0.04 + 0.12 * k);
    if (pinned || !s.canAct(me) || me.y > 0 || me.ult >= 100 || --this.wait > 0) return false;
    this.wait = 45; return Math.abs(s.other(me).x - me.x) < 4.5 && me.hp > 20 && rng() < 0.06 + 0.3 * k;
  }
}
