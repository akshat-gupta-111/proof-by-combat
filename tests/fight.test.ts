import { describe, expect, it } from 'vitest';
import { Fight } from '../src/sim/fight';
import { answerTo, BEATS, ROSTER, type FighterId, type GameEvent, type Input, type Law } from '../src/sim/types';
import { match } from './match';

const N: Input = { move: 0, guard: false };
const run = (f: Fight, n: number, a: Input = N, b: Input = N) => { const ev: GameEvent[] = []; for (let i = 0; i < n; i++) { f.step(a, b); ev.push(...f.drain()); } return ev; };
const ready = (a: FighterId = 'newton', b: FighterId = 'einstein') => { const f = new Fight(a, b); while (f.phase !== 'fight') f.step(N, N); f.drain(); for (const p of f.fighters) p.energy = 100; return f; };

describe('laws', () => {
  it('forms a closed counter cycle', () => { for (const l of ['force', 'field', 'frame'] as Law[]) expect(BEATS[answerTo(l)]).toBe(l); });

  for (const id of ROSTER) for (const law of ['force', 'field', 'frame'] as Law[]) {
    it(`${id} ${law} connects on an idle target`, () => {
      const f = ready(id, id === 'newton' ? 'einstein' : 'newton');
      f.step({ ...N, law }, N);
      const ev = run(f, 200);
      expect(ev.some((e) => e.type === 'hit' && e.side === 1 && e.key === `${id}.${law}`)).toBe(true);
    });
    it(`${id} ${law} is answered by its counter for free`, () => {
      const f = ready(id, id === 'newton' ? 'einstein' : 'newton');
      f.fighters[1].energy = 0;
      f.step({ ...N, law }, N);
      run(f, 20);
      f.step(N, { ...N, law: answerTo(law) });
      const ev = run(f, 200);
      expect(ev.some((e) => e.type === 'counter' && e.side === 1)).toBe(true);
      expect(f.fighters[1].hp).toBe(100);
      expect(f.fighters[0].hp).toBeLessThan(100);
    });
  }

  it('same law during windup starts a clash that mashing wins', () => {
    const f = ready();
    f.step({ ...N, law: 'force' }, N); run(f, 10);
    f.step(N, { ...N, law: 'force' });
    expect(f.clash).not.toBeNull();
    const ev = run(f, 60 * 4, { ...N, mash: true });
    expect(ev).toContainEqual({ type: 'clashEnd', winner: 0 });
    expect(f.fighters[1].hp).toBeLessThan(100);
  });
  it('a longer run-up makes F=ma hit harder', () => {
    const dmg = (gap: number) => { const f = ready(); f.fighters[0].x = -gap / 2; f.fighters[1].x = gap / 2; f.step({ ...N, law: 'force' }, N); return (run(f, 150).find((e) => e.type === 'hit') as { dmg: number }).dmg; };
    expect(dmg(7)).toBeGreaterThan(dmg(2) + 2);
  });
  it('inertia lock keeps a moving target moving', () => {
    const f = ready(); f.fighters[0].x = -6; f.fighters[1].x = -2; f.step({ ...N, law: 'frame' }, N);
    const ev = run(f, 90, N, { ...N, move: 1 });
    expect(ev).toContainEqual({ type: 'freeze', side: 1, moving: true });
  });
  it('time dilation slows the target clock', () => {
    const f = ready('einstein', 'newton'); f.step({ ...N, law: 'frame' }, N); run(f, 75);
    expect(f.fighters[1].dilate).toBeGreaterThan(0);
  });
});

describe('momentum', () => {
  it('a launched body bounces off the ground and loses energy each time', () => {
    const f = ready(); f.step({ ...N, law: 'field' }, N);
    const v = run(f, 260).flatMap((e) => (e.type === 'land' && e.side === 1 ? [e.v] : []));
    expect(v.length).toBeGreaterThan(1); for (let i = 1; i < v.length; i++) expect(v[i]).toBeLessThan(v[i - 1]);
  });
  it('a wall splat rebounds into the arena', () => {
    const f = ready(); f.fighters[0].x = 3; f.fighters[1].x = 5; f.step({ ...N, law: 'force' }, N);
    expect(run(f, 90).some((e) => e.type === 'wall')).toBe(true); expect(f.fighters[1].x).toBeLessThan(7.3);
  });
});

describe('guarding', () => {
  const strikeVs = (hold: number) => { const f = ready(); f.fighters[0].x = -0.6; f.fighters[1].x = 0.6; if (hold) run(f, hold, N, { ...N, guard: true }); f.step({ ...N, strike: true }, { ...N, guard: true }); return { ev: run(f, 20, N, { ...N, guard: true }), f }; };
  it('a fresh guard parries and hurts the attacker', () => { const { ev, f } = strikeVs(0); expect(ev.some((e) => e.type === 'parry')).toBe(true); expect(f.fighters[0].hp).toBeLessThan(100); expect(f.fighters[1].hp).toBe(100); });
  it('a held guard only blocks', () => { const { ev } = strikeVs(40); expect(ev.some((e) => e.type === 'block')).toBe(true); expect(ev.some((e) => e.type === 'parry')).toBe(false); });
});

describe('ultimates', () => {
  for (const id of ROSTER) it(`${id} ultimate always does the same total damage`, () => {
    const f = ready(id, 'newton'); f.fighters[0].ult = 100; f.fighters[1].used = ['force', 'field', 'frame']; f.step({ ...N, ult: true }, N);
    const hits = run(f, 260).flatMap((e) => (e.type === 'hit' && e.key === `${id}.ult` ? [e.dmg] : []));
    expect(hits).toHaveLength(id === 'curie' ? 2 : id === 'noether' ? 3 : 1); expect(hits.reduce((x, y) => x + y, 0)).toBeCloseTo(34, 1);
  });
});

describe('the physics each scientist teaches', () => {
  const at = (id: FighterId, gap: number, law: Law, n = 220, b: Input = N) => { const f = ready(id, 'newton'); f.fighters[0].x = -gap / 2; f.fighters[1].x = gap / 2; f.step({ ...N, law }, b); return { f, ev: run(f, n, N, b) }; };
  const dmg = (ev: GameEvent[]) => ev.reduce((t, e) => t + (e.type === 'hit' && e.side === 1 ? e.dmg : 0), 0);
  it('a pendulum takes the same time whatever its swing', () => {
    const when = (gap: number) => { const f = ready('galileo', 'newton'); f.fighters[0].x = -gap / 2; f.fighters[1].x = gap / 2; f.step({ ...N, law: 'force' }, N); for (let i = 0; i < 200; i++) { f.step(N, N); if (f.drain().some((e) => e.type === 'hit')) return i; } return -1; };
    expect(Math.abs(when(3) - when(8))).toBeLessThanOrEqual(8);
  });
  it('heavy and light land on the same tick', () => { const f = ready('galileo', 'newton'); f.step({ ...N, law: 'field' }, N); const t: number[] = []; for (let i = 0; i < 200; i++) { f.step(N, N); for (const e of f.drain()) if (e.type === 'impact' && e.kind === 'ball') t.push(f.tick); } expect(t).toHaveLength(2); expect(Math.abs(t[0] - t[1])).toBeLessThan(5); });
  it('the moving floor carries its target towards Galileo', () => { const { f } = at('galileo', 5, 'frame'); expect(Math.abs(f.fighters[1].x - f.fighters[0].x)).toBeLessThan(3.2); });
  it('a node of the standing wave is safe', () => {
    const f = ready('raman', 'newton'); f.step({ ...N, law: 'field' }, N); let moved = false;
    const ev: GameEvent[] = []; for (let i = 0; i < 160; i++) { const w = f.entities.find((e) => e.kind === 'wave'); if (w && !moved) { moved = true; f.fighters[1].x = w.ox + 1.2; } f.step(N, N); ev.push(...f.drain()); }
    expect(moved).toBe(true); expect(ev.some((e) => e.type === 'hit')).toBe(false);
  });
  it('a longer lever arm hits harder', () => expect(dmg(at('archimedes', 5, 'force').ev)).toBeGreaterThan(dmg(at('archimedes', 1.6, 'force').ev) + 4));
  it('a tipped fighter falls if they walk and recovers if they stand', () => {
    expect(at('archimedes', 5, 'frame', 200, { ...N, move: 1 }).ev.some((e) => e.type === 'topple')).toBe(true);
    expect(at('archimedes', 5, 'frame').ev.some((e) => e.type === 'topple')).toBe(false);
  });
  it('a guard stops alpha rays completely', () => { const { f, ev } = at('curie', 5, 'force', 200, { ...N, guard: true }); expect(ev.some((e) => e.type === 'block')).toBe(true); expect(f.fighters[1].hp).toBe(100); });
  it('radium glow falls off with distance', () => {
    const near = dmg(at('curie', 4, 'field', 330).ev), far = dmg(at('curie', 4, 'field', 330, { ...N, move: 1 }).ev); expect(near).toBeGreaterThan(9); expect(far).toBeLessThan(near * 0.75);
  });
  it('a half-life halves Insight', () => { const f = ready('curie', 'newton'); f.step({ ...N, law: 'frame' }, N); let before = 0, after = 0; for (let i = 0; i < 200 && !after; i++) { before = f.fighters[1].energy; f.step(N, N); if (f.drain().some((e) => e.type === 'hit')) after = f.fighters[1].energy; } expect(after / before).toBeCloseTo(0.5, 1); });
  it('alternating current hits out and back', () => expect(at('tesla', 4.4, 'force').ev.filter((e) => e.type === 'hit')).toHaveLength(2));
  it('resonance grows only when tapped in time', () => {
    const tap = (good: boolean) => { const f = ready('tesla', 'newton'); f.fighters[0].x = -1.5; f.fighters[1].x = 1.5; f.step({ ...N, law: 'frame' }, N); const hits: number[] = []; let since = 0; for (let i = 0; i < 260; i++) { const w = f.entities.some((e) => e.kind === 'resonance'); f.step({ ...N, strike: good && w && since === 26 }, N); since++; for (const e of f.drain()) { if (e.type === 'pulse') since = 0; if (e.type === 'hit') hits.push(e.dmg); } } return hits; };
    expect(tap(false)).toHaveLength(1); const h = tap(true); expect(h.length).toBeGreaterThanOrEqual(3); expect(h[2]).toBeGreaterThan(h[0]);
  });
  it('Noether absorbs a blow and gives it back', () => {
    const f = ready('noether', 'newton'); f.fighters[0].x = -0.6; f.fighters[1].x = 0.6; f.step({ ...N, law: 'force' }, N); run(f, 6); f.step(N, { ...N, strike: true }); const ev = run(f, 200);
    expect(ev.some((e) => e.type === 'absorb')).toBe(true); expect(Math.max(...ev.flatMap((e) => (e.type === 'hit' && e.key === 'noether.force' ? [e.dmg] : [])))).toBeGreaterThan(8.5);
  });
  it('rotational symmetry swaps the two places', () => { const { f } = at('noether', 5, 'frame'); expect(f.fighters[0].x).toBeGreaterThan(0); expect(f.fighters[1].x).toBeLessThan(0); });
});

describe('bots', () => {
  it('always finish matches, use every law, and scale with level', () => {
    let hi = 0, newton = 0, secs = 0; const used = new Set<string>(); const n = 60; let counters = 0, clashes = 0;
    for (let i = 0; i < n; i++) {
      const m = match(i % 2 ? 'newton' : 'einstein', i % 2 ? 'einstein' : 'newton', 8, 1, 100 + i);
      expect(m.winner).not.toBeNull(); if (m.winner === 0) hi++;
      const e = match('newton', 'einstein', 5, 5, 900 + i); if (e.winner === 0) newton++; secs += e.secs;
      for (const x of e.ev) { if (x.type === 'hit') used.add(x.key); if (x.type === 'counter') counters++; if (x.type === 'clash') clashes++; }
    }
    console.log({ highBeatsLow: hi / n, newtonWinrate: newton / n, avgSecs: secs / n, countersPerMatch: counters / n, clashesPerMatch: clashes / n, used: [...used].sort().join() });
    expect(hi / n).toBeGreaterThan(0.85);
    expect(newton / n).toBeGreaterThan(0.3); expect(newton / n).toBeLessThan(0.7);
    expect(used.size).toBeGreaterThanOrEqual(9);
  });
});
