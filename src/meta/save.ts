import type { FighterId, LawKey, Mods } from '../sim/types';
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
  /** Gupta Ji's experience points, and whether the opening film has been offered */
  exp: number; story: boolean;
  /** how often each combo has been finished */
  combos: Partial<Record<ComboId, number>>;
}
const fresh = (): Save => ({ rating: 0, side: 'gupta', matches: 0, wins: 0, streak: 0, best: 0, lossRun: 0, laws: {}, asked: 0, right: 0, habits: newHabits(), sound: true, daily: '', coached: false, unlocked: [], duels: {}, gold: [], plain: false, trial: '', keys: defaultKeys(), exp: 0, story: false, combos: {} });

export function loadSave(): Save {
  const d = fresh();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>;
    for (const k of ['rating', 'matches', 'wins', 'streak', 'best', 'lossRun', 'asked', 'right', 'exp'] as const) if (Number.isFinite(raw[k]) && raw[k]! >= 0) d[k] = raw[k]!;
    const ids = (v: unknown): FighterId[] => (Array.isArray(v) ? ROSTER.filter((id) => v.includes(id)) : []);
    d.unlocked = ids(raw.unlocked).filter((id) => !FREE.includes(id));
    // six scientists used to be free: whoever played then keeps them, because nothing earned is taken away
    if (raw.exp === undefined && raw.matches! > 0) for (const id of ONCE_FREE) if (!d.unlocked.includes(id)) d.unlocked.push(id);
    d.exp = Math.min(d.exp, MAX_LEVEL ** 3); d.story = raw.story === true; d.gold = ids(raw.gold); d.plain = raw.plain === true;
    if (raw.duels && typeof raw.duels === 'object') for (const id of ROSTER) if (Number.isFinite(raw.duels[id])) d.duels[id] = raw.duels[id];
    if (typeof raw.trial === 'string') d.trial = raw.trial;
    if (raw.side && owns(d, raw.side)) d.side = raw.side;
    if (typeof raw.sound === 'boolean') d.sound = raw.sound;
    if (typeof raw.daily === 'string') d.daily = raw.daily;
    d.coached = raw.coached === true; d.keys = tidyKeys(raw.keys);
    if (raw.laws && typeof raw.laws === 'object') d.laws = Object.fromEntries(Object.entries(raw.laws).filter(([k, v]) => k in LAWS && Number.isFinite(v))) as Save['laws'];
    if (raw.combos && typeof raw.combos === 'object') for (const { id } of COMBOS) if (Number.isFinite(raw.combos[id]) && raw.combos[id]! > 0) d.combos[id] = raw.combos[id];
    if (raw.habits) for (const k of Object.keys(d.habits) as (keyof Habits)[]) if (Number.isFinite(raw.habits[k])) d.habits[k] = raw.habits[k];
  } catch { /* private mode or damaged data: start clean */ }
  return d;
}
export function store(s: Save): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable: play on */ } }

export const RANKS = ['Curious mind', 'Student', 'Undergraduate', 'Graduate', 'Doctor', 'Postdoc', 'Lecturer', 'Professor', 'Fellow', 'Laureate'] as const;
export const rankOf = (r: number): number => Math.min(RANKS.length - 1, Math.floor(r / 100));
/** The CPU matches your rank, and openly eases off after two straight losses. */
export const botLevel = (s: Save): number => Math.max(0, rankOf(s.rating) - (s.lossRun >= 2 ? 1 : 0));
export const skiesFor = (rank: number): Sky[] => (rank >= 4 ? ['day', 'sunset', 'night'] : rank >= 2 ? ['day', 'sunset'] : ['day']);
export const UNLOCKS: Record<number, string> = { 2: 'Sunset skies unlocked', 3: 'The CPU now studies your habits', 4: 'Night skies unlocked' };

/* ---------------- the roster: earned in duels, never sold, never taken away ---------------- */
export const FREE: readonly FighterId[] = ['gupta'];
const ONCE_FREE: readonly FighterId[] = ['newton', 'einstein', 'aryabhata', 'bhaskara', 'sushruta', 'patanjali'];
/** Gupta Ji's journey: whom he meets, in order */
export const TRAVEL: readonly FighterId[] = ['einstein', 'newton', 'galileo', 'aryabhata', 'raman', 'bhaskara', 'archimedes', 'sushruta', 'curie', 'patanjali', 'tesla', 'noether', 'ravan'];
/** kept secret until their duel opens: Noether, and the final boss behind her */
export const HIDDEN: readonly FighterId[] = ['noether', 'ravan'];
/** rank (0-9) at which each scientist's duel opens */
export const GATE: Record<FighterId, number> = { gupta: 0, einstein: 0, newton: 0, galileo: 1, aryabhata: 1, raman: 2, bhaskara: 2, archimedes: 3, sushruta: 4, curie: 5, patanjali: 6, tesla: 7, noether: 9, ravan: 9 };
export const owns = (s: Save, id: FighterId): boolean => FREE.includes(id) || s.unlocked.includes(id);
export const owned = (s: Save): FighterId[] => ROSTER.filter((id) => owns(s, id));
/** a rank opens the duel; winning the duel unlocks the scientist */
export function duelReady(s: Save, id: FighterId): boolean {
  if (owns(s, id)) return false;
  if (id === 'newton') return owns(s, 'einstein');
  if (HIDDEN.includes(id) && !ROSTER.every((q) => TRAVEL.indexOf(q) >= TRAVEL.indexOf(id) || owns(s, q))) return false;
  return rankOf(s.rating) >= GATE[id];
}
/** the next scientist to look forward to, and how close they are */
export function nextUp(s: Save): { id: FighterId; ready: boolean; k: number; wins: number } | null {
  const id = TRAVEL.find((q) => duelReady(s, q)) ?? TRAVEL.find((q) => !owns(s, q)); if (!id) return null;
  const ready = duelReady(s, id), need = GATE[id] * 100;
  return { id, ready, k: ready ? 1 : need ? Math.min(0.96, s.rating / need) : 0, wins: ready ? 0 : winsTo(s, id) };
}
/** rough number of wins until the duel opens (a win is worth about 36) */
export const winsTo = (s: Save, id: FighterId): number => (id === 'newton' ? 1 : Math.max(1, Math.ceil((GATE[id] * 100 - s.rating) / 36)));
/** every lost duel makes the next attempt a little kinder */
export const duelLevel = (s: Save, id: FighterId): number => Math.max(0, Math.min(9, rankOf(s.rating) + (id === 'einstein' ? 0 : 1)) - (s.duels[id] ?? 0));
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
