import { ROSTER, type FighterId } from '../sim/types';

/** One day as the server keeps it: event description -> how often. See `server/stats.mjs`. */
export interface Day { day: string; f: Record<string, number> }
export interface Tally {
  days: { day: string; visitors: number; fresh: number; visits: number; matches: number; minutes: number }[];
  fresh: number; visits: number; started: number; matches: number; minutes: number;
  picks: Record<FighterId, number>; solo: Record<FighterId, { n: number; won: number }>;
  modes: Record<string, number>; from: Record<string, number>; country: Record<string, number>; device: Record<string, number>; hours: number[];
}
export function tally(days: Day[]): Tally {
  const zero = <T>(make: () => T) => Object.fromEntries(ROSTER.map((id) => [id, make()])) as Record<FighterId, T>;
  const t: Tally = { days: [], fresh: 0, visits: 0, started: 0, matches: 0, minutes: 0, picks: zero(() => 0), solo: zero(() => ({ n: 0, won: 0 })), modes: {}, from: {}, country: {}, device: {}, hours: Array<number>(24).fill(0) };
  const up = (o: Record<string, number>, k: string, n: number) => { o[k] = (o[k] ?? 0) + n; };
  for (const { day, f } of days) {
    const d = { day, visitors: 0, fresh: 0, visits: 0, matches: 0, minutes: (f.secs ?? 0) / 60 };
    for (const [k, n] of Object.entries(f)) {
      const [kind, a, b, c, e, h] = k.split('|');
      if (kind === 'v') { d.visits += n; if (a !== 'again') d.visitors += n; if (a === 'new') d.fresh += n; up(t.country, b, n); up(t.device, c, n); up(t.from, e, n); t.hours[Number(h)] += n; }
      // in two-player matches both scientists were chosen by a person
      else if (kind === 'p') { t.started += n; t.picks[b as FighterId] += n; if (a === 'two') t.picks[c as FighterId] += n; }
      else if (kind === 'e') { d.matches += n; up(t.modes, a, n); if (a !== 'two') { const s = t.solo[b as FighterId]; s.n += n; if (e === '1') s.won += n; } }
    }
    t.days.push(d); t.fresh += d.fresh; t.visits += d.visits; t.matches += d.matches; t.minutes += d.minutes;
  }
  return t;
}
