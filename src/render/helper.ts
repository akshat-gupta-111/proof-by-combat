import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HELP, type Offer } from '../sim/home';
import { HOME } from '../sim/tuning';
import type { FighterId, Side } from '../sim/types';
import { ball, bar, box, cyl, paint, ring, type Geo } from './kit';
import { MAT as M } from './textures';
import { celMaterial } from './toon';

/** What helps the owner in each home ground: solid parts, and parts that shine by themselves. See sim/home.ts for the rules. */
export type Thing = { S: Geo[]; E?: Geo[] };
export const cup = (pts: [number, number][], c: number, mat: number = 0, seg = 16): Geo => paint(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), c, mat);
export const apple = (r: number, x = 0, y = 0, z = 0): Geo[] => [paint(new THREE.SphereGeometry(r, 14, 10).scale(1, 0.92, 1).translate(x, y, z), 0xdc3428, M.skin), cyl(r * 0.07, r * 0.09, r * 0.6, x, y + r * 1.1, z, 0x5a3420, M.wood, 5), paint(new THREE.SphereGeometry(r * 0.3, 8, 5).scale(1.4, 0.25, 0.7).translate(x + r * 0.4, y + r * 1.15, z), 0x5aa83a, M.linen)];
const around = (n: number, f: (a: number, i: number) => Geo[]): Geo[] => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i)).flat();
const THINGS: Record<FighterId, () => Thing> = {
  newton: () => ({ S: [...apple(0.24), ...apple(0.2, 0.42, 0.35, 0.1), ...apple(0.19, -0.4, 0.5, -0.1), ...apple(0.17, 0.12, 0.85, -0.15), ...apple(0.18, -0.2, 1.25, 0.1)] }),
  galileo: () => ({ S: [ball(0.36, 0, 0, 0, 0x3a3f4a, M.iron, 16), ball(0.17, 0.5, 0.02, 0.1, 0x4a4f5a, M.iron, 12)] }),
  tesla: () => { const E: Geo[] = []; let p: [number, number, number] = [0, 0, 0]; for (let i = 1; i <= 11; i++) { const q: [number, number, number] = [i === 11 ? 0.6 : Math.sin(i * 2.4) * 0.34, i * 0.85, Math.cos(i * 1.7) * 0.12]; E.push(bar(p, q, 0.07 - i * 0.002, 0xe8dcff, 0, 5)); if (i % 3 === 1) E.push(bar(q, [q[0] + (i % 2 ? 0.8 : -0.8), q[1] - 0.7, 0], 0.03, 0xb48aff, 0, 4)); p = q; } return { S: [], E }; },
  archimedes: () => ({ S: [], E: [cyl(0.95, 0.62, 10, 0, 5, 0, 0x6a4410, 0, 20), cyl(0.5, 0.36, 10, 0, 5, 0, 0xa87a2a, 0, 16)] }),
  raman: () => ({ S: [ball(0.4, 0, 0, 0, 0x2f9ae0, M.metal, 14), ...around(6, (a, i) => [ball(0.13 + (i % 3) * 0.05, Math.cos(a) * 0.55, 0.25 + (i % 2) * 0.4, Math.sin(a) * 0.3, i % 2 ? 0x7fd0ff : 0x2f9ae0, M.metal, 8)])] }),
  // a guest from the future, on his way to the party of 2009
  hawking: () => ({ S: [cyl(0.42, 0.5, 0.85, 0, 0.1, 0, 0xd8dce8, M.metal, 18), paint(new THREE.SphereGeometry(0.42, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.52, 0), 0xb48aff, M.metal), ring(0.5, 0.06, 0, -0.3, 0, 0x6a5a9a, M.metal, 24).rotateX(0), paint(new THREE.ConeGeometry(0.17, 0.42, 14).translate(0.12, 1.1, 0), 0xff5c9a, M.linen), ball(0.06, 0.12, 1.34, 0, 0xffe08a, M.linen, 8)], E: [ball(0.15, 0, 0.2, 0.44, 0x9fe8ff, 0, 12)] }),
  gupta: () => ({ S: [cup([[0, 0], [0.26, 0], [0.29, 0.06], [0.3, 0.56], [0.26, 0.56], [0.25, 0.44], [0, 0.44]], 0xf2f4fa, M.stone), paint(new THREE.TorusGeometry(0.15, 0.04, 8, 16).translate(0.38, 0.3, 0), 0xf2f4fa, M.stone), cyl(0.25, 0.25, 0.02, 0, 0.47, 0, 0x4a2a18, 0, 16)] }),
  einstein: () => ({ S: [cyl(0.05, 0.07, 0.4, 0, 0.1, 0, 0x2c3a4a, M.iron), paint(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 24).rotateX(Math.PI / 2).translate(0, 0.66, 0), 0x2c3a4a, M.iron), box(0.04, 0.27, 0.02, 0, 0.77, 0.12, 0x1a1226), box(0.2, 0.04, 0.02, 0.08, 0.66, 0.12, 0xc23a2a)], E: [paint(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 24).rotateX(Math.PI / 2).translate(0, 0.66, 0.09), 0xfff2cc)] }),
  curie: () => ({ S: [cup([[0, 0], [0.3, 0.02], [0.32, 0.2], [0.1, 0.5], [0.1, 0.78], [0.13, 0.8]], 0x9fd8c8, M.metal), cyl(0.08, 0.08, 0.12, 0, 0.84, 0, 0x8a5a34, M.wood)], E: [cyl(0.31, 0.27, 0.17, 0, 0.12, 0, 0x7aff8a, 0, 16)] }),
  noether: () => ({ S: [cyl(0.05, 0.05, 0.75, 0, 0.4, 0, 0xd8b04a, M.metal), cyl(0.2, 0.24, 0.07, 0, 0.03, 0, 0xd8b04a, M.metal, 16), box(1, 0.04, 0.05, 0, 0.78, 0, 0xd8b04a, M.metal), ...[-1, 1].flatMap((s) => [bar([s * 0.47, 0.77, 0], [s * 0.33, 0.45, 0], 0.01, 0xd8b04a), bar([s * 0.47, 0.77, 0], [s * 0.61, 0.45, 0], 0.01, 0xd8b04a), cup([[0, 0.38], [0.12, 0.39], [0.2, 0.46]], 0xe8c860, M.metal).translate(s * 0.47, 0, 0), ball(0.1, s * 0.47, 0.5, 0, 0xb48aff, M.stone, 8)])] }),
  aryabhata: () => ({ S: [cyl(0.05, 0.16, 0.3, 0, 0.12, 0, 0x8a5a34, M.wood), paint(new THREE.TorusGeometry(0.4, 0.025, 6, 32).translate(0, 0.68, 0), 0xe0b04a, M.metal), paint(new THREE.TorusGeometry(0.4, 0.025, 6, 32).rotateY(Math.PI / 2).translate(0, 0.68, 0), 0xe0b04a, M.metal), paint(new THREE.TorusGeometry(0.4, 0.025, 6, 32).rotateX(Math.PI / 2 - 0.4).translate(0, 0.68, 0), 0xc8843a, M.metal), ball(0.13, 0, 0.68, 0, 0x4a8ad8, M.stone, 12)], E: [ball(0.05, 0.4, 0.68, 0, 0xfff0b0, 0, 8)] }),
  // the water clock of Lilavati: a bowl with a small hole, sinking in a basin
  bhaskara: () => ({ S: [cup([[0, 0], [0.34, 0], [0.48, 0.2], [0.5, 0.4], [0.46, 0.4], [0.44, 0.22]], 0xc87838, M.metal, 20), cyl(0.45, 0.45, 0.02, 0, 0.33, 0, 0x3a9ad8, M.metal, 20), cup([[0, 0.3], [0.15, 0.32], [0.22, 0.44], [0.2, 0.44]], 0xf0c860, M.metal)] }),
  sushruta: () => ({ S: [cup([[0, 0], [0.18, 0], [0.16, 0.1], [0.3, 0.3], [0.32, 0.48], [0.26, 0.48], [0.22, 0.3], [0, 0.24]], 0xb8a890, M.stone), bar([0.02, 0.32, 0], [0.32, 0.85, 0.05], 0.05, 0xd8ccb8, M.stone), ...around(5, (a) => [paint(new THREE.SphereGeometry(0.13, 8, 5).scale(1, 0.2, 0.5).rotateZ(0.5).rotateY(-a).translate(Math.cos(a) * 0.2, 0.5, Math.sin(a) * 0.2), 0x4aa84a, M.linen)])] }),
  patanjali: () => ({ S: [cup([[0, 0], [0.2, 0], [0.06, 0.08], [0.06, 0.24], [0.26, 0.32], [0.28, 0.4], [0, 0.36]], 0xd8a040, M.metal), cyl(0.42, 0.42, 0.04, 0, -0.02, 0, 0xc86a3a, M.knit, 20)], E: [paint(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 2, 1).translate(0, 0.54, 0), 0xffd060)] }),
  ramanujan: () => ({ S: [box(0.86, 0.62, 0.05, 0, 0.5, 0, 0x8a5a34, M.wood), box(0.76, 0.52, 0.06, 0, 0.5, 0.005, 0x26303a, M.stone), bar([-0.3, 0, -0.1], [-0.25, 0.3, 0], 0.03, 0x8a5a34, M.wood), bar([0.3, 0, -0.1], [0.25, 0.3, 0], 0.03, 0x8a5a34, M.wood)], E: [paint(new THREE.TorusGeometry(0.09, 0.016, 5, 20).translate(-0.095, 0.52, 0.045), 0xf4f6f0), paint(new THREE.TorusGeometry(0.09, 0.016, 5, 20).translate(0.095, 0.52, 0.045), 0xf4f6f0)] }),
  ravan: () => ({ S: [cup([[0, 0], [0.24, 0], [0.12, 0.12], [0.14, 0.26], [0.42, 0.46], [0.44, 0.56], [0.36, 0.5], [0, 0.4]], 0x9a5a28, M.metal, 8)], E: around(5, (a, i) => [paint(new THREE.ConeGeometry(0.1 + (i % 2) * 0.04, 0.42 + (i % 3) * 0.12, 7).translate(Math.cos(a) * 0.17, 0.72, Math.sin(a) * 0.17), i % 2 ? 0xff7a2a : 0xffc23a)]) }),
};

export const glow = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
const RED = 0xff4a32, FALL = 0.36;
/** Draws what the place does. It only reads the rules, and everything in it is made once and moved. */
export class Helper {
  readonly group = new THREE.Group();
  private made = new Map<FighterId, THREE.Group>(); private marks: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []; private twin = new Map<FighterId, THREE.Group>();
  private solid = celMaterial(0xfff0d0); private lit = glow(); private beam = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  private last: { x: [number, number]; at: [boolean, boolean]; t: number; what: FighterId; took: number } | null = null;
  constructor(scene: THREE.Scene) {
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(mergeGeometries([new THREE.RingGeometry(0.72, 0.84, 36).rotateX(-Math.PI / 2), new THREE.CircleGeometry(0.72, 32).rotateX(-Math.PI / 2)], true), new THREE.MeshBasicMaterial({ color: RED, transparent: true, depthWrite: false, fog: false })); m.position.y = 0.03; m.visible = false; this.marks.push(m); this.group.add(m); }
    scene.add(this.group);
  }
  private get(id: FighterId, i: number): THREE.Group {
    const all = i ? this.twin : this.made; let g = all.get(id); if (g) return g;
    g = new THREE.Group(); const first = i ? this.get(id, 0) : null;
    if (first) for (const c of first.children) { const m = new THREE.Mesh((c as THREE.Mesh).geometry, (c as THREE.Mesh).material); m.castShadow = c.castShadow; g.add(m); }
    else { const T = THINGS[id](), beam = id === 'tesla' || id === 'archimedes'; if (T.S.length) { const m = new THREE.Mesh(mergeGeometries(T.S), this.solid); m.castShadow = true; g.add(m); } if (T.E) g.add(new THREE.Mesh(mergeGeometries(T.E), beam ? this.beam : this.lit)); }
    g.visible = false; all.set(id, g); this.group.add(g); return g;
  }
  /** made before the fight, also when only the place is new */
  build(id: FighterId): void { this.get(id, 0); this.get(id, 1); }
  /** behind the versus card */
  prewarm(id: FighterId, draw: () => void): void { const g = [this.get(id, 0), this.get('archimedes', 0), this.get('curie', 0), ...this.marks]; for (const o of g) { o.visible = true; o.traverse((q) => { q.frustumCulled = false; }); } draw(); for (const o of g) o.visible = false; }
  clear(): void { this.last = null; for (const o of this.group.children) o.visible = false; }
  /** it has come down, or somebody has taken it */
  done(what: 'land' | 'take' | 'gone', side: Side | null): void { if (this.last) { this.last.t = what === 'land' ? HOME.warn : 9; this.last.took = side ?? -1; } }

  update(place: FighterId | null, now: Offer | null, clock: number, dt: number): void {
    if (now && place) { this.last = { x: [...now.x], at: [...now.at], t: now.t, what: place, took: -1 }; }
    else if (this.last) { this.last.t += dt; if (HELP[this.last.what].kind === 'spot' || this.last.t > HOME.warn + 1) { this.clear(); return; } }
    const L = this.last; if (!L) return; const down = HELP[L.what].kind === 'down', beam = L.what === 'tesla' || L.what === 'archimedes';
    for (let i = 0; i < 2; i++) {
      const g = this.get(L.what, i), m = this.marks[i], on = down ? L.at[i] : i === 0; if (!on) { g.visible = m.visible = false; continue; }
      const x = L.x[i], k = down ? Math.min(1, L.t / HOME.warn) : Math.min(1, L.t * 4);
      m.position.x = x; m.visible = !down || L.t < HOME.warn; m.material.color.set(down ? RED : 0x7affc8); m.material.opacity = down ? 0.28 + 0.4 * k * (0.6 + 0.4 * Math.sin(clock * (14 + k * 20))) : 0.3 + 0.12 * Math.sin(clock * 5); m.scale.setScalar(down ? 1.25 - 0.25 * k : k * (1 + 0.04 * Math.sin(clock * 5)));
      if (!down) { g.visible = true; g.position.set(x, 0.5 + Math.sin(clock * 2.4) * 0.08, -0.55); g.rotation.y = Math.sin(clock * 1.1) * 0.5; g.scale.setScalar(k * 1.25); continue; }
      const u = L.t - HOME.warn;
      if (beam) { g.visible = u > -0.05 && u < 0.32; g.position.set(x, 0, -0.1); const s = L.what === 'tesla' ? 1 : Math.max(0.05, 1 - Math.abs(u - 0.1) * 3); g.scale.set(s * (L.what === 'tesla' && Math.floor(clock * 30) % 2 ? -1 : 1), 1, s); this.beam.opacity = Math.max(0, 1 - Math.max(0, u) * 3); continue; }
      // falling freely: the last part of the way is seen, then two small bounces
      g.visible = u > -FALL * 2.2; const h = u < 0 ? 0.5 * 26 * u * u * 1.4 : Math.abs(Math.sin(Math.min(1, u / 0.7) * Math.PI * 2)) * 0.5 * Math.max(0, 1 - u / 0.7);
      g.position.set(x + Math.max(0, u) * (i ? -0.5 : 0.5), 0.36 + h, -0.35); g.rotation.set(0, 0, u > 0 ? -u * 2 : u * 1.5); g.scale.setScalar(u > 0.7 ? Math.max(0.01, 1 - (u - 0.7) / 0.3) : 1);
    }
  }
}
