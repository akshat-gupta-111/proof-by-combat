import type { Btn, ComboId } from './combos';
/** The whole roster, in unlock order. */
export const ROSTER = ['gupta', 'newton', 'einstein', 'galileo', 'raman', 'archimedes', 'curie', 'tesla', 'noether', 'aryabhata', 'bhaskara', 'sushruta', 'patanjali', 'hawking', 'ramanujan', 'ravan'] as const;
export type FighterId = (typeof ROSTER)[number];
export type Law = 'force' | 'field' | 'frame';
export type Side = 0 | 1;

/** The whole counter system: each law answers exactly one other. */
export const BEATS: Record<Law, Law> = { force: 'field', field: 'frame', frame: 'force' };
export const answerTo = (l: Law): Law => (l === 'field' ? 'force' : l === 'frame' ? 'field' : 'frame');

export interface Input {
  /** -1 left, 0, 1 right */
  move: number;
  guard: boolean;
  /** edge-triggered actions, consumed by the sim's input buffer */
  jump?: boolean;
  strike?: boolean;
  law?: Law;
  ult?: boolean;
  special?: boolean;
  /** call the teammate */
  assist?: boolean;
  mash?: boolean;
  /** the final boss only, ignored for everybody else: reach for the rival's neck, or grow into a giant */
  grab?: boolean; giant?: boolean;
}

export type State =
  | 'idle' | 'move' | 'air' | 'strike' | 'airstrike' | 'guard' | 'cast' | 'rush' | 'recover'
  | 'hit' | 'stagger' | 'frozen' | 'down' | 'getup' | 'clash' | 'ultcast' | 'spcast' | 'spdash' | 'scene' | 'caught' | 'win' | 'dead' | 'link' | 'flex' | 'call'
  /** the final boss: reaching for a neck, holding it, and towering; and the one he holds */
  | 'reach' | 'grab' | 'giant' | 'held' | 'wake';

export type LawKey = `${FighterId}.${Law | 'ult' | 'special'}` | 'third';

export interface Fighter {
  id: FighterId;
  side: Side;
  x: number; y: number; vx: number; vy: number;
  face: 1 | -1;
  hp: number; energy: number; ult: number;
  state: State;
  /** seconds in the current state, measured on the fighter's own (dilatable) clock */
  t: number;
  dur: number;
  law: Law | null;
  power: number;
  countered: boolean;
  combo: number; struck: boolean;
  guardT: number;
  dilate: number; invuln: number;
  /** hits taken in the current string, drives damage scaling */
  juggled: number;
  castId: number;
  wins: number;
  walled: boolean;
  startX: number;
  /** seconds of lost balance left: moving while tipped topples you */
  tip: number;
  /** the floor carries the fighter at this speed for driftT seconds */
  drift: number; driftT: number;
  /** momentum soaked up while bracing, and damage taken lately (fades) */
  stored: number; recent: number;
  /** laws released this round */
  used: Law[];
  /** the special move has been spent: one per match */
  special: boolean;
  /** who waits outside the ring, and whether they have already been called in this match */
  mate: FighterId | null; called: boolean;
  /** Ramanujan: seconds during which every blow lands with only the golden ratio of its strength */
  less: number;
  /** Patanjali: seconds spent without moving */
  still: number;
  /** seconds left of: left and right swapped, arms numb, feet rooted */
  flip: number; numb: number; root: number;
  /** seconds until the fighter is carried back to loopX */
  loopT: number; loopX: number;
  /** seconds of Verbox left: nothing but an ultimate gets through, and he moves faster */
  shield: number;
  /** Ravan: seconds since his ten heads and twenty arms came out; 0 while he still looks like a man */
  form: number;
  /** which emote the final boss is showing */
  emote: number;
  /** seconds without laws, lost in Maya */
  mute: number;
  /** buttons of the combo so far, whether its last blow landed, and seconds left to press the next one */
  chain: readonly Btn[]; landed: boolean; link: number;
}

export const ENTITY_KINDS = [
  'apple', 'inertia', 'photon', 'singularity', 'bubble', 'train', 'annihilate',
  'pendulum', 'ball', 'deck', 'moons', 'ray', 'wave', 'shift', 'sea', 'lever', 'water', 'tip', 'mirrors',
  'alpha', 'glow', 'decay', 'nobel', 'arc', 'rotor', 'resonance', 'coil', 'momentum', 'burst', 'rotate', 'symmetry',
  'sine', 'eclipse', 'spin', 'circle', 'wheel', 'pull', 'cycle', 'bees', 'needle', 'smoke', 'marma', 'kit', 'breath', 'om', 'nirodha', 'limbs',
  'chips', 'search', 'loop', 'verbox', 'crescent', 'peak', 'maya', 'heads', 'quake',
  'radiation', 'horizon', 'drag', 'evaporate', 'series', 'taxicab', 'fraction', 'pages',
] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];
export interface Entity {
  id: number; kind: EntityKind; owner: Side;
  x: number; y: number; vx: number; vy: number;
  t: number; life: number; power: number; law: Law | null;
  spent: boolean; delay: number;
  /** origin, size or amplitude, and how many times it has struck: meaning depends on the kind */
  ox: number; amp: number; hits: number;
}

import type { HomeEvent } from './home';
import type { SpiritEvent } from './spirit';
/** how a seal on the final boss's nectar can break */
export type SealWhy = 'pride' | 'counter' | 'parry' | 'grip';
export type Phase = 'intro' | 'fight' | 'ko' | 'over';

export type GameEvent =
  | HomeEvent
  | { type: 'round'; n: number }
  | { type: 'fight' }
  | { type: 'cast'; side: Side; law: Law; countering: boolean }
  | { type: 'release'; side: Side; law: Law }
  | { type: 'ultcast'; side: Side }
  | { type: 'ultfire'; side: Side }
  | { type: 'specialcast'; side: Side }
  /** the special connected: both computers play the cutscene for SCENE_TIME while the fight stands still */
  | { type: 'scene'; side: Side; /** the teammate, when it is their film */ who?: FighterId }
  | { type: 'assist'; side: Side; who: FighterId }
  | { type: 'sceneGo'; side: Side; /** the prelude is over */ who: FighterId }
  | { type: 'sceneEnd'; side: Side }
  | { type: 'heal'; side: Side; amount: number }
  | { type: 'hit'; side: Side; by: Side; dmg: number; x: number; y: number; heavy: boolean; key: LawKey | 'strike'; dir: number; ko: boolean }
  | { type: 'block'; side: Side; x: number; y: number; dmg: number }
  | { type: 'parry'; side: Side; x: number; y: number }
  | { type: 'counter'; side: Side; law: Law; beaten: Law }
  | { type: 'clash'; law: Law | 'ult' }
  | { type: 'clashEnd'; winner: Side | -1 }
  | SpiritEvent
  /** the last button of a combo landed */
  | { type: 'combo'; side: Side; id: ComboId; x: number }
  | { type: 'link'; side: Side; law: Law }
  | { type: 'whoosh'; side: Side }
  | { type: 'jump'; side: Side }
  | { type: 'land'; side: Side; v: number }
  | { type: 'freeze'; side: Side; moving: boolean }
  | { type: 'wall'; side: Side; x: number }
  | { type: 'impact'; kind: EntityKind; x: number; owner: Side }
  | { type: 'pulse'; side: Side; n: number; ok: boolean }
  | { type: 'topple'; side: Side }
  | { type: 'swap'; side: Side; from: number; to: number }
  | { type: 'absorb'; side: Side; x: number; y: number }
  | { type: 'nope'; side: Side; why: 'energy' | 'ult' | 'special' | 'spent' | 'numb' | 'mute' | 'mate' | 'called' }
  /** the final boss had no health left, and a new head took over */
  | { type: 'reborn'; side: Side }
  /** the final boss shows off, and is open while he does; `n` counts his emotes */
  | { type: 'flex'; side: Side; n: number }
  /** one of the three seals on his nectar broke */
  | { type: 'seal'; side: Side; left: number; why: SealWhy }
  /** Ravan shows his true body. `wake`: the final boss does it as a scene, and the world waits; `again` is the short one */
  | { type: 'form'; side: Side }
  | { type: 'wake'; side: Side; again: boolean }
  | { type: 'wakeEnd'; side: Side }
  /** the final boss reaches for the player's neck, holds it, feels each button, and lets go or throws */
  | { type: 'reach'; side: Side }
  | { type: 'grab'; side: Side }
  | { type: 'gripkey'; side: Side; ok: boolean }
  | { type: 'gripend'; side: Side; free: boolean }
  | { type: 'giant'; side: Side }
  | { type: 'ko'; loser: Side; time: boolean; perfect: boolean }
  | { type: 'over'; winner: Side };

/** `edge` multiplies what side 0 deals: the player's experience, solo only */
export interface Mods { gravity: number; energy: number; damage: number; clocks: number; edge: number; /** the final boss on side 1: rises once a round, thinks faster */ boss: boolean; /** whose home ground this is, and whether it helps both players alike */ home?: FighterId | null; shared?: boolean; /** the first round waits until both have had their say; a strike cuts it short */ talk?: boolean }
export const NO_MODS: Mods = { gravity: 1, energy: 1, damage: 1, clocks: 1, edge: 1, boss: false };
