import type { FighterId, Law } from './types';

export const DT = 1 / 60;
export const WALL = 7.4;
export const ROUND_TIME = 60;
export const G = 22;

export interface LawMove { cost: number; windup: number; recover: number; dmg: number }

export const MOVES: Record<FighterId, Record<Law, LawMove>> = {
  gupta: {
    force: { cost: 28, windup: 0.74, recover: 0.42, dmg: 16 },
    field: { cost: 35, windup: 0.82, recover: 0.5, dmg: 17 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 4 },
  },
  newton: {
    force: { cost: 30, windup: 0.78, recover: 0.42, dmg: 9.5 },
    field: { cost: 35, windup: 0.85, recover: 0.5, dmg: 16 },
    frame: { cost: 28, windup: 0.72, recover: 0.4, dmg: 6 },
  },
  einstein: {
    force: { cost: 30, windup: 0.75, recover: 0.45, dmg: 5 },
    field: { cost: 35, windup: 0.85, recover: 0.5, dmg: 14 },
    frame: { cost: 28, windup: 0.74, recover: 0.3, dmg: 6 },
  },
  galileo: {
    force: { cost: 28, windup: 0.74, recover: 0.4, dmg: 11.5 },
    field: { cost: 35, windup: 0.85, recover: 0.5, dmg: 10.5 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 7 },
  },
  raman: {
    force: { cost: 28, windup: 0.72, recover: 0.42, dmg: 8 },
    field: { cost: 35, windup: 0.8, recover: 0.5, dmg: 19 },
    frame: { cost: 28, windup: 0.7, recover: 0.3, dmg: 7 },
  },
  archimedes: {
    force: { cost: 28, windup: 0.75, recover: 0.44, dmg: 23 },
    field: { cost: 33, windup: 0.82, recover: 0.45, dmg: 23 },
    frame: { cost: 26, windup: 0.72, recover: 0.35, dmg: 9 },
  },
  curie: {
    force: { cost: 28, windup: 0.75, recover: 0.42, dmg: 15 },
    field: { cost: 35, windup: 0.8, recover: 0.45, dmg: 24 },
    frame: { cost: 26, windup: 0.72, recover: 0.35, dmg: 6 },
  },
  tesla: {
    force: { cost: 30, windup: 0.74, recover: 0.42, dmg: 10 },
    field: { cost: 35, windup: 0.82, recover: 0.6, dmg: 21 },
    frame: { cost: 28, windup: 0.72, recover: 1.15, dmg: 6 },
  },
  noether: {
    force: { cost: 30, windup: 0.8, recover: 0.4, dmg: 9.5 },
    field: { cost: 35, windup: 0.85, recover: 0.5, dmg: 12 },
    frame: { cost: 28, windup: 0.72, recover: 0.3, dmg: 8 },
  },
  aryabhata: {
    force: { cost: 28, windup: 0.74, recover: 0.42, dmg: 20 },
    field: { cost: 35, windup: 0.82, recover: 0.5, dmg: 20 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 7 },
  },
  bhaskara: {
    force: { cost: 28, windup: 0.75, recover: 0.42, dmg: 16 },
    field: { cost: 35, windup: 0.84, recover: 0.5, dmg: 16 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 7 },
  },
  sushruta: {
    force: { cost: 28, windup: 0.72, recover: 0.3, dmg: 9 },
    field: { cost: 35, windup: 0.8, recover: 0.45, dmg: 17 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 7 },
  },
  patanjali: {
    force: { cost: 28, windup: 0.74, recover: 0.42, dmg: 9 },
    field: { cost: 35, windup: 0.82, recover: 0.5, dmg: 21 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 7 },
  },
  hawking: {
    force: { cost: 28, windup: 0.74, recover: 0.42, dmg: 13 },
    field: { cost: 35, windup: 0.82, recover: 0.5, dmg: 14 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 7 },
  },
  ramanujan: {
    force: { cost: 28, windup: 0.74, recover: 0.42, dmg: 17 },
    field: { cost: 35, windup: 0.82, recover: 0.5, dmg: 17 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 7 },
  },
  ravan: {
    force: { cost: 28, windup: 0.74, recover: 0.42, dmg: 17 },
    field: { cost: 35, windup: 0.84, recover: 0.5, dmg: 18 },
    frame: { cost: 28, windup: 0.72, recover: 0.35, dmg: 7 },
  },
};

/** Galileo: a pendulum's period depends on its length, never on how wide it swings. */
export const PENDULUM_T = 0.84;
/** Raman: distance between two still points of the standing wave. */
export const NODE_GAP = 2.4;
export const LEVER_REACH = 5.4;
/** Tesla: when each resonance pulse lands, and what it does if the tap was in time. */
export const PULSES = [{ t: 0.14, dmg: 5 }, { t: 0.54, dmg: 8 }, { t: 0.94, dmg: 13 }] as const;

/** Aryabhata: half a wave of his sine table, in metres. The arrow bites hardest halfway along. */
export const SINE_SPAN = 8;
/** Aryabhata: radius of the full shadow and of the half shadow around it. */
export const UMBRA = 0.8, PENUMBRA = 2.3;
/** Bhaskara: launch speed and slowing of the wheel that was meant to turn for ever. */
export const WHEEL_V = 19, WHEEL_DRAG = 14;
/** Bhaskara: the bees of the Lilavati leave in these groups, out of 15. */
export const BEES = [3, 5, 6, 1] as const;
/** Patanjali: how many sound rings, how fast and how far they travel. */
export const OM = { rings: 3, gap: 0.26, speed: 10.5, reach: 5.4 } as const;

/** Hawking: the horizon waits `warn` seconds, then its radius grows by `grow` a second and never shrinks; it strikes at `strike`, `reach` metres to each side of its centre. */
export const HORIZON = { warn: 0.3, first: 0.5, grow: 3.2, max: 2.6, pull: 3.2, strike: 0.95, reach: 1.7 } as const;
/** Hawking: a black hole shines more brightly the smaller it gets. Seconds of its bursts, and each one's share. */
export const BURSTS = [[0.45, 1], [0.82, 2], [1.08, 3], [1.27, 4], [1.42, 5]] as const;
/** Ramanujan: each term is half of the one before; `gap` seconds between them. All of them together would come to exactly one. */
export const SERIES = { terms: 4, gap: 0.14, speed: 17 } as const;
/** Ramanujan: 1729 is a sum of two cubes in two ways. First the middle is struck, then the ring around it. */
export const TAXICAB = { first: 0.66, second: 1, inner: 1.05, outer: 2.6 } as const;
/** Ramanujan: 1 / (1 + 1 / (1 + …)), the golden ratio, and how long it lasts. */
export const FRACTION = { ratio: 0.618, time: 3 } as const;
/** Ramanujan: the shares of the lost notebook's pages: halves of halves, and the rest at once. */
export const PAGES = [1 / 2, 1 / 4, 1 / 8, 1 / 16, 1 / 16] as const;

/** Ravan: the crescent sharpens for `edge` seconds; the mountain rises `rise` seconds after its warning, `half` metres to each side; Maya takes the laws away for `mute`. */
export const RAVAN = { edge: 0.36, rise: 0.55, half: 1.5, mute: 1.8, heads: 10 } as const;
/** As the final boss, in solo only (see boss.ts): health he rises with, seconds nothing can touch him then, how much faster his energy returns, damage that counts as a critical hit, seconds he shows off after one, damage taken while he does and, thanks to his boon, otherwise, and the seals on his nectar. */
export const BOSS = { hp: 45, safe: 1.3, energy: 1.5, boon: 0.64, crit: 9, flex: 2, pride: 2.4, seals: 3 } as const;
/** Ravan drops his human shape at `at` health; the boss cannot fall below `floor` before he has, and waits at most `wait` seconds for the player's own attacks to end. As the boss that is a scene of `scene` seconds (`again` in later rounds), and from then on his laws come in numbers: each blade and each peak has this share of the power. */
export const FORM = { at: 50, floor: 40, wait: 1, scene: 3.2, again: 1.7, push: 9, blade: 0.62, blades: 0.32, peak: 0.7, peaks: 0.3, step: 3.1 } as const;
/** The boss's grip: seconds he reaches visibly, how fast and long he lunges, how high he lifts, how many buttons free you as a man and as Dashanan, how long you have, what a wrong one costs, the throw, and seconds until he may try again. */
export const GRIP = { windup: 0.6, speed: 15, lunge: 0.3, near: 1.2, lift: 1.3, keys: [4, 5], time: [4.2, 4], slip: 0.25, dmg: 19, kb: 19, open: 1.3, first: 5, every: 9 } as const;
/** The boss as a giant: when he has grown, when he stomps, when it is over; the wave in the floor, how much of a blow his skin lets through, how long he is open afterwards, and seconds until he may do it again. */
export const GIANT = { grow: 0.8, stomps: [1.3, 2.15], end: 2.9, dmg: 13, skin: 0.45, open: 0.7, speed: 10.5, reach: 9.6, high: 0.5, first: 0.8, every: 10 } as const;
/** Gupta Ji: when each look of the binary search halves what is left, and when it strikes. */
export const SEARCH = { looks: [0.2, 0.38, 0.56], strike: 0.84 } as const;
/**
 * Gupta Ji: seconds of protection, how much faster he moves, and how the butterfly dives: `dives` times at most, `gap` seconds apart, each announced `warn` seconds ahead. It flies `out` and `back` in that many seconds.
 * It leaves a rival who is down or reeling alone, and gives them `grace` seconds on their feet before the next dive. The dives share `power` of an ultimate: the shield is worth the rest.
 */
export const VERBOX = { time: 4, speed: 1.4, dives: 4, first: 0.7, gap: 0.9, warn: 0.45, grace: 0.6, stun: 0.25, jump: 1, power: 0.5, reach: 9, out: 0.25, back: 0.3 } as const;

/** How the CPU plays each scientist: `zone` 0 brawls … 1 keeps away; each law lists the range where it shines. */
export const BRAIN: Record<FighterId, { zone: number } & Record<Law, [number, number]>> = {
  gupta: { zone: 0.5, force: [1.5, 9], field: [0, 9], frame: [0, 7] },
  newton: { zone: 0, force: [2.5, 9], field: [0, 9], frame: [0, 6] },
  einstein: { zone: 1, force: [0, 9], field: [0, 9], frame: [0, 5] },
  galileo: { zone: 0.4, force: [0, 9], field: [0, 9], frame: [2, 7] },
  raman: { zone: 0.6, force: [1.5, 9], field: [0, 9], frame: [0, 6] },
  archimedes: { zone: 0.3, force: [1.8, 5.4], field: [0, 9], frame: [0, 7] },
  curie: { zone: 0.5, force: [0, 9], field: [0, 9], frame: [0, 7] },
  tesla: { zone: 0.1, force: [0, 7], field: [0, 4.6], frame: [0, 5] },
  noether: { zone: 0.4, force: [0, 9], field: [0, 9], frame: [0, 7] },
  aryabhata: { zone: 0.6, force: [2, 6.5], field: [0, 9], frame: [0, 7] },
  bhaskara: { zone: 0.3, force: [0, 5.5], field: [0, 9], frame: [0, 7] },
  sushruta: { zone: 0.1, force: [2, 8], field: [0, 4], frame: [0, 7] },
  patanjali: { zone: 0.6, force: [0, 9], field: [0, 5], frame: [0, 7] },
  hawking: { zone: 0.7, force: [0, 9], field: [0, 9], frame: [0, 7] },
  ramanujan: { zone: 0.6, force: [0, 9], field: [0, 9], frame: [0, 7] },
  ravan: { zone: 0.35, force: [2.5, 9], field: [0, 9], frame: [0, 7] },
};

/** windup, active, total, damage, reach, knockback */
export interface Strike { hit: number; end: number; dmg: number; reach: number; kb: number }
/**
 * Three blows in a row, in each character's own rhythm: `hit` and `end` in seconds, reach in metres, `kb` is the push.
 * Different, not better: check the balance after a change. What they hold, and why, is in `STRIKE_TEXT` in meta/strikes.ts.
 */
export const STRIKES: Record<FighterId, readonly [Strike, Strike, Strike]> = {
  gupta: [{ hit: 0.1, end: 0.26, dmg: 4, reach: 1.45, kb: 1.6 }, { hit: 0.1, end: 0.28, dmg: 4, reach: 1.5, kb: 1.8 }, { hit: 0.18, end: 0.5, dmg: 7, reach: 1.65, kb: 8.5 }],
  newton: [{ hit: 0.1, end: 0.26, dmg: 4, reach: 1.45, kb: 1.6 }, { hit: 0.1, end: 0.28, dmg: 4, reach: 1.5, kb: 1.8 }, { hit: 0.18, end: 0.5, dmg: 7, reach: 1.65, kb: 8.5 }],
  einstein: [{ hit: 0.1, end: 0.27, dmg: 4, reach: 1.55, kb: 1.5 }, { hit: 0.1, end: 0.29, dmg: 4, reach: 1.6, kb: 1.6 }, { hit: 0.19, end: 0.51, dmg: 7, reach: 1.75, kb: 7.5 }],
  galileo: [{ hit: 0.1, end: 0.27, dmg: 4, reach: 1.55, kb: 1.8 }, { hit: 0.1, end: 0.29, dmg: 4, reach: 1.6, kb: 2 }, { hit: 0.19, end: 0.52, dmg: 8, reach: 1.8, kb: 9 }],
  raman: [{ hit: 0.1, end: 0.25, dmg: 4, reach: 1.4, kb: 1.4 }, { hit: 0.09, end: 0.26, dmg: 4, reach: 1.4, kb: 1.5 }, { hit: 0.16, end: 0.46, dmg: 6, reach: 1.55, kb: 7 }],
  archimedes: [{ hit: 0.1, end: 0.27, dmg: 4, reach: 1.6, kb: 2 }, { hit: 0.1, end: 0.29, dmg: 4, reach: 1.6, kb: 2.2 }, { hit: 0.2, end: 0.53, dmg: 8, reach: 1.75, kb: 10 }],
  curie: [{ hit: 0.1, end: 0.28, dmg: 4, reach: 1.65, kb: 1.7 }, { hit: 0.11, end: 0.3, dmg: 4, reach: 1.65, kb: 1.9 }, { hit: 0.2, end: 0.53, dmg: 7, reach: 1.85, kb: 8.5 }],
  tesla: [{ hit: 0.1, end: 0.25, dmg: 3, reach: 1.45, kb: 1.4 }, { hit: 0.09, end: 0.26, dmg: 4, reach: 1.45, kb: 1.5 }, { hit: 0.17, end: 0.48, dmg: 8, reach: 1.65, kb: 9 }],
  noether: [{ hit: 0.1, end: 0.26, dmg: 4, reach: 1.45, kb: 1.6 }, { hit: 0.1, end: 0.27, dmg: 4, reach: 1.45, kb: 1.6 }, { hit: 0.17, end: 0.49, dmg: 6, reach: 1.6, kb: 8 }],
  aryabhata: [{ hit: 0.1, end: 0.26, dmg: 4, reach: 1.5, kb: 1.6 }, { hit: 0.1, end: 0.28, dmg: 4, reach: 1.55, kb: 1.7 }, { hit: 0.18, end: 0.49, dmg: 7, reach: 1.75, kb: 8.5 }],
  bhaskara: [{ hit: 0.1, end: 0.27, dmg: 4, reach: 1.45, kb: 2 }, { hit: 0.11, end: 0.29, dmg: 4, reach: 1.45, kb: 2.2 }, { hit: 0.19, end: 0.52, dmg: 7, reach: 1.6, kb: 10 }],
  sushruta: [{ hit: 0.1, end: 0.26, dmg: 4, reach: 1.4, kb: 1.3 }, { hit: 0.1, end: 0.27, dmg: 4, reach: 1.4, kb: 1.4 }, { hit: 0.17, end: 0.48, dmg: 4, reach: 1.5, kb: 6 }],
  patanjali: [{ hit: 0.1, end: 0.26, dmg: 3, reach: 1.5, kb: 2.2 }, { hit: 0.1, end: 0.28, dmg: 4, reach: 1.55, kb: 2.4 }, { hit: 0.18, end: 0.5, dmg: 6, reach: 1.7, kb: 11 }],
  hawking: [{ hit: 0.1, end: 0.27, dmg: 4, reach: 1.5, kb: 2.2 }, { hit: 0.1, end: 0.28, dmg: 4, reach: 1.5, kb: 2 }, { hit: 0.18, end: 0.5, dmg: 7, reach: 1.7, kb: 9.5 }],
  ramanujan: [{ hit: 0.1, end: 0.26, dmg: 4, reach: 1.45, kb: 1.6 }, { hit: 0.1, end: 0.28, dmg: 4, reach: 1.5, kb: 1.7 }, { hit: 0.18, end: 0.49, dmg: 6, reach: 1.65, kb: 8 }],
  ravan: [{ hit: 0.1, end: 0.26, dmg: 4, reach: 1.45, kb: 1.6 }, { hit: 0.1, end: 0.28, dmg: 4, reach: 1.5, kb: 1.8 }, { hit: 0.18, end: 0.5, dmg: 7, reach: 1.65, kb: 8.5 }],
};

export const SPEED: Record<FighterId, number> = { gupta: 5.1, newton: 5.4, einstein: 5.0, galileo: 5.2, raman: 5.5, archimedes: 4.9, curie: 4.9, tesla: 5.3, noether: 5.0, aryabhata: 5.3, bhaskara: 5.0, sushruta: 5.2, patanjali: 4.8, hawking: 5.3, ramanujan: 5.0, ravan: 4.9 };
export const PARRY_WINDOW = 0.17;
export const COUNTER_POWER = 1.45;
export const COUNTER_WINDUP = 0.3;
/** the same for everybody: later scientists are harder to master, not stronger */
export const ULT_DMG = 34;
export const ULT_WINDUP = 0.65;
/** the whole world holds its breath for the ultimate's close-up */
export const ULT_CINEMATIC = 1.05;
/** the special move: once per match, only at half health or below, the same strength for everybody */
/** What can be used only once waits this long for its moment, so that a press while being hit is not lost. Everything else waits 0.18 s. */
export const PATIENCE = 1.1;
export const SPECIAL_HP = 50, SPECIAL_DMG = 24, SPECIAL_WINDUP = 0.42, SPECIAL_FREEZE = 0.35, SPECIAL_SPEED = 18, SPECIAL_REACH = 0.36;
/** the teammate: called once per match, at any health. They run in for `run` seconds at most; a guard pays only for a block, and a miss is lost. Their film deals less than one's own special. */
export const ASSIST = { call: 0.34, speed: 15, run: 0.8, from: 2.6, dmg: 14, guarded: 20 } as const;
/** seconds before a round starts, and before the first one when the two have something to say */
export const INTRO = { round: 1.9, talk: 4.7, each: 2 } as const;
/** what a home ground does for its owner, see home.ts */
export const HOME = { first: 9, every: 15, warn: 1.15, wide: 0.8, dmg: 6, x: 2.6, reach: 0.75, hold: 0.45, open: 5, heal: 7, energy: 35, ult: 14, slow: 1.5 } as const;
/** length of the cutscene. Part of the sim, so two linked computers stay in step through it */
export const SCENE_TIME = 4.4;
/** seconds before a cutscene for whoever has something to say first; the scene's clock starts below zero */
export const PRELUDE: Partial<Record<FighterId, number>> = { hawking: 2.6 };
/** Whoever has a prelude goes straight into the film when the button is pressed, with no dash that can miss. So it hurts less than SPECIAL_DMG, and less again when the rival was holding guard at that moment. */
export const PRELUDE_DMG = 18, PRELUDE_GUARDED = 10;
/** in Hawking's film: when he comes down on the rival with the beginning of everything */
export const SLAM = 3.62;
/** fighters cannot drift further apart than this, which keeps both readable on a phone */
export const MAX_SEP = 9.4;
