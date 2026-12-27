import { Bot, newHabits } from '../src/ai/bot';
import { Fight } from '../src/sim/fight';
import type { FighterId, GameEvent } from '../src/sim/types';

export const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** two CPUs play a whole match; throws if the state is ever corrupt */
export function match(a: FighterId, b: FighterId, la: number, lb: number, seed: number) {
  const r = seeded(seed), f = new Fight(a, b), A = new Bot(0, la, newHabits(), r), B = new Bot(1, lb, newHabits(), r);
  let t = 0; const ev: GameEvent[] = [];
  while (f.phase !== 'over' && t < 60 * 260) { f.step(A.think(f), B.think(f)); ev.push(...f.drain()); t++;
    for (const p of f.fighters) if (![p.x, p.y, p.vx, p.hp].every(Number.isFinite) || p.hp < 0 || Math.abs(p.x) > 7.41) throw new Error('corrupt state ' + JSON.stringify(p)); }
  return { winner: f.winner, secs: t / 60, ev };
}
