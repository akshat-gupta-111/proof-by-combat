/**
 * The meeting point for two-player matches: a small WebSocket relay that runs inside the Vite
 * server (`npm run lan`, and also `npm run dev`). It pairs two browsers and passes their messages on.
 * It never looks at the game itself.
 *
 * Browser to server: {t:'host'} | {t:'join',code} | {t:'leave'} | '>' + anything, forwarded to the other player
 * Server to browser: hello | rooms | hosting | paired | gone | no, or a forwarded '>' message
 */
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import { memory, respond } from '../server/meet.mjs';
import { giveReport, takePulse } from '../server/stats.mjs';

const PATH = '/lan', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX_ROOMS = 50;

/** this computer's addresses, real network cards before virtual ones */
export function addresses(nets = networkInterfaces()) {
  const virtual = /vethernet|wsl|hyper-v|virtualbox|vmware|docker|tailscale|zerotier|vpn|^(br|veth|utun|tun)/i;
  return Object.entries(nets).flatMap(([name, list]) => (list ?? []).filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => ({ ip: a.address, v: virtual.test(name) ? 1 : 0 }))).sort((a, b) => a.v - b.v).map((a) => a.ip);
}

/** Attach the relay to a running HTTP server. */
export function relay(http, { reachable = false, heartbeat = 4000 } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  /** code -> [host, guest | null] */
  const rooms = new Map();
  const say = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const list = () => ({ t: 'rooms', rooms: [...rooms].filter(([, r]) => !r[1]).map(([c]) => c) });
  const announce = () => { const l = list(); for (const c of wss.clients) if (!c.room) say(c, l); };
  const leave = (ws) => {
    const code = ws.room, r = rooms.get(code); if (!r) return;
    rooms.delete(code); for (const p of r) if (p) { p.room = null; if (p !== ws) say(p, { t: 'gone' }); }
    announce();
  };
  wss.on('connection', (ws) => {
    ws.room = null; ws.alive = true;
    ws.on('pong', () => { ws.alive = true; }); ws.on('close', () => leave(ws)); ws.on('error', () => ws.terminate());
    say(ws, { t: 'hello', ips: addresses(), reachable }); say(ws, list());
    ws.on('message', (data, binary) => {
      if (binary) return; const s = data.toString(); ws.alive = true;
      if (s[0] === '>') { const r = rooms.get(ws.room), o = r && (r[0] === ws ? r[1] : r[0]); if (o?.readyState === 1) o.send(s); return; }
      let m; try { m = JSON.parse(s); } catch { return; }
      if (m?.t === 'leave') { leave(ws); say(ws, list()); }
      else if (m?.t === 'host' && !ws.room) {
        if (rooms.size >= MAX_ROOMS) return say(ws, { t: 'no', why: 'full' });
        let code; do code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); while (rooms.has(code));
        rooms.set(code, [ws, null]); ws.room = code; say(ws, { t: 'hosting', code }); announce();
      } else if (m?.t === 'join' && !ws.room) {
        const code = String(m.code).toUpperCase(), r = rooms.get(code); if (!r || r[1]) return say(ws, { t: 'no', why: r ? 'taken' : 'missing' });
        r[1] = ws; ws.room = code; r.forEach((p, side) => say(p, { t: 'paired', side })); announce();
      }
    });
  });
  // a computer that vanished (lid closed, Wi-Fi gone) never says goodbye
  const beat = setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, heartbeat);
  beat.unref();
  http.on('upgrade', (req, socket, head) => {
    if (req.url?.split('?')[0] !== PATH) return; // Vite's own hot-reload socket shares this server
    // only pages served by this very server may connect
    let from; try { from = new URL(req.headers.origin ?? '').host; } catch { /* no origin */ }
    if (from !== req.headers.host) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });
  http.on('close', () => { clearInterval(beat); for (const c of wss.clients) c.terminate(); });
  return wss;
}

/** The website's services with an in-memory store, so they can be tried locally by adding ?web to the address. /admin opens with the ADMIN_KEY this server was started with. */
const services = (store = memory()) => async (req, res, next) => {
  const path = req.url?.split('?')[0]; if (path === '/admin') { req.url = '/admin.html'; return next(); }
  if (!['/api/meet', '/api/pulse', '/api/stats'].includes(path) || req.method !== 'POST') return next();
  const chunks = []; for await (const c of req) chunks.push(c);
  const { origin = '', host = '', authorization = '', 'user-agent': agent = '' } = req.headers, ask = new Request('http://local/', { method: 'POST', headers: { origin, host, authorization, 'user-agent': agent }, body: Buffer.concat(chunks) });
  const out = await (path === '/api/meet' ? respond(ask, req.socket.remoteAddress, store, process.env) : path === '/api/pulse' ? takePulse(ask, store) : giveReport(ask, store, process.env));
  res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(await out.text());
};
const LOCAL = [undefined, false, 'localhost', '127.0.0.1', '::1'];
/** Vite plugin */
export const lan = () => ({
  name: 'proof-by-combat-lan',
  configureServer(s) { s.middlewares.use(services()); if (s.httpServer) relay(s.httpServer, { reachable: !LOCAL.includes(s.config.server.host) }); },
  configurePreviewServer(s) { s.middlewares.use(services()); relay(s.httpServer, { reachable: !LOCAL.includes(s.config.preview.host) }); },
});
