import { describe, expect, it } from 'vitest';
import { Bot, newHabits } from '../src/ai/bot';
import { NATURE, PLAIN } from '../src/meta/nature';
import { Fight } from '../src/sim/fight';
import { ROSTER, type FighterId } from '../src/sim/types';
import { seeded } from './match';

/** the same character on both sides, one with their personality; returns how often it won and how far apart they stood, and how often it jumped */
function mirror(id: FighterId, n: number) {
  let won = 0, gap = 0, ticks = 0, air = 0;
  for (let g = 0; g < n; g++) {
    const r = seeded(900 + g * 37), f = new Fight(id, id), side = (g % 2) as 0 | 1, mk = (s: 0 | 1) => new Bot(s, 5, newHabits(), r, s === side ? NATURE[id].bot : PLAIN), A = mk(0), B = mk(1);
    for (let t = 0; f.phase !== 'over' && t < 60 * 260; t++) { f.step(A.think(f), B.think(f)); for (const e of f.drain()) if (e.type === 'jump' && e.side === side) air++; ticks++; gap += Math.abs(f.fighters[0].x - f.fighters[1].x); }
    if (f.winner === side) won++;
  }
  return { won: won / n, gap: gap / ticks, air: air / ticks };
}
describe('personalities', () => {
  it('everybody has one of their own, told in short lines without quotes', () => {
    expect(new Set(ROSTER.map((id) => NATURE[id].trait)).size).toBe(ROSTER.length);
    for (const id of ROSTER) for (const k of ['open', 'ahead', 'behind', 'last'] as const) { const s = NATURE[id][k]; expect(s.length, s).toBeLessThan(62); expect(s).not.toMatch(/[“”"—–]/); }
  });
  it('show in the way they move', () => { const a = mirror('newton', 6), b = mirror('aryabhata', 6), c = mirror('raman', 6), d = mirror('patanjali', 6); expect(b.gap).toBeGreaterThan(a.gap); expect(c.air).toBeGreaterThan(d.air); }, 60000);
  it.each(ROSTER.filter((id) => id !== 'ravan'))('%s is neither easier nor harder for it', (id) => { const w = mirror(id, 40).won; expect(w).toBeGreaterThan(0.24); expect(w).toBeLessThan(0.76); }, 120000);
});
