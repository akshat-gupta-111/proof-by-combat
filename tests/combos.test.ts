import { describe, expect, it } from 'vitest';
import { ALL, COMBOS, combosOf, LINK, OWN, OWN_DO, type ComboId } from '../src/sim/combos';
import { Fight } from '../src/sim/fight';
import { ROSTER, type FighterId, type GameEvent, type Input } from '../src/sim/types';
import { match } from './match';

const N: Input = { move: 0, guard: false };
function near(a: FighterId = 'newton', b: FighterId = 'einstein'): Fight { const f = new Fight(a, b); while (f.phase !== 'fight') f.step(N, N); f.drain(); f.fighters[0].x = -0.6; f.fighters[1].x = 0.6; f.fighters[0].energy = f.fighters[1].energy = 100; return f; }
/** press each button as soon as the last blow has landed */
function play(f: Fight, id: ComboId, foe: Input = N, wait = 0): GameEvent[] {
  const c = ALL.find((q) => q.id === id)!, me = f.fighters[0], ev: GameEvent[] = [];
  for (let i = 0; i < c.keys.length; i++) {
    if (i) { for (let t = 0; t < 60 && !(me.landed && me.chain.length === i && f.hitstop <= 0); t++) { f.step(N, foe); ev.push(...f.drain()); } if (!me.landed) return ev; for (let t = 0; t < wait; t++) { f.step(N, foe); ev.push(...f.drain()); } }
    const k = c.keys[i]; f.step(k === 'strike' ? { ...N, strike: true } : { ...N, law: k }, foe); ev.push(...f.drain());
  }
  for (let t = 0; t < 50; t++) { f.step(N, foe); ev.push(...f.drain()); } return ev;
}
const finished = (ev: GameEvent[]) => ev.filter((e) => e.type === 'combo');

describe('combos', () => {
  it('no pattern hides inside another', () => { for (const id of ROSTER) for (const a of combosOf(id)) for (const b of combosOf(id)) if (a !== b) expect(b.keys.slice(0, a.keys.length).join()).not.toBe(a.keys.join()); });
  for (const { id } of COMBOS) it(`${id} works for every fighter and holds the rival to the end`, () => {
    for (const a of ROSTER) { const f = near(a), ev = play(f, id); expect(finished(ev), a).toHaveLength(1); const hurt = 100 - f.fighters[1].hp; expect(hurt).toBeGreaterThan(10); expect(hurt).toBeLessThan(25); }
  });
  for (const { id, who } of OWN) it(`${id} belongs to ${who} alone, and holds the rival to the end`, () => {
    for (const b of ROSTER) { const f = near(who!, b), ev = play(f, id); expect(finished(ev), b).toHaveLength(1); const hurt = 100 - f.fighters[1].hp; expect(hurt).toBeGreaterThan(8); expect(hurt).toBeLessThan(25); }
    expect(finished(play(near('newton'), id))).toHaveLength(0); expect(finished(play(near(who!), id, { ...N, guard: true }))).toHaveLength(0);
  });
  it('the four own endings do what they say', () => {
    const run = (id: ComboId) => { const f = near(OWN.find((c) => c.id === id)!.who!); f.fighters[1].ult = 50; let y = 0; const s = f.step.bind(f); f.step = (a, b) => { s(a, b); y = Math.max(y, f.fighters[1].y); }; const e = f.fighters[0].energy; play(f, id); return { f, y, e }; };
    expect(run('tidal').y).toBeGreaterThan(1.5); expect(run('paradox').f.fighters[1].ult).toBeLessThan(50); expect(run('partition').f.fighters[1].less).toBeGreaterThan(OWN_DO.weaker - 1.5);
    { const f = near('ramanujan'); f.fighters[0].energy = 40; play(f, 'nested'); expect(f.fighters[0].energy).toBeGreaterThan(50); }
  });
  it('gives a moment to find the next button', () => { for (const { id } of COMBOS) expect(finished(play(near(), id, N, 9)), id).toHaveLength(1); });
  it('keeps up with fast fingers', () => { for (const { id, keys } of COMBOS) for (const gap of [5, 7, 9]) { const f = near(), ev: GameEvent[] = []; for (let t = 0; t < 120; t++) { const k = t % gap === 0 ? keys[t / gap] : undefined; f.step(!k ? N : k === 'strike' ? { ...N, strike: true } : { ...N, law: k }, N); ev.push(...f.drain()); } expect(finished(ev), id + gap).toHaveLength(1); } });
  it('ends when the rival guards', () => { for (const { id } of COMBOS) expect(finished(play(near(), id, { ...N, guard: true }))).toHaveLength(0); });
  it('leaves a law pressed from a distance alone', () => { const f = near(); f.fighters[1].x = 4; f.step({ ...N, law: 'force' }, N); expect(f.fighters[0].state).toBe('cast'); });
  it('leaves a law after a missed strike alone', () => { const f = near(); f.fighters[1].x = 5; f.step({ ...N, strike: true }, N); for (let i = 0; i < 14; i++) f.step(N, N); f.step({ ...N, law: 'force' }, N); for (let i = 0; i < 10; i++) f.step(N, N); expect(f.fighters[0].state).toBe('cast'); });
  it('three strikes are still three strikes', () => { const f = near(); let n = 0; for (let i = 0; i < 60; i++) { f.step({ ...N, strike: true }, N); n += f.drain().filter((e) => e.type === 'hit').length; if (n === 3) break; } expect(n).toBe(3); });
  it('needs energy for the last button only', () => { const f = near(); f.fighters[0].energy = 0; const ev = play(f, 'unify'); expect(finished(ev)).toHaveLength(0); expect(ev.some((e) => e.type === 'nope')).toBe(true); expect(ev.filter((e) => e.type === 'hit')).toHaveLength(3); });
  it('impulse throws, escape lifts, dilation slows, the swing changes sides, induction takes energy', () => {
    const run = (id: ComboId) => { const f = near(); play(f, id); return f; };
    const top = (id: ComboId) => { const f = near(), c = COMBOS.find((q) => q.id === id)!; let y = 0; void c; const s = f.step.bind(f); f.step = (a, b) => { s(a, b); y = Math.max(y, f.fighters[1].y); }; play(f, id); return y; };
    expect(run('impulse').fighters[1].x).toBeGreaterThan(4); expect(top('escape')).toBeGreaterThan(2); expect(run('slow').fighters[1].dilate).toBeGreaterThan(0.5);
    { const f = run('orbit'); expect(f.fighters[1].x).toBeLessThan(f.fighters[0].x); } { const f = run('induct'); expect(f.fighters[1].energy).toBeLessThan(90); }
  });
  it('cannot be repeated for ever', () => {
    // after any ending, the rival can act or is untouchable before the same attacker can land another strike
    for (const { id, who } of ALL) {
      const f = near(who ?? 'newton'); f.fighters[1].hp = 1000; play(f, id); let free = false;
      for (let i = 0; i < 200 && !free; i++) { const d = f.fighters[1].x - f.fighters[0].x; f.step({ move: Math.abs(d) > 1.2 ? (Math.sign(d) as 1 | -1) : 0, guard: false, strike: Math.abs(d) < 1.7 }, { ...N, guard: true }); free = f.fighters[1].state === 'guard'; f.drain(); }
      expect(free, id).toBe(true);
    }
  });
  it('is part of how the CPU fights, but not of how beginners fight', () => {
    const count = (l: number) => { let n = 0; for (let s = 1; s < 9; s++) n += finished(match('newton', 'galileo', l, l, 900 + s * 7).ev).length; return n; };
    expect(count(0)).toBe(0); expect(count(7)).toBeGreaterThan(3);
  }, 60000);
  it('has a sensible window', () => expect(LINK.window).toBeLessThanOrEqual(LINK.stun + 0.05));
});
