import { describe, expect, it } from 'vitest';
import { memory } from '../server/meet.mjs';
import { allowed, dayOf, FIGHTERS, giveReport, pulse, report, takePulse } from '../server/stats.mjs';
import { tally } from '../src/admin/tally';
import { ROSTER } from '../src/sim/types';

const NOON = Date.parse('2026-12-27T06:30:00Z'), A = 'a'.repeat(16), B = 'b'.repeat(16), KEY = 'k'.repeat(24);
function site(o) { let now = NOON; const run = memory(() => now); return { run, send: (m, country = 'IN') => pulse(m, { country }, run, now, o), all: () => report({ do: 'all' }, run, now, o), now: () => report({ do: 'now' }, run, now, o), pass: (s) => { now += s * 1000; } }; }
const player = (o) => ({ first: '2026-12-27', visits: 1, days: 1, two: 0, solo: 0, wins: 0, rank: 0, won: 0, side: 'newton', ...o });

describe('statistics', () => {
  it('knows the same scientists as the game', () => expect(FIGHTERS).toEqual([...ROSTER]));
  it('counts visitors, picks, wins and sources', async () => {
    const s = site(); await s.send({ id: A, visit: 'new', device: 'phone', from: 'instagram', player: player() });
    await s.send({ id: A, log: [['p', 'solo', 'newton', 'tesla'], ['e', 'solo', 'newton', 'tesla', 1], ['p', 'solo', 'newton', 'tesla'], ['e', 'solo', 'newton', 'tesla', 0], ['p', 'two', 'curie', 'raman']], secs: 120, player: player({ solo: 2, wins: 1, days: 2 }) });
    await s.send({ id: B, visit: 'back', from: 'direct', player: player() }, 'US'); await s.send({ id: B, visit: 'again', from: 'direct', player: player() }, 'US');
    const r = await s.all(), t = tally(r.days); expect(r.days).toHaveLength(90); expect(r.live).toBe(2);
    expect(t).toMatchObject({ fresh: 1, visits: 3, started: 3, matches: 2, minutes: 2, from: { instagram: 1, direct: 2 }, country: { IN: 1, US: 2 }, device: { phone: 1, computer: 2 }, modes: { solo: 2 } });
    expect(t.picks).toMatchObject({ newton: 2, curie: 1, raman: 1, tesla: 0 }); expect(t.solo.newton).toEqual({ n: 2, won: 1 }); expect(t.days.at(-1).visitors).toBe(2); expect(t.hours[12]).toBe(3);
    expect(r.players).toMatchObject({ total: 2, week: 2, played: 1, three: 0, back: 1 }); expect(JSON.stringify(r)).not.toContain(A);
  });
  it('shows who is here, until they leave or go quiet', async () => {
    const s = site(); await s.send({ id: A }); await s.send({ id: B }); expect((await s.now()).live).toBe(2); await s.send({ id: A, bye: true }); expect((await s.now()).live).toBe(1); s.pass(201); expect((await s.now()).live).toBe(0);
  });
  it('starts a new day at midnight in India and keeps the old one', async () => {
    const s = site(); await s.send({ id: A, visit: 'new' }); await s.all(); s.pass(86400); await s.send({ id: A, visit: 'back' }); const t = tally((await s.all()).days); expect(t.days.slice(-2).map((d) => d.visitors)).toEqual([1, 1]);
    expect(dayOf(Date.parse('2026-12-27T18:29:59Z'))).toBe('2026-12-27'); expect(dayOf(Date.parse('2026-12-27T18:30:00Z'))).toBe('2026-12-28');
  });
  it('ignores anything malformed', async () => {
    const s = site(); expect(await s.send({ id: 'x' })).toBeNull(); expect(await s.send(null)).toBeNull();
    await s.send({ id: A, visit: '<b>', device: '<i>', from: '<script>', secs: 1e99, log: [['p', 'solo', '__proto__', 'x'], 5, ['z', 'solo', 'newton', 'tesla']], player: { side: '<b>', rank: -4, solo: 'x', first: '<b>' } }, '<x>');
    const r = await s.all(); expect(JSON.stringify(r)).not.toMatch(/[<>]|__proto__/); expect(r.recent[0]).toMatchObject({ side: 'newton', rank: 0, solo: 0, country: '??', from: 'direct' }); expect(tally(r.days)).toMatchObject({ visits: 1, started: 0, minutes: 120 });
  });
  it('forgets a player who asks', async () => { const s = site(); await s.send({ id: A, visit: 'new', player: player() }); await s.send({ id: A, forget: true }); expect(await s.all()).toMatchObject({ live: 0, players: { total: 0 } }); });
  it('stays inside its daily allowance', async () => {
    const s = site({ allowance: 20 }); let asks = 0; const run = async (c) => { asks += c.length; return s.run(c); }, send = (m) => pulse(m, {}, run, NOON, { allowance: 20 });
    for (let i = 0; i < 6; i++) await send({ id: A }); expect(await send({ id: A })).toEqual({ quiet: true }); expect((await send({ id: B, visit: 'new' })).full).toBeUndefined();
    for (let i = 0; i < 5; i++) await send({ id: B, visit: 'again' }); asks = 0; expect(await send({ id: B, visit: 'again' })).toEqual({ quiet: true, full: true }); expect(asks).toBe(1);
  });
  it('opens the report only with the right long key', async () => {
    expect(allowed(`Bearer ${KEY}`, KEY)).toBe(true); expect(allowed('Bearer short', 'short')).toBe(false); expect(allowed(null, KEY)).toBe(false); expect(allowed('Bearer undefined', undefined)).toBe(false);
    const ask = (key, env, origin = 'https://g.test') => giveReport(new Request('https://g.test/api/stats', { method: 'POST', headers: { origin, host: 'g.test', authorization: `Bearer ${key}` }, body: '{"do":"all"}' }), memory(), env).then((r) => r.status);
    expect(await ask(KEY, { ADMIN_KEY: KEY })).toBe(200); expect(await ask('wrong', { ADMIN_KEY: KEY })).toBe(401); expect(await ask('', {})).toBe(503); expect(await ask('short', { ADMIN_KEY: 'short' })).toBe(503); expect(await ask(KEY, { ADMIN_KEY: KEY }, 'https://evil.test')).toBe(403);
  });
  it('keeps robots and other sites out, and previews apart', async () => {
    const run = memory(() => NOON), go = (agent, origin, env) => takePulse(new Request('https://g.test/api/pulse', { method: 'POST', headers: { origin, host: 'g.test', 'user-agent': agent }, body: JSON.stringify({ id: A, visit: 'new' }) }), run, env, NOON);
    await go('Googlebot/2.1', 'https://g.test', {}); expect((await go('Mozilla/5.0', 'https://evil.test', {})).status).toBe(403); await go('Mozilla/5.0', 'https://g.test', { VERCEL_ENV: 'preview' }); expect((await report({ do: 'now' }, run, NOON)).live).toBe(0);
    expect((await go('Mozilla/5.0', 'https://g.test', { VERCEL_ENV: 'production' })).status).toBe(200); expect((await report({ do: 'now' }, run, NOON)).live).toBe(1);
  });
});
