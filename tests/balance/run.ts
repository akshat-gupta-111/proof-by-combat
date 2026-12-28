import { describe, expect, it } from 'vitest';
import { ROSTER } from '../../src/sim/types';
import { match } from '../match';

const env: Record<string, string | undefined> = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

/**
 * One quarter of the roster against everybody, as a file of its own so the quarters run side by side.
 * Later scientists are harder to play well, never stronger: the CPU plays all twelve equally well.
 */
export function quarter(q: number): void {
  const mine = ROSTER.slice(q * 3, q * 3 + 3);
  describe('balance', () => {
    it(`${mine.join(', ')} win between 40 and 60%`, () => {
      const games = Number(env.N ?? 20), share: Record<string, number> = {}, rate: Record<string, number> = {};
      for (const a of mine) {
        let won = 0, played = 0;
        for (const lv of [3, 6]) for (const b of ROSTER) {
          if (a === b) continue;
          for (let k = 0; k < games; k++) {
            const side = k % 2, seed = 7000 + Number(env.SHARD ?? 0) * 99991 + lv * 5000 + ROSTER.indexOf(a) * 700 + ROSTER.indexOf(b) * 90 + k * 13;
            const m = match(side ? b : a, side ? a : b, lv, lv, seed); if (m.winner === side) won++; played++;
            for (const e of m.ev) if (e.type === 'hit' && e.key.startsWith(a)) share[e.key] = (share[e.key] ?? 0) + e.dmg;
          }
        }
        rate[a] = +(won / played).toFixed(3); for (const k in share) if (k.startsWith(a)) share[k] = +(share[k] / played).toFixed(1);
      }
      console.log('win rate', rate); if (env.N) console.log('damage per match', share);
      for (const a of mine) { expect(rate[a], a).toBeGreaterThan(0.4); expect(rate[a], a).toBeLessThan(0.6); }
    }, 600000);
  });
}
