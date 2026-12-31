import { describe, expect, it } from 'vitest';
import { Fight } from '../src/sim/fight';
import { answerTo, BEATS, ROSTER, type FighterId, type GameEvent, type Input, type Law } from '../src/sim/types';
import { ASSIST, BEES, BURSTS, FRACTION, HORIZON, PAGES, PRELUDE_DMG, PRELUDE_GUARDED, SPECIAL_DMG, TAXICAB, VERBOX } from '../src/sim/tuning';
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
    const hits = run(f, 420).flatMap((e) => (e.type === 'hit' && e.key === `${id}.ult` ? [e.dmg] : []));
    expect(hits).toHaveLength(id === 'curie' ? 2 : id === 'noether' ? 3 : id === 'bhaskara' ? 4 : id === 'patanjali' ? 8 : id === 'hawking' || id === 'ramanujan' ? 5 : id === 'ravan' ? 10 : id === 'gupta' ? 4 : 1); expect(hits.reduce((x, y) => x + y, 0)).toBeCloseTo(id === 'gupta' ? 34 * VERBOX.power : 34, 1);
  });
});

describe('Verbox', () => {
  const start = () => { const f = ready('gupta', 'einstein'); f.fighters[0].x = -1.2; f.fighters[1].x = 1.2; f.fighters[0].ult = 100; f.step({ ...N, ult: true }, N); while (!f.fighters[0].shield) f.step(N, N); f.drain(); return f; };
  it('lets the rival act between dives, and never strikes them on the floor', () => {
    const f = start(), d = f.fighters[1]; let locked = 0, worst = 0, free = 0, all = 0;
    while (f.fighters[0].shield > 0) { const was = d.state; f.step(N, N); all++; if (f.canAct(d)) { free++; locked = 0; } else worst = Math.max(worst, ++locked); if (f.drain().some((e) => e.type === 'hit')) expect(['down', 'getup']).not.toContain(was); }
    expect(free / all).toBeGreaterThan(0.6); expect(worst / 60).toBeLessThan(0.8);
  });
  it('waits until a rival who was knocked down is up and ready', () => {
    const f = start(), d = f.fighters[1]; d.state = 'down'; d.t = 0; d.dur = 0.75; let up = -1; for (let i = 0; i < 240; i++) { f.step(N, N); if (up < 0 && f.canAct(d)) up = i; if (f.drain().some((e) => e.type === 'hit')) { expect(up).toBeGreaterThan(0); expect((i - up) / 60).toBeGreaterThan(0.5); return; } } throw new Error('it never dived');
  });
  it('never jumps through the air or stays on the rival, whatever happens in the middle of a dive', () => {
    for (const what of ['hit', 'ko', 'none'] as const) {
      const f = start(), [p, d] = f.fighters; let last = 0, v = f.entities.find((e) => e.kind === 'verbox')!, done = false, stay = 0;
      while (v && f.entities.includes(v)) {
        f.step(N, N); const k = (v.x - p.x) / (d.x - p.x); if (Math.abs(d.x - p.x) > 1) expect(Math.abs(k - last)).toBeLessThan(0.12); last = k; stay = k > 0.95 ? stay + (f.hitstop > 0 ? 0 : 1) : 0; expect(stay).toBeLessThan(8);
        if (!done && k > 0.6 && what !== 'none') { done = true; if (what === 'hit') { d.state = 'hit'; d.t = 0; d.dur = 0.4; } else f.phase = 'ko'; }
      }
    }
  });
  it('the shield and the butterfly end together, also after a counter', () => {
    const c = start(), [g, r] = c.fighters; while (!c.canAct(g)) c.step(N, N); g.energy = r.energy = 100; c.step({ ...N, law: 'force' }, N); run(c, 6); c.step(N, { ...N, law: 'frame' }); run(c, 3); expect(r.countered).toBe(true); expect(g.shield).toBeGreaterThan(1); expect(c.entities.some((e) => e.kind === 'verbox')).toBe(true);
    const f = start(), [p, d] = f.fighters; d.ult = 100; d.state = 'idle'; f.step(N, { ...N, ult: true }); for (let i = 0; i < 400 && f.phase === 'fight'; i++) { f.step(N, N); if (p.shield > 0.1) expect(f.entities.some((e) => e.kind === 'verbox')).toBe(true); }
  });
  it('can be guarded, and jumped over', () => {
    const g = start(), a = run(g, 230, N, { ...N, guard: true }); expect(a.some((e) => e.type === 'hit')).toBe(false); expect(a.filter((e) => e.type === 'block')).toHaveLength(4); expect(g.fighters[1].hp).toBeGreaterThan(96);
    const j = start(); j.fighters[1].y = 2; j.fighters[1].vy = 1; j.fighters[1].state = 'air'; j.entities.find((e) => e.kind === 'verbox')!.amp = 0.05; expect(run(j, 8).some((e) => e.type === 'hit')).toBe(false);
  });
});

describe('special moves', () => {
  const S: Input = { ...N, special: true };
  const low = (id: FighterId, foe: FighterId = 'newton') => { const f = ready(id, foe); f.fighters[0].hp = 40; return f; };
  for (const id of ROSTER) it(`${id} special plays its cutscene and always does the same damage`, () => {
    const f = low(id, id === 'newton' ? 'einstein' : 'newton'); f.step(S, N); const ev = run(f, 600);
    expect(ev.filter((e) => e.type === 'scene')).toEqual([{ type: 'scene', side: 0 }]);
    expect(ev.flatMap((e) => (e.type === 'hit' && e.key !== 'strike' ? [[e.key, e.dmg]] : []))).toEqual([[`${id}.special`, id === 'hawking' ? PRELUDE_DMG : SPECIAL_DMG]]);
  });
  it('needs half health or less', () => { const f = ready(); f.step(S, N); expect(f.drain()).toContainEqual({ type: 'nope', side: 0, why: 'special' }); expect(f.fighters[0].state).not.toBe('spcast'); });
  it('works once per match, not once per round', () => {
    const f = low('newton'); f.step(S, N); run(f, 400); f.fighters[1].hp = 1; f.fighters[0].x = -0.6; f.fighters[1].x = 0.6; run(f, 120); f.fighters[0].x = f.fighters[1].x - 1; f.step({ ...N, strike: true }, N); run(f, 60);
    while (f.phase !== 'fight') f.step(N, N); f.drain(); expect(f.round).toBe(2); f.fighters[0].hp = 40; f.step(S, N); expect(f.drain()).toContainEqual({ type: 'nope', side: 0, why: 'spent' });
  });
  it('is stopped by a guard, with no cutscene', () => { const f = low('newton'); f.step(S, N); const ev = run(f, 200, N, { ...N, guard: true }); expect(ev.some((e) => e.type === 'block')).toBe(true); expect(ev.some((e) => e.type === 'scene')).toBe(false); });
  it('can be jumped over', () => { const f = low('newton'); f.step(S, N); run(f, 36); f.step(N, { ...N, jump: true }); expect(run(f, 200).some((e) => e.type === 'scene')).toBe(false); });
  it('a press while being hit, or in the air, is not lost', () => {
    const f = low('newton'), p = f.fighters[0]; p.state = 'hit'; p.t = 0; p.dur = 0.7; f.step(S, N); expect(p.special).toBe(false); expect(run(f, 60).some((e) => e.type === 'specialcast')).toBe(true);
    const h = low('newton'), q = h.fighters[0]; q.state = 'hit'; q.t = 0; q.dur = 0.5; h.step(S, N); expect(run(h, 60, { ...N, strike: true }).some((e) => e.type === 'specialcast')).toBe(true);
    const g = low('newton'); g.step({ ...N, jump: true }, N); run(g, 20); expect(g.fighters[0].y).toBeGreaterThan(0); g.step(S, N); expect(run(g, 70).some((e) => e.type === 'specialcast')).toBe(true);
  });
  it('Hawking gets up at once, from any distance and through a guard, a jump or an attack', () => {
    for (const how of ['far', 'guard', 'jump', 'cast'] as const) {
      const f = low('hawking'), d = f.fighters[1]; if (how === 'far') { f.fighters[0].x = -7; d.x = 7; } const foe: Input = { ...N, guard: how === 'guard' };
      if (how === 'guard') run(f, 12, N, foe); if (how === 'jump') { f.step(N, { ...N, jump: true }); run(f, 8); } if (how === 'cast') { f.step(N, { ...N, law: 'force' }); run(f, 4); } f.drain(); const hp = d.hp;
      f.step(S, foe); expect(f.scene?.t).toBeLessThan(-2); expect(f.fighters[0].state).toBe('scene'); const ev = run(f, 600, N, foe);
      expect(ev.filter((e) => e.type === 'scene' || e.type === 'sceneGo' || e.type === 'sceneEnd').map((e) => e.type)).toEqual(['scene', 'sceneGo', 'sceneEnd']); expect(hp - d.hp).toBeCloseTo(how === 'guard' ? PRELUDE_GUARDED : PRELUDE_DMG, 0);
    }
  });
  it('stops the clock and the controls while it plays', () => {
    const f = low('newton'); f.step(S, N); while (!f.scene) f.step(N, N); const t = f.time, x = f.fighters[1].x; run(f, 200, { ...N, move: 1, strike: true }, { ...N, move: 1, law: 'force' });
    expect(f.scene).not.toBeNull(); expect(f.time).toBe(t); expect(f.fighters[1].x).toBe(x);
  });
});

describe('the teammate', () => {
  const C: Input = { ...N, assist: true };
  const pair = (mate: FighterId | null = 'tesla', foe: FighterId | null = null) => { const f = new Fight('newton', 'einstein', undefined, [mate, foe]); while (f.phase !== 'fight') f.step(N, N); f.drain(); return f; };
  for (const id of ROSTER.filter((q) => q !== 'newton')) it(`${id} comes when called, plays their own film and deals the same as anybody`, () => {
    const f = pair(id); f.step(C, N); const ev = run(f, 600);
    expect(ev.filter((e) => e.type === 'scene')).toEqual([{ type: 'scene', side: 0, who: id }]);
    expect(ev.flatMap((e) => (e.type === 'hit' ? [[e.key, e.dmg]] : []))).toEqual([[`${id}.special`, ASSIST.dmg]]);
  });
  it('comes once per match, at any health, and leaves the own special alone', () => {
    const f = pair(); f.step(C, N); run(f, 400); expect(f.fighters[0].special).toBe(false); f.step(C, N); expect(f.drain()).toContainEqual({ type: 'nope', side: 0, why: 'called' });
    f.fighters[1].hp = 1; f.fighters[0].x = f.fighters[1].x - 1; while (f.fighters[1].state !== 'idle') f.step(N, N); f.fighters[0].x = f.fighters[1].x - 1; f.step({ ...N, strike: true }, N); run(f, 60);
    while (f.phase !== 'fight') f.step(N, N); expect(f.round).toBe(2); expect(f.fighters[0].mate).toBe('tesla'); f.drain(); f.step(C, N); expect(f.drain()).toContainEqual({ type: 'nope', side: 0, why: 'called' });
  });
  it('nobody comes when nobody was chosen', () => { const f = pair(null); f.step(C, N); expect(f.drain()).toContainEqual({ type: 'nope', side: 0, why: 'mate' }); expect(f.aids).toEqual([null, null]); });
  it('is stopped by a guard and missed by a jump, and does not come back', () => {
    const f = pair(); f.step(C, N); const ev = run(f, 120, N, { ...N, guard: true }); expect(ev.some((e) => e.type === 'block')).toBe(true); expect(ev.some((e) => e.type === 'scene')).toBe(false); expect(f.fighters[1].hp).toBeGreaterThan(95);
    const g = pair(); g.step(C, N); run(g, 14); g.step(N, { ...N, jump: true }); expect(run(g, 200).some((e) => e.type === 'scene')).toBe(false); expect(g.canCall(g.fighters[0])).toBe(false);
  });
  it('is remembered by a checkpoint', () => { const f = pair(); f.step(C, N); run(f, 400); const g = new Fight('newton', 'einstein', undefined, ['tesla', null]); g.restore(f.checkpoint()); expect(g.canCall(g.fighters[0])).toBe(false); });
  it('may be called again if somebody else had their film first', () => { const f = pair('tesla', 'curie'); f.step(C, C); run(f, 60); expect(f.scene).not.toBeNull(); expect(f.fighters.filter((p) => p.called)).toHaveLength(1); });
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
  it('the half-chord hits hardest in the middle of its span', () => { const mid = dmg(at('aryabhata', 4, 'force').ev); expect(mid).toBeGreaterThan(dmg(at('aryabhata', 1.6, 'force').ev) + 3); expect(mid).toBeGreaterThan(dmg(at('aryabhata', 7, 'force').ev) + 3); });
  it('the full shadow is darker than the half shadow', () => {
    const drop = (off: number) => { const f = ready('aryabhata', 'newton'); f.step({ ...N, law: 'field' }, N); let moved = false; const ev: GameEvent[] = []; for (let i = 0; i < 200; i++) { const s = f.entities.find((e) => e.kind === 'eclipse'); if (s && !moved) { moved = true; f.fighters[1].x = s.x + off; } f.step(N, N); ev.push(...f.drain()); } return dmg(ev); };
    expect(drop(0)).toBeCloseTo(drop(1.5) * 2, 1); expect(drop(1.5)).toBeGreaterThan(0); expect(drop(2.6)).toBe(0);
  });
  it('from the turning Earth, left and right are swapped', () => { const f = ready('aryabhata', 'newton'); f.step({ ...N, law: 'frame' }, N); while (f.fighters[1].flip <= 0) f.step(N, N); while (f.fighters[1].state !== 'idle') f.step(N, N); const x = f.fighters[1].x; run(f, 15, N, { ...N, move: 1 }); expect(f.fighters[1].x).toBeLessThan(x); });
  it('the perpetual wheel runs down', () => expect(dmg(at('bhaskara', 2, 'force').ev)).toBeGreaterThan(dmg(at('bhaskara', 8, 'force').ev) + 4));
  it('jumping does not escape the pull of the Earth', () => {
    const f = ready('bhaskara', 'newton'); f.step({ ...N, law: 'field' }, N); while (!f.entities.length) f.step(N, N); run(f, 32); f.step(N, { ...N, jump: true }); expect(dmg(run(f, 100))).toBeGreaterThan(0);
  });
  it('the cyclic method returns to its starting point', () => { const f = ready('bhaskara', 'newton'); f.step({ ...N, law: 'frame' }, N); while (f.fighters[1].loopT <= 0) f.step(N, N); const x = f.fighters[1].x; let back = NaN; for (let i = 0; i < 100; i++) { f.step(N, { ...N, move: 1 }); if (f.drain().some((e) => e.type === 'swap')) back = f.fighters[1].x; } expect(back).toBe(x); });
  it('the bees of the Lilavati add up to fifteen', () => { expect(BEES.reduce((a, b) => a + b, 0)).toBe(15); expect(BEES[0]).toBe(15 / 5); expect(BEES[1]).toBe(15 / 3); expect(BEES[2]).toBe(3 * (BEES[1] - BEES[0])); });
  it('the thread draws the opponent close', () => { const { f } = at('sushruta', 5.5, 'force', 120); expect(Math.abs(f.fighters[1].x - f.fighters[0].x)).toBeLessThan(2.6); });
  it('the cleansing smoke heals the surgeon who stands in it', () => { const f = ready('sushruta', 'newton'); f.fighters[0].hp = 60; f.step({ ...N, law: 'field' }, N); run(f, 260); expect(f.fighters[0].hp).toBeGreaterThan(63); });
  it('a struck marma leaves the arms numb', () => { const f = ready('sushruta', 'newton'); f.step({ ...N, law: 'frame' }, N); while (f.fighters[1].numb <= 0) f.step(N, N); while (f.fighters[1].state !== 'idle') f.step(N, N); const ev = run(f, 10, N, { ...N, strike: true }); expect(ev).toContainEqual({ type: 'nope', side: 1, why: 'numb' }); expect(ev.some((e) => e.type === 'whoosh')).toBe(false); });
  it('a still mind breathes harder', () => {
    const blow = (n: number) => { const f = ready('patanjali', 'newton'); run(f, 30, { ...N, move: -1 }); run(f, n); f.step({ ...N, law: 'force' }, N); return dmg(run(f, 200)); };
    expect(blow(130)).toBeGreaterThan(blow(1) + 2);
  });
  it('Om sounds three times', () => expect(at('patanjali', 4, 'field').ev.filter((e) => e.type === 'hit')).toHaveLength(3));
  it('nirodha stills the feet', () => { const f = ready('patanjali', 'newton'); f.step({ ...N, law: 'frame' }, N); while (f.fighters[1].root <= 0) f.step(N, N); while (f.fighters[1].state !== 'idle') f.step(N, N); const x = f.fighters[1].x; run(f, 20, N, { ...N, move: 1 }); expect(f.fighters[1].x).toBeCloseTo(x, 1); });
  it('radiation comes from both sides of the horizon', () => { const hits = at('hawking', 4, 'force').ev.flatMap((e) => (e.type === 'hit' ? [e.dir] : [])); expect(hits).toEqual([1, -1]); });
  it('a horizon grows and never shrinks', () => { const f = ready('hawking', 'newton'); f.step({ ...N, law: 'field' }, N); const r: number[] = []; for (let i = 0; i < 160; i++) { const h = f.entities.find((e) => e.kind === 'horizon'); if (h) r.push(h.amp); f.step(N, N); } expect(r.every((v, i) => !i || v >= r[i - 1])).toBe(true); expect(r.at(-1)).toBeCloseTo(HORIZON.max, 1); });
  it('frame dragging leaves him on the far side', () => { const { f } = at('hawking', 5, 'frame', 75); expect(f.fighters[0].x).toBeGreaterThan(f.fighters[1].x); });
  it('a black hole shines ever faster and ever brighter until it is gone', () => { for (let i = 2; i < BURSTS.length; i++) { expect(BURSTS[i][0] - BURSTS[i - 1][0]).toBeLessThan(BURSTS[i - 1][0] - BURSTS[i - 2][0]); expect(BURSTS[i][1]).toBeGreaterThan(BURSTS[i - 1][1]); } expect(BURSTS.reduce((a, b) => a + b[1], 0)).toBe(15); });
  it('every term of the series is half of the one before, and the sum stays below its limit', () => { const h = at('ramanujan', 4, 'force').ev.flatMap((e) => (e.type === 'hit' ? [e.dmg] : [])); expect(h).toHaveLength(4); for (let i = 1; i < 4; i++) expect(h[i]).toBeCloseTo(h[i - 1] / 2, 5); expect(h.reduce((a, b) => a + b, 0)).toBeLessThan(18.01); });
  it('1729 can be reached in two ways, and both come to the same', () => {
    const drop = (off: number) => { const f = ready('ramanujan', 'newton'); f.step({ ...N, law: 'field' }, N); let moved = false; const ev: GameEvent[] = []; for (let i = 0; i < 200; i++) { const s = f.entities.find((e) => e.kind === 'taxicab'); if (s && !moved) { moved = true; f.fighters[1].x = s.x + off; } f.step(N, N); ev.push(...f.drain()); } return dmg(ev); };
    expect(1 ** 3 + 12 ** 3).toBe(1729); expect(9 ** 3 + 10 ** 3).toBe(1729); expect(drop(0)).toBeGreaterThan(5); expect(drop(1.8)).toBeCloseTo(drop(0), 5); expect(drop(TAXICAB.outer + 0.3)).toBe(0);
  });
  it('the continued fraction leaves only the golden ratio of a blow', () => {
    let r = 1; for (let i = 0; i < 20; i++) r = 1 / (1 + r); expect(FRACTION.ratio).toBeCloseTo(r, 3);
    const f = ready('ramanujan', 'newton'); f.step({ ...N, law: 'frame' }, N); while (f.fighters[1].less <= 0) f.step(N, N); while (f.fighters[1].state !== 'idle') f.step(N, N); f.fighters[0].x = f.fighters[1].x - 1; f.drain(); f.step(N, { ...N, strike: true }); expect(run(f, 20).flatMap((e) => (e.type === 'hit' ? [e.dmg] : []))[0]).toBeCloseTo(4 * FRACTION.ratio, 5);
  });
  it('the pages of the notebook add up to one', () => expect(PAGES.reduce<number>((a, b) => a + b, 0)).toBe(1));
  it('rotational symmetry swaps the two places', () => { const { f } = at('noether', 5, 'frame'); expect(f.fighters[0].x).toBeGreaterThan(0); expect(f.fighters[1].x).toBeLessThan(0); });
});

describe('bots', () => {
  it('gives neither side of the arena an advantage', () => {
    let left = 0; const n = 240;
    for (let i = 0; i < n; i++) { const id = ROSTER[i % ROSTER.length]; if (match(id, id, 6, 6, 5000 + i * 31).winner === 0) left++; }
    expect(left / n).toBeGreaterThan(0.4); expect(left / n).toBeLessThan(0.6);
  }, 90000);
  it('always finish matches, use every law, and scale with level', () => {
    let hi = 0, newton = 0, secs = 0; const used = new Set<string>(); const n = 60; let counters = 0, clashes = 0;
    for (let i = 0; i < n; i++) {
      const m = match(i % 2 ? 'newton' : 'einstein', i % 2 ? 'einstein' : 'newton', 8, 1, 100 + i);
      expect(m.winner).not.toBeNull(); if (m.winner === 0) hi++;
      const e = match('newton', 'einstein', 5, 5, 900 + i); if (e.winner === 0) newton++; secs += e.secs;
      // twice as many, from both sides: 60 matches alone can be off by a sixth
      if (match('einstein', 'newton', 5, 5, 900 + i).winner === 1) newton++;
      for (const x of e.ev) { if (x.type === 'hit') used.add(x.key); if (x.type === 'counter') counters++; if (x.type === 'clash') clashes++; }
    }
    console.log({ highBeatsLow: hi / n, newtonWinrate: newton / (2 * n), avgSecs: secs / n, countersPerMatch: counters / n, clashesPerMatch: clashes / n, used: [...used].sort().join() });
    expect(hi / n).toBeGreaterThan(0.85);
    expect(newton / (2 * n)).toBeGreaterThan(0.3); expect(newton / (2 * n)).toBeLessThan(0.7);
    expect(used.size).toBeGreaterThanOrEqual(9);
  }, 90000);
});
