import type { Checkpoint } from '../sim/fight';
import type { FighterId, Law, LawKey, Mods } from '../sim/types';
import { NO_MODS, ROSTER } from '../sim/types';
import { newHabits, type Habits } from '../ai/bot';
import { defaultKeys, tidyKeys, type Keys } from './controls';
import { LAWS } from './laws';
import type { Sky } from '../render/arena';
import { MAX_LEVEL } from './exp';
import { COMBOS, type ComboId } from '../sim/combos';

const KEY = 'proof-by-combat/1';
export interface Save {
  rating: number; side: FighterId; matches: number; wins: number; streak: number; best: number; lossRun: number;
  laws: Partial<Record<LawKey, number>>; asked: number; right: number; habits: Habits; sound: boolean; daily: string; coached: boolean;
  /** scientists won in a duel, duels lost so far, gold outfits earned and hidden, and the day the free trial was used */
  unlocked: FighterId[]; duels: Partial<Record<FighterId, number>>; gold: FighterId[]; plain: boolean; trial: string;
  /** the player's own key for every action */
  keys: Keys;
  /** the character this player started with; empty until they have chosen */
  hero: FighterId | '';
  /** everybody's experience points, and whether the film has been watched */
  exp: Partial<Record<FighterId, number>>; story: boolean;
  /** how often each combo has been finished */
  combos: Partial<Record<ComboId, number>>;
  /** chapters finished in each character's own story, and the solo match to carry on with */
  chapters: Partial<Record<FighterId, number>>; run: Run | null;
  /** the teammate taken along last time; 'none' is a choice as well, and empty means never asked */
  mate: FighterId | 'none' | '';
  /** how many chapters a story had when this was saved: two rivals joined every story later */
  tale: number;
}
/** A solo match as it stood when its current round began. It lives in this browser only, like the rest of the save. */
export interface Run {
  me: FighterId; foe: FighterId; mate: FighterId | null; place: FighterId; sky: Sky; level: number; duel: boolean; trial: boolean;
  /** the day of a daily experiment, and the chapter of a story match */
  daily: string; chapter: number | null;
  tally: { counters: number; parries: number; perfect: boolean }; landed: Partial<Record<LawKey, number>>; hurt: Record<Law, number>;
  at: Checkpoint;
}
const TALE = 15;
const fresh = (): Save => ({ rating: 0, side: 'gupta', matches: 0, wins: 0, streak: 0, best: 0, lossRun: 0, laws: {}, asked: 0, right: 0, habits: newHabits(), sound: true, daily: '', coached: false, unlocked: [], duels: {}, gold: [], plain: false, trial: '', keys: defaultKeys(), hero: '', exp: {}, story: false, combos: {}, chapters: {}, run: null, mate: '', tale: TALE });

export function loadSave(): Save {
  const d = fresh();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>;
    for (const k of ['rating', 'matches', 'wins', 'streak', 'best', 'lossRun', 'asked', 'right'] as const) if (Number.isFinite(raw[k]) && raw[k]! >= 0) d[k] = raw[k]!;
    const ids = (v: unknown): FighterId[] => (Array.isArray(v) ? ROSTER.filter((id) => v.includes(id)) : []);
    d.unlocked = ids(raw.unlocked);
    // everybody used to start as Gupta Ji: whoever has already played keeps him as their starting character
    if (ROSTER.includes(raw.hero as FighterId) && !HIDDEN.includes(raw.hero as FighterId)) d.hero = raw.hero as FighterId; else if (raw.matches! > 0 || d.unlocked.length) d.hero = 'gupta';
    // six scientists used to be free: whoever played then keeps them, because nothing earned is taken away
    if (raw.exp === undefined && raw.matches! > 0) for (const id of ONCE_FREE) if (!d.unlocked.includes(id)) d.unlocked.push(id);
    d.unlocked = d.unlocked.filter((id) => id !== d.hero);
    // experience was a single number while only Gupta Ji had any
    const exp: Save['exp'] = typeof raw.exp === 'number' ? { gupta: raw.exp } : raw.exp && typeof raw.exp === 'object' ? raw.exp : {}; for (const id of ROSTER) { const n = exp[id]; if (Number.isFinite(n) && n! > 0) d.exp[id] = Math.min(n!, MAX_LEVEL ** 3); }
    d.story = raw.story === true; d.gold = ids(raw.gold); d.plain = raw.plain === true;
    if (raw.duels && typeof raw.duels === 'object') for (const id of ROSTER) if (Number.isFinite(raw.duels[id])) d.duels[id] = raw.duels[id];
    if (typeof raw.trial === 'string') d.trial = raw.trial;
    if (raw.side && owns(d, raw.side)) d.side = raw.side;
    if (typeof raw.sound === 'boolean') d.sound = raw.sound;
    if (typeof raw.daily === 'string') d.daily = raw.daily;
    d.coached = raw.coached === true; d.keys = tidyKeys(raw.keys);
    if (raw.laws && typeof raw.laws === 'object') d.laws = Object.fromEntries(Object.entries(raw.laws).filter(([k, v]) => k in LAWS && Number.isFinite(v))) as Save['laws'];
    if (raw.combos && typeof raw.combos === 'object') for (const { id } of COMBOS) if (Number.isFinite(raw.combos[id]) && raw.combos[id]! > 0) d.combos[id] = raw.combos[id];
    if (raw.habits) for (const k of Object.keys(d.habits) as (keyof Habits)[]) if (Number.isFinite(raw.habits[k])) d.habits[k] = raw.habits[k];
    if (raw.chapters && typeof raw.chapters === 'object') for (const id of ROSTER) { const n = raw.chapters[id]; if (Number.isInteger(n) && n! > 0 && n! <= TALE) d.chapters[id] = raw.tale === TALE ? n : Math.min(n!, TALE - 3); }
    // Gupta Ji's story used to be told by whom he had won over
    else if (d.hero === 'gupta') { const n = JOURNEY.findIndex((id) => !owns(d, id)), done = n < 0 ? JOURNEY.length : n; if (done) d.chapters.gupta = done; }
    if (raw.mate === 'none' || owned(d).includes(raw.mate as FighterId)) d.mate = raw.mate!;
    // the last chapter of a saved match used to be an earlier one
    d.run = raw.tale === TALE || !((raw.run?.chapter ?? 0) >= TALE - 3) ? tidyRun(raw.run, d) : null;
  } catch { /* private mode or damaged data: start clean */ }
  return d;
}
/** A damaged, outdated or impossible checkpoint is simply not offered. */
function tidyRun(v: unknown, s: Save): Run | null {
  const r = v as Run | null; if (!r || typeof r !== 'object') return null;
  const id = (q: unknown) => ROSTER.includes(q as FighterId), num = (q: unknown, a: number, b: number) => typeof q === 'number' && q >= a && q <= b, c = r.at;
  if (!id(r.me) || !id(r.foe) || !id(r.place) || r.me === r.foe || !['day', 'sunset', 'night'].includes(r.sky) || !num(r.level, 0, 9)) return null;
  if (!c || !num(c.round, 1, 3) || !Array.isArray(c.who) || c.who.length !== 2 || !Array.isArray(c.spirit) || c.spirit.length !== 2 || !c.spirit.every((q) => num(q, 0, 100))) return null;
  if (!c.who.every((w) => w && num(w.wins, 0, 1) && num(w.ult, 0, 100) && num(w.energy, 0, 100) && typeof w.special === 'boolean') || c.who[0].wins + c.who[1].wins !== c.round - 1) return null;
  if (r.daily && r.daily !== today()) return null; // yesterday's experiment is over
  if (r.trial ? s.trial !== today() : !owns(s, r.me)) return null;
  const count = (q: unknown) => (num(q, 0, 999) ? (q as number) : 0), laws: Run['landed'] = {}; for (const [k, n] of Object.entries(r.landed ?? {})) if (k in LAWS && count(n)) laws[k as LawKey] = count(n);
  const who = c.who.map((w) => ({ wins: w.wins, ult: w.ult, energy: w.energy, special: w.special, called: w.called === true })) as Checkpoint['who'];
  const mate = id(r.mate) && r.mate !== r.me && r.mate !== r.foe && owns(s, r.mate!) ? r.mate : null;
  return { me: r.me, foe: r.foe, mate, place: r.place, sky: r.sky, level: Math.round(r.level), duel: r.duel === true && r.chapter !== null && !owns(s, r.foe), trial: r.trial === true, daily: typeof r.daily === 'string' ? r.daily : '', chapter: Number.isInteger(r.chapter) && num(r.chapter, 0, 20) ? r.chapter : null,
    tally: { counters: count(r.tally?.counters), parries: count(r.tally?.parries), perfect: r.tally?.perfect === true }, landed: laws, hurt: { force: count(r.hurt?.force), field: count(r.hurt?.field), frame: count(r.hurt?.frame) }, at: { round: c.round, spirit: [c.spirit[0], c.spirit[1]], who } };
}
export function store(s: Save): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable: play on */ } }

export const RANKS = ['Curious mind', 'Student', 'Undergraduate', 'Graduate', 'Doctor', 'Postdoc', 'Lecturer', 'Professor', 'Fellow', 'Laureate'] as const;
export const rankOf = (r: number): number => Math.min(RANKS.length - 1, Math.floor(r / 100));
/** The CPU matches your rank, and openly eases off after two straight losses. */
export const botLevel = (s: Save): number => Math.max(0, rankOf(s.rating) - (s.lossRun >= 2 ? 1 : 0));
export const skiesFor = (rank: number): Sky[] => (rank >= 4 ? ['day', 'sunset', 'night'] : rank >= 2 ? ['day', 'sunset'] : ['day']);
export const UNLOCKS: Record<number, string> = { 2: 'Sunset skies unlocked', 3: 'The CPU now studies your habits', 4: 'Night skies unlocked' };

/* ---------------- the roster: won in the stories (stories.ts), never sold, never taken away ---------------- */
const ONCE_FREE: readonly FighterId[] = ['newton', 'einstein', 'aryabhata', 'bhaskara', 'sushruta', 'patanjali'];
/** the order in which Gupta Ji meets the others */
const JOURNEY: readonly FighterId[] = ['einstein', 'newton', 'galileo', 'aryabhata', 'raman', 'bhaskara', 'archimedes', 'sushruta', 'curie', 'patanjali', 'tesla', 'noether', 'ramanujan', 'hawking', 'ravan'];
/** kept secret until his duel opens, and nobody can start with him: the final boss */
export const HIDDEN: readonly FighterId[] = ['ravan'];
export const owns = (s: Save, id: FighterId): boolean => id === s.hero || s.unlocked.includes(id);
export const owned = (s: Save): FighterId[] => ROSTER.filter((id) => owns(s, id));
/** who could come along to this fight, and who does unless the player says otherwise: the last choice, or else the newest of the team */
export const teammates = (s: Save, me: FighterId, foe: FighterId): FighterId[] => owned(s).filter((id) => id !== me && id !== foe);
export function usualMate(s: Save, me: FighterId, foe: FighterId): FighterId | null {
  const pool = teammates(s, me, foe); if (s.mate === 'none' || !pool.length) return null;
  return s.mate && pool.includes(s.mate) ? s.mate : [...s.unlocked].reverse().find((id) => pool.includes(id)) ?? pool[0];
}
/** Rivals get stronger from chapter to chapter, and with the player's rank. Every lost match makes the next attempt a little kinder. */
export const storyLevel = (s: Save, n: number, foe: FighterId): number => Math.max(0, Math.min(9, Math.max(Math.round(n * 0.6), rankOf(s.rating) + (n ? 1 : 0))) - (s.duels[foe] ?? 0));
const dayNo = (d = new Date()): number => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5 + 0.5);
/** one free match a day as somebody you have not unlocked yet */
export function trialFor(s: Save, d = new Date()): FighterId | null {
  if (s.trial === today(d) || s.matches < 1) return null;
  const pool = ROSTER.filter((id) => !owns(s, id) && !HIDDEN.includes(id)); return pool.length ? pool[dayNo(d) % pool.length] : null;
}
/** the daily experiment visits a different home ground every day */
export function dailyRival(side: FighterId, d = new Date()): FighterId { const pool = ROSTER.filter((id) => id !== side && !HIDDEN.includes(id)); return pool[dayNo(d) % pool.length]; }

const STEPS = [0, 1, 6, 20, 50];
export const MASTERY = ['Unknown', 'Observation', 'Hypothesis', 'Theory', 'Law'] as const;
export function mastery(n: number): { tier: number; name: string; from: number; next: number | null; k: number } {
  let t = 0; while (t < 4 && n >= STEPS[t + 1]) t++;
  const next = t < 4 ? STEPS[t + 1] : null;
  return { tier: t, name: MASTERY[t], from: STEPS[t], next, k: next === null ? 1 : (n - STEPS[t]) / (next - STEPS[t]) };
}

export interface Tally { won: boolean; counters: number; parries: number; perfect: boolean; daily: boolean }
/** Returns the rating change and mutates the save. Ranks are never lost, only the progress inside one. */
export function settle(s: Save, t: Tally): { before: number; after: number; delta: number } {
  const before = s.rating; s.matches++;
  if (t.won) {
    s.wins++; s.streak++; s.lossRun = 0; s.best = Math.max(s.best, s.streak);
    s.rating += 28 + Math.min(20, t.counters * 4 + t.parries * 4) + (t.perfect ? 10 : 0) + (t.daily ? 20 : 0);
  } else {
    s.streak = 0; s.lossRun++;
    s.rating = Math.max(rankOf(before) * 100, before - 8);
  }
  return { before, after: s.rating, delta: s.rating - before };
}

export interface Experiment { name: string; rule: string; mods: Mods }
const EXPERIMENTS: Experiment[] = [
  { name: 'Mars gravity', rule: 'Everything falls at 0.38 g. Jumps are huge and apples take their time.', mods: { ...NO_MODS, gravity: 0.38 } },
  { name: 'High energy', rule: 'Insight refills twice as fast. Expect a law every second.', mods: { ...NO_MODS, energy: 2.1 } },
  { name: 'Jupiter gravity', rule: 'Everything falls at 2.5 g. Jumps are short and apples arrive early.', mods: { ...NO_MODS, gravity: 2.53 } },
  { name: 'Critical mass', rule: 'Every hit does 40% more damage. Rounds are short.', mods: { ...NO_MODS, damage: 1.4 } },
  { name: 'Slow clocks', rule: 'Time dilation lasts almost twice as long.', mods: { ...NO_MODS, clocks: 1.8, energy: 1.25 } },
];
export const today = (d = new Date()): string => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function experimentFor(d = new Date()): Experiment { return EXPERIMENTS[dayNo(d) % EXPERIMENTS.length]; }
