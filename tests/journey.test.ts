import { beforeEach, describe, expect, it } from 'vitest';
import { edgeOf, earn, levelOf, MAX_LEVEL, progress, STAGES, stageOf } from '../src/meta/exp';
import { duelReady, loadSave, nextUp, owned, store, TRAVEL } from '../src/meta/save';
import { ROSTER } from '../src/sim/types';

const KEY = 'proof-by-combat/1', box = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } });
beforeEach(() => box.clear());

describe('the journey', () => {
  it('starts with the Dev alone, and Einstein ready for a duel', () => {
    const s = loadSave(); expect(owned(s)).toEqual(['gupta']); expect(s.side).toBe('gupta'); expect(nextUp(s)).toMatchObject({ id: 'einstein', ready: true }); expect(duelReady(s, 'newton')).toBe(false);
  });
  it('can always be finished', () => {
    const s = loadSave(); for (let i = 0; i < 400 && owned(s).length < ROSTER.length; i++) { const up = nextUp(s)!; if (up.ready) s.unlocked.push(up.id); else s.rating += 36; }
    expect(owned(s)).toHaveLength(ROSTER.length); expect([...TRAVEL].sort()).toEqual(ROSTER.filter((id) => id !== 'gupta').sort()); expect(s.unlocked.slice(-2)).toEqual(['noether', 'ravan']);
  });
  it('takes nothing from players who were here before', () => {
    box.set(KEY, JSON.stringify({ matches: 9, rating: 250, side: 'newton', unlocked: ['galileo'] })); const s = loadSave();
    expect(owned(s)).toEqual(expect.arrayContaining(['newton', 'einstein', 'aryabhata', 'bhaskara', 'sushruta', 'patanjali', 'galileo'])); expect(s.side).toBe('newton');
    store(s); expect(owned(loadSave())).toEqual(owned(s));
  });
  it('survives damaged experience', () => { for (const exp of [-5, 'x', null, 1e12]) { box.set(KEY, JSON.stringify({ exp })); const s = loadSave(); expect(s.exp).toBeGreaterThanOrEqual(0); expect(levelOf(s.exp)).toBeLessThanOrEqual(MAX_LEVEL); } });
});

describe('experience', () => {
  it('climbs to a cap in level, power and light', () => {
    let last = 0; for (let e = 0; e <= MAX_LEVEL ** 3; e += 25) { expect(levelOf(e)).toBeGreaterThanOrEqual(last); last = levelOf(e); const p = progress(e); expect(p.k).toBeGreaterThanOrEqual(0); expect(p.k).toBeLessThanOrEqual(1); }
    expect(edgeOf(0)).toBe(1); expect(edgeOf(MAX_LEVEL ** 3)).toBeCloseTo(1.25); expect(stageOf(0)).toBe(0); expect(stageOf(MAX_LEVEL ** 3)).toBe(STAGES.length - 1);
  });
  it('pays for losing too, but less', () => {
    const t = { rank: 2, counters: 1, parries: 0, duel: false }, a = loadSave(), b = loadSave(); earn(a, { ...t, won: true }); earn(b, { ...t, won: false }); expect(b.exp).toBeGreaterThan(0); expect(a.exp).toBeGreaterThan(b.exp);
    a.exp = MAX_LEVEL ** 3; earn(a, { ...t, won: true }); expect(a.exp).toBe(MAX_LEVEL ** 3);
  });
});
