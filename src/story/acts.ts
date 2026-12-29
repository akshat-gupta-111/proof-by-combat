import { IDLE, LOTUS, POCKET, SEATED, type Pose, type Target } from '../render/poses';
import type { BoneName } from '../render/model';
import type { FighterId } from '../sim/types';
import type { Act } from './scenes';

/** How somebody stands and moves in a story scene, when nobody is fighting. Angles as in poses.ts: right arm near the camera. */
const STAND: Pose = { hips: [0, -8, 0], spine: [0, 0, 0], chest: [-2, -8, 0], neck: [1, 4, 0], head: [2, 4, 0], armR: [4, 0, -9], foreR: [-16, 0, 0], armL: [2, 0, 9], foreL: [-14, 0, 0], thighL: [-6, 0, 5], shinL: [6, 0, 0], footL: [0, 6, 0], thighR: [4, 0, -5], shinR: [4, 0, 0], footR: [-3, -8, 0], y: -0.008 };
/** the hand that acts is the right one, except for the Dev, whose right hand has other plans */
const swap = (p: Pose): Pose => { const o: Pose = { ...p }; for (const n of ['arm', 'fore', 'hand'] as const) for (const [a, b] of [['L', 'R'], ['R', 'L']]) { const r = p[`${n}${b}` as BoneName]; if (r) o[`${n}${a}` as BoneName] = [r[0], -r[1], -r[2]]; else delete o[`${n}${a}` as BoneName]; } return o; };

function arms(act: Act, c: number): Pose {
  const s = Math.sin(c * 2.6), q = Math.sin(c * 5.3);
  switch (act) {
    case 'think': return { armR: [-46, 0, 12], foreR: [-126 + s * 2, 0, 0], handR: [-10, 0, 0], armL: [-26, 0, 0], foreL: [-88, -38, 0], spine: [3, 0, 0], head: [9 + s * 2, 6, 3] };
    case 'point': return { armR: [-86 + s * 2, 0, -6], foreR: [-6, 0, 0], armL: [14, 0, 14], foreL: [-40, 0, 0], chest: [0, 14, 0], head: [-2, 0, 0], thighL: [-18, 0, 5], shinL: [14, 0, 0], y: -0.03 };
    case 'up': return { armR: [-136 + s * 2, 0, -12], foreR: [-12, 0, 0], spine: [-5, 0, 0], chest: [-6, 6, 0], neck: [-8, 0, 0], head: [-18, 0, 0] };
    case 'look': return { spine: [-2, 0, 0], neck: [-5, 0, 0], head: [-10 + s * 2, 4, s * 2], armR: [10, 0, -10], foreR: [-22, 0, 0] };
    case 'read': return { armR: [-40, 0, 4], foreR: [-78, 16, 0], armL: [-40, 0, -4], foreL: [-78, -16, 0], neck: [6, 0, 0], head: [16 + s * 2, s * 5, 0] };
    case 'write': return { armR: [-62 + q * 3, q * 5, -4], foreR: [-46 + Math.cos(c * 5.3) * 7, 0, 0], handR: [q * 6, 0, 0], armL: [-20, 0, 10], foreL: [-70, 0, 0], spine: [6, 0, 0], head: [8, 4, 0] };
    case 'offer': return { armR: [-56 + s * 3, 0, -10], foreR: [-34, 0, 0], armL: [-50 + s * 3, 0, 12], foreL: [-38, 0, 0], spine: [6, 0, 0], head: [5, 0, 0] };
    case 'explain': return { armR: [-44 + s * 12, 0, -14], foreR: [-66 + Math.sin(c * 3.7) * 18, 0, 0], armL: [-34 - s * 10, 0, 14], foreL: [-72 + q * 8, 0, 0], chest: [-2, s * 8, 0], head: [2 + q * 2, s * 6, 0] };
    case 'stir': return { armR: [-44 + Math.cos(c * 3.4) * 14, Math.sin(c * 3.4) * 14, -4], foreR: [-36, 0, 0], armL: [-40 + Math.cos(c * 3.4) * 14, Math.sin(c * 3.4) * 14, 4], foreL: [-42, 0, 0], spine: [16, Math.sin(c * 3.4) * 6, 0], head: [12, 0, 0] };
    case 'bow': { const k = 0.5 - 0.5 * Math.cos(Math.min(c, 2.6) * 2.4); return { spine: [4 + 20 * k, 0, 0], chest: [2 + 8 * k, 0, 0], head: [6 + 14 * k, 0, 0], armR: [-6, 0, 4], foreR: [-46, 26, 0], armL: [2, 0, 6], foreL: [-12, 0, 0] }; }
    case 'still': return { chest: [-3 + Math.sin(c * 1.4) * 1.5, -4, 0], head: [6, 0, 0], armR: [2, 0, -6], foreR: [-8, 0, 0], armL: [2, 0, 6], foreL: [-8, 0, 0] };
    case 'refuse': return { armR: [-78 + s * 2, 0, -4], foreR: [-24, 0, 0], handR: [-58, 0, 0], armL: [8, 0, 12], foreL: [-28, 0, 0], spine: [-5, 0, 0], head: [0, Math.sin(c * 4.4) * 13, 0], thighR: [14, 0, -6], shinR: [12, 0, 0], y: -0.02 };
    case 'sad': return { spine: [9, 0, 0], chest: [6, 0, 0], neck: [10, 0, 0], head: [22 + s, 0, 0], armR: [-3, 0, -5], foreR: [-8, 0, 0], armL: [-3, 0, 5], foreL: [-8, 0, 0] };
    case 'cheer': return { armR: [-158 + q * 7, 0, -16], foreR: [-22 - q * 10, 0, 0], armL: [-20, 0, 18], foreL: [-84, 0, 0], spine: [-5, 0, 0], head: [-10, 0, 0], y: Math.abs(Math.sin(c * 4.5)) * 0.05 };
    case 'kneel': return { thighR: [-4, 0, -6], shinR: [92, 0, 0], footR: [36, 0, 0], thighL: [-88, 0, 6], shinL: [90, 0, 0], footL: [0, 0, 0], y: -0.47, spine: [10, 0, 0], head: [20, 0, 0], armR: [-26, 0, 6], foreR: [-58, 20, 0], armL: [-26, 0, -4], foreL: [-58, -20, 0] };
    case 'hold': return { armR: [-64 + s * 3, 0, -8], foreR: [-34, 0, 0], handR: [-12, 0, 0], armL: [4, 0, 9], foreL: [-20, 0, 0], head: [4, 6, 0], chest: [-2, 8, 0] };
  }
}
const CHAIR: Partial<Record<Act, (c: number) => Pose>> = {
  think: () => ({ head: [-6, -4, 10], tilt: 5 }), point: () => ({ turn: 16, head: [2, 8, 6] }), up: () => ({ tilt: 13, head: [-14, 0, 6], neck: [-6, 0, 3] }), look: (c) => ({ tilt: 8, head: [-10, Math.sin(c * 1.2) * 8, 6], neck: [-4, 0, 3] }),
  offer: () => ({ turn: 12, tilt: -3 }), explain: (c) => ({ turn: Math.sin(c * 1.1) * 10, head: [2, Math.sin(c * 1.7) * 6, 7] }), refuse: () => ({ turn: -22, head: [4, 12, 8] }), sad: () => ({ head: [16, 0, 9], neck: [8, 0, 5] }),
  cheer: (c) => ({ turn: Math.min(c, 1.9) * 189, tilt: 6, head: [-4, 0, 6] }), bow: () => ({ tilt: -6, head: [12, 0, 7] }), read: () => ({ head: [9, -10, 7] }),
};
/** `clock` counts from the start of the act; without an act somebody simply stands and breathes */
export function actPose(id: FighterId, act: Act | null, clock: number): Target {
  const b = Math.sin(clock * 1.9), a = act ? arms(act, clock) : {}, up = id === 'gupta' ? { ...swap(a), ...POCKET() } : a, pose: Pose = { ...STAND, ...up };
  pose.y = (pose.y ?? 0) + b * 0.006; pose.chest = [(pose.chest?.[0] ?? 0) + b * 1.4, pose.chest?.[1] ?? 0, 0];
  if (id === 'patanjali') Object.assign(pose, LOTUS, { hips: [0, 0, b * 1.2], y: (IDLE.patanjali.y ?? -0.4) + b * 0.012 });
  // he speaks through his screen: a turn of the chair, a tilt and the eyes do what hands do for the others
  if (id === 'hawking') return { pose: { ...SEATED(), spine: [-3, 0, 0], chest: [2 + b * 1.2, -3, 3], neck: [4, 0, 6], head: [5, 4 + b * 2, 9], ...(act ? CHAIR[act]?.(clock) : {}) }, rate: 6 };
  return { pose, rate: 8 };
}
