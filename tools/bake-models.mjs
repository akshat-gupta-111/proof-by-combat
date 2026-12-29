/**
 * Sculpts the scientists from signed-distance fields, polygonises each garment
 * separately (crisp cel-shaded colour borders), auto-skins and writes GLB files.
 *
 *   npm run bake   ->   public/models/<scientist>.glb
 *
 * Model space: metres, Y up, facing +Z, character's left = +X. Arms hang down at rest.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;

/** global triangle budget multiplier */
const LOD = 0.46;

/* ---------- maths ---------- */
const { min, max, abs, sqrt, sin, cos, PI, hypot } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = hypot(px / rx, py / ry, pz / rz);
  const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
const sph = (x, y, z, cx, cy, cz, r) => hypot(x - cx, y - cy, z - cz) - r;
/** capsule with linearly varying radius */
const cap = (x, y, z, a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
};
const box = (x, y, z, cx, cy, cz, hx, hy, hz, r) => {
  const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/* ---------- skeleton ---------- */
const BONES = [
  ['hips', null, [0, 1.0, 0]], ['spine', 'hips', [0, 1.12, 0]], ['chest', 'spine', [0, 1.3, 0]],
  ['neck', 'chest', [0, 1.54, -0.01]], ['head', 'neck', [0, 1.62, 0]], ['hair', 'head', [0, 1.74, -0.06]],
  ['armL', 'chest', [0.225, 1.49, -0.01]], ['foreL', 'armL', [0.235, 1.2, -0.01]], ['handL', 'foreL', [0.24, 0.94, 0]],
  ['armR', 'chest', [-0.225, 1.49, -0.01]], ['foreR', 'armR', [-0.235, 1.2, -0.01]], ['handR', 'foreR', [-0.24, 0.94, 0]],
  ['thighL', 'hips', [0.1, 0.97, 0]], ['shinL', 'thighL', [0.105, 0.53, 0.005]], ['footL', 'shinL', [0.11, 0.1, -0.02]],
  ['thighR', 'hips', [-0.1, 0.97, 0]], ['shinR', 'thighR', [-0.105, 0.53, 0.005]], ['footR', 'shinR', [-0.11, 0.1, -0.02]],
  ['coatL', 'hips', [0.12, 1.02, -0.04]], ['coatR', 'hips', [-0.12, 1.02, -0.04]],
];
const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

/* weight functions: (x,y,z) -> [[bone, w], ...] */
const rigid = (b) => () => [[b, 1]];
const W = {
  torso: (x, y) => {
    const a = sstep(1.03, 1.17, y), b = sstep(1.2, 1.36, y);
    return [['hips', 1 - a], ['spine', a * (1 - b)], ['chest', a * b]];
  },
  neck: (x, y) => { const a = sstep(1.5, 1.56, y), b = sstep(1.57, 1.64, y); return [['chest', 1 - a], ['neck', a * (1 - b)], ['head', a * b]]; },
  arm: (x, y) => {
    const s = x > 0 ? 'L' : 'R';
    const e = 1 - sstep(1.15, 1.25, y), h = 1 - sstep(0.92, 0.96, y);
    const c = sstep(1.5, 1.6, y) * 0.45;
    return [['arm' + s, (1 - e) * (1 - c)], ['chest', (1 - e) * c], ['fore' + s, e * (1 - h)], ['hand' + s, e * h]];
  },
  leg: (x, y) => {
    const s = x > 0 ? 'L' : 'R';
    const u = sstep(0.93, 1.04, y), k = 1 - sstep(0.47, 0.59, y), f = 1 - sstep(0.08, 0.14, y);
    return [['hips', u], ['thigh' + s, (1 - u) * (1 - k)], ['shin' + s, k * (1 - f)], ['foot' + s, k * f]];
  },
  skirt: (x, y) => {
    const d = 1 - sstep(0.86, 1.06, y), l = sstep(-0.07, 0.07, x);
    return [['hips', 1 - d], ['coatL', d * l], ['coatR', d * (1 - l)]];
  },
  hairLong: (x, y) => { const d = 1 - sstep(1.5, 1.74, y); return [['head', 1 - d], ['hair', d]]; },
};

/* ---------- naive surface nets ---------- */
function polygonise({ sdf, lo, hi, cell }) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 2);
  const [nx, ny, nz] = n;
  const f = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  // blocks far from the surface are filled from one sample; only the shell is worth measuring
  const B = 4, far = cell * 11;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const d = sdf(lo[0] + (I + 1.5) * cell, lo[1] + (J + 1.5) * cell, lo[2] + (K + 1.5) * cell), skip = abs(d) > far;
    for (let k = K; k < min(nz, K + B); k++) for (let j = J; j < min(ny, J + B); j++) for (let i = I; i < min(nx, I + B); i++)
      f[id(i, j, k)] = skip ? d : sdf(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = [];
    let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = f[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of E) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += mix(a & 1, b & 1, t); sy += mix((a >> 1) & 1, (b >> 1) & 1, t); sz += mix(a >> 2, b >> 2, t); cnt++;
    }
    vid[id(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / cnt) * cell, lo[1] + (j + sy / cnt) * cell, lo[2] + (k + sz / cnt) * cell);
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = f[id(i, j, k)] < 0;
    if (s !== f[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
    if (s !== f[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
    if (s !== f[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

/** outline width multiplier per part; tiny facial features carry their own ink */
const INK = { frames: 0.1, tag: 0, stripe: 0, placket: 0, studs: 0, pen: 0, pocket: 0, dial: 0, strap: 0.35, case: 0.35, eyes: 0, iris: 0, glint: 0, lips: 0, glasses: 0.25, vial: 0.5, chain: 0.2, beard: 0.6, trim: 0.3, jtrim: 0.25, brooch: 0.5, buttons: 0.3, pupil: 0, lids: 0, creases: 0, brows: 0.3, skin: 0.6, moustache: 0.55, wbuttons: 0.45, lapel: 0.3, hem: 0.5, cufftrim: 0.3, lace: 0.6, buckles: 0.5, cravat: 0.65, tie: 0.5, shirtcollar: 0.5, hand: 0.7, tilak: 0, thread: 0.2, ash: 0, gem: 0.3, leaf: 0.4, beads: 0.45, jewel: 0.4, tools: 0.35, hoop: 0.4 };
/** material id per part, see MAT in src/render/textures.ts */
const MATS = {
  shared: { skin: 1, hand: 1, hair: 2, brows: 2, moustache: 2, beard: 2 },
  gupta: { shirt: 7, collar: 7, placket: 7, pocket: 7, sleeve: 7, roll: 7, arms: 1, neckline: 1, trousers: 4, shoes: 5, soles: 5, frames: 10, tag: 7, stripe: 7, studs: 6, pen: 6, strap: 10, case: 10 },
  newton: { coat: 4, skirt: 4, sleeve: 4, cuff: 4, collar: 4, breeches: 4, waistcoat: 4, cravat: 7, lace: 7, boots: 5, wbuttons: 6, lapel: 6, hem: 6, cufftrim: 6, buckles: 6 },
  galileo: { robe: 4, robeskirt: 4, cape: 4, sleeve: 4, trim: 5, belt: 5, hem: 5, bigcollar: 7, lace: 7, wbuttons: 6, shoes: 5, soles: 5 },
  raman: { turban: 7, band: 7, jacket: 4, lapel: 4, sleeve: 4, trousers: 4, shirt: 7, shirtcollar: 7, cuff: 7, tie: 7, hanky: 7, shoes: 5, soles: 5 },
  archimedes: { body: 1, limb: 1, tunic: 7, kilt: 7, himation: 4, hem: 4, brooch: 6, wreath: 6, belt: 5, bracer: 5, sandals: 5 },
  curie: { dress: 4, gown: 4, sleeve: 4, collar: 4, cuff: 4, belt: 5, hem: 4, lace: 7, brooch: 6, shoes: 5, soles: 5 },
  tesla: { jacket: 4, lapel: 4, sleeve: 4, trousers: 4, waistcoat: 4, wbuttons: 6, chain: 6, shirt: 7, shirtcollar: 7, cuff: 7, tie: 7, shoes: 5, soles: 5 },
  noether: { blouse: 7, shirtcollar: 7, jacket: 3, sleeve: 3, cuff: 7, jtrim: 6, brooch: 6, gown: 4, glasses: 10, shoes: 5, soles: 5 },
  aryabhata: { body: 1, limb: 1, dhoti: 7, hem: 6, shawl: 4, border: 6, belt: 6, thread: 7, jewel: 6, sandals: 9 },
  bhaskara: { body: 1, limb: 1, dhoti: 7, hem: 6, shawl: 4, border: 6, belt: 6, thread: 7, jewel: 6, sandals: 9 },
  sushruta: { body: 1, limb: 1, dhoti: 7, hem: 4, shawl: 4, border: 4, belt: 5, pouch: 5, tools: 6, thread: 7, sandals: 9 },
  patanjali: { body: 1, limb: 1, dhoti: 7, hem: 7, shawl: 7, belt: 7, beads: 9, sandals: 9, pot: 6 },
  ravan: { body: 1, limb: 1, dhoti: 7, hem: 6, sash: 4, border: 6, belt: 6, jewel: 6, crown: 6, plate: 6, sandals: 9, steel: 10, gem: 10, leaf: 9 },
  hawking: { jacket: 3, lapel: 3, sleeve: 3, trousers: 4, shirt: 7, shirtcollar: 7, cuff: 7, tie: 7, glasses: 10, shoes: 5, soles: 5 },
  ramanujan: { jacket: 4, lapel: 4, sleeve: 4, trousers: 4, waistcoat: 4, wbuttons: 6, shirt: 7, shirtcollar: 7, cuff: 7, tie: 7, shoes: 5, soles: 5 },
  einstein: { sweater: 3, sleeve: 3, ribbing: 3, cuff: 3, shirt: 7, shirtcollar: 7, tie: 7, trousers: 4, shoes: 5, soles: 5 },
};
const hex = (h) => [16, 8, 0].map((s) => { const c = ((h >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

class Builder {
  constructor(name) { this.name = name; this.P = []; this.N = []; this.C = []; this.J = []; this.Wt = []; this.M = []; this.I = []; this.log = []; this.parts = []; this.bones = [...BONES]; }
  /** one more bone for this model only, at a point in the rest pose */
  joint(name, parent, at) { BI[name] = this.bones.length; this.bones.push([name, parent, at]); return name; }
  /** repeat every part from number `from` up to `to` somewhere else on the body, with fewer triangles; `move` maps a point, `turn` a normal */
  copy(from, to, move, turn, weights, keep) {
    for (let n = from; n < to; n++) {
      const { name, at } = this.parts[n], all = this.I.slice(at, this.parts[n + 1]?.at ?? this.I.length), first = min(...all), count = max(...all) - first + 1, pos = new Float32Array(this.P.slice(first * 3, (first + count) * 3)), local = new Uint32Array(all.map((i) => i - first));
      const [idx] = MeshoptSimplifier.simplify(local, pos, 3, Math.floor((local.length * keep) / 3) * 3, 0.08, []), map = new Map(), base = this.P.length / 3; this.parts.push({ name, at: this.I.length });
      for (const i of idx) {
        if (!map.has(i)) {
          const o = first + i; map.set(i, map.size); const q = move(this.P[o * 3], this.P[o * 3 + 1], this.P[o * 3 + 2]), m = turn(this.N[o * 3], this.N[o * 3 + 1], this.N[o * 3 + 2]); this.P.push(...q); this.N.push(...m); this.C.push(...this.C.slice(o * 4, o * 4 + 4)); this.M.push(this.M[o]);
          const w = weights(...q); for (let k = 0; k < 4; k++) { this.J.push(w[k] ? BI[w[k][0]] : 0); this.Wt.push(w[k] ? w[k][1] : 0); }
        }
        this.I.push(base + map.get(i));
      }
    }
  }
  /** keep: share of triangles kept, err: allowed relative simplification error */
  part(name, color, weights, lo, hi, cell, sdf, { keep = 0.3, err = 0.006, shade } = {}) {
    const m = polygonise({ sdf, lo, hi, cell });
    if (!m.idx.length) throw new Error(`empty part ${this.name}/${name}`);
    const [idx] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, Math.floor((m.idx.length * keep * LOD) / 3) * 3, err * 2.2, []);
    const map = new Map();
    const base = this.P.length / 3; this.parts.push({ name, at: this.I.length });
    const c0 = hex(color), e = cell * 0.5;
    for (const i of idx) {
      if (!map.has(i)) {
        const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2];
        map.set(i, map.size);
        this.P.push(x, y, z);
        let gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
        const l = hypot(gx, gy, gz) || 1;
        this.N.push(gx / l, gy / l, gz / l);
        const s = shade ? shade(x, y, z) : 1;
        this.C.push(min(1, c0[0] * s), min(1, c0[1] * s), min(1, c0[2] * s), (INK[name] ?? 1) * 0.999);
        this.M.push(MATS.shared[name] ?? MATS[this.name][name] ?? 0);
        const w = weights(x, y, z).filter((q) => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
        const sum = w.reduce((a, q) => a + q[1], 0);
        for (let q = 0; q < 4; q++) { this.J.push(w[q] ? BI[w[q][0]] : 0); this.Wt.push(w[q] ? w[q][1] / sum : 0); }
      }
      this.I.push(base + map.get(i));
    }
    this.log.push(`${name}:${idx.length / 3}`);
  }
  async write() {
    const doc = new Document();
    const buf = doc.createBuffer();
    const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buf);
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', acc(new Float32Array(this.P), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(this.N), 'VEC3'))
      .setAttribute('COLOR_0', acc(new Float32Array(this.C), 'VEC4')).setAttribute('JOINTS_0', acc(new Uint8Array(this.J), 'VEC4'))
      .setAttribute('_MAT', acc(new Uint8Array(this.M), 'SCALAR')).setAttribute('WEIGHTS_0', acc(new Float32Array(this.Wt), 'VEC4')).setIndices(acc(new Uint32Array(this.I), 'SCALAR'))
      .setMaterial(doc.createMaterial('cel').setRoughnessFactor(1).setMetallicFactor(0));
    const skin = doc.createSkin();
    const ibm = [], nodes = {};
    const scene = doc.createScene(this.name);
    for (const [n, p, at] of this.bones) {
      const pa = p ? this.bones[BI[p]][2] : [0, 0, 0];
      const node = (nodes[n] = doc.createNode(n).setTranslation([at[0] - pa[0], at[1] - pa[1], at[2] - pa[2]]));
      p ? nodes[p].addChild(node) : scene.addChild(node);
      skin.addJoint(node);
      ibm.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[0], -at[1], -at[2], 1);
    }
    skin.setInverseBindMatrices(acc(new Float32Array(ibm), 'MAT4')).setSkeleton(nodes.hips);
    scene.addChild(doc.createNode('body').setMesh(doc.createMesh('body').addPrimitive(prim)).setSkin(skin));
    await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeWeight: 8 }));
    const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
    const bin = await io.writeBinary(doc);
    const { writeFile } = await import('node:fs/promises');
    await writeFile(new URL(`../public/models/${this.name}.glb`, import.meta.url), bin);
    console.log(`${this.name}: ${this.I.length / 3} tris, ${this.P.length / 3} verts, ${(bin.length / 1024) | 0} KB\n  ${this.log.join(' ')}`);
  }
}

/* ---------- shared anatomy ---------- */
/** Heads are sculpted at life size around the neck then enlarged slightly for readability. */
const HS = 1.26, HY = 1.58;
const H = (f) => (x, y, z) => f(x / HS, (y - HY) / HS + HY, z / HS) * HS;
const hb = (lo, hi) => [[lo[0] * HS, (lo[1] - HY) * HS + HY, lo[2] * HS], [hi[0] * HS, (hi[1] - HY) * HS + HY, hi[2] * HS]];

function headSkin(o) {
  return (x0, y, z) => {
    const x = abs(x0);
    let d = ell(x, y, z, 0, 1.742, -0.012, 0.094, 0.112, 0.114);
    d = smin(d, ell(x, y, z, 0, 1.662, 0.022, o.jaw, 0.078, 0.076), 0.05);
    d = smin(d, sph(x, y, z, 0.012, 1.596, 0.074, o.chin), 0.045);
    d = smin(d, sph(x, y, z, 0.053, 1.678, 0.06, o.cheek), 0.03);
    // a round face: full cheeks that run into a soft, short jaw
    if (o.round) { const r = o.round; d = smin(d, ell(x, y, z, 0.042, 1.66, 0.028, 0.042 + 0.008 * r, 0.04 + 0.008 * r, 0.048 + 0.006 * r), 0.03); d = smin(d, ell(x, y, z, 0, 1.63, 0.034, 0.054 + 0.01 * r, 0.036 + 0.004 * r, 0.052 + 0.004 * r), 0.035); }
    d = smin(d, cap(x, y, z, [0, 1.728, 0.096], [0.055, 1.733, 0.074], 0.015), 0.022);
    d = smax(d, -sph(x, y, z, 0.037, 1.703, 0.121, 0.024), 0.02);
    // nose
    let n = cap(x, y, z, [0, 1.718, 0.1], [0, 1.668, 0.13 + o.nose], 0.0095, o.noseTip);
    n = smin(n, sph(x, y, z, o.wing ?? 0.0125, 1.661, 0.114 + o.nose * 0.6, o.wing ? 0.0092 : 0.0115), 0.012);
    d = smin(d, n, 0.014);
    // lips
    d = smin(d, ell(x, y, z, 0, 1.6345, 0.095, 0.026, 0.007, 0.012), 0.01);
    d = smin(d, ell(x, y, z, 0, 1.6215, 0.094, 0.021, 0.008, 0.012), 0.01);
    d = smax(d, -cap(x, y, z, [0, 1.6285, 0.112], [0.03, 1.627, 0.098], 0.003), 0.006);
    // smile lines and cheek hollows
    d = smax(d, -cap(x, y, z, [0.022, 1.663, 0.112], [0.04, 1.622, 0.098], o.fold), 0.012);
    // ears
    const e = o.round ? 0.006 : 0; d = smin(d, ell(x, y, z, 0.099 + e, 1.69, -0.008 - e, 0.013 + e * 0.4, 0.032, 0.02), 0.012 - e);
    // neck
    d = smin(d, cap(x, y, z, [0, 1.62, -0.022], [0, 1.46, -0.03], 0.053, 0.062), 0.035);
    return d;
  };
}
function face(b, { skin, o, white = 0xfdf6e8, iris, ink = 0x1c1420, brow, browColor, wrinkles, lip, eye: K = 1.55, shade }) {
  const hd = rigid('head');
  b.part('skin', skin, W.neck, ...hb([-0.13, 1.44, -0.15], [0.13, 1.88, 0.17]), 0.0062, H(headSkin(o)), { keep: 0.34, err: 0.003, shade });
  const eye = (f) => H((x, y, z) => f(abs(x), y, z));
  // anime eyes: tall, dark-lashed, with a large iris and two glints
  const h = 0.0115 * K, top = 1.7 + h * 1.02;
  b.part('eyes', white, hd, ...hb([-0.07, 1.66, 0.06], [0.07, 1.745, 0.13]), 0.0028, eye((x, y, z) => ell(x, y, z, 0.0365, 1.7, 0.083, 0.0232, h, 0.0208)), { keep: 0.35 });
  b.part('iris', iris, hd, ...hb([-0.07, 1.66, 0.08], [0.07, 1.745, 0.13]), 0.0018, eye((x, y, z) => smax(ell(x, y, z, 0.0345, 1.6995, 0.1014, 0.0112, 0.0098 * K, 0.0048), y - top + 0.001, 0.001)), { keep: 0.4, shade: (x, y) => mix(2.1, 0.75, sstep(1.722, 1.742, y)) });
  b.part('pupil', ink, hd, ...hb([-0.07, 1.66, 0.08], [0.07, 1.745, 0.13]), 0.0014, eye((x, y, z) => ell(x, y, z, 0.0345, 1.7003, 0.1049, 0.0056, 0.0054 * K, 0.0027)), { keep: 0.5 });
  b.part('glint', 0xffffff, hd, ...hb([-0.07, 1.68, 0.08], [0.07, 1.745, 0.13]), 0.0011, (x, y, z) => H((X, Y, Z) => min(ell(abs(X) - 0.0345, Y, Z, X > 0 ? -0.0042 : 0.0042, 1.708, 0.1068, 0.0035, 0.0046, 0.002), ell(abs(X) - 0.0345, Y, Z, X > 0 ? 0.0042 : -0.0042, 1.692, 0.1062, 0.0019, 0.0024, 0.0014)))(x, y, z), { keep: 0.6 });
  b.part('lids', ink, hd, ...hb([-0.08, 1.66, 0.05], [0.08, 1.755, 0.14]), 0.002, eye((x, y, z) => {
    let d = cap(x, y, z, [0.0145, 1.7025, 0.1025], [0.034, top + 0.0005, 0.1045], 0.0021, 0.0042);
    d = min(d, cap(x, y, z, [0.034, top + 0.0005, 0.1045], [lip ? 0.0635 : 0.0605, top - (lip ? 0.0035 : 0.0075), 0.0885], 0.0042, 0.002));
    return min(d, cap(x, y, z, [0.027, 1.7 - h, 0.1], [0.052, 1.7 - h * 0.85, 0.0925], 0.0009, 0.0014));
  }), { keep: 0.5 });
  if (lip) b.part('lips', lip, hd, ...hb([-0.04, 1.6, 0.07], [0.04, 1.65, 0.13]), 0.0022, H((x, y, z) => min(ell(x, y, z, 0, 1.6345, 0.0985, 0.0205, 0.0052, 0.0105), ell(x, y, z, 0, 1.6225, 0.0975, 0.0165, 0.0062, 0.0108))), { keep: 0.4 });
  b.part('brows', browColor, hd, ...hb([-0.1, 1.69, 0.04], [0.1, 1.78, 0.16]), 0.0026, eye((x, y, z) => brow(x, y - 0.0045, z)), { keep: 0.4 });
  if (wrinkles) b.part('creases', ink, hd, ...hb([-0.1, 1.59, 0.03], [0.1, 1.84, 0.16]), 0.0018, eye(wrinkles), { keep: 0.5 });
}
function hands(b, skin) {
  const f = (x0, y, z) => {
    const x = abs(x0);
    let d = box(x, y, z, 0.24, 0.875, 0.004, 0.022, 0.046, 0.04, 0.018);
    for (let i = 0; i < 4; i++) {
      const fz = 0.033 - i * 0.0195, l = [0.038, 0.044, 0.042, 0.034][i];
      const a = [0.243, 0.838, fz], c = [0.236, 0.836 - l, fz * 1.12], e = [0.208, 0.822 - l * 1.25, fz * 1.05];
      d = smin(d, min(cap(x, y, z, a, c, 0.0115, 0.0105), cap(x, y, z, c, e, 0.0105, 0.009)), 0.006);
    }
    d = smin(d, min(cap(x, y, z, [0.232, 0.893, 0.036], [0.215, 0.855, 0.06], 0.0145, 0.0125), cap(x, y, z, [0.215, 0.855, 0.06], [0.2, 0.825, 0.055], 0.0125, 0.01)), 0.012);
    return smin(d, cap(x, y, z, [0.24, 0.96, 0], [0.24, 0.9, 0], 0.027, 0.026), 0.02);
  };
  for (const s of [1, -1]) {
    const lo = s > 0 ? [0.17, 0.74, -0.06] : [-0.29, 0.74, -0.06], hi = s > 0 ? [0.29, 0.98, 0.1] : [-0.17, 0.98, 0.1];
    b.part('hand', skin, rigid(s > 0 ? 'handL' : 'handR'), lo, hi, 0.0058, f, { keep: 0.38, err: 0.006 });
  }
}
/** polyline tube with interpolated radius */
const tube = (pts, r) => {
  const c = [0, 1, 2].map((q) => (min(...pts.map((p) => p[q])) + max(...pts.map((p) => p[q]))) / 2), R = max(...pts.map((p, i) => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + r[i]));
  return (x, y, z) => { const near = hypot(x - c[0], y - c[1], z - c[2]) - R; if (near > 0.05) return near; let d = 9; for (let i = 0; i < pts.length - 1; i++) d = min(d, cap(x, y, z, pts[i], pts[i + 1], r[i], r[i + 1])); return d; };
};
/** Catmull-Rom resampling, so combed hair flows instead of kinking */
const curve = (P, R, n = 5) => {
  const pts = [], rs = [], at = (i) => P[clamp(i, 0, P.length - 1)];
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; pts.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); rs.push(mix(R[i], R[i + 1], t)); }
  pts.push(P.at(-1)); rs.push(R.at(-1)); return tube(pts, rs);
};
const folds = (x, y, z, a) => a * sin(y * 58 + x * 21 + sin(z * 34) * 1.6) * 0.5 + a * 0.5 * sin(y * 31 - z * 40);

/* ---------- ISAAC NEWTON ---------- */
async function newton() {
  const b = new Builder('newton');
  seed = 11;
  const coat = 0x27325e, coatDark = 0x1b2346, gold = 0xe0a63a, linen = 0xfbf3e0, breeches = 0x3b3047;
  face(b, {
    skin: 0xf0c49c, iris: 0xc4581e, browColor: 0x8f8794,
    o: { jaw: 0.064, chin: 0.023, cheek: 0.03, nose: 0.012, noseTip: 0.0125, fold: 0.0035 },
    brow: (x, y, z) => min(cap(x, y, z, [0.014, 1.7215, 0.114], [0.045, 1.737, 0.1], 0.0056, 0.005), cap(x, y, z, [0.045, 1.737, 0.1], [0.07, 1.732, 0.076], 0.005, 0.0015)),
    wrinkles: (x, y, z) => min(cap(x, y, z, [0, 1.6285, 0.1055], [0.027, 1.6265, 0.0985], 0.0016, 0.0011), cap(x, y, z, [0.0065, 1.724, 0.1135], [0.0075, 1.742, 0.1105], 0.0013, 0.0006)),
  });
  // long centre-parted locks
  const locks = [];
  for (const s of [1, -1]) for (let i = 0; i < 15; i++) {
    const u = i / 14, th = mix(0.86, PI * 0.99, u), ph = rnd() * 6.28, len = mix(1.485, 1.39, sin(u * PI * 0.5)) + rnd() * 0.035;
    const pts = [], r = [];
    for (let k = 0; k <= 11; k++) {
      const t = k / 11;
      const y = t < 0.3 ? mix(1.862, 1.79, (t / 0.3) ** 1.6) : mix(1.79, len, (t - 0.3) / 0.7);
      const rad = t < 0.3 ? mix(0.022, 0.108, sin((t / 0.3) * PI * 0.5)) : mix(0.108, 0.152, sstep(0.3, 0.85, t));
      const w = sstep(0.2, 0.55, t) * 0.021, wave = sin(t * 19 + ph), wave2 = cos(t * 19 + ph);
      const a = mix(mix(0.35, 2.9, u), th, sstep(0, 0.3, t)) + wave2 * w * 5;
      pts.push([s * (sin(a) * (rad * 0.98 + wave * w) + 0.004), y, cos(a) * (rad * 1.08 + wave * w) - 0.012]);
      r.push(k === 11 ? 0.004 : mix(0.0145, 0.0205, sin(t * PI)));
    }
    locks.push(tube(pts, r));
  }
  b.part('hair', 0xcfcadb, W.hairLong, ...hb([-0.22, 1.36, -0.22], [0.22, 1.91, 0.16]), 0.0068, H((x, y, z) => {
    let d = smax(ell(x, y, z, 0, 1.752, -0.026, 0.105, 0.121, 0.118), 1.735 - y - max(0, -z) * 0.8, 0.01);
    d = smax(d, -ell(x, y, z, 0, 1.722, 0.12, 0.07, 0.088, 0.09), 0.012);
    for (const l of locks) d = smin(d, l(x, y, z), 0.0035);
    return d;
  }), { keep: 0.3, err: 0.004, shade: (x, y, z) => mix(0.72, 1.08, sstep(1.4, 1.95, y)) * (z < -0.05 ? 0.9 : 1) });

  // torso: waistcoat, shirt cravat, coat
  const torso = (x, y, z, g) => {
    let d = ell(x, y, z, 0, 1.36, -0.012, 0.175 + g, 0.215 + g, 0.118 + g);
    d = smin(d, ell(x, y, z, 0, 1.1, 0, 0.142 + g, 0.2 + g, 0.103 + g), 0.09);
    return smin(d, cap(abs(x), y, z, [0, 1.49, -0.02], [0.2, 1.47, -0.015], 0.062 + g), 0.06);
  };
  b.part('waistcoat', 0x9c5a2c, W.torso, [-0.24, 0.9, -0.1], [0.24, 1.56, 0.17], 0.0105, (x, y, z) => smax(smax(torso(x, y, z, 0), abs(x) - 0.14, 0.01), y - 1.47, 0.01), { keep: 0.3 });
  b.part('wbuttons', gold, W.torso, [-0.02, 1.0, 0.07], [0.02, 1.4, 0.15], 0.0035, (x, y, z) => {
    let d = 9; for (let i = 0; i < 5; i++) { const yy = 1.05 + i * 0.065; d = min(d, ell(x, y, z, 0, yy, 0.106 + i * 0.0022, 0.0095, 0.0095, 0.006)); } return d;
  }, { keep: 0.4 });
  b.part('cravat', linen, (x, y) => (y > 1.5 ? W.neck(x, y) : [['chest', 1]]), [-0.12, 1.3, -0.12], [0.12, 1.6, 0.18], 0.006, (x, y, z) => {
    let d = ell(x, y, z, 0, 1.51, -0.015, 0.092, 0.05, 0.094);
    for (let i = 0; i < 4; i++) {
      const yy = 1.485 - i * 0.042, w = 0.045 + i * 0.008;
      d = smin(d, ell(x, y, z, 0, yy, 0.088 + i * 0.008 + 0.007 * sin(x * 190 + i * 2), w, 0.026, 0.024), 0.008);
    }
    return d;
  }, { keep: 0.3 });
  const coatShell = (x, y, z) => {
    const ax = abs(x);
    let d = torso(x, y, z, 0.024) + folds(x, y, z, 0.004);
    d = smax(d, -torso(x, y, z, 0.004), 0.006);
    // open front, wider at the chest
    const open = 0.05 + 0.055 * sstep(1.0, 1.45, y);
    return smax(d, min(open - ax, z + 0.0) * 1, 0.01);
  };
  b.part('coat', coat, W.torso, [-0.31, 1.0, -0.19], [0.31, 1.6, 0.19], 0.0095, (x, y, z) => smax(coatShell(x, y, z), 1.02 - y, 0.004), { keep: 0.28 });
  b.part('lapel', gold, W.torso, [-0.15, 1.02, 0.02], [0.15, 1.53, 0.18], 0.006, (x, y, z) => {
    const ax = abs(x), open = 0.05 + 0.055 * sstep(1.0, 1.45, y);
    return smax(smax(torso(x, y, z, 0.03), -torso(x, y, z, 0.012), 0.004), abs(ax - open - 0.006) - 0.0075, 0.004);
  }, { keep: 0.3 });
  b.part('collar', coatDark, (x, y) => [['chest', 1]], [-0.16, 1.46, -0.16], [0.16, 1.62, 0.09], 0.0065, (x, y, z) => {
    const r = hypot(x * 0.92, z + 0.025);
    return smax(smax(abs(r - 0.098 - (y - 1.5) * 0.22) - 0.011, abs(y - 1.535) - 0.045, 0.012), z - 0.055 - (1.54 - y) * 0.2, 0.01);
  }, { keep: 0.3 });
  const skirt = (x, y, z, g) => {
    const t = clamp((1.06 - y) / 0.5, 0, 1), a = Math.atan2(x, -z);
    const rx = 0.163 + t * 0.105 + g, rz = 0.122 + t * 0.12 + g;
    const r = hypot(x / rx, z / rz) - 1 - 0.055 * t * sin(a * 9);
    return smax(smax(abs(r * min(rx, rz)) - 0.011, max(y - 1.075, 0.5 + 0.03 * sin(a * 3) - y), 0.01), z - 0.055 + t * 0.03, 0.012);
  };
  b.part('skirt', coat, W.skirt, [-0.34, 0.44, -0.3], [0.34, 1.1, 0.12], 0.0105, (x, y, z) => skirt(x, y, z, 0), { keep: 0.26, shade: (x, y) => mix(0.82, 1, sstep(0.5, 1, y)) });
  b.part('hem', gold, W.skirt, [-0.36, 0.44, -0.32], [0.36, 0.6, 0.12], 0.0075, (x, y, z) => {
    const a = Math.atan2(x, -z); return smax(skirt(x, y, z, 0.003), y - 0.532 - 0.03 * sin(a * 3), 0.004);
  }, { keep: 0.24 });
  // sleeves with deep cuffs
  for (const s of [1, -1]) {
    const B = (lx, hx) => (s > 0 ? [lx, hx] : [-hx, -lx]);
    const [l, h] = B(0.13, 0.34);
    b.part('sleeve', coat, W.arm, [l, 0.95, -0.12], [h, 1.6, 0.12], 0.009, (x0, y, z) => {
      const x = abs(x0);
      let d = sph(x, y, z, 0.215, 1.485, -0.01, 0.083);
      d = smin(d, cap(x, y, z, [0.23, 1.46, -0.01], [0.236, 1.2, -0.01], 0.072, 0.056), 0.04);
      d = smin(d, cap(x, y, z, [0.236, 1.2, -0.01], [0.24, 1.0, -0.002], 0.056, 0.05), 0.03);
      return d + folds(x, y, z, 0.0055);
    }, { keep: 0.28 });
    b.part('cuff', coatDark, W.arm, [l, 0.95, -0.12], [h, 1.13, 0.12], 0.0075, (x0, y, z) => smax(cap(abs(x0), y, z, [0.238, 1.2, -0.006], [0.24, 0.9, 0], 0.052, 0.077), abs(y - 1.04) - 0.055, 0.01), { keep: 0.3 });
    b.part('cufftrim', gold, W.arm, [l, 1.07, -0.12], [h, 1.12, 0.12], 0.0055, (x0, y, z) => smax(cap(abs(x0), y, z, [0.238, 1.2, -0.006], [0.24, 0.9, 0], 0.055, 0.079), abs(y - 1.093) - 0.007, 0.004), { keep: 0.3 });
    b.part('lace', linen, rigid(s > 0 ? 'handL' : 'handR'), [l, 0.9, -0.1], [h, 1.0, 0.1], 0.0055, (x0, y, z) => {
      const x = abs(x0) - 0.24, a = Math.atan2(z, x);
      return smax(hypot(x, z) - 0.05 - (0.98 - y) * 0.25 - 0.006 * sin(a * 9), abs(y - 0.952) - 0.03, 0.006);
    }, { keep: 0.3 });
  }
  hands(b, 0xf0c49c);
  // breeches, stockings, buckled boots
  b.part('breeches', breeches, W.leg, [-0.21, 0.45, -0.16], [0.21, 1.1, 0.16], 0.0105, (x0, y, z) => {
    const x = abs(x0);
    let d = ell(x, y, z, 0, 1.0, -0.005, 0.145, 0.1, 0.108);
    d = smin(d, cap(x, y, z, [0.095, 0.94, 0], [0.105, 0.52, 0.005], 0.087, 0.064), 0.03);
    return max(d + folds(x, y, z, 0.004), 0.49 - y);
  }, { keep: 0.28 });
  b.part('boots', 0x2a2130, W.leg, [-0.2, -0.01, -0.13], [0.2, 0.54, 0.21], 0.0092, (x0, y, z) => {
    const x = abs(x0);
    let d = cap(x, y, z, [0.105, 0.47, -0.002], [0.108, 0.13, -0.018], 0.066, 0.047);
    d = smin(d, ell(x, y, z, 0.105, 0.38, -0.02, 0.064, 0.12, 0.066), 0.03);
    d = smin(d, ell(x, y, z, 0.112, 0.052, 0.055, 0.052, 0.05, 0.125), 0.04);
    d = min(smax(d, y - 0.5, 0.01), smax(cap(x, y, z, [0.105, 0.52, 0], [0.105, 0.4, 0], 0.08, 0.07), abs(y - 0.485) - 0.032, 0.01));
    d = smin(d, box(x, y, z, 0.11, 0.022, -0.045, 0.04, 0.03, 0.036, 0.01), 0.008);
    return max(d, -y + 0.002);
  }, { keep: 0.28 });
  b.part('buckles', gold, W.leg, [-0.2, 0.05, -0.1], [0.2, 0.33, 0.2], 0.0048, (x0, y, z) => {
    const x = abs(x0);
    const strap = (cy, cz, r, zc) => smax(abs(hypot(x - 0.108, z - zc) - r) - 0.006, abs(y - cy) - 0.013, 0.004);
    const bk = (cy, cz) => smax(box(x, y, z, 0.108, cy, cz, 0.031, 0.026, 0.011, 0.004), -box(x, y, z, 0.108, cy, cz, 0.018, 0.013, 0.05, 0.002), 0.003);
    return min(bk(0.112, 0.085), bk(0.235, 0.05), strap(0.235, 0, 0.066, -0.016));
  }, { keep: 0.35 });
  await b.write();
}

/* ---------- ALBERT EINSTEIN ---------- */
async function einstein() {
  const b = new Builder('einstein');
  seed = 29;
  const knit = 0x8f88b8, shirt = 0xf6efe2, trousers = 0x4a4660, shoe = 0x6b3f2a, white = 0xf4f1f6;
  face(b, {
    skin: 0xe9b48e, iris: 0x3a2a22, browColor: 0xb9b4bf,
    o: { jaw: 0.069, chin: 0.026, cheek: 0.036, nose: 0.007, noseTip: 0.0175, fold: 0.0055 },
    brow: (x, y, z) => {
      let d = 9;
      for (let i = 0; i < 6; i++) { const t = i / 5, bx = mix(0.014, 0.066, t), bz = mix(0.115, 0.084, t), by = 1.723 + 0.017 * sin(t * 2.4); d = min(d, cap(x, y, z, [bx, by, bz], [bx + 0.012, by + 0.011 - t * 0.006, bz + 0.004], 0.0064, 0.0022)); }
      return d;
    },
    wrinkles: (x, y, z) => {
      let d = 9;
      for (let i = 0; i < 3; i++) { const y0 = 1.762 + i * 0.0145, z0 = 0.1035 - i * 0.0055; d = min(d, cap(x, y, z, [0, y0, z0], [0.036 - i * 0.004, y0 + 0.003, z0 - 0.0125], 0.0015, 0.0005)); }
      d = min(d, cap(x, y, z, [0.069, 1.703, 0.077], [0.079, 1.712, 0.062], 0.0011, 0.0005));
      d = min(d, cap(x, y, z, [0.069, 1.699, 0.077], [0.08, 1.696, 0.061], 0.0011, 0.0005));
      d = min(d, cap(x, y, z, [0.026, 1.6845, 0.1015], [0.053, 1.682, 0.091], 0.001, 0.0007));
      return min(d, cap(x, y, z, [0.006, 1.7235, 0.1115], [0.0065, 1.737, 0.11], 0.0012, 0.0006));
    },
  });
  // the hair: a wild corona of tufts
  const tufts = [];
  for (let i = 0; i < 92; i++) {
    const g = (i + 0.5) / 92, el = Math.asin(mix(-0.32, 0.99, g)), az = i * 2.39996;
    const dx = cos(el) * sin(az), dy = sin(el), dz = cos(el) * cos(az);
    if (dz > 0.42 && dy < 0.86) continue; // keep the high forehead clear
    if (dy < -0.05 && dz > 0.05) continue;
    const L = 0.05 + rnd() * 0.062 + (1 - dy) * 0.012, sd = rnd() * 6.28;
    const a = [dx * 0.088, 1.752 + dy * 0.1, dz * 0.104 - 0.018];
    const ox = dx * 1.25 + 0.3 * cos(sd), oy = dy * 0.75 + 0.3 + 0.2 * sin(sd), oz = dz * 0.95 - 0.28;
    const q = hypot(ox, oy, oz);
    const m = [a[0] + (ox / q) * L * 0.6, a[1] + (oy / q) * L * 0.6, a[2] + (oz / q) * L * 0.6];
    const e = [m[0] + (ox / q) * L * 0.62 + 0.016 * cos(sd), m[1] + (oy / q) * L * 0.35 - 0.006, m[2] + (oz / q) * L * 0.55];
    tufts.push(tube([a, m, e], [0.032, 0.0215, 0.0025]));
  }
  b.part('hair', white, (x, y) => { const k = sstep(1.8, 1.98, y) * 0.5; return [['head', 1 - k], ['hair', k]]; }, ...hb([-0.25, 1.6, -0.27], [0.25, 2.02, 0.16]), 0.0072, H((x, y, z) => {
    let d = smax(ell(x, y, z, 0, 1.757, -0.03, 0.106, 0.114, 0.114), 1.68 - y, 0.01);
    d = smax(d, -ell(x, y, z, 0, 1.722, 0.108, 0.08, 0.106, 0.098), 0.014);
    for (const t of tufts) d = smin(d, t(x, y, z), 0.0085);
    return d;
  }), { keep: 0.3, err: 0.004, shade: (x, y, z) => mix(0.66, 1.05, sstep(1.66, 1.95, y)) });
  b.part('moustache', 0xe3dee6, rigid('head'), ...hb([-0.07, 1.6, 0.06], [0.07, 1.68, 0.17]), 0.0033, H((x0, y, z) => {
    const x = abs(x0);
    let d = ell(x, y, z, 0.017, 1.6455, 0.1135, 0.022, 0.0125, 0.014);
    for (let i = 0; i < 7; i++) { const t = i / 6; d = smin(d, cap(x, y, z, [0.005 + t * 0.026, 1.651 - t * 0.004, 0.118 - t * 0.009], [0.009 + t * 0.042, 1.63 - t * 0.004, 0.1185 - t * 0.021], 0.0068, 0.0028), 0.003); }
    return d;
  }), { keep: 0.4, err: 0.003 });

  const torso = (x, y, z, g) => {
    let d = ell(x, y, z, 0, 1.36, -0.012, 0.168 + g, 0.205 + g, 0.122 + g);
    d = smin(d, ell(x, y, z, 0, 1.11, 0.008, 0.148 + g, 0.17 + g, 0.118 + g), 0.09);
    return smin(d, cap(abs(x), y, z, [0, 1.485, -0.02], [0.19, 1.462, -0.015], 0.06 + g), 0.06);
  };
  b.part('sweater', knit, W.torso, [-0.29, 0.97, -0.18], [0.29, 1.58, 0.18], 0.0095, (x, y, z) => {
    let d = torso(x, y, z, 0.012) + folds(x, y, z, 0.0065) + 0.0018 * sin(Math.atan2(x, z) * 46);
    d = smax(d, 1.0 - y, 0.01);
    return smax(d, -smax(abs(x) * 1.15 + (1.405 - y), -z, 0.01), 0.008); // V neck
  }, { keep: 0.3, err: 0.004 });
  b.part('ribbing', 0x716a9c, W.torso, [-0.2, 0.96, -0.17], [0.2, 1.06, 0.17], 0.0075, (x, y, z) => smax(torso(x, y, z, 0.0175) + 0.0022 * sin(Math.atan2(x, z) * 40), abs(y - 1.012) - 0.026, 0.01), { keep: 0.32 });
  b.part('shirt', shirt, W.torso, [-0.12, 1.36, -0.02], [0.12, 1.55, 0.16], 0.0075, (x, y, z) => max(torso(x, y, z, 0.001), abs(x) - 0.1, 1.38 - y), { keep: 0.3 });
  b.part('shirtcollar', shirt, () => [['chest', 1]], [-0.13, 1.43, -0.12], [0.13, 1.58, 0.16], 0.0055, (x, y, z) => {
    const r = hypot(x, (z + 0.022) * 0.95);
    const band = smax(smax(abs(r - 0.08 - (1.54 - y) * 0.2) - 0.0075, abs(y - 1.522) - 0.032, 0.006), 0.012 - abs(x) + (z < 0 ? -9 : 0), 0.006);
    const ax = abs(x);
    const wing = smax(box(ax, y, z, 0.048, 1.482, 0.098, 0.033, 0.034, 0.009, 0.005), (ax - 0.02) * 0.8 + (1.462 - y), 0.004);
    return min(band, wing);
  }, { keep: 0.35 });
  b.part('tie', 0x2f5fa8, () => [['chest', 1]], [-0.03, 1.38, 0.05], [0.03, 1.53, 0.16], 0.0045, (x, y, z) => smin(ell(x, y, z, 0, 1.488, 0.093, 0.017, 0.017, 0.014), cap(x, y, z, [0, 1.475, 0.1], [0, 1.4, 0.117], 0.011, 0.0165), 0.006), { keep: 0.35 });
  for (const s of [1, -1]) {
    const [l, h] = s > 0 ? [0.12, 0.33] : [-0.33, -0.12];
    b.part('sleeve', knit, W.arm, [l, 0.95, -0.12], [h, 1.6, 0.12], 0.009, (x0, y, z) => {
      const x = abs(x0);
      let d = sph(x, y, z, 0.205, 1.475, -0.01, 0.077);
      d = smin(d, cap(x, y, z, [0.225, 1.45, -0.01], [0.236, 1.2, -0.01], 0.067, 0.054), 0.04);
      d = smin(d, cap(x, y, z, [0.236, 1.2, -0.01], [0.24, 1.0, -0.002], 0.056, 0.044), 0.03);
      return max(d + folds(x, y, z, 0.0075), 0.985 - y);
    }, { keep: 0.3 });
    b.part('cuff', 0x716a9c, W.arm, [l, 0.94, -0.12], [h, 1.05, 0.12], 0.0065, (x0, y, z) => smax(hypot(abs(x0) - 0.24, z) - 0.043 - 0.0016 * sin(Math.atan2(z, abs(x0) - 0.24) * 20), abs(y - 0.985) - 0.024, 0.012), { keep: 0.35 });
  }
  hands(b, 0xe9b48e);
  b.part('trousers', trousers, W.leg, [-0.22, 0.05, -0.16], [0.22, 1.08, 0.16], 0.0105, (x0, y, z) => {
    const x = abs(x0);
    let d = ell(x, y, z, 0, 0.995, 0, 0.147, 0.095, 0.114);
    d = smin(d, cap(x, y, z, [0.093, 0.93, 0], [0.105, 0.52, 0.005], 0.091, 0.073), 0.03);
    d = smin(d, cap(x, y, z, [0.105, 0.52, 0.005], [0.11, 0.1, -0.012], 0.073, 0.07), 0.02);
    d += folds(x, y, z, 0.0055) - 0.006 * sstep(0.03, 0, abs(x - 0.105)) * sstep(0, 0.05, z);
    return max(d, 0.085 - y);
  }, { keep: 0.28 });
  b.part('shoes', shoe, W.leg, [-0.19, -0.01, -0.12], [0.19, 0.16, 0.21], 0.0075, (x0, y, z) => {
    const x = abs(x0);
    let d = ell(x, y, z, 0.112, 0.055, 0.05, 0.054, 0.052, 0.13);
    d = smin(d, cap(x, y, z, [0.11, 0.12, -0.02], [0.11, 0.05, -0.03], 0.048, 0.05), 0.03);
    return max(d, 0.012 - y);
  }, { keep: 0.3 });
  b.part('soles', 0x2c1f26, W.leg, [-0.19, -0.01, -0.12], [0.19, 0.04, 0.21], 0.006, (x0, y, z) => smax(ell(abs(x0), 0.04, z, 0.112, 0.04, 0.045, 0.06, 0.05, 0.14), abs(y - 0.012) - 0.011, 0.004), { keep: 0.3 });
  await b.write();
}

/* ---------- shared garments for the wider cast ---------- */
W.gown = (x, y) => {
  const u = sstep(0.9, 1.05, y), l = sstep(-0.13, 0.13, x), k = (1 - sstep(0.36, 0.64, y)) * 0.55, d = 1 - u;
  return [['hips', u], ['thighL', d * l * 0.66 * (1 - k)], ['shinL', d * l * 0.66 * k], ['coatL', d * l * 0.34], ['thighR', d * (1 - l) * 0.66 * (1 - k)], ['shinR', d * (1 - l) * 0.66 * k], ['coatR', d * (1 - l) * 0.34]];
};
const CHEST = () => [['chest', 1]];
const torsoOf = ({ c = 0.168, cz = 0.12, w = 0.142, wz = 0.108, sh = 0.19, bust = 0 }) => (x, y, z, g) => {
  let d = ell(x, y, z, 0, 1.36, -0.012, c + g, 0.205 + g, cz + g);
  d = smin(d, ell(x, y, z, 0, 1.09, 0.002, w + g, 0.18 + g, wz + g), 0.09);
  if (bust) d = smin(d, ell(abs(x), y, z, 0.062, 1.365, 0.07, 0.058 + g, 0.056 + g, 0.05 + bust + g), 0.05);
  return smin(d, cap(abs(x), y, z, [0, 1.485, -0.02], [sh, 1.465, -0.015], 0.057 + g), 0.06);
};
function sleeves(b, name, color, { r = 0.066, wrist = 0.046, puff = 0, flare = 0, end = 0.985, fold = 0.006 }) {
  for (const s of [1, -1]) {
    const [l, h] = s > 0 ? [0.1, 0.37] : [-0.37, -0.1];
    b.part(name, color, W.arm, [l, end - 0.02, -0.15], [h, 1.62, 0.15], 0.0092, (x0, y, z) => {
      const x = abs(x0);
      let d = sph(x, y, z, 0.208, 1.474, -0.01, 0.075 + puff);
      d = smin(d, cap(x, y, z, [0.226, 1.45, -0.01], [0.236, 1.2, -0.01], r + puff * 0.5, r * 0.82), 0.04);
      d = smin(d, cap(x, y, z, [0.236, 1.2, -0.01], [0.24, 0.96, -0.002], r * 0.82, wrist + flare), 0.03);
      return max(d + folds(x, y, z, fold), end - y);
    }, { keep: 0.28 });
  }
}
function cuffs(b, name, color, { r = 0.047, y = 0.985, h = 0.022 } = {}) {
  for (const s of [1, -1]) {
    const [l, k] = s > 0 ? [0.14, 0.34] : [-0.34, -0.14];
    b.part(name, color, W.arm, [l, y - h - 0.02, -0.12], [k, y + h + 0.02, 0.12], 0.0062, (x, yy, z) => smax(hypot(abs(x) - 0.24, z) - r, abs(yy - y) - h, 0.009), { keep: 0.34 });
  }
}
function trousers(b, color, k = 1) {
  b.part('trousers', color, W.leg, [-0.22, 0.05, -0.16], [0.22, 1.08, 0.16], 0.0105, (x0, y, z) => {
    const x = abs(x0);
    let d = ell(x, y, z, 0, 0.995, 0, 0.143 * k, 0.095, 0.11 * k);
    d = smin(d, cap(x, y, z, [0.093, 0.93, 0], [0.105, 0.52, 0.005], 0.088 * k, 0.07 * k), 0.03);
    d = smin(d, cap(x, y, z, [0.105, 0.52, 0.005], [0.11, 0.1, -0.012], 0.07 * k, 0.066 * k), 0.02);
    return max(d + folds(x, y, z, 0.005) - 0.006 * sstep(0.03, 0, abs(x - 0.105)) * sstep(0, 0.05, z), 0.085 - y);
  }, { keep: 0.28 });
}
function shoes(b, color, { heel = 0, k = 1, top = 0.16 } = {}) {
  b.part('shoes', color, W.leg, [-0.19, -0.01, -0.12], [0.19, top + 0.02, 0.21], 0.0075, (x0, y, z) => {
    const x = abs(x0);
    let d = ell(x, y, z, 0.112, 0.052, 0.045, 0.052 * k, 0.05, 0.124);
    d = smin(d, cap(x, y, z, [0.11, top, -0.02], [0.11, 0.05, -0.03], 0.047 * k, 0.048 * k), 0.03);
    if (heel) d = smin(d, box(x, y, z, 0.11, 0.024, -0.05, 0.028, 0.03, 0.028, 0.008), 0.008);
    return max(d, 0.004 - y, y - top);
  }, { keep: 0.3 });
  b.part('soles', 0x1d1420, W.leg, [-0.19, -0.01, -0.12], [0.19, 0.04, 0.21], 0.006, (x0, y, z) => smax(ell(abs(x0), 0.04, z, 0.112, 0.04, 0.043, 0.057 * k, 0.05, 0.132), abs(y - 0.012) - 0.011, 0.004), { keep: 0.3 });
}
/** long skirt or robe that follows both the legs and the cloth bones */
function gown(b, name, color, { y0 = 0.14, rx = 0.15, rz = 0.115, fx = 0.15, fz = 0.15, pleats = 12, depth = 0.035, shade, band = 0, bare = false }) {
  const f = (g) => (x, y, z) => {
    const t = clamp((1.07 - y) / (1.07 - y0), 0, 1), a = Math.atan2(x, z), RX = rx + fx * t ** 0.8 + g, RZ = rz + fz * t ** 0.8 + g;
    return smax((hypot(x / RX, z / RZ) - 1 - depth * t * sin(a * pleats + sin(y * 7) * 0.4)) * min(RX, RZ), max(y - 1.09, y0 + 0.008 * sin(a * pleats) - y), 0.012);
  };
  b.part(name, color, W.gown, [-rx - fx - 0.05, y0 - 0.03, -rz - fz - 0.05], [rx + fx + 0.05, 1.12, rz + fz + 0.05], 0.0112, f(0), { keep: 0.24, shade: shade ?? ((x, y) => mix(0.8, 1.04, sstep(y0, 1, y))) });
  if (band) b.part('hem', band, W.gown, [-rx - fx - 0.06, y0 - 0.03, -rz - fz - 0.06], [rx + fx + 0.06, y0 + 0.09, rz + fz + 0.06], 0.0085, (x, y, z) => smax(f(0.006)(x, y, z), y - y0 - 0.045, 0.004), { keep: 0.24 });
  if (!bare) b.part('stockings', 0x2a2433, W.leg, [-0.19, 0.08, -0.1], [0.19, 0.5, 0.1], 0.01, (x, y, z) => smax(cap(abs(x), y, z, [0.105, 0.5, 0], [0.11, 0.08, -0.018], 0.052, 0.04), abs(y - 0.28) - 0.2, 0.01), { keep: 0.2 });
}
/** jacket with notched lapels, closed by one button */
function jacket(b, color, dark, torso, { open = 1.2, len = 0.9 } = {}) {
  const V = (x, y) => abs(x) - max(0.004, (y - open) * 0.36);
  b.part('jacket', color, (x, y) => (y < 1.04 ? W.skirt(x, y) : W.torso(x, y)), [-0.3, len - 0.02, -0.19], [0.3, 1.6, 0.2], 0.0095, (x, y, z) => {
    let d = torso(x, y, z, 0.024) + folds(x, y, z, 0.004);
    d = smin(d, smax((hypot(x / 0.178, z / 0.142) - 1) * 0.142, abs(y - (len + 1.08) / 2) - (1.08 - len) / 2, 0.012), 0.05);
    d = smax(d, -torso(x, y, z, 0.006), 0.006);
    d = smax(d, len + 0.12 * max(0, 0.05 - abs(x)) - y, 0.008);
    return z > 0 ? smax(d, -V(x, y), 0.006) : d;
  }, { keep: 0.27, err: 0.004 });
  b.part('lapel', dark, W.torso, [-0.19, open - 0.02, 0], [0.19, 1.54, 0.2], 0.0062, (x, y, z) => smax(smax(abs(torso(x, y, z, 0.031)) - 0.006, abs(V(x, y) - 0.016 - 0.014 * sstep(open, 1.4, y)) - (0.012 + 0.02 * sstep(open, 1.42, y)), 0.004), max(open - y, y - 1.49, -z + 0.01), 0.004), { keep: 0.3 });
  b.part('buttons', 0x1a1420, W.torso, [-0.03, len, 0.06], [0.03, 1.25, 0.2], 0.0035, (x, y, z) => { let d = 9; for (const yy of [open - 0.03, open - 0.11]) d = min(d, smax(hypot(x, y - yy) - 0.0085, abs(torso(x, y, z, 0.028)) - 0.006, 0.003)); return d; }, { keep: 0.4 });
}
function shirtAndTie(b, torso, { shirt = 0xf8f2e6, tie, waist, wing = false }) {
  b.part('shirt', shirt, W.torso, [-0.12, 1.28, -0.02], [0.12, 1.55, 0.17], 0.0075, (x, y, z) => max(torso(x, y, z, 0.006), abs(x) - 0.1, 1.3 - y), { keep: 0.3 });
  b.part('shirtcollar', shirt, CHEST, [-0.12, 1.45, -0.12], [0.12, 1.59, 0.13], 0.0054, (x, y, z) => {
    const r = hypot(x, (z + 0.022) * 0.95), band = smax(smax(abs(r - 0.077 - (1.54 - y) * 0.14) - 0.0075, abs(y - 1.53) - 0.036, 0.006), 0.008 - abs(x) + (z < 0 ? -9 : 0), 0.006), ax = abs(x);
    return wing ? min(band, smax(box(ax, y, z, 0.026, 1.535, 0.079, 0.02, 0.019, 0.007, 0.004), ax * 0.9 + (1.51 - y) - 0.026, 0.004)) : min(band, smax(box(ax, y, z, 0.045, 1.485, 0.098, 0.03, 0.03, 0.009, 0.005), (ax - 0.02) * 0.8 + (1.465 - y), 0.004));
  }, { keep: 0.35 });
  b.part('tie', tie, CHEST, [-0.05, 1.28, 0.05], [0.05, 1.54, 0.18], 0.0045, (x, y, z) => wing
    ? smin(ell(abs(x), y, z, 0.027, 1.5, 0.088, 0.024, 0.016, 0.01), ell(x, y, z, 0, 1.5, 0.095, 0.01, 0.012, 0.01), 0.005)
    : smin(ell(x, y, z, 0, 1.492, 0.09, 0.016, 0.017, 0.014), smax(abs(torso(x, y, z, 0.012)) - 0.009, max(abs(x) - 0.012 - (1.48 - y) * 0.06, y - 1.485, 1.29 - y, -z), 0.004), 0.006), { keep: 0.35 });
  if (waist) {
    b.part('waistcoat', waist, W.torso, [-0.2, 0.95, 0], [0.2, 1.46, 0.19], 0.0095, (x, y, z) => smax(torso(x, y, z, 0.014), max(-(abs(x) - (y - 1.3) * 0.5), abs(x) - 0.15, y - 1.45, 0.97 - y), 0.008), { keep: 0.28 });
    b.part('wbuttons', 0xe0b050, W.torso, [-0.02, 1.0, 0.07], [0.02, 1.32, 0.17], 0.0034, (x, y, z) => { let d = 9; for (let i = 0; i < 4; i++) d = min(d, smax(hypot(x, y - 1.06 - i * 0.065) - 0.007, abs(torso(x, y, z, 0.018)) - 0.005, 0.002)); return d; }, { keep: 0.4 });
  }
}
/** strands combed from `from` points over the skull to `to` points */
function combed(b, color, paths, { weights = rigid('head'), base, shade, lo = [-0.2, 1.52, -0.24], hi = [0.2, 1.96, 0.16], blend = 0.004, name = 'hair' }) {
  b.part(name, color, weights, ...hb(lo, hi), 0.0066, H((x, y, z) => { let d = base ? base(x, y, z) : 9; for (const p of paths) d = smin(d, p(x, y, z), blend); return d; }), { keep: 0.3, err: 0.004, shade: shade ?? ((x, y, z) => mix(0.7, 1.1, sstep(1.66, 1.9, y)) * (z < -0.05 ? 0.92 : 1)) });
}
const onSkull = (az, el, k = 1) => [sin(az) * cos(el) * 0.1 * k, 1.75 + sin(el) * 0.113 * k, cos(az) * cos(el) * 0.118 * k - 0.018];
const skullCap = (g, front) => (x, y, z) => smax(smax(ell(x, y, z, 0, 1.752, -0.022, 0.1 + g, 0.112 + g, 0.115 + g), 1.665 - y, 0.01), -ell(x, y, z, 0, front, 0.115, 0.077, 0.1, 0.095), 0.012);
function beard(b, color, { len = 0.09, n = 38, wide = 1, curl = 0, r = 0.0165, moustache: m = 1 }) {
  const P = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), az = mix(-1.5, 1.5, u), q = 1 - abs(az) / 1.5, ph = rnd() * 6.28, layer = i % 3;
    const y0 = 1.69 - 0.052 * q ** 0.6 - layer * 0.013, top = [sin(az) * 0.086 * wide, y0, cos(az) * 0.092 + 0.004 * q], L = len * (0.42 + 0.58 * q) * (0.8 + rnd() * 0.35);
    const pts = [], rs = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push([top[0] * (1 - t * 0.42) + sin(t * 9 + ph) * curl, y0 - 0.02 - L * t, top[2] + 0.014 * sin(t * PI) * q + 0.006 + cos(t * 9 + ph) * curl]); rs.push(mix(r, 0.004, t * t)); }
    P.push(tube(pts, rs));
  }
  b.part('beard', color, rigid('head'), ...hb([-0.13, 1.6 - len - 0.06, -0.03], [0.13, 1.72, 0.17]), 0.0056, H((x, y, z) => {
    let d = 9; for (const p of P) d = smin(d, p(x, y, z), 0.006);
    return smax(d, -ell(x, y, z, 0, 1.628, 0.118, 0.024, 0.0085, 0.03), 0.008);
  }), { keep: 0.32, err: 0.004, shade: (x, y) => mix(0.72, 1.06, sstep(1.5, 1.66, y)) });
  if (m) moustache(b, color, m);
}
function moustache(b, color, k = 1, curl = 0) {
  b.part('moustache', color, rigid('head'), ...hb([-0.08, 1.6, 0.06], [0.08, 1.69, 0.17]), 0.0033, H((x0, y, z) => {
    const x = abs(x0);
    let d = ell(x, y, z, 0.016, 1.6455, 0.1125, 0.02 * k, 0.0095 * k, 0.012);
    d = smin(d, cap(x, y, z, [0.016, 1.646, 0.114], [0.038 * k, 1.636 + curl * 0.4, 0.1015], 0.0085 * k, 0.005), 0.006);
    return smin(d, cap(x, y, z, [0.038 * k, 1.636 + curl * 0.4, 0.1015], [0.053 * k, 1.63 + curl, 0.086], 0.005, 0.0018), 0.004);
  }), { keep: 0.4, err: 0.003 });
}
const browArc = (lift, w, thick, soft = 0) => (x, y, z) => min(cap(x, y, z, [0.015, 1.7235 + soft, 0.1135], [0.043, 1.7365 + lift, 0.1015], thick, thick * 0.9), cap(x, y, z, [0.043, 1.7365 + lift, 0.1015], [0.066 * w, 1.73 + lift, 0.079], thick * 0.9, thick * 0.3));
const mouth = (w = 0.026) => (x, y, z) => cap(x, y, z, [0, 1.6285, 0.1055], [w, 1.628, 0.0985], 0.0015, 0.0009);
const glasses = (b, color) => b.part('glasses', color, rigid('head'), ...hb([-0.12, 1.66, -0.03], [0.12, 1.75, 0.15]), 0.0026, H((x0, y, z) => {
  const x = abs(x0), q = hypot(x - 0.037, y - 1.7015);
  let d = hypot(q - 0.0255, z - (0.119 - (x - 0.037) * 0.28)) - 0.0024;
  d = min(d, cap(x, y, z, [0, 1.707, 0.1255], [0.0125, 1.707, 0.1245], 0.002)); return min(d, cap(x, y, z, [0.062, 1.705, 0.11], [0.102, 1.703, 0.0], 0.002));
}), { keep: 0.45 });

/* ---------- GALILEO GALILEI ---------- */
async function galileo() {
  const b = new Builder('galileo'); seed = 41;
  const skin = 0xe6ae84, robe = 0x8c2740, dark = 0x331629, linen = 0xfbf4e2, hairC = 0x8a6a55;
  face(b, { skin, iris: 0x5a7a3a, browColor: 0x6d5142, o: { jaw: 0.068, chin: 0.024, cheek: 0.033, nose: 0.012, noseTip: 0.015, fold: 0.004 }, brow: browArc(0.001, 1.06, 0.0062),
    wrinkles: (x, y, z) => { let d = 9; for (let i = 0; i < 2; i++) d = min(d, cap(x, y, z, [0, 1.766 + i * 0.016, 0.103 - i * 0.006], [0.034, 1.768 + i * 0.016, 0.091 - i * 0.006], 0.0014, 0.0005)); return min(d, cap(x, y, z, [0.0065, 1.7235, 0.1125], [0.007, 1.739, 0.1105], 0.0012, 0.0006)); } });
  const P = []; for (let i = 0; i < 46; i++) { const u = (i + 0.5) / 46, az = mix(0.95, 2 * PI - 0.95, u), el = 0.15 + rnd() * 0.75, a = onSkull(az, el, 1.02), m = onSkull(az + 0.12, el - 0.42, 1.12), e = onSkull(az + 0.3, el - 0.85, 1.2); P.push(tube([a, m, e], [0.018, 0.017, 0.004])); }
  combed(b, hairC, P, { base: (x, y, z) => smax(skullCap(0.006, 1.775)(x, y, z), 0.02 - 0.09 * sstep(1.72, 1.86, y) + z - 0.05, 0.01) });
  beard(b, hairC, { len: 0.125, n: 40, r: 0.0165, curl: 0.004 });
  const T = torsoOf({ c: 0.176, cz: 0.128, w: 0.156, wz: 0.124 });
  b.part('robe', robe, W.torso, [-0.3, 0.98, -0.2], [0.3, 1.59, 0.21], 0.0098, (x, y, z) => smax(T(x, y, z, 0.022) + folds(x, y, z, 0.005), 1.0 - y, 0.01), { keep: 0.28 });
  b.part('trim', dark, W.torso, [-0.05, 1.0, 0.08], [0.05, 1.5, 0.21], 0.006, (x, y, z) => smax(smax(T(x, y, z, 0.031), -T(x, y, z, 0.01), 0.004), max(abs(x) - 0.026, y - 1.49, -z), 0.005), { keep: 0.3 });
  b.part('wbuttons', 0xe0a63a, W.torso, [-0.02, 1.02, 0.1], [0.02, 1.46, 0.22], 0.0036, (x, y, z) => { let d = 9; for (let i = 0; i < 7; i++) d = min(d, smax(hypot(x, y - 1.06 - i * 0.055) - 0.009, abs(T(x, y, z, 0.035)) - 0.006, 0.003)); return d; }, { keep: 0.4 });
  b.part('bigcollar', linen, (x, y) => (y > 1.53 ? W.neck(x, y) : [['chest', 1]]), [-0.2, 1.38, -0.2], [0.2, 1.59, 0.2], 0.0068, (x, y, z) => {
    const flat = smax(abs(T(x, y, z, 0.042)) - 0.0075, max(abs(x) - 0.15, abs(z + 0.005) - 0.19, 1.42 - y, (abs(x) < 0.02 && z > 0 ? 0.012 - abs(x) : -9)), 0.008), r = hypot(x, z + 0.024);
    return smin(flat, smax(abs(r - 0.081) - 0.008, abs(y - 1.525) - 0.033, 0.006), 0.012);
  }, { keep: 0.3 });
  gown(b, 'robeskirt', robe, { y0: 0.17, rx: 0.17, rz: 0.13, fx: 0.12, fz: 0.13, pleats: 11, depth: 0.05, band: dark });
  b.part('belt', dark, W.torso, [-0.22, 1.02, -0.18], [0.22, 1.1, 0.19], 0.0075, (x, y, z) => smax(T(x, y, z, 0.036), abs(y - 1.06) - 0.019, 0.006), { keep: 0.3 });
  sleeves(b, 'sleeve', dark, { r: 0.07, wrist: 0.05, flare: 0.006, puff: 0.006, end: 0.99 });
  b.part('cape', robe, CHEST, [-0.37, 1.3, -0.2], [0.37, 1.65, 0.2], 0.0095, (x, y, z) => smax(smin(cap(abs(x), y, z, [0.17, 1.495, -0.014], [0.232, 1.41, -0.012], 0.102, 0.11), 9, 0.01), 1.375 - y + 0.01 * sin(z * 60), 0.008), { keep: 0.28 });
  cuffs(b, 'lace', linen, { r: 0.055, y: 0.985, h: 0.024 }); hands(b, skin); shoes(b, 0x3a2220, { top: 0.2 }); await b.write();
}

/* ---------- C. V. RAMAN ---------- */
async function raman() {
  const b = new Builder('raman'); seed = 53;
  const skin = 0xa86a42, suit = 0x3a3350, dark = 0x282238;
  face(b, { skin, iris: 0x33201a, browColor: 0x1e161a, o: { jaw: 0.066, chin: 0.024, cheek: 0.034, nose: 0.009, noseTip: 0.0155, fold: 0.0035 }, brow: browArc(0.0015, 1.08, 0.0064), wrinkles: mouth(0.028) });
  // side hair under the turban
  const P = []; for (let i = 0; i < 26; i++) { const az = mix(1.25, 2 * PI - 1.25, i / 25), a = onSkull(az, 0.12, 1.02), e = onSkull(az + 0.05, -0.62, 1.03); P.push(tube([a, e], [0.013, 0.006])); }
  combed(b, 0x1b1418, P, {});
  const wrap = (x, y, z) => { const v = y + abs(x) * 0.62 - z * 0.05; return 0.0052 * abs(sin(v * 88)) ** 0.7; };
  b.part('turban', 0xf4e3bd, rigid('head'), ...hb([-0.19, 1.68, -0.21], [0.19, 1.96, 0.18]), 0.0062, H((x, y, z) => {
    let d = ell(x, y, z, 0, 1.815, -0.018, 0.13, 0.096, 0.146) - wrap(x, y, z);
    d = smin(d, ell(x, y, z, 0.03, 1.893, -0.03, 0.066, 0.034, 0.08), 0.02);
    return smax(d, 1.752 + abs(x) * 0.12 + z * 0.12 - y, 0.014);
  }), { keep: 0.34, err: 0.003, shade: (x, y, z) => 0.9 + 0.16 * abs(sin((y + abs(x) * 0.62 - z * 0.05) * 88)) });
  b.part('band', 0xe0567f, rigid('head'), ...hb([-0.16, 1.74, -0.19], [0.16, 1.93, 0.17]), 0.0056, H((x, y, z) => smax(ell(x, y, z, 0, 1.815, -0.018, 0.1385, 0.104, 0.154), abs(y - 1.792 - x * 0.42) - 0.0095, 0.004)), { keep: 0.32 });
  const T = torsoOf({ c: 0.17, w: 0.146, wz: 0.114 });
  shirtAndTie(b, T, { tie: 0xe0567f }); jacket(b, suit, dark, T, { open: 1.25, len: 0.9 });
  b.part('hanky', 0xf4e3bd, CHEST, [0.06, 1.36, 0.06], [0.16, 1.46, 0.2], 0.005, (x, y, z) => smax(abs(T(x, y, z, 0.03)) - 0.007, max(abs(x - 0.112) - 0.02, abs(y - 1.4) - 0.02 + abs(x - 0.112) * 0.7), 0.004), { keep: 0.35 });
  sleeves(b, 'sleeve', suit, { r: 0.063, wrist: 0.047 }); cuffs(b, 'cuff', 0xf8f2e6, { r: 0.043, y: 0.972, h: 0.016 }); hands(b, skin); trousers(b, suit, 0.97); shoes(b, 0x2a1b1c); await b.write();
}

/* ---------- ARCHIMEDES ---------- */
async function archimedes() {
  const b = new Builder('archimedes'); seed = 67;
  const skin = 0xd9996a, wool = 0xf5ead2, cloak = 0x1f9c94, white = 0xf1ece6, gold = 0xe0a63a;
  face(b, { skin, iris: 0x2d7f86, browColor: 0xe2dbd6, o: { jaw: 0.071, chin: 0.026, cheek: 0.034, nose: 0.01, noseTip: 0.0145, fold: 0.0045 },
    brow: (x, y, z) => { let d = 9; for (let i = 0; i < 5; i++) { const t = i / 4, bx = mix(0.014, 0.062, t), bz = mix(0.115, 0.086, t), by = 1.725 + 0.013 * sin(t * 2.5); d = min(d, cap(x, y, z, [bx, by, bz], [bx + 0.011, by + 0.008 - t * 0.006, bz + 0.003], 0.0068, 0.0025)); } return d; },
    wrinkles: (x, y, z) => { let d = 9; for (let i = 0; i < 2; i++) d = min(d, cap(x, y, z, [0, 1.764 + i * 0.015, 0.1035 - i * 0.0055], [0.036, 1.767 + i * 0.015, 0.091 - i * 0.0055], 0.0015, 0.0005)); return d; } });
  const curls = []; for (let i = 0; i < 88; i++) { const el = Math.asin(mix(-0.45, 1, (i + 0.5) / 88)), az = i * 2.39996, p = onSkull(az, el, 1.07); if (cos(az) * cos(el) > 0.45 && sin(el) < 0.62) continue; curls.push([...p, 0.021 + rnd() * 0.007]); }
  const headcurl = (x, y, z) => { let d = skullCap(0.004, 1.76)(x, y, z); for (const c of curls) d = smin(d, sph(x, y, z, c[0], c[1], c[2], c[3]), 0.005); return d; };
  combed(b, white, [], { base: headcurl });
  b.part('wreath', gold, rigid('head'), ...hb([-0.16, 1.74, -0.18], [0.16, 1.85, 0.15]), 0.0048, H((x, y, z) => { const a = Math.atan2(x, z + 0.018), r = hypot(x / 0.122, (z + 0.018) / 0.138), yy = 1.793 - cos(a) * 0.012; return smax((abs(r - 1) - 0.055) * 0.125, abs(y - yy) - 0.0085 - 0.0065 * abs(sin(a * 13)), 0.004); }), { keep: 0.36 });
  beard(b, white, { len: 0.12, n: 44, wide: 1.06, curl: 0.011, r: 0.018 });
  const T = torsoOf({ c: 0.186, cz: 0.13, w: 0.15, wz: 0.116, sh: 0.2 });
  b.part('body', skin, W.torso, [-0.28, 1.1, -0.18], [0.28, 1.58, 0.19], 0.0098, (x, y, z) => { let d = T(x, y, z, 0); d = smin(d, ell(abs(x), y, z, 0.078, 1.4, 0.082, 0.078, 0.056, 0.04), 0.03); return smax(d, 1.12 - y, 0.01); }, { keep: 0.28 });
  b.part('tunic', wool, W.torso, [-0.28, 0.99, -0.19], [0.28, 1.6, 0.2], 0.0095, (x, y, z) => smax(smax(T(x, y, z, 0.016) + folds(x, y, z, 0.008), 1.0 - y, 0.01), y - 1.42 - x * 0.95, 0.01), { keep: 0.28 });
  b.part('himation', cloak, (x, y) => W.torso(x, y), [-0.3, 0.98, -0.22], [0.31, 1.64, 0.23], 0.0095, (x, y, z) => smax(T(x, y, z, 0.044) + 0.009 * sin((y - x * 0.85) * 120), abs(y - 1.3 - x * 1.05) - 0.08, 0.014), { keep: 0.28 });
  b.part('brooch', gold, CHEST, [0.09, 1.42, 0.03], [0.2, 1.54, 0.18], 0.0045, (x, y, z) => smax(hypot(x - 0.14, y - 1.475) - 0.025, abs(T(x, y, z, 0.055)) - 0.01, 0.005), { keep: 0.35 });
  const kilt = (g) => (x, y, z) => { const t = clamp((1.07 - y) / 0.55, 0, 1), a = Math.atan2(x, z), rx = 0.168 + t * 0.09 + g, rz = 0.13 + t * 0.09 + g; return smax((hypot(x / rx, z / rz) - 1 - 0.06 * t * sin(a * 13)) * min(rx, rz), max(y - 1.085, 0.52 + 0.012 * sin(a * 13) - y), 0.012); };
  b.part('kilt', wool, W.gown, [-0.32, 0.48, -0.3], [0.32, 1.11, 0.3], 0.0108, kilt(0), { keep: 0.25, shade: (x, y) => mix(0.84, 1.03, sstep(0.52, 1, y)) });
  b.part('hem', cloak, W.gown, [-0.33, 0.48, -0.31], [0.33, 0.6, 0.31], 0.0085, (x, y, z) => smax(kilt(0.006)(x, y, z), y - 0.562, 0.004), { keep: 0.24 });
  b.part('belt', 0x8a5a2c, W.torso, [-0.22, 1.02, -0.18], [0.22, 1.11, 0.19], 0.0075, (x, y, z) => smax(T(x, y, z, 0.034), abs(y - 1.065) - 0.02, 0.006), { keep: 0.3 });
  for (const s of [1, -1]) {
    const [l, h] = s > 0 ? [0.12, 0.34] : [-0.34, -0.12];
    b.part('limb', skin, W.arm, [l, 0.93, -0.12], [h, 1.6, 0.12], 0.0092, (x0, y, z) => { const x = abs(x0); let d = sph(x, y, z, 0.212, 1.475, -0.01, 0.073); d = smin(d, cap(x, y, z, [0.226, 1.45, -0.01], [0.236, 1.2, -0.01], 0.056, 0.042), 0.03); d = smin(d, ell(x, y, z, 0.236, 1.35, 0.012, 0.05, 0.075, 0.052), 0.025); d = smin(d, cap(x, y, z, [0.236, 1.17, -0.008], [0.24, 0.95, 0], 0.045, 0.029), 0.02); return d; }, { keep: 0.28 });
    b.part('bracer', 0x8a5a2c, W.arm, [l, 0.98, -0.1], [h, 1.13, 0.1], 0.0066, (x0, y, z) => smax(cap(abs(x0), y, z, [0.237, 1.2, -0.007], [0.24, 0.95, 0], 0.052, 0.038), abs(y - 1.055) - 0.05, 0.008), { keep: 0.32 });
  }
  hands(b, skin);
  b.part('limb', skin, W.leg, [-0.2, 0.0, -0.13], [0.2, 0.98, 0.2], 0.0102, (x0, y, z) => { const x = abs(x0); let d = cap(x, y, z, [0.095, 0.94, 0], [0.105, 0.52, 0.005], 0.082, 0.056); d = smin(d, cap(x, y, z, [0.105, 0.5, 0], [0.11, 0.1, -0.018], 0.052, 0.036), 0.03); d = smin(d, ell(x, y, z, 0.106, 0.37, -0.024, 0.052, 0.11, 0.05), 0.03); d = smin(d, ell(x, y, z, 0.112, 0.046, 0.05, 0.043, 0.036, 0.112), 0.03); return max(d, 0.02 - y); }, { keep: 0.26 });
  b.part('sandals', 0x7a4a26, W.leg, [-0.2, -0.01, -0.13], [0.2, 0.34, 0.2], 0.0062, (x0, y, z) => {
    const x = abs(x0); let d = smax(ell(x, 0.03, z, 0.112, 0.03, 0.048, 0.056, 0.05, 0.13), abs(y - 0.013) - 0.012, 0.004);
    const leg = cap(x, y, z, [0.105, 0.5, 0], [0.11, 0.1, -0.018], 0.064, 0.044), foot = ell(x, y, z, 0.112, 0.046, 0.05, 0.05, 0.043, 0.118);
    for (const [c, k] of [[0.13, 0.9], [0.2, -0.9], [0.27, 0.9]]) d = min(d, smax(leg, abs(y - c - (x - 0.108) * k) - 0.008, 0.004));
    for (const c of [0.09, 0.03]) d = min(d, smax(foot, abs(z - c) - 0.009, 0.004)); return d;
  }, { keep: 0.3 });
  await b.write();
}

/* ---------- MARIE CURIE ---------- */
async function curie() {
  const b = new Builder('curie'); seed = 79;
  const skin = 0xf6d2b4, dress = 0x2e3a5c, dark = 0x1e2743, glow = 0x9dff7a;
  face(b, { skin, iris: 0x5f86a8, browColor: 0x7a5a3e, lip: 0xc4574f, eye: 1.8, o: { jaw: 0.056, chin: 0.018, cheek: 0.03, nose: -0.007, noseTip: 0.0088, wing: 0.0088, fold: 0.0008 }, brow: browArc(0.004, 1.02, 0.0036, 0.0095), wrinkles: mouth(0.022) });
  const P = []; for (const s of [1, -1]) for (let i = 0; i < 19; i++) {
    const u = i / 18, az = mix(0.05, 2.7, u), a = onSkull(az, mix(0.78, -0.25, sstep(0, 0.45, u)), 1.03), m = onSkull(az * 0.95 + 0.25, mix(0.95, 0.42, u), 1.1 + rnd() * 0.05), e = [0.03 * sin(i * 2), 1.872, -0.055 + 0.02 * cos(i * 2)];
    const w = 0.006 * (rnd() - 0.5); P.push(curve([[s * a[0], a[1], a[2]], [s * m[0] * 1.02, m[1] + w, m[2]], [s * m[0] * 0.55 + e[0] * 0.4, mix(m[1], 1.88, 0.6), mix(m[2], -0.06, 0.6)], e], [0.012, 0.0195, 0.018, 0.012]));
  }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.034; P.push(curve([[cos(a) * r, 1.898 + 0.012 * sin(a * 1.7), -0.062 + sin(a) * r], [cos(a + 1.1) * r * 0.9, 1.916, -0.062 + sin(a + 1.1) * r * 0.9], [cos(a + 2.1) * r * 0.5, 1.928, -0.062 + sin(a + 2.1) * r * 0.5]], [0.013, 0.013, 0.006])); }
  for (const [x, y, z, dx] of [[0.07, 1.79, 0.075, 0.02], [-0.075, 1.78, 0.07, -0.02], [0.03, 1.835, 0.088, 0.018], [0.098, 1.7, 0.02, 0.01], [-0.098, 1.7, 0.02, -0.01]]) P.push(curve([[x, y, z], [x + dx, y - 0.012, z + 0.014], [x + dx * 1.3, y - 0.045, z + 0.004]], [0.006, 0.0045, 0.0015]));
  combed(b, 0xb98a5c, P, { base: skullCap(0.006, 1.735), blend: 0.005 });
  const T = torsoOf({ c: 0.15, cz: 0.108, w: 0.112, wz: 0.092, sh: 0.18, bust: 0.004 });
  b.part('dress', dress, W.torso, [-0.27, 0.99, -0.17], [0.27, 1.59, 0.19], 0.0092, (x, y, z) => smax(T(x, y, z, 0.013) + folds(x, y, z, 0.0035) + 0.0015 * sin(x * 160) * (z > 0 ? 1 : 0), 1.0 - y, 0.01), { keep: 0.3 });
  b.part('collar', dark, (x, y) => (y > 1.53 ? W.neck(x, y) : [['chest', 1]]), [-0.12, 1.44, -0.12], [0.12, 1.61, 0.1], 0.0056, (x, y, z) => smax(hypot(x, z + 0.024) - 0.07 - (1.56 - y) * 0.25, abs(y - 1.53) - 0.044, 0.006), { keep: 0.34 });
  b.part('lace', 0xfaf3e6, W.neck, [-0.1, 1.55, -0.12], [0.1, 1.6, 0.08], 0.0046, (x, y, z) => smax(abs(hypot(x, z + 0.024) - 0.071 - 0.002 * sin(Math.atan2(x, z) * 18)) - 0.005, abs(y - 1.577) - 0.009, 0.004), { keep: 0.34 });
  b.part('vial', glow, CHEST, [-0.03, 1.4, 0.07], [0.03, 1.5, 0.17], 0.0036, (x, y, z) => smax(hypot(x, z - 0.122) - 0.012, abs(y - 1.445) - 0.024, 0.008), { keep: 0.45 });
  b.part('brooch', 0xe0b050, CHEST, [-0.03, 1.45, 0.05], [0.03, 1.51, 0.15], 0.0034, (x, y, z) => smax(hypot(x, z - 0.115) - 0.0145, abs(y - 1.476) - 0.008, 0.003), { keep: 0.4 });
  b.part('belt', dark, W.torso, [-0.18, 1.02, -0.16], [0.18, 1.11, 0.17], 0.0068, (x, y, z) => smax(T(x, y, z, 0.021), abs(y - 1.066) - 0.02, 0.006), { keep: 0.32 });
  gown(b, 'gown', dress, { y0: 0.12, rx: 0.13, rz: 0.108, fx: 0.165, fz: 0.17, pleats: 10, depth: 0.05, band: dark });
  sleeves(b, 'sleeve', dress, { r: 0.056, wrist: 0.036, puff: 0.012, end: 1.0, fold: 0.005 }); cuffs(b, 'cuff', dark, { r: 0.041, y: 1.0, h: 0.03 }); hands(b, skin); shoes(b, 0x1c1620, { heel: 1, k: 0.86 }); await b.write();
}

/* ---------- NIKOLA TESLA ---------- */
async function tesla() {
  const b = new Builder('tesla'); seed = 97;
  const skin = 0xefc4a2, suit = 0x2a2440, dark = 0x17132a, black = 0x1c1622;
  face(b, { skin, iris: 0x4a6fd0, browColor: black, eye: 1.5, o: { jaw: 0.057, chin: 0.021, cheek: 0.028, nose: 0.011, noseTip: 0.0112, fold: 0.0035 }, brow: browArc(0.0005, 1.08, 0.0052), wrinkles: mouth(0.023) });
  // centre parting, swept back in two glossy wings
  const P = []; for (const s of [1, -1]) for (let i = 0; i < 17; i++) { const u = i / 16, z0 = mix(0.082, -0.1, u), y0 = 1.853 - 6 * (z0 + 0.018) ** 2 * 0.55, a = [s * 0.005, y0, z0], m = [s * 0.075, 1.838 - u * 0.012 + 0.008 * sin(i), z0 + 0.012 - u * 0.018], q = [s * 0.111, 1.777, z0 * 0.72 - 0.022], e = [s * 0.106, 1.706 - u * 0.02, z0 * 0.4 - 0.062]; P.push(curve([a, m, q, e], [0.011, 0.0175, 0.0165, 0.005])); }
  combed(b, black, P, { base: skullCap(0.004, 1.745), shade: (x, y) => mix(0.9, 1.7, sstep(1.74, 1.87, y)) });
  moustache(b, black, 0.98, 0.006);
  const T = torsoOf({ c: 0.158, cz: 0.112, w: 0.126, wz: 0.1 });
  shirtAndTie(b, T, { tie: 0x14101e, wing: true, waist: 0x7a5cd6 }); jacket(b, suit, dark, T, { open: 1.12, len: 0.84 });
  b.part('chain', 0xe0b050, W.torso, [-0.1, 1.08, 0.05], [0.1, 1.2, 0.18], 0.0036, (x, y, z) => smax(abs(y - 1.115 - abs(x) * abs(x) * 4) - 0.0035, abs(T(x, y, z, 0.021)) - 0.005, 0.002) + max(0, abs(x) - 0.07), { keep: 0.45 });
  sleeves(b, 'sleeve', suit, { r: 0.058, wrist: 0.043, fold: 0.005 }); cuffs(b, 'cuff', 0xf8f2e6, { r: 0.04, y: 0.97, h: 0.017 }); hands(b, skin); trousers(b, suit, 0.86); shoes(b, 0x18121c, { k: 0.92 }); await b.write();
}

/* ---------- EMMY NOETHER ---------- */
async function noether() {
  const b = new Builder('noether'); seed = 113;
  const skin = 0xf3c7a6, blouse = 0xfaf1df, coat = 0x7a4f7c, skirtC = 0x3c2c4c, hairC = 0x4a3228;
  face(b, { skin, iris: 0x6a4a34, browColor: 0x3c2a24, lip: 0xc2605a, eye: 1.7, o: { jaw: 0.065, chin: 0.021, cheek: 0.038, nose: -0.005, noseTip: 0.0108, wing: 0.0098, fold: 0.0014 }, brow: browArc(0.003, 1, 0.0042, 0.0075), wrinkles: mouth(0.025) });
  glasses(b, 0x2a2030);
  const P = []; for (const s of [1, -1]) for (let i = 0; i < 18; i++) { const u = i / 17, z0 = mix(0.082, -0.1, u), y0 = 1.856 - 3.4 * (z0 + 0.018) ** 2, wv = 0.004 * sin(i * 1.9); P.push(curve([[s * 0.004, y0, z0], [s * (0.07 + wv), 1.842 - u * 0.01, z0 + 0.008], [s * 0.112, 1.775 + wv, mix(z0, -0.03, 0.45)], [s * 0.098, 1.71, -0.055 - u * 0.02], [s * 0.03, 1.7, -0.132]], [0.01, 0.017, 0.0175, 0.0165, 0.012])); }
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.032; P.push(curve([[cos(a) * r, 1.712 + sin(a) * r, -0.15], [cos(a + 1) * r, 1.712 + sin(a + 1) * r, -0.168], [cos(a + 2) * r * 0.5, 1.712 + sin(a + 2) * r * 0.5, -0.178]], [0.014, 0.014, 0.006])); }
  combed(b, hairC, P, { base: skullCap(0.005, 1.74), blend: 0.004 });
  const T = torsoOf({ c: 0.166, cz: 0.122, w: 0.142, wz: 0.114, sh: 0.18, bust: 0.006 });
  b.part('blouse', blouse, W.torso, [-0.14, 1.0, -0.05], [0.14, 1.56, 0.2], 0.0088, (x, y, z) => max(T(x, y, z, 0.008) + folds(x, y, z, 0.004), abs(x) - 0.12, 1.02 - y), { keep: 0.3 });
  b.part('shirtcollar', blouse, CHEST, [-0.13, 1.43, -0.12], [0.13, 1.58, 0.16], 0.0055, (x, y, z) => { const r = hypot(x, z + 0.022), ax = abs(x), wing = smax(hypot(ax - 0.05, (y - 1.478) * 1.1) - 0.036, abs(z - 0.098 + (y - 1.48) * 0.4) - 0.009, 0.004); return min(smax(abs(r - 0.078 - (1.54 - y) * 0.2) - 0.008, abs(y - 1.52) - 0.028, 0.006), wing); }, { keep: 0.35 });
  b.part('brooch', 0xffd970, CHEST, [-0.03, 1.44, 0.06], [0.03, 1.52, 0.15], 0.0036, (x, y, z) => ell(x, y, z, 0, 1.484, 0.108, 0.015, 0.019, 0.01), { keep: 0.4 });
  b.part('jacket', coat, (x, y) => (y < 1.04 ? W.skirt(x, y) : W.torso(x, y)), [-0.31, 0.86, -0.21], [0.31, 1.6, 0.21], 0.0098, (x, y, z) => {
    let d = T(x, y, z, 0.031) + folds(x, y, z, 0.005);
    d = smin(d, smax((hypot(x / 0.19, z / 0.156) - 1) * 0.156, abs(y - 0.98) - 0.1, 0.012), 0.05);
    d = smax(smax(d, -T(x, y, z, 0.003), 0.006), 0.885 - y, 0.01); return z > 0 ? smax(d, 0.052 + 0.012 * sstep(1.1, 1.4, y) - abs(x), 0.008) : d;
  }, { keep: 0.27 });
  b.part('jtrim', 0xffd970, W.torso, [-0.12, 0.98, 0.02], [0.12, 1.5, 0.21], 0.006, (x, y, z) => smax(smax(T(x, y, z, 0.038), -T(x, y, z, 0.014), 0.004), max(abs(abs(x) - 0.058 - 0.012 * sstep(1.1, 1.4, y)) - 0.0065, 1.0 - y, y - 1.49), 0.004), { keep: 0.3 });
  gown(b, 'gown', skirtC, { y0: 0.2, rx: 0.152, rz: 0.125, fx: 0.105, fz: 0.115, pleats: 14, depth: 0.045 });
  sleeves(b, 'sleeve', coat, { r: 0.062, wrist: 0.045, puff: 0.004 }); cuffs(b, 'cuff', blouse, { r: 0.043, y: 0.972, h: 0.016 }); hands(b, skin); shoes(b, 0x2c1c22, { heel: 1, k: 0.92 }); await b.write();
}

/* ---------- shared by the four scientists of ancient and medieval India ---------- */
function bare(b, skin, k = 1) {
  for (const s of [1, -1]) {
    const [l, h] = s > 0 ? [0.12, 0.34] : [-0.34, -0.12];
    b.part('limb', skin, W.arm, [l, 0.93, -0.12], [h, 1.6, 0.12], 0.0092, (x0, y, z) => { const x = abs(x0); let d = sph(x, y, z, 0.208, 1.475, -0.01, 0.068 * k); d = smin(d, cap(x, y, z, [0.226, 1.45, -0.01], [0.236, 1.2, -0.01], 0.051 * k, 0.04 * k), 0.03); d = smin(d, ell(x, y, z, 0.236, 1.35, 0.01, 0.045 * k, 0.075, 0.047 * k), 0.025); return smin(d, cap(x, y, z, [0.236, 1.17, -0.008], [0.24, 0.95, 0], 0.042 * k, 0.028), 0.02); }, { keep: 0.28 });
  }
  hands(b, skin);
  b.part('limb', skin, W.leg, [-0.2, 0.0, -0.13], [0.2, 0.7, 0.2], 0.0102, (x0, y, z) => { const x = abs(x0); let d = cap(x, y, z, [0.1, 0.75, 0], [0.105, 0.52, 0.005], 0.066 * k, 0.054 * k); d = smin(d, cap(x, y, z, [0.105, 0.5, 0], [0.11, 0.1, -0.018], 0.05 * k, 0.034), 0.03); d = smin(d, ell(x, y, z, 0.106, 0.37, -0.022, 0.049 * k, 0.11, 0.048 * k), 0.03); d = smin(d, ell(x, y, z, 0.112, 0.05, 0.05, 0.042, 0.034, 0.108), 0.03); return max(d, 0.026 - y); }, { keep: 0.26 });
  // wooden sandals held by a toe peg
  b.part('sandals', 0x7a4526, W.leg, [-0.2, -0.01, -0.13], [0.2, 0.12, 0.22], 0.0066, (x0, y, z) => { const x = abs(x0); let d = smax(ell(x, 0.03, z, 0.112, 0.03, 0.045, 0.055, 0.05, 0.132), abs(y - 0.021) - 0.0085, 0.004); for (const c of [-0.03, 0.1]) d = min(d, box(x, y, z, 0.112, 0.009, c, 0.036, 0.011, 0.014, 0.004)); return min(d, smin(cap(x, y, z, [0.096, 0.03, 0.118], [0.096, 0.082, 0.112], 0.006, 0.006), sph(x, y, z, 0.096, 0.088, 0.112, 0.012), 0.006)); }, { keep: 0.3 });
}
/** hair drawn up from the whole hairline into a knot; `at` is the knot's place on the skull */
function knotted(b, color, { n = 19, at = [0, 1.873, -0.05], r = 0.034, coils = 16, base = skullCap(0.006, 1.745), shade } = {}) {
  const P = [], [, ky, kz] = at;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const u = i / (n - 1), az = mix(0.05, 2.8, u), a = onSkull(az, mix(0.74, -0.2, sstep(0, 0.45, u)), 1.03), m = onSkull(az * 0.96 + 0.2, mix(0.95, 0.42, u), 1.08 + rnd() * 0.05);
    P.push(curve([[s * a[0], a[1], a[2]], [s * m[0], m[1], m[2]], [s * m[0] * 0.5, mix(m[1], ky, 0.62), mix(m[2], kz, 0.6)], [0.02 * sin(i * 2), ky - 0.005, kz + 0.015 * cos(i * 2)]], [0.011, 0.0185, 0.0175, 0.012]));
  }
  for (let i = 0; i < coils; i++) { const a = i * 2.4; P.push(curve([[cos(a) * r, ky + 0.022 + 0.014 * sin(a * 1.7), kz + sin(a) * r], [cos(a + 1.1) * r * 0.95, ky + 0.043, kz + sin(a + 1.1) * r * 0.95], [cos(a + 2.1) * r * 0.5, ky + 0.058, kz + sin(a + 2.1) * r * 0.5]], [0.0145, 0.0145, 0.007])); }
  combed(b, color, P, { base, blend: 0.0045, hi: [0.2, 2.04, 0.16], shade });
}
const tilak = (b, color, f) => b.part('tilak', color, rigid('head'), ...hb([-0.05, 1.71, 0.06], [0.05, 1.81, 0.14]), 0.0018, H((x, y, z) => smax(abs(headSkin(tilak.o)(x, y, z)) - 0.0026, f(x, y), 0.001)), { keep: 0.5 });
/** unstitched cloth from the left shoulder to the right hip, with a woven border */
function shawl(b, T, color, border, { k = 1.05, w = 0.08, at = 1.3, fold = 0.009 } = {}) {
  b.part('shawl', color, W.torso, [-0.3, 0.98, -0.22], [0.31, 1.64, 0.23], 0.0095, (x, y, z) => smax(T(x, y, z, 0.038) + fold * sin((y - x * k * 0.8) * 120), abs(y - at - x * k) - w, 0.014), { keep: 0.28 });
  if (border) b.part('border', border, W.torso, [-0.31, 0.96, -0.23], [0.32, 1.64, 0.24], 0.0085, (x, y, z) => smax(T(x, y, z, 0.045) + fold * 0.5 * sin((y - x * k * 0.8) * 120), abs(y - at + w - 0.008 - x * k) - 0.0125, 0.005), { keep: 0.3 });
  // the loose end hangs down the back and flies with the body
  b.part('shawl', color, (x, y) => { const d = 1 - sstep(1.0, 1.42, y); return [['chest', 1 - d], ['coatL', d]]; }, [0.0, 0.72, -0.26], [0.26, 1.54, -0.06], 0.0092, (x, y, z) => box(x, y, z, 0.13 + 0.012 * sin(y * 9), 1.13, -0.165 - (1.5 - y) * 0.035 + 0.011 * sin(x * 95), 0.075, 0.38, 0.011, 0.01), { keep: 0.26, shade: (x) => 0.9 + 0.12 * sin(x * 95) });
}
const thread = (b, T) => b.part('thread', 0xfff6dc, W.torso, [-0.24, 0.98, -0.2], [0.26, 1.6, 0.2], 0.0042, (x, y, z) => smax(abs(T(x, y, z, 0.006)) - 0.0042, abs(y - 1.27 - x * 1.45) - 0.0062, 0.003), { keep: 0.4 });
const bodice = (b, T, skin, chest = 0.072) => b.part('body', skin, W.torso, [-0.28, 1.02, -0.18], [0.28, 1.58, 0.19], 0.0098, (x, y, z) => { let d = T(x, y, z, 0); d = smin(d, ell(abs(x), y, z, 0.074, 1.4, x > 0 ? 0.066 : 0.075, chest, 0.052, 0.036), 0.03); d = smax(d, -cap(x, y, z, [0, 1.42, 0.135], [0, 1.16, 0.122], 0.006), 0.014); return smax(d, 1.03 - y, 0.01); }, { keep: 0.28 });
/** pleated lower cloth with the bundle of folds falling in front */
function dhoti(b, color, border, { y0 = 0.24, fx = 0.075, fz = 0.095 } = {}) {
  gown(b, 'dhoti', color, { y0, rx: 0.155, rz: 0.125, fx, fz, pleats: 15, depth: 0.05, band: border, bare: true });
  b.part('dhoti', color, W.gown, [-0.08, y0 - 0.02, 0.08], [0.08, 1.1, 0.3], 0.0082, (x, y, z) => { const t = clamp((1.07 - y) / (1.07 - y0), 0, 1); return box(x, y, z, 0, (1.07 + y0) / 2, 0.128 + fz * t ** 0.8 + 0.012 * sin(x * 150), 0.024 + t * 0.03, (1.07 - y0) / 2, 0.016, 0.01); }, { keep: 0.26, shade: (x) => 0.92 + 0.12 * sin(x * 150) });
}
function ornaments(b, gold, { arms = true, collar = true, ears = true } = {}, T) {
  if (arms) for (const s of [1, -1]) { const [l, h] = s > 0 ? [0.14, 0.34] : [-0.34, -0.14]; b.part('jewel', gold, W.arm, [l, 0.98, -0.1], [h, 1.4, 0.1], 0.0058, (x0, y, z) => { const x = abs(x0); return min(smax(hypot(x - 0.231, z + 0.008) - 0.057, abs(y - 1.335) - 0.011 - 0.012 * sstep(0.03, 0, abs(z - 0.05)) , 0.005), smax(hypot(x - 0.239, z + 0.002) - 0.041, abs(y - 1.0) - 0.0105, 0.005)); }, { keep: 0.32 }); }
  if (collar) b.part('jewel', gold, CHEST, [-0.16, 1.36, -0.14], [0.16, 1.56, 0.17], 0.0052, (x, y, z) => { const r = hypot(x * 0.8, (y - 1.53) * 1.05), q = Math.atan2(x, 1.53 - y); return smax(abs(T(x, y, z, 0.008)) - 0.0055, min(abs(r - 0.098) - 0.007 - 0.003 * sin(q * 26), hypot(x, y - 1.415) - 0.017, abs(r - 0.076) - 0.003), 0.004) + max(0, -z) * 2; }, { keep: 0.34 });
  if (ears) b.part('hoop', gold, rigid('head'), ...hb([-0.13, 1.63, -0.04], [0.13, 1.69, 0.03]), 0.0032, H((x, y, z) => hypot(hypot(y - 1.655, z + 0.004) - 0.0125, abs(x) - 0.103) - 0.0036), { keep: 0.4 });
}

/* ---------- ARYABHATA ---------- */
async function aryabhata() {
  const b = new Builder('aryabhata'); seed = 131;
  const skin = 0xd0935f, black = 0x201820, gold = 0xe6ac3c, indigo = 0x2f3f9e;
  const o = { jaw: 0.06, chin: 0.021, cheek: 0.03, nose: 0.004, noseTip: 0.0112, fold: 0.001 };
  face(b, { skin, iris: 0x7a4420, browColor: black, eye: 1.75, o, brow: browArc(0.002, 1.04, 0.0054, 0.0075), wrinkles: mouth(0.025) });
  tilak.o = o; tilak(b, 0xf2d58a, (x, y) => max(abs(y - 1.772) - 0.0032 - x * x * 2, abs(x) - 0.021));
  knotted(b, black, { r: 0.036, shade: (x, y, z) => mix(0.9, 1.7, sstep(1.7, 1.95, y)) * (z < -0.05 ? 0.92 : 1) });
  b.part('jewel', gold, rigid('head'), ...hb([-0.07, 1.86, -0.13], [0.07, 1.91, 0.03]), 0.0042, H((x, y, z) => hypot(hypot(x, z + 0.05) - 0.041, y - 1.886) - 0.0065), { keep: 0.35 });
  const T = torsoOf({ c: 0.162, cz: 0.115, w: 0.124, wz: 0.098, sh: 0.192 });
  bodice(b, T, skin); thread(b, T); shawl(b, T, indigo, gold); dhoti(b, 0xfaf0d6, gold); bare(b, skin, 0.98);
  b.part('belt', gold, W.torso, [-0.21, 1.02, -0.18], [0.21, 1.11, 0.19], 0.0072, (x, y, z) => smax(T(x, y, z, 0.036), abs(y - 1.066) - 0.018 - 0.012 * sstep(0.05, 0.01, abs(x)) * (z > 0 ? 1 : 0), 0.006), { keep: 0.3 });
  ornaments(b, gold, {}, T); await b.write();
}

/* ---------- BHASKARACHARYA ---------- */
async function bhaskara() {
  const b = new Builder('bhaskara'); seed = 149;
  const skin = 0xbd7d4e, grey = 0x8d8790, gold = 0xe8b04a, maroon = 0x9c2338;
  const o = { jaw: 0.067, chin: 0.024, cheek: 0.034, nose: 0.009, noseTip: 0.013, fold: 0.0032 };
  face(b, { skin, iris: 0x6a3c1c, browColor: 0x5c5660, eye: 1.55, o, brow: browArc(0.0005, 1.05, 0.0066), wrinkles: (x, y, z) => cap(x, y, z, [0, 1.79, 0.093], [0.032, 1.792, 0.083], 0.0014, 0.0005) });
  tilak.o = o; tilak(b, 0xd8402e, (x, y) => hypot(x, y - 1.756) - 0.0068);
  knotted(b, grey, { at: [0, 1.79, -0.128], r: 0.036, base: skullCap(0.005, 1.765) });
  beard(b, 0x9a949c, { len: 0.062, n: 46, wide: 1.05, r: 0.0165 });
  const T = torsoOf({ c: 0.176, cz: 0.126, w: 0.15, wz: 0.12, sh: 0.196 });
  bodice(b, T, skin, 0.076); thread(b, T); shawl(b, T, maroon, gold, { w: 0.1, at: 1.31 }); dhoti(b, 0xf6e3b4, maroon, { y0: 0.2 }); bare(b, skin, 1.04);
  b.part('belt', maroon, W.torso, [-0.24, 1.0, -0.2], [0.24, 1.12, 0.21], 0.0076, (x, y, z) => smax(T(x, y, z, 0.038) + 0.004 * sin(y * 190), abs(y - 1.064) - 0.03, 0.008), { keep: 0.3 });
  ornaments(b, gold, {}, T); await b.write();
}

/* ---------- SUSHRUTA ---------- */
async function sushruta() {
  const b = new Builder('sushruta'); seed = 167;
  const skin = 0xc98d5c, white = 0xf3efe8, green = 0x2f8a54, leather = 0x7c4a28, steel = 0xc8d2dc;
  const o = { jaw: 0.06, chin: 0.022, cheek: 0.03, nose: 0.011, noseTip: 0.0118, fold: 0.0036 };
  face(b, { skin, iris: 0x3c7048, browColor: 0xe6e0da, eye: 1.55, o, brow: browArc(0.0015, 1.1, 0.0066, 0.006), wrinkles: (x, y, z) => { let d = 9; for (let i = 0; i < 2; i++) d = min(d, cap(x, y, z, [0, 1.788 + i * 0.012, 0.0935 - i * 0.004], [0.034, 1.79 + i * 0.012, 0.082 - i * 0.004], 0.0013, 0.0005)); return d; } });
  tilak.o = o; tilak(b, 0xf4d9a0, (x, y) => min(max(abs(x) - 0.0032, abs(y - 1.766) - 0.017)));
  knotted(b, white, { r: 0.031, base: skullCap(0.004, 1.768) });
  beard(b, white, { len: 0.175, n: 48, wide: 0.98, curl: 0.005, r: 0.0165 });
  const T = torsoOf({ c: 0.158, cz: 0.112, w: 0.128, wz: 0.102, sh: 0.186 });
  bodice(b, T, skin, 0.066); thread(b, T); shawl(b, T, green, 0xe9dfae, { w: 0.09 }); dhoti(b, 0xffffff, green); bare(b, skin, 0.92);
  b.part('belt', leather, W.torso, [-0.22, 1.0, -0.18], [0.22, 1.12, 0.2], 0.0072, (x, y, z) => smax(T(x, y, z, 0.038), abs(y - 1.062) - 0.024, 0.006), { keep: 0.3 });
  // roll of instruments at the hip: probes, a hook, a small blade
  b.part('pouch', 0x9a6236, rigid('hips'), [-0.26, 0.86, -0.1], [-0.1, 1.09, 0.13], 0.0072, (x, y, z) => box(x, y, z, -0.196, 0.975, 0.02, 0.024, 0.075, 0.072, 0.014), { keep: 0.3 });
  b.part('tools', steel, rigid('hips'), [-0.26, 1.0, -0.1], [-0.14, 1.2, 0.13], 0.0042, (x, y, z) => { let d = 9; for (let i = 0; i < 5; i++) { const zz = -0.034 + i * 0.027, h = 1.11 + 0.03 * sin(i * 2.3); d = min(d, cap(x, y, z, [-0.196, 1.02, zz], [-0.2, h, zz], 0.0052, 0.0044)); d = min(d, i % 2 ? sph(x, y, z, -0.2, h, zz, 0.0098) : ell(x, y, z, -0.2, h, zz, 0.004, 0.018, 0.0095)); } return d; }, { keep: 0.4 });
  await b.write();
}

/* ---------- PATANJALI ---------- */
async function patanjali() {
  const b = new Builder('patanjali'); seed = 181;
  const skin = 0xb5764a, dark = 0x4a332c, ochre = 0xf08a24, deep = 0xc25a18, bead = 0x7a3a1e;
  const o = { jaw: 0.057, chin: 0.021, cheek: 0.032, nose: 0.007, noseTip: 0.0116, fold: 0.0026 };
  face(b, { skin, iris: 0x8a5a24, browColor: dark, eye: 1.4, o, brow: browArc(0.0015, 1.08, 0.006, 0.0085), wrinkles: mouth(0.001) });
  tilak.o = o; tilak(b, 0xfff0cc, (x, y) => max(min(abs(y - 1.776), abs(y - 1.764), abs(y - 1.788)) - 0.0026, abs(x) - 0.03));
  // matted locks: wound into a tall crown, the rest falling down the back
  const P = []; const rope = (x, y, z) => { let d = 9; for (let i = 0; i < 5; i++) { const yy = 1.862 + i * 0.03, R = [0.064, 0.058, 0.048, 0.035, 0.018][i], a = Math.atan2(x, z + 0.04); d = smin(d, hypot(hypot(x, z + 0.04) - R, y - yy - 0.004 * sin(a * 2 + i)) - 0.0205 - 0.0028 * sin(a * 11 + i * 2), 0.004); } return d; };
  for (const s of [1, -1]) for (let i = 0; i < 17; i++) { const u = i / 16, az = mix(0.05, 2.9, u), a = onSkull(az, mix(0.72, -0.15, sstep(0, 0.45, u)), 1.03), m = onSkull(az * 0.96 + 0.15, mix(0.98, 0.5, u), 1.07); P.push(curve([[s * a[0], a[1], a[2]], [s * m[0], m[1], m[2]], [s * m[0] * 0.55, 1.862, mix(m[2], -0.04, 0.6)]], [0.012, 0.0185, 0.013])); }
  combed(b, dark, P, { base: (x, y, z) => min(skullCap(0.005, 1.745)(x, y, z), rope(x, y, z)), hi: [0.2, 2.06, 0.16], shade: (x, y, z) => mix(0.8, 1.35, sstep(1.68, 2.0, y)) * (z < -0.05 ? 0.92 : 1) });
  const L = []; for (const s of [1, -1]) for (let i = 0; i < 8; i++) { const th = mix(1.45, 3.0, i / 7), ph = rnd() * 6, len = 1.44 + rnd() * 0.05, pts = [], r = []; for (let k = 0; k <= 9; k++) { const t = k / 9, R = mix(0.094, 0.13, sstep(0, 0.8, t)); pts.push([s * sin(th + 0.03 * sin(t * 9 + ph)) * R, mix(1.75, len, t), cos(th) * R * 1.08 - 0.02]); r.push((k === 9 ? 0.007 : 0.0135) * (1 + 0.12 * sin(t * 40 + ph))); } L.push(tube(pts, r)); }
  combed(b, dark, L, { weights: W.hairLong, lo: [-0.2, 1.4, -0.22], hi: [0.2, 1.8, 0.1] });
  beard(b, 0x5c423a, { len: 0.2, n: 50, wide: 0.98, curl: 0.004, r: 0.0165 });
  const T = torsoOf({ c: 0.152, cz: 0.106, w: 0.116, wz: 0.092, sh: 0.182 });
  bodice(b, T, skin, 0.064); shawl(b, T, ochre, deep, { w: 0.115, at: 1.31, fold: 0.011 }); dhoti(b, ochre, deep, { y0: 0.17, fx: 0.095, fz: 0.11 }); bare(b, skin, 0.88);
  b.part('belt', deep, W.torso, [-0.21, 1.0, -0.18], [0.21, 1.12, 0.19], 0.0074, (x, y, z) => smax(T(x, y, z, 0.038) + 0.004 * sin(y * 190), abs(y - 1.062) - 0.026, 0.008), { keep: 0.3 });
  // rudraksha: one long string, one at each wrist and upper arm
  const string = Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * 2 * PI, px = 0.105 * sin(a), py = 1.415 + 0.115 * cos(a) - 0.05 * (1 - abs(sin(a))) * (cos(a) < 0 ? 1 : 0); let pz = cos(a) > 0.55 ? -0.075 : 0.125; if (cos(a) <= 0.55) for (let q = 0; q < 6; q++) pz -= T(px, py, pz, 0.052); return [px, py, pz, i === 17 ? 0.0165 : 0.0118]; });
  b.part('beads', bead, CHEST, [-0.16, 1.2, -0.14], [0.16, 1.58, 0.2], 0.0058, (x, y, z) => { let d = 9; for (const q of string) d = min(d, sph(x, y, z, ...q)); return d; }, { keep: 0.36 });
  for (const s of [1, -1]) { const [l, h] = s > 0 ? [0.14, 0.34] : [-0.34, -0.14]; b.part('beads', bead, W.arm, [l, 0.96, -0.1], [h, 1.4, 0.1], 0.0056, (x0, y, z) => { const x = abs(x0), ring = (cx, cz, cy, R, n) => { const a = Math.atan2(z - cz, x - cx), q = Math.round((a / (2 * PI)) * n) * ((2 * PI) / n); return sph(x, y, z, cx + cos(q) * R, cy, cz + sin(q) * R, 0.0108); }; return min(ring(0.231, -0.008, 1.335, 0.047, 14), ring(0.239, -0.002, 1.0, 0.035, 11)); }, { keep: 0.34 }); }
  // the water pot of a wandering ascetic
  b.part('pot', 0xc88a3c, rigid('hips'), [-0.3, 0.8, -0.1], [-0.13, 1.09, 0.12], 0.0072, (x, y, z) => { let d = ell(x, y, z, -0.215, 0.9, 0.01, 0.056, 0.054, 0.056); d = smin(d, smax(hypot(x + 0.215, z - 0.01) - 0.022, abs(y - 0.957) - 0.024, 0.004), 0.014); d = smin(d, cap(x, y, z, [-0.215, 0.915, 0.055], [-0.215, 0.955, 0.088], 0.012, 0.007), 0.01); return min(d, hypot(hypot((x + 0.215) * 1.1, y - 0.98) - 0.046, z - 0.01) - 0.0048 + max(0, 0.97 - y)); }, { keep: 0.3 });
  await b.write();
}

/* ---------- STEPHEN HAWKING (the wheelchair is built in src/render/chair.ts) ---------- */
async function hawking() {
  const b = new Builder('hawking'); seed = 181;
  const skin = 0xf2cdb2, tweed = 0x4a5270, dark = 0x363c56, brown = 0x6a4630;
  face(b, { skin, iris: 0x4a7aa8, browColor: 0x54382a, eye: 1.42, o: { jaw: 0.057, chin: 0.021, cheek: 0.029, nose: 0.0105, noseTip: 0.0135, fold: 0.0036 }, brow: browArc(0.001, 1.04, 0.0052, 0.0095), wrinkles: mouth(0.03) });
  // straight brown hair, parted on one side, with the fringe falling across the forehead
  const P = [];
  for (let i = 0; i < 22; i++) { const u = i / 21, z0 = mix(0.088, -0.11, u), y0 = 1.866 - 4.4 * (z0 + 0.018) ** 2, far = u < 0.45; P.push(curve([[0.034, y0, z0], [-0.03, y0 + 0.006, z0 + 0.008], [-0.088, 1.812 - 0.01 * u, z0 * 0.86 + (far ? 0.012 : 0)], [-0.113, 1.742 - u * 0.03, z0 * 0.6 - 0.006], [-0.108, 1.69 - u * 0.03, z0 * 0.4 - 0.03]], [0.012, 0.018, 0.0175, 0.014, 0.004])); }
  for (let i = 0; i < 14; i++) { const u = i / 13, z0 = mix(0.074, -0.11, u), y0 = 1.866 - 4.4 * (z0 + 0.018) ** 2; P.push(curve([[0.034, y0, z0], [0.082, 1.826, z0 * 0.88], [0.113, 1.752, z0 * 0.6 - 0.01], [0.108, 1.688 - u * 0.03, z0 * 0.4 - 0.032]], [0.012, 0.017, 0.0145, 0.004])); }
  for (let i = 0; i < 9; i++) { const u = i / 8, x0 = mix(0.026, -0.082, u); P.push(curve([[0.03 - u * 0.06, 1.862, 0.052], [x0 + 0.012, 1.838, 0.096], [x0 - 0.012, 1.796 - 0.012 * sin(u * 3), 0.111 - u * u * 0.03], [x0 - 0.026, 1.768 - 0.01 * sin(u * 5), 0.103 - u * u * 0.034]], [0.012, 0.0145, 0.011, 0.003])); }
  combed(b, brown, P, { base: skullCap(0.006, 1.74), shade: (x, y) => mix(0.72, 1.3, sstep(1.7, 1.88, y)) });
  glasses(b, 0xb08a4a);
  const T = torsoOf({ c: 0.156, cz: 0.112, w: 0.132, wz: 0.106, sh: 0.18 });
  shirtAndTie(b, T, { shirt: 0xe4ecfa, tie: 0x7a3a9c }); jacket(b, tweed, dark, T, { open: 1.22, len: 0.92 });
  sleeves(b, 'sleeve', tweed, { r: 0.06, wrist: 0.045 }); cuffs(b, 'cuff', 0xe4ecfa, { r: 0.042, y: 0.972, h: 0.016 }); hands(b, skin); trousers(b, 0x2c2c3e, 0.9); shoes(b, 0x1c1620, { k: 0.95 }); await b.write();
}
/* ---------- SRINIVASA RAMANUJAN ---------- */
async function ramanujan() {
  const b = new Builder('ramanujan'); seed = 193;
  const skin = 0x9a6440, suit = 0x7a6470, dark = 0x5a4854, black = 0x17121a;
  face(b, { skin, iris: 0x2c1a14, browColor: black, eye: 1.66, o: { jaw: 0.066, chin: 0.022, cheek: 0.035, nose: 0.0085, noseTip: 0.0152, fold: 0.003, round: 0.55 }, brow: browArc(0.0022, 1.06, 0.0062, 0.0075), wrinkles: mouth(0.03) });
  // thick black hair, combed up and back from a side parting
  const P = [];
  for (let i = 0; i < 20; i++) { const u = i / 19, z0 = mix(0.094, -0.1, u), y0 = 1.868 - 4 * (z0 + 0.018) ** 2; P.push(curve([[0.046, y0 - 0.008, z0], [0.0, y0 + 0.02 - u * 0.006, z0 - 0.004], [-0.068, 1.85 - u * 0.012, z0 * 0.86 - 0.014], [-0.108, 1.78, z0 * 0.66 - 0.03], [-0.105, 1.716 - u * 0.018, z0 * 0.42 - 0.046]], [0.012, 0.0205, 0.0195, 0.015, 0.005])); }
  for (let i = 0; i < 13; i++) { const u = i / 12, z0 = mix(0.082, -0.1, u), y0 = 1.866 - 4 * (z0 + 0.018) ** 2; P.push(curve([[0.046, y0 - 0.006, z0], [0.086, 1.832, z0 * 0.86 - 0.01], [0.112, 1.766, z0 * 0.6 - 0.03], [0.106, 1.712 - u * 0.016, z0 * 0.4 - 0.046]], [0.012, 0.018, 0.0145, 0.005])); }
  combed(b, black, P, { base: skullCap(0.008, 1.755), shade: (x, y) => mix(0.9, 1.9, sstep(1.74, 1.88, y)) });
  const T = torsoOf({ c: 0.172, cz: 0.126, w: 0.152, wz: 0.122 });
  shirtAndTie(b, T, { tie: 0xc8324a, waist: 0x8e7682 }); jacket(b, suit, dark, T, { open: 1.2, len: 0.88 });
  sleeves(b, 'sleeve', suit, { r: 0.064, wrist: 0.048 }); cuffs(b, 'cuff', 0xf8f2e6, { r: 0.044, y: 0.972, h: 0.017 }); hands(b, skin); trousers(b, suit, 0.98); shoes(b, 0x2a1b1c); await b.write();
}
/* ---------- GUPTA JI, the Dev ---------- */
async function gupta() {
  const b = new Builder('gupta'); seed = 197;
  const skin = 0xb87c55, black = 0x131116, green = 0x1f4a38, deep = 0x143226, coal = 0x2b2c38, silver = 0xc9d0dc, gold = 0xe0b050;
  // light stubble, only a soft shadow on the skin
  const stubble = (x0, y0, z0) => { const x = abs(x0) / HS, y = (y0 - HY) / HS + HY, z = z0 / HS; const jaw = sstep(1.672, 1.628, y - x * 0.35) * sstep(-0.02, 0.04, z), tache = sstep(0.011, 0.004, abs(y - 1.6455 + x * 0.12)) * sstep(0.038, 0.024, x) * sstep(0.08, 0.1, z), lips = sstep(0.028, 0.02, x) * sstep(0.0135, 0.008, abs(y - 1.6285)); return 1 - max(0.44 * jaw, 0.42 * tache) * (1 - lips); };
  face(b, { skin, iris: 0x4a2a1c, browColor: black, eye: 1.45, shade: stubble, o: { round: 0.3, jaw: 0.0765, chin: 0.0275, cheek: 0.034, nose: 0.002, noseTip: 0.0118, wing: 0.0108, fold: 0.0008 }, brow: browArc(0.0005, 1.08, 0.0058, 0.0085), wrinkles: (x, y, z) => cap(x, y, z, [0, 1.6282, 0.1075], [0.03, 1.6335, 0.0995], 0.0018, 0.001), lip: 0xa0604f });
  // rectangular black frames with a pale tag on each temple
  const rect = (x, y) => { const qx = abs(x - 0.0405) - 0.0225, qy = abs(y - 1.6945) - 0.0145; return hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - 0.0105; };
  b.part('frames', 0x101016, rigid('head'), ...hb([-0.13, 1.65, -0.05], [0.13, 1.75, 0.16]), 0.0025, H((x0, y, z) => {
    const x = abs(x0), zf = 0.123 - max(0, x - 0.03) * 0.3; let d = hypot(rect(x, y), z - zf) - 0.0024;
    d = min(d, smax(abs(rect(x, y)) - 0.0034, max(abs(z - zf) - 0.0026, 1.712 - y), 0.001));
    d = min(d, cap(x, y, z, [0, 1.709, 0.129], [0.01, 1.707, 0.1255], 0.0028)); return min(d, cap(x, y, z, [0.07, 1.713, 0.109], [0.108, 1.708, -0.012], 0.0036, 0.003));
  }), { keep: 0.5, err: 0.002 });
  b.part('tag', 0xe8ecf4, rigid('head'), ...hb([-0.12, 1.7, 0.04], [0.12, 1.725, 0.11]), 0.0022, H((x0, y, z) => { const x = abs(x0), t = (z - 0.05) / 0.045; return max(abs(x - mix(0.0935, 0.079, clamp(t, 0, 1))) - 0.0022, abs(y - 1.7115) - 0.0031, abs(z - 0.073) - 0.014); }), { keep: 0.5 });
  // hair: full on top, in separate locks thrown from a part on his right up and across to his left
  const top = (x, z) => 1.752 + 0.114 * sqrt(max(0.05, 1 - (x / 0.103) ** 2 - ((z + 0.022) / 0.118) ** 2));
  const line = (x, z) => mix(mix(1.655, 1.69, sstep(-0.05, -0.015, z)), 1.803 - 0.25 * max(0, abs(x) - 0.05), sstep(0.03, 0.06, z));
  const P = [];
  // the wave at the front: every lock rises, turns over and ends in a point of its own
  for (const [k, z0, lift, reach, back] of [[0, 0.07, 0.03, 0.086, -0.004], [1, 0.062, 0.041, 0.106, -0.012], [2, 0.05, 0.035, 0.094, -0.026], [3, 0.038, 0.041, 0.107, -0.03], [4, 0.022, 0.033, 0.097, -0.036], [5, 0.004, 0.034, 0.104, -0.036], [6, -0.016, 0.025, 0.098, -0.034], [7, -0.038, 0.021, 0.1, -0.03], [8, -0.06, 0.013, 0.094, -0.02], [9, -0.08, 0.007, 0.088, -0.01]]) {
    const at = (x, l, dz) => { const z = z0 + dz; return [x, top(x, z) + l, z]; }, w = k % 2 ? 1 : 0.86;
    P.push(curve([at(-0.05, 0.003, 0), at(-0.026, 0.002 + lift * 0.3, 0.012 * (1 - k / 9)), at(0.022, 0.001 + lift * 0.36, back * 0.35), at(0.066, 0.004 + lift * 0.52, back * 0.75), [reach, top(0.085, z0 + back) + lift * 0.15 - 0.004, z0 + back]], [0.012, 0.0165 * w, 0.0165 * w, 0.0145 * w, 0.0012], 6));
    P.push(curve([at(-0.046, 0.004, -0.004), at(-0.072, 0.009, -0.006), [-0.0975, 1.79, z0 * 0.84 - 0.008], [-0.1, 1.748, z0 * 0.8 - 0.012]], [0.009, 0.011, 0.0085, 0.0015], 5));
  }
  // two loose strands over the forehead, and short points at the temples and the nape
  P.push(curve([[-0.03, 1.848, 0.066], [-0.004, 1.85, 0.09], [0.024, 1.832, 0.104], [0.034, 1.806, 0.102]], [0.009, 0.0095, 0.0062, 0.001], 6), curve([[0.02, 1.855, 0.06], [0.05, 1.85, 0.08], [0.073, 1.828, 0.08], [0.081, 1.797, 0.07]], [0.011, 0.0105, 0.0065, 0.001], 6));
  for (let i = 0; i < 17; i++) { const az = mix(1.5, 2 * PI - 1.5, i / 16), a = onSkull(az, 0.15, 1.0), e = onSkull(az + 0.08, -0.5 - rnd() * 0.12, 0.96); P.push(curve([a, onSkull(az + 0.03, -0.2, 1.01), e], [0.013, 0.0105, 0.0018], 5)); }
  for (const s of [1, -1]) P.push(tube([[s * 0.095, 1.76, 0.028], [s * 0.0965, 1.72, 0.03], [s * 0.094, 1.682, 0.031]], [0.012, 0.0095, 0.004]));
  combed(b, black, P, { weights: (x, y) => { const k = sstep(1.88, 2.0, y) * 0.3; return [['head', 1 - k], ['hair', k]]; }, base: (x, y, z) => { const q = mix(0.003, 0.009, sstep(1.72, 1.82, y)); return smax(ell(x, y, z, 0, 1.752, -0.022, 0.1 + q, 0.112 + q, 0.115 + q), line(x, z) - y, 0.007); }, hi: [0.19, 2.0, 0.17], blend: 0.0012, shade: (x, y, z) => mix(0.75, 1.5, sstep(1.7, 1.98, y)) * (1 + 0.55 * max(0, sin(z * 210 + x * 45 + sin(x * 60) * 0.8)) ** 3) });
  // a dark green shirt worn open at the neck, outside the trousers, sleeves rolled to the elbow
  const T = torsoOf({ c: 0.18, cz: 0.127, w: 0.15, wz: 0.118, sh: 0.192 });
  const cloth = (x, y, z, q) => smin(T(x, y, z, 0.018 + q), ell(x, y, z, 0, 1.02, 0, 0.166 + q, 0.17, 0.122 + q), 0.07) + folds(x, y, z, 0.0055) * sstep(1.44, 1.25, y);
  const vee = (x, y) => abs(x) - max(0, (y - 1.4) * 0.44), hemY = (x) => 0.905 + 0.055 * sstep(0.08, 0.17, abs(x));
  b.part('shirt', green, (x, y) => (y < 1.05 ? W.skirt(x, y) : W.torso(x, y)), [-0.31, 0.87, -0.21], [0.31, 1.62, 0.22], 0.009, (x, y, z) => { let d = smax(cloth(x, y, z, 0), hemY(x) - y, 0.008); d = smax(d, -cap(x, y, z, [0, 1.64, -0.02], [0, 1.56, 0], 0.1, 0.082), 0.005); return z > 0 && y > 1.38 ? smax(d, -smax(vee(x, y), -cloth(x, y, z, -0.014), 0.004), 0.004) : d; }, { keep: 0.32 });
  b.part('placket', deep, (x, y) => (y < 1.05 ? W.skirt(x, y) : W.torso(x, y)), [-0.03, 0.88, 0.05], [0.03, 1.42, 0.22], 0.0048, (x, y, z) => smax(abs(cloth(x, y, z, 0.002)) - 0.0045, max(abs(x) - 0.0165, y - 1.405, hemY(0) + 0.004 - y, -z), 0.002), { keep: 0.34 });
  b.part('studs', silver, W.torso, [-0.02, 0.95, 0.08], [0.02, 1.4, 0.23], 0.0032, (x, y, z) => { let d = 9; for (let i = 0; i < 5; i++) d = min(d, smax(hypot(x, y - 1.375 + i * 0.092) - 0.0075, abs(cloth(x, y, z, 0.007)) - 0.004, 0.002)); return d; }, { keep: 0.4 });
  b.part('neckline', skin, CHEST, [-0.09, 1.38, 0.02], [0.09, 1.6, 0.18], 0.006, (x, y, z) => smax(cloth(x, y, z, -0.0105), max(vee(x, y) - 0.004, 1.398 - y, -z + 0.02), 0.003), { keep: 0.4 });
  // one folded collar: round the neck at the back, lying open in two points at the front
  b.part('collar', 0x265a45, CHEST, [-0.19, 1.41, -0.16], [0.19, 1.61, 0.2], 0.0048, (x0, y, z) => {
    const x = abs(x0), a = Math.atan2(x, z + 0.015), r = hypot(x, z + 0.015), front = sstep(1.5, 0.5, a), roof = 1.578 - 0.034 * front, foot = mix(1.512, 1.446, sstep(1.25, 0.62, a)), fall = max(0, roof - y);
    const body = smin(r - 0.08 - fall * (0.5 + 0.12 * front), cloth(x, y, z, 0.009), 0.012), gap = 0.012 + fall * 0.62 - x;
    return smax(abs(body) - 0.0058, max(y - roof, foot - y, r - mix(0.128, 0.166, front), z > 0 ? gap : -9), 0.0045);
  }, { keep: 0.42, err: 0.002 });
  b.part('pocket', deep, CHEST, [0.03, 1.24, 0.05], [0.16, 1.38, 0.21], 0.0048, (x, y, z) => smax(abs(cloth(x, y, z, 0.004)) - 0.004, max(abs(x - 0.092) - 0.036, abs(y - 1.31) - 0.042, -z), 0.003), { keep: 0.36 });
  b.part('pen', gold, CHEST, [0.09, 1.28, 0.08], [0.13, 1.4, 0.22], 0.003, (x, y, z) => smax(abs(cloth(x, y, z, 0.011)) - 0.004, max(abs(x - 0.108) - 0.0036, abs(y - 1.338) - 0.034, -z), 0.002), { keep: 0.45 });
  for (const s of [1, -1]) {
    const [l, h] = s > 0 ? [0.1, 0.37] : [-0.37, -0.1];
    b.part('sleeve', green, W.arm, [l, 1.12, -0.15], [h, 1.62, 0.15], 0.0088, (x0, y, z) => { const x = abs(x0); let d = sph(x, y, z, 0.21, 1.47, -0.01, 0.074); d = smin(d, cap(x, y, z, [0.228, 1.44, -0.01], [0.236, 1.16, -0.01], 0.067, 0.06), 0.04); return max(d + folds(x, y, z, 0.006), 1.155 - y); }, { keep: 0.3 });
    b.part('roll', deep, W.arm, [l, 1.1, -0.12], [h, 1.24, 0.12], 0.0062, (x, y, z) => { const r = hypot(abs(x) - 0.236, z + 0.01); return min(hypot(r - 0.056, (y - 1.158) * 0.62) - 0.0125, hypot(r - 0.057, (y - 1.194) * 0.62) - 0.0115); }, { keep: 0.34 });
    b.part('arms', skin, W.arm, [l, 0.92, -0.1], [h, 1.2, 0.1], 0.0072, (x0, y, z) => { const x = abs(x0); let d = cap(x, y, z, [0.236, 1.2, -0.01], [0.24, 0.95, -0.002], 0.046, 0.0275); d = smin(d, ell(x, y, z, 0.24, 1.1, -0.006, 0.047, 0.075, 0.049), 0.03); return max(d, 0.94 - y); }, { keep: 0.34 });
  }
  // a steel watch on his left wrist
  const wr = (x, y, z) => hypot(x - 0.24, z + 0.001);
  b.part('strap', silver, W.arm, [0.18, 0.94, -0.06], [0.3, 1.01, 0.06], 0.0036, (x, y, z) => smax(abs(wr(x, y, z) - 0.0335) - 0.0042 - 0.0009 * abs(sin(Math.atan2(x - 0.24, z) * 14)), abs(y - 0.976) - 0.0125, 0.003), { keep: 0.45 });
  b.part('case', silver, W.arm, [0.25, 0.94, -0.04], [0.31, 1.02, 0.04], 0.003, (x, y, z) => smax(hypot(y - 0.976, z) - 0.0245, abs(x - 0.279) - 0.0072, 0.003), { keep: 0.5 });
  b.part('dial', 0x1b3fa8, W.arm, [0.27, 0.94, -0.04], [0.31, 1.02, 0.04], 0.0026, (x, y, z) => smax(hypot(y - 0.976, z) - 0.0185, abs(x - 0.2865) - 0.002, 0.001), { keep: 0.5 });
  hands(b, skin);
  // baggy trousers that break over the shoes, with a pocket mouth at each hip
  b.part('trousers', coal, W.leg, [-0.26, 0.03, -0.19], [0.26, 1.08, 0.2], 0.0105, (x0, y, z) => {
    const x = abs(x0); let d = ell(x, y, z, 0, 0.985, 0, 0.17, 0.1, 0.128); d = smin(d, cap(x, y, z, [0.105, 0.92, 0], [0.114, 0.5, 0.006], 0.106, 0.088), 0.03); d = smin(d, cap(x, y, z, [0.114, 0.5, 0.006], [0.118, 0.12, -0.004], 0.088, 0.086), 0.02);
    d = smin(d, hypot(hypot(x - 0.118, z + 0.004) - 0.074, y - 0.118) - 0.021, 0.02);
    return max(d + folds(x, y, z, 0.0065), 0.062 - y);
  }, { keep: 0.28 });
  shoes(b, 0x20202b, { top: 0.13, k: 1.12 });
  b.part('stripe', 0x2f7bff, W.leg, [-0.2, 0.02, -0.05], [0.2, 0.1, 0.17], 0.005, (x0, y, z) => smax(abs(ell(abs(x0), y, z, 0.112, 0.052, 0.045, 0.059, 0.056, 0.139)) - 0.004, abs(y - 0.055 - (z - 0.04) * 0.25) - 0.007, 0.003), { keep: 0.35 });
  await b.write();
}

/* ---------- RAVAN: ten heads, twenty arms, a king who was also a scholar ---------- */
async function ravan() {
  const b = new Builder('ravan'); seed = 211;
  const skin = 0x9a5a38, black = 0x17111c, gold = 0xe9ac34, deepGold = 0xb87820, crimson = 0x9c1626, wine = 0x5c0e22, steel = 0xc6d0e0, ruby = 0xff2a3c;
  const o = { jaw: 0.0735, chin: 0.03, cheek: 0.034, nose: 0.0085, noseTip: 0.0132, fold: 0.0028 };
  // everything up to the crown belongs to one head; the other nine are copies of it
  face(b, { skin, iris: 0xd42a1c, browColor: black, eye: 1.42, o, brow: browArc(0.0062, 1.16, 0.0082, -0.002), wrinkles: (x, y, z) => min(mouth(0.03)(x, y, z), cap(x, y, z, [0.008, 1.735, 0.113], [0.0105, 1.756, 0.108], 0.0016, 0.0006)) });
  // three lines of ash, for Shiva, and one red mark
  tilak.o = o; b.part('ash', 0xf4ecdc, rigid('head'), ...hb([-0.06, 1.74, 0.05], [0.06, 1.81, 0.14]), 0.0018, H((x, y, z) => smax(abs(headSkin(o)(x, y, z)) - 0.0024, max(min(abs(y - 1.768), abs(y - 1.779), abs(y - 1.79)) - 0.0026, abs(x) - 0.042), 0.001)), { keep: 0.5 });
  tilak(b, 0xe02418, (x, y) => hypot(x * 1.2, y - 1.777) - 0.0068);
  moustache(b, black, 1.32, 0.026);
  b.part('hair', black, W.hairLong, ...hb([-0.17, 1.5, -0.2], [0.17, 1.88, 0.06]), 0.0085, H((x0, y, z) => { const x = abs(x0), th = Math.atan2(x, -z), g = 0.0045 * sin(th * 30 + y * 26); let d = skullCap(0.012, 1.74)(x, y, z); d = smin(d, smax(ell(x, y, z, 0, 1.66, -0.075, 0.125, 0.16, 0.075), 1.555 - y, 0.02), 0.03); d = smax(d, -ell(x, y, z, 0, 1.64, 0.075, 0.108, 0.16, 0.095), 0.01); return d + g; }), { keep: 0.3, shade: (x, y) => mix(0.8, 1.6, sstep(1.55, 1.8, y)) });
  // the crown: a broad band with three leaves, then tier upon tier up to a point
  const ringY = (x, z) => hypot(x * 1.08, z + 0.018);
  b.part('crown', gold, rigid('head'), ...hb([-0.15, 1.77, -0.17], [0.15, 2.07, 0.17]), 0.0062, H((x, y, z) => {
    const r = ringY(x, z), a = Math.atan2(x, z + 0.018), t = clamp((y - 1.83) / 0.17, 0, 1), tier = 0.0045 * sin(t * 26);
    let d = smax(abs(r - 0.117) - 0.0085, abs(y - 1.812) - 0.021, 0.005);
    d = smin(d, smax(r - mix(0.109, 0.012, t ** 1.25) - tier, max(1.815 - y, y - 2.0), 0.006), 0.008);
    for (const q of [0, 0.95, -0.95]) d = min(d, smax(hypot((a - q) * 0.11, (y - 1.835) * 0.62) - 0.026, abs(r - 0.121 + max(0, y - 1.84) * 0.16) - 0.005, 0.004));
    return min(d, sph(x, y, z, 0, 2.008, -0.018, 0.0125));
  }), { keep: 0.34 });
  b.part('gem', ruby, rigid('head'), ...hb([-0.13, 1.79, 0.02], [0.13, 1.87, 0.14]), 0.0036, H((x, y, z) => { let d = 9; for (const q of [0, 0.95, -0.95]) d = min(d, sph(x / 0.8, y, z, sin(q) * 0.124 / 0.8, 1.836, cos(q) * 0.124 - 0.018, 0.0105)); return d; }), { keep: 0.4 });
  b.part('jewel', gold, rigid('head'), ...hb([-0.13, 1.59, -0.04], [0.13, 1.69, 0.04]), 0.0036, H((x0, y, z) => { const x = abs(x0); return min(hypot(hypot(y - 1.652, z + 0.004) - 0.0135, x - 0.105) - 0.0042, ell(x, y, z, 0.105, 1.622, -0.004, 0.0095, 0.0155, 0.0095)); }), { keep: 0.4 });
  const head = b.parts.length;
  // Every further head (xh) and arm (xa) hangs on its own bone. The game shrinks those bones to nothing while he still looks like a man.
  // The number at the end is the order in which they come out.
  for (const [s, n] of [[1, 4], [-1, 5]]) for (let k = 1; k <= n; k++) {
    const yaw = s * (0.16 + k * 0.15), roll = -s * k * 0.035, c = cos(yaw), q = sin(yaw), cr = cos(roll), sr = sin(roll), z0 = 0.86 - k * 0.035, X = s * (0.045 + k * 0.178), Y = 1.6 - k * k * 0.0035, Z = -0.02 - k * 0.034, bone = b.joint(`xh${s > 0 ? 'L' : 'R'}${k}`, 'neck', [s * 0.02, 1.6, -0.03]);
    const spin = (x, y, z) => { const x1 = x * c + z * q, z1 = -x * q + z * c; return [x1 * cr - y * sr, x1 * sr + y * cr, z1]; };
    b.copy(0, head, (x, y, z) => { const p = spin(x * z0, (y - 1.6) * z0, z * z0); return [p[0] + X, p[1] + Y, p[2] + Z]; }, spin, () => [[bone, 1]], k < 3 ? 0.17 : 0.12);
  }
  const T = torsoOf({ c: 0.186, cz: 0.13, w: 0.138, wz: 0.108, sh: 0.205 });
  bodice(b, T, skin, 0.08); bare(b, skin, 1.16); dhoti(b, crimson, gold, { y0: 0.2, fx: 0.08, fz: 0.1 });
  b.part('belt', gold, W.torso, [-0.23, 0.98, -0.2], [0.23, 1.13, 0.21], 0.0072, (x, y, z) => { const e = smax(T(x, y, z, 0.04), abs(y - 1.066) - 0.026 - 0.02 * sstep(0.06, 0.01, abs(x)) * (z > 0 ? 1 : 0), 0.006); return e - 0.003 * abs(sin(Math.atan2(x, z) * 12)); }, { keep: 0.3 });
  b.part('gem', ruby, W.torso, [-0.04, 1.03, 0.1], [0.04, 1.1, 0.2], 0.0042, (x, y, z) => smax(hypot(x, y - 1.066) - 0.019, abs(T(x, y, z, 0.046)) - 0.006, 0.004), { keep: 0.4 });
  // broad collar, breast plate and a long string of jewels
  b.part('plate', gold, CHEST, [-0.23, 1.28, -0.17], [0.23, 1.6, 0.2], 0.0068, (x, y, z) => { const r = hypot(x * 0.78, (y - 1.56) * 1.02), a = Math.atan2(x, 1.56 - y); return smax(abs(T(x, y, z, 0.013)) - 0.0068, min(abs(r - 0.115) - 0.034 - 0.006 * abs(sin(a * 9)), hypot(x, (y - 1.375) * 0.8) - 0.036), 0.005); }, { keep: 0.32 });
  b.part('gem', ruby, CHEST, [-0.15, 1.33, 0.02], [0.15, 1.55, 0.2], 0.0042, (x, y, z) => { let d = hypot(x, (y - 1.372) * 0.9) - 0.0165; for (const q of [-0.95, -0.5, 0.5, 0.95]) d = min(d, hypot(x - sin(q) * 0.146, y - 1.56 + cos(q) * 0.112) - 0.0095); return smax(d, abs(T(x, y, z, 0.021)) - 0.007, 0.004); }, { keep: 0.42 });
  shawl(b, T, wine, gold, { w: 0.062, at: 1.27, fold: 0.008 }); ornaments(b, gold, { collar: false, ears: false }, T);
  // eighteen more arms, fanned out behind the two he fights with. Each has a bone of its own.
  for (const s of [1, -1]) for (let j = 0; j < 9; j++) {
    const a = mix(-0.72, 1.16, j / 8), L = mix(0.6, 0.86, sstep(0, 8, j)), z0 = -0.075 - (j % 2) * 0.05 - j * 0.006, root = [0.175 - j * 0.004, 1.45 + j * 0.006, z0], el = [root[0] + cos(a - 0.32) * L * 0.5, root[1] + sin(a - 0.32) * L * 0.5, z0 - 0.02], w = [el[0] + cos(a + 0.42) * L * 0.5, el[1] + sin(a + 0.42) * L * 0.5, z0 + 0.03], up = [cos(a + 0.42), sin(a + 0.42)];
    const pts = [root, el, w], lo = [0, 1, 2].map((i) => min(...pts.map((p) => p[i])) - 0.1), hi = [0, 1, 2].map((i) => max(...pts.map((p) => p[i])) + 0.1), span = s > 0 ? [lo, hi] : [[-hi[0], lo[1], lo[2]], [-lo[0], hi[1], hi[2]]];
    const own = b.joint(`xa${s > 0 ? 'L' : 'R'}${j}`, 'chest', [s * root[0], root[1], root[2]]), wts = () => [[own, 1]], M = (f) => (x, y, z) => f(abs(x), y, z), at = (t, n) => [w[0] + up[0] * t - up[1] * n, w[1] + up[1] * t + up[0] * n, w[2]];
    b.part('limb', skin, wts, ...span, 0.0115, M((x, y, z) => { let d = cap(x, y, z, root, el, 0.052, 0.04); d = smin(d, cap(x, y, z, el, w, 0.041, 0.027), 0.025); d = smin(d, sph(x, y, z, ...at(0.045, 0), 0.04), 0.02); return smin(d, cap(x, y, z, at(0.045, 0.03), at(0.085, 0.012), 0.014, 0.01), 0.01); }), { keep: 0.24, shade: () => 0.9 });
    b.part('jewel', gold, wts, ...span, 0.0082, M((x, y, z) => { const ringAt = (p, q, t, r) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...d), e = [x - mix(p[0], q[0], t), y - mix(p[1], q[1], t), z - mix(p[2], q[2], t)], u = (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / l; return smax(sqrt(max(0, e[0] ** 2 + e[1] ** 2 + e[2] ** 2 - u * u)) - r, abs(u) - 0.012, 0.004); }; return min(ringAt(root, el, 0.52, 0.055), ringAt(el, w, 0.93, 0.04)); }), { keep: 0.26 });
    // what some of the hands hold: weapons on his right, learning on his left
    const reach = 0.42, box2 = s > 0 ? [[w[0] - 0.36, w[1] - 0.36, w[2] - 0.07], [w[0] + 0.42, w[1] + 0.46, w[2] + 0.07]] : [[-w[0] - 0.42, w[1] - 0.36, w[2] - 0.07], [-w[0] + 0.36, w[1] + 0.46, w[2] + 0.07]], thing = (name, color, f, cell = 0.0085) => b.part(name, color, () => wts(s * w[0], w[1], w[2]), ...box2, cell, M(f), { keep: 0.24 });
    if (s < 0 && j % 3 === 1) { thing('steel', steel, (x, y, z) => { const p = at(0.05, 0), q = [x - p[0], y - p[1]], v = q[1] * cos(0.35) + q[0] * sin(0.35), h = q[0] * cos(0.35) - q[1] * sin(0.35) + 0.5 * (v - 0.03) * (v - 0.03); return smax(abs(h) - 0.024 * sstep(reach, 0.2, v), max(abs(z - p[2]) - 0.006, 0.05 - v, v - reach), 0.004); }); thing('jewel', gold, (x, y, z) => { const p = at(0.05, 0), q = [x - p[0], y - p[1]], v = q[1] * cos(0.35) + q[0] * sin(0.35), h = q[0] * cos(0.35) - q[1] * sin(0.35); return min(smax(hypot(h, z - p[2]) - 0.013, abs(v) - 0.07, 0.004), box(h, v, z, 0, 0.055, p[2], 0.05, 0.011, 0.014, 0.006)); }); }
    if (s < 0 && j % 3 === 2) thing('jewel', deepGold, (x, y, z) => { const p = at(0.05, 0); let d = cap(x, y, z, [p[0], p[1] - 0.16, p[2]], [p[0], p[1] + 0.22, p[2]], 0.012); const r = sph(x, y, z, p[0], p[1] + 0.28, p[2], 0.062); return smin(d, r - 0.007 * abs(sin(Math.atan2(x - p[0], z - p[2]) * 4)), 0.02); });
    if (s < 0 && j % 3 === 0) thing('steel', steel, (x, y, z) => { const p = at(0.05, 0), X = abs(x - p[0]), Yy = y - p[1]; let d = cap(x, y, z, [p[0], p[1] - 0.26, p[2]], [p[0], p[1] + 0.3, p[2]], 0.0105); d = min(d, cap(X, Yy, z, [0, 0.29, p[2]], [0, 0.41, p[2]], 0.012, 0.002)); d = min(d, cap(X, Yy, z, [0, 0.27, p[2]], [0.062, 0.3, p[2]], 0.01)); return min(d, cap(X, Yy, z, [0.062, 0.3, p[2]], [0.055, 0.39, p[2]], 0.01, 0.002)); });
    if (s > 0 && j % 3 === 1) thing('leaf', 0xe8c98a, (x, y, z) => { const p = at(0.09, 0); return min(...[-1, 0, 1].map((i) => box(x, y, z, p[0] + i * 0.004, p[1] + 0.03 + i * 0.018, p[2] + i * 0.004, 0.125, 0.0068, 0.02, 0.003))); });
    if (s > 0 && j % 3 === 2) thing('gem', 0xff8ab0, (x, y, z) => { const p = at(0.1, 0); let d = 9; for (let i = 0; i < 7; i++) { const q = -1.2 + i * 0.4; d = min(d, cap(x, y, z, [p[0], p[1], p[2]], [p[0] + sin(q) * 0.075, p[1] + cos(q) * 0.085, p[2] + (i % 2) * 0.02 - 0.01], 0.022, 0.004)); } return d; });
    if (s > 0 && j % 3 === 0) thing('ash', 0xfaf2e4, (x, y, z) => { const p = at(0.1, 0); return ell(x, y, z, p[0], p[1] + 0.02, p[2], 0.04 + 0.004 * sin((y - p[1]) * 130), 0.075, 0.04); });
  }
  await b.write();
}

const sculptors = { hawking, ramanujan, ravan, gupta, newton, einstein, galileo, raman, archimedes, curie, tesla, noether, aryabhata, bhaskara, sushruta, patanjali };
const only = process.argv.slice(2);
if (only.length === 1) await sculptors[only[0]]();
else {
  // one process per scientist: sculpting is CPU bound and independent
  const { spawn } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const { availableParallelism } = await import('node:os');
  const queue = only.length ? only : Object.keys(sculptors), codes = [];
  const worker = async () => { for (let n; (n = queue.shift());) codes.push(await new Promise((r) => spawn(process.execPath, [fileURLToPath(import.meta.url), n], { stdio: 'inherit' }).on('exit', r))); };
  await Promise.all(Array.from({ length: max(1, availableParallelism() >> 1) }, worker));
  process.exit(codes.some(Boolean) ? 1 : 0);
}
