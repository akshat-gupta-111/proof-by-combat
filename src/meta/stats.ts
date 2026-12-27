import type { FighterId } from '../sim/types';
import { ownServer } from '../net/versus';
import { rankOf, type Save } from './save';

/**
 * Anonymous statistics for the owner's /admin page: a random id, visits, and who fought whom.
 * Never in the way: it starts after the menu is up, keeps matches in memory and sends them later,
 * and gives up silently when anything fails.
 */
const KEY = 'proof-by-combat/stats', BEAT = 90_000, NEW_VISIT = 30 * 60_000;
export type Mode = 'solo' | 'duel' | 'daily' | 'trial' | 'two';
interface Me { id: string; first: string; visits: number; days: number; day: string; at: number; two: number; from: string; off: boolean }
type Entry = ['p', Mode, FighterId, FighterId] | ['e', Mode, FighterId, FighterId, 0 | 1];

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join('');
const today = () => new Date(Date.now() + 198e5).toISOString().slice(0, 10); // India time, like the server
function load(): Me {
  const me: Me = { id: '', first: '', visits: 0, days: 0, day: '', at: 0, two: 0, from: '', off: false };
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Me>;
    if (typeof r.id === 'string' && /^[a-z0-9]{16}$/.test(r.id)) me.id = r.id;
    for (const k of ['visits', 'days', 'at', 'two'] as const) if (Number.isFinite(r[k]) && r[k]! >= 0) me[k] = r[k]!;
    for (const k of ['first', 'day', 'from'] as const) if (typeof r[k] === 'string') me[k] = r[k]!;
    me.off = r.off === true;
  } catch { /* damaged or blocked storage: start again */ }
  return me;
}
const keep = (me: Me): boolean => { try { localStorage.setItem(KEY, JSON.stringify(me)); return true; } catch { return false; } };

/** Where a visitor came from: ?from=instagram on a shared link, a challenge link, or the site that sent them. */
export function cameFrom(search: string, referrer: string, host: string): string {
  const q = new URLSearchParams(search), tag = (q.get('from') ?? q.get('utm_source') ?? '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40); if (tag) return tag;
  let site = ''; try { site = new URL(referrer).hostname.replace(/^www\./, ''); } catch { /* typed in, or hidden */ }
  if (site && site !== host) return site.slice(0, 40);
  return q.has('vs') ? 'challenge-link' : 'direct';
}

const me = load(), private_ = (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
let save: (() => Save) | null = null, on = false, quiet = false, greeted = false, log: Entry[] = [], playing: Entry | null = null, seen = 0, timer = 0;

/** browsers that ask not to be tracked are never counted */
export const statsOn = (): boolean => !me.off && !private_;
export const statsLocked = private_;
export function setStats(yes: boolean): void {
  if (!yes) { if (me.id) void post({ id: me.id, forget: true }); clearInterval(timer); on = greeted = false; log = []; Object.assign(me, load(), { id: '', visits: 0, days: 0, day: '', first: '', at: 0, two: 0, off: true }); keep(me); return; }
  me.off = false; keep(me); if (save) begin();
}

async function post(o: object): Promise<void> {
  try { const r = await fetch('/api/pulse', { method: 'POST', body: JSON.stringify(o), keepalive: true }); if (!r.ok) { quiet = true; return; } const a = (await r.json()) as { quiet?: boolean }; quiet = a.quiet === true; } catch { quiet = true; }
}
const device = () => (!matchMedia('(pointer: coarse)').matches ? 'computer' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet');
const clock = (): number => { const t = performance.now(), s = seen ? (t - seen) / 1000 : 0; seen = document.hidden ? 0 : t; return s; };
let secs = 0;

function message(bye: boolean): object {
  secs += clock(); const o: Record<string, unknown> = { id: me.id, device: device(), from: me.from, bye };
  if (!greeted) { greeted = true; const again = Date.now() - me.at < NEW_VISIT; if (!again) { o.visit = !me.visits ? 'new' : me.day !== today() ? 'back' : 'again'; me.visits++; if (me.day !== today()) { me.days++; me.day = today(); } me.first ||= today(); } }
  me.at = Date.now(); keep(me);
  if (log.length) { o.log = log.slice(-20); log = []; }
  if (bye && secs >= 1) { o.secs = Math.round(secs); secs = 0; }
  if ((o.visit || o.log) && save) { const s = save(); o.player = { first: me.first, visits: me.visits, days: me.days, two: me.two, solo: s.matches, wins: s.wins, rank: rankOf(s.rating), won: s.unlocked.length, side: s.side }; }
  return o;
}
/** the page may be about to vanish: hand everything over in one go */
const leave = () => { if (on && seen) { const body = JSON.stringify(message(true)); if (!navigator.sendBeacon('/api/pulse', body)) void post(JSON.parse(body)); } };

function begin(): void {
  if (on || !statsOn() || (ownServer() && !new URLSearchParams(location.search).has('web')) || navigator.webdriver) return;
  // without storage every reload would look like a new player
  me.id ||= newId(); if (!keep(me)) return;
  on = true; seen = document.hidden ? 0 : performance.now(); if (!me.visits) me.from = cameFrom(location.search, document.referrer, location.hostname);
  void post(message(false));
  timer = window.setInterval(() => { if (!document.hidden && (!quiet || log.length)) void post(message(false)); }, BEAT);
}
/** Call once the menu is showing. */
export function startStats(read: () => Save): void {
  save = read;
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else if (on) { seen = performance.now(); if (Date.now() - me.at > NEW_VISIT) greeted = false; if (!quiet || !greeted) void post(message(false)); } });
  addEventListener('pagehide', leave);
  setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(begin, { timeout: 4000 }) : begin()), 2500);
}
/** In two-player matches only the host reports, so a match is counted once. */
export function matchStarted(mode: Mode, a: FighterId, b: FighterId, report = true): void { playing = null; if (mode === 'two') me.two++; if (report) { log.push(['p', mode, a, b]); playing = ['e', mode, a, b, 0]; } if (log.length > 20) log.shift(); }
export function matchEnded(won: boolean): void { if (!playing || playing[0] !== 'e') return; playing[4] = won ? 1 : 0; log.push(playing); playing = null; }
