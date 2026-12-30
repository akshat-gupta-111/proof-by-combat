import { COMBO_INFO } from '../meta/combos';
import { ALL, type ComboId } from '../sim/combos';
import type { Fight } from '../sim/fight';
import type { FighterId, Side } from '../sim/types';
import type { Vfx } from '../render/vfx';

const F = [0xffffff, 0xffb080, 0xff5a36], B = [0xffffff, 0xd8b8ff, 0xa66bff], S = [0xffffff, 0xa8fff4, 0x16cdb8], GOLD = '#ffc531';
/** the formulas to draw before the match, so that the first combo does not stutter */
export const comboFormulas = (ids: readonly FighterId[]): [string, string][] => ALL.filter((c) => !c.who || ids.includes(c.who)).map((c) => [COMBO_INFO[c.id].formula, GOLD]);

/** what the end of each combo looks like; reads the fight, never changes it */
export function comboBurst(v: Vfx, f: Fight, e: { side: Side; id: ComboId; x: number }): void {
  const p = f.fighters[e.side], d = p.face, x = e.x; v.formula(COMBO_INFO[e.id].formula, GOLD, p.x * 0.35, 2.7, 4);
  switch (e.id) {
    case 'impulse': v.sparks(x, 1.2, 26, 13, F, d); v.ring(x, 1.2, 3.2, 0xff8a5a, { face: true }); v.dust(x, 16, 8); break;
    case 'escape': for (let i = 0; i < 3; i++) v.ring(x, i * 0.7, 2.6 - i * 0.6, 0xa66bff, { life: 0.4 + i * 0.12 }); v.sparks(x, 1.8, 22, 11, B); v.dust(x, 20, 7); v.crack(x, 3); break;
    case 'slow': for (let i = 0; i < 3; i++) v.ring(x, 1.2, 1.4 + i, 0x6ff0e0, { face: true, life: 0.5 + i * 0.25 }); v.charge(x, 1.2, S, 18); break;
    case 'orbit': v.ring(p.x, 1.2, 2.8, 0xff8a5a, { face: true, life: 0.5 }); v.ring(p.x, 0, 2.6, 0xa66bff, { life: 0.5 }); v.sparks(x, 1.3, 20, 10, F, -d); break;
    case 'induct': v.ring(p.x, 1.2, 2, 0xffe08a, { face: true, life: 0.45 }); v.charge(p.x, 1.2, [0xffffff, 0xffe08a, 0xa66bff], 26); v.sparks(x, 1.2, 14, 8, B, -d); break;
    case 'tidal': for (let i = 0; i < 4; i++) v.ring(x, 0.5 + i * 0.8, 1.5 - i * 0.28, i % 2 ? 0xffb060 : 0xa66bff, { life: 0.45 + i * 0.1 }); v.charge(p.x + d * 0.8, 1.2, [0xffffff, 0xffc88a, 0xa66bff], 30); v.sparks(x, 1.6, 20, 11, B, -d); break;
    case 'paradox': for (let i = 0; i < 3; i++) v.ring(x, 1.2, 2.6 - i * 0.7, i ? 0xffb060 : 0xa66bff, { face: true, life: 0.35 + i * 0.15 }); v.charge(p.x, 1.2, [0xffe0b0, 0xffb060, 0xa66bff], 28); break;
    case 'partition': for (let i = 0; i < 5; i++) v.ring(x + (i - 2) * 0.55, 1.2, 0.9, i % 2 ? 0xffc45a : 0xff6a8c, { face: true, life: 0.35 + i * 0.07 }); v.sparks(x, 1.2, 25, 9, [0xffffff, 0xffc45a, 0xff6a8c], d); break;
    case 'nested': for (let i = 0; i < 5; i++) v.ring(x, 1.2, 3.6 * 0.68 ** i, i % 2 ? 0xffc45a : 0xff6a8c, { face: true, life: 0.65 - i * 0.07 }); v.charge(p.x, 1.2, [0xffffff, 0xffc45a, 0xff6a8c], 22); v.dust(x, 10, 6); break;
    case 'unify': [0xff5a36, 0xa66bff, 0x16cdb8].forEach((c, i) => v.ring(x, 1.2, 2.6 + i * 1.1, c, { face: true, life: 0.4 + i * 0.12 })); v.ring(x, 0, 6, 0xffffff, { life: 0.5 }); for (const h of [F, B, S]) v.sparks(x, 1.3, 16, 13, h, d); v.crack(x, 5); v.debrisBurst(x, 20, 9, d); break;
  }
}
