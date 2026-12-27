import { createServer } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { addresses, relay } from '../tools/lan.mjs';

let http, port, wss;
beforeEach(async () => { http = createServer(); wss = relay(http, { reachable: true }); await new Promise((r) => http.listen(0, '127.0.0.1', r)); port = http.address().port; });
afterEach(() => new Promise((r) => { http.close(r); for (const c of wss.clients) c.terminate(); http.closeAllConnections(); }));

/** a client that queues what it hears, so tests can await the next message of a kind */
function client(origin = `http://127.0.0.1:${port}`) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/lan`, { origin }), got = [], waits = [];
  const pump = () => { for (const w of [...waits]) { const i = got.findIndex(w.ok); if (i >= 0) { waits.splice(waits.indexOf(w), 1); w.done(got.splice(i, 1)[0]); } } };
  ws.on('message', (d) => { const s = d.toString(); got.push(s[0] === '>' ? s : JSON.parse(s)); pump(); });
  const wait = (ok) => new Promise((done) => { waits.push({ ok, done }); pump(); });
  return { ws, wait, hear: (t) => wait((m) => m.t === t), say: (o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o)) };
}
async function pair() {
  const a = client(), b = client(); await Promise.all([a.hear('hello'), b.hear('hello')]);
  a.say({ t: 'host' }); const { code } = await a.hear('hosting'); await b.wait((m) => m.rooms?.includes(code));
  b.say({ t: 'join', code }); return { a, b, code, sides: (await Promise.all([a.hear('paired'), b.hear('paired')])).map((m) => m.side) };
}

describe('LAN relay', () => {
  it('lists an open game, pairs two players and forwards both ways', async () => {
    const { a, b, sides } = await pair(); expect(sides).toEqual([0, 1]);
    a.say('>one'); b.say('>two'); expect(await b.wait((m) => m === '>one')).toBe('>one'); expect(await a.wait((m) => m === '>two')).toBe('>two');
  });
  it('turns away a third player and unknown codes', async () => {
    const { code } = await pair(), c = client(); await c.hear('hello');
    c.say({ t: 'join', code }); expect((await c.hear('no')).why).toBe('taken'); c.say({ t: 'join', code: 'ZZZZ' }); expect((await c.hear('no')).why).toBe('missing');
  });
  it('tells the other player when one leaves or disconnects', async () => {
    const one = await pair(); one.b.say({ t: 'leave' }); await one.a.hear('gone');
    const two = await pair(); two.a.ws.terminate(); await two.b.hear('gone');
  });
  it('refuses pages from other sites', async () => {
    const c = client('http://evil.example'); const code = await new Promise((r) => { c.ws.on('unexpected-response', (_q, res) => r(res.statusCode)); c.ws.on('error', () => {}); });
    expect(code).toBe(403);
  });
  it('puts real network cards before virtual ones', () => {
    const v4 = (address, internal = false) => [{ family: 'IPv4', address, internal }];
    expect(addresses({ 'vEthernet (WSL)': v4('172.19.0.1'), lo: v4('127.0.0.1', true), 'Wi-Fi': v4('192.168.1.5') })).toEqual(['192.168.1.5', '172.19.0.1']);
  });
});
