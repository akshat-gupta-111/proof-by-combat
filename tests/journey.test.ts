import { beforeEach, describe, expect, it } from 'vitest';
import { edgeOf, earn, expOf, levelOf, MAX_LEVEL, progress, STAGES, stageOf } from '../src/meta/exp';
import { loadSave, owned, store, storyLevel } from '../src/meta/save';
import { duelReady, HEROES, nextUp, pathTo, STORIES, team } from '../src/meta/stories';
import { ROSTER } from '../src/sim/types';

const KEY = 'proof-by-combat/1', box = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } });
beforeEach(() => box.clear());

describe('the journey', () => {
  it('starts with nobody chosen, and offers everybody except the final boss', () => { const s = loadSave(); expect(s.hero).toBe(''); expect(owned(s)).toEqual([]); expect([...HEROES]).toEqual(ROSTER.filter((id) => id !== 'ravan')); });
  it('brings everybody onto the team, whoever the player starts with', () => {
    for (const hero of HEROES) {
      const s = loadSave(); s.hero = hero; expect(team(s)).toEqual([]);
      STORIES[hero].chapters.forEach((c, n) => { expect(nextUp(s, hero)).toEqual({ id: c.foe, before: 0 }); expect(duelReady(s, hero, c.foe)).toBe(true); s.chapters[hero] = n + 1; s.unlocked.push(c.foe); });
      expect(owned(s)).toHaveLength(ROSTER.length); expect(s.unlocked.at(-1)).toBe('ravan'); expect(nextUp(s, hero)).toBeNull();
    }
  });
  it('always leaves a way to win over somebody who is still missing', () => {
    // a rival lost sight of in one story can still be met in another
    const s = loadSave(); s.hero = 'curie'; s.unlocked = ['newton']; s.chapters.curie = 13; expect(pathTo(s, 'curie', 'tesla')).toBe('newton'); expect(pathTo(s, 'newton', 'ravan')).toBe('newton');
  });
  it('gets harder from chapter to chapter, and kinder after a lost match', () => {
    const s = loadSave(); let last = 0; for (let n = 0; n < 13; n++) { const l = storyLevel(s, n, 'ravan'); expect(l).toBeGreaterThanOrEqual(last); last = l; } expect(storyLevel(s, 0, 'einstein')).toBe(0); expect(last).toBeGreaterThanOrEqual(6); s.duels.ravan = 2; expect(storyLevel(s, 12, 'ravan')).toBe(last - 2);
  });
  it('takes nothing from players who were here before', () => {
    box.set(KEY, JSON.stringify({ matches: 9, rating: 250, side: 'newton', unlocked: ['galileo'] })); const s = loadSave(); expect(s.hero).toBe('gupta');
    expect(owned(s)).toEqual(expect.arrayContaining(['gupta', 'newton', 'einstein', 'aryabhata', 'bhaskara', 'sushruta', 'patanjali', 'galileo'])); expect(s.side).toBe('newton');
    store(s); expect(owned(loadSave())).toEqual(owned(s));
  });
  it('counts Gupta Ji’s old duels as chapters and keeps his experience', () => {
    box.set(KEY, JSON.stringify({ matches: 9, rating: 250, exp: 700, side: 'gupta', unlocked: ['einstein', 'newton', 'raman'] })); const s = loadSave(); expect(s.chapters).toEqual({ gupta: 2 }); expect(s.exp).toEqual({ gupta: 700 }); expect(nextUp(s, 'gupta')).toEqual({ id: 'galileo', before: 0 });
  });
  it('survives damaged experience', () => { for (const exp of [-5, 'x', null, 1e12]) { box.set(KEY, JSON.stringify({ exp })); const s = loadSave(); const e = expOf(s, 'gupta'); expect(e).toBeGreaterThanOrEqual(0); expect(levelOf(e)).toBeLessThanOrEqual(MAX_LEVEL); } });
});

describe('experience', () => {
  it('climbs to a cap in level, power and light', () => {
    let last = 0; for (let e = 0; e <= MAX_LEVEL ** 3; e += 25) { expect(levelOf(e)).toBeGreaterThanOrEqual(last); last = levelOf(e); const p = progress(e); expect(p.k).toBeGreaterThanOrEqual(0); expect(p.k).toBeLessThanOrEqual(1); }
    expect(edgeOf(0)).toBe(1); expect(edgeOf(MAX_LEVEL ** 3)).toBeCloseTo(1.25); expect(stageOf(0)).toBe(0); expect(stageOf(MAX_LEVEL ** 3)).toBe(STAGES.length - 1);
  });
  it('pays for losing too, but less', () => {
    const t = { rank: 2, counters: 1, parries: 0, duel: false }, a = loadSave(), b = loadSave(); earn(a, 'curie', { ...t, won: true }); earn(b, 'curie', { ...t, won: false }); expect(expOf(b, 'curie')).toBeGreaterThan(0); expect(expOf(a, 'curie')).toBeGreaterThan(expOf(b, 'curie')); expect(expOf(a, 'gupta')).toBe(0);
    a.exp.curie = MAX_LEVEL ** 3; earn(a, 'curie', { ...t, won: true }); expect(expOf(a, 'curie')).toBe(MAX_LEVEL ** 3);
  });
});
