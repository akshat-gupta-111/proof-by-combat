import type { Fight } from '../sim/fight';
import type { Vfx } from '../render/vfx';
import type { SpiritEvent } from '../sim/spirit';

const FLAME = [0xfffaf0, 0xffd75e, 0xff9a3a, 0xff5a36];
/** Shockwave and flames, made from effects the renderer has already warmed up. */
export function spiritBurst(v: Vfx, f: Fight, e: SpiritEvent): void {
  const p = f.fighters[e.side];
  if (e.what === 'break') { v.ring(p.x, 1.2, 4.6, 0xffffff, { face: true, life: 0.42 }); v.ring(p.x, 0, 6, 0xffd75e, { life: 0.5 }); v.sparks(p.x, 1.2, 34, 13, FLAME); v.dust(p.x, 22, 9); v.crack(p.x, 3.4); }
  else if (e.what === 'ignite') { v.ring(p.x, 0, 3.6, 0xff9a3a, { life: 0.5 }); v.sparks(p.x, 0.6, 26, 9, FLAME); v.dust(p.x, 12, 5); for (let i = 0; i < 16; i++) v.aura(p.x, p.y, FLAME); }
  else if (e.what === 'ready') v.ring(p.x, 0, 2.2, 0xffd75e, { life: 0.4 });
}
export function spiritFlames(v: Vfx, f: Fight): void {
  for (const p of f.fighters) if (f.spirit.lit(p.side)) { for (let i = 0; i < 3; i++) v.aura(p.x, p.y + i * 0.45, FLAME); }
}
