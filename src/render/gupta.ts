import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Fight } from '../sim/fight';
import { box, canvasTex, cyl, paint, ring, type Geo } from './kit';
import type { BoneName, FighterModel } from './model';
import type { FighterView } from './fighterView';
import { MAT as M } from './textures';
import { celMaterial, inkMaterial } from './toon';

/*
 * What Gupta Ji carries: the laptop that opens in his free hand while he casts, and the Claude Suite of his special.
 * Both hang on his bones, so every pose and film moves them for free. They only read the fight.
 */
type V3 = [number, number, number];
const IVORY = 0xf3e9da, CLAY = 0xd9774f, DARK = 0x2b2a38, STEEL = 0x8f93a6, GLOW = 0x6fd8ff;
/** where each bone sits in the rest pose; the armour is modelled in the same space */
const REST: Partial<Record<BoneName, V3>> = { hips: [0, 1, 0], spine: [0, 1.12, 0], chest: [0, 1.3, 0], head: [0, 1.62, 0], armL: [0.225, 1.49, -0.01], foreL: [0.235, 1.2, -0.01], handL: [0.24, 0.94, 0], armR: [-0.225, 1.49, -0.01], foreR: [-0.235, 1.2, -0.01], handR: [-0.24, 0.94, 0], thighL: [0.1, 0.97, 0], shinL: [0.105, 0.53, 0.005], footL: [0.11, 0.1, -0.02], thighR: [-0.1, 0.97, 0], shinR: [-0.105, 0.53, 0.005], footR: [-0.11, 0.1, -0.02] };
const seg = (t: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const egg = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: number, mat: number = M.iron) => paint(new THREE.SphereGeometry(1, 14, 10).scale(rx, ry, rz).translate(x, y, z), c, mat);
const plate = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, taper = 0.8) => { const g = new THREE.CylinderGeometry(0.7071, 0.7071 * taper, 1, 4).rotateY(Math.PI / 4).scale(w, h, d); return paint(g.translate(x, y, z), c, M.iron); };

/** solid parts and lit parts of one side of the suit; `s` is +1 for his left */
function armour(): { bone: BoneName; S: Geo[]; E: Geo[]; from: V3; at: number }[] {
  const out: { bone: BoneName; S: Geo[]; E: Geo[]; from: V3; at: number }[] = [];
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    out.push({ bone: `foot${L}`, at: 0.42, from: [s * 1.6, 0.4, 1.2], S: [box(0.25, 0.13, 0.44, s * 0.125, 0.075, 0.05, DARK, M.iron), plate(0.24, 0.13, 0.36, s * 0.125, 0.17, 0.06, IVORY, 1.15), box(0.26, 0.05, 0.12, s * 0.125, 0.07, 0.24, CLAY, M.iron)], E: [box(0.2, 0.02, 0.02, s * 0.125, 0.13, 0.272, GLOW)] });
    out.push({ bone: `shin${L}`, at: 0.5, from: [s * 2.2, 0.2, 0.6], S: [plate(0.27, 0.42, 0.28, s * 0.115, 0.34, 0.005, IVORY, 0.78), box(0.09, 0.3, 0.05, s * 0.115, 0.36, 0.145, CLAY, M.iron), egg(0.115, 0.1, 0.12, s * 0.107, 0.56, 0.05, DARK), cyl(0.05, 0.06, 0.26, s * 0.115, 0.36, -0.17, STEEL, M.iron, 8)], E: [box(0.035, 0.2, 0.02, s * 0.115, 0.36, 0.172, GLOW)] });
    out.push({ bone: `thigh${L}`, at: 0.58, from: [s * 2, 0.6, -1], S: [plate(0.3, 0.36, 0.31, s * 0.13, 0.78, 0, IVORY, 0.82), box(0.04, 0.26, 0.2, s * 0.275, 0.8, 0, CLAY, M.iron)], E: [box(0.015, 0.2, 0.05, s * 0.298, 0.8, 0, GLOW)] });
    out.push({ bone: `arm${L}`, at: 0.74, from: [s * 2.4, 1.4, 0], S: [egg(0.235, 0.2, 0.225, s * 0.3, 1.53, -0.01, IVORY), paint(new THREE.TorusGeometry(0.2, 0.035, 6, 20).rotateX(Math.PI / 2).translate(s * 0.3, 1.45, -0.01), CLAY, M.iron), cyl(0.105, 0.115, 0.24, s * 0.26, 1.29, -0.01, DARK, M.iron, 10)], E: [box(0.012, 0.03, 0.22, s * 0.528, 1.53, -0.01, GLOW)] });
    out.push({ bone: `fore${L}`, at: 0.82, from: [s * 2.6, -0.4, 0.8], S: [plate(0.34, 0.33, 0.36, s * 0.265, 1.07, 0, IVORY, 1.12), box(0.36, 0.06, 0.38, s * 0.265, 1.17, 0, CLAY, M.iron), cyl(0.035, 0.035, 0.34, s * 0.265, 1.09, -0.2, STEEL, M.metal, 8), cyl(0.035, 0.035, 0.34, s * 0.35, 1.09, -0.18, STEEL, M.metal, 8)], E: [box(0.02, 0.18, 0.2, s * 0.435, 1.05, 0, GLOW)] });
    out.push({ bone: `hand${L}`, at: 0.9, from: [s * 2.2, -1, 1.4], S: [box(0.28, 0.24, 0.3, s * 0.262, 0.83, 0.02, DARK, M.iron), ...[-0.09, -0.03, 0.03, 0.09].map((q) => box(0.052, 0.15, 0.1, s * 0.262 + q, 0.735, 0.08, IVORY, M.iron)), box(0.08, 0.12, 0.09, s * 0.125, 0.82, 0.1, CLAY, M.iron)], E: [paint(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14).translate(s * 0.262, 0.703, -0.03), GLOW)] });
  }
  out.push({ bone: 'hips', at: 0.62, from: [0, -0.6, -2], S: [egg(0.24, 0.13, 0.2, 0, 0.99, 0, DARK), plate(0.15, 0.2, 0.09, 0, 0.93, 0.17, CLAY, 0.6), box(0.5, 0.06, 0.36, 0, 1.05, 0, IVORY, M.iron)], E: [] });
  out.push({ bone: 'spine', at: 0.66, from: [0, 0.4, -2.4], S: [cyl(0.2, 0.22, 0.2, 0, 1.17, 0, DARK, M.iron, 14), ...[1.12, 1.19].map((y) => paint(new THREE.TorusGeometry(0.21, 0.022, 6, 22).rotateX(Math.PI / 2).translate(0, y, 0), STEEL, M.metal))], E: [] });
  const hex = (r: number, d: number, z: number, c: number) => paint(new THREE.CylinderGeometry(r, r, d, 6).rotateX(Math.PI / 2).translate(0, 1.4, z), c, c === GLOW ? 0 : M.iron);
  out.push({ bone: 'chest', at: 0.7, from: [0, 0.6, 2.6], S: [egg(0.33, 0.25, 0.25, 0, 1.4, -0.015, IVORY), plate(0.3, 0.2, 0.16, 0, 1.33, 0.17, CLAY, 0.6), hex(0.095, 0.07, 0.235, DARK), box(0.42, 0.34, 0.2, 0, 1.44, -0.24, DARK, M.iron), ...[-0.13, 0.13].map((x) => cyl(0.07, 0.09, 0.2, x, 1.26, -0.28, STEEL, M.iron, 10)), ring(0.14, 0.045, 0, 0, 0, DARK, M.iron, 18).rotateX(Math.PI / 2).translate(0, 1.6, -0.005)], E: [hex(0.066, 0.08, 0.24, GLOW), ...[-0.13, 0.13].map((x) => paint(new THREE.CylinderGeometry(0.055, 0.04, 0.02, 10).translate(x, 1.155, -0.28), GLOW)), ...[-1, 1].map((s) => box(0.11, 0.014, 0.02, s * 0.17, 1.5, 0.195, GLOW))] });
  // the helmet comes last, over his glasses
  out.push({ bone: 'head', at: 1.12, from: [0, 0.8, 0.6], S: [egg(0.168, 0.19, 0.185, 0, 1.79, -0.005, IVORY), plate(0.2, 0.13, 0.12, 0, 1.655, 0.105, CLAY, 0.7), box(0.24, 0.05, 0.05, 0, 1.752, 0.158, DARK, M.iron), box(0.045, 0.1, 0.26, 0, 1.955, -0.01, CLAY, M.iron), ...[-1, 1].map((s) => cyl(0.05, 0.05, 0.05, 0, 0, 0, STEEL, M.iron, 10).rotateZ(Math.PI / 2).translate(s * 0.17, 1.74, 0))], E: [-1, 1].map((s) => box(0.082, 0.024, 0.03, s * 0.058, 1.753, 0.172, 0xc8f4ff)) });
  return out;
}

export class GuptaKit {
  private pieces: { bone: BoneName; o: THREE.Group; from: V3; at: number }[] = []; private lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  private tops: { o: THREE.Group; lid: THREE.Group; k: number }[] = []; private built = false; private worn: FighterModel | null = null; private beat = -1;

  /** made only when he is in the match */
  build(): void {
    if (this.built) return; this.built = true;
    for (const { bone, S, E, from, at } of armour()) {
      const [x, y, z] = REST[bone]!, o = new THREE.Group(), geo = mergeGeometries(S).translate(-x, -y, -z), m = new THREE.Mesh(geo, celMaterial(0xffc8a0)); m.castShadow = true; o.add(m, new THREE.Mesh(geo, inkMaterial(0.01)));
      if (E.length) o.add(new THREE.Mesh(mergeGeometries(E).translate(-x, -y, -z), this.lit)); o.traverse((q) => { q.frustumCulled = false; }); this.pieces.push({ bone, o, from, at });
    }
    const tex = canvasTex(256, 160, (c) => { c.fillStyle = '#061226'; c.fillRect(0, 0, 256, 160); const w = [[0, 90, '#6fd8ff'], [16, 120, '#fff'], [32, 70, '#ffb060'], [32, 140, '#8affc0'], [32, 96, '#6fd8ff'], [16, 40, '#fff'], [0, 60, '#ff8aa8'], [16, 130, '#fff']] as const; w.forEach(([x, l, k], i) => { c.fillStyle = k; c.fillRect(14 + x, 14 + i * 17, l, 8); }); });
    const body = mergeGeometries([box(0.36, 0.022, 0.25, 0, 0, 0, 0xaeb6c8, M.iron), box(0.31, 0.006, 0.12, 0, 0.013, -0.04, 0x23283a), box(0.1, 0.006, 0.06, 0, 0.013, 0.075, 0x8b93a8)]), lidGeo = mergeGeometries([box(0.36, 0.24, 0.014, 0, 0.12, 0, 0xaeb6c8, M.iron)]), cel = celMaterial(0x8fd8ff), ink = inkMaterial(0.007), screen = new THREE.MeshBasicMaterial({ map: tex, fog: false });
    for (let i = 0; i < 2; i++) {
      const o = new THREE.Group(), lid = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.21), screen); face.position.set(0, 0.12, 0.009); lid.add(new THREE.Mesh(lidGeo, cel), new THREE.Mesh(lidGeo, ink), face); lid.position.set(0, 0.01, -0.12);
      o.add(new THREE.Mesh(body, cel), new THREE.Mesh(body, ink), lid); o.visible = false; o.traverse((q) => { q.frustumCulled = false; }); this.tops.push({ o, lid, k: 0 });
    }
  }
  /** everything visible at once, so that its first real use does not stutter */
  prewarm(m: FighterModel, draw: () => void): void { this.build(); this.wear(m); for (const p of this.pieces) { p.o.visible = true; p.o.position.set(0, 0, 0); p.o.scale.setScalar(1); } const t = this.tops[0]; m.root.add(t.o); t.o.visible = true; draw(); t.o.visible = false; this.strip(); }
  private wear(m: FighterModel): void { if (this.worn === m) return; for (const p of this.pieces) m.bones[p.bone].add(p.o); this.worn = m; this.beat = -1; }
  strip(): void { if (!this.worn) return; for (const p of this.pieces) p.o.removeFromParent(); this.worn = null; }

  /** how far the suit is on, 0…1, straight from the clock of the scene */
  dress(m: FighterModel, t: number): number {
    this.build(); this.wear(m); let all = 0;
    for (const p of this.pieces) { const k = seg(t, p.at, p.at + 0.42), far = (1 - k) ** 1.5; all += k; p.o.visible = t > p.at; p.o.position.set(p.from[0] * far, p.from[1] * far, p.from[2] * far); p.o.rotation.set(far * 5, far * 4, 0); p.o.scale.setScalar(0.4 + 0.6 * k); }
    this.lit.color.setScalar(1 + 0.25 * Math.sin(t * 30)); return all / this.pieces.length;
  }

  /** `caster` is whoever stands in the film: the fighter, or the teammate who was called */
  update(f: Fight, views: FighterView[], caster: FighterView | undefined, clock: number, dt: number, onBlow: (x: number, dir: number, big: boolean) => void): void {
    const sc = f.scene, me = sc && f.fighters[sc.side];
    if (sc && me && caster && sc.who === 'gupta') {
      const v = caster, o = views[sc.side ? 0 : 1], k = this.dress(v.model, sc.t), R = v.model.root, s = me.face; const run = seg(sc.t, 1.72, 1.98), wind = seg(sc.t, 3.02, 3.2) * (1 - seg(sc.t, 3.3, 3.38)), out = seg(sc.t, 3.36, 4.2);
      R.scale.multiplyScalar(1 + 0.24 * k); R.position.x += s * (run * 3.25 - wind * 0.4); o.model.root.position.x += s * out * 2.6; o.model.root.position.y += Math.sin(Math.min(1, out) * Math.PI) * 0.9;
      const b = sc.t < 1.98 ? -1 : sc.t < 3.02 ? Math.floor((sc.t - 1.98) / 0.13) : sc.t < 3.36 ? 8 : 9; if (b !== this.beat && dt > 0) { if (b >= 0 && b !== 8) onBlow(o.model.root.position.x, s, b === 9); this.beat = b; }
    } else this.strip();
    // the laptop opens in the free hand for the length of a cast
    f.fighters.forEach((p, i) => {
      const t = this.tops[i]; if (!t) return; const on = p.id === 'gupta' && (p.state === 'cast' || (p.state === 'recover' && p.t < 0.12 && p.law !== null)); t.k += ((on ? 1 : 0) - t.k) * Math.min(1, dt * 16); t.o.visible = p.id === 'gupta' && t.k > 0.04; if (!t.o.visible) return;
      const R = views[i].model.root; if (t.o.parent !== R) R.add(t.o); t.o.position.set(p.face * 0.3, 1.12 + Math.sin(clock * 6) * 0.015, 0.42); t.o.rotation.set(0.1, Math.PI + p.face * 0.35, 0); t.o.scale.setScalar(1.25 * t.k); t.lid.rotation.x = -0.3 + (1 - t.k) * 1.7;
    });
  }
}
