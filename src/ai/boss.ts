import type { Fight } from '../sim/fight';
import type { Fighter, Input } from '../sim/types';

/** When the final boss reaches for the neck or becomes a giant. The Fight decides whether he may; this only decides when he wants to. */
export function bossWants(s: Fight, me: Fighter, rng: () => number): Pick<Input, 'grab' | 'giant'> | null {
  if (!s.mods.boss || me.side !== 1 || me.y > 0 || (me.state !== 'idle' && me.state !== 'move')) return null;
  const op = s.other(me), dist = Math.abs(op.x - me.x), busy = op.state === 'down' || op.state === 'getup' || op.state === 'ultcast' || op.state === 'spcast' || op.state === 'spdash' || op.shield > 0;
  if (busy) return null;
  if (s.boss.giantT <= 0 && me.form > 0 && rng() < 0.15) return { giant: true };
  return s.boss.grabT <= 0 && dist > 0.9 && dist < 4.6 && op.y < 0.3 && op.state !== 'cast' && rng() < 0.12 ? { grab: true } : null;
}
