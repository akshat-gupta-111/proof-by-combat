import { describe, expect, it } from 'vitest';
import { Bot, newHabits } from '../src/ai/bot';
import { Fight } from '../src/sim/fight';
import { HELP } from '../src/sim/home';
import { HOME } from '../src/sim/tuning';
import { NO_MODS, ROSTER, type FighterId, type GameEvent, type Input } from '../src/sim/types';

const N: Input = { move: 0, guard: false };
const ready = (a: FighterId, b: FighterId, home: FighterId | null, shared = false) => { const f = new Fight(a, b, { ...NO_MODS, home, shared }); while (f.phase !== 'fight') f.step(N, N); f.drain(); return f; };
const until = (f: Fight, what: string, a: (f: Fight) => Input = () => N, b: (f: Fight) => Input = () => N, max = 1500) => { const ev: GameEvent[] = []; while (max-- > 0) { f.step(a(f), b(f)); for (const e of f.drain()) { ev.push(e); if (e.type === 'home' && e.what === what) return ev; } } throw new Error('no ' + what); };
const go = (side: 0 | 1) => (f: Fight): Input => { const h = f.home.now, d = h ? h.x[0] - f.fighters[side].x : 0; return { ...N, move: Math.abs(d) > 0.2 ? Math.sign(d) : 0 }; };

describe('home advantage', () => {
  it('every home ground has something', () => expect(ROSTER.every((id) => HELP[id])).toBe(true));
  it('does nothing when nobody lives there', () => { const f = ready('newton', 'curie', 'tesla'); for (let i = 0; i < 1400; i++) f.step(N, N); expect(f.drain().some((e) => e.type === 'home')).toBe(false); });
  it('comes down only on the visitor, after a warning', () => { const f = ready('curie', 'newton', 'newton'); until(f, 'warn'); expect(f.home.now!.at).toEqual([true, false]); const hp = f.fighters[0].hp; until(f, 'land'); expect(f.fighters[0].hp).toBeCloseTo(hp - HOME.dmg, 0); expect(f.fighters[1].hp).toBe(100); });
  it('can be walked away from, and guarded', () => {
    const f = ready('curie', 'newton', 'newton'); until(f, 'warn'); until(f, 'land', () => ({ ...N, move: -1 })); expect(f.fighters[0].hp).toBe(100);
    const g = ready('curie', 'newton', 'newton'); until(g, 'warn'); until(g, 'land', () => ({ ...N, guard: true })); expect(g.fighters[0].hp).toBeGreaterThan(98);
  });
  it('the owner heals on the spot, the visitor cannot use it', () => { const f = ready('newton', 'sushruta', 'sushruta'); f.fighters[1].hp = 50; until(f, 'open'); until(f, 'take', () => N, go(1)); expect(f.fighters[1].hp).toBeCloseTo(50 + HOME.heal, 0); const g = ready('newton', 'sushruta', 'sushruta'); until(g, 'open'); until(g, 'gone', go(0)); });
  it('the visitor closes the spot by standing on it', () => { const f = ready('newton', 'sushruta', 'sushruta'); until(f, 'open'); f.fighters[0].x = f.home.now!.x[0]; f.fighters[1].x = f.home.now!.x[0] - 1.2; until(f, 'gone', () => N, () => N); });
  it('helps both players alike in a two-player match', () => { const f = ready('newton', 'curie', 'galileo', true); until(f, 'warn'); expect(f.home.now!.at).toEqual([true, true]); until(f, 'land'); expect(f.fighters[0].hp).toBeCloseTo(f.fighters[1].hp, 5); });
  it('starts again each round', () => { const f = ready('curie', 'newton', 'newton'); until(f, 'warn'); f.home.round(); expect(f.home.now).toBeNull(); });
  it('makes a home match a little harder, not a different game', () => {
    let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wins = { on: 0, off: 0 }; let n = 0;
    for (const id of ['newton', 'tesla', 'curie', 'sushruta', 'patanjali', 'einstein'] as const) for (let k = 0; k < 10; k++) { n++; for (const m of ['on', 'off'] as const) { const f = new Fight('galileo', id, { ...NO_MODS, home: m === 'on' ? id : null }), a = new Bot(0, 5, newHabits(), rng), b = new Bot(1, 5, newHabits(), rng); let g = 0; while (f.phase !== 'over' && g++ < 20000) { f.step(a.think(f), b.think(f)); f.drain(); } if (f.winner === 1) wins[m]++; } }
    expect(wins.on / n).toBeLessThan(0.75);
  }, 120000);
});
