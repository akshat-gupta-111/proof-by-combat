import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../api/meet.mjs';
import { createHmac } from 'node:crypto';
import { ice, meet, memory, network, redis, respond } from '../server/meet.mjs';

const SDP = 'v=0\r\noffer', REPLY = 'v=0\r\nanswer';
function site() { let now = 1e6; const run = memory(() => now); return { ask: (o, ip = '9.9.9.9') => meet(o, ip, run, now), pass: (s) => { now += s * 1000; }, run }; }

afterEach(() => vi.unstubAllGlobals());

describe('matching service', () => {
  it('introduces two players and then forgets the game', async () => {
    const s = site(), h = await s.ask({ do: 'host', sdp: SDP }); expect(await s.ask({ do: 'list' })).toEqual({ rooms: [h.code] }); expect(await s.ask({ do: 'wait', ...h })).toEqual({ taken: false });
    const j = await s.ask({ do: 'join', code: h.code }); expect(j.sdp).toBe(SDP); expect(await s.ask({ do: 'join', code: h.code })).toEqual({ no: 'taken' }); expect(await s.ask({ do: 'wait', ...h })).toEqual({ taken: true }); expect(await s.ask({ do: 'list' })).toEqual({ rooms: [] });
    expect(await s.ask({ do: 'answer', code: h.code, ticket: j.ticket, sdp: REPLY })).toEqual({ ok: true }); expect(await s.ask({ do: 'wait', ...h })).toEqual({ sdp: REPLY }); expect(await s.ask({ do: 'join', code: h.code })).toEqual({ no: 'missing' });
  });
  it('lists games only on the same network, but a typed code works anywhere', async () => {
    const s = site(), h = await s.ask({ do: 'host', sdp: SDP }, '1.1.1.1'); expect((await s.ask({ do: 'list' }, '2.2.2.2')).rooms).toEqual([]); expect((await s.ask({ do: 'join', code: h.code }, '2.2.2.2')).sdp).toBe(SDP);
  });
  it('quick match pairs strangers on different networks, first come first served, and lists nobody', async () => {
    const s = site(); expect(await s.ask({ do: 'find' }, '1.1.1.1')).toEqual({ none: true }); const h = await s.ask({ do: 'host', sdp: SDP, open: true }, '1.1.1.1'); expect((await s.ask({ do: 'list' }, '1.1.1.1')).rooms).toEqual([]);
    const j = await s.ask({ do: 'find' }, '2.2.2.2'); expect(j).toMatchObject({ code: h.code, sdp: SDP }); expect(await s.ask({ do: 'find' }, '3.3.3.3')).toEqual({ none: true });
    await s.ask({ do: 'answer', code: j.code, ticket: j.ticket, sdp: REPLY }, '2.2.2.2'); expect(await s.ask({ do: 'wait', ...h }, '1.1.1.1')).toEqual({ sdp: REPLY });
  });
  it('two players who began to wait at the same moment still meet, and only one of them moves', async () => {
    const s = site(), a = await s.ask({ do: 'host', sdp: SDP, open: true }, '1.1.1.1'), b = await s.ask({ do: 'host', sdp: SDP, open: true }, '2.2.2.2'), [lo, hi] = a.code < b.code ? [a, b] : [b, a];
    expect(await s.ask({ do: 'find', ...lo })).toEqual({ none: true }); expect(await s.ask({ do: 'find', code: hi.code, key: 'guess' })).toEqual({ gone: true }); expect(await s.ask({ do: 'find', ...hi })).toMatchObject({ code: lo.code, sdp: SDP }); expect(await s.ask({ do: 'join', code: hi.code })).toEqual({ no: 'taken' });
  });
  it('does not leave its own game while somebody is joining it', async () => { const s = site(), a = await s.ask({ do: 'host', sdp: SDP, open: true }), b = await s.ask({ do: 'host', sdp: SDP, open: true }), hi = a.code > b.code ? a : b; await s.ask({ do: 'join', code: hi.code }); expect(await s.ask({ do: 'find', ...hi })).toEqual({ none: true }); });
  it('brings two players together again after their line broke, by the key only they know', async () => {
    const s = site(), key = 'a'.repeat(24), id = 'b'.repeat(24), mend = (o) => s.ask({ do: 'mend', key, ...o }); expect(await mend({ side: 1 })).toEqual({ wait: true });
    expect(await mend({ side: 0, id, sdp: SDP })).toEqual({ wait: true }); expect(await mend({ side: 1 }, '9.9.9.9')).toEqual({ id, sdp: SDP }); await mend({ side: 1, id, sdp: REPLY }); expect(await mend({ side: 0 })).toEqual({ id, sdp: REPLY });
    expect(await s.ask({ do: 'mend', key: 'c'.repeat(24), side: 1 })).toEqual({ wait: true }); expect(await s.ask({ do: 'mend', key: 'short', side: 1 })).toBeNull(); expect(await mend({ side: 2 })).toBeNull();
    await mend({ side: 0, over: true }); expect(await mend({ side: 1 })).toEqual({ gone: true });
  });
  it('hands out a relay password that lapses, and only when a relay is set up', () => {
    expect(ice({})).toHaveLength(1); const [, r] = ice({ TURN_HOST: 'relay.test', TURN_SECRET: 's' }, 1e12); expect(r.username).toBe('1000010800:pbc'); expect(r.credential).toBe(createHmac('sha1', 's').update(r.username).digest('base64')); expect(r.urls[0]).toBe('turn:relay.test:3478?transport=udp');
  });
  it('introduces viewers to whoever shares a match, many at once', async () => {
    const s = site(), st = await s.ask({ do: 'stage' }), code = st.code; expect(code).toMatch(/^[A-Z]{8}$/); expect(await s.ask({ do: 'doors', ...st })).toEqual({ in: [] });
    const one = await s.ask({ do: 'knock', code, sdp: SDP }, '2.2.2.2'), two = await s.ask({ do: 'knock', code, sdp: SDP }, '3.3.3.3'); expect(await s.ask({ do: 'seat', code, id: one.id })).toEqual({ wait: true });
    expect((await s.ask({ do: 'doors', ...st })).in).toEqual([{ id: one.id, sdp: SDP }, { id: two.id, sdp: SDP }]); expect((await s.ask({ do: 'doors', ...st })).in).toEqual([]);
    expect(await s.ask({ do: 'admit', code, key: 'guess', id: one.id, sdp: REPLY })).toEqual({ gone: true }); await s.ask({ do: 'admit', ...st, id: one.id, sdp: REPLY }); await s.ask({ do: 'admit', ...st, id: two.id, full: true });
    expect(await s.ask({ do: 'seat', code, id: one.id })).toEqual({ sdp: REPLY }); expect(await s.ask({ do: 'seat', code, id: two.id })).toEqual({ no: 'full' });
    expect((await s.ask({ do: 'doors', code, key: 'guess' })).in).toEqual([]); expect(await s.ask({ do: 'doors', code, key: 'guess', keep: true })).toEqual({ gone: true }); expect((await s.ask({ do: 'list' })).rooms).toEqual([]);
    await s.ask({ do: 'unstage', code, key: 'guess' }); expect((await s.ask({ do: 'knock', code, sdp: SDP })).id).toBeTruthy(); await s.ask({ do: 'unstage', ...st }); expect(await s.ask({ do: 'knock', code, sdp: SDP })).toEqual({ no: 'missing' });
  });
  it('drops a host who disappears, keeps one who is still waiting', async () => {
    const s = site(), a = await s.ask({ do: 'host', sdp: SDP }), b = await s.ask({ do: 'host', sdp: SDP }); for (let i = 0; i < 5; i++) { s.pass(10); await s.ask({ do: 'wait', ...a }); }
    expect((await s.ask({ do: 'list' })).rooms).toEqual([a.code]); expect(await s.ask({ do: 'wait', ...b })).toEqual({ gone: true });
  });
  it('reopens the game if a joiner never answers', async () => {
    const s = site(), h = await s.ask({ do: 'host', sdp: SDP }); await s.ask({ do: 'join', code: h.code }); s.pass(15); await s.ask({ do: 'wait', ...h }); s.pass(6); await s.ask({ do: 'wait', ...h }); expect((await s.ask({ do: 'list' })).rooms).toEqual([h.code]);
  });
  it('lets nobody else answer or close a game', async () => {
    const s = site(), h = await s.ask({ do: 'host', sdp: SDP }); await s.ask({ do: 'join', code: h.code }); expect(await s.ask({ do: 'answer', code: h.code, ticket: 'guess', sdp: REPLY })).toEqual({ no: 'missing' });
    await s.ask({ do: 'close', code: h.code, key: 'guess' }); expect(await s.ask({ do: 'wait', ...h })).toEqual({ taken: true }); expect(await s.ask({ do: 'wait', code: h.code, key: 'guess' })).toEqual({ gone: true });
  });
  it('groups addresses by network', () => {
    expect(network('::ffff:1.2.3.4')).toBe(network('1.2.3.4')); expect(network('1.2.3.4')).not.toBe(network('1.2.3.5'));
    expect(network('2001:db8:1:2::5')).toBe(network('2001:0db8:1:2:aaaa:bbbb:cccc:dddd')); expect(network('2001:db8:1:2::5')).not.toBe(network('2001:db8:1:3::5'));
  });
  it('refuses other sites, bad requests, and says when it is not set up', async () => {
    const post = (body, origin = 'https://game.test', run = memory()) => respond(new Request('https://game.test/api/meet', { method: 'POST', headers: { origin, host: 'game.test' }, body }), '1.1.1.1', run).then((r) => r.status);
    expect(await post('{"do":"list"}')).toBe(200); expect(await post('{"do":"list"}', 'https://evil.test')).toBe(403); expect(await post('nope')).toBe(400); expect(await post('{"do":"host","sdp":"hi"}')).toBe(400); expect(await post('{"do":"list"}', undefined, null)).toBe(503);
    expect(redis({})).toBeNull(); expect(redis({ KV_REST_API_URL: 'https://x', KV_REST_API_TOKEN: 't' })).toBeTypeOf('function');
  });
  it('talks to Redis over its pipeline endpoint', async () => {
    const run = memory(), sent = []; vi.stubGlobal('fetch', async (url, o) => { sent.push([url, o.headers.authorization]); return new Response(JSON.stringify((await run(JSON.parse(o.body))).map((result) => ({ result })))); });
    const store = redis({ KV_REST_API_URL: 'https://db.test/', KV_REST_API_TOKEN: 'tok' }), h = await meet({ do: 'host', sdp: SDP }, '1.1.1.1', store); expect((await meet({ do: 'list' }, '1.1.1.1', store)).rooms).toEqual([h.code]); expect(sent[0]).toEqual(['https://db.test/pipeline', 'Bearer tok']);
    vi.stubGlobal('fetch', async () => new Response('[{"error":"ERR quota"}]')); await expect(store([['GET', 'x']])).rejects.toThrow('quota');
  });
  it('answers as a Vercel function', async () => { const r = await POST(new Request('https://game.test/api/meet', { method: 'POST', headers: { origin: 'https://game.test', host: 'game.test' }, body: '{"do":"list"}' })); expect(r.status).toBe(503); });
});
