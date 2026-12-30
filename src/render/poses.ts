import type { FighterId, Fighter } from '../sim/types';
import { GIANT, GRIP, SLAM, STRIKES } from '../sim/tuning';
import { SHOW } from '../boss/body';
import type { BoneName } from './model';
import { flexPose } from '../boss/emotes';

type Rot = [number, number, number];
/** Joint angles in degrees relative to the rest pose, authored facing screen-right. */
export type Pose = Partial<Record<BoneName, Rot>> & { y?: number; pitch?: number; fwd?: number; /** the whole figure, chair and all, tips back or turns, in degrees */ tilt?: number; turn?: number };
export interface Target { pose: Pose; /** approach rate per second */ rate: number }

// signs: arm/thigh forward = -x, elbow bend = -x, knee bend = +x, lean forward = +x, armL out = +z, armR out = -z
const LEGS: Pose = { thighL: [-34, 0, 6], shinL: [38, 0, 0], footL: [-6, 0, 0], thighR: [16, 0, -8], shinR: [30, 0, 0], footR: [-14, 0, 0], y: -0.075 };
const p = (o: Pose, base: Pose = LEGS): Pose => ({ ...base, ...o });

export const IDLE: Record<FighterId, Pose> = {
  // upright, chin down, weight on one leg, one hand in the pocket. Nothing here is urgent.
  gupta: { hips: [0, -16, 0], spine: [-1, -2, 1], chest: [-3, -4, 1], neck: [1, 0, 0], head: [5, -2, 0], ...POCKET(), armL: [4, 0, 7], foreL: [-12, 0, 0], thighL: [-5, 0, 6], shinL: [4, 0, 0], footL: [1, 8, 0], thighR: [2, 0, -5], shinR: [2, 0, 0], footR: [-2, -10, 0], y: -0.006 },
  newton: p({ spine: [4, 0, 0], chest: [2, -22, 0], neck: [0, 10, 0], head: [2, 12, 0], armR: [-38, 0, -14], foreR: [-88, 0, 0], handR: [0, 0, 0], armL: [-22, 0, 16], foreL: [-104, 0, 0] }),
  einstein: p({ spine: [9, 0, 0], chest: [6, -14, 0], neck: [-6, 8, 0], head: [-4, 8, 0], armR: [-24, 0, -26], foreR: [-62, 0, 0], handR: [-24, 0, 0], armL: [-52, 0, 20], foreL: [-58, 0, 0], handL: [-26, 0, 0] }),
  // upright scholar, one hand measuring the air
  galileo: p({ spine: [2, 0, 0], chest: [0, -18, 0], neck: [0, 8, 0], head: [0, 10, 0], armR: [-26, 0, -14], foreR: [-64, 0, 0], handR: [-6, 0, 0], armL: [12, 0, 16], foreL: [-96, 30, 0] }),
  raman: p({ spine: [6, 0, 0], chest: [4, -30, 0], neck: [0, 14, 0], head: [0, 14, 0], armR: [-30, 0, -12], foreR: [-84, 0, 0], armL: [-66, 0, 8], foreL: [-62, 0, 0], handL: [-20, 0, 0], thighL: [-40, 0, 8], shinL: [46, 0, 0], y: -0.1 }),
  // low and wide, like a wrestler
  archimedes: p({ spine: [14, 0, 0], chest: [6, -12, 0], neck: [-8, 6, 0], head: [-6, 6, 0], armR: [-40, 0, -34], foreR: [-58, 0, 0], armL: [-46, 0, 34], foreL: [-58, 0, 0], thighL: [-44, 0, 14], shinL: [54, 0, 0], thighR: [14, 0, -18], shinR: [46, 0, 0], y: -0.13 }),
  curie: p({ spine: [2, 0, 0], chest: [0, -16, 0], neck: [0, 8, 0], head: [2, 8, 0], armR: [-18, 0, -12], foreR: [-66, 0, 0], handR: [0, 0, 0], armL: [-16, 0, 12], foreL: [-88, 0, 0] }),
  tesla: p({ spine: [-2, 0, 0], chest: [-2, -20, 0], neck: [0, 12, 0], head: [4, 10, 0], armR: [-20, 0, -14], foreR: [-88, 0, 0], handR: [0, 0, 0], armL: [14, 0, 14], foreL: [-60, 20, 0], thighL: [-22, 0, 5], shinL: [24, 0, 0], y: -0.035 }),
  noether: p({ spine: [4, 0, 0], chest: [2, 0, 0], neck: [0, 0, 0], head: [2, 0, 0], armR: [-44, 0, -30], foreR: [-84, 40, 0], handR: [-10, 0, 0], armL: [-44, 0, 30], foreL: [-84, -40, 0], handL: [-10, 0, 0] }),
  // one arm sights along the sky, the other holds the gnomon
  aryabhata: p({ hips: [0, -10, 0], spine: [2, -6, 0], chest: [-2, -26, 0], neck: [0, 18, 0], head: [-4, 18, 0], armL: [-84, 0, 6], foreL: [-12, 0, 0], handL: [-20, 0, 0], armR: [-22, 0, -34], foreR: [-72, 0, 0], y: -0.09 }),
  // teacher: one finger raised, the other hand holding the palm leaf
  bhaskara: p({ spine: [2, 0, 0], chest: [0, -16, 0], neck: [0, 8, 0], head: [2, 8, 0], armR: [-26, 0, -16], foreR: [-82, 0, 0], handR: [6, 0, 0], armL: [-34, 0, 12], foreL: [-84, 0, 0], handL: [50, 0, 0] }),
  // steady hands, the needle held between them
  sushruta: p({ spine: [9, 0, 0], chest: [5, -10, 0], neck: [4, 4, 0], head: [8, 6, 0], armR: [-34, 0, -2], foreR: [-76, 0, 0], handR: [0, 0, 0], armL: [-56, 0, -4], foreL: [-60, 0, 0], handL: [10, 0, 0], thighL: [-38, 0, 8], shinL: [44, 0, 0], y: -0.095 }),
  // tree pose, vrikshasana: one foot against the other knee, palms together
  patanjali: { spine: [-2, 0, 0], chest: [-2, -8, 0], neck: [0, 4, 0], head: [0, 6, 0], ...NAMASTE(), thighL: [-54, 0, 46], shinL: [116, 0, 0], footL: [20, 0, 0], thighR: [0, 0, 2], shinR: [2, 0, 0], footR: [0, 0, 0], y: -0.005 },
  // at rest in his chair, his head a little to one side
  hawking: { ...SEATED(), spine: [-3, 0, 0], chest: [2, -3, 3], neck: [4, 0, 6], head: [5, 4, 9] },
  // slate against his chest, looking past everybody at something only he can see
  ramanujan: p({ spine: [2, 0, 0], chest: [0, -14, 0], neck: [0, 6, 0], head: [-3, 8, 4], armR: [-30, 0, -10], foreR: [-82, 0, 0], armL: [-38, 0, 6], foreL: [-86, -26, 0], handL: [10, 0, 0], thighL: [-26, 0, 6], shinL: [28, 0, 0], y: -0.045 }),
  // a king receiving a visitor: chest out, one palm open, the other hand on his hip
  ravan: { hips: [0, -12, 0], spine: [-3, 0, 0], chest: [-5, -10, 0], neck: [0, 8, 0], head: [3, 8, 0], armR: [-34, 0, -26], foreR: [-70, 0, 0], handR: [-38, 0, 0], armL: [14, 0, 36], foreL: [-58, 0, -30], thighL: [-14, 0, 12], shinL: [14, 0, 0], thighR: [9, 0, -12], shinR: [12, 0, 0], y: -0.03 },
};
/** in the wheelchair, hands on the arm rests: his own body hardly moves, everything else does */
export function SEATED(): Pose { return { thighL: [-86, 0, 5], shinL: [66, 0, 0], footL: [16, 0, 0], thighR: [-86, 0, -5], shinR: [66, 0, 0], footR: [16, 0, 0], armR: [-20, 0, -7], foreR: [-62, 6, 0], handR: [0, 0, 0], armL: [-20, 0, 7], foreL: [-62, -6, 0], handL: [0, 0, 0], y: -0.4 }; }
/** the hand that stays in the pocket unless something special is going on */
export function POCKET(): Pose { return { armR: [22, 0, -17], foreR: [-46, 0, 42], handR: [6, 0, 8] }; }
const OUT = new Set<Fighter['state']>(['ultcast', 'spcast', 'spdash', 'scene', 'down', 'dead', 'getup']);
/** palms together at the heart */
export function NAMASTE(): Pose { return { armR: [-46, 0, -6], foreR: [-104, 44, 0], handR: [-30, 0, 0], armL: [-46, 0, 6], foreL: [-104, -44, 0], handL: [-30, 0, 0] }; }
/** legs folded in padmasana; the hips decide how high he floats */
export const LOTUS: Pose = { thighL: [-74, 0, 52], shinL: [128, 0, -58], footL: [30, 0, 0], thighR: [-78, 0, -52], shinR: [128, 0, 58], footR: [30, 0, 0] };

const PUNCH_L: Pose = p({ hips: [0, -14, 0], spine: [10, -14, 0], chest: [6, -34, 0], neck: [0, 24, 0], head: [0, 20, 0], armL: [-92, 0, 4], foreL: [-4, 0, 0], armR: [-18, 0, -22], foreR: [-118, 0, 0], thighL: [-48, 0, 4], shinL: [40, 0, 0], thighR: [32, 0, -6], shinR: [14, 0, 0], y: -0.12, fwd: 0.12 });
const PUNCH_R: Pose = p({ hips: [0, 22, 0], spine: [12, 20, 0], chest: [8, 38, 0], neck: [0, -28, 0], head: [0, -26, 0], armR: [-94, 0, -4], foreR: [-4, 0, 0], armL: [-24, 0, 20], foreL: [-116, 0, 0], thighL: [-50, 0, 4], shinL: [44, 0, 0], thighR: [36, 0, -6], shinR: [12, 0, 0], y: -0.13, fwd: 0.16 });
const KICK: Pose = p({ hips: [-14, 24, 0], spine: [-16, 10, 0], chest: [-8, 10, 0], neck: [14, -16, 0], head: [8, -14, 0], armR: [18, 0, -46], foreR: [-50, 0, 0], armL: [-44, 0, 40], foreL: [-80, 0, 0], thighR: [-104, 0, -6], shinR: [6, 0, 0], footR: [-18, 0, 0], thighL: [6, 0, 6], shinL: [16, 0, 0], y: -0.03, fwd: 0.1 });
const COIL: Pose = p({ hips: [0, -24, 0], spine: [16, -20, 0], chest: [8, -34, 0], neck: [-6, 30, 0], head: [-6, 26, 0], armR: [46, 0, -22], foreR: [-108, 0, 0], armL: [-74, 0, 10], foreL: [-34, 0, 0], thighL: [-66, 0, 8], shinL: [74, 0, 0], thighR: [30, 0, -14], shinR: [46, 0, 0], y: -0.23 });

/* Their own way of fighting: planets and arrows, a swinging club, the surgeon's precise touch, open palms from a hovering seat. */
const OPEN: Pose = { handR: [-72, 0, 0], handL: [-72, 0, 0] };
const JABS: Partial<Record<FighterId, [Pose, Pose, Pose]>> = {
  // a bored backhand, a push with the sole of the shoe, and a roundhouse: the pocket hand never helps
  gupta: [p({ hips: [0, -10, 0], spine: [0, -4, 0], chest: [0, -10, 0], neck: [0, 4, 0], head: [4, 2, 0], armL: [-88, 0, 10], foreL: [-6, 0, 0], handL: [0, 0, 14], thighL: [-26, 0, 6], shinL: [20, 0, 0], thighR: [14, 0, -8], shinR: [10, 0, 0], y: -0.04, fwd: 0.12 }), { hips: [-10, 0, 0], spine: [-14, 0, 0], chest: [-6, 0, 0], neck: [12, 0, 0], head: [12, 0, 0], armL: [14, 0, 26], foreL: [-30, 0, 0], thighL: [-92, 0, 4], shinL: [6, 0, 0], footL: [-30, 0, 0], thighR: [8, 0, -5], shinR: [12, 0, 0], y: -0.03, fwd: 0.1 }, { hips: [-8, 62, 0], spine: [-14, 10, 14], chest: [-6, 0, 10], neck: [8, -30, 0], head: [6, -34, 0], armL: [-30, 0, 46], foreL: [-50, 0, 0], thighR: [-86, 0, -52], shinR: [8, 0, 0], footR: [10, 0, 0], thighL: [4, 0, 5], shinL: [12, 0, 0], y: -0.02, fwd: 0.14 }],
  patanjali: [{ ...PUNCH_L, ...LOTUS, ...OPEN, armR: [-46, 0, -6], foreR: [-104, 44, 0], y: -0.42, fwd: 0.2 }, { ...PUNCH_R, ...LOTUS, ...OPEN, armL: [-46, 0, 6], foreL: [-104, -44, 0], y: -0.4, fwd: 0.24 }, { ...LOTUS, spine: [10, 0, 0], chest: [6, 0, 0], head: [-10, 0, 0], armR: [-92, 0, 8], foreR: [-2, 0, 0], armL: [-92, 0, -8], foreL: [-2, 0, 0], ...OPEN, y: -0.3, fwd: 0.34 }],
};

/*
 * Blows with a tool in the right hand: wind up, arrive, follow through. Everybody mixes these in their own order and posture.
 */
interface Blow { w: Pose; p: Pose; f: Pose }
const DEEP: Pose = { thighL: [-66, 0, 6], shinL: [58, 0, 0], thighR: [44, 0, -8], shinR: [8, 0, 0], y: -0.2 };
const blow = (w: Pose, q: Pose, f: Pose): Blow => ({ w: p(w), p: p(q), f: p(f) });
const THRUST = blow(
  { hips: [0, -20, 0], spine: [4, -18, 0], chest: [0, -28, 0], neck: [0, 28, 0], head: [0, 28, 0], armR: [44, 0, -20], foreR: [-122, 0, 0], handR: [20, 0, 0], armL: [-70, 0, 8], foreL: [-40, 0, 0], y: -0.12 },
  { hips: [0, 24, 0], spine: [12, 22, 0], chest: [8, 38, 0], neck: [0, -30, 0], head: [0, -28, 0], armR: [-92, 0, -4], foreR: [-3, 0, 0], handR: [28, 0, 0], armL: [26, 0, 34], foreL: [-60, 0, 0], thighL: [-52, 0, 4], shinL: [46, 0, 0], thighR: [36, 0, -6], shinR: [12, 0, 0], y: -0.14, fwd: 0.18 },
  { hips: [0, 28, 0], spine: [16, 24, 0], chest: [8, 40, 0], neck: [0, -32, 0], head: [-2, -30, 0], armR: [-84, 0, 2], foreR: [-12, 0, 0], handR: [30, 0, 0], armL: [34, 0, 38], foreL: [-46, 0, 0], thighL: [-56, 0, 4], shinL: [52, 0, 0], thighR: [38, 0, -6], shinR: [14, 0, 0], y: -0.15, fwd: 0.16 });
const SWEEP = blow(
  { hips: [0, -30, 0], spine: [2, -20, 0], chest: [0, -36, 0], neck: [0, 36, 0], head: [0, 34, 0], armR: [-62, 0, -92], foreR: [-46, 0, 0], armL: [-58, 0, 0], foreL: [-60, 0, 0], y: -0.1 },
  { hips: [0, 18, 0], spine: [8, 18, 0], chest: [4, 26, 0], neck: [0, -20, 0], head: [0, -20, 0], armR: [-90, 0, -20], foreR: [-4, 0, 0], handR: [24, 0, 0], armL: [20, 0, 40], foreL: [-50, 0, 0], thighL: [-46, 0, 4], shinL: [42, 0, 0], y: -0.12, fwd: 0.14 },
  { hips: [0, 34, 0], spine: [10, 28, 0], chest: [4, 44, 0], neck: [0, -44, 0], head: [0, -40, 0], armR: [-78, 0, 44], foreR: [-34, 0, 0], handR: [16, 0, 0], armL: [30, 0, 44], foreL: [-40, 0, 0], thighL: [-48, 0, 4], shinL: [44, 0, 0], y: -0.12, fwd: 0.14 });
const RETURN = blow(
  { hips: [0, 28, 0], spine: [8, 24, 0], chest: [2, 40, 0], neck: [0, -40, 0], head: [0, -36, 0], armR: [-74, 0, 52], foreR: [-70, 0, 0], armL: [10, 0, 30], foreL: [-60, 0, 0], y: -0.12, fwd: 0.06 },
  { hips: [0, 6, 0], spine: [6, 4, 0], chest: [2, 10, 0], neck: [0, -8, 0], head: [0, -8, 0], armR: [-90, 0, -12], foreR: [-4, 0, 0], handR: [26, 0, 0], armL: [-20, 0, 30], foreL: [-90, 0, 0], thighL: [-48, 0, 4], shinL: [44, 0, 0], y: -0.12, fwd: 0.16 },
  { hips: [0, -20, 0], spine: [2, -14, 0], chest: [-2, -26, 0], neck: [0, 26, 0], head: [0, 26, 0], armR: [-72, 0, -78], foreR: [-14, 0, 0], handR: [10, 0, 0], armL: [-40, 0, 14], foreL: [-90, 0, 0], y: -0.1, fwd: 0.14 });
const OVER = blow(
  { hips: [0, -14, 0], spine: [-12, -10, 0], chest: [-12, -18, 0], neck: [-2, 16, 0], head: [4, 16, 0], armR: [-176, 0, -10], foreR: [-58, 0, 0], armL: [-84, 0, 6], foreL: [-24, 0, 0], thighL: [-26, 0, 6], shinL: [26, 0, 0], y: -0.03 },
  { hips: [0, 18, 0], spine: [24, 14, 0], chest: [14, 24, 0], neck: [-12, -20, 0], head: [-14, -18, 0], armR: [-104, 0, -4], foreR: [-4, 0, 0], handR: [24, 0, 0], armL: [28, 0, 34], foreL: [-60, 0, 0], ...DEEP, fwd: 0.22 },
  { hips: [0, 20, 0], spine: [38, 14, 0], chest: [18, 24, 0], neck: [-18, -20, 0], head: [-24, -18, 0], armR: [-52, 0, 4], foreR: [-8, 0, 0], handR: [16, 0, 0], armL: [36, 0, 38], foreL: [-40, 0, 0], ...DEEP, y: -0.25, fwd: 0.22 });
const RISE = blow(
  { hips: [0, -22, 0], spine: [26, -16, 0], chest: [10, -28, 0], neck: [-10, 28, 0], head: [-14, 28, 0], armR: [34, 0, -22], foreR: [-20, 0, 0], armL: [-66, 0, 10], foreL: [-50, 0, 0], thighL: [-70, 0, 8], shinL: [82, 0, 0], thighR: [26, 0, -14], shinR: [54, 0, 0], y: -0.26 },
  { hips: [0, 20, 0], spine: [2, 18, 0], chest: [-4, 32, 0], neck: [0, -28, 0], head: [-6, -26, 0], armR: [-96, 0, -4], foreR: [-4, 0, 0], handR: [10, 0, 0], armL: [30, 0, 36], foreL: [-50, 0, 0], thighL: [-40, 0, 6], shinL: [32, 0, 0], thighR: [34, 0, -8], shinR: [8, 0, 0], y: -0.06, fwd: 0.18 },
  { hips: [0, 26, 0], spine: [-12, 18, 0], chest: [-12, 32, 0], neck: [-2, -28, 0], head: [-10, -26, 0], armR: [-158, 0, -10], foreR: [-8, 0, 0], armL: [30, 0, 40], foreL: [-40, 0, 0], thighL: [-30, 0, 6], shinL: [18, 0, 0], thighR: [30, 0, -8], shinR: [6, 0, 0], y: -0.01, fwd: 0.2 });
/** the same blow in somebody's own posture */
const as = (b: Blow, o: Pose, w: Pose = {}): Blow => ({ w: { ...b.w, ...w }, p: { ...b.p, ...o }, f: { ...b.f, ...o, armR: b.f.armR, foreR: b.f.foreR } });
/** both hands on a long rod */
const both = (b: Blow): Blow => { const l = (q: Pose): Pose => { const [x, , z] = q.armR!, [e] = q.foreR!; return { ...q, armL: [x + 6, 0, -z * 0.3 - 26], foreL: [e - 26, -24, 0] }; }; return { w: l(b.w), p: l(b.p), f: l(b.f) }; };
// a fencer keeps the body narrow and the free hand high behind
const FENCE: Pose = { armL: [38, 0, 62], foreL: [-84, 0, 0], handL: [-20, 0, 0] };
export const BLOWS: Partial<Record<FighterId, [Blow, Blow, Blow]>> = {
  newton: [as(THRUST, { armL: [-16, 0, 18], foreL: [-108, 0, 0] }), SWEEP, OVER],
  einstein: [as(THRUST, { ...FENCE, spine: [4, 22, 0] }, FENCE), as(RISE, FENCE, FENCE), as(RETURN, { ...FENCE, ...DEEP, fwd: 0.24 }, FENCE)],
  galileo: [THRUST, SWEEP, OVER],
  raman: [as(THRUST, { spine: [6, 24, 0], armL: [-60, 0, 14], foreL: [-110, 0, 0] }), as(RISE, { armL: [-60, 0, 14], foreL: [-110, 0, 0], y: -0.12 }), as(THRUST, { ...DEEP, spine: [18, 26, 0], fwd: 0.28 })],
  archimedes: [both(THRUST), both(SWEEP), both(as(RETURN, { ...DEEP, fwd: 0.2 }))],
  curie: [both(SWEEP), both(RETURN), both(OVER)],
  tesla: [as(THRUST, { spine: [0, 22, 0], chest: [-2, 38, 0], armL: [16, 0, 14], foreL: [-96, 30, 0] }), as(RETURN, { spine: [-2, 2, 0], armL: [16, 0, 14], foreL: [-96, 30, 0] }), as(THRUST, { ...DEEP, armR: [-100, 0, -4], armL: [-40, 0, 88], foreL: [-10, 0, 0], fwd: 0.26 })],
  // the chair does it: it drives into them, swings its whole weight round, and rises on its back wheels to come down again
  hawking: [
    { w: { ...SEATED(), fwd: -0.16, tilt: 4 }, p: { ...SEATED(), fwd: 0.42, tilt: -4, spine: [-6, 0, 0] }, f: { ...SEATED(), fwd: 0.3, tilt: 0 } },
    { w: { ...SEATED(), fwd: 0.1, turn: -60 }, p: { ...SEATED(), fwd: 0.4, turn: 50 }, f: { ...SEATED(), fwd: 0.3, turn: 110 } },
    { w: { ...SEATED(), fwd: 0.05, tilt: 34, head: [14, 4, 6] }, p: { ...SEATED(), fwd: 0.5, tilt: -9, spine: [-4, 0, 0] }, f: { ...SEATED(), fwd: 0.4, tilt: 0 } },
  ],
  ramanujan: [as(THRUST, { armL: [-30, 0, 10], foreL: [-100, -20, 0] }), as(RETURN, { armL: [-30, 0, 10], foreL: [-100, -20, 0] }), as(OVER, { spine: [18, 14, 0] })],
  noether: [as(SWEEP, { armL: [-30, 0, 16], foreL: [-96, -20, 0] }), as(RETURN, { armL: [-30, 0, 16], foreL: [-96, -20, 0] }), OVER],
  aryabhata: [as(THRUST, { armL: [-80, 0, 70], foreL: [-6, 0, 0] }), as(RISE, { armL: [-70, 0, 80], foreL: [-6, 0, 0] }), as(SWEEP, { ...DEEP, armL: [-60, 0, 88], foreL: [-6, 0, 0], fwd: 0.22 })],
  bhaskara: [as(THRUST, { spine: [18, 20, 0] }), as(RETURN, { spine: [12, 4, 0] }), as(SWEEP, { ...DEEP, spine: [16, 24, 0], fwd: 0.22 })],
  sushruta: [as(THRUST, { spine: [4, 16, 0], armL: [-74, 0, 0], foreL: [-60, 0, 0], fwd: 0.12 }), as(RISE, { spine: [6, 12, 0], armL: [-74, 0, 0], foreL: [-60, 0, 0], y: -0.12 }), as(THRUST, { ...DEEP, spine: [12, 18, 0], armL: [-84, 0, -4], foreL: [-30, 0, 0], fwd: 0.2 })],
};

const A = {
  guard: p({ spine: [10, 0, 0], chest: [10, 0, 0], head: [12, 0, 0], armR: [-76, 24, 10], foreR: [-108, 0, 24], armL: [-82, -24, -10], foreL: [-104, 0, -24], y: -0.13, thighL: [-46, 0, 8], shinL: [56, 0, 0], thighR: [22, 0, -12], shinR: [42, 0, 0] }),
  air: p({ spine: [10, 0, 0], armR: [-20, 0, -60], foreR: [-50, 0, 0], armL: [-20, 0, 60], foreL: [-50, 0, 0], thighL: [-84, 0, 6], shinL: [92, 0, 0], thighR: [-20, 0, -6], shinR: [70, 0, 0], y: 0 }),
  airstrike: p({ spine: [22, 14, 0], chest: [14, 24, 0], head: [-20, -20, 0], armR: [-58, 0, -4], foreR: [-6, 0, 0], armL: [30, 0, 40], foreL: [-70, 0, 0], thighL: [-70, 0, 6], shinL: [96, 0, 0], thighR: [10, 0, -6], shinR: [60, 0, 0], y: 0 }),
  hit: p({ spine: [-18, 8, 6], chest: [-16, 12, 0], neck: [-14, 0, 8], head: [-22, 0, 10], armR: [14, 0, -52], foreR: [-36, 0, 0], armL: [-6, 0, 50], foreL: [-44, 0, 0], thighL: [-30, 0, 8], shinL: [30, 0, 0], thighR: [26, 0, -10], shinR: [24, 0, 0], y: -0.09, fwd: -0.12 }),
  stagger: p({ spine: [24, 14, 8], chest: [16, 10, 0], neck: [12, 0, 0], head: [20, -8, 10], armR: [-10, 0, -24], foreR: [-22, 0, 0], armL: [-16, 0, 22], foreL: [-30, 0, 0], thighL: [-36, 0, 14], shinL: [58, 0, 0], thighR: [10, 0, -16], shinR: [48, 0, 0], y: -0.17 }),
  fly: { spine: [-20, 0, 0], chest: [-14, 0, 0], head: [-24, 0, 0], armR: [-64, 0, -58], foreR: [-24, 0, 0], armL: [-74, 0, 50], foreL: [-30, 0, 0], thighL: [-58, 0, 10], shinL: [44, 0, 0], thighR: [-34, 0, -10], shinR: [30, 0, 0], pitch: -62, y: 0 } as Pose,
  floor: { spine: [-4, 0, 0], head: [-6, 24, 0], armR: [-14, 0, -74], foreR: [-20, 0, 0], armL: [-10, 0, 66], foreL: [-34, 0, 0], thighL: [-30, 0, 12], shinL: [56, 0, 0], thighR: [-6, 0, -10], shinR: [12, 0, 0], pitch: -87, y: -0.86 } as Pose,
  crouch: p({ spine: [38, 0, 0], chest: [18, 0, 0], head: [-20, 0, 0], armR: [-50, 0, -16], foreR: [-20, 0, 0], armL: [-60, 0, 14], foreL: [-40, 0, 0], thighL: [-108, 0, 10], shinL: [118, 0, 0], thighR: [-20, 0, -10], shinR: [112, 0, 0], footR: [30, 0, 0], y: -0.44 }),
  clash: p({ spine: [20, 0, 0], chest: [10, 0, 0], neck: [-10, 0, 0], head: [-14, 0, 0], armR: [-88, 0, 8], foreR: [-12, 0, 0], handR: [-60, 0, 0], armL: [-94, 0, -8], foreL: [-12, 0, 0], handL: [-60, 0, 0], thighL: [-62, 0, 8], shinL: [66, 0, 0], thighR: [42, 0, -10], shinR: [20, 0, 0], footR: [20, 0, 0], y: -0.22, fwd: 0.05 }),
};

/** a guard with something in the hand: the tool stands between them and the rival */
const PARRY: Pose = { ...A.guard, armR: [-70, 0, 14], foreR: [-78, 0, 10], handR: [-10, 0, 0], armL: [-66, -20, -6], foreL: [-108, 0, -20] };
export const GUARDED: Partial<Record<FighterId, Pose>> = {
  newton: { ...PARRY, spine: [6, 0, 0], y: -0.1 }, einstein: { ...PARRY, ...FENCE, hips: [0, 26, 0], spine: [4, 14, 0], head: [6, -36, 0] }, galileo: { ...PARRY, armL: [-84, -10, -4], foreL: [-62, 0, 0] }, raman: { ...PARRY, y: -0.17, spine: [16, 0, 0] },
  archimedes: { ...PARRY, armL: [-84, 0, -20], foreL: [-60, 0, 0], y: -0.12 }, curie: { ...PARRY, armL: [-84, 0, -20], foreL: [-60, 0, 0], spine: [6, 0, 0] }, tesla: { ...PARRY, spine: [0, 0, 0], chest: [2, 0, 0], y: -0.05, thighL: [-26, 0, 6], shinL: [24, 0, 0] }, noether: PARRY,
  aryabhata: { ...PARRY, armL: [-88, 0, 10], foreL: [-30, 0, 0] }, bhaskara: { ...PARRY, armL: [-78, 0, -10], foreL: [-70, 0, 0] }, sushruta: { ...PARRY, spine: [8, 0, 0], armL: [-80, 0, 0], foreL: [-56, 0, 0] },
  hawking: { ...SEATED(), turn: 24, tilt: 7, head: [2, -14, 6], neck: [2, -8, 3] },
  ramanujan: { ...PARRY, armL: [-72, -14, -8], foreL: [-96, -10, 0], spine: [6, 0, 0], y: -0.09 },
  // palms forward: nothing gets past, and nobody is hurt
  patanjali: { ...IDLE.patanjali, ...LOTUS, armR: [-78, 0, 6], foreR: [-46, 0, 0], armL: [-78, 0, -6], foreL: [-46, 0, 0], handR: [-60, 0, 0], handL: [-60, 0, 0], y: -0.42 },
};
/** how they walk: lean, length of the step, lift, swing of the arms, sway of the shoulders */
const GAIT: Record<FighterId, [number, number, number, number, number]> = { gupta: [0, 1, 1, 1, 0], newton: [6, 0.8, 0.7, 0.4, 2], einstein: [15, 1.05, 1.5, 1.3, 6], galileo: [9, 0.85, 0.8, 0.7, 4], raman: [18, 1.15, 1.1, 1, 3], archimedes: [13, 0.9, 1.3, 0.6, 7], curie: [8, 0.72, 0.8, 0.4, 2], tesla: [2, 1.1, 0.6, 0.6, 1], noether: [17, 1.12, 1.2, 1.2, 5], aryabhata: [6, 1, 0.8, 0.5, 2], bhaskara: [5, 0.82, 0.7, 0.5, 3], sushruta: [8, 0.9, 0.5, 0.3, 1], patanjali: [0, 1, 1, 1, 0], hawking: [0, 1, 1, 1, 0], ramanujan: [5, 0.9, 0.9, 0.6, 4], ravan: [-3, 0.85, 1.1, 0.7, 3] };

export const CAST: Record<string, [Pose, Pose]> = {
  /* ---- Hawking: he looks, and space answers. One finger is enough for the joystick */
  'hawking.force': [{ ...SEATED(), tilt: 5, fwd: -0.08, head: [10, 0, 4] }, { ...SEATED(), tilt: -3, fwd: 0.12, head: [-2, 0, 2], foreR: [-58, 0, 0], handR: [-24, 0, 0] }],
  'hawking.field': [{ ...SEATED(), tilt: 9, head: [-8, 0, 4], neck: [-4, 0, 2] }, { ...SEATED(), tilt: 0, head: [8, 0, 2], handR: [-20, 0, 0], handL: [-20, 0, 0] }],
  'hawking.frame': [{ ...SEATED(), turn: -70, tilt: 4 }, { ...SEATED(), turn: 120, fwd: 0.2, tilt: 6 }],
  'hawking.ult': [{ ...SEATED(), tilt: 14, y: -0.4, head: [-14, 0, 3], neck: [-6, 0, 0] }, { ...SEATED(), tilt: 2, head: [-4, 0, 3], handR: [-26, 0, 0], handL: [-26, 0, 0] }],
  /* ---- Ramanujan: writes the answer first, and lets it go */
  'ramanujan.force': [p({ hips: [0, -8, 0], spine: [6, -8, 0], chest: [4, -20, 0], neck: [4, 14, 0], head: [10, 14, 0], armR: [-58, 0, 6], foreR: [-86, 14, 0], handR: [14, 0, 0], armL: [-44, 0, -2], foreL: [-84, -20, 0], handL: [24, 0, 0], y: -0.07 }), p({ hips: [0, 20, 0], spine: [8, 18, 0], chest: [4, 30, 0], neck: [0, -24, 0], head: [-2, -24, 0], armR: [-92, 0, -4], foreR: [-4, 0, 0], handR: [-10, 0, 0], armL: [-30, 0, 12], foreL: [-96, -20, 0], thighL: [-46, 0, 6], shinL: [40, 0, 0], y: -0.1, fwd: 0.12 })],
  'ramanujan.field': [p({ spine: [-6, 0, 0], chest: [-8, -8, 0], neck: [-6, 0, 0], head: [-12, 6, 0], armR: [-142, 0, -8], foreR: [-34, 0, 0], armL: [-34, 0, 8], foreL: [-90, -24, 0], y: -0.03 }), p({ spine: [22, 6, 0], chest: [12, 8, 0], head: [-14, -8, 0], armR: [-58, 0, 0], foreR: [-8, 0, 0], armL: [-58, 0, 14], foreL: [-10, 0, 0], thighL: [-58, 0, 8], shinL: [62, 0, 0], y: -0.18 })],
  'ramanujan.frame': [p({ spine: [2, 0, 0], head: [8, 0, 0], armR: [-56, 0, 4], foreR: [-112, 20, 0], armL: [-36, 0, 6], foreL: [-88, -24, 0], y: -0.05 }), p({ hips: [0, 14, 0], spine: [6, 12, 0], chest: [2, 20, 0], head: [-2, -18, 0], armR: [-88, 0, -14], foreR: [-8, 0, 0], handR: [-50, 0, 0], armL: [-30, 0, 14], foreL: [-90, -20, 0], thighL: [-36, 0, 6], shinL: [32, 0, 0], y: -0.07, fwd: 0.08 })],
  'ramanujan.ult': [p({ spine: [4, 0, 0], chest: [2, 0, 0], neck: [8, 0, 0], head: [14, 0, 0], armR: [-48, 0, 4], foreR: [-74, 14, 0], handR: [40, 0, 0], armL: [-48, 0, -4], foreL: [-74, -14, 0], handL: [40, 0, 0], y: -0.04 }), p({ spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-12, 0, 0], armR: [-128, 0, -42], foreR: [-14, 0, 0], handR: [-24, 0, 0], armL: [-128, 0, 42], foreL: [-14, 0, 0], handL: [-24, 0, 0], y: -0.03 })],
  /* ---- Ravan: large, slow, certain gestures */
  'ravan.force': [p({ hips: [0, 24, 0], spine: [-6, 24, 0], chest: [-4, 34, 0], neck: [0, -26, 0], head: [0, -26, 0], armR: [-150, 0, -34], foreR: [-58, 0, 0], armL: [-70, 0, 14], foreL: [-20, 0, 0], y: -0.08 }), p({ hips: [0, -22, 0], spine: [20, -20, 0], chest: [12, -34, 0], neck: [0, 24, 0], head: [-10, 22, 0], armR: [-62, 0, 26], foreR: [-4, 0, 0], armL: [30, 0, 40], foreL: [-40, 0, 0], thighL: [-60, 0, 8], shinL: [56, 0, 0], y: -0.15, fwd: 0.2 })],
  'ravan.field': [p({ spine: [34, 0, 0], chest: [16, 0, 0], head: [-22, 0, 0], armR: [-44, 0, -18], foreR: [-20, 0, 0], handR: [40, 0, 0], armL: [-44, 0, 18], foreL: [-20, 0, 0], handL: [40, 0, 0], thighL: [-80, 0, 14], shinL: [92, 0, 0], thighR: [-30, 0, -14], shinR: [74, 0, 0], y: -0.26 }), p({ spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-14, 0, 0], armR: [-164, 0, -22], foreR: [-16, 0, 0], handR: [-60, 0, 0], armL: [-164, 0, 22], foreL: [-16, 0, 0], handL: [-60, 0, 0], y: -0.04 })],
  'ravan.frame': [p({ spine: [2, 0, 0], head: [8, 0, 0], armR: [-58, 0, -10], foreR: [-108, 30, 0], armL: [-58, 0, 10], foreL: [-108, -30, 0], y: -0.05 }), p({ spine: [4, 0, 0], chest: [2, 10, 0], head: [-4, -8, 0], armR: [-92, 0, -22], foreR: [-6, 0, 0], handR: [-74, 0, 0], armL: [-40, 0, 40], foreL: [-60, 0, 0], y: -0.07 })],
  // held at arm's length above him, then thrown with the whole body
  'ravan.throw': [p({ hips: [0, 8, 0], spine: [-8, -8, 0], chest: [-6, -8, 0], neck: [0, 6, 0], head: [-14, 8, 0], armR: [-140, 0, -4], foreR: [-4, 0, 0], handR: [-10, 0, 0], armL: [16, 0, 42], foreL: [-62, 0, 0], thighL: [-20, 0, 12], shinL: [20, 0, 0], thighR: [14, 0, -12], shinR: [14, 0, 0], y: -0.04 }), p({ hips: [0, -18, 0], spine: [38, -26, 0], chest: [18, -24, 0], neck: [0, 18, 0], head: [-26, 20, 0], armR: [-58, 0, 14], foreR: [-6, 0, 0], armL: [46, 0, 40], foreL: [-30, 0, 0], y: -0.14 })],
  'ravan.giant': [p({}), p({ spine: [-10, 0, 0], chest: [-12, 0, 0], neck: [-4, 0, 0], head: [-12, 0, 0], armR: [-60, 0, -84], foreR: [-34, 0, 0], handR: [-40, 0, 0], armL: [-60, 0, 84], foreL: [-34, 0, 0], handL: [-40, 0, 0], thighL: [-10, 0, 16], shinL: [10, 0, 0], thighR: [8, 0, -16], shinR: [10, 0, 0], y: -0.03 })],
  'ravan.ult': [p({ spine: [-4, 0, 0], chest: [-6, 0, 0], head: [4, 0, 0], armR: [-46, 0, -6], foreR: [-104, 44, 0], handR: [-30, 0, 0], armL: [-46, 0, 6], foreL: [-104, -44, 0], handL: [-30, 0, 0], thighL: [-8, 0, 10], shinL: [10, 0, 0], thighR: [6, 0, -10], shinR: [10, 0, 0], y: -0.02 }), p({ spine: [-10, 0, 0], chest: [-12, 0, 0], head: [-14, 0, 0], armR: [-104, 0, -66], foreR: [-18, 0, 0], handR: [-40, 0, 0], armL: [-104, 0, 66], foreL: [-18, 0, 0], handL: [-40, 0, 0], y: -0.03 })],
  // typing with one hand, then a flick of the wrist
  'gupta.force': [{ ...IDLE.gupta, spine: [4, 0, 0], head: [20, 6, 0], armL: [-46, 0, -4], foreL: [-62, 0, 0], handL: [14, 0, 0] }, p({ ...IDLE.gupta, hips: [0, 20, 0], spine: [2, 14, 0], chest: [0, 20, 0], head: [6, -18, 0], armL: [-92, 0, 8], foreL: [-4, 0, 0], handL: [-58, 0, 0], thighL: [-24, 0, 6], shinL: [18, 0, 0], y: -0.03, fwd: 0.08 })],
  // looks it up, then points at the answer
  'gupta.field': [{ ...IDLE.gupta, spine: [3, 0, 0], head: [16, 4, 0], armL: [-56, 0, -6], foreL: [-54, 0, 0] }, { ...IDLE.gupta, spine: [-6, 0, 0], head: [2, 0, 0], armL: [-132, 0, 12], foreL: [-10, 0, 0], handL: [-20, 0, 0] }],
  // spins the loop on one finger and lets it go
  'gupta.frame': [{ ...IDLE.gupta, head: [4, 6, 0], armL: [-74, 0, 14], foreL: [-86, 0, 0], handL: [-20, 0, 0] }, p({ ...IDLE.gupta, hips: [0, 22, 0], spine: [8, 16, 0], chest: [4, 20, 0], head: [2, -22, 0], armL: [-66, 0, 4], foreL: [-8, 0, 0], handL: [-30, 0, 0], thighL: [-28, 0, 6], shinL: [24, 0, 0], y: -0.05, fwd: 0.06 })],
  // now the hand comes out: palm up, and something lands on it
  'gupta.ult': [{ ...IDLE.gupta, spine: [-4, 0, 0], head: [8, 0, 0], armR: [-58, 0, 4], foreR: [-62, 0, 0], handR: [40, 0, 0], armL: [4, 0, 12], foreL: [-14, 0, 0] }, { ...IDLE.gupta, spine: [-8, 0, 0], chest: [-6, 0, 0], head: [-6, 0, 0], armR: [-10, 0, -44], foreR: [-20, 0, 0], armL: [-10, 0, 44], foreL: [-20, 0, 0] }],
  // stomp and coil, then the fist arrives with the whole platform behind it
  'newton.force': [COIL, PUNCH_R],
  // reach up and call it down
  'newton.field': [
    p({ spine: [-12, 0, 0], chest: [-12, 10, 0], neck: [-12, 0, 0], head: [-18, 0, 0], armR: [-172, 0, -10], foreR: [-8, 0, 0], handR: [-30, 0, 0], armL: [16, 0, 30], foreL: [-40, 0, 0], y: -0.03 }),
    p({ spine: [30, 12, 0], chest: [16, 12, 0], head: [-20, -10, 0], armR: [-52, 0, -4], foreR: [-6, 0, 0], armL: [24, 0, 34], foreL: [-60, 0, 0], thighL: [-62, 0, 8], shinL: [70, 0, 0], thighR: [28, 0, -12], shinR: [44, 0, 0], y: -0.22 }),
  ],
  // frames the opponent between two hands
  'newton.frame': [
    p({ spine: [2, 0, 0], chest: [0, -10, 0], head: [6, 10, 0], armR: [-112, 0, 6], foreR: [-46, 0, 0], handR: [-70, 0, 0], armL: [-66, 0, -6], foreL: [-30, 0, 0], handL: [60, 0, 0] }),
    p({ spine: [12, 0, 0], chest: [8, 0, 0], head: [-4, 0, 0], armR: [-96, 0, 10], foreR: [-4, 0, 0], handR: [-84, 0, 0], armL: [-84, 0, -10], foreL: [-4, 0, 0], handL: [-84, 0, 0], thighL: [-54, 0, 6], shinL: [52, 0, 0], y: -0.13 }),
  ],
  'einstein.force': [
    p({ spine: [-4, -10, 0], chest: [-4, -26, 0], head: [4, 28, 0], armR: [-60, 0, -30], foreR: [-126, 0, 0], armL: [-90, 0, 6], foreL: [-6, 0, 0], handL: [-20, 0, 0] }),
    p({ spine: [8, 16, 0], chest: [6, 26, 0], head: [0, -24, 0], armR: [-94, 0, -2], foreR: [0, 0, 0], handR: [-10, 0, 0], armL: [30, 0, 26], foreL: [-60, 0, 0], thighL: [-46, 0, 6], shinL: [44, 0, 0], y: -0.11 }),
  ],
  // crushes a small patch of spacetime between his palms
  'einstein.field': [
    p({ spine: [14, 0, 0], chest: [12, 0, 0], neck: [4, 0, 0], head: [6, 0, 0], armR: [-66, 0, -34], foreR: [-62, 60, 0], armL: [-66, 0, 34], foreL: [-62, -60, 0], y: -0.14, thighL: [-46, 0, 14], shinL: [58, 0, 0], thighR: [8, 0, -18], shinR: [46, 0, 0] }),
    p({ spine: [18, 0, 0], chest: [10, 0, 0], head: [-10, 0, 0], armR: [-88, 0, 12], foreR: [-20, 20, 0], handR: [-70, 0, 0], armL: [-88, 0, -12], foreL: [-20, -20, 0], handL: [-70, 0, 0], y: -0.17, thighL: [-56, 0, 10], shinL: [62, 0, 0] }),
  ],
  // checks his watch, then throws the arms open
  'einstein.frame': [
    p({ spine: [4, 0, 0], chest: [4, 10, 0], neck: [10, 0, 0], head: [16, 8, 0], armL: [-58, 0, -12], foreL: [-96, -30, 0], armR: [-50, 0, 6], foreR: [-86, 30, 0], y: -0.05 }),
    p({ spine: [-12, 0, 0], chest: [-14, 0, 0], head: [-6, 0, 0], armR: [-40, 0, -88], foreR: [-14, 0, 0], handR: [-30, 0, 0], armL: [-40, 0, 88], foreL: [-14, 0, 0], handL: [-30, 0, 0], y: -0.05 }),
  ],
  // draws the bob back to his shoulder, then lets it swing
  'galileo.force': [
    p({ spine: [-6, -20, 0], chest: [-4, -34, 0], head: [0, 34, 0], armR: [50, 0, -34], foreR: [-40, 0, 0], armL: [-84, 0, 4], foreL: [-10, 0, 0], y: -0.1 }),
    p({ spine: [16, 18, 0], chest: [8, 34, 0], head: [0, -30, 0], armR: [-104, 0, -4], foreR: [-4, 0, 0], armL: [20, 0, 24], foreL: [-50, 0, 0], thighL: [-50, 0, 6], shinL: [48, 0, 0], thighR: [30, 0, -8], shinR: [16, 0, 0], y: -0.12 }),
  ],
  // both arms up, a ball in each hand, let go together
  'galileo.field': [
    p({ spine: [-8, 0, 0], chest: [-8, 0, 0], neck: [-8, 0, 0], head: [-14, 0, 0], armR: [-164, 0, -24], foreR: [-10, 0, 0], armL: [-164, 0, 24], foreL: [-10, 0, 0], y: -0.03 }),
    p({ spine: [8, 0, 0], chest: [4, 0, 0], head: [-6, 0, 0], armR: [-92, 0, -40], foreR: [-4, 0, 0], handR: [50, 0, 0], armL: [-92, 0, 40], foreL: [-4, 0, 0], handL: [50, 0, 0], y: -0.09 }),
  ],
  'galileo.frame': [
    p({ spine: [22, 0, 0], chest: [12, 0, 0], head: [-14, 0, 0], armR: [-30, 0, -20], foreR: [-20, 0, 0], armL: [-30, 0, 20], foreL: [-20, 0, 0], thighL: [-60, 0, 12], shinL: [78, 0, 0], thighR: [4, 0, -14], shinR: [70, 0, 0], y: -0.24 }),
    p({ spine: [20, 10, 0], chest: [10, 16, 0], head: [-18, -14, 0], armR: [-62, 0, -4], foreR: [-4, 0, 0], handR: [-50, 0, 0], armL: [30, 0, 30], foreL: [-40, 0, 0], thighL: [-64, 0, 6], shinL: [66, 0, 0], thighR: [36, 0, -10], shinR: [24, 0, 0], y: -0.2 }),
  ],
  'galileo.ult': [
    p({ spine: [-14, 0, 0], chest: [-14, 0, 0], neck: [-14, 0, 0], head: [-20, 0, 0], armR: [-134, 0, -8], foreR: [-62, 0, 20], armL: [-120, 0, 14], foreL: [-30, 0, 0], y: -0.05 }),
    p({ spine: [22, 10, 0], chest: [12, 14, 0], head: [-18, -10, 0], armR: [-70, 0, -4], foreR: [0, 0, 0], armL: [20, 0, 36], foreL: [-40, 0, 0], thighL: [-58, 0, 8], shinL: [60, 0, 0], y: -0.17 }),
  ],
  'raman.force': [
    p({ spine: [0, -16, 0], chest: [0, -30, 0], head: [2, 34, 0], armR: [-78, 0, -20], foreR: [-118, 0, 0], armL: [-96, 0, 6], foreL: [-6, 0, 0], handL: [-60, 0, 0] }),
    p({ spine: [10, 18, 0], chest: [6, 28, 0], head: [0, -28, 0], armR: [-96, 0, -4], foreR: [0, 0, 0], handR: [-70, 0, 0], armL: [-70, 0, 30], foreL: [-100, 0, 0], thighL: [-50, 0, 6], shinL: [48, 0, 0], y: -0.12 }),
  ],
  'raman.field': [
    p({ spine: [-4, 0, 0], chest: [-6, 0, 0], head: [2, 0, 0], armR: [-90, 0, -70], foreR: [-20, 0, 0], armL: [-90, 0, 70], foreL: [-20, 0, 0], y: -0.05 }),
    p({ spine: [12, 0, 0], chest: [10, 0, 0], head: [-8, 0, 0], armR: [-90, 0, 14], foreR: [-10, 0, 0], handR: [-60, 0, 0], armL: [-90, 0, -14], foreL: [-10, 0, 0], handL: [-60, 0, 0], y: -0.14, thighL: [-54, 0, 10], shinL: [56, 0, 0] }),
  ],
  'raman.frame': [
    p({ hips: [0, -30, 0], spine: [14, -20, 0], chest: [6, -20, 0], head: [-6, 50, 0], armR: [-50, 0, 20], foreR: [-120, 0, 20], armL: [-60, 0, -14], foreL: [-110, 0, -20], thighL: [-60, 0, 8], shinL: [74, 0, 0], y: -0.2 }),
    p({ spine: [10, 24, 0], chest: [6, 30, 0], head: [0, -30, 0], armR: [-94, 0, -10], foreR: [-4, 0, 0], armL: [40, 0, 24], foreL: [-30, 0, 0], thighL: [-60, 0, 4], shinL: [40, 0, 0], thighR: [40, 0, -6], shinR: [10, 0, 0], y: -0.14 }),
  ],
  'raman.ult': [
    p({ spine: [-10, 0, 0], chest: [-12, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 0], armR: [-60, 0, -80], foreR: [-20, 0, 0], handR: [40, 0, 0], armL: [-60, 0, 80], foreL: [-20, 0, 0], handL: [40, 0, 0], y: -0.04 }),
    p({ spine: [18, 0, 0], chest: [12, 0, 0], head: [-14, 0, 0], armR: [-100, 0, 4], foreR: [0, 0, 0], handR: [-70, 0, 0], armL: [-100, 0, -4], foreL: [0, 0, 0], handL: [-70, 0, 0], thighL: [-60, 0, 8], shinL: [60, 0, 0], thighR: [34, 0, -10], shinR: [22, 0, 0], y: -0.18 }),
  ],
  // shoulders the long beam, then hauls it over
  'archimedes.force': [
    p({ spine: [-14, 0, 0], chest: [-12, 0, 0], head: [4, 0, 0], armR: [-168, 0, 8], foreR: [-30, 0, 0], armL: [-168, 0, -8], foreL: [-30, 0, 0], thighL: [-30, 0, 10], shinL: [34, 0, 0], y: -0.07 }),
    p({ spine: [42, 0, 0], chest: [20, 0, 0], head: [-34, 0, 0], armR: [-66, 0, 8], foreR: [-6, 0, 0], armL: [-66, 0, -8], foreL: [-6, 0, 0], thighL: [-76, 0, 10], shinL: [86, 0, 0], thighR: [22, 0, -14], shinR: [54, 0, 0], y: -0.3 }),
  ],
  'archimedes.field': [
    p({ spine: [30, 0, 0], chest: [14, 0, 0], head: [-26, 0, 0], armR: [-44, 0, -12], foreR: [-14, 0, 0], handR: [40, 0, 0], armL: [-44, 0, 12], foreL: [-14, 0, 0], handL: [40, 0, 0], thighL: [-70, 0, 14], shinL: [86, 0, 0], thighR: [0, 0, -16], shinR: [80, 0, 0], y: -0.3 }),
    p({ spine: [-14, 0, 0], chest: [-14, 0, 0], head: [-10, 0, 0], armR: [-150, 0, -26], foreR: [-12, 0, 0], armL: [-150, 0, 26], foreL: [-12, 0, 0], y: -0.02 }),
  ],
  'archimedes.frame': [
    p({ spine: [6, 0, 16], chest: [2, 0, 12], head: [0, 0, -16], armR: [-80, 0, -60], foreR: [-10, 0, 0], armL: [-80, 0, 30], foreL: [-30, 0, 0], y: -0.08 }),
    p({ spine: [10, 14, -14], chest: [6, 20, -8], head: [0, -20, 10], armR: [-96, 0, -8], foreR: [-6, 0, 0], handR: [-60, 0, 0], armL: [-30, 0, 70], foreL: [-10, 0, 0], thighL: [-50, 0, 8], shinL: [48, 0, 0], y: -0.13 }),
  ],
  'archimedes.ult': [
    p({ spine: [-10, 0, 0], chest: [-14, 0, 0], neck: [-8, 0, 0], head: [-8, 0, 0], armR: [-150, 0, -36], foreR: [-20, 0, 0], armL: [-150, 0, 36], foreL: [-20, 0, 0], thighL: [-30, 0, 16], thighR: [6, 0, -18], y: -0.06 }),
    p({ spine: [12, 16, 0], chest: [8, 24, 0], head: [0, -26, 0], armR: [-98, 0, -2], foreR: [0, 0, 0], armL: [-20, 0, 46], foreL: [-60, 0, 0], thighL: [-56, 0, 10], shinL: [56, 0, 0], y: -0.15 }),
  ],
  // holds the source close, then opens the hand
  'curie.force': [
    p({ spine: [0, -14, 0], chest: [0, -26, 0], head: [4, 28, 0], armR: [-54, 0, 4], foreR: [-124, 0, 0], armL: [-60, 0, -10], foreL: [-90, 0, -10] }),
    p({ spine: [4, 18, 0], chest: [2, 26, 0], head: [0, -26, 0], armR: [-92, 0, -2], foreR: [0, 0, 0], handR: [-80, 0, 0], armL: [10, 0, 16], foreL: [-70, 0, 0], thighL: [-40, 0, 6], shinL: [38, 0, 0], y: -0.09 }),
  ],
  'curie.field': [
    p({ spine: [4, 0, 0], chest: [2, 0, 0], head: [12, 0, 0], armR: [-60, 0, 10], foreR: [-86, 0, 20], armL: [-60, 0, -10], foreL: [-86, 0, -20] }),
    p({ spine: [-6, 0, 0], chest: [-8, 0, 0], head: [-6, 0, 0], armR: [-118, 0, -14], foreR: [-14, 0, 0], handR: [-60, 0, 0], armL: [-118, 0, 14], foreL: [-14, 0, 0], handL: [-60, 0, 0], y: -0.05 }),
  ],
  'curie.frame': [
    p({ spine: [2, 0, 0], chest: [0, -12, 0], head: [10, 14, 0], armR: [-70, 0, 14], foreR: [-100, 0, 0], armL: [-30, 0, 14], foreL: [-60, 0, 0] }),
    p({ spine: [6, 14, 0], chest: [4, 24, 0], head: [0, -24, 0], armR: [-90, 0, -30], foreR: [-4, 0, 0], handR: [20, 0, 0], armL: [16, 0, 18], foreL: [-60, 0, 0], y: -0.08 }),
  ],
  'curie.ult': [
    p({ spine: [-4, 0, 0], chest: [-6, 0, 0], neck: [-4, 0, 0], head: [-6, 0, 0], armR: [-166, 0, -10], foreR: [-8, 0, 0], armL: [-24, 0, 14], foreL: [-80, 0, 0], y: -0.03 }),
    p({ spine: [-6, 0, 0], chest: [-8, 0, 0], head: [-6, 0, 0], armR: [-158, 0, -30], foreR: [-8, 0, 0], armL: [-158, 0, 30], foreL: [-8, 0, 0], y: -0.03 }),
  ],
  // conducts the current like an orchestra
  'tesla.force': [
    p({ spine: [-6, -12, 0], chest: [-6, -22, 0], head: [4, 26, 0], armR: [-140, 0, -30], foreR: [-50, 0, 0], armL: [-20, 0, 30], foreL: [-40, 0, 0], y: -0.04 }),
    p({ spine: [8, 18, 0], chest: [4, 26, 0], head: [0, -26, 0], armR: [-90, 0, -4], foreR: [0, 0, 0], handR: [-10, 0, 0], armL: [30, 0, 30], foreL: [-40, 0, 0], thighL: [-46, 0, 6], shinL: [42, 0, 0], y: -0.1 }),
  ],
  'tesla.field': [
    p({ spine: [0, 0, 0], chest: [-4, 0, 0], head: [4, 0, 0], armR: [-70, 0, -60], foreR: [-60, 0, 0], armL: [-70, 0, 60], foreL: [-60, 0, 0], y: -0.05 }),
    p({ spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-8, 0, 0], armR: [-20, 0, -96], foreR: [-10, 0, 0], armL: [-20, 0, 96], foreL: [-10, 0, 0], y: -0.04 }),
  ],
  'tesla.frame': [
    p({ spine: [4, 0, 0], chest: [4, 0, 0], head: [10, 0, 0], armR: [-80, 0, 18], foreR: [-80, 0, 0], armL: [-80, 0, -18], foreL: [-80, 0, 0], y: -0.06 }),
    p({ spine: [-4, 0, 0], chest: [-4, 0, 0], head: [-4, 0, 0], armR: [-96, 0, -30], foreR: [-30, 0, 0], handR: [-60, 0, 0], armL: [-96, 0, 30], foreL: [-30, 0, 0], handL: [-60, 0, 0], y: -0.07 }),
  ],
  'tesla.ult': [
    p({ spine: [-12, 0, 0], chest: [-14, 0, 0], neck: [-8, 0, 0], head: [-14, 0, 0], armR: [-172, 0, -14], foreR: [-4, 0, 0], armL: [-60, 0, 60], foreL: [-30, 0, 0], y: -0.02 }),
    p({ spine: [20, 14, 0], chest: [12, 20, 0], head: [-14, -18, 0], armR: [-80, 0, -4], foreR: [0, 0, 0], armL: [30, 0, 50], foreL: [-20, 0, 0], thighL: [-54, 0, 8], shinL: [52, 0, 0], y: -0.14 }),
  ],
  // braces with crossed forearms, takes it, gives it back
  'noether.force': [
    p({ spine: [14, 0, 0], chest: [10, 0, 0], head: [6, 0, 0], armR: [-78, 0, 24], foreR: [-96, 0, 34], armL: [-78, 0, -24], foreL: [-96, 0, -34], thighL: [-50, 0, 12], shinL: [60, 0, 0], thighR: [14, 0, -16], shinR: [52, 0, 0], y: -0.17 }),
    p({ spine: [14, 0, 0], chest: [8, 0, 0], head: [-8, 0, 0], armR: [-92, 0, 8], foreR: [0, 0, 0], handR: [-80, 0, 0], armL: [-92, 0, -8], foreL: [0, 0, 0], handL: [-80, 0, 0], thighL: [-58, 0, 8], shinL: [58, 0, 0], thighR: [34, 0, -10], shinR: [22, 0, 0], y: -0.15 }),
  ],
  'noether.field': [
    p({ spine: [8, 0, 0], chest: [6, 0, 0], head: [8, 0, 0], armR: [-50, 0, -10], foreR: [-100, 40, 0], armL: [-50, 0, 10], foreL: [-100, -40, 0], y: -0.1 }),
    p({ spine: [-10, 0, 0], chest: [-12, 0, 0], head: [-8, 0, 0], armR: [-100, 0, -60], foreR: [-8, 0, 0], armL: [-100, 0, 60], foreL: [-8, 0, 0], y: -0.04 }),
  ],
  'noether.frame': [
    p({ hips: [0, -40, 0], spine: [4, -20, 0], chest: [2, -20, 0], head: [0, 60, 0], armR: [-90, 0, -40], foreR: [-20, 0, 0], armL: [-90, 0, 40], foreL: [-20, 0, 0], y: -0.07 }),
    p({ hips: [0, 40, 0], spine: [4, 20, 0], chest: [2, 20, 0], head: [0, -50, 0], armR: [-90, 0, -40], foreR: [-20, 0, 0], armL: [-90, 0, 40], foreL: [-20, 0, 0], y: -0.09 }),
  ],
  'noether.ult': [
    p({ spine: [-4, 0, 0], chest: [-6, 0, 0], neck: [-2, 0, 0], head: [-4, 0, 0], armR: [-128, 0, -46], foreR: [-30, 0, 0], armL: [-128, 0, 46], foreL: [-30, 0, 0], thighL: [-8, 0, 6], shinL: [10, 0, 0], thighR: [-8, 0, -6], shinR: [10, 0, 0], y: -0.01 }),
    p({ spine: [8, 0, 0], chest: [6, 0, 0], head: [-4, 0, 0], armR: [-90, 0, 14], foreR: [-20, 0, 20], handR: [-60, 0, 0], armL: [-90, 0, -14], foreL: [-20, 0, -20], handL: [-60, 0, 0], y: -0.08 }),
  ],
  /* ---- Aryabhata: draws the bow, holds up the Moon, turns the Earth, rolls the circle */
  'aryabhata.force': [
    p({ hips: [0, -30, 0], spine: [-4, -16, 0], chest: [-6, -34, 0], neck: [0, 36, 0], head: [0, 36, 0], armL: [-92, 0, 14], foreL: [0, 0, 0], armR: [-86, 0, -58], foreR: [-138, 0, 0], thighL: [-46, 0, 6], shinL: [44, 0, 0], thighR: [28, 0, -14], shinR: [22, 0, 0], y: -0.12 }),
    p({ hips: [0, -30, 0], spine: [-2, -16, 0], chest: [-2, -34, 0], neck: [0, 36, 0], head: [0, 36, 0], armL: [-92, 0, 14], foreL: [0, 0, 0], armR: [-60, 0, -88], foreR: [-20, 0, 0], thighL: [-50, 0, 6], shinL: [46, 0, 0], thighR: [32, 0, -14], shinR: [18, 0, 0], y: -0.13 }),
  ],
  'aryabhata.field': [
    p({ spine: [-12, 0, 0], chest: [-12, 0, 0], neck: [-10, 0, 0], head: [-18, 0, 0], armR: [-166, 0, -30], foreR: [-20, 0, 0], armL: [-166, 0, 30], foreL: [-20, 0, 0], y: -0.03 }),
    p({ spine: [4, 0, 0], chest: [0, 0, 0], head: [-6, 0, 0], armR: [-128, 0, 6], foreR: [-20, 0, 0], handR: [60, 0, 0], armL: [-110, 0, -6], foreL: [-30, 0, 0], handL: [60, 0, 0], y: -0.09 }),
  ],
  'aryabhata.frame': [
    p({ hips: [0, -50, 0], spine: [4, -26, 0], chest: [2, -26, 0], head: [0, 70, 0], armR: [-86, 0, -76], foreR: [-6, 0, 0], armL: [-86, 0, 76], foreL: [-6, 0, 0], y: -0.09 }),
    p({ hips: [0, 50, 0], spine: [4, 26, 0], chest: [2, 26, 0], head: [0, -70, 0], armR: [-86, 0, -76], foreR: [-6, 0, 0], armL: [-86, 0, 76], foreL: [-6, 0, 0], y: -0.09 }),
  ],
  'aryabhata.ult': [
    p({ spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-6, 0, 0], armR: [-116, 0, -70], foreR: [-30, 0, 0], armL: [-116, 0, 70], foreL: [-30, 0, 0], thighL: [-20, 0, 12], thighR: [0, 0, -14], y: -0.03 }),
    p({ spine: [22, 12, 0], chest: [12, 16, 0], head: [-16, -14, 0], armR: [-84, 0, 2], foreR: [0, 0, 0], handR: [-60, 0, 0], armL: [-84, 0, -2], foreL: [0, 0, 0], handL: [-60, 0, 0], thighL: [-62, 0, 8], shinL: [62, 0, 0], thighR: [36, 0, -10], shinR: [20, 0, 0], y: -0.19 }),
  ],
  /* ---- Bhaskaracharya: bowls the wheel, draws the sky down, turns the circle, sends the bees */
  'bhaskara.force': [
    p({ hips: [0, -26, 0], spine: [10, -18, 0], chest: [4, -30, 0], head: [0, 40, 0], armR: [62, 0, -20], foreR: [-20, 0, 0], armL: [-70, 0, 8], foreL: [-20, 0, 0], thighL: [-58, 0, 8], shinL: [64, 0, 0], y: -0.19 }),
    p({ hips: [0, 14, 0], spine: [36, 16, 0], chest: [14, 24, 0], head: [-34, -22, 0], armR: [-56, 0, -2], foreR: [-4, 0, 0], handR: [40, 0, 0], armL: [30, 0, 34], foreL: [-30, 0, 0], thighL: [-78, 0, 8], shinL: [84, 0, 0], thighR: [34, 0, -12], shinR: [38, 0, 0], y: -0.28 }),
  ],
  'bhaskara.field': [
    p({ spine: [-10, 0, 0], chest: [-10, 0, 0], neck: [-8, 0, 0], head: [-12, 0, 0], armR: [-168, 0, -16], foreR: [-6, 0, 0], armL: [-168, 0, 16], foreL: [-6, 0, 0], y: -0.02 }),
    p({ spine: [26, 0, 0], chest: [14, 0, 0], head: [-24, 0, 0], armR: [-50, 0, -14], foreR: [-20, 0, 0], handR: [-60, 0, 0], armL: [-50, 0, 14], foreL: [-20, 0, 0], handL: [-60, 0, 0], thighL: [-70, 0, 14], shinL: [80, 0, 0], thighR: [4, 0, -16], shinR: [68, 0, 0], y: -0.26 }),
  ],
  'bhaskara.frame': [
    p({ spine: [0, 0, 0], chest: [-2, -14, 0], head: [2, 14, 0], armR: [-150, 0, -40], foreR: [-30, 0, 0], armL: [-30, 0, 50], foreL: [-30, 0, 0] }),
    p({ spine: [6, 12, 0], chest: [2, 20, 0], head: [0, -20, 0], armR: [-60, 0, 10], foreR: [-20, 0, 0], armL: [-130, 0, 30], foreL: [-20, 0, 0], y: -0.09 }),
  ],
  'bhaskara.ult': [
    p({ spine: [2, 0, 0], chest: [0, 0, 0], head: [6, 0, 0], armR: [-60, 0, -10], foreR: [-84, 20, 0], handR: [50, 0, 0], armL: [-60, 0, 10], foreL: [-84, -20, 0], handL: [50, 0, 0], y: -0.05 }),
    p({ spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-4, 0, 0], armR: [-116, 0, -30], foreR: [-6, 0, 0], armL: [-116, 0, 30], foreL: [-6, 0, 0], y: -0.05 }),
  ],
  /* ---- Sushruta: threads and throws, tends the smoke, presses the point, calls the instruments */
  'sushruta.force': [
    p({ spine: [2, -14, 0], chest: [0, -26, 0], head: [6, 32, 0], armR: [-96, 0, -30], foreR: [-132, 0, 0], armL: [-74, 0, -4], foreL: [-40, 0, 0], y: -0.09 }),
    p({ spine: [10, 18, 0], chest: [6, 28, 0], head: [0, -28, 0], armR: [-92, 0, 0], foreR: [0, 0, 0], handR: [20, 0, 0], armL: [16, 0, 20], foreL: [-70, 0, 0], thighL: [-50, 0, 6], shinL: [48, 0, 0], y: -0.12 }),
  ],
  'sushruta.field': [
    p({ spine: [18, 0, 0], chest: [10, 0, 0], head: [4, 0, 0], armR: [-44, 0, -10], foreR: [-40, 0, 0], armL: [-44, 0, 10], foreL: [-40, 0, 0], thighL: [-60, 0, 12], shinL: [74, 0, 0], thighR: [4, 0, -14], shinR: [66, 0, 0], y: -0.22 }),
    p({ spine: [-2, 0, 0], chest: [-4, 0, 0], head: [-2, 0, 0], armR: [-84, 0, -30], foreR: [-20, 0, 0], handR: [50, 0, 0], armL: [-84, 0, 30], foreL: [-20, 0, 0], handL: [50, 0, 0], y: -0.05 }),
  ],
  'sushruta.frame': [
    p({ spine: [4, -10, 0], chest: [2, -20, 0], head: [2, 26, 0], armR: [-40, 0, -14], foreR: [-126, 0, 0], armL: [-86, 0, 4], foreL: [-14, 0, 0] }),
    p({ spine: [14, 18, 0], chest: [8, 30, 0], head: [-4, -30, 0], armR: [-88, 0, -2], foreR: [0, 0, 0], armL: [-20, 0, 20], foreL: [-110, 0, 0], thighL: [-56, 0, 6], shinL: [50, 0, 0], thighR: [38, 0, -8], shinR: [12, 0, 0], y: -0.15, fwd: 0.1 }),
  ],
  'sushruta.ult': [
    p({ spine: [-6, 0, 0], chest: [-8, 0, 0], head: [-10, 0, 0], armR: [-140, 0, -40], foreR: [-20, 0, 0], armL: [-140, 0, 40], foreL: [-20, 0, 0], y: -0.03 }),
    p({ spine: [18, 0, 0], chest: [10, 0, 0], head: [-16, 0, 0], armR: [-66, 0, 4], foreR: [-4, 0, 0], armL: [-66, 0, -4], foreL: [-4, 0, 0], thighL: [-58, 0, 10], shinL: [60, 0, 0], y: -0.17 }),
  ],
  /* ---- Patanjali: everything from the seat or the tree, never a fist */
  'patanjali.force': [
    { ...LOTUS, spine: [-4, 0, 0], chest: [-10, 0, 0], head: [-6, 0, 0], armR: [-50, 0, -30], foreR: [-118, 30, 0], armL: [-50, 0, 30], foreL: [-118, -30, 0], y: -0.4 },
    { ...LOTUS, spine: [12, 0, 0], chest: [8, 0, 0], head: [-10, 0, 0], armR: [-92, 0, 8], foreR: [-2, 0, 0], armL: [-92, 0, -8], foreL: [-2, 0, 0], ...OPEN, y: -0.4 },
  ],
  'patanjali.field': [
    { ...LOTUS, spine: [0, 0, 0], head: [6, 0, 0], ...NAMASTE(), y: -0.38 },
    { ...LOTUS, spine: [-6, 0, 0], chest: [-8, 0, 0], head: [-10, 0, 0], armR: [-60, 0, -76], foreR: [-20, 0, 0], handR: [40, 0, 0], armL: [-60, 0, 76], foreL: [-20, 0, 0], handL: [40, 0, 0], y: -0.24 },
  ],
  'patanjali.frame': [
    { ...LOTUS, spine: [0, 0, 0], head: [4, 0, 0], armR: [-24, 0, -34], foreR: [-40, 0, 0], armL: [-24, 0, 34], foreL: [-40, 0, 0], y: -0.42 },
    { ...LOTUS, spine: [4, 0, 0], chest: [2, 12, 0], head: [0, -10, 0], armR: [-90, 0, -2], foreR: [-2, 0, 0], ...OPEN, armL: [-46, 0, 6], foreL: [-104, -44, 0], y: -0.38 },
  ],
  'patanjali.ult': [
    { ...LOTUS, spine: [-4, 0, 0], chest: [-6, 0, 0], head: [-8, 0, 0], armR: [-172, 0, 12], foreR: [-16, 0, 0], armL: [-172, 0, -12], foreL: [-16, 0, 0], y: -0.1 },
    { ...LOTUS, spine: [0, 0, 0], head: [-4, 0, 0], armR: [-90, 0, -50], foreR: [-20, 0, 0], ...OPEN, armL: [-90, 0, 50], foreL: [-20, 0, 0], y: -0.14 },
  ],
  'newton.ult': [
    p({ spine: [2, 0, 0], chest: [-4, 0, 0], neck: [8, 0, 0], head: [12, 0, 0], armR: [-62, 40, 16], foreR: [-104, 0, 30], armL: [-58, -40, -16], foreL: [-104, 0, -30], thighL: [-6, 0, 8], shinL: [8, 0, 0], thighR: [6, 0, -8], shinR: [8, 0, 0], y: -0.01 }),
    p({ spine: [10, 18, 0], chest: [6, 28, 0], head: [0, -30, 0], armR: [-92, 0, -2], foreR: [0, 0, 0], armL: [20, 0, 20], foreL: [-30, 0, 0], y: -0.09 }),
  ],
  'einstein.ult': [
    p({ spine: [-10, 0, 0], chest: [-12, 0, 0], neck: [-6, 0, 0], head: [-10, 0, 0], armR: [-160, 0, -20], foreR: [-26, 0, 0], handR: [-40, 0, 0], armL: [-160, 0, 20], foreL: [-26, 0, 0], handL: [-40, 0, 0], y: -0.04 }),
    p({ spine: [26, 0, 0], chest: [16, 0, 0], head: [-20, 0, 0], armR: [-80, 0, 6], foreR: [-4, 0, 0], handR: [-60, 0, 0], armL: [-80, 0, -6], foreL: [-4, 0, 0], handL: [-60, 0, 0], thighL: [-62, 0, 8], shinL: [62, 0, 0], thighR: [32, 0, -10], shinR: [26, 0, 0], y: -0.19 }),
  ],
};
export const WIN: Record<FighterId, Pose> = {
  // already walking away, two fingers in the air
  gupta: { hips: [0, 118, 0], spine: [-3, 0, 0], chest: [-2, -14, 0], neck: [0, -26, 0], head: [2, -34, 0], ...POCKET(), armL: [-58, 0, 34], foreL: [-108, 0, 0], thighL: [-14, 0, 6], shinL: [12, 0, 0], thighR: [10, 0, -5], shinR: [8, 0, 0], y: -0.012 },
  newton: { hips: [0, 30, 0], spine: [-4, 0, 0], chest: [-4, 0, 0], head: [6, 10, 0], armR: [-62, 40, 16], foreR: [-104, 0, 30], armL: [-58, -40, -16], foreL: [-104, 0, -30], thighL: [-6, 0, 9], shinL: [6, 0, 0], thighR: [4, 0, -9], shinR: [6, 0, 0], y: -0.01 },
  einstein: { hips: [0, 34, 0], spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-6, 10, 10], armR: [-150, 0, -34], foreR: [-40, 0, 0], handR: [-20, 0, 0], armL: [-10, 0, 40], foreL: [-100, 30, 0], thighL: [-4, 0, 9], shinL: [4, 0, 0], thighR: [4, 0, -9], shinR: [8, 0, 0], y: -0.01 },
  galileo: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [-14, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-138, 0, -14], foreR: [-52, 0, 0], armL: [-10, 0, 30], foreL: [-104, 30, 0] },
  raman: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [0, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-60, 0, -30], foreR: [-118, 0, 0], handR: [-20, 0, 0], armL: [14, 0, 18], foreL: [-70, 30, 0] },
  archimedes: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [-12, 0, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-164, 0, -26], foreR: [-14, 0, 0], armL: [-164, 0, 26], foreL: [-14, 0, 0] },
  curie: { hips: [0, 32, 0], spine: [0, 0, 0], chest: [-5, 0, 0], head: [0, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-58, 0, 6], foreR: [-118, 0, 0], armL: [-20, 0, 8], foreL: [-92, -20, 0] },
  tesla: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [0, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-96, 0, -40], foreR: [-24, 0, 0], handR: [-70, 0, 0], armL: [10, 0, 12], foreL: [-60, 30, 0] },
  noether: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [0, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-50, 30, 10], foreR: [-100, 0, 24], armL: [-50, -30, -10], foreL: [-100, 0, -24] },
  aryabhata: { hips: [0, 30, 0], spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-16, 0, 0], armR: [-146, 0, -20], foreR: [-6, 0, 0], armL: [-8, 0, 26], foreL: [-96, 20, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01 },
  bhaskara: { hips: [0, 32, 0], spine: [-3, 0, 0], chest: [-3, 0, 0], head: [2, 8, 0], armR: [-78, 0, -22], foreR: [-104, 0, 0], armL: [-34, 0, 8], foreL: [-86, 0, 0], handL: [50, 0, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01 },
  // the healer greets the one he has just beaten
  sushruta: { hips: [0, 30, 0], spine: [6, 0, 0], chest: [4, 0, 0], head: [10, 0, 0], ...NAMASTE(), thighL: [-5, 0, 8], shinL: [5, 0, 0], thighR: [4, 0, -8], shinR: [7, 0, 0], y: -0.01 },
  // sits down, hands resting on his knees, and goes back to his meditation
  patanjali: { ...LOTUS, hips: [0, 24, 0], spine: [-2, 0, 0], chest: [-2, 0, 0], head: [4, 0, 0], armR: [-26, 0, -30], foreR: [-34, 0, 0], handR: [50, 0, 0], armL: [-26, 0, 30], foreL: [-34, 0, 0], handL: [50, 0, 0], y: -0.3 },
  // a full turn on the spot, as he is said to have done when he was pleased; here the end of it
  hawking: { ...SEATED(), turn: 14, tilt: 12, spine: [-4, 0, 0], neck: [-2, 0, 4], head: [-4, 8, 8] },
  // back to the slate: the next one has already come to him
  ramanujan: { hips: [0, 30, 0], spine: [4, 0, 0], chest: [2, 0, 0], neck: [6, 0, 0], head: [14, 4, 0], armR: [-52, 0, 8], foreR: [-92, 18, 0], handR: [10, 0, 0], armL: [-42, 0, -2], foreL: [-86, -22, 0], handL: [24, 0, 0], thighL: [-6, 0, 8], shinL: [6, 0, 0], thighR: [4, 0, -8], shinR: [7, 0, 0], y: -0.01 },
  ravan: { hips: [0, 26, 0], spine: [-7, 0, 0], chest: [-9, 0, 0], head: [-10, 4, 0], armR: [-116, 0, -58], foreR: [-26, 0, 0], handR: [-30, 0, 0], armL: [-116, 0, 58], foreL: [-26, 0, 0], handL: [-30, 0, 0], thighL: [-5, 0, 10], shinL: [5, 0, 0], thighR: [4, 0, -10], shinR: [7, 0, 0], y: -0.01 },
};

WIN_MORE();
function WIN_MORE(): void { /* poses shared by the cutscenes: what each scientist does while the set piece plays */
  const S: Record<FighterId, [Pose, Pose]> = {
    gupta: [CAST['gupta.ult'][0], CAST['gupta.ult'][1]],
    newton: [CAST['newton.frame'][0], CAST['newton.field'][0]], einstein: [CAST['einstein.field'][0], CAST['einstein.frame'][1]], galileo: [CAST['galileo.ult'][0], CAST['galileo.ult'][1]], raman: [CAST['raman.force'][0], CAST['raman.field'][0]],
    archimedes: [CAST['archimedes.force'][0], CAST['archimedes.force'][1]], curie: [CAST['curie.field'][0], CAST['curie.field'][1]], tesla: [CAST['tesla.frame'][0], CAST['tesla.force'][1]], noether: [CAST['noether.field'][0], CAST['noether.ult'][0]],
    aryabhata: [CAST['aryabhata.field'][0], CAST['aryabhata.frame'][0]], bhaskara: [IDLE.bhaskara, CAST['bhaskara.ult'][1]], sushruta: [IDLE.sushruta, CAST['sushruta.frame'][1]], patanjali: [CAST['patanjali.field'][0], CAST['patanjali.field'][1]], hawking: [CAST['hawking.ult'][0], CAST['hawking.ult'][1]], ramanujan: [CAST['ramanujan.force'][0], CAST['ramanujan.ult'][1]], ravan: [flexPose(4, 0).pose, CAST['ravan.force'][1]],
  };
  for (const id in S) CAST[id + '.special'] = S[id as FighterId];
}

/** one knee up to the chest, then all of his weight */
const STOMP = (right: boolean, down: boolean): Pose => { const a = right ? 'R' : 'L', b = right ? 'L' : 'R', s = right ? -1 : 1; return { spine: [down ? 18 : -10, 0, 0], chest: [down ? 10 : -8, 0, 0], head: [down ? 4 : -8, 0, 0], armR: [down ? -30 : -118, 0, -52], foreR: [-30, 0, 0], armL: [down ? -30 : -118, 0, 52], foreL: [-30, 0, 0], [`thigh${a}`]: [down ? -26 : -104, 0, s * 10], [`shin${a}`]: [down ? 26 : 96, 0, 0], [`thigh${b}`]: [down ? 6 : 2, 0, -s * 10], [`shin${b}`]: [down ? 22 : 6, 0, 0], y: down ? -0.08 : 0 } as Pose; };

const wave = (a: Pose, b: BoneName, r: Rot): void => { const q = a[b] ?? [0, 0, 0]; a[b] = [q[0] + r[0], q[1] + r[1], q[2] + r[2]]; };

/** `last` is the most recent law used, so recoveries keep the right follow-through. `clock` is render time. */
export function targetPose(f: Fighter, clock: number, last: string): Target {
  const t = f.id === 'gupta' && f.state === 'scene' ? suited(f.t) : f.id === 'gupta' && f.state === 'move' ? stroll(f) : f.id === 'gupta' && f.state === 'guard' ? { rate: 36, pose: CALM } : pose(f, clock, last);
  if (f.id === 'hawking') return seated(f, clock, t);
  if (f.id === 'gupta' && !OUT.has(f.state) && !(f.state === 'recover' && /ult|special/.test(last))) t.pose = { ...t.pose, ...POCKET() };
  return t;
}
/** when he gets up, on the clock of his film */
export const STANDS = -2.05;
/** how far he leaps for the slam */
const LEAP = 3.25;
/** the surprise: hands on the arm rests, up, and arms wide; later he throws the beginning of everything */
function risen(t: number): Target {
  const legs: Pose = { thighL: [-4, 0, 7], shinL: [6, 0, 0], thighR: [5, 0, -7], shinR: [6, 0, 0], y: -0.01, tilt: 0, turn: 0, fwd: 0 };
  if (t < STANDS) return { rate: 12, pose: { ...SEATED(), spine: [22, 0, 0], chest: [10, 0, 0], head: [6, 0, 0], armR: [6, 0, -14], foreR: [-74, 0, 0], armL: [6, 0, 14], foreL: [-74, 0, 0] } };
  if (t < STANDS + 0.45) return { rate: 9, pose: { ...legs, spine: [12, 0, 0], chest: [4, 0, 0], head: [10, 0, 0], armR: [-14, 0, -16], foreR: [-30, 0, 0], armL: [-14, 0, 16], foreL: [-30, 0, 0], y: -0.05 } };
  if (t < 1.4) return { rate: 13, pose: { ...legs, spine: [-6, 0, 0], chest: [-8, 0, 0], neck: [-2, 0, 0], head: [-3, 0, 3], armR: [-34, 0, -66], foreR: [-34, 0, 0], handR: [-30, 0, 0], armL: [-34, 0, 66], foreL: [-34, 0, 0], handL: [-30, 0, 0] } };
  // the slam: over to the rival in one leap with the beginning of everything held high, and down with it
  if (t >= SLAM + 0.05) return { rate: 34, pose: { thighL: [-62, 0, 10], shinL: [78, 0, 0], thighR: [8, 0, -10], shinR: [58, 0, 0], y: -0.36, spine: [38, 0, 0], chest: [16, 0, 0], head: [-26, 0, 0], armR: [-62, 0, 8], foreR: [-12, 0, 0], armL: [-62, 0, -8], foreL: [-12, 0, 0], tilt: 0, turn: 0, fwd: LEAP } };
  if (t >= SLAM - 0.42) return { rate: 11, pose: { thighL: [-70, 0, 8], shinL: [88, 0, 0], thighR: [-20, 0, -8], shinR: [70, 0, 0], y: 0.95, spine: [-16, 0, 0], chest: [-12, 0, 0], head: [10, 0, 0], armR: [-168, 0, 10], foreR: [-24, 0, 0], armL: [-168, 0, -10], foreL: [-24, 0, 0], tilt: 0, turn: 0, fwd: LEAP } };
  return { rate: 8, pose: { ...legs, spine: [-4, 0, 0], chest: [-6, 0, 0], head: [-10, 0, 0], armR: [-128, 0, -34], foreR: [-22, 0, 0], armL: [-128, 0, 34], foreL: [-22, 0, 0] } };
}
/** Hawking: whatever happens in a fight, he stays in his chair, and it stays upright. Only in his film he gets up. It rolls instead of walking, rises instead of jumping, and slides instead of falling. */
function seated(f: Fighter, clock: number, t: Target): Target {
  const S = SEATED(), b = Math.sin(clock * 1.7), hold = (q: Pose, rate: number): Target => ({ rate, pose: { ...S, head: IDLE.hawking.head, neck: IDLE.hawking.neck, ...q } });
  switch (f.state) {
    case 'scene': return risen(f.t);
    case 'idle': return hold({ ...IDLE.hawking, tilt: 0, chest: [2 + b, -3, 3] }, 10);
    case 'move': { const go = Math.sign(f.vx * f.face); return hold({ tilt: go * 5, spine: [go > 0 ? -5 : 2, 0, 0], handR: [-14 * go, 0, 0] }, 12); }
    case 'air': return hold({ tilt: f.vy > 0 ? 14 : -4, head: [-4, 2, 6] }, 12);
    case 'airstrike': return hold({ tilt: -20, fwd: 0.24, turn: 24 }, 30);
    case 'hit': case 'frozen': return hold({ tilt: 13, fwd: -0.14, head: [-8, 0, 12], spine: [-6, 0, 0] }, f.state === 'hit' ? 36 : 0);
    case 'stagger': return hold({ turn: Math.sin(clock * 8) * 16, tilt: 5, head: [12, 0, 8 + Math.cos(clock * 8) * 5] }, 16);
    case 'caught': return hold({ tilt: f.t < 3.2 ? 3 : 15, head: [-4, 0, 8] }, 10);
    case 'down': return hold({ tilt: f.y > 0.05 ? 24 : 0, turn: f.y > 0.05 ? -40 : 0, head: [10, 0, 10] }, 12);
    case 'dead': return hold({ tilt: f.y > 0.05 ? 20 : 0, head: [24, 0, 10], neck: [10, 0, 4] }, 8);
    case 'getup': return hold({}, 14);
    case 'clash': return hold({ tilt: -7 + Math.sin(clock * 43) * 1.5, fwd: 0.1, head: [4, 0, 4] }, 30);
    case 'spcast': return hold({ tilt: 12, fwd: -0.2 }, 14);
    case 'spdash': return hold({ tilt: -7, fwd: 0.2, spine: [-8, 0, 0] }, 34);
    case 'call': return hold({ turn: -20, head: [-2, -20, 4], handL: [-24, 0, 0] }, 16);
    case 'link': return hold({ turn: f.chain.length % 2 ? 40 : -30, fwd: f.t < 0.26 ? 0.34 : 0.05 }, 30);
    default: return t;
  }
}
/** he does not duck behind his arms: one forearm, held up in time */
const CALM: Pose = { hips: [0, -6, 0], spine: [2, 0, 0], chest: [0, -4, 0], neck: [2, 0, 0], head: [8, -4, 0], ...POCKET(), armL: [-64, -8, 14], foreL: [-84, 0, -8], handL: [-6, 0, 0], thighL: [-20, 0, 8], shinL: [18, 0, 0], thighR: [12, 0, -8], shinR: [10, 0, 0], y: -0.03 };
/** an unhurried walk that covers more ground than it seems to: long steps, shoulders rolling, head still */
function stroll(f: Fighter): Target {
  const dir = Math.sign(f.vx * f.face) || 1, w = f.x * f.face * 1.65, s = Math.sin(w), c = Math.cos(w);
  return { rate: 16, pose: { hips: [0, s * 9, c * 2.5], spine: [dir > 0 ? -2 : -5, -s * 5, -c * 3], chest: [-3, -12 - s * 8, 0], neck: [2, s * 5, 0], head: [5, -2, 0], armL: [-s * -20 + 2, 0, 11], foreL: [-20 - 10 * Math.max(0, -s), 0, 0], thighL: [-6 - 27 * s, 0, 4], shinL: [10 + 30 * Math.max(0, c * dir), 0, 0], footL: [-6, 0, 0], thighR: [-6 + 27 * s, 0, -4], shinR: [10 + 30 * Math.max(0, -c * dir), 0, 0], footR: [-6, 0, 0], y: -0.03 + Math.abs(c) * 0.028 } };
}
/** the Claude Suite: arms out while it closes, a charge, a storm of fists, and one that counts */
function suited(t: number): Target {
  if (t < 0.4) return { rate: 9, pose: { ...IDLE.gupta, head: [12, 0, 0], armR: [-74, 34, 4], foreR: [-122, 0, 0], handR: [-10, 0, 0] } };
  if (t < 1.5) return { rate: 9, pose: { spine: [-6, 0, 0], chest: [-8, 0, 0], neck: [-2, 0, 0], head: [-6, 0, 0], armR: [-6, 0, -52], foreR: [-26, 0, 0], armL: [-6, 0, 52], foreL: [-26, 0, 0], thighL: [-14, 0, 14], shinL: [14, 0, 0], thighR: [6, 0, -14], shinR: [10, 0, 0], y: -0.03 } };
  if (t < 1.74) return { rate: 22, pose: { ...COIL, y: -0.28 } };
  if (t < 1.98) return { rate: 30, pose: { ...PUNCH_R, spine: [36, 12, 0], thighR: [48, 0, -8], shinR: [30, 0, 0], y: -0.16 } };
  if (t < 3.02) return { rate: 44, pose: Math.floor((t - 1.98) / 0.13) % 2 ? { ...PUNCH_L, spine: [18, -20, 0] } : { ...PUNCH_R, spine: [18, 24, 0] } };
  if (t < 3.3) return { rate: 20, pose: { ...COIL, spine: [6, -34, 0], chest: [0, -40, 0], armR: [64, 0, -40], foreR: [-96, 0, 0], y: -0.26 } };
  return { rate: 46, pose: { ...PUNCH_R, spine: [16, 34, 0], armR: [-112, 0, -4], y: -0.08, fwd: 0.3 } };
}
function pose(f: Fighter, clock: number, last: string): Target {
  switch (f.state) {
    case 'idle': {
      const q: Pose = { ...IDLE[f.id] }, b = Math.sin(clock * 3.4);
      q.y = (q.y ?? 0) + b * 0.012; wave(q, 'chest', [b * 2.4, 0, 0]); wave(q, 'armR', [b * 3, 0, 0]); wave(q, 'armL', [-b * 3, 0, 0]); wave(q, 'shinL', [-b * 2, 0, 0]);
      if (f.id === 'patanjali') { q.shinL = IDLE.patanjali.shinL; q.hips = [0, 0, Math.sin(clock * 1.3) * 1.5]; }
      return { pose: q, rate: 14 };
    }
    case 'move': {
      const q: Pose = { ...IDLE[f.id] }, dir = Math.sign(f.vx * f.face) || 1, [lean, step, lift, swing, sway] = GAIT[f.id], w = f.x * f.face * 2.1 / step, s = Math.sin(w), c = Math.cos(w);
      // the yogi does not walk: he glides in his seat
      if (f.id === 'patanjali') return { pose: { ...LOTUS, spine: [dir > 0 ? 10 : -8, 0, 0], head: [dir > 0 ? -8 : 6, 0, 0], ...NAMASTE(), y: -0.4 + Math.sin(clock * 5) * 0.03 }, rate: 12 };
      q.thighL = [-10 - 40 * step * s, 0, 4]; q.shinL = [26 + 38 * lift * Math.max(0, c * dir), 0, 0]; q.thighR = [-10 + 40 * step * s, 0, -4]; q.shinR = [26 + 38 * lift * Math.max(0, -c * dir), 0, 0]; q.hips = [0, s * 8 * step, c * sway * 0.4];
      q.footL = q.footR = [-6, 0, 0]; q.y = -0.07 + Math.abs(c) * 0.035 * lift;
      q.spine = [dir > 0 ? lean : lean * 0.3 - 9, -s * 7 * step, -c * sway]; wave(q, 'armR', [s * 24 * swing, 0, 0]); wave(q, 'armL', [-s * 24 * swing, 0, 0]);
      return { pose: q, rate: 22 };
    }
    case 'air': return { pose: A.air, rate: 18 };
    case 'airstrike': return { pose: A.airstrike, rate: 34 };
    case 'guard': return { pose: GUARDED[f.id] ?? A.guard, rate: 36 };
    case 'strike': {
      const s = STRIKES[f.id][f.combo], b = BLOWS[f.id]?.[f.combo], late = f.t > s.end * 0.84;
      if (b) return f.t < s.hit * 0.55 ? { pose: b.w, rate: 34 } : f.t < s.hit + 0.05 ? { pose: b.p, rate: 50 } : { pose: late ? GUARDED[f.id] ?? IDLE[f.id] : b.f, rate: late ? 14 : 24 };
      const pose = (JABS[f.id] ?? [PUNCH_L, PUNCH_R, KICK])[f.combo];
      if (f.id === 'patanjali') return { pose, rate: f.t < s.end * 0.8 ? 40 : 14 };
      if (f.t < s.hit * 0.55 && f.combo > 0) return { pose: COIL, rate: 26 };
      return { pose, rate: f.t < s.end * 0.8 ? 46 : 14 };
    }
    // the middle of a combo borrows the end of each law's gesture
    case 'link': return { pose: f.t < 0.05 && f.chain.length > 3 ? COIL : CAST[`${f.id}.${f.chain.at(-1) ?? last.split('.')[1]}`]?.[1] ?? PUNCH_R, rate: f.t < 0.3 ? 46 : 14 };
    case 'cast': return { pose: CAST[`${f.id}.${f.law}`]?.[0] ?? COIL, rate: f.countered ? 34 : 13 };
    case 'ultcast': return { pose: CAST[`${f.id}.ult`][0], rate: 9 };
    // the special: wind up, dash in, then play a part in one's own cutscene
    case 'spcast': return { pose: f.id === 'patanjali' ? CAST['patanjali.field'][0] : COIL, rate: 14 };
    case 'spdash': return { pose: f.id === 'patanjali' ? CAST['patanjali.force'][1] : { ...PUNCH_R, spine: [34, 16, 0], y: -0.2 }, rate: 34 };
    case 'scene': return { pose: CAST[`${f.id}.special`][f.t < 1.4 ? 0 : 1], rate: 7 };
    case 'flex': return flexPose(f.emote, f.t);
    /* ---- the final boss's own moves ---- */
    case 'reach': return f.t < GRIP.windup ? { rate: 12, pose: { ...COIL, hips: [0, 10, 0], spine: [4, 22, 0], chest: [0, 26, 0], head: [6, -36, 0], armR: [18, 0, -64], foreR: [-96, 0, 0], handR: [-40, 0, 0], armL: [-60, 0, 16], foreL: [-40, 0, 0], y: -0.16 } } : { rate: 40, pose: { ...CAST['ravan.throw'][0], spine: [24, -18, 0], armR: [-96, 0, -4], y: -0.16 } };
    case 'grab': { const q: Pose = { ...CAST['ravan.throw'][0] }; wave(q, 'armR', [Math.sin(clock * 23) * 1.6, 0, Math.sin(clock * 5) * 2]); return { pose: q, rate: 18 }; }
    case 'held': { const s = Math.sin(clock * 13), c = Math.cos(clock * 11); return { rate: 18, pose: { spine: [-6, s * 5, 0], chest: [-6, 0, 0], neck: [-10, 0, 0], head: [-20, s * 8, 0], armR: [-58, 26, -12], foreR: [-128 + c * 6, 0, 0], armL: [-58, -26, 12], foreL: [-128 - c * 6, 0, 0], thighL: [-26 - s * 26, 0, 6], shinL: [44 + c * 22, 0, 0], thighR: [-26 + s * 26, 0, -6], shinR: [44 - c * 22, 0, 0], footL: [24, 0, 0], footR: [24, 0, 0] } }; }
    case 'giant': {
      const next = GIANT.stomps.find((s) => f.t < s + 0.1), d = next === undefined ? 9 : next - f.t, right = next === GIANT.stomps[1];
      if (d < 0.06) return { rate: 46, pose: STOMP(right, true) }; if (d < 0.5) return { rate: 11, pose: STOMP(right, false) };
      return { rate: 9, pose: { ...CAST['ravan.giant'][1], y: 0 } };
    }
    // he claps once, bows his head while the arms come out, then opens all of them
    case 'wake': { const t = f.form, J = Math.sin(clock * 31) * 2;
      if (t < SHOW.clap) return { rate: 24, pose: { ...IDLE.ravan, head: [4, 0, 0], armR: [-66, t < 0.25 ? -34 : 30, t < 0.25 ? -30 : 0], foreR: [-52, 18, 0], armL: [-66, t < 0.25 ? 34 : -30, t < 0.25 ? 30 : 0], foreL: [-52, -18, 0] } };
      if (t < SHOW.tall) return { rate: 10, pose: { hips: [0, 20, 0], spine: [16 + J, 0, 0], chest: [8, 0, 0], neck: [2, 0, 0], head: [2 + J, 0, 0], armR: [-30, 0, -34], foreR: [-92, 0, 0], armL: [-30, 0, 34], foreL: [-92, 0, 0], thighL: [-34, 0, 14], shinL: [46, 0, 0], thighR: [-10, 0, -14], shinR: [40, 0, 0], y: -0.14 } };
      return { rate: 9, pose: { ...CAST['ravan.giant'][1], hips: [0, 20, 0], spine: [-3, 0, 0], chest: [-4, 0, 0], neck: [4, 0, 0], head: [6 + J, 0, 0] } }; }
    case 'caught': return f.t < 3.2 ? { pose: A.guard, rate: 8 } : { pose: A.hit, rate: 26 };
    case 'rush': {
      const q: Pose = { ...COIL }, w = clock * 34, s = Math.sin(w);
      q.spine = [44, -14, 0]; q.head = [-34, 22, 0]; q.thighL = [-40 - 52 * s, 0, 4]; q.shinL = [62, 0, 0]; q.thighR = [-40 + 52 * s, 0, -4]; q.shinR = [62, 0, 0]; q.y = -0.2;
      return { pose: q, rate: 30 };
    }
    // looks back over the shoulder and waves the teammate on
    case 'call': return { pose: { ...IDLE[f.id], ...(f.id === 'patanjali' ? LOTUS : {}), chest: [-4, -30, 0], neck: [0, -18, 0], head: [-4, -20, 0], [f.id === 'gupta' ? 'armL' : 'armR']: [-150, 0, f.id === 'gupta' ? 20 : -20], [f.id === 'gupta' ? 'foreL' : 'foreR']: [-30, 0, 0] }, rate: 20 };
    case 'recover': return { pose: CAST[last]?.[1] ?? PUNCH_R, rate: f.t < 0.25 ? 40 : 16 };
    case 'hit': return { pose: A.hit, rate: 42 };
    case 'stagger': { const q: Pose = { ...A.stagger }; wave(q, 'spine', [0, 0, Math.sin(clock * 9) * 7]); wave(q, 'head', [0, 0, Math.cos(clock * 9) * 10]); return { pose: q, rate: 18 }; }
    case 'frozen': return { pose: A.hit, rate: 0 };
    case 'down': case 'dead': return { pose: f.y > 0.05 ? A.fly : A.floor, rate: f.y > 0.05 ? 16 : 24 };
    case 'getup': return { pose: f.t < 0.24 ? A.crouch : IDLE[f.id], rate: 16 };
    case 'clash': { const q: Pose = { ...A.clash }; wave(q, 'chest', [Math.sin(clock * 47) * 2.4, Math.sin(clock * 39) * 2.4, 0]); return { pose: q, rate: 30 }; }
    case 'win': return { pose: f.t < 0.5 ? IDLE[f.id] : WIN[f.id], rate: 6 };
  }
}
