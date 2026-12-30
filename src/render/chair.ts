import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, bar, box, paint, ring, type Geo } from './kit';
import { MAT as M } from './textures';
import { celMaterial, inkMaterial } from './toon';

/*
 * Stephen Hawking's powered wheelchair, with the screen he spoke through. It belongs to his model: loadFighter puts it under
 * the root, so every copy, picture and film has it. Everything he does in a fight comes from here and from space itself.
 * The one liberty taken: it can fly. In 2007 he floated without weight on an aeroplane, and left the chair behind for it.
 */
const DARK = 0x23232f, STEEL = 0x9aa2b6, SEAT = 0x34384c, GLOW = 0xc58bff, WHEEL = 0.29;
const wheel = (r: number, w: number): Geo => mergeGeometries([paint(new THREE.TorusGeometry(r - w * 0.5, w * 0.5, 8, 26), DARK, M.none), paint(new THREE.CylinderGeometry(r * 0.24, r * 0.24, w * 1.1, 12).rotateX(Math.PI / 2), STEEL, M.metal), ...Array.from({ length: 6 }, (_, i) => bar([0, 0, 0], [Math.cos(i * 1.0472) * (r - w * 0.7), Math.sin(i * 1.0472) * (r - w * 0.7), 0], w * 0.16, STEEL, M.metal))]).rotateY(Math.PI / 2);

export function makeChair(): THREE.Group {
  const o = new THREE.Group(); o.name = 'chair'; const cel = celMaterial(0xc8a8ff), ink = inkMaterial(0.007);
  const add = (g: Geo, to: THREE.Object3D): THREE.Mesh => { const m = new THREE.Mesh(g, cel); m.castShadow = m.receiveShadow = true; to.add(m, new THREE.Mesh(g, ink)); return m; };
  add(mergeGeometries([
    box(0.46, 0.085, 0.46, 0, 0.485, 0.04, SEAT, M.leather), box(0.44, 0.17, 0.42, 0, 0.32, -0.02, DARK, M.iron), box(0.47, 0.03, 0.45, 0, 0.42, 0.01, STEEL, M.metal),
    box(0.42, 0.56, 0.07, 0, 0.83, -0.215, SEAT, M.leather).rotateX(-0.06), box(0.3, 0.26, 0.04, 0, 0.84, -0.255, DARK, M.iron), bar([0, 0.98, -0.3], [0, 1.36, -0.27], 0.018, STEEL, M.metal),
    // the head rest reaches round both sides
    box(0.22, 0.12, 0.05, 0, 1.36, -0.22, SEAT, M.leather), ...[-1, 1].map((s) => box(0.045, 0.1, 0.12, s * 0.15, 1.355, -0.17, SEAT, M.leather)),
    ...[-1, 1].flatMap((s) => [box(0.085, 0.045, 0.36, s * 0.285, 0.775, 0.05, SEAT, M.leather), bar([s * 0.285, 0.44, -0.1], [s * 0.285, 0.76, -0.1], 0.016, STEEL, M.metal), bar([s * 0.14, 0.4, 0.24], [s * 0.13, 0.13, 0.44], 0.017, STEEL, M.metal), box(0.15, 0.022, 0.24, s * 0.11, 0.075, 0.5, DARK, M.iron), bar([s * 0.17, 0.36, -0.22], [s * 0.17, 0.9, -0.28], 0.017, STEEL, M.metal), bar([s * 0.17, 0.9, -0.28], [s * 0.17, 0.92, -0.39], 0.02, DARK)]),
    // joystick on the right, the arm of the screen on the left
    box(0.07, 0.05, 0.08, -0.285, 0.82, 0.21, DARK), bar([-0.285, 0.83, 0.21], [-0.285, 0.9, 0.21], 0.008, STEEL, M.metal), ball(0.017, -0.285, 0.905, 0.21, DARK),
    bar([0.3, 0.77, 0.2], [0.37, 0.84, 0.44], 0.013, STEEL, M.metal), bar([0.37, 0.84, 0.44], [0.32, 0.93, 0.54], 0.013, STEEL, M.metal), box(0.24, 0.16, 0.026, 0.29, 0.95, 0.555, DARK, M.iron),
  ]), o);
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  // seen from the front it is the back of a screen; what he reads is on his side, and a strip of light shows that it is on
  const e = new THREE.Mesh(mergeGeometries([box(0.21, 0.13, 0.004, 0.29, 0.95, 0.54, 0x3a78c8), ...[[0.17, 0], [0.1, 0.035], [0.14, 0.015]].map(([w, x], i) => box(w, 0.013, 0.004, 0.29 + x, 0.975 - i * 0.026, 0.538, 0xffffff)), box(0.16, 0.012, 0.006, 0.29, 0.95, 0.57, GLOW), ...[-1, 1].map((s) => box(0.008, 0.03, 0.34, s * 0.223, 0.33, -0.02, GLOW)), box(0.3, 0.03, 0.008, 0, 0.33, 0.194, GLOW)]), lit); o.add(e);
  const big = wheel(WHEEL, 0.085), small = wheel(0.115, 0.06);
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.name = 'roll'; w.position.set(s * 0.29, WHEEL, -0.1); add(big, w); o.add(w);
    const c = new THREE.Group(); c.name = 'caster'; c.position.set(s * 0.235, 0.115, 0.33); add(small, c); o.add(c);
  }
  // what carries it when it leaves the ground: a small horizon under the seat
  const h = new THREE.Mesh(mergeGeometries([ring(0.36, 0.022, 0, 0, 0, 0xffe0b0, 0, 36), ring(0.27, 0.014, 0, 0, 0, GLOW, 0, 32)]).rotateX(Math.PI / 2), lit); h.name = 'hover'; h.position.y = 0.02; h.scale.setScalar(0.001); o.add(h);
  o.traverse((q) => { q.frustumCulled = false; }); return o;
}

/** turns the wheels with the ground it covers, and lights the ring when it flies */
export class ChairView {
  private rolls: THREE.Object3D[] = []; private casters: THREE.Object3D[] = []; private hover!: THREE.Object3D; private a = 0; private k = 0; private x = NaN; private back = 0; private o!: THREE.Object3D;
  static of(root: THREE.Object3D): ChairView | null { const o = root.getObjectByName('chair'); if (!o) return null; const v = new ChairView(); v.o = o; o.traverse((q) => { if (q.name === 'roll') v.rolls.push(q); if (q.name === 'caster') v.casters.push(q); if (q.name === 'hover') v.hover = q; }); return v; }
  update(x: number, y: number, face: number, clock: number, dt: number, up = false, gone = 0, yaw = 0): void {
    // he has stood up: it waits behind him
    this.back += ((up ? 1 : 0) - this.back) * Math.min(1, dt * 9); const g = up ? gone : 0; this.o.position.set(-g * Math.cos(yaw), 0, -0.62 * this.back - g * Math.sin(yaw)); // it stays where it was when he leaps
    const dx = Number.isNaN(this.x) || Math.abs(x - this.x) > 1.2 ? 0 : (x - this.x) * face; this.x = x; if (y < 0.05) this.a += dx / WHEEL; else this.a += dt * 3;
    for (const r of this.rolls) r.rotation.x = this.a; for (const c of this.casters) c.rotation.x = this.a * (WHEEL / 0.115);
    this.k += ((y > 0.05 ? 1 : 0) - this.k) * Math.min(1, dt * 14); this.hover.scale.setScalar(Math.max(0.001, this.k * (1 + 0.08 * Math.sin(clock * 21)))); this.hover.rotation.y = clock * 4;
  }
}
