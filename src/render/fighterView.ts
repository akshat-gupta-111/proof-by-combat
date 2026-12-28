import * as THREE from 'three';
import type { Fighter } from '../sim/types';
import type { BoneName, FighterModel } from './model';
import { Ragdoll } from './ragdoll';
import { targetPose, type Pose } from './poses';
import { Limbs, sizeOf } from '../boss/body';

const D = Math.PI / 180;
const NAMES: BoneName[] = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const MIRROR = Object.fromEntries(NAMES.map((n) => [n, n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n])) as Record<BoneName, BoneName>;
/** turned a little towards the camera so faces stay readable */
const YAW = Math.PI / 2 - 0.42;

const GOLD = new THREE.Vector3(1, 0.78, 0.3), CYAN = new THREE.Vector3(0.35, 0.95, 1), WHITE = new THREE.Vector3(1, 1, 1);

/** Turns a sim Fighter into a posed, squashed, tinted 3D body. Owns no game state. */
export class FighterView {
  private cur = new Float32Array(NAMES.length * 3);
  private y = 0; private pitch = 0; private fwd = 0; private yaw = 0;
  private coat = [0, 0, 0, 0]; private hair = [0, 0];
  private px = 0; private last = ''; private flash = 0; private shake = 0; private squash = 0;
  private flinch = [0, 0, 0, 0]; private kick: [number, number] | null = null;
  readonly hand = new THREE.Vector3(); readonly doll: Ragdoll; gravity = 1; /** how large the body looks: only Ravan ever changes it */ size = 1; private limbs: Limbs;

  constructor(readonly model: FighterModel) { this.doll = new Ragdoll(model); this.limbs = new Limbs(model); }

  reset(f: Fighter): void { this.px = f.x; this.yaw = f.face * YAW; this.flash = 0; this.flinch.fill(0); this.kick = null; this.doll.cancel(); this.pose(f, 0, 1); this.size = 1; this.limbs.update(f, 0, 1); }
  /** dir: world direction of the blow; dmg sets the size of the impulse through the spine */
  impact(heavy: boolean, dmg: number, dir: number, face: number): void {
    this.flash = 1; this.shake = heavy ? 0.12 : 0.05;
    this.flinch[2] += dir * face * Math.min(16, 4 + dmg * 0.6); this.flinch[3] += (Math.random() - 0.5) * dmg * 1.2;
    if (heavy) this.kick = [dir * dmg * 0.09, 0];
  }
  land(v: number): void { this.squash = Math.min(0.16, v * 0.012); }

  update(f: Fighter, x: number, y: number, dt: number, clock: number, held: boolean): void {
    if ((f.state === 'cast' || f.state === 'rush') && f.law) this.last = `${f.id}.${f.law}`;
    else if (f.state === 'ultcast') this.last = `${f.id}.ult`;
    else if (f.state === 'spcast') this.last = `${f.id}.special`;
    else if (f.state === 'grab' || f.state === 'reach') this.last = 'ravan.throw';
    else if (f.state === 'giant') this.last = 'ravan.giant';
    const slow = f.dilate > 0 ? 0.38 : 1;
    const limp = f.state === 'down' || f.state === 'dead', d = this.doll, pdt = held && f.state !== 'ultcast' && f.state !== 'spcast' ? 0 : dt * slow;
    if (d.active && !limp) d.release();
    if (!d.active) this.pose(f, clock, limp ? 0 : pdt);

    this.size += (sizeOf(f) - this.size) * (1 - Math.exp(-dt * 13)); this.limbs.update(f, clock, dt);
    const turn = f.state === 'wake' ? 0.3 : f.state === 'giant' ? 0.55 : f.state === 'grab' && f.form > 0 ? 0.72 : 1; // the fan of arms is seen best from the front
    this.yaw += (f.face * YAW * turn - this.yaw) * Math.min(1, dt * 16);
    this.flash = Math.max(0, this.flash - dt * 7); this.shake *= Math.exp(-dt * 14); this.squash *= Math.exp(-dt * 11);
    const r = this.model.root, jitter = this.shake * Math.sin(clock * 90);
    r.rotation.set(0, this.yaw, f.tip > 0 && !limp ? Math.sin(clock * 6.5) * 0.13 * Math.min(1, f.tip * 2) : 0);
    r.position.set(x + jitter + f.face * this.fwd, y, 0);
    const vy = f.y > 0 ? Math.min(0.1, Math.abs(f.vy) * 0.008) : 0;
    if (limp) {
      if (!d.active) { r.updateMatrixWorld(true); d.start(f.vx + (this.kick?.[0] ?? 0), Math.max(f.vy, 2)); this.kick = null; }
      r.position.y = 0; r.scale.setScalar(1); if (!held) d.step(dt * slow, f.x, this.gravity); d.apply();
    } else { this.react(pdt); d.settle(pdt); }
    if (limp) this.size = 1; else { const z = this.size; r.scale.set(z * (1 + this.squash * 0.6 - vy * 0.5), z * (1 - this.squash + vy), z * (1 + this.squash * 0.6 - vy * 0.5)); }

    // tint: hit flash, inertia lock, dilated clock
    const u = this.model.cel.userData.flash.value;
    if (this.flash > 0.02) u.set(WHITE.x, WHITE.y, WHITE.z, this.flash * 0.75);
    else if (f.state === 'frozen') u.set(GOLD.x, GOLD.y, GOLD.z, 0.5);
    else if (f.dilate > 0) u.set(CYAN.x, CYAN.y, CYAN.z, 0.3 + 0.1 * Math.sin(clock * 5));
    else if (f.numb > 0) u.set(0.45, 1, 0.6, 0.22 + 0.1 * Math.sin(clock * 9));
    else if (f.root > 0) u.set(1, 0.72, 0.25, 0.3);
    else if (f.flip > 0) u.set(0.5, 0.6, 1, 0.24 + 0.1 * Math.sin(clock * 7));
    else if (f.loopT > 0) u.set(1, 0.45, 0.35, 0.24);
    else u.w = 0;

    this.cloth(f, x, dt * slow);
    this.model.bones[f.face > 0 ? 'handR' : 'handL'].getWorldPosition(this.hand);
  }

  /** damped spring in the spine: every blow visibly travels through the body */
  private react(dt: number): void {
    const q = this.flinch, h = Math.min(dt, 1 / 30);
    for (let i = 0; i < 2; i++) { q[i + 2] += (-q[i] * 260 - q[i + 2] * 17) * h; q[i] += q[i + 2] * h; }
    const b = this.model.bones; b.spine.rotation.x += q[0] * 0.35; b.chest.rotation.x += q[0] * 0.5; b.head.rotation.x += q[0] * 0.8; b.chest.rotation.y += q[1] * 0.5; b.head.rotation.y += q[1] * 0.7;
  }

  private pose(f: Fighter, clock: number, dt: number): void {
    const { pose, rate } = targetPose(f, clock, this.last);
    const k = dt >= 1 ? 1 : 1 - Math.exp(-rate * dt);
    const flip = f.face < 0, c = this.cur, b = this.model.bones;
    for (let i = 0; i < NAMES.length; i++) {
      const t = (pose as Pose)[flip ? MIRROR[NAMES[i]] : NAMES[i]], j = i * 3, m = flip ? -1 : 1;
      c[j] += ((t ? t[0] : 0) - c[j]) * k; c[j + 1] += ((t ? t[1] * m : 0) - c[j + 1]) * k; c[j + 2] += ((t ? t[2] * m : 0) - c[j + 2]) * k;
      b[NAMES[i]].rotation.set(c[j] * D, c[j + 1] * D, c[j + 2] * D);
    }
    this.y += ((pose.y ?? 0) - this.y) * k; this.pitch += ((pose.pitch ?? 0) - this.pitch) * k; this.fwd += ((pose.fwd ?? 0) - this.fwd) * k;
    b.hips.position.set(0, 1 + this.y, 0);
    b.hips.rotation.x += this.pitch * D;
  }

  /** two damped springs per coat tail, one for the hair */
  private cloth(f: Fighter, x: number, dt: number): void {
    const v = dt > 0 ? (x - this.px) / Math.max(dt, 1 / 240) : 0; this.px = x;
    const fwd = Math.max(-12, Math.min(26, v * f.face)), b = this.model.bones, s = Math.min(dt, 1 / 30);
    const lift = Math.min(1.25, Math.max(-0.35, fwd * 0.075) - f.vy * 0.03);
    for (let i = 0; i < 2; i++) {
      const thigh = b[i ? 'thighR' : 'thighL'].rotation.x, want = Math.max(lift, thigh * 0.55, 0);
      this.coat[i + 2] += ((want - this.coat[i]) * 190 - this.coat[i + 2] * 15) * s; this.coat[i] += this.coat[i + 2] * s;
      b[i ? 'coatR' : 'coatL'].rotation.set(this.coat[i], 0, (i ? -1 : 1) * (0.05 + Math.abs(this.coat[i]) * 0.16));
    }
    const hw = Math.min(0.6, Math.max(-0.4, fwd * 0.035 - f.vy * 0.02));
    this.hair[1] += ((hw - this.hair[0]) * 160 - this.hair[1] * 11) * s; this.hair[0] += this.hair[1] * s;
    b.hair.rotation.x = this.hair[0];
  }
}
