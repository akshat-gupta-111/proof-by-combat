import type { Wire } from './versus';

/** Lets two browsers learn their outside address, which is enough for most routers. The website may add a relay for the rest. */
const STUN: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];
const LIST_EVERY = 3000, WAIT_EVERY = 2000, GATHER = 2000, CONNECT = 15000, LOST = 6000;
type Reply = { rooms?: string[]; code?: string; key?: string; sdp?: string; ticket?: string; no?: string; gone?: boolean; none?: boolean; taken?: boolean; ice?: RTCIceServer[]; id?: string; in?: { id: string; sdp: string }[] };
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
 */
export class MeetWire implements Wire {
  onopen: (() => void) | null = null; onclose: (() => void) | null = null; onmessage: ((e: { data: unknown }) => void) | null = null;
  private pc: RTCPeerConnection | null = null; private dc: RTCDataChannel | null = null; private quick: RTCDataChannel | null = null; private ice = STUN; private mine: { code: string; key: string } | null = null;
  /** raised whenever the player moves on, so answers to older requests are ignored */
  private turn = 0; private timer = 0; private closed = false; private greeted = false; private misses = 0; private paired = false;
  private bye = () => { this.withdraw(true); this.pc?.close(); };

  constructor(private url = '/api/meet') { addEventListener('pagehide', this.bye); queueMicrotask(() => void this.browse()); }

  send(s: string, fast = false): void {
    if (fast && this.quick?.readyState === 'open') { if (this.quick.bufferedAmount < 16384) this.quick.send(s); return; }
    if (s[0] === '>') { if (this.dc?.readyState === 'open') this.dc.send(s); return; }
    const m = JSON.parse(s) as { t: string; code?: string };
    if (m.t === 'host') void this.host(false); else if (m.t === 'quick') void this.seek(); else if (m.t === 'join') void this.join(String(m.code).toUpperCase()); else if (m.t === 'leave') { this.reset(); void this.browse(); }
  }
  close(): void { this.closed = true; this.reset(); removeEventListener('pagehide', this.bye); }

  private say(o: object): void { if (!this.closed) this.onmessage?.({ data: JSON.stringify(o) }); }
  private ask(o: object): Promise<Reply> { return introduce(o, this.url); }
  private later(ms: number, fn: () => void): void { clearTimeout(this.timer); this.timer = window.setTimeout(fn, ms); }
  private withdraw(leaving = false): void { if (!this.mine) return; const body = JSON.stringify({ do: 'close', ...this.mine }); this.mine = null; if (leaving) navigator.sendBeacon(this.url, body); else void fetch(this.url, { method: 'POST', body }).catch(() => {}); }
  private reset(): void { this.turn++; clearTimeout(this.timer); this.withdraw(); this.paired = false; const pc = this.pc; this.pc = this.dc = this.quick = null; pc?.close(); }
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

  private peer(side: 0 | 1): RTCPeerConnection {
    const pc = (this.pc = new RTCPeerConnection({ iceServers: this.ice })); let lost = 0;
    // agreed in advance on both ends, so either side can use it as soon as it opens
    const dc = (this.dc = pc.createDataChannel('fight', { negotiated: true, id: 0 })); const mine = () => this.pc === pc;
    dc.onopen = () => { if (!mine()) return; clearTimeout(this.timer); this.paired = true; this.mine = null; this.say({ t: 'paired', side }); };
    dc.onmessage = (e) => { if (mine() && typeof e.data === 'string' && e.data[0] === '>' && e.data.length < 2048) this.onmessage?.({ data: e.data }); };
    // controls: a lost message is not worth waiting for, because the next one repeats what it said
    const quick = (this.quick = pc.createDataChannel('controls', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 })); quick.onmessage = dc.onmessage;
    const gone = () => { if (!mine()) return; if (!this.paired) { this.refuse('blocked'); return; } this.reset(); this.say({ t: 'gone' }); void this.browse(); };
    dc.onclose = gone;
    pc.onconnectionstatechange = () => { clearTimeout(lost); if (pc.connectionState === 'failed') gone(); else if (pc.connectionState === 'disconnected') lost = window.setTimeout(gone, LOST); };
    return pc;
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
