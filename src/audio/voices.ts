import type { FighterId } from '../sim/types';

export type Material = 'glass' | 'bow' | 'tube' | 'brass' | 'wood' | 'iron' | 'lamp' | 'chalk' | 'steel' | 'palm' | 'fist' | 'motor' | 'slate';
/** the sound of each character at close range: what the tool is made of, how it cuts the air (Hz and seconds), the size of the breath */
export const STRIKE_VOICE: Record<FighterId, { of: Material; air: number; long: number; breath: number }> = {
  gupta: { of: 'fist', air: 1300, long: 0.11, breath: 1 },
  newton: { of: 'glass', air: 1500, long: 0.12, breath: 0.96 },
  einstein: { of: 'bow', air: 2100, long: 0.13, breath: 0.98 },
  galileo: { of: 'tube', air: 1000, long: 0.15, breath: 0.92 },
  raman: { of: 'brass', air: 1900, long: 0.09, breath: 1.02 },
  archimedes: { of: 'wood', air: 760, long: 0.17, breath: 0.86 },
  curie: { of: 'iron', air: 820, long: 0.18, breath: 1.2 },
  tesla: { of: 'lamp', air: 1700, long: 0.1, breath: 0.97 },
  noether: { of: 'chalk', air: 2300, long: 0.09, breath: 1.16 },
  aryabhata: { of: 'wood', air: 1500, long: 0.12, breath: 1.04 },
  bhaskara: { of: 'wood', air: 900, long: 0.14, breath: 0.9 },
  sushruta: { of: 'steel', air: 2400, long: 0.08, breath: 0.9 },
  patanjali: { of: 'palm', air: 620, long: 0.2, breath: 0.84 },
  hawking: { of: 'motor', air: 540, long: 0.2, breath: 0 },
  ramanujan: { of: 'slate', air: 1450, long: 0.12, breath: 1 },
  ravan: { of: 'iron', air: 700, long: 0.2, breath: 0.74 },
};
