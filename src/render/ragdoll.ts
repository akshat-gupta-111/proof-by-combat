import * as THREE from 'three';
import { G, WALL } from '../sim/tuning';
import type { BoneName, FighterModel } from './model';

// particle indices
const PEL = 0, NECK = 1, HEAD = 2, SL = 3, EL = 4, HL = 5, SR = 6, ER = 7, HR = 8, TL = 9, KL = 10, FL = 11, TR = 12, KR = 13, FR = 14, N = 15;
const SRC: [BoneName, number][] = [['hips', PEL], ['neck', NECK], ['armL', SL], ['foreL', EL], ['handL', HL], ['armR', SR], ['foreR', ER], ['handR', HR], ['thighL', TL], ['shinL', KL], ['footL', FL], ['thighR', TR], ['shinR', KR], ['footR', FR]];
const RADIUS = [0.15, 0.13, 0.15, 0.12, 0.07, 0.06, 0.12, 0.07, 0.06, 0.13, 0.08, 0.07, 0.13, 0.08, 0.07];
/** how much of the launch impulse each particle feels: hit in the chest, legs trail behind, body rotates */
const SHARE = [1, 1.3, 1.5, 1.35, 1.2, 1.05, 1.35, 1.2, 1.05, 0.85, 0.6, 0.45, 0.85, 0.6, 0.45];
const TORSO = [PEL, NECK, SL, SR, TL, TR];
type Link = [number, number, number, 0 | 1]; // a, b, length, 1 = minimum distance only

const BONES: BoneName[] = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const DOWN = new THREE.Vector3(0, -1, 0);

/** Position-based ragdoll: unconditionally stable, works at any time step (slow motion included). */
export class Ragdoll {
  active = false;
  private p = Array.from({ length: N }, () => new THREE.Vector3()); private o = Array.from({ length: N }, () => new THREE.Vector3()); private v = Array.from({ length: N }, () => new THREE.Vector3());
  private links: Link[] = [];
  private saved = BONES.map(() => new THREE.Quaternion()); private savedPos = new THREE.Vector3(); private blend = 0;
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3(); private m = new THREE.Matrix4();
  private torso = new THREE.Quaternion(); private rootQ = new THREE.Quaternion(); private q1 = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private q3 = new THREE.Quaternion(); private ident = new THREE.Quaternion();

  constructor(private model: FighterModel) {}
  get peak(): number { return this.p[PEL].y; }

  start(vx: number, vy: number): void {
    const { bones, root } = this.model; root.updateMatrixWorld(true);
    for (const [n, i] of SRC) bones[n].getWorldPosition(this.p[i]);
    bones.head.localToWorld(this.p[HEAD].set(0, 0.24, 0.02));
    for (let i = 0; i < N; i++) { this.v[i].set(vx * SHARE[i], vy * (0.75 + 0.35 * SHARE[i]), (Math.random() - 0.5) * 1.6); this.p[i].y = Math.max(this.p[i].y, RADIUS[i]); }
    if (!this.links.length) {
      const L = (a: number, b: number, k: 0 | 1 = 0, len = this.p[a].distanceTo(this.p[b])) => this.links.push([a, b, len, k]);
      for (let i = 0; i < TORSO.length; i++) for (let j = i + 1; j < TORSO.length; j++) L(TORSO[i], TORSO[j]);
      for (const [a, b] of [[NECK, HEAD], [SL, EL], [EL, HL], [SR, ER], [ER, HR], [TL, KL], [KL, FL], [TR, KR], [KR, FR]]) L(a, b);
      // joint limits as minimum distances
      L(HEAD, SL, 1, 0.3); L(HEAD, SR, 1, 0.3); L(HEAD, PEL, 1, 0.72); L(SL, HL, 1, 0.3); L(SR, HR, 1, 0.3); L(TL, FL, 1, 0.5); L(TR, FR, 1, 0.5); L(KL, KR, 1, 0.2); L(FL, FR, 1, 0.22); L(NECK, KL, 1, 0.62); L(NECK, KR, 1, 0.62); L(HL, PEL, 1, 0.24); L(HR, PEL, 1, 0.24);
    }
    this.active = true; this.blend = 0;
  }

  step(dt: number, simX: number, grav: number): void {
    if (dt <= 0) return;
    const { p, o, v } = this, h = Math.min(dt, 1 / 40);
    const drift = (simX - p[PEL].x) * Math.min(1, h * 7), side = -p[PEL].z * Math.min(1, h * 3);
    for (let i = 0; i < N; i++) { v[i].y -= G * grav * h; v[i].multiplyScalar(1 - 0.35 * h); p[i].x += drift; p[i].z += side; o[i].copy(p[i]); p[i].addScaledVector(v[i], h); }
    for (let k = 0; k < 9; k++) {
      for (const [a, b, len, min] of this.links) {
        this.a.subVectors(p[b], p[a]); const d = this.a.length() || 1e-4;
        if (min && d >= len) continue;
        this.a.multiplyScalar(((d - len) / d) * 0.5); p[a].add(this.a); p[b].sub(this.a);
      }
      for (let i = 0; i < N; i++) { if (p[i].y < RADIUS[i]) p[i].y = RADIUS[i]; const lim = WALL + 0.35; if (Math.abs(p[i].x) > lim) p[i].x = Math.sign(p[i].x) * lim; }
    }
    for (let i = 0; i < N; i++) {
      const fall = v[i].y; v[i].subVectors(p[i], o[i]).divideScalar(h);
      if (p[i].y <= RADIUS[i] + 0.002) { const f = Math.exp(-h * 9); v[i].x *= f; v[i].z *= f; if (fall < -3) v[i].y = -fall * 0.22; }
      v[i].clampLength(0, 30);
    }
  }

  private swing(parent: THREE.Quaternion, from: number, to: number, out: THREE.Quaternion, up = false): void {
    this.a.copy(DOWN); if (up) this.a.negate(); this.a.applyQuaternion(parent); this.b.subVectors(this.p[to], this.p[from]).normalize();
    out.setFromUnitVectors(this.a, this.b).multiply(parent);
  }
  private local(bone: BoneName, parent: THREE.Quaternion, world: THREE.Quaternion): void { this.model.bones[bone].quaternion.copy(parent).invert().multiply(world); }

  /** Write the particle cloud back onto the skeleton. */
  apply(): void {
    const { p, model: { bones, root } } = this; root.updateMatrixWorld();
    const Y = this.a.subVectors(p[NECK], p[PEL]).normalize(), X = this.b.subVectors(p[SL], p[SR]).add(this.c.subVectors(p[TL], p[TR])); X.addScaledVector(Y, -X.dot(Y)).normalize();
    this.torso.setFromRotationMatrix(this.m.makeBasis(X, Y, this.c.crossVectors(X, Y)));
    bones.hips.parent!.getWorldQuaternion(this.rootQ); this.local('hips', this.rootQ, this.torso); bones.hips.position.copy(bones.hips.parent!.worldToLocal(this.c.copy(p[PEL])));
    for (const n of ['spine', 'chest', 'neck', 'handL', 'handR', 'footL', 'footR'] as const) bones[n].quaternion.slerp(this.ident, 0.2);
    // the torso bones settle to straight, so torso orientation is their world orientation
    this.swing(this.torso, NECK, HEAD, this.q1, true); this.local('head', this.torso, this.q1);
    for (const [u, l, a, b, c] of [['armL', 'foreL', SL, EL, HL], ['armR', 'foreR', SR, ER, HR], ['thighL', 'shinL', TL, KL, FL], ['thighR', 'shinR', TR, KR, FR]] as const) {
      this.swing(this.torso, a, b, this.q2); this.local(u, this.torso, this.q2);
      this.swing(this.q2, b, c, this.q3); this.local(l, this.q2, this.q3);
    }
  }

  /** Hand control back to animation, easing out of whatever pose the body landed in. */
  release(): void { this.active = false; this.blend = 1; BONES.forEach((n, i) => this.saved[i].copy(this.model.bones[n].quaternion)); this.savedPos.copy(this.model.bones.hips.position); }
  settle(dt: number): void {
    if (this.blend <= 0) return;
    this.blend = Math.max(0, this.blend - dt / 0.38); const k = this.blend * this.blend * (3 - 2 * this.blend), { bones } = this.model;
    BONES.forEach((n, i) => bones[n].quaternion.slerp(this.saved[i], k)); bones.hips.position.lerp(this.savedPos, k);
  }
  cancel(): void { this.active = false; this.blend = 0; this.model.bones.hips.position.set(0, 1, 0); }
}
