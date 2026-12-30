import type { Wire } from './versus';

/** Lets two browsers learn their outside address, which is enough for most routers. The website may add a relay for the rest. */
const STUN: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];
const LIST_EVERY = 3000, WAIT_EVERY = 2000, GATHER = 2000, CONNECT = 15000;
/** a weak line often recovers by itself: how long to wait before mending it, how long to keep trying, and how long one attempt may take */
const WEAK = 2500, MEND = 60_000, TRY = 12_000, MEND_EVERY = 1500, GREET = 5000;
type Reply = { rooms?: string[]; code?: string; key?: string; sdp?: string; ticket?: string; no?: string; gone?: boolean; wait?: boolean; none?: boolean; taken?: boolean; ice?: RTCIceServer[]; id?: string; in?: { id: string; sdp: string }[] };
/** one connection between the two players. While a broken one is replaced, both the old and the new one may deliver. */
interface Line { pc: RTCPeerConnection; dc: RTCDataChannel; quick: RTCDataChannel }
const name = (): string => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** one request to the matching service */
export async function introduce(o: object, url = '/api/meet'): Promise<Reply> { const r = await fetch(url, { method: 'POST', body: JSON.stringify(o), signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as Reply; }
let known: RTCIceServer[] = STUN, knownAt = -Infinity;
/** which servers may help two browsers reach each other; asked at most once an hour, and without an answer the direct way still works */
export async function helpers(url?: string): Promise<RTCIceServer[]> { if (performance.now() - knownAt > 3.6e6) try { const { ice } = await introduce({ do: 'ice' }, url); if (Array.isArray(ice) && ice.length) { known = ice; knownAt = performance.now(); } } catch { /* keep what we have */ } return known; }
/** our half of an introduction, once the browser has listed the ways it can be reached */
export async function describe(pc: RTCPeerConnection): Promise<string> {
  await pc.setLocalDescription();
  if (pc.iceGatheringState !== 'complete') await new Promise<void>((done) => { const t = setTimeout(done, GATHER); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }); });
  return pc.localDescription!.sdp;
}

/**
 * The website's way to connect two players: `/api/meet` introduces them, then a WebRTC data channel
 * carries the match straight from one computer to the other. It speaks the same messages as the
 * relay in `tools/lan.mjs`, so `Versus` cannot tell the two apart.
 *
 * Between the browsers: `>…` controls, which may be lost; `12>…` anything else, numbered, so that nothing is lost or
 * repeated when a broken line is replaced; `^12` received up to 12; `#{…}` greeting; `#mend` the line needs replacing; `#bye`.
 */
export class MeetWire implements Wire {
  onopen: (() => void) | null = null; onclose: (() => void) | null = null; onmessage: ((e: { data: unknown }) => void) | null = null;
  private line: Line | null = null; private ice = STUN; private mine: { code: string; key: string } | null = null;
  /** raised whenever the player moves on, so answers to older requests are ignored */
  private turn = 0; private timer = 0; private closed = false; private greeted = false; private misses = 0; private paired = false;
  private bye = () => { this.withdraw(true); if (this.mending) navigator.sendBeacon(this.url, this.over()); this.tell('#bye'); this.line?.pc.close(); };
  /** the match's own key for finding each other again, our side, and messages: last sent, last received, not yet confirmed */
  private key = ''; private side: 0 | 1 = 0; private sent = 0; private got = 0; private out: [number, string][] = []; private mending = false; private answered = '';

  constructor(private url = '/api/meet') { addEventListener('pagehide', this.bye); queueMicrotask(() => void this.browse()); }

  send(s: string, fast = false): void {
    if (s[0] === '>') { const q = this.line?.quick; if (fast) { if (q?.readyState === 'open' && q.bufferedAmount < 16384) q.send(s); } else if (this.paired) { const n = ++this.sent; this.out.push([n, s]); this.tell(n + s); } return; }
    const m = JSON.parse(s) as { t: string; code?: string };
    if (m.t === 'host') void this.host(false); else if (m.t === 'quick') void this.seek(); else if (m.t === 'join') void this.join(String(m.code).toUpperCase()); else if (m.t === 'leave') { this.reset(); void this.browse(); }
  }
  close(): void { this.closed = true; this.reset(); removeEventListener('pagehide', this.bye); }

  private say(o: object): void { if (!this.closed) this.onmessage?.({ data: JSON.stringify(o) }); }
  private ask(o: object): Promise<Reply> { return introduce(o, this.url); }
  private later(ms: number, fn: () => void): void { clearTimeout(this.timer); this.timer = window.setTimeout(fn, ms); }
  private withdraw(leaving = false): void { if (!this.mine) return; const body = JSON.stringify({ do: 'close', ...this.mine }); this.mine = null; if (leaving) navigator.sendBeacon(this.url, body); else void fetch(this.url, { method: 'POST', body }).catch(() => {}); }
  private tell(s: string): void { if (this.line?.dc.readyState === 'open') this.line.dc.send(s); }
  private over(): string { return JSON.stringify({ do: 'mend', key: this.key, side: this.side, over: true }); }
  private reset(): void {
    this.turn++; clearTimeout(this.timer); this.withdraw(); if (this.mending) void fetch(this.url, { method: 'POST', body: this.over() }).catch(() => {}); if (this.paired) this.tell('#bye');
    const old = this.line; this.paired = this.mending = false; this.line = null; this.key = this.answered = ''; this.sent = this.got = 0; this.out = []; if (old) setTimeout(() => old.pc.close(), 400);
  }
  private down(): void { this.reset(); if (!this.closed) this.onclose?.(); }
  /** back to the list after something went wrong */
  private refuse(why: string): void { this.reset(); this.say({ t: 'no', why }); void this.browse(); }

  private async browse(): Promise<void> {
    const turn = this.turn;
    if (!document.hidden || !this.greeted) try {
      const { rooms } = await this.ask({ do: 'list' }); if (turn !== this.turn) return; this.misses = 0;
      if (!this.greeted) { this.greeted = true; this.say({ t: 'hello', kind: 'web', ips: [], reachable: true }); } if (turn !== this.turn) return; this.say({ t: 'rooms', rooms });
    } catch { if (turn !== this.turn) return; if (!this.greeted || ++this.misses >= 3) { this.greeted = false; this.down(); return; } }
    this.later(LIST_EVERY, () => void this.browse());
  }

  /** `mend`: this one replaces a broken line, and takes over once it is open */
  private peer(side: 0 | 1, mend = false): RTCPeerConnection {
    // the channels are agreed in advance on both ends, so either side can use them as soon as they open
    const pc = new RTCPeerConnection({ iceServers: this.ice }), dc = pc.createDataChannel('fight', { negotiated: true, id: 0 }), turn = this.turn; let weak = 0;
    // controls: a lost message is not worth waiting for, because the next one repeats what it said
    const line: Line = { pc, dc, quick: pc.createDataChannel('controls', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }) }, mine = () => this.line === line; if (!mend) { this.line = line; this.side = side; }
    dc.onopen = () => {
      if (turn !== this.turn || (mend && !this.mending)) { pc.close(); return; }
      if (mend) { const old = this.line; this.line = line; this.mending = false; if (old) setTimeout(() => old.pc.close(), 4000);
        // open here but not over there: go on trying
        this.later(GREET, () => { if (mine()) void this.mend(); }); }
      else { this.mine = null; if (side === 0) this.key = name(); this.later(GREET, () => this.refuse('version')); }
      this.tell(`#${JSON.stringify({ v: __RULES__, key: this.key, got: this.got })}`);
    };
    const hear = (e: MessageEvent) => { if (turn === this.turn && typeof e.data === 'string' && e.data.length < 2048) this.hear(e.data); };
    dc.onmessage = line.quick.onmessage = hear;
    const broken = () => { if (!mine()) return; if (this.paired) void this.mend(); else this.refuse('blocked'); };
    // closed while the line was fine: they closed the page
    dc.onclose = () => { if (!mine() || this.mending) return; if (this.paired && pc.connectionState !== 'connected' && pc.connectionState !== 'closed') broken(); else if (this.paired) this.gone('left'); else this.refuse('blocked'); };
    pc.onconnectionstatechange = () => { clearTimeout(weak); if (pc.connectionState === 'failed') broken(); else if (pc.connectionState === 'disconnected') weak = window.setTimeout(broken, this.paired ? WEAK : CONNECT); };
    return pc;
  }
  private gone(why: 'left' | 'cut'): void { this.reset(); this.say({ t: 'gone', why }); void this.browse(); }
  private hear(s: string): void {
    if (s[0] === '>') { if (this.paired) this.onmessage?.({ data: s }); return; }
    if (s[0] === '^') { const n = Number(s.slice(1)); while (this.out.length && this.out[0][0] <= n) this.out.shift(); return; }
    if (s === '#bye') { if (this.paired) this.gone('left'); return; }
    if (s === '#mend') { if (this.paired) void this.mend(); return; }
    if (s[0] === '#') {
      let d: { v?: unknown; key?: unknown; got?: unknown }; try { d = JSON.parse(s.slice(1)); } catch { return; }
      if (d.v !== __RULES__) { this.refuse('version'); return; }
      if (this.paired) { clearTimeout(this.timer); this.hear(`^${Number(d.got)}`); for (const [n, m] of this.out) this.tell(n + m); this.say({ t: 'line', up: true }); return; }
      if (this.side === 1) { if (typeof d.key !== 'string' || !/^[0-9a-f]{24}$/.test(d.key)) return; this.key = d.key; }
      clearTimeout(this.timer); this.paired = true; this.say({ t: 'paired', side: this.side }); return;
    }
    const at = s.indexOf('>'), n = at > 0 ? Number(s.slice(0, at)) : NaN; if (!this.paired || !Number.isInteger(n) || n > this.got + 1) return;
    if (n === this.got + 1) { this.got = n; this.onmessage?.({ data: s.slice(at) }); } this.tell(`^${this.got}`);
  }

  /**
   * The line broke in the middle of a match, for instance because a phone changed networks or its player looked at another app.
   * Both browsers meet again through the key they share, and nobody has to leave the fight.
   */
  private async mend(): Promise<void> {
    if (this.mending || !this.paired) return; this.mending = true; this.tell('#mend'); this.say({ t: 'line', up: false });
    const turn = this.turn, since = performance.now(), on = () => this.mending && turn === this.turn, pause = (ms: number) => new Promise((r) => setTimeout(r, ms)), key = this.key, side = this.side; let next: RTCPeerConnection | null = null;
    const meet = async (more: object = {}): Promise<Reply> => { try { return await this.ask({ do: 'mend', key, side, ...more }); } catch { return {}; } };
    while (on() && performance.now() - since < MEND) {
      try {
        if (side === 0) {
          next?.close(); const pc = (next = this.peer(0, true)), id = name(), sdp = await describe(pc), t = performance.now(); let r = await meet({ id, sdp });
          for (let ok = false; on() && performance.now() - t < TRY; ) { if (r.gone) { this.gone('left'); return; } if (!ok && r.sdp && r.id === id) { ok = true; await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp }); } await pause(MEND_EVERY); if (!on()) return; if (!ok) r = await meet(r.id || r.wait ? {} : { id, sdp }); }
        } else {
          const r = await meet(); if (!on()) return; if (r.gone) { this.gone('left'); return; }
          if (r.sdp && r.id && r.id !== this.answered) { next?.close(); const pc = (next = this.peer(1, true)); await pc.setRemoteDescription({ type: 'offer', sdp: r.sdp }); const sdp = await describe(pc); if (!on()) return; const sent = await meet({ id: r.id, sdp }); if (sent.id || sent.wait) this.answered = r.id; }
          await pause(MEND_EVERY);
        }
      } catch { await pause(MEND_EVERY); }
    }
    if (on()) { next?.close(); this.gone('cut'); }
  }
  private async helpers(): Promise<void> { this.ice = await helpers(this.url); }

  /** quick match: take whoever is waiting, or wait for the next one */
  private async seek(): Promise<void> {
    this.reset(); const turn = this.turn; this.say({ t: 'seeking' });
    try { await this.helpers(); if (turn !== this.turn) return; const r = await this.ask({ do: 'find' }); if (turn !== this.turn) return; if (r.sdp && r.code) await this.answer(turn, r.code, r); else void this.host(true); } catch { if (turn === this.turn) this.refuse('failed'); }
  }
  private async host(open: boolean): Promise<void> {
    this.reset(); const turn = this.turn;
    try {
      await this.helpers(); if (turn !== this.turn) return; const pc = this.peer(0), sdp = await describe(pc); if (turn !== this.turn) return;
      const r = await this.ask({ do: 'host', sdp, open }); if (turn !== this.turn) { if (r.code) void this.ask({ do: 'close', code: r.code, key: r.key }).catch(() => {}); return; }
      if (!r.code || !r.key) { this.refuse(r.no ?? 'failed'); return; }
      this.mine = { code: r.code, key: r.key }; this.misses = 0; this.say(open ? { t: 'seeking' } : { t: 'hosting', code: r.code }); this.later(WAIT_EVERY, () => void this.wait(turn, pc, open));
    } catch { if (turn === this.turn) this.refuse('failed'); }
  }
  private async wait(turn: number, pc: RTCPeerConnection, open: boolean, n = 1): Promise<void> {
    try {
      const r = await this.ask({ do: 'wait', ...this.mine }); if (turn !== this.turn) return; this.misses = 0;
      // the listing lapses if this computer slept for a while: open a fresh game
      if (r.gone) { this.mine = null; void this.host(open); return; }
      if (r.sdp) { this.mine = null; this.say({ t: 'linking' }); this.later(CONNECT, () => this.refuse('blocked')); await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp }); return; }
      // somebody else may have begun to wait at the same moment
      if (open && !r.taken && n % 2 === 0) { const q = await this.ask({ do: 'find', ...this.mine }); if (turn !== this.turn) return; if (q.sdp && q.code) { this.reset(); await this.answer(this.turn, q.code, q); return; } }
    } catch { if (turn !== this.turn) return; if (++this.misses >= 5) { this.refuse('failed'); return; } }
    this.later(WAIT_EVERY, () => void this.wait(turn, pc, open, n + 1));
  }
  private async join(code: string): Promise<void> {
    this.reset(); const turn = this.turn; this.say({ t: 'linking' });
    try {
      await this.helpers(); if (turn !== this.turn) return; const r = await this.ask({ do: 'join', code }); if (turn !== this.turn) return; if (!r.sdp) { this.refuse(r.no ?? 'missing'); return; }
      await this.answer(turn, code, r);
    } catch { if (turn === this.turn) this.refuse('failed'); }
  }
  /** the other half: answer the offer of the player who waited */
  private async answer(turn: number, code: string, r: Reply): Promise<void> {
    this.say({ t: 'linking' });
    try {
      const pc = this.peer(1); await pc.setRemoteDescription({ type: 'offer', sdp: r.sdp! }); const sdp = await describe(pc); if (turn !== this.turn) return;
      this.later(CONNECT, () => this.refuse('blocked')); const a = await this.ask({ do: 'answer', code, ticket: r.ticket, sdp }); if (turn === this.turn && a.no) this.refuse(a.no);
    } catch { if (turn === this.turn) this.refuse('failed'); }
  }
}
