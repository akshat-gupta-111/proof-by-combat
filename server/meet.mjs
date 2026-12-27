/**
 * How two browsers find each other on the website. Nothing here carries the fight: the browsers
 * swap one connection offer and one answer through this, then talk to each other directly.
 *
 * Open games are listed only to visitors who reach the site from the same network (the same public
 * address). A game can also be joined by typing its code. Everything expires within seconds of a
 * player leaving, and addresses are stored only as hashes.
 *
 * The store takes Redis commands in batches, so the website can use a Redis database and
 * development can use the small in-memory stand-in below.
 */
import { createHash, randomBytes, randomInt } from 'node:crypto';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', TTL = 20, MAX_PER_NET = 40, MAX_SDP = 8000;
const room = (c) => `pbc:room:${c}`, claim = (c) => `pbc:claim:${c}`, answer = (c) => `pbc:answer:${c}`, net = (h) => `pbc:net:${h}`;
const isCode = (c) => typeof c === 'string' && /^[A-Z]{4}$/.test(c), isSdp = (s) => typeof s === 'string' && s.startsWith('v=0') && s.length <= MAX_SDP;
const secret = () => randomBytes(12).toString('hex');

/** Devices behind one router share an IPv4 address, or the first half of an IPv6 one. */
export function network(ip) {
  let a = String(ip || 'unknown').trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, '');
  if (a.includes(':')) { const [head, tail] = a.split('::'), h = head ? head.split(':') : []; if (tail !== undefined) while (h.length < 4) h.push('0'); a = h.slice(0, 4).map((p) => p.replace(/^0+(?=.)/, '')).join(':'); }
  return createHash('sha256').update(a).digest('hex').slice(0, 24);
}

/** One request. `run` executes a batch of Redis commands and returns their results in order. */
export async function meet(body, ip, run, now = Date.now()) {
  const b = body && typeof body === 'object' ? body : {}, home = network(ip), until = now + TTL * 1000;
  const load = (raw) => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
  switch (b.do) {
    case 'list': { const [codes] = await run([['ZRANGEBYSCORE', net(home), now, '+inf']]); return { rooms: codes.slice(0, MAX_PER_NET) }; }
    case 'host': {
      if (!isSdp(b.sdp)) return null;
      const [, open] = await run([['ZREMRANGEBYSCORE', net(home), '-inf', now], ['ZCARD', net(home)]]); if (open >= MAX_PER_NET) return { no: 'full' };
      const key = secret(), value = JSON.stringify({ home, key, sdp: b.sdp });
      for (let i = 0; i < 5; i++) {
        const code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''), [ok] = await run([['SET', room(code), value, 'EX', TTL, 'NX']]);
        if (ok) { await run([['DEL', claim(code), answer(code)], ['ZADD', net(home), until, code], ['EXPIRE', net(home), TTL * 3]]); return { code, key }; }
      }
      return { no: 'full' };
    }
    // the host asks every couple of seconds, which also keeps the game listed
    case 'wait': {
      if (!isCode(b.code)) return null;
      const [raw, reply, taken] = await run([['GET', room(b.code)], ['GET', answer(b.code)], ['EXISTS', claim(b.code)]]), r = load(raw); if (!r || r.key !== b.key) return { gone: true };
      if (reply) { await run([['DEL', room(b.code), answer(b.code)], ['ZREM', net(r.home), b.code]]); return { sdp: reply }; }
      await run([['EXPIRE', room(b.code), TTL], ...(taken ? [] : [['ZADD', net(r.home), until, b.code], ['EXPIRE', net(r.home), TTL * 3]])]); return { taken: !!taken };
    }
    // only one player can hold the claim; it lapses if they never answer
    case 'join': {
      if (!isCode(b.code)) return { no: 'missing' };
      const [raw] = await run([['GET', room(b.code)]]), r = load(raw); if (!r) return { no: 'missing' };
      const ticket = secret(), [ok] = await run([['SET', claim(b.code), ticket, 'EX', TTL, 'NX'], ['ZREM', net(r.home), b.code]]); return ok ? { sdp: r.sdp, ticket } : { no: 'taken' };
    }
    case 'answer': {
      if (!isCode(b.code) || !isSdp(b.sdp)) return null;
      const [held] = await run([['GET', claim(b.code)]]); if (!held || held !== b.ticket) return { no: 'missing' };
      await run([['SET', answer(b.code), b.sdp, 'EX', TTL]]); return { ok: true };
    }
    case 'close': {
      if (!isCode(b.code)) return null;
      const [raw] = await run([['GET', room(b.code)]]), r = load(raw); if (r && r.key === b.key) await run([['DEL', room(b.code), answer(b.code)], ['ZREM', net(r.home), b.code]]); return { ok: true };
    }
    default: return null;
  }
}

/** Web-standard request handler around `meet`. Without a store it reports that matching is not set up. */
export async function respond(request, ip, run) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  // only this site's own pages may use it
  let from; try { from = new URL(request.headers.get('origin') ?? '').host; } catch { /* none */ }
  if (!from || from !== request.headers.get('host')) return json({ error: 'forbidden' }, 403);
  if (!run) return json({ error: 'not set up' }, 503);
  const text = await request.text(); if (text.length > MAX_SDP * 2) return json({ error: 'too large' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'bad request' }, 400); }
  try { const out = await meet(body, ip, run); return out ? json(out) : json({ error: 'bad request' }, 400); } catch (e) { console.error('meet:', e?.message); return json({ error: 'unavailable' }, 502); }
}

/** A Redis database over HTTPS (Upstash). Null when the site has none connected. */
export function redis(env) {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL, token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN; if (!url || !token) return null;
  return async (commands) => {
    const r = await fetch(`${url.replace(/\/$/, '')}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(commands), signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`store answered ${r.status}`); const out = await r.json(), bad = out.find((x) => x.error); if (bad) throw new Error(bad.error); return out.map((x) => x.result);
  };
}

/** The few Redis commands used above, for development and tests. */
export function memory(clock = Date.now) {
  const data = new Map(), live = (k) => { const e = data.get(k); if (e && e.until <= clock()) { data.delete(k); return undefined; } return e; };
  const zset = (k) => { let e = live(k); if (!e) data.set(k, (e = { v: new Map(), until: Infinity })); return e.v; }, num = (s) => (s === '-inf' ? -Infinity : s === '+inf' ? Infinity : Number(s));
  const within = (k, a, b) => [...(live(k)?.v ?? [])].filter(([, s]) => s >= num(a) && s <= num(b)).sort((p, q) => p[1] - q[1]).map(([m]) => m);
  const ops = {
    GET: (k) => live(k)?.v ?? null, EXISTS: (k) => (live(k) ? 1 : 0), DEL: (...ks) => ks.filter((k) => live(k) && data.delete(k)).length,
    SET: (k, v, _ex, s, nx) => { if (nx && live(k)) return null; data.set(k, { v, until: clock() + s * 1000 }); return 'OK'; },
    EXPIRE: (k, s) => { const e = live(k); if (!e) return 0; e.until = clock() + s * 1000; return 1; },
    ZADD: (k, s, m) => { zset(k).set(m, s); return 1; }, ZREM: (k, m) => (live(k)?.v.delete(m) ? 1 : 0), ZCARD: (k) => live(k)?.v.size ?? 0,
    ZRANGEBYSCORE: within, ZCOUNT: (k, a, b) => within(k, a, b).length,
    HINCRBY: (k, f, n) => { const h = zset(k), v = Number(h.get(f) ?? 0) + n; h.set(f, String(v)); return v; }, HSET: (k, f, v) => { const h = zset(k), made = h.has(f) ? 0 : 1; h.set(f, v); return made; },
    HGETALL: (k) => [...(live(k)?.v ?? [])].flat(), HDEL: (k, ...fs) => fs.filter((f) => live(k)?.v.delete(f)).length,
    ZREMRANGEBYSCORE: (k, a, b) => { const gone = within(k, a, b); for (const m of gone) live(k).v.delete(m); return gone.length; },
  };
  return async (commands) => commands.map(([c, ...a]) => ops[c](...a));
}
