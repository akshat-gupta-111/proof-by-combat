import * as THREE from 'three';

/** Small seeded PRNG so every visit gets the same world. */
export const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Tileable value noise on an n×n lattice. */
export function lattice(n: number, seed: number): (u: number, v: number) => number {
  const r = rng(seed), g = Float32Array.from({ length: n * n }, () => r());
  return (u, v) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const m = (q: number) => ((q % n) + n) % n, at = (p: number, q: number) => g[m(p) + m(q) * n];
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}

/** R: puddle field, GB: fine grain. Replaces per-pixel procedural noise in the floor shader. */
export function noiseTexture(): THREE.DataTexture {
  const S = 256, d = new Uint8Array(S * S * 4), a = lattice(9, 3), b = lattice(24, 5), g1 = lattice(64, 7), g2 = lattice(64, 11);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (x + y * S) * 4;
    d[i] = 255 * (a(u, v) * 0.68 + b(u, v) * 0.32); d[i + 1] = 255 * g1(u, v); d[i + 2] = 255 * g2(u, v); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** Material ids. The same numbers are baked into the GLBs by tools/bake-models.mjs. */
export const MAT = { none: 0, skin: 1, hair: 2, knit: 3, twill: 4, leather: 5, metal: 6, linen: 7, stone: 8, wood: 9, iron: 10 } as const;
/** texture repeats per metre, and contrast, by material id */
export const DETAIL_SCALE = [1, 6, 4.5, 6.5, 8, 6, 3, 9, 0.5, 1.25, 1.1];
export const DETAIL_AMT = [0, 0.2, 0.75, 0.85, 0.42, 0.7, 0.3, 0.45, 0.6, 0.85, 0.5];

/** physically based surface values by material id: 0 is a mirror, 1 is chalk; and what is metal */
export const ROUGH = [0.82, 0.56, 0.5, 0.96, 0.84, 0.42, 0.24, 0.9, 0.72, 0.56, 0.4];
export const METAL = [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0.8];

const wrap = (v: number) => v - Math.floor(v);
function grid(nx: number, ny: number, seed: number): (u: number, v: number) => number {
  const r = rng(seed), g = Float32Array.from({ length: nx * ny }, () => r());
  return (u, v) => { const x = wrap(u) * nx, y = wrap(v) * ny, i = x | 0, j = y | 0; let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i1 = (i + 1) % nx, j0 = (j % ny) * nx, j1 = ((j + 1) % ny) * nx; return (g[i + j0] * (1 - a) + g[i1 + j0] * a) * (1 - b) + (g[i + j1] * (1 - a) + g[i1 + j1] * a) * b; };
}
function cells(n: number, seed: number): (u: number, v: number) => number {
  const r = rng(seed), px = Float32Array.from({ length: n * n }, () => r()), py = Float32Array.from({ length: n * n }, () => r());
  return (u, v) => { const x = wrap(u) * n, y = wrap(v) * n, i = x | 0, j = y | 0; let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = ((i + p + n) % n) + ((j + q + n) % n) * n, d = Math.hypot(i + p + px[k] - x, j + q + py[k] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
}

/** Eleven tileable greyscale details (0.5 = neutral) in one texture array: one sampler, one upload, no downloads. */
export function detailTexture(): THREE.DataArrayTexture {
  const S = 256, T = Math.PI * 2, data = new Uint8Array(S * S * 11), n1 = grid(12, 12, 21), n2 = grid(40, 40, 22), n3 = grid(110, 110, 23), strand = grid(70, 3, 24), strand2 = grid(26, 2, 25), brush = grid(3, 120, 26), grain = grid(5, 60, 27), warp = grid(3, 6, 28), hide = cells(13, 29), crack = cells(4, 30);
  const f: ((u: number, v: number) => number)[] = [
    () => 0.5,
    (u, v) => 0.5 + (n3(u, v) - 0.5) * 0.7 + (n1(u, v) - 0.5) * 0.5,
    (u, v) => 0.15 + strand(u + 0.012 * Math.sin(v * T), v) * 0.5 + strand2(u + 0.02 * Math.sin(v * T), v) * 0.45,
    (u, v) => { const x = wrap(u * 8) - 0.5, y = v * 12 + Math.abs(x) * 1.5; return 0.18 + 0.62 * Math.pow(Math.abs(Math.sin(y * Math.PI)), 0.6) * (1 - Math.pow(Math.abs(x) * 2, 6)) * (Math.abs(x) < 0.05 ? 0.55 : 1) + n3(u, v) * 0.14; },
    (u, v) => 0.5 + 0.3 * Math.sin((u + v) * 22 * T) + (n2(u, v) - 0.5) * 0.45,
    (u, v) => 0.2 + Math.min(1, hide(u, v) * 3.2) * 0.45 + n2(u, v) * 0.2,
    (u, v) => 0.2 + brush(u, v) * 0.6,
    (u, v) => 0.5 + 0.22 * Math.sin(u * 34 * T) + 0.22 * Math.sin(v * 34 * T) + (n2(u, v) - 0.5) * 0.2,
    (u, v) => { const c = crack(u, v); return 0.3 + n1(u, v) * 0.22 + n2(u, v) * 0.2 + n3(u, v) * 0.18 - (c < 0.035 ? 0.35 * (1 - c / 0.035) : 0); },
    (u, v) => { const w = v * 9 + warp(u, v) * 2.2, r = Math.abs(wrap(w) - 0.5) * 2; return 0.22 + r * 0.32 + grain(u, v) * 0.34; },
    (u, v) => { const x = wrap(u * 5) - 0.5, y = wrap(v * 5) - 0.5, d = Math.hypot(x, y); return 0.36 + n1(u, v) * 0.16 + n2(u, v) * 0.12 + (d < 0.15 ? 0.3 * (1 + (y - x)) : d < 0.2 ? -0.3 : 0); },
  ];
  for (let k = 0; k < 11; k++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) data[k * S * S + y * S + x] = 255 * Math.min(1, Math.max(0, f[k](x / S, y / S)));
  const t = new THREE.DataArrayTexture(data, S, S, 11); t.format = THREE.RedFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
