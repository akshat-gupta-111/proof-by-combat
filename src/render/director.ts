import * as THREE from 'three';
import type { Fight } from '../sim/fight';
import type { EntityKind, Fighter, GameEvent, Side } from '../sim/types';
import { FORM, INTRO, WALL } from '../sim/tuning';

/** One framing. Every field is absolute; the director blends it over the gameplay camera by `w`. */
interface Frame { px: number; py: number; pz: number; lx: number; ly: number; lz: number; fov: number; roll: number; w: number }
type Shot = { life: number; letterbox: boolean; frame: (u: number, t: number) => Partial<Frame> };
const BASE_FOV = 34;
/** ultimates: everything that should shake the whole room */
export const BIG: ReadonlySet<EntityKind> = new Set<EntityKind>(['train', 'annihilate', 'moons', 'sea', 'mirrors', 'nobel', 'coil', 'symmetry', 'circle', 'bees', 'kit', 'limbs', 'evaporate', 'pages', 'heads']);
const ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const out3 = (t: number) => 1 - (1 - Math.min(1, t)) ** 3;
const bump = (u: number, a: number, b: number) => ease(u / a) * (1 - ease((u - b) / (1 - b)));
const clampX = (x: number) => Math.max(-WALL - 0.1, Math.min(WALL + 0.1, x));
/** smooth pseudo-random in -1…1, cheap enough to call a dozen times a frame */
const wob = (t: number, s: number) => Math.sin(t * 1.0 + s) * 0.5 + Math.sin(t * 2.17 + s * 1.7) * 0.3 + Math.sin(t * 4.31 + s * 2.3) * 0.2;

class Spring { x = 0; v = 0; constructor(private k: number, private c: number) {} step(h: number): number { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; return this.x; } }

/**
 * Camera operator. Gameplay framing is always computed; cinematic shots are layered on top.
 * Full cuts are reserved for moments when the player has nothing to answer.
 */
export class Director {
  menu = true; letterbox = false; /** size of the largest fighter: a giant needs a step back */ tall = 1;
  /** on the menu stage: both fighters, or the player's own beside the character panel */
  solo = false; /** who speaks first before the match */ first: Side = 0;
  /** live head positions, so close-ups follow the pose instead of a fixed height */
  readonly heads = [new THREE.Vector3(0, 1.7, 0), new THREE.Vector3(0, 1.7, 0)];
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private pos = new THREE.Vector3(0, 2, 12); private look = new THREE.Vector3(0, 1.2, 0);
  private a = new THREE.Vector3(); private b = new THREE.Vector3();
  private queue: Shot[] = []; private t = 0;
  private trauma = 0; private kx = new Spring(170, 15); private ky = new Spring(170, 15); private kz = new Spring(120, 14); private kr = new Spring(150, 12); private kf = new Spring(130, 14);
  private lean = 0; private leanX = 0; private wide = 0; private tilt = 0; private spin = 0; private vertigo = 0;

  constructor(private cam: THREE.PerspectiveCamera) {}

  reset(): void { this.queue.length = 0; this.t = 0; this.trauma = this.lean = this.wide = this.tilt = this.spin = this.vertigo = 0; for (const s of [this.kx, this.ky, this.kz, this.kr, this.kf]) s.x = s.v = 0; }
  shake(k: number): void { this.trauma = Math.min(1, Math.max(this.trauma, k)); }
  /** A physical shove: the camera is thrown along the blow and springs back. */
  punch(dir: number, k: number): void { if (this.reduced) return; this.kx.v += dir * k * 5; this.ky.v += k * 1.6; this.kz.v -= k * 13; this.kr.v -= dir * k * 0.85; this.kf.v -= k * 60; this.shake(k * 0.55); }
  private play(...s: Shot[]): void { if (this.reduced) return; this.queue = s; this.t = 0; }

  onEvent(e: GameEvent, f: Fight): void {
    const F = f.fighters, P = this.cam.aspect < 1 ? 1.45 : 1;
    switch (e.type) {
      case 'round': this.reset(); if (e.n === 1) { const i = this.first, l = f.mods.talk ? INTRO.each : 0.6; this.play(this.sizeUp(F[i], P, l), this.sizeUp(F[i ? 0 : 1], P, l), this.crane()); } else this.play(this.crane()); break;
      case 'fight': if (this.queue.length > 1) this.play(this.crane()); break;
      case 'counter': this.play(this.arc(f, e.side, P)); this.punch(F[e.side].face, 0.5); break;
      case 'specialcast': this.play(this.eyes(F[e.side], e.side, P)); break;
      case 'sceneEnd': this.reset(); break;
      case 'ultcast': this.play(this.eyes(F[e.side], e.side, P), this.hero(F[e.side], P)); break;
      case 'ultfire': { const p = F[e.side], o = f.other(p); this.play(p.id === 'newton' || p.id === 'raman' || p.id === 'aryabhata' ? this.onTheTracks(p, o, f, P) : p.id === 'einstein' ? this.fallingSun(o, f, P) : p.id === 'archimedes' || p.id === 'tesla' || p.id === 'sushruta' ? this.heavens(o, P) : p.id === 'gupta' ? this.orbit(p, P, 0.6) : this.orbit(o, P, p.id === 'noether' ? 1.45 : p.id === 'curie' ? 1.25 : 0.95)); break; }
      case 'hit': {
        const ult = /\.(ult|special)$/.test(e.key), d = F[e.side];
        this.punch(e.dir || 1, ult ? 1.5 : e.heavy ? 0.55 + e.dmg * 0.016 : 0.1 + e.dmg * 0.012);
        if (e.ko && F[e.by].wins >= 2) this.play(this.crash(d, e.dir, P), this.after(e.side, P));
        else if (e.ko) this.play(this.crash(d, e.dir, P), this.ground(d, e.dir, P), this.victor(F[e.by], P));
        else if (ult) this.play(this.flung(d, e.dir, P));
        break;
      }
      case 'ko': if (e.time) this.play(...(F[e.loser ? 0 : 1].wins >= 2 ? [this.after(e.loser, P)] : []), this.victor(F[e.loser ? 0 : 1], P)); break;
      case 'parry': this.punch(-F[e.side].face, 0.6); break;
      case 'wake': this.play(this.change(F[1], P, e.again ? FORM.again : FORM.scene)); break;
      case 'wakeEnd': this.queue.length = 0; break;
      case 'wall': this.punch(Math.sign(e.x), 0.9); break;
      case 'impact': this.shake(BIG.has(e.kind) ? 1 : 0.55); if (e.kind === 'lever' || e.kind === 'ball') this.kr.v += 0.25; if (e.kind === 'apple' || e.kind === 'ball' || e.kind === 'lever') { this.ky.v -= 5; this.kf.v -= 30; } break;
      case 'swap': this.kx.v += Math.sign(e.to - e.from) * 3.5; this.kf.v -= 45; break;
      case 'clash': this.queue.length = 0; this.punch(0, 0.7); break;
      case 'clashEnd': this.punch(e.winner === 0 ? F[0].face : F[1].face, 1.2); break;
      case 'cast': this.shake(F[e.side].id === 'newton' ? 0.34 : 0.12); break;
      case 'over': this.play({ ...this.victor(F[e.winner], P), life: 1e6 }); break;
      default: break;
    }
  }

  /* ---------------- shot list ---------------- */
  private sizeUp(p: Fighter, P: number, life: number): Shot { const s = p.face; return { life, letterbox: true, frame: (u) => ({ px: p.x + s * (1.35 - u * 0.3) * P, py: 1.35 + u * 0.18, pz: (2.1 - u * 0.25) * P, lx: p.x - s * 0.1, ly: 1.58, lz: 0, fov: 30, roll: s * (0.07 - u * 0.05), w: 1 }) }; }
  private crane(): Shot { return { life: 0.7, letterbox: false, frame: (u) => ({ px: -2.4 * (1 - u), py: 4.6, pz: 9, lx: 0, ly: 2.2, lz: -2, fov: 38, roll: 0, w: 1 - ease(u) }) }; }
  /** extreme close-up: the size-up every short in the genre opens with */
  private eyes(p: Fighter, side: Side, P: number): Shot { const s = p.face, H = this.heads[side]; return { life: 0.5, letterbox: true, frame: (u) => ({ px: H.x + s * (1.45 - u * 0.15) * P, py: H.y - 0.04, pz: H.z + (0.85 - u * 0.1) * P, lx: H.x + s * 0.04, ly: H.y, lz: H.z, fov: 24 - u * 3, roll: s * 0.13, w: 1 }) }; }
  private hero(p: Fighter, P: number): Shot { const s = p.face; return { life: 1.3, letterbox: true, frame: (u) => { const a = 0.95 - u * 0.75; return { px: p.x + s * Math.sin(a) * 2.7 * P, py: 0.32 + u * 0.12, pz: Math.cos(a) * 2.7 * P, lx: p.x, ly: 1.5, lz: 0, fov: 46, roll: -s * 0.1 * (1 - u), w: 1 }; } }; }
  private onTheTracks(p: Fighter, o: Fighter, f: Fight, P: number): Shot {
    const s = p.face; return { life: 1.4, letterbox: true, frame: () => { const e = f.entities.find((q) => q.kind === 'train' || q.kind === 'sea' || q.kind === 'circle'), tx = e ? e.x : p.x - s * 9, near = Math.max(0, 1 - Math.abs(o.x - tx) / 14); this.shake(0.15 + near * 0.6); return { px: clampX(o.x + s * 1.5), py: 0.55 + near * 0.25, pz: 2.5 * P, lx: tx + s * (1 + near * 2), ly: 1.7, lz: 0, fov: 52 + near * 10, roll: s * 0.09 * (1 - near), w: 1 }; } };
  }
  private fallingSun(o: Fighter, f: Fight, P: number): Shot {
    const s = o.face; return { life: 0.62, letterbox: true, frame: (u) => { const e = f.entities.find((q) => q.kind === 'annihilate'), y = e ? Math.max(1.2, 6 - e.t * 11.6) : 6; this.shake(0.15 + u * 0.5); return { px: o.x - s * 1.7 * P, py: 0.45, pz: 3.1 * P, lx: o.x, ly: 1.1 + y * 0.52, lz: 0, fov: 60, roll: -s * 0.1, w: 1 }; } };
  }
  /** from the ground, looking up past the target at what is about to come down */
  private heavens(o: Fighter, P: number): Shot { const s = o.face; return { life: 0.86, letterbox: true, frame: (u) => { this.shake(0.12 + u * 0.55); return { px: o.x + s * (2.3 - u * 0.5) * P, py: 0.32, pz: (3.7 - u * 0.4) * P, lx: o.x, ly: 2.7 - u * 1.2, lz: -0.6, fov: 62, roll: s * 0.12 * (1 - u), w: 1 }; } }; }
  /** a slow circle around the target while the pieces gather */
  private orbit(o: Fighter, P: number, life: number): Shot { const s = o.face; return { life, letterbox: true, frame: (u) => { const a = s * (0.9 - u * 1.4), R = (5.6 - u * 1.2) * P; this.shake(0.08 + u * 0.35); return { px: o.x + Math.sin(a) * R, py: 0.7 + u * 0.8, pz: Math.cos(a) * R, lx: o.x, ly: 2.1 - u * 0.6, lz: 0, fov: 50, roll: s * 0.08 * (1 - u), w: 1 }; } }; }
  /** ride alongside the body that just got launched */
  private flung(d: Fighter, dir: number, P: number): Shot { return { life: 0.95, letterbox: true, frame: (u) => ({ px: d.x - dir * (2.4 - u * 1.6) * P, py: 0.7 + d.y * 0.5 + u * 0.8, pz: (4.2 + u * 2.8) * P, lx: d.x, ly: 1 + d.y * 0.7, lz: 0, fov: 48 - u * 8, roll: dir * 0.12 * (1 - u), w: 1 - ease((u - 0.72) / 0.28) }) }; }
  private crash(d: Fighter, dir: number, P: number): Shot { return { life: 0.55, letterbox: true, frame: (u) => ({ px: d.x + dir * (1.7 - out3(u) * 0.4) * P, py: 1.05, pz: (3 - out3(u) * 0.9) * P, lx: d.x, ly: 1.15 + d.y * 0.8, lz: 0, fov: 38, roll: -dir * 0.16, w: 1 }) }; }
  private ground(d: Fighter, dir: number, P: number): Shot { return { life: 0.95, letterbox: true, frame: (u) => ({ px: clampX(d.x + dir * 2.1) - dir * u * 0.5, py: 0.28, pz: 3.4 * P, lx: d.x - dir * 0.3, ly: 0.75 + d.y * 0.7, lz: 0, fov: 50, roll: dir * 0.07, w: 1 }) }; }
  private victor(p: Fighter, P: number): Shot { const s = p.face; return { life: 2.4, letterbox: true, frame: (_u, t) => { const a = 0.95 - Math.sin(Math.min(t, 60) * 0.32) * 0.75; return { px: p.x + s * Math.sin(a) * 3.3 * P, py: 0.85 + Math.min(0.5, t * 0.14), pz: Math.cos(a) * 3.3 * P, lx: p.x + s * 0.1, ly: 1.32, lz: 0, fov: 38, roll: s * 0.03, w: 1 }; } }; }
  /** the match is over: stay with the loser for the last joke, see finisher.ts */
  private after(side: Side, P: number): Shot { const h = this.heads[side]; return { life: 5, letterbox: true, frame: (_u, t) => ({ px: h.x * 0.92, py: 1.35, pz: (3.9 - Math.min(0.6, t * 0.25)) * P, lx: h.x * 0.96, ly: 0.62 + Math.min(0.6, h.y * 0.25), lz: 0, fov: 38, roll: 0, w: 1 }) }; }
  /** bullet time: swing around both fighters while the world crawls, then hand back control */
  private arc(f: Fight, side: Side, P: number): Shot {
    const p = f.fighters[side], o = f.other(p), s = p.face, half = Math.min(3.2, Math.abs(p.x - o.x) / 2);
    return { life: 0.78, letterbox: false, frame: (u) => { const a = s * (-0.95 + u * 1.5), r = (4.6 + half * 1.5) * P, m = (p.x + o.x) / 2; return { px: m + Math.sin(a) * r, py: 1.0 + u * 0.9, pz: Math.cos(a) * r, lx: m + s * 0.3, ly: 1.2, lz: 0, fov: 38, roll: s * 0.09 * (1 - u), w: bump(u, 0.16, 0.66) }; } };
  }

  /** close on the clap, round him while the arms come out, then down on the floor before a giant */
  private change(p: Fighter, P: number, life: number): Shot {
    const s = p.face; return { life, letterbox: true, frame: (u) => { const a = ease(u / 0.42), b = ease((u - 0.44) / 0.14), R = (3.1 + a * 1.1 + b * 3.4) * P, th = s * (0.85 - a * 0.5 - b * 0.2); return { px: p.x + Math.sin(th) * R, py: 1.62 - a * 0.1 - b * 0.75, pz: Math.cos(th) * R, lx: p.x, ly: 1.5 + a * 0.05 + b * 1.15, lz: 0, fov: 40 + b * 14, roll: s * 0.05 * (1 - u), w: 1 - ease((u - 0.9) / 0.1) }; } };
  }

  /* ---------------- per frame ---------------- */
  update(f: Fight, clock: number, real: number): void {
    const { cam } = this, [A, B] = f.fighters, dt = Math.min(0.05, real), tan = Math.tan((BASE_FOV * Math.PI) / 360), asp = cam.aspect, tall = asp < 1;
    const go = (v: number, to: number, r: number) => v + (to - v) * (1 - Math.exp(-dt * r));

    // --- gameplay framing
    if (this.menu && this.solo) {
      // wide screens: left of the panel. Tall screens: above it.
      const d = tall ? 9.6 : 5.3, half = tan * d; this.a.set(tall ? A.x : A.x + half * asp * 0.66, 1.35, d); this.b.set(this.a.x + Math.sin(clock * 0.22) * 0.05, tall ? 1 - half * 0.48 : 0.72, 0); this.a.x += Math.sin(clock * 0.22) * 0.35;
    } else if (this.menu) { const d = Math.max(7.2, 3.5 / (tan * asp)); this.a.set(Math.sin(clock * 0.22) * 1.3, 1.65 + Math.sin(clock * 0.3) * 0.12, d); this.b.set(0, tall ? 1.05 : 1.12, 0); }
    else {
      const mid = (A.x + B.x) / 2, top = Math.max(A.y, B.y) + (this.tall - 1) * 2.5, half = Math.abs(A.x - B.x) / 2 + (tall ? 0.95 : 1.65) + (this.tall - 1) * 0.6, d = Math.max(tall ? 7 : 5.9, half / (tan * asp) + 0.6, ((2.75 + top) / (tan * 2)) * 0.9);
      this.a.set(mid * 0.94, 1.75 + d * 0.035, d); this.b.set(mid, 1.28 + top * 0.36 + d * 0.012 - (f.boss.grip ? 0.6 : 0), 0); // held: leave room below for the buttons
    }
    const k = 1 - Math.exp(-dt * (this.menu ? 2.4 : 7.5)); this.pos.lerp(this.a, k); this.look.lerp(this.b, k);
    let { x: px, y: py, z: pz } = this.pos, { x: lx, y: ly, z: lz } = this.look, fov = BASE_FOV, roll = 0;

    // --- operator moves that never hide the opponent
    if (!this.menu && !this.reduced) {
      const c = f.fighters.find((p) => p.state === 'cast' && !p.countered), rush = f.fighters.find((p) => p.state === 'rush'), apple = f.entities.find((e) => e.kind === 'apple' || e.kind === 'ball'), hole = f.entities.find((e) => e.kind === 'singularity' || e.kind === 'rotor'), slow = f.fighters.some((p) => p.dilate > 0) || f.entities.some((e) => e.kind === 'bubble');
      this.lean = go(this.lean, c ? 1 : 0, c ? 4.5 : 7); if (c) this.leanX = go(this.leanX, c.x + c.face * 1.3, 9);
      this.wide = go(this.wide, rush ? 1 : f.clash ? -0.5 : 0, 10); this.tilt = go(this.tilt, apple ? Math.min(1, apple.y / 6) : 0, apple ? 9 : 16);
      this.spin = go(this.spin, hole ? 1 : 0, hole ? 3 : 7); this.vertigo = go(this.vertigo, slow ? 1 : 0, slow ? 5 : 3);
      px += (this.leanX - px) * this.lean * 0.17; lx += (this.leanX - lx) * this.lean * 0.17; pz *= 1 - this.lean * 0.13; py -= this.lean * 0.32; roll += this.lean * 0.035 * Math.sign(this.leanX - this.look.x || 1);
      if (rush) lx += rush.face * this.wide * 0.5; fov += this.wide * 11;
      ly += this.tilt * 1.15; py -= this.tilt * 0.75; fov += this.tilt * 7;
      roll += this.spin * Math.sin(clock * 2.6) * 0.055; pz *= 1 - this.spin * 0.07;
      // dolly zoom: step in while the lens widens, so the background stretches but the fighters hold size
      const wide = BASE_FOV + 24 * this.vertigo; if (this.vertigo > 0.01) { pz *= tan / Math.tan((wide * Math.PI) / 360); fov += wide - BASE_FOV; py = Math.max(0.9, py - this.vertigo * 0.35); }
      if (f.clash) { px += Math.sin(clock * 1.7) * 1.1; py -= 0.45; pz *= 0.93; roll += Math.sin(clock * 1.7) * 0.03; }
    }

    // --- directed shots
    const s = this.queue[0]; this.letterbox = false;
    if (s) {
      this.t += dt; const u = Math.min(1, this.t / s.life), q = s.frame(u, this.t) as Frame, w = q.w; this.letterbox = s.letterbox && w > 0.5;
      px += (q.px - px) * w; py += (q.py - py) * w; pz += (q.pz - pz) * w; lx += (q.lx - lx) * w; ly += (q.ly - ly) * w; lz += (q.lz - lz) * w; fov += (q.fov - fov) * w; roll += (q.roll - roll) * w;
      if (this.t >= s.life) { this.queue.shift(); this.t = 0; }
    }

    // --- physics of the camera body: springs for blows, trauma² for rumble, a breath of hand-held
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { this.kx.step(h); this.ky.step(h); this.kz.step(h); this.kr.step(h); this.kf.step(h); }
    this.trauma = Math.max(0, this.trauma - dt * 1.5); const reach = Math.min(1.5, pz * 0.13), T = this.reduced ? 0 : this.trauma ** 2 * reach, hand = this.reduced ? 0 : 0.012 * reach, tq = clock * 34;
    px += this.kx.x * reach + wob(tq, 1) * T * 0.42 + wob(clock * 1.1, 4) * hand; py += this.ky.x * reach + wob(tq, 9) * T * 0.42 + wob(clock * 1.3, 7) * hand; pz = Math.max(0.9, pz + Math.max(-pz * 0.3, this.kz.x));
    roll += this.kr.x + wob(tq * 0.8, 5) * T * 0.045; fov = Math.min(78, Math.max(18, fov + this.kf.x));

    cam.position.set(px, Math.max(0.22, py), pz); cam.lookAt(this.a.set(lx, ly, lz)); cam.rotateZ(roll);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
