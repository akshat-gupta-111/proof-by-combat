import { beforeEach, describe, expect, it } from 'vitest';
import { loadSave, store, today, usualMate, type Run } from '../src/meta/save';
import { chapterOpen, HEROES, nextChapter, STORIES, storyDone } from '../src/meta/stories';
import { score, THEMES } from '../src/audio/music';
import { STRIKES } from '../src/sim/tuning';
import { Fight } from '../src/sim/fight';
import { ROSTER, type Input } from '../src/sim/types';

const KEY = 'proof-by-combat/1', box = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } });
beforeEach(() => box.clear());

describe('stories', () => {
  it('gives everybody a story of the same length, against each of the others once and the final boss last', () => {
    for (const id of HEROES) {
      const all = STORIES[id].chapters; expect(all, id).toHaveLength(15); expect(all[14].foe).toBe('ravan'); expect(all.map((c) => c.foe).sort(), id).toEqual(ROSTER.filter((q) => q !== id).sort());
      const s = loadSave(); s.hero = id; for (let n = 0; n < all.length; n++) { expect(nextChapter(s, id)).toBe(n); expect(chapterOpen(s, id, n)).toBe(true); if (n + 1 < all.length) expect(chapterOpen(s, id, n + 1)).toBe(false); s.chapters[id] = n + 1; }
      expect(storyDone(s, id)).toBe(true);
    }
  });
  it('tells every chapter with about the same care', () => {
    const words = HEROES.map((id) => STORIES[id].chapters.reduce((n, c) => { expect(c.before, c.title).toHaveLength(2); for (const t of [c.title, ...c.before, c.after]) { expect(t.length, c.title).toBeGreaterThan(2); expect(t.length, c.title).toBeLessThan(330); } return n + [...c.before, c.after].join(' ').split(' ').length; }, 0));
    expect(Math.max(...words) / Math.min(...words), words.join()).toBeLessThan(1.45);
    const titles = HEROES.flatMap((id) => STORIES[id].chapters.map((c) => `${id} ${c.title}`)); expect(new Set(titles).size).toBe(titles.length);
  });
  it('has no dashes that stand in for a sentence', () => { expect(JSON.stringify(STORIES)).not.toMatch(/—|–| - /); });
});

const run = (o: Partial<Run> = {}): Run => { const f = new Fight('gupta', 'einstein'); return { me: 'gupta', foe: 'einstein', place: 'newton', sky: 'day', level: 0, duel: true, trial: false, daily: '', chapter: 0, mate: null, tally: { counters: 1, parries: 0, perfect: false }, landed: { 'gupta.force': 2 }, hurt: { force: 3, field: 0, frame: 0 }, at: f.checkpoint(), ...o }; };
describe('checkpoints', () => {
  it('remember the teammate, and take along only somebody who is on the team', () => {
    const s = loadSave(); s.hero = 'gupta'; s.unlocked = ['newton', 'curie']; expect(usualMate(s, 'gupta', 'einstein')).toBe('curie'); expect(usualMate(s, 'gupta', 'curie')).toBe('newton'); expect(usualMate(s, 'newton', 'curie')).toBe('gupta');
    s.mate = 'newton'; expect(usualMate(s, 'gupta', 'einstein')).toBe('newton'); s.mate = 'none'; expect(usualMate(s, 'gupta', 'einstein')).toBeNull(); s.unlocked = []; s.mate = ''; expect(usualMate(s, 'gupta', 'einstein')).toBeNull();
    s.unlocked = ['newton']; s.run = run({ mate: 'newton' }); store(s); expect(loadSave().run?.mate).toBe('newton'); s.run = run({ mate: 'tesla' }); store(s); expect(loadSave().run?.mate).toBeNull();
  });
  it('open the two new chapters for somebody who had finished a story of thirteen', () => {
    box.set(KEY, JSON.stringify({ hero: 'gupta', matches: 20, exp: {}, unlocked: ROSTER.filter((q) => !['gupta', 'hawking', 'ramanujan'].includes(q)), chapters: { gupta: 13, newton: 4 } })); const s = loadSave();
    expect(s.chapters).toEqual({ gupta: 12, newton: 4 }); expect(s.unlocked).toContain('ravan'); s.chapters.gupta = 15; store(s); expect(loadSave().chapters.gupta).toBe(15);
  });
  it('come back from the browser exactly as they were', () => { const s = loadSave(); s.hero = 'gupta'; s.run = run(); s.chapters.newton = 2; s.unlocked.push('newton'); store(s); const t = loadSave(); expect(t.run).toEqual(s.run); expect(t.chapters).toEqual({ newton: 2 }); });
  it('are dropped when they are damaged, outdated or not earned', () => {
    const at = run().at, bad: unknown[] = ['x', 5, [], {}, run({ me: 'nobody' as never }), run({ foe: 'gupta' }), run({ level: 99 }), run({ sky: 'pink' as never }), run({ daily: '2020-1-1' }), run({ me: 'tesla' }), run({ trial: true, me: 'tesla' }),
      run({ at: { ...at, round: 3 } }), run({ at: { ...at, round: 7 } }), run({ at: { ...at, spirit: [1e9, 0] } }), run({ at: { ...at, who: [{ ...at.who[0], wins: 2 }, at.who[1]] } }), run({ at: null as never })];
    for (const b of bad) { box.set(KEY, JSON.stringify({ hero: 'gupta', run: b })); expect(loadSave().run, JSON.stringify(b)).toBeNull(); }
    box.set(KEY, JSON.stringify({ hero: 'gupta', run: run({ daily: today() }) })); expect(loadSave().run?.daily).toBe(today());
  });
  it('carry a fight on as if it had never stopped', () => {
    const press = (t: number, side: number): Input => ({ move: side ? 0 : 1, guard: false, strike: t % 14 === 0 && !side, law: t % 190 === 100 ? 'force' : undefined });
    const a = new Fight('newton', 'curie'); a.drain(); let t = 0; for (; a.round === 1 && t < 9000; t++) a.step(press(t, 0), press(t, 1)); expect(a.round).toBe(2);
    const b = new Fight('newton', 'curie'); b.restore(JSON.parse(JSON.stringify(a.checkpoint()))); expect(b.drain()).toEqual([{ type: 'round', n: 2 }]); a.drain();
    const look = (f: Fight) => JSON.stringify([f.fighters.map((p) => [p.x, p.y, p.hp, p.ult, p.energy, p.wins, p.state, p.special]), f.spirit.full, f.round, f.winner]);
    for (let i = 0; i < 1500; i++) { a.step(press(i, 0), press(i, 1)); b.step(press(i, 0), press(i, 1)); } expect(look(b)).toBe(look(a));
  });
});

describe('music', () => {
  it('has whole bars in every piece', () => { for (const [id, t] of Object.entries(THEMES)) { expect(t.fig.length, id).toBe(t.steps); expect(t.tune.length, id).toBe(t.steps * 2); expect(t.bars.length, id).toBe(8); } });
  it('is equally loud, never broken and loops without a click', () => {
    for (const id of ROSTER) {
      const { L, R } = score(id); let sum = 0, peak = 0, jump = 0; for (let i = 0; i < L.length; i++) { sum += L[i] * L[i] + R[i] * R[i]; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); if (i) jump = Math.max(jump, Math.abs(L[i] - L[i - 1])); }
      const rms = Math.sqrt(sum / L.length / 2); expect(rms, id).toBeGreaterThan(0.15); expect(rms, id).toBeLessThan(0.19); expect(peak, id).toBeLessThan(2.2); expect(Math.abs(L[0] - L[L.length - 1]), id).toBeLessThanOrEqual(jump);
    }
  }, 60000);
  it('makes Noether’s melody and figure mirror images of themselves', () => { const T = THEMES.noether; expect([...T.fig].reverse()).toEqual(T.fig); expect([...T.tune].reverse()).toEqual(T.tune); expect([...T.bars].reverse()).toEqual(T.bars); });
});
describe('strikes', () => { it('hit in time, chain in time and never outdo each other by much', () => { for (const id of ROSTER) { const s = STRIKES[id]; let sum = 0; for (const b of s) { expect(b.end - b.hit, id).toBeGreaterThan(0.1); sum += b.dmg; } expect(sum, id).toBeGreaterThanOrEqual(12); expect(sum, id).toBeLessThanOrEqual(16); } }); });
