import { ROSTER, type FighterId, type Input, type Law } from '../sim/types';
import type { PlaceId } from '../meta/places';
import type { Fight, Snapshot } from '../sim/fight';

/** Controls for ticks `n` onwards, everything the other side has not confirmed yet, so a lost message costs nothing. `a`: ticks of yours that arrived; `f`: the tick we are at; `d`: how far ahead of you we think we are. */
export interface Controls { n: number; v: number[]; a: number; f: number; d: number }
/** What the two players' browsers say to each other. `m` is the match number, so late messages from an old match are ignored. */
export type PeerMsg =
  | { t: 'pick'; id: FighterId }
  /** the teammate they take along */
  | { t: 'mate'; id: FighterId | '' }
  | { t: 'ready'; on: boolean }
  /** the host is on the location screen and is looking at this one */
  | { t: 'place'; id: PlaceId }
  | { t: 'start'; m: number; a: FighterId; b: FighterId; /** their teammates */ c: FighterId | ''; d: FighterId | ''; place: PlaceId; sky: number }
  | { t: 'loaded'; m: number }
  /** they began or stopped sharing the match with viewers */
  | { t: 'live'; on: boolean }
  | ({ t: 'in'; m: number } & Controls)
  | { t: 'ping' | 'pong'; s: number }
  | { t: 'sum'; m: number; n: number; h: number }
  | { t: 'pause'; on: boolean }
  | { t: 'again'; m: number }
  | { t: 'select'; m: number };

const LAW_BITS: (Law | undefined)[] = [undefined, 'force', 'field', 'frame'];
/** one tick of controls in eleven bits: 0-1 walking, 2 guard, 3 jump, 4 strike, 5 ultimate, 6 mashing, 7-8 law, 9 special, 10 teammate */
export function pack(i: Input): number {
  return (Math.sign(i.move) + 1) | (i.guard ? 4 : 0) | (i.jump ? 8 : 0) | (i.strike ? 16 : 0) | (i.ult ? 32 : 0) | (i.mash ? 64 : 0) | (LAW_BITS.indexOf(i.law) << 7) | (i.special ? 512 : 0) | (i.assist ? 1024 : 0);
}
export function unpack(v: number): Input {
  return { move: Math.min(2, v & 3) - 1, guard: !!(v & 4), jump: !!(v & 8), strike: !!(v & 16), ult: !!(v & 32), mash: !!(v & 64), law: LAW_BITS[(v >> 7) & 3], special: !!(v & 512), assist: !!(v & 1024) };
}

const int = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
const anyone = (v: unknown): v is FighterId | '' => v === '' || ROSTER.includes(v as FighterId);
const who = (v: unknown): v is FighterId => ROSTER.includes(v as FighterId);
/** Messages come from another computer, so anything malformed is dropped here. */
export function parse(raw: string): PeerMsg | null {
  let d: Record<string, unknown>; try { d = JSON.parse(raw); } catch { return null; }
  if (!d || typeof d !== 'object') return null;
  const ok = (() => {
    switch (d.t) {
      case 'pick': case 'place': return who(d.id);
      case 'mate': return anyone(d.id);
      case 'ready': case 'pause': case 'live': return typeof d.on === 'boolean';
      case 'start': return int(d.m) && who(d.a) && who(d.b) && anyone(d.c) && anyone(d.d) && who(d.place) && int(d.sky, 2);
      case 'loaded': case 'again': case 'select': return int(d.m);
      case 'in': return int(d.m) && int(d.n) && Array.isArray(d.v) && d.v.length <= 60 && d.v.every((q) => int(q, 2047)) && int(d.a) && int(d.f) && Number.isInteger(d.d) && Math.abs(d.d as number) < 1000;
      case 'ping': case 'pong': return int(d.s);
      case 'sum': return int(d.m) && int(d.n) && int(d.h);
      default: return false;
    }
  })();
  return ok ? (d as PeerMsg) : null;
}

/** fingerprint of a fight: equal on both computers as long as they agree on everything that matters */
export function checksum(f: Fight | Snapshot): number {
  let h = 2166136261;
  const s = [f.phase, f.time, f.hitstop, f.entities.length, f.scene?.t ?? -1, ...f.aids.map((a) => a?.x ?? 99), ...f.fighters.flatMap((p) => [p.x, p.y, p.vx, p.hp, p.energy, p.ult, p.state, p.t])].join();
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
