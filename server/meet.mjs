/**
 * How two browsers find each other on the website. Nothing here carries the fight: the browsers
 * swap one connection offer and one answer through this, then talk to each other directly.
 *
 * Hosted games are listed only to visitors who reach the site from the same network (the same public
 * address), and can be joined from anywhere by typing the code. Whoever asks for a quick match waits
 * in one line that is open to everybody (`pbc:open`), and is paired with the next one who asks. Everything expires within seconds of a
 * player leaving, and addresses are stored only as hashes.
 *
 * The store takes Redis commands in batches, so the website can use a Redis database and
 * development can use the small in-memory stand-in below.
 */
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', TTL = 20, MAX_PER_NET = 40, MAX_SDP = 8000;
const room = (c) => `pbc:room:${c}`, claim = (c) => `pbc:claim:${c}`, answer = (c) => `pbc:answer:${c}`, net = (h) => `pbc:net:${h}`;
const OPEN = 'pbc:open';
const stage = (c) => `pbc:stage:${c}`, knocks = (h) => `pbc:knock:${h}`, seat = (c, id) => `pbc:seat:${c}:${id}`, hashed = (k) => createHash('sha256').update(String(k)).digest('hex').slice(0, 24);
const MEND_TTL = 90, STAGE_TTL = 60, isStage = (c) => typeof c === 'string' && /^[A-Z]{8}$/.test(c), isId = (s) => typeof s === 'string' && /^[0-9a-f]{24}$/.test(s);
const isCode = (c) => typeof c === 'string' && /^[A-Z]{4}$/.test(c), isSdp = (s) => typeof s === 'string' && s.startsWith('v=0') && s.length <= MAX_SDP;
const secret = () => randomBytes(12).toString('hex');

/** Devices behind one router share an IPv4 address, or the first half of an IPv6 one. */
export function network(ip) {
  let a = String(ip || 'unknown').trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, '');
  if (a.includes(':')) { const [head, tail] = a.split('::'), h = head ? head.split(':') : []; if (tail !== undefined) while (h.length < 4) h.push('0'); a = h.slice(0, 4).map((p) => p.replace(/^0+(?=.)/, '')).join(':'); }
  return createHash('sha256').update(a).digest('hex').slice(0, 24);
}

/**
 * The addresses a browser may use to reach the other one. A relay (TURN) helps the few whose routers or
 * mobile networks block direct connections; its password is made here and works for three hours.
 */
export function ice(env, now = Date.now()) {
  const out = [{ urls: 'stun:stun.cloudflare.com:3478' }]; if (!env?.TURN_HOST || !env.TURN_SECRET) return out;
  const username = `${Math.floor(now / 1000) + 3 * 3600}:pbc`, credential = createHmac('sha1', env.TURN_SECRET).update(username).digest('base64');
  return [...out, { urls: [`turn:${env.TURN_HOST}:3478?transport=udp`, `turn:${env.TURN_HOST}:3478?transport=tcp`], username, credential }];
}

/** One request. `run` executes a batch of Redis commands and returns their results in order. */
export async function meet(body, ip, run, now = Date.now()) {
  const b = body && typeof body === 'object' ? body : {}, home = network(ip), until = now + TTL * 1000;
  const load = (raw) => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
  const lineOf = (r) => (r.open ? OPEN : net(r.home));
  const take = async (code) => {
    const [raw] = await run([['GET', room(code)]]), r = load(raw); if (!r) return { no: 'missing' };
    const ticket = secret(), [ok] = await run([['SET', claim(code), ticket, 'EX', TTL, 'NX'], ['ZREM', lineOf(r), code]]); return ok ? { sdp: r.sdp, ticket } : { no: 'taken' };
  };
  switch (b.do) {
    case 'list': { const [codes] = await run([['ZRANGEBYSCORE', net(home), now, '+inf']]); return { rooms: codes.slice(0, MAX_PER_NET) }; }
    case 'host': {
      if (!isSdp(b.sdp)) return null;
      const line = b.open === true ? OPEN : net(home), [, open] = await run([['ZREMRANGEBYSCORE', line, '-inf', now], ['ZCARD', net(home)]]); if (open >= MAX_PER_NET) return { no: 'full' };
      const key = secret(), value = JSON.stringify({ home, key, sdp: b.sdp, ...(b.open === true ? { open: true } : {}) });
      for (let i = 0; i < 5; i++) {
        const code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''), [ok] = await run([['SET', room(code), value, 'EX', TTL, 'NX']]);
        if (ok) { await run([['DEL', claim(code), answer(code)], ['ZADD', line, until, code], ['EXPIRE', line, TTL * 3]]); return { code, key }; }
      }
      return { no: 'full' };
    }
    // the host asks every couple of seconds, which also keeps the game listed
    case 'wait': {
      if (!isCode(b.code)) return null;
      const [raw, reply, taken] = await run([['GET', room(b.code)], ['GET', answer(b.code)], ['EXISTS', claim(b.code)]]), r = load(raw); if (!r || r.key !== b.key) return { gone: true };
      if (reply) { await run([['DEL', room(b.code), answer(b.code)], ['ZREM', lineOf(r), b.code]]); return { sdp: reply }; }
      await run([['EXPIRE', room(b.code), TTL], ...(taken ? [] : [['ZADD', lineOf(r), until, b.code], ['EXPIRE', lineOf(r), TTL * 3]])]); return { taken: !!taken };
    }
    // Quick match: take somebody who is waiting. Two who began to wait at the same moment would never meet, so whoever
    // waits asks again, and only the later code looks for earlier ones: never both ways at once.
    case 'find': {
      const own = b.code === undefined ? null : b.code; if (own !== null && !isCode(own)) return null;
      const [codes] = await run([['ZRANGEBYSCORE', OPEN, now, '+inf']]), others = codes.filter((c) => (own === null ? true : c < own)).slice(0, 5); if (!others.length) return { none: true };
      // nobody may join our own game from here on
      if (own !== null) { const [raw] = await run([['GET', room(own)]]); if (load(raw)?.key !== b.key) return { gone: true }; const [ok] = await run([['SET', claim(own), secret(), 'EX', TTL, 'NX']]); if (!ok) return { none: true }; }
      for (const code of others) { const got = await take(code); if (got.sdp) return { code, ...got }; }
      if (own !== null) await run([['DEL', claim(own)]]); return { none: true };
    }
    // only one player can hold the claim; it lapses if they never answer
    case 'join': {
      if (!isCode(b.code)) return { no: 'missing' };
      return take(b.code);
    }
    case 'answer': {
      if (!isCode(b.code) || !isSdp(b.sdp)) return null;
      const [held] = await run([['GET', claim(b.code)]]); if (!held || held !== b.ticket) return { no: 'missing' };
      await run([['SET', answer(b.code), b.sdp, 'EX', TTL]]); return { ok: true };
    }
    case 'close': {
      if (!isCode(b.code)) return null;
      const [raw] = await run([['GET', room(b.code)]]), r = load(raw); if (r && r.key === b.key) await run([['DEL', room(b.code), answer(b.code)], ['ZREM', lineOf(r), b.code]]); return { ok: true };
    }
    // Two players who lost each other during a match. Both know a key that they exchanged while connected; side 0 leaves offers
    // under it and side 1 answers, each naming the attempt. One request leaves something and looks at the other side.
    case 'mend': {
      if (!isId(b.key) || (b.side !== 0 && b.side !== 1)) return null; const at = (s) => `pbc:mend:${b.key}:${s}`;
      if (b.over === true) { await run([['SET', at(b.side), 'over', 'EX', MEND_TTL]]); return { ok: true }; }
      const put = isId(b.id) && isSdp(b.sdp) ? [['SET', at(b.side), JSON.stringify({ id: b.id, sdp: b.sdp }), 'EX', MEND_TTL]] : [], got = (await run([...put, ['GET', at(1 - b.side)]])).at(-1);
      return got === 'over' ? { gone: true } : load(got) ?? { wait: true };
    }
    // Watching live. The player opens a stage and asks who knocked; a viewer leaves an offer there and picks up the answer.
    // The code is long because it is the only thing that keeps strangers out, and it is listed nowhere.
    case 'stage': {
      const key = secret(); for (let i = 0; i < 3; i++) { const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join(''), [ok] = await run([['SET', stage(code), hashed(key), 'EX', STAGE_TTL, 'NX']]); if (ok) return { code, key }; } return { no: 'full' };
    }
    case 'doors': {
      if (!isStage(b.code)) return null; const h = hashed(b.key);
      // the stage lapses unless it is kept; most requests cost one command only
      if (b.keep === true) { const [owner] = await run([['GET', stage(b.code)]]); if (owner !== null && owner !== h) return { gone: true }; await run([['SET', stage(b.code), h, 'EX', STAGE_TTL]]); }
      const [got] = await run([['LPOP', knocks(h), 4]]); return { in: (got ?? []).map(load).filter(Boolean) };
    }
    case 'knock': {
      if (!isStage(b.code) || !isSdp(b.sdp)) return null; const [h] = await run([['GET', stage(b.code)]]); if (!h) return { no: 'missing' };
      const [waiting] = await run([['LLEN', knocks(h)]]); if (waiting >= 12) return { no: 'full' }; const id = secret(); await run([['RPUSH', knocks(h), JSON.stringify({ id, sdp: b.sdp })], ['EXPIRE', knocks(h), 25]]); return { id };
    }
    case 'admit': {
      if (!isStage(b.code) || !isId(b.id) || (b.full !== true && !isSdp(b.sdp))) return null; const [h] = await run([['GET', stage(b.code)]]); if (h !== hashed(b.key)) return { gone: true };
      await run([['SET', seat(b.code, b.id), b.full === true ? 'full' : b.sdp, 'EX', TTL]]); return { ok: true };
    }
    case 'seat': { if (!isStage(b.code) || !isId(b.id)) return null; const [sdp] = await run([['GET', seat(b.code, b.id)]]); return !sdp ? { wait: true } : sdp === 'full' ? { no: 'full' } : { sdp }; }
    case 'unstage': { if (!isStage(b.code)) return null; const [h] = await run([['GET', stage(b.code)]]); if (h && h === hashed(b.key)) await run([['DEL', stage(b.code), knocks(h)]]); return { ok: true }; }
    default: return null;
  }
}

/** Web-standard request handler around `meet`. Without a store it reports that matching is not set up. */
export async function respond(request, ip, run, env = {}) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  // only this site's own pages may use it
  let from; try { from = new URL(request.headers.get('origin') ?? '').host; } catch { /* none */ }
  if (!from || from !== request.headers.get('host')) return json({ error: 'forbidden' }, 403);
  if (!run) return json({ error: 'not set up' }, 503);
  const text = await request.text(); if (text.length > MAX_SDP * 2) return json({ error: 'too large' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'bad request' }, 400); }
  if (body?.do === 'ice') return json({ ice: ice(env) });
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
    RPUSH: (k, v) => { let e = live(k); if (!e) data.set(k, (e = { v: [], until: Infinity })); return e.v.push(v); }, LLEN: (k) => live(k)?.v.length ?? 0, LPOP: (k, n) => { const e = live(k), out = e ? e.v.splice(0, n) : []; if (e && !e.v.length) data.delete(k); return out.length ? out : null; },
    ZRANGEBYSCORE: within, ZCOUNT: (k, a, b) => within(k, a, b).length,
    HINCRBY: (k, f, n) => { const h = zset(k), v = Number(h.get(f) ?? 0) + n; h.set(f, String(v)); return v; }, HSET: (k, f, v) => { const h = zset(k), made = h.has(f) ? 0 : 1; h.set(f, v); return made; },
    HGETALL: (k) => [...(live(k)?.v ?? [])].flat(), HDEL: (k, ...fs) => fs.filter((f) => live(k)?.v.delete(f)).length,
    ZREMRANGEBYSCORE: (k, a, b) => { const gone = within(k, a, b); for (const m of gone) live(k).v.delete(m); return gone.length; },
  };
  return async (commands) => commands.map(([c, ...a]) => ops[c](...a));
}
