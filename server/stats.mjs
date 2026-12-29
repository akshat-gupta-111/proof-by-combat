/**
 * Anonymous visitor statistics, and the numbers behind /admin.
 *
 * A player is a random id made in their browser. No names, no addresses, nothing typed. `pulse`
 * takes what the game sends; `report` answers the admin page and needs the owner's key.
 *
 * The database also introduces two-player matches and has a monthly command limit, so statistics
 * have a daily allowance. Past half of it players stop sending "still here"; past all of it nothing
 * more is recorded that day. The game never notices either way.
 *
 * One hash per day counts events. A field holds everything known about the event, so one command
 * records it and any breakdown can be made later:
 *   v|new, back or again|country|device|source|hour    p|mode|fighter|rival    e|mode|fighter|rival|won
 */
import { createHash, timingSafeEqual } from 'node:crypto';

export const FIGHTERS = ['gupta', 'newton', 'einstein', 'galileo', 'raman', 'archimedes', 'curie', 'tesla', 'noether', 'aryabhata', 'bhaskara', 'sushruta', 'patanjali', 'hawking', 'ramanujan', 'ravan'];
const MODES = ['solo', 'duel', 'daily', 'trial', 'two'], DEVICES = ['phone', 'tablet', 'computer'], KINDS = ['new', 'back', 'again'];
const LIVE = 200, KEEP_DAYS = 400, SHOWN = 100, MAX_BODY = 4000, DAY = 864e5;
/** commands a day; 9,000 is about half of Upstash's free 500,000 a month */
export const ALLOWANCE = 9000;
/** days are counted in India time */
export const dayOf = (now) => new Date(now + 198e5).toISOString().slice(0, 10);
const hourOf = (now) => new Date(now + 198e5).getUTCHours();

const isId = (s) => typeof s === 'string' && /^[a-z0-9]{16}$/.test(s);
const count = (n, top) => (Number.isFinite(n) ? Math.max(0, Math.min(top, Math.floor(n))) : 0);
const pick = (v, list, or) => (list.includes(v) ? v : or);
const source = (s) => (typeof s === 'string' && /^[a-z0-9][a-z0-9.-]{0,39}$/.test(s) ? s : 'direct');
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);

/** Record one message. Returns null for nonsense, otherwise whether the browser should send less. */
export async function pulse(b, where, run, now = Date.now(), { prefix = 'pbc:s:', allowance = ALLOWANCE } = {}) {
  if (!b || typeof b !== 'object' || !isId(b.id)) return null;
  const today = dayOf(now), day = `${prefix}d:${today}`, live = `${prefix}live`, users = `${prefix}users`;
  if (b.forget === true) { await run([['HDEL', users, b.id], ['ZREM', live, b.id]]); return { ok: true }; }
  const country = /^[A-Z]{2}$/.test(where.country ?? '') ? where.country : '??', device = pick(b.device, DEVICES, 'computer'), from = source(b.from);
  const jobs = [], add = (field, n = 1) => jobs.push(['HINCRBY', day, field, n]);
  if (b.visit) { add(`v|${pick(b.visit, KINDS, 'again')}|${country}|${device}|${from}|${hourOf(now)}`); jobs.push(['EXPIRE', day, KEEP_DAYS * 86400]); }
  const sums = new Map();
  for (const m of Array.isArray(b.log) ? b.log.slice(0, 20) : []) {
    if (!Array.isArray(m) || !MODES.includes(m[1]) || !FIGHTERS.includes(m[2]) || !FIGHTERS.includes(m[3]) || (m[0] !== 'p' && m[0] !== 'e')) continue;
    const f = m.slice(0, 4).join('|') + (m[0] === 'e' ? `|${m[4] ? 1 : 0}` : ''); sums.set(f, (sums.get(f) ?? 0) + 1);
  }
  for (const [f, n] of sums) add(f, n);
  const secs = count(b.secs, 7200); if (secs) add('secs', secs);
  const beat = !jobs.length;
  const p = b.player; if (p && typeof p === 'object') jobs.push(['HSET', users, b.id, JSON.stringify({ first: isDay(p.first) && p.first <= today ? p.first : today, last: now, visits: count(p.visits, 1e5), days: count(p.days, 1e4), solo: count(p.solo, 1e6), wins: count(p.wins, 1e6), two: count(p.two, 1e6), rank: count(p.rank, 9), won: count(p.won, 8), side: pick(p.side, FIGHTERS, 'newton'), country, device, from })]);
  jobs.push(b.bye === true ? ['ZREM', live, b.id] : ['ZADD', live, now + LIVE * 1000, b.id]);
  const [used] = await run([['HINCRBY', day, 'used', jobs.length + 1]]);
  if (used > allowance) return { quiet: true, full: true };
  if (beat && used > allowance / 2) return { quiet: true };
  await run(jobs); return { quiet: used > allowance / 2 };
}

const pairs = (flat) => { const o = {}; for (let i = 0; i < (flat?.length ?? 0); i += 2) o[flat[i]] = Number(flat[i + 1]); return o; };
/** finished days never change, so a warm server keeps them */
const kept = new WeakMap();

export async function report(b, run, now = Date.now(), { prefix = 'pbc:s:', allowance = ALLOWANCE } = {}) {
  const live = `${prefix}live`, users = `${prefix}users`, today = dayOf(now);
  if (b?.do === 'now') { const [on, d] = await run([['ZCOUNT', live, now, '+inf'], ['HGETALL', `${prefix}d:${today}`]]); return { live: on, today: { day: today, f: pairs(d) } }; }
  if (b?.do !== 'all') return null;
  const memo = kept.get(run) ?? new Map(); kept.set(run, memo);
  const days = Array.from({ length: 90 }, (_, i) => dayOf(now - (89 - i) * DAY)), ask = days.filter((d) => !memo.has(prefix + d));
  const [, on, raw, ...hashes] = await run([['ZREMRANGEBYSCORE', live, '-inf', now], ['ZRANGEBYSCORE', live, now, '+inf'], ['HGETALL', users], ...ask.map((d) => ['HGETALL', `${prefix}d:${d}`])]);
  const fresh = Object.fromEntries(ask.map((d, i) => [d, pairs(hashes[i])]));
  for (const d of ask) if (d < days[88]) memo.set(prefix + d, fresh[d]);
  const online = new Set(on), all = [], old = [];
  for (let i = 0; i < raw.length; i += 2) { try { const u = JSON.parse(raw[i + 1]); if (u.last < now - KEEP_DAYS * DAY) old.push(raw[i]); else all.push({ ...u, id: createHash('sha256').update(raw[i]).digest('hex').slice(0, 6).toUpperCase(), live: online.has(raw[i]) }); } catch { old.push(raw[i]); } }
  if (old.length) await run([['HDEL', users, ...old.slice(0, 500)]]);
  const has = (f) => all.filter(f).length;
  return {
    live: online.size, allowance, days: days.map((d) => ({ day: d, f: fresh[d] ?? memo.get(prefix + d) ?? {} })),
    players: { total: all.length, week: has((u) => u.last > now - 7 * DAY), month: has((u) => u.last > now - 30 * DAY), played: has((u) => u.solo + u.two >= 1), three: has((u) => u.solo + u.two >= 3), won: has((u) => u.won >= 1), back: has((u) => u.days >= 2) },
    recent: all.sort((x, y) => y.last - x.last).slice(0, SHOWN),
  };
}

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
async function open(request, run, fn) {
  let from; try { from = new URL(request.headers.get('origin') ?? '').host; } catch { /* none */ }
  if (!from || from !== request.headers.get('host')) return json({ error: 'forbidden' }, 403);
  if (!run) return json({ error: 'not set up' }, 503);
  const text = await request.text(); if (text.length > MAX_BODY) return json({ error: 'too large' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'bad request' }, 400); }
  try { const out = await fn(body); return out ? json(out) : json({ error: 'bad request' }, 400); } catch (e) { console.error('stats:', e?.message); return json({ error: 'unavailable' }, 502); }
}

/** previews share the live database, so their numbers are kept apart */
const options = (env) => ({ prefix: !env.VERCEL_ENV || env.VERCEL_ENV === 'production' ? 'pbc:s:' : 'pbc:test:s:' });
let fullOn = '';
/** POST /api/pulse */
export async function takePulse(request, run, env = {}, now = Date.now()) {
  if (/bot|crawl|spider|headless|lighthouse|preview/i.test(request.headers.get('user-agent') ?? '')) return json({ quiet: true, full: true });
  // once today's allowance is gone, answer without touching the database
  if (fullOn === dayOf(now)) return json({ quiet: true, full: true });
  return open(request, run, async (b) => { const out = await pulse(b, { country: request.headers.get('x-vercel-ip-country') }, run, now, options(env)); if (out?.full) fullOn = dayOf(now); return out; });
}

/** The key must be long, because its length is what makes guessing hopeless. */
export const MIN_KEY = 16;
const digest = (s) => createHash('sha256').update(s).digest();
export const allowed = (header, key) => typeof key === 'string' && key.length >= MIN_KEY && timingSafeEqual(digest(header ?? ''), digest(`Bearer ${key}`));
/** POST /api/stats */
export async function giveReport(request, run, env = {}, now = Date.now()) {
  if ((env.ADMIN_KEY ?? '').length < MIN_KEY) return json({ error: 'no key' }, 503);
  if (!allowed(request.headers.get('authorization'), env.ADMIN_KEY)) { await new Promise((r) => setTimeout(r, 400)); return json({ error: 'wrong key' }, 401); }
  return open(request, run, (b) => report(b, run, now, options(env)));
}
