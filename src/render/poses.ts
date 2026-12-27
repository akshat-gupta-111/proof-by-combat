import type { FighterId, Fighter } from '../sim/types';
import { STRIKES } from '../sim/tuning';
import type { BoneName } from './model';

type Rot = [number, number, number];
/** Joint angles in degrees relative to the rest pose, authored facing screen-right. */
export type Pose = Partial<Record<BoneName, Rot>> & { y?: number; pitch?: number; fwd?: number };
export interface Target { pose: Pose; /** approach rate per second */ rate: number }

// signs: arm/thigh forward = -x, elbow bend = -x, knee bend = +x, lean forward = +x, armL out = +z, armR out = -z
const LEGS: Pose = { thighL: [-34, 0, 6], shinL: [38, 0, 0], footL: [-6, 0, 0], thighR: [16, 0, -8], shinR: [30, 0, 0], footR: [-14, 0, 0], y: -0.075 };
const p = (o: Pose, base: Pose = LEGS): Pose => ({ ...base, ...o });

const IDLE: Record<FighterId, Pose> = {
  newton: p({ spine: [4, 0, 0], chest: [2, -22, 0], neck: [0, 10, 0], head: [2, 12, 0], armR: [-38, 0, -14], foreR: [-88, 0, 0], handR: [0, 0, 0], armL: [-22, 0, 16], foreL: [-104, 0, 0] }),
  einstein: p({ spine: [9, 0, 0], chest: [6, -14, 0], neck: [-6, 8, 0], head: [-4, 8, 0], armR: [-24, 0, -26], foreR: [-62, 0, 0], handR: [-24, 0, 0], armL: [-52, 0, 20], foreL: [-58, 0, 0], handL: [-26, 0, 0] }),
  // upright scholar, one hand measuring the air
  galileo: p({ spine: [2, 0, 0], chest: [0, -18, 0], neck: [0, 8, 0], head: [0, 10, 0], armR: [-62, 0, -12], foreR: [-54, 0, 0], handR: [-20, 0, 0], armL: [12, 0, 16], foreL: [-96, 30, 0] }),
  raman: p({ spine: [6, 0, 0], chest: [4, -30, 0], neck: [0, 14, 0], head: [0, 14, 0], armR: [-58, 0, -10], foreR: [-92, 0, 0], armL: [-66, 0, 8], foreL: [-62, 0, 0], handL: [-20, 0, 0], thighL: [-40, 0, 8], shinL: [46, 0, 0], y: -0.1 }),
  // low and wide, like a wrestler
  archimedes: p({ spine: [14, 0, 0], chest: [6, -12, 0], neck: [-8, 6, 0], head: [-6, 6, 0], armR: [-40, 0, -34], foreR: [-58, 0, 0], armL: [-46, 0, 34], foreL: [-58, 0, 0], thighL: [-44, 0, 14], shinL: [54, 0, 0], thighR: [14, 0, -18], shinR: [46, 0, 0], y: -0.13 }),
  curie: p({ spine: [2, 0, 0], chest: [0, -16, 0], neck: [0, 8, 0], head: [2, 8, 0], armR: [-46, 0, -8], foreR: [-106, 0, 0], handR: [-10, 0, 0], armL: [-16, 0, 12], foreL: [-88, 0, 0] }),
  tesla: p({ spine: [-2, 0, 0], chest: [-2, -20, 0], neck: [0, 12, 0], head: [4, 10, 0], armR: [-70, 0, -16], foreR: [-46, 0, 0], handR: [-34, 0, 0], armL: [14, 0, 14], foreL: [-60, 20, 0], thighL: [-22, 0, 5], shinL: [24, 0, 0], y: -0.035 }),
  noether: p({ spine: [4, 0, 0], chest: [2, 0, 0], neck: [0, 0, 0], head: [2, 0, 0], armR: [-44, 0, -30], foreR: [-84, 40, 0], handR: [-10, 0, 0], armL: [-44, 0, 30], foreL: [-84, -40, 0], handL: [-10, 0, 0] }),
};

const PUNCH_L: Pose = p({ hips: [0, -14, 0], spine: [10, -14, 0], chest: [6, -34, 0], neck: [0, 24, 0], head: [0, 20, 0], armL: [-92, 0, 4], foreL: [-4, 0, 0], armR: [-18, 0, -22], foreR: [-118, 0, 0], thighL: [-48, 0, 4], shinL: [40, 0, 0], thighR: [32, 0, -6], shinR: [14, 0, 0], y: -0.12, fwd: 0.12 });
const PUNCH_R: Pose = p({ hips: [0, 22, 0], spine: [12, 20, 0], chest: [8, 38, 0], neck: [0, -28, 0], head: [0, -26, 0], armR: [-94, 0, -4], foreR: [-4, 0, 0], armL: [-24, 0, 20], foreL: [-116, 0, 0], thighL: [-50, 0, 4], shinL: [44, 0, 0], thighR: [36, 0, -6], shinR: [12, 0, 0], y: -0.13, fwd: 0.16 });
const KICK: Pose = p({ hips: [-14, 24, 0], spine: [-16, 10, 0], chest: [-8, 10, 0], neck: [14, -16, 0], head: [8, -14, 0], armR: [18, 0, -46], foreR: [-50, 0, 0], armL: [-44, 0, 40], foreL: [-80, 0, 0], thighR: [-104, 0, -6], shinR: [6, 0, 0], footR: [-18, 0, 0], thighL: [6, 0, 6], shinL: [16, 0, 0], y: -0.03, fwd: 0.1 });
const COIL: Pose = p({ hips: [0, -24, 0], spine: [16, -20, 0], chest: [8, -34, 0], neck: [-6, 30, 0], head: [-6, 26, 0], armR: [46, 0, -22], foreR: [-108, 0, 0], armL: [-74, 0, 10], foreL: [-34, 0, 0], thighL: [-66, 0, 8], shinL: [74, 0, 0], thighR: [30, 0, -14], shinR: [46, 0, 0], y: -0.23 });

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

const CAST: Record<string, [Pose, Pose]> = {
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
  'newton.ult': [
    p({ spine: [2, 0, 0], chest: [-4, 0, 0], neck: [8, 0, 0], head: [12, 0, 0], armR: [-62, 40, 16], foreR: [-104, 0, 30], armL: [-58, -40, -16], foreL: [-104, 0, -30], thighL: [-6, 0, 8], shinL: [8, 0, 0], thighR: [6, 0, -8], shinR: [8, 0, 0], y: -0.01 }),
    p({ spine: [10, 18, 0], chest: [6, 28, 0], head: [0, -30, 0], armR: [-92, 0, -2], foreR: [0, 0, 0], armL: [20, 0, 20], foreL: [-30, 0, 0], y: -0.09 }),
  ],
  'einstein.ult': [
    p({ spine: [-10, 0, 0], chest: [-12, 0, 0], neck: [-6, 0, 0], head: [-10, 0, 0], armR: [-160, 0, -20], foreR: [-26, 0, 0], handR: [-40, 0, 0], armL: [-160, 0, 20], foreL: [-26, 0, 0], handL: [-40, 0, 0], y: -0.04 }),
    p({ spine: [26, 0, 0], chest: [16, 0, 0], head: [-20, 0, 0], armR: [-80, 0, 6], foreR: [-4, 0, 0], handR: [-60, 0, 0], armL: [-80, 0, -6], foreL: [-4, 0, 0], handL: [-60, 0, 0], thighL: [-62, 0, 8], shinL: [62, 0, 0], thighR: [32, 0, -10], shinR: [26, 0, 0], y: -0.19 }),
  ],
};
const WIN: Record<FighterId, Pose> = {
  newton: { hips: [0, 30, 0], spine: [-4, 0, 0], chest: [-4, 0, 0], head: [6, 10, 0], armR: [-62, 40, 16], foreR: [-104, 0, 30], armL: [-58, -40, -16], foreL: [-104, 0, -30], thighL: [-6, 0, 9], shinL: [6, 0, 0], thighR: [4, 0, -9], shinR: [6, 0, 0], y: -0.01 },
  einstein: { hips: [0, 34, 0], spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-6, 10, 10], armR: [-150, 0, -34], foreR: [-40, 0, 0], handR: [-20, 0, 0], armL: [-10, 0, 40], foreL: [-100, 30, 0], thighL: [-4, 0, 9], shinL: [4, 0, 0], thighR: [4, 0, -9], shinR: [8, 0, 0], y: -0.01 },
  galileo: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [-14, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-138, 0, -14], foreR: [-52, 0, 0], armL: [-10, 0, 30], foreL: [-104, 30, 0] },
  raman: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [0, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-60, 0, -30], foreR: [-118, 0, 0], handR: [-20, 0, 0], armL: [14, 0, 18], foreL: [-70, 30, 0] },
  archimedes: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [-12, 0, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-164, 0, -26], foreR: [-14, 0, 0], armL: [-164, 0, 26], foreL: [-14, 0, 0] },
  curie: { hips: [0, 32, 0], spine: [0, 0, 0], chest: [-5, 0, 0], head: [0, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-58, 0, 6], foreR: [-118, 0, 0], armL: [-20, 0, 8], foreL: [-92, -20, 0] },
  tesla: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [0, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-96, 0, -40], foreR: [-24, 0, 0], handR: [-70, 0, 0], armL: [10, 0, 12], foreL: [-60, 30, 0] },
  noether: { hips: [0, 32, 0], spine: [-5, 0, 0], chest: [-5, 0, 0], head: [0, 10, 0], thighL: [-5, 0, 9], shinL: [5, 0, 0], thighR: [4, 0, -9], shinR: [7, 0, 0], y: -0.01, armR: [-50, 30, 10], foreR: [-100, 0, 24], armL: [-50, -30, -10], foreL: [-100, 0, -24] },
};

const wave = (a: Pose, b: BoneName, r: Rot): void => { const q = a[b] ?? [0, 0, 0]; a[b] = [q[0] + r[0], q[1] + r[1], q[2] + r[2]]; };

/** `last` is the most recent law used, so recoveries keep the right follow-through. `clock` is render time. */
export function targetPose(f: Fighter, clock: number, last: string): Target {
  switch (f.state) {
    case 'idle': {
      const q: Pose = { ...IDLE[f.id] }, b = Math.sin(clock * 3.4);
      q.y = (q.y ?? 0) + b * 0.012; wave(q, 'chest', [b * 2.4, 0, 0]); wave(q, 'armR', [b * 3, 0, 0]); wave(q, 'armL', [-b * 3, 0, 0]); wave(q, 'shinL', [-b * 2, 0, 0]);
      return { pose: q, rate: 14 };
    }
    case 'move': {
      const q: Pose = { ...IDLE[f.id] }, dir = Math.sign(f.vx * f.face) || 1, w = f.x * f.face * 2.1, s = Math.sin(w), c = Math.cos(w);
      q.thighL = [-10 - 40 * s, 0, 4]; q.shinL = [30 + 34 * Math.max(0, c * dir), 0, 0]; q.thighR = [-10 + 40 * s, 0, -4]; q.shinR = [30 + 34 * Math.max(0, -c * dir), 0, 0];
      q.footL = q.footR = [-6, 0, 0]; q.y = -0.07 + Math.abs(c) * 0.035;
      q.spine = [dir > 0 ? 15 : -5, 0, 0]; wave(q, 'armR', [s * 24, 0, 0]); wave(q, 'armL', [-s * 24, 0, 0]);
      return { pose: q, rate: 22 };
    }
    case 'air': return { pose: A.air, rate: 18 };
    case 'airstrike': return { pose: A.airstrike, rate: 34 };
    case 'guard': return { pose: A.guard, rate: 36 };
    case 'strike': {
      const s = STRIKES[f.combo], pose = [PUNCH_L, PUNCH_R, KICK][f.combo];
      if (f.t < s.hit * 0.55 && f.combo > 0) return { pose: COIL, rate: 26 };
      return { pose, rate: f.t < s.end * 0.8 ? 46 : 14 };
    }
    case 'cast': return { pose: CAST[`${f.id}.${f.law}`]?.[0] ?? COIL, rate: f.countered ? 34 : 13 };
    case 'ultcast': return { pose: CAST[`${f.id}.ult`][0], rate: 9 };
    case 'rush': {
      const q: Pose = { ...COIL }, w = clock * 34, s = Math.sin(w);
      q.spine = [44, -14, 0]; q.head = [-34, 22, 0]; q.thighL = [-40 - 52 * s, 0, 4]; q.shinL = [62, 0, 0]; q.thighR = [-40 + 52 * s, 0, -4]; q.shinR = [62, 0, 0]; q.y = -0.2;
      return { pose: q, rate: 30 };
    }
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
