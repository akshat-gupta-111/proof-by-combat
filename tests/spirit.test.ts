import { describe, expect, it } from 'vitest';
import { Fight } from '../src/sim/fight';
import { SPIRIT } from '../src/sim/spirit';
import { ROSTER, type GameEvent, type Input } from '../src/sim/types';
import { match } from './match';

const NONE: Input = { move: 0, guard: false }, HIT: Input = { ...NONE, strike: true }, ULT: Input = { ...NONE, ult: true };
function ready(gap = 1.2) { const f = new Fight('newton', 'einstein'); while (f.phase !== 'fight') f.step(NONE, NONE); f.fighters[0].x = 0; f.fighters[1].x = gap; f.drain(); return f; }
const run = (f: Fight, n: number, a: Input = NONE, b: Input = NONE) => { const ev: GameEvent[] = []; for (let i = 0; i < n; i++) { f.step(i ? NONE : a, i ? NONE : b); ev.push(...f.drain()); } return ev; };
const spirits = (ev: GameEvent[]) => ev.flatMap((e) => (e.type === 'spirit' ? [`${e.side}:${e.what}`] : []));

describe('fighting spirit', () => {
  it('fills from blows taken, more slowly from blows landed, and announces itself once', () => {
    const f = ready(); run(f, 30, HIT); expect(f.spirit.full[1]).toBeGreaterThan(f.spirit.full[0]); expect(f.spirit.full[0]).toBeGreaterThan(0);
    f.spirit.gain(f, 0, 500); f.spirit.gain(f, 0, 500); expect(spirits(f.drain())).toEqual(['0:ready']);
  });
  it('breaks free from a combo without hurting anyone, and spends everything', () => {
    const f = ready(); f.spirit.full[1] = 100; run(f, 12, HIT); const d = f.fighters[1], hp = f.fighters[0].hp; expect(d.state).toBe('hit');
    expect(spirits(run(f, 30, NONE, ULT))).toEqual(['1:break']); expect(f.spirit.full[1]).toBe(0); expect(f.fighters[0].hp).toBe(hp); expect(d.x - f.fighters[0].x).toBeGreaterThan(1.9);
  });
  it('cannot undo a counter: the right answer stays final', () => {
    const f = ready(), d = f.fighters[1]; f.spirit.full[1] = 100; d.state = 'stagger'; d.dur = 1; d.t = 0; expect(spirits(run(f, 5, NONE, ULT))).toEqual([]);
  });
  it('leaves a special move under way alone, as it does an ultimate', () => {
    const f = ready(), [a, d] = f.fighters; f.spirit.full[1] = 100; a.hp = 40; f.step({ ...NONE, special: true }, NONE); f.drain(); expect(a.state).toBe('spcast'); f.hitstop = 0;
    d.state = 'hit'; d.dur = 1; d.t = 0; const ev = run(f, 20, NONE, ULT); expect(spirits(ev)).toEqual(['1:break']); expect(a.special).toBe(true); expect(['spcast', 'spdash', 'scene']).toContain(a.state);
  });
  it('ignites on the ultimate button only while the ultimate is not ready', () => {
    const f = ready(); f.spirit.full[0] = 100; f.fighters[0].ult = 100; expect(run(f, 3, ULT).some((e) => e.type === 'ultcast')).toBe(true); expect(f.spirit.full[0]).toBe(100);
    const g = ready(); g.spirit.full[0] = 100; expect(spirits(run(g, 60 * 7, ULT))).toEqual(['0:ignite', '0:out']);
  });
  it('makes ignited hits stronger and wins health back', () => {
    const hit = (lit: boolean) => { const f = ready(); f.fighters[0].hp = 50; if (lit) f.spirit.fire[0] = 5; run(f, 20, HIT); return [100 - f.fighters[1].hp, f.fighters[0].hp - 50]; };
    const [d0, h0] = hit(false), [d1, h1] = hit(true); expect(d1 / d0).toBeCloseTo(SPIRIT.power); expect(h0).toBe(0); expect(h1).toBeCloseTo(d1 * SPIRIT.heal);
  });
  it('carries into the next round, with a little more for whoever lost', () => {
    const f = ready(); f.spirit.full[0] = f.spirit.full[1] = 40; f.fighters[1].hp = 1; run(f, 60 * 4, HIT); expect(f.round).toBe(2);
    expect(f.spirit.full[1]).toBeGreaterThanOrEqual(40 + SPIRIT.lostRound); expect(f.spirit.full[0]).toBeLessThan(45); expect(f.spirit.lit(0)).toBe(false);
  });
  it('is used by the whole roster, without deciding fights by itself', () => {
    let games = 0, breaks = 0, fires = 0, secs = 0, first = 0, won = 0;
    ROSTER.forEach((a, i) => { for (let k = 0; k < 14; k++) {
      const m = match(a, ROSTER[(i + 1 + (k % 7)) % ROSTER.length], 6, 6, 400 + i * 97 + k * 11); games++; secs += m.secs; let one = -1;
      for (const e of m.ev) if (e.type === 'spirit') { if (e.what === 'break') breaks++; if (e.what === 'ignite') { fires++; if (one < 0) one = e.side; } }
      if (one >= 0) { first++; if (m.winner === one) won++; }
    } });
    console.log({ breaksPerMatch: +(breaks / games).toFixed(2), firesPerMatch: +(fires / games).toFixed(2), secs: +(secs / games).toFixed(1), firstToIgniteWins: +(won / first).toFixed(2) });
    expect((breaks + fires) / games).toBeGreaterThan(0.7); expect((breaks + fires) / games).toBeLessThan(5); expect(won / first).toBeLessThan(0.68);
  }, 60000);
});
