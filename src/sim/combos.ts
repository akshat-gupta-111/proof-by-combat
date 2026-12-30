import type { FighterId, Law } from './types';

/**
 * Combos: patterns of the four attack buttons, the same six for everybody, so a new scientist gets them automatically.
 * Every pattern starts with a strike that lands, and goes on only while each blow lands. That keeps the laws what they were:
 * from a distance, or against a guard, a law button is still a law with its windup and its answer.
 */
export type Btn = 'strike' | Law;
export type ComboId = 'impulse' | 'escape' | 'slow' | 'orbit' | 'induct' | 'unify' | 'tidal' | 'paradox' | 'partition' | 'nested';
export interface Combo { id: ComboId; keys: readonly Btn[]; cost: number; dmg: number; /** only this one can do it */ who?: FighterId }

export const COMBOS: readonly Combo[] = [
  { id: 'impulse', keys: ['strike', 'strike', 'force', 'force'], cost: 25, dmg: 7 },
  { id: 'escape', keys: ['strike', 'strike', 'field', 'field'], cost: 25, dmg: 7 },
  { id: 'slow', keys: ['strike', 'strike', 'frame', 'frame'], cost: 25, dmg: 4 },
  { id: 'orbit', keys: ['strike', 'force', 'field', 'force'], cost: 25, dmg: 7 },
  { id: 'induct', keys: ['strike', 'field', 'frame', 'field'], cost: 20, dmg: 5 },
  { id: 'unify', keys: ['strike', 'force', 'field', 'frame'], cost: 35, dmg: 11 },
];
/** combos of one scientist only, on top of the six */
export const OWN: readonly Combo[] = [
  { id: 'tidal', who: 'hawking', keys: ['strike', 'frame', 'field', 'force'], cost: 30, dmg: 9 },
  { id: 'paradox', who: 'hawking', keys: ['strike', 'strike', 'field', 'frame'], cost: 25, dmg: 5 },
  { id: 'partition', who: 'ramanujan', keys: ['strike', 'force', 'frame', 'field'], cost: 30, dmg: 7 },
  { id: 'nested', who: 'ramanujan', keys: ['strike', 'strike', 'frame', 'force'], cost: 25, dmg: 6 },
];
export const ALL: readonly Combo[] = [...COMBOS, ...OWN];
const LISTS = new Map<FighterId, readonly Combo[]>();
export function combosOf(id: FighterId): readonly Combo[] { let l = LISTS.get(id); if (!l) LISTS.set(id, (l = ALL.filter((c) => !c.who || c.who === id))); return l; }
/** what the last button does beyond the blow: seconds of weaker blows, ultimate charge taken, energy that comes back */
export const OWN_DO = { weaker: 3, charge: 20, back: 40 } as const;
/**
 * Seconds: `window` to press the next button after a blow has landed, `stun` how long that blow holds the rival, `hit` and `end` of a middle blow.
 * A middle blow ends later than its stun runs out for a fresh strike, so one combo can never lead into another without a gap.
 */
export const LINK = { window: 0.45, stun: 0.45, hit: 0.1, end: 0.48, last: 0.16, lastEnd: 0.55, reach: 2.3, dmg: 3 } as const;

const starts = (c: Combo, chain: readonly Btn[]): boolean => chain.length <= c.keys.length && chain.every((k, i) => c.keys[i] === k);
/** the combos that the buttons pressed so far can still become */
export const open = (chain: readonly Btn[], id: FighterId): Combo[] => (chain.length ? combosOf(id).filter((c) => c.keys.length > chain.length && starts(c, chain)) : []);
export const done = (chain: readonly Btn[], id: FighterId): Combo | null => combosOf(id).find((c) => c.keys.length === chain.length && starts(c, chain)) ?? null;
