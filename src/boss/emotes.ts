import type { Pose, Target } from '../render/poses';

/** What the final boss does after every critical hit. A new one each time until all have been seen. Never cruel, always vain: it is his weakness. */
export const EMOTES: readonly { name: string; line: string; /** what he says while he still looks like a man */ man?: string }[] = [
  { name: 'Ten laughs', line: 'All ten of us saw that coming.', man: 'And that was only one of me.' },
  { name: 'Applause', line: 'For you: twenty hands, no meaning.', man: 'Two hands are enough for you.' },
  { name: 'Again', line: 'Try that again. I am still learning you.' },
  { name: 'Meditation', line: 'I shall meditate until you improve.' },
  { name: 'A little music', line: 'I composed this while you were falling.' },
  { name: 'Dust', line: 'Was that your best training data?' },
  { name: 'Lanka, look', line: 'Lanka! Did everybody see that?' },
  { name: 'The bow', line: 'Thank you. You may give up now.' },
];
export const emote = (n: number) => EMOTES[n % EMOTES.length];

const UP: Pose = { thighL: [-6, 0, 10], shinL: [6, 0, 0], thighR: [5, 0, -10], shinR: [8, 0, 0], y: -0.012 };
const SEAT: Pose = { thighL: [-74, 0, 52], shinL: [128, 0, -58], footL: [30, 0, 0], thighR: [-78, 0, -52], shinR: [128, 0, 58], footR: [30, 0, 0] };

export function flexPose(n: number, t: number): Target {
  const s = Math.sin, w = (r: number) => s(t * r);
  switch (n % EMOTES.length) {
    case 0: { const j = w(27) * 4; return { rate: 16, pose: { ...UP, spine: [-10 + j * 0.4, 0, 0], chest: [-14 + j, 0, 0], neck: [-8, 0, 0], head: [-20 + j, 0, 0], armR: [-24, 0, -72], foreR: [-66 + j, 0, 0], handR: [-30, 0, 0], armL: [-24, 0, 72], foreL: [-66 + j, 0, 0], handL: [-30, 0, 0] } }; }
    case 1: { const o = Math.max(0, w(11)) * 34; return { rate: 26, pose: { ...UP, hips: [0, -14, 0], spine: [2, 0, 0], head: [8, 0, 10], armR: [-52, 0, -8 - o], foreR: [-80, 42 - o * 0.6, 0], armL: [-52, 0, 8 + o], foreL: [-80, -42 + o * 0.6, 0] } }; }
    case 2: { const c = 0.5 + 0.5 * w(12); return { rate: 22, pose: { ...UP, hips: [0, -30, 0], chest: [-4, -10, 0], neck: [0, 14, 0], head: [10, 16, -10], armL: [-82, 0, 6], foreL: [-14 - c * 58, 0, 0], handL: [-30 + c * 40, 0, 0], armR: [16, 0, -34], foreR: [-70, 0, 40] } }; }
    case 3: return { rate: 11, pose: { ...SEAT, spine: [-2, 0, 0], chest: [-2, 0, 0], head: [6, 0, 0], armR: [-26, 0, -30], foreR: [-34, 0, 0], handR: [50, 0, 0], armL: [-26, 0, 30], foreL: [-34, 0, 0], handL: [50, 0, 0], y: 0.12 + w(4) * 0.05 } };
    case 4: return { rate: 24, pose: { ...UP, spine: [4, w(6) * 5, 0], chest: [2, 0, w(6) * 4], head: [12, -14, w(6) * 8], armL: [-66, 0, 44], foreL: [-62, 0, 0], handL: [w(17) * 24, 0, 0], armR: [-34, 0, -14], foreR: [-84 + w(17) * 14, 46, 0], handR: [w(17) * 30, 0, 0] } };
    case 5: { const b = w(20) * 14; return { rate: 24, pose: { ...UP, hips: [0, -18, 0], chest: [0, -8, 4], head: [6, 34, 6], armR: [-64, 38, 14], foreR: [-112 + b, 0, 26], handR: [b, 0, 0], armL: [6, 0, 18], foreL: [-34, 0, 0] } }; }
    case 6: return { rate: 13, pose: { ...UP, hips: [0, t < 1.55 ? 158 : 0, 0], spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-12, w(5) * 18, 0], armR: [-128, 0, -52], foreR: [-22, 0, 0], armL: [-128, 0, 52], foreL: [-22, 0, 0], handR: [w(14) * 20, 0, 0], handL: [-w(14) * 20, 0, 0] } };
    default: return { rate: 11, pose: t < 1.35 ? { ...UP, spine: [34, 0, 0], chest: [16, 0, 0], neck: [8, 0, 0], head: [16, 0, 0], armR: [-44, 30, 0], foreR: [-96, 40, 0], armL: [34, 0, 62], foreL: [-14, 0, 0], thighL: [-30, 0, 8], shinL: [34, 0, 0], y: -0.05 } : { ...UP, spine: [-6, 0, 0], head: [-8, 0, 0], armR: [-30, 0, -40], armL: [-30, 0, 40] } };
  }
}
