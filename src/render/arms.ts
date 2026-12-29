import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Fight } from '../sim/fight';
import type { Fighter, FighterId } from '../sim/types';
import type { FighterView } from './fighterView';
import { ball, bar, box, cyl, paint, ring, type Geo } from './kit';
import type { FighterModel } from './model';
import { MAT as M } from './textures';
import { celMaterial, inkMaterial } from './toon';
import { HUES } from './vfx';

/*
 * What each character holds at close range (the reasons are in meta/strikes.ts) and the streak a blow leaves behind.
 * Everything hangs on the bones and only reads the fight. A tool is modelled pointing down from the grip at the origin.
 */
const BRASS = 0xd9a441, IRON = 0x4a4a58, WOOD = 0x8a5630, STEEL = 0xb8bece, PALE = 0xf3ead2, DARK = 0x2a2230;
interface Tool { S: Geo[]; E?: Geo[]; /** how far the tip is from the grip */ tip: number }
const TOOLS: Partial<Record<FighterId, () => Tool>> = {
  newton: () => ({ tip: 0.42, S: [paint(new THREE.CylinderGeometry(0.085, 0.085, 0.4, 3).translate(0, -0.2, 0), 0xcfeaf6), cyl(0.03, 0.03, 0.1, 0, 0.03, 0, BRASS, M.metal, 8)], E: [0xff5a4a, 0xffc53a, 0x6ae07a, 0x4aa8ff, 0xa87aff].map((c, i) => box(0.012, 0.3, 0.014, -0.036 + i * 0.018, -0.2, -0.05, c)) }),
  einstein: () => ({ tip: 0.86, S: [bar([0, 0.12, 0], [0, -0.86, -0.02], 0.014, 0x7a3a20, M.none), box(0.018, 0.88, 0.012, 0, -0.38, 0.045, PALE), box(0.03, 0.09, 0.055, 0, 0.05, 0.022, DARK), box(0.022, 0.03, 0.06, 0, -0.84, 0.014, PALE)] }),
  galileo: () => ({ tip: 0.84, S: [cyl(0.042, 0.034, 0.52, 0, -0.14, 0, 0x7a2f28, 0, 12), cyl(0.032, 0.028, 0.36, 0, -0.56, 0, 0xa86a3a, 0, 12), ...[0.11, -0.12, -0.4, -0.74].map((y) => cyl(0.049, 0.049, 0.035, 0, y, 0, BRASS, M.metal, 12)), cyl(0.056, 0.05, 0.05, 0, 0.14, 0, BRASS, M.metal, 12)] }),
  raman: () => ({ tip: 0.34, S: [cyl(0.036, 0.036, 0.26, 0, -0.1, 0, BRASS, M.metal, 12), cyl(0.028, 0.028, 0.12, 0, -0.27, 0, DARK, 0, 12), cyl(0.046, 0.046, 0.03, 0, 0.03, 0, DARK, 0, 12)], E: [0xff5a6a, 0xffd04a, 0x5ae08a, 0x5a9aff].map((c, i) => cyl(0.038, 0.038, 0.014, 0, -0.06 - i * 0.03, 0, c, 0, 12)) }),
  archimedes: () => ({ tip: 0.98, S: [box(0.05, 1.24, 0.035, 0, -0.36, 0, WOOD), ...[-0.1, -0.3, -0.5, -0.7, -0.9].map((y) => box(0.054, 0.012, 0.039, 0, y, 0, DARK)), cyl(0.075, 0.075, 0.12, 0, -0.68, 0.075, BRASS, M.metal, 14), box(0.09, 0.05, 0.06, 0, -0.68, 0, BRASS, M.metal), box(0.06, 0.05, 0.045, 0, 0.26, 0, BRASS, M.metal)] }),
  curie: () => ({ tip: 1.04, S: [bar([0, 0.3, 0], [0, -0.96, 0], 0.024, IRON, M.iron, 8), box(0.1, 0.17, 0.03, 0, -1, 0, IRON, M.iron), ring(0.045, 0.014, 0, 0.34, 0, IRON, M.iron, 14)] }),
  tesla: () => ({ tip: 0.46, S: [cyl(0.034, 0.04, 0.13, 0, 0.01, 0, BRASS, M.metal, 12), cyl(0.032, 0.028, 0.05, 0, -0.45, 0, BRASS, M.metal, 12)], E: [cyl(0.03, 0.03, 0.38, 0, -0.24, 0, 0xe2ccff, 0, 12)] }),
  noether: () => ({ tip: 0.2, S: [cyl(0.021, 0.025, 0.24, 0, -0.08, 0, 0xfffdf4, 0, 8)] }),
  // a school slate in a wooden frame, with half a sum on it
  ramanujan: () => ({ tip: 0.5, S: [box(0.3, 0.38, 0.022, 0, -0.27, 0, DARK), ...[-1, 1].flatMap((s) => [box(0.028, 0.42, 0.034, s * 0.155, -0.27, 0, WOOD), box(0.34, 0.028, 0.034, 0, -0.27 + s * 0.2, 0, WOOD)]), ...[-1, 1].flatMap((z) => [[0.2, -0.16, 0], [0.13, -0.22, -0.03], [0.17, -0.28, -0.01], [0.09, -0.34, -0.05]].map(([w, y, x]) => box(w, 0.012, 0.004, x, y, z * 0.0125, PALE)))] }),
  aryabhata: () => ({ tip: 0.62, S: [paint(new THREE.CylinderGeometry(0.036, 0.006, 0.6, 10).translate(0, -0.3, 0), WOOD), cyl(0.05, 0.05, 0.03, 0, 0.01, 0, BRASS, M.metal, 14), ball(0.045, 0, 0.055, 0, BRASS, M.metal), cyl(0.031, 0.029, 0.02, 0, -0.16, 0, BRASS, M.metal, 10)] }),
  bhaskara: () => ({ tip: 0.5, S: [box(0.27, 0.36, 0.028, 0, -0.29, 0, WOOD), ...[-1, 1].map((s) => box(0.02, 0.38, 0.04, s * 0.135, -0.29, 0, BRASS, M.metal)), ...[-0.18, -0.24, -0.3, -0.36, -0.42].map((y) => box(0.22, 0.006, 0.034, 0, y, 0, PALE)), cyl(0.024, 0.024, 0.15, 0, -0.04, 0, WOOD, 0, 8), bar([0, -0.18, 0.02], [0, -0.18, 0.09], 0.01, BRASS, M.metal), bar([0, -0.18, 0.035], [0.09, -0.42, 0.035], 0.009, BRASS, M.metal)] }),
  sushruta: () => ({ tip: 0.42, S: [bar([-0.045, 0.06, 0], [0.028, -0.32, 0], 0.013, STEEL, M.metal), bar([0.045, 0.06, 0], [-0.028, -0.32, 0], 0.013, STEEL, M.metal), bar([0.028, -0.32, 0], [0.004, -0.42, 0.02], 0.016, STEEL, M.metal), bar([-0.028, -0.32, 0], [-0.004, -0.42, 0.02], 0.016, STEEL, M.metal), ...[-1, 1].map((s) => ring(0.034, 0.011, s * 0.055, 0.09, 0, STEEL, M.metal, 14)), cyl(0.022, 0.022, 0.04, 0, 0, 0, BRASS, M.metal, 8).rotateX(Math.PI / 2).translate(0, -0.175, 0)] }),
};
/** in the hand while on guard or striking; put away for laws, ultimates and films, which need the hands */
const HELD = new Set<Fighter['state']>(['idle', 'move', 'air', 'airstrike', 'guard', 'strike', 'hit', 'stagger', 'frozen']);

/** a ribbon through the last positions of the tool */
const N = 9, SUB = 4, ROWS = (N - 1) * SUB + 1;
class Trail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private pts = new Float32Array(N * 6); private pos = new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3); private n = 0; private k = 0;
  constructor() {
    const g = new THREE.BufferGeometry(), at = new Float32Array(ROWS * 4), ix: number[] = [];
    for (let i = 0; i < ROWS; i++) { at.set([i / (ROWS - 1), 0, i / (ROWS - 1), 1], i * 4); if (i < ROWS - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    this.pos.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('at', new THREE.BufferAttribute(at, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, k: { value: 0 } },
      vertexShader: 'attribute vec2 at; varying vec2 a; void main(){ a=at; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      // hard steps instead of a soft fade, like a brush stroke
      fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 a; void main(){ float l=1.-a.x, e=smoothstep(0.,.12,a.y-(1.-l)*.85); float b=floor(l*4.+.6)/4.; vec3 h=mix(c,vec3(1.),step(.8,a.y)*.8); gl_FragColor=vec4(h*b*e*k,1.); }' }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5;
  }
  update(on: boolean, a: THREE.Vector3, b: THREE.Vector3, hue: number, dt: number): void {
    if (dt <= 0) return;
    if (on && this.k <= 0) this.n = 0;
    this.k = on ? 1 : Math.max(0, this.k - dt * 7); if (this.k <= 0) { this.mesh.visible = false; return; }
    const p = this.pts; p.copyWithin(6, 0, (N - 1) * 6); p[0] = a.x; p[1] = a.y; p[2] = a.z; p[3] = b.x; p[4] = b.y; p[5] = b.z;
    if (!this.n) for (let i = 1; i < N; i++) p.copyWithin(i * 6, 0, 6); this.n = Math.min(N, this.n + 1);
    const o = this.pos.array as Float32Array;
    for (let i = 0; i < ROWS; i++) {
      const s = Math.min(N - 2, Math.floor(i / SUB)), t = (i - s * SUB) / SUB, p0 = Math.max(0, s - 1) * 6, p1 = s * 6, p2 = (s + 1) * 6, p3 = Math.min(N - 1, s + 2) * 6, t2 = t * t, t3 = t2 * t;
      for (let j = 0; j < 6; j++) o[i * 6 + j] = 0.5 * (2 * p[p1 + j] + (p[p2 + j] - p[p0 + j]) * t + (2 * p[p0 + j] - 5 * p[p1 + j] + 4 * p[p2 + j] - p[p3 + j]) * t2 + (3 * p[p1 + j] - p[p0 + j] - 3 * p[p2 + j] + p[p3 + j]) * t3);
    }
    this.pos.needsUpdate = true; const u = this.mesh.material.uniforms; u.c.value.set(hue); u.k.value = this.k * 0.8; this.mesh.visible = true;
  }
  clear(): void { this.k = this.n = 0; this.mesh.visible = false; }
}

interface Held { o: THREE.Group; tip: number }
export class Arms {
  private made = new Map<string, Held>(); private trails = [new Trail(), new Trail()]; private k = [0, 0]; private lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  private shapes = new Map<FighterId, { S: Geo; E: Geo | null; tip: number }>(); private a = new THREE.Vector3(); private b = new THREE.Vector3();
  constructor(scene: THREE.Scene) { for (const t of this.trails) scene.add(t.mesh); }

  private take(id: FighterId, side: number): Held | null {
    const make = TOOLS[id]; if (!make) return null; const key = `${id}${side}`, had = this.made.get(key); if (had) return had;
    let g = this.shapes.get(id); if (!g) { const t = make(); g = { S: mergeGeometries(t.S), E: t.E ? mergeGeometries(t.E) : null, tip: t.tip }; this.shapes.set(id, g); }
    const o = new THREE.Group(), m = new THREE.Mesh(g.S, celMaterial(HUES[id][1])); m.castShadow = true; o.add(m, new THREE.Mesh(g.S, inkMaterial(0.007))); if (g.E) o.add(new THREE.Mesh(g.E, this.lit));
    o.rotation.x = -0.52; o.position.set(0, -0.09, 0.03); o.visible = false; o.traverse((q) => { q.frustumCulled = false; }); const h = { o, tip: g.tip }; this.made.set(key, h); return h;
  }
  /** everything these characters hold, drawn once behind the versus card */
  prewarm(ids: FighterId[], model: (id: FighterId) => FighterModel, draw: () => void): void {
    const all = ids.flatMap((id) => [0, 1].map((s) => { const h = this.take(id, s); if (h) { model(id).bones.handR.add(h.o); h.o.visible = true; h.o.scale.setScalar(1); } return h; }));
    for (const t of this.trails) t.mesh.visible = true; draw(); this.clear(); for (const h of all) if (h) { h.o.visible = false; h.o.removeFromParent(); }
  }
  clear(): void { this.k[0] = this.k[1] = 0; for (const t of this.trails) t.clear(); for (const h of this.made.values()) h.o.visible = false; }

  update(f: Fight, views: FighterView[], dt: number): void {
    for (let i = 0; i < 2; i++) {
      const p = f.fighters[i], v = views[i], h = this.take(p.id, i), right = p.face > 0, blow = p.state === 'strike' || p.state === 'airstrike';
      this.k[i] += ((HELD.has(p.state) && !f.scene ? 1 : 0) - this.k[i]) * Math.min(1, dt * 18);
      // Gupta Ji's second and third blows are kicks
      const foot = p.id === 'gupta' && p.state === 'strike' && p.combo > 0, left = p.id === 'gupta' ? !(foot && p.combo === 2) : p.id === 'patanjali' && p.state === 'strike' && p.combo === 0;
      const bone = v.model.bones[`${foot ? 'foot' : 'hand'}${left === right ? 'L' : 'R'}`];
      if (h) { const hand = v.model.bones[right ? 'handR' : 'handL']; if (h.o.parent !== hand) hand.add(h.o); h.o.visible = this.k[i] > 0.05; h.o.scale.setScalar(Math.max(0.05, this.k[i])); }
      const on = blow && !f.scene && p.t > 0.03 && (p.state === 'airstrike' ? p.t < 0.24 : p.t < 0.3 + p.combo * 0.05);
      if (h && h.o.visible) { h.o.updateWorldMatrix(true, false); this.a.set(0, -h.tip * 0.25, 0).applyMatrix4(h.o.matrixWorld); this.b.set(0, -h.tip, 0).applyMatrix4(h.o.matrixWorld); }
      else { bone.updateWorldMatrix(true, false); this.a.set(0, 0.06, 0).applyMatrix4(bone.matrixWorld); this.b.set(0, -0.16, foot ? 0.1 : 0).applyMatrix4(bone.matrixWorld); }
      this.trails[i].update(on, this.a, this.b, HUES[p.id][1], dt);
    }
  }
}
