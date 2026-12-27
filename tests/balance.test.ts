import { describe, expect, it } from 'vitest';
import { ROSTER } from '../src/sim/types';
import { match } from './match';

const env: Record<string, string | undefined> = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

describe('balance', () => {
  // later scientists are harder to play well, never stronger: the CPU plays all eight equally well
  it('nobody dominates the roster', () => {
    const N_ = Number(env.N ?? 30), win: Record<string, number> = {}, played: Record<string, number> = {}, share: Record<string, number> = {}; let secs = 0, games = 0;
    for (const lv of [3, 6]) ROSTER.forEach((a, i) => ROSTER.forEach((b, j) => {
      if (i >= j) return;
      for (let k = 0; k < N_; k++) {
        const flip = k % 2 === 1, m = match(flip ? b : a, flip ? a : b, lv, lv, 7000 + Number(env.SHARD ?? 0) * 99991 + lv * 5000 + i * 700 + j * 90 + k * 13), w = m.winner === 0 ? (flip ? b : a) : flip ? a : b;
        win[w] = (win[w] ?? 0) + 1; for (const x of [a, b]) played[x] = (played[x] ?? 0) + 1; secs += m.secs; games++;
        for (const e of m.ev) if (e.type === 'hit') share[e.key] = (share[e.key] ?? 0) + e.dmg;
      }
    }));
    const rate = Object.fromEntries(ROSTER.map((id) => [id, +((win[id] ?? 0) / played[id]).toFixed(3)]));
    console.log('win rate', rate, 'secs', +(secs / games).toFixed(1));
    if (env.N) console.log(Object.fromEntries(Object.entries(share).sort().map(([k, v]) => [k, +(v / (played[k.split('.')[0]] || games)).toFixed(1)])));
    for (const id of ROSTER) { expect(rate[id], id).toBeGreaterThan(0.4); expect(rate[id], id).toBeLessThan(0.6); }
  }, 60000);
});
