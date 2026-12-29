import * as THREE from 'three';
import type { FighterId } from '../sim/types';
import type { FighterModel } from './model';
import { REFLECT } from './mirror';
import { MAT } from './textures';
import { celMaterial } from './toon';

/** a capsule the cloth cannot enter: two ends and a radius */
export type Body = [ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number];
const STEP = 1 / 60, INK = new THREE.MeshBasicMaterial({ color: 0x1c1024, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });

/**
 * A piece of cloth: a grid of points that remember where they were (Verlet integration), held together by threads along, across and
 * diagonally. Row 0 is held; the rest falls, is blown, and slides off bodies. Everything is in world space, and nothing is allocated per frame.
 */
export class Sheet {
  readonly group = new THREE.Group(); readonly pos: Float32Array; readonly pins: Float32Array; private old: Float32Array; private ink: Float32Array; private links: number[] = []; private rest: number[] = [];
  /** where along the held edge each point sits, 0…1 */
  readonly part: number[]; private geo = new THREE.BufferGeometry(); private line = new THREE.BufferGeometry(); private left = 0; private fresh = true; /** grows with its wearer: the final boss can become a giant */ size = 1;
  /** `hem`: colour of the border; rows run along the length */
  constructor(readonly cols: number, readonly rows: number, readonly w: number, readonly len: number, color: number, hem: number, rim: number, flare = 1) {
    const n = cols * rows, idx: number[] = [], c = new THREE.Color(), col = new Float32Array(n * 3), at = (i: number, j: number) => j * cols + i;
    this.pos = new Float32Array(n * 3); this.old = new Float32Array(n * 3); this.ink = new Float32Array(n * 3); this.pins = new Float32Array(cols * 3);
    // on broad pieces the border is a narrow strip of its own, so the hem has a clean edge
    const strip = cols > 6 ? 0.08 : 1 / (cols - 1), part = (i: number) => (cols > 6 && i !== 1 && i !== cols - 1 ? (1 - strip * 2) / (cols - 3) : strip) * w; this.part = Array.from({ length: cols }, (_, i) => { let x = 0; for (let k = 1; k <= i; k++) x += part(k); return x / w; });
    const dy = len / (rows - 1), join = (a: number, b: number, l: number) => { this.links.push(a, b); this.rest.push(l); };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = at(i, j), wide = part(i) * (1 + ((flare - 1) * j) / (rows - 1)), edge = j === rows - 1 || (cols > 3 && (i === 0 || i === cols - 1)); c.set(edge ? hem : color).multiplyScalar(i % 2 || edge ? 1 : 0.86).toArray(col, k * 3);
      if (i) join(at(i - 1, j), k, wide); if (j) join(at(i, j - 1), k, dy); if (i && j) { const d = Math.hypot(wide, dy); join(at(i - 1, j - 1), k, d); join(at(i, j - 1), at(i - 1, j), d); idx.push(at(i - 1, j - 1), at(i - 1, j), k, at(i - 1, j - 1), k, at(i, j - 1)); }
    }
    const g = this.geo; g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mat', new THREE.BufferAttribute(new Float32Array(n).fill(MAT.none), 1)); g.setIndex(idx);
    this.line.setAttribute('position', new THREE.BufferAttribute(this.ink, 3).setUsage(THREE.DynamicDrawUsage)); this.line.setIndex(idx);
    const m = new THREE.Mesh(g, celMaterial(rim, { side: THREE.DoubleSide })), l = new THREE.Mesh(this.line, INK); m.castShadow = true; // thin cloth would shade itself
    for (const o of [m, l]) { o.frustumCulled = false; o.layers.enable(REFLECT); this.group.add(o); }
    // the points are already in world space, whatever the group hangs under
    for (const o of [this.group, m, l]) { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; }
  }
  /** hang it straight down again, for example after its wearer was put somewhere else */
  reset(): void { this.fresh = true; }
  /** where point i of the held row is */
  pin(i: number, x: number, y: number, z: number): void { const p = this.pins; if (!this.fresh && i === 0 && Math.abs(p[0] - x) + Math.abs(p[1] - y) > 1.2) this.fresh = true; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; }
  update(dt: number, wx: number, wy: number, wz: number, bodies: readonly Body[], ground = 0.02, side = 0, wall: readonly number[] | null = null): void {
    const { pos, old, pins, cols, rows } = this, n = cols * rows;
    if (this.fresh) { this.fresh = false; this.left = 0; const dy = (this.len / (rows - 1)) * this.size; for (let k = 0; k < n; k++) { const i = k % cols, j = (k / cols) | 0; pos[k * 3] = old[k * 3] = pins[i * 3] + side * dy * j; pos[k * 3 + 1] = old[k * 3 + 1] = pins[i * 3 + 1] - (side ? 0 : dy * j); pos[k * 3 + 2] = old[k * 3 + 2] = pins[i * 3 + 2]; } }
    this.left = Math.min(this.left + dt, STEP * 3); if (dt > 0 && this.left < STEP) return;
    for (; this.left >= STEP; this.left -= STEP) this.step(wx, wy, wz, bodies, ground, wall);
    pos.set(pins); this.shape();
  }
  private step(wx: number, wy: number, wz: number, bodies: readonly Body[], ground: number, wall: readonly number[] | null): void {
    const { pos: p, old: o, pins, cols, rows, links, rest, size } = this, n = cols * rows, h2 = STEP * STEP, drag = 0.972;
    p.set(pins); o.set(pins);
    for (let k = cols; k < n; k++) { const a = k * 3, f = 0.75 + 0.25 * ((k * 7) % 5) * 0.4; for (let c = 0; c < 3; c++) { const v = Math.max(-0.35, Math.min(0.35, (p[a + c] - o[a + c]) * drag)); o[a + c] = p[a + c]; p[a + c] += v + (c === 0 ? wx * f : c === 1 ? wy * f - 9.8 : wz * f) * h2; } }
    for (let it = 0; it < 4; it++) {
      for (let l = 0; l < rest.length; l++) {
        const i = links[l * 2], j = links[l * 2 + 1], a = i * 3, b = j * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, fa = i < cols ? 0 : 1, fb = j < cols ? 0 : 1; if (!(fa + fb)) continue;
        const e = (d - rest[l] * size) / d / (fa + fb); p[a] += x * e * fa; p[a + 1] += y * e * fa; p[a + 2] += z * e * fa; p[b] -= x * e * fb; p[b + 1] -= y * e * fb; p[b + 2] -= z * e * fb;
      }
      if (it % 2) for (let k = cols; k < n; k++) {
        const a = k * 3; if (p[a + 1] < ground) { p[a + 1] = ground; o[a] += (p[a] - o[a]) * 0.4; }
        if (wall) { const d = (p[a] - wall[0]) * wall[2] + (p[a + 2] - wall[1]) * wall[3] + 0.09 * size; if (d > 0) { p[a] -= wall[2] * d; p[a + 2] -= wall[3] * d; } }
        for (const c of bodies) { const ux = c[3] - c[0], uy = c[4] - c[1], uz = c[5] - c[2], q = Math.max(0, Math.min(1, ((p[a] - c[0]) * ux + (p[a + 1] - c[1]) * uy + (p[a + 2] - c[2]) * uz) / (ux * ux + uy * uy + uz * uz + 1e-6))), x = p[a] - c[0] - ux * q, y = p[a + 1] - c[1] - uy * q, z = p[a + 2] - c[2] - uz * q, d2 = x * x + y * y + z * z, R = c[6] * size; if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-4, e = (R - d) / d; p[a] += x * e; p[a + 1] += y * e; p[a + 2] += z * e; } }
      }
    }
  }
  /** normals for the light, and the same sheet a little larger for the ink line */
  private shape(): void {
    const { pos: p, ink, cols, rows } = this, N = this.geo.attributes.normal as THREE.BufferAttribute, q = N.array as Float32Array;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = (j * cols + i) * 3, l = i ? k - 3 : k, r = i < cols - 1 ? k + 3 : k, u = j ? k - cols * 3 : k, d = j < rows - 1 ? k + cols * 3 : k;
      const ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2]; let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const m = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); q[k] = x * m; q[k + 1] = y * m; q[k + 2] = z * m;
      const sa = (i === cols - 1 ? 1 : i ? 0 : -1) * 0.012 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1), sb = (j === rows - 1 ? 1 : j ? 0 : -1) * 0.012 / (Math.sqrt(bx * bx + by * by + bz * bz) || 1);
      ink[k] = p[k] + ax * sa + bx * sb; ink[k + 1] = p[k + 1] + ay * sa + by * sb; ink[k + 2] = p[k + 2] + az * sa + bz * sb;
    }
    N.needsUpdate = true; this.geo.attributes.position.needsUpdate = true; this.line.attributes.position.needsUpdate = true;
  }
  dispose(): void { this.geo.dispose(); this.line.dispose(); this.group.removeFromParent(); }
}

/** What the scientists wear that is loose: a cape or the free end of a shawl. Points are relative to the chest, or to the head for a turban's end. */
interface Wear { on: 'chest' | 'head'; from: [number, number, number]; to: [number, number, number]; len: number; flare: number; color: number; hem: number; cols: number }
const shawl = (color: number, hem: number, len = 1): Wear => ({ on: 'chest', from: [0.27, 0.2, -0.135], to: [0.05, 0.23, -0.17], len, flare: 1.35, color, hem, cols: 5 });
const scarf = (color: number, hem: number, len = 0.78): Wear => ({ on: 'chest', from: [0.07, 0.25, -0.15], to: [-0.07, 0.25, -0.15], len, flare: 1.15, color, hem, cols: 4 });
const cape = (color: number, hem: number, len: number, flare: number): Wear => ({ on: 'chest', from: [0.25, 0.2, -0.13], to: [-0.25, 0.2, -0.13], len, flare, color, hem, cols: 8 });
const WEAR: Partial<Record<FighterId, Wear>> = {
  galileo: cape(0x4a1626, 0xc89a4a, 1.15, 1.9), archimedes: shawl(0x18a08c, 0xf0dca0), aryabhata: shawl(0x2c48b8, 0xe8b84a), bhaskara: shawl(0xb82436, 0xe8b84a), sushruta: shawl(0x1f8a4a, 0xf2e6c0), patanjali: shawl(0xe88a28, 0xf6d890),
  raman: { on: 'head', from: [0.05, 0.1, -0.15], to: [-0.05, 0.1, -0.15], len: 0.42, flare: 1.4, color: 0xf0e4d0, hem: 0xd8a040, cols: 4 },
  einstein: scarf(0xc8862c, 0x7a4a1c), tesla: scarf(0xf0ecf8, 0x8a7ae0, 0.7), noether: scarf(0x8a4ab8, 0xf0c860), ramanujan: scarf(0x9c2438, 0xe8c070, 0.7), ravan: cape(0x9c1420, 0xf0b030, 1.35, 1.9),
};

/** The loose cloth on one body. It hangs under the model, so it comes and goes with it. */
export class Garment {
  readonly sheet: Sheet; private bodies: Body[] = [[0, 0, 0, 0, 0, 0, 0.165], [0, 0, 0, 0, 0, 0, 0.12], [0, 0, 0, 0, 0, 0, 0.12]]; private v = new THREE.Vector3(); private u = new THREE.Vector3(); private last = 0; private gust = 0; private wall = [0, 0, 0, 0];
  private constructor(private model: FighterModel, private wear: Wear) { this.sheet = new Sheet(wear.cols, 9, Math.hypot(wear.to[0] - wear.from[0], wear.to[1] - wear.from[1]), wear.len, wear.color, wear.hem, 0xffe0c0, wear.flare); model.root.add(this.sheet.group); }
  static of(model: FighterModel, id: FighterId): Garment | null { const w = WEAR[id]; return w ? (model.garment ??= new Garment(model, w)) : (model.garment ??= null); }
  /** a blow throws the cloth away from it */
  blow(k: number): void { this.gust = k; }
  update(dt: number, clock: number, x: number): void {
    const b = this.model.bones, w = this.wear, v = this.v, u = this.u, n = w.cols, on = b[w.on]; this.sheet.size = this.model.root.scale.x; this.model.root.updateWorldMatrix(false, false); on.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i++) { const t = this.sheet.part[i], sag = Math.sin(t * Math.PI) * 0.025; v.set(w.from[0] + (w.to[0] - w.from[0]) * t, w.from[1] + (w.to[1] - w.from[1]) * t + sag * 0.6, w.from[2] + (w.to[2] - w.from[2]) * t - sag).applyMatrix4(on.matrixWorld); this.sheet.pin(i, v.x, v.y, v.z); }
    // nothing worn on the back ever passes through to the front
    b.chest.getWorldPosition(v); u.setFromMatrixColumn(b.chest.matrixWorld, 2); const flat = Math.hypot(u.x, u.z), W = this.wall; W[0] = v.x; W[1] = v.z; W[2] = u.x / (flat || 1); W[3] = u.z / (flat || 1);
    const cap = (k: number, from: THREE.Bone, to: THREE.Bone, lift: number) => { from.getWorldPosition(v); to.getWorldPosition(u); const c = this.bodies[k]; c[0] = v.x; c[1] = v.y + lift; c[2] = v.z; c[3] = u.x; c[4] = u.y; c[5] = u.z; };
    cap(0, b.neck, b.hips, -0.12); cap(1, b.thighL, b.shinL, 0); cap(2, b.thighR, b.shinR, 0);
    const back = -Math.sin(this.model.root.rotation.y), run = dt > 0 ? (x - this.last) / Math.max(dt, 1 / 240) : 0; this.last = x; this.gust *= Math.exp(-dt * 5);
    this.sheet.update(dt, back * (6.4 + Math.sin(clock * 1.7 + x) * 1.8 + Math.sin(clock * 4.1) * 1.1) - Math.max(-9, Math.min(9, run)) * 0.9 + this.gust * 40, 1.2 + Math.sin(clock * 3.1 + x) * 0.9 + Math.abs(this.gust) * 12, Math.sin(clock * 2.3 + x) * 1.4 - 0.4, this.bodies, 0.02, 0, flat > 0.35 ? W : null);
  }
}
