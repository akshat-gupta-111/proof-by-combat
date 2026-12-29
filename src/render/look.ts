import type { FighterId } from '../sim/types';

type C = [r: number, g: number, b: number];
type Ctx = CanvasRenderingContext2D;
/** What the light, the air and the ground of a place are like. The geometry is in venues*.ts; everything here is picked up by env, haze, grade, motes and the floor. */
export interface Look {
  /** the ground: how polished it is all over, 0…1, and how much of it stands under water */
  gloss: number; wet: number;
  /** volumetric fog: density, colour, height in metres, and how strongly the sun draws shafts in it */
  fog: { k: number; color: C; high: number; shafts: number };
  /** colour grade: light at the top and at the bottom of the picture (1 = unchanged), colour of the shadows, contrast */
  top: C; low: C; shade: C; punch: number;
  /** what floats in the air: how many, how they move, and their colours */
  motes: { kind: 'dust' | 'spark' | 'ember' | 'bit' | 'firefly' | 'petal' | 'snow' | 'spray'; n: number; colors: number[] };
  /** emissive map of the floor: drawn in light on black, tiles with the floor's own pattern */
  glow?: (c: Ctx, S: number) => void; pulse?: number;
}
const line = (c: Ctx, col: string, w: number, blur = 0) => { c.strokeStyle = col; c.lineWidth = w; c.shadowColor = col; c.shadowBlur = blur; };
const ringOf = (c: Ctx, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); };
/** right-angled tracks with round ends, the way copper runs on a circuit board */
const tracks = (col: string, n: number, seed: number) => (c: Ctx, S: number) => {
  let q = seed; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, g = S / 32; line(c, col, S / 190, S / 40); c.fillStyle = col;
  for (let i = 0; i < n; i++) { let x = Math.floor(r() * 32) * g, y = Math.floor(r() * 32) * g; c.beginPath(); c.arc(x, y, S / 110, 0, 7); c.fill(); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { if (k % 2) x += (Math.floor(r() * 9) - 4) * g; else y += (Math.floor(r() * 9) - 4) * g; c.lineTo(x, y); } c.stroke(); c.beginPath(); c.arc(x, y, S / 110, 0, 7); c.fill(); }
};
const DUST = [0xfff2d0, 0xffe0a0, 0xffffff];

export const LOOK: Record<FighterId, Look> = {
  gupta: { gloss: 0.62, wet: 0.35, fog: { k: 0.5, color: [0.2, 0.42, 0.95], high: 2.6, shafts: 0.35 }, top: [0.94, 1.0, 1.14], low: [0.9, 1.0, 1.12], shade: [0.0, 0.02, 0.06], punch: 0.2, motes: { kind: 'bit', n: 150, colors: [0x6fd8ff, 0x3a8cff, 0xffffff] }, glow: tracks('#2fa8ff', 15, 71), pulse: 1.4 },
  newton: { gloss: 0.12, wet: 0.3, fog: { k: 0.16, color: [1.0, 0.95, 0.74], high: 3.4, shafts: 1 }, top: [1.05, 1.02, 0.95], low: [1.01, 1.02, 0.96], shade: [0.012, 0.022, 0.0], punch: 0.34, motes: { kind: 'dust', n: 130, colors: DUST } },
  einstein: { gloss: 0.3, wet: 0.36, fog: { k: 0.19, color: [0.96, 0.95, 0.9], high: 3.8, shafts: 0.9 }, top: [1.03, 1.03, 0.98], low: [1.01, 1.0, 1.0], shade: [0.0, 0.016, 0.022], punch: 0.34, motes: { kind: 'dust', n: 130, colors: DUST } },
  galileo: { gloss: 0.34, wet: 0.12, fog: { k: 0.12, color: [1.0, 0.94, 0.8], high: 2.4, shafts: 0.8 }, top: [1.05, 1.02, 0.95], low: [1.02, 1.0, 0.97], shade: [0.02, 0.012, 0.0], punch: 0.34, motes: { kind: 'dust', n: 90, colors: DUST } },
  raman: { gloss: 0.3, wet: 0.62, fog: { k: 0.12, color: [0.78, 0.93, 1.0], high: 2.2, shafts: 0.75 }, top: [0.98, 1.02, 1.07], low: [1.0, 1.01, 1.03], shade: [0.0, 0.014, 0.03], punch: 0.34, motes: { kind: 'spray', n: 150, colors: [0xffffff, 0xd8f4ff] } },
  archimedes: { gloss: 0.28, wet: 0.34, fog: { k: 0.14, color: [1.0, 0.93, 0.78], high: 2.8, shafts: 0.95 }, top: [1.02, 1.02, 0.98], low: [1.02, 1.0, 0.97], shade: [0.0, 0.02, 0.022], punch: 0.34, motes: { kind: 'dust', n: 110, colors: DUST } },
  curie: { gloss: 0.08, wet: 0.5, fog: { k: 0.72, color: [0.3, 0.85, 0.6], high: 2.1, shafts: 0.7 }, top: [0.93, 1.06, 1.0], low: [0.92, 1.1, 0.98], shade: [0.0, 0.026, 0.018], punch: 0.2, motes: { kind: 'firefly', n: 110, colors: [0xa8ffb0, 0x6affc8, 0xe8ffd8] }, glow: (c, S) => { for (const [x, y, r] of [[0.2, 0.3, 0.05], [0.24, 0.34, 0.025], [0.71, 0.62, 0.06], [0.64, 0.66, 0.02], [0.45, 0.88, 0.035], [0.88, 0.15, 0.03]]) { const g = c.createRadialGradient(x * S, y * S, 0, x * S, y * S, r * S); g.addColorStop(0, '#9dffbe'); g.addColorStop(0.55, '#2fae6a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.beginPath(); c.ellipse(x * S, y * S, r * S, r * S * 0.7, x * 9, 0, 7); c.fill(); } }, pulse: 0.8 },
  tesla: { gloss: 0.26, wet: 0.52, fog: { k: 0.62, color: [0.55, 0.42, 1.0], high: 2.8, shafts: 0.4 }, top: [1.0, 0.95, 1.12], low: [1.06, 0.95, 1.06], shade: [0.012, 0.0, 0.04], punch: 0.22, motes: { kind: 'spark', n: 130, colors: [0xc8b8ff, 0xffffff, 0x8fa8ff] }, glow: (c, S) => { line(c, '#7a5cff', S / 210, S / 34); for (const r of [150, 210]) ringOf(c, S / 2, S / 2, (r * S) / 1024); for (let i = 0; i < 12; i++) { const a = i * 0.5236; c.beginPath(); c.moveTo(S / 2 + Math.cos(a) * S * 0.147, S / 2 + Math.sin(a) * S * 0.147); c.lineTo(S / 2 + Math.cos(a) * S * 0.205, S / 2 + Math.sin(a) * S * 0.205); c.stroke(); } }, pulse: 7 },
  noether: { gloss: 0.8, wet: 0.2, fog: { k: 0.42, color: [0.98, 0.7, 0.95], high: 2.4, shafts: 0.75 }, top: [1.02, 0.97, 1.08], low: [1.04, 0.98, 1.04], shade: [0.02, 0.0, 0.034], punch: 0.16, motes: { kind: 'firefly', n: 110, colors: [0xffe6a0, 0xffffff, 0xd8a0ff] } },
  aryabhata: { gloss: 0.4, wet: 0.42, fog: { k: 0.45, color: [0.36, 0.48, 0.95], high: 2.6, shafts: 0.8 }, top: [0.95, 0.99, 1.13], low: [1.05, 0.99, 1.0], shade: [0.0, 0.01, 0.046], punch: 0.2, motes: { kind: 'firefly', n: 110, colors: [0xffe08a, 0xfff6d0, 0xaad0ff] }, glow: (c, S) => { let q = 41; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 34; i++) { c.fillStyle = i % 4 ? '#8fb8ff' : '#ffe6a8'; c.shadowColor = c.fillStyle; c.shadowBlur = S / 50; c.beginPath(); c.arc(r() * S, r() * S, S / (i % 5 ? 330 : 190), 0, 7); c.fill(); } }, pulse: 1.1 },
  bhaskara: { gloss: 0.24, wet: 0.24, fog: { k: 0.17, color: [1.0, 0.82, 0.55], high: 3, shafts: 1 }, top: [1.05, 1.0, 0.95], low: [1.02, 0.99, 0.96], shade: [0.03, 0.006, 0.0], punch: 0.34, motes: { kind: 'petal', n: 90, colors: [0xffa030, 0xffc850, 0xff7a3a] } },
  sushruta: { gloss: 0.26, wet: 0.5, fog: { k: 0.36, color: [1.0, 0.62, 0.48], high: 2.4, shafts: 0.9 }, top: [1.05, 0.97, 1.03], low: [1.04, 0.99, 0.97], shade: [0.036, 0.0, 0.026], punch: 0.34, motes: { kind: 'firefly', n: 90, colors: [0xffd080, 0xffa860, 0xfff0c0] } },
  patanjali: { gloss: 0.36, wet: 0.3, fog: { k: 0.3, color: [0.9, 0.95, 1.0], high: 2.2, shafts: 0.65 }, top: [0.99, 1.01, 1.06], low: [1.0, 1.0, 1.04], shade: [0.0, 0.01, 0.032], punch: 0.34, motes: { kind: 'snow', n: 170, colors: [0xffffff, 0xe8f2ff] } },
  hawking: { gloss: 0.85, wet: 0.12, fog: { k: 0.4, color: [0.62, 0.42, 1.0], high: 2.4, shafts: 0.6 }, top: [0.99, 0.96, 1.1], low: [1.04, 0.97, 1.06], shade: [0.016, 0.0, 0.044], punch: 0.2, motes: { kind: 'bit', n: 110, colors: [0xffd070, 0xff8ad0, 0x9ad0ff, 0xffffff] }, glow: (c, S) => { let q = 9; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { c.fillStyle = ['#5a3a9c', '#7a4ab8', '#8a5a7a', '#3f58a8'][i % 4]; c.save(); c.translate(r() * S, r() * S); c.rotate(0.5); c.beginPath(); c.ellipse(0, 0, S / 46, S / 70, 0, 0, 7); c.fill(); c.restore(); } }, pulse: 0.5 },
  ramanujan: { gloss: 0.18, wet: 0.36, fog: { k: 0.18, color: [1.0, 0.84, 0.6], high: 3, shafts: 1 }, top: [1.05, 1.0, 0.95], low: [1.01, 1.0, 0.98], shade: [0.026, 0.01, 0.0], punch: 0.34, motes: { kind: 'dust', n: 120, colors: [0xffffff, 0xffe8c0, 0xffb0c4] } },
  ravan: { gloss: 0.6, wet: 0.3, fog: { k: 0.34, color: [1.0, 0.36, 0.16], high: 2.6, shafts: 0.85 }, top: [1.02, 0.96, 1.0], low: [1.04, 0.97, 0.96], shade: [0.044, 0.004, 0.0], punch: 0.36, motes: { kind: 'ember', n: 190, colors: [0xffb040, 0xff6a2a, 0xffe08a] }, glow: tracks('#ff4a1c', 17, 33), pulse: 2 },
};
