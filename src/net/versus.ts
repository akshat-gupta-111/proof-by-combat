import type { PlaceId } from '../meta/places';
import type { Fight } from '../sim/fight';
import type { FighterId, Side } from '../sim/types';
import { delayFor, Rollback, type Hooks } from './rollback';
import { MeetWire } from './meet';
import { parse, type PeerMsg } from './protocol';

export type Start = Extract<PeerMsg, { t: 'start' }>;
export type Phase = 'lobby' | 'select' | 'place' | 'load' | 'fight' | 'result';
/** the part of a WebSocket this needs, so tests can supply their own */
export interface Wire { /** `fast`: may be lost or overtaken, but never waits for an older message */ send(s: string, fast?: boolean): void; close(): void; onopen: (() => void) | null; onclose: (() => void) | null; onmessage: ((e: { data: unknown }) => void) | null }
export interface VersusHooks {
  /** something on the lobby or selection screen changed */
  change(): void;
  select(why: 'paired' | 'back' | 'desync'): void;
  start(s: Start): void;
  /** the other player left, the matching service or relay is out of reach, or the line to the other player could not be mended */
  gone(why: 'left' | 'lost' | 'cut'): void;
  refused(why: string): void;
  /** the other player shares this match with viewers, or stopped */
  live?(on: boolean): void;
  /** the line to the other player broke, or works again */
  line?(up: boolean): void;
}
export const LAN_PATH = '/lan';
/** Is this page served by one of the players' own computers (`npm run lan`) rather than the website? */
export const ownServer = (host = location.hostname): boolean => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[)/.test(host) || host.endsWith('.local') || !host.includes('.');
const dial = (): Wire => !ownServer() || new URLSearchParams(location.search).has('web') ? new MeetWire() : new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${LAN_PATH}`) as unknown as Wire;

/**
 * One two-player session: finding each other, choosing scientists, and keeping matches in step.
 * Knows nothing about the DOM. Side 0 is the player who hosted, on both screens.
 */
export class Versus {
  phase: Phase = 'lobby'; net: 'connecting' | 'open' | 'offline' = 'connecting';
  /** open games on this server, its addresses, and whether other computers can reach it */
  rooms: string[] = []; ips: string[] = []; reachable = false;
  /** found through the website, or through a server on a player's own computer */
  kind: 'web' | 'lan' = 'lan';
  /** the other player has been found and the two computers are connecting */
  linking = false;
  /** we asked for a quick match, and wait for anybody */
  seeking = false;
  /** the code of our own game while we wait for somebody to join */
  code = '';
  side: Side = 0; picks: [FighterId, FighterId] = ['newton', 'einstein']; ready: [boolean, boolean] = [false, false];
  /** the teammate each of them takes along; empty for nobody */
  mates: [FighterId | '', FighterId | ''] = ['', ''];
  match = 0; score: [number, number] = [0, 0]; again: [boolean, boolean] = [false, false]; peerPaused = false;
  /** the line to the other player is down and being mended */
  broken = false;
  /** where the next match is fought. The host chooses; empty until they first do. */
  place: PlaceId | null = null;
  private roll: Rollback | null = null; private beat = 0;
  /** milliseconds to the other player and back, 0 until measured */
  ping = 0;
  /** the shortest time measured: what the line can do when neither computer is busy loading */
  private best = 0; private wire!: Wire; private loaded = [-1, -1]; private go: (() => void) | null = null;
  private sums = new Map<number, number>(); private closed = false;

  constructor(private on: VersusHooks, private favourite: FighterId, private wanted: string | null = null, private connect: () => Wire = dial) { this.open(); }

  open(): void {
    this.net = 'connecting'; const w = (this.wire = this.connect());
    w.onclose = () => {
      if (this.closed || w !== this.wire) return;
      const was = this.phase; this.net = 'offline'; this.reset(); if (was === 'lobby') this.on.change(); else this.on.gone('lost');
    };
    w.onmessage = (e) => { if (!this.closed && typeof e.data === 'string') { if (e.data[0] === '>') { const m = parse(e.data.slice(1)); if (m) this.peer(m); } else this.server(e.data); } };
  }
  /** drop everything; this object is finished afterwards */
  close(): void { this.closed = true; this.roll = null; this.wire.close(); }
  host(): void { this.say({ t: 'host' }); }
  /** play against anybody who is looking for a match right now */
  quick(): void { this.say({ t: 'quick' }); }
  join(code: string): void { this.say({ t: 'join', code }); }
  /** back to the list of games, from any point */
  leave(): void { this.say({ t: 'leave' }); this.reset(); }

  get rival(): Side { return this.side === 0 ? 1 : 0; }
  get hosting(): boolean { return this.side === 0; }
  pick(id: FighterId): void { if (this.phase !== 'select' || this.ready[this.side]) return; this.picks[this.side] = id; this.tell({ t: 'pick', id }); if (this.mates[this.side] === id) this.mate(''); this.on.change(); }
  mate(id: FighterId | ''): void { if (this.phase !== 'select' || this.ready[this.side] || id === this.picks[this.side]) return; this.mates[this.side] = id; this.tell({ t: 'mate', id }); this.on.change(); }
  /** Taking it back on the location screen returns both players to their scientists. */
  setReady(on: boolean): void { if (this.phase !== 'select' && (this.phase !== 'place' || on)) return; this.phase = 'select'; this.ready[this.side] = on; this.tell({ t: 'ready', on }); this.on.change(); this.advance(); }
  /** the host looks at a location; the other player sees it too */
  setPlace(id: PlaceId): void { if (!this.hosting || this.phase !== 'place') return; this.place = id; this.tell({ t: 'place', id }); this.on.change(); }
  /** the host settles on the location, which starts the match */
  confirm(): void { if (this.hosting && this.phase === 'place') this.launch(); }
  rematch(): void { if (this.phase !== 'result') return; this.again[this.side] = true; this.tell({ t: 'again', m: this.match }); this.on.change(); this.advance(); }
  backToSelect(): void { this.tell({ t: 'select', m: this.match }); this.choose('back'); }
  pause(on: boolean): void { this.tell({ t: 'pause', on }); }
  live(on: boolean): void { this.tell({ t: 'live', on }); }
  /** the match as viewers get it: controls that are final, and what the fight looks like after some of them */
  tape: { add(a: number, b: number): void; sum(n: number, h: number): void } | null = null;

  /** Call when this computer has loaded the match; resolves once both have. */
  whenLoaded(): Promise<void> {
    this.loaded[this.side] = this.match; this.tell({ t: 'loaded', m: this.match });
    return new Promise((done) => { this.go = () => { this.phase = 'fight'; done(); }; this.maybeGo(); });
  }
  /** Play the next tick of the match. False while the other computer is too far behind. */
  frame(f: Fight, h: Hooks): boolean { return this.roll?.frame(f, h) ?? false; }
  /** Call once per drawn frame: measures the line, and repeats controls that may have been lost. */
  pulse(now = performance.now()): void { this.roll?.pulse(); if (this.phase !== 'lobby' && now - this.beat > 1000) { this.beat = now; this.tell({ t: 'ping', s: Math.round(now) }, true); } }
  /** the match is over, and nothing can change that any more */
  settled(f: Fight): boolean { return f.phase === 'over' && (!this.roll || this.roll.over); }
  /** how fast our clock should run, so that neither player gets ahead */
  get pace(): number { return this.roll?.pace ?? 1; }
  /** where a correction moved the fighters, to be faded out by the picture */
  get slip(): Rollback['slip'] | null { return this.roll?.slip ?? null; }
  get corrections(): number { return this.roll?.corrections ?? 0; }
  finish(winner: Side): void { this.phase = 'result'; this.score[winner]++; this.again = [false, false]; }

  private say(o: object): void { if (this.net === 'open') this.wire.send(JSON.stringify(o)); }
  private tell(m: PeerMsg, fast = false): void { if (this.net === 'open') this.wire.send('>' + JSON.stringify(m), fast); }
  private reset(): void { this.phase = 'lobby'; this.code = ''; this.linking = this.seeking = false; this.roll = null; this.go = null; this.ping = this.best = 0; this.match = 0; this.score = [0, 0]; this.place = null; this.peerPaused = this.broken = false; }
  private choose(why: 'paired' | 'back' | 'desync'): void { this.phase = 'select'; this.roll = null; this.go = null; this.ready = [false, false]; this.peerPaused = false; this.on.select(why); }

  private server(raw: string): void {
    let d: { t?: string; [k: string]: unknown }; try { d = JSON.parse(raw); } catch { return; }
    if (d.t === 'hello') { this.net = 'open'; this.kind = d.kind === 'web' ? 'web' : 'lan'; this.ips = d.ips as string[]; this.reachable = d.reachable === true; if (this.wanted) { this.join(this.wanted); this.wanted = null; } this.on.change(); }
    else if (d.t === 'rooms') { const next = d.rooms as string[], same = next.join() === this.rooms.join(); this.rooms = next; if (this.phase === 'lobby' && !same) this.on.change(); }
    else if (d.t === 'seeking') { this.seeking = true; this.on.change(); }
    else if (d.t === 'linking') { this.linking = true; this.on.change(); }
    else if (d.t === 'hosting') { this.code = d.code as string; this.on.change(); }
    else if (d.t === 'paired') { this.reset(); this.side = d.side === 1 ? 1 : 0; this.picks = ['newton', 'einstein']; this.mates = ['', '']; this.choose('paired'); this.pick(this.favourite); }
    else if (d.t === 'line') { this.broken = d.up !== true; this.on.line?.(!this.broken); }
    else if (d.t === 'gone') { this.reset(); this.on.gone(d.why === 'cut' ? 'cut' : 'left'); }
    else if (d.t === 'no') { this.code = ''; this.linking = this.seeking = false; if (this.phase === 'lobby') this.on.change(); this.on.refused(String(d.why)); }
  }
  private peer(m: PeerMsg): void {
    switch (m.t) {
      case 'pick': if (this.phase === 'select' || this.phase === 'place') { this.picks[this.rival] = m.id; this.on.change(); } break;
      case 'mate': if (this.phase === 'select' || this.phase === 'place') { this.mates[this.rival] = m.id; this.on.change(); } break;
      case 'ready': if (this.phase === 'select' || this.phase === 'place') { this.ready[this.rival] = m.on; if (!m.on) this.phase = 'select'; this.on.change(); this.advance(); } break;
      // if we took our own ready back while this was on its way, the host is about to hear of it
      case 'place': if (!this.hosting && this.ready[1] && (this.phase === 'select' || this.phase === 'place')) { this.phase = 'place'; this.place = m.id; this.on.change(); } break;
      case 'again': if (this.phase === 'result' && m.m === this.match) { this.again[this.rival] = true; this.on.change(); this.advance(); }
        // their last tick can finish a moment before ours: remember the answer
        else if (this.phase === 'fight' && m.m === this.match) this.early = m.m; break;
      case 'select': if (m.m === this.match && this.phase !== 'select' && this.phase !== 'lobby') this.choose('back'); break;
      case 'start': if (this.side === 1 && m.m === this.match + 1) this.begin(m); break;
      case 'loaded': this.loaded[this.rival] = m.m; this.maybeGo(); break;
      case 'in': if (m.m === this.match) this.roll?.receive(m); break;
      case 'ping': this.tell({ t: 'pong', s: m.s }, true); break;
      case 'pong': { const d = Math.max(1, Math.round(performance.now()) - m.s); if (d < 5000) { this.best = this.best ? Math.min(this.best, d) : d; this.ping = Math.round(this.ping ? this.ping + (d - this.ping) * 0.3 : d); } break; }
      case 'sum': if (m.m === this.match && this.roll) this.compare(m.n, m.h); break;
      case 'pause': this.peerPaused = m.on; break;
      case 'live': this.on.live?.(m.on); break;
    }
  }
  private early = -1;
  /** call after the result screen is up, in case the other player already asked for a rematch */
  catchUp(): void { if (this.early === this.match) { this.again[this.rival] = true; this.on.change(); this.advance(); } }

  /** The host moves both players on: from scientists to the location, and from the result to a rematch in the same place. */
  private advance(): void {
    if (!this.hosting) return;
    if (this.phase === 'select' && this.ready[0] && this.ready[1]) { this.phase = 'place'; this.setPlace(this.place ?? this.picks[1]); }
    else if (this.phase === 'result' && this.again[0] && this.again[1]) this.launch();
  }
  /** the host starts every match, so both computers always agree on what was chosen */
  private launch(): void {
    const s: Start = { t: 'start', m: this.match + 1, a: this.picks[0], b: this.picks[1], c: this.mates[0], d: this.mates[1], place: this.place ?? this.picks[1], sky: this.match % 3 };
    this.tell(s); this.begin(s);
  }
  private begin(s: Start): void {
    this.phase = 'load'; this.match = s.m; this.picks = [s.a, s.b]; this.mates = [s.c, s.d]; this.place = s.place; this.peerPaused = false; this.sums.clear();
    this.roll = new Rollback(this.side, delayFor(this.best), (c) => this.tell({ t: 'in', m: s.m, ...c }, true), (n, h) => { this.tell({ t: 'sum', m: s.m, n, h }); this.compare(n, h); this.tape?.sum(n, h); }); this.roll.tape = (a, b) => this.tape?.add(a, b); this.on.start(s);
  }
  private maybeGo(): void { if (this.go && this.loaded.every((m) => m === this.match)) { const g = this.go; this.go = null; g(); } }
  private compare(n: number, h: number): void {
    const other = this.sums.get(n); if (other === undefined) { this.sums.set(n, h); return; }
    this.sums.delete(n); if (other === h || this.phase !== 'fight') return;
    this.tell({ t: 'select', m: this.match }); this.choose('desync');
  }
}
