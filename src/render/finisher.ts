import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FighterId } from '../sim/types';
import type { FighterView } from './fighterView';
import { apple, cup, glow } from './helper';
import { ball, bar, box, canvasTex, cyl, paint, ring, type Geo } from './kit';
import { MAT as M } from './textures';
import { celMaterial } from './toon';

/**
 * The joke after the last knock-out. The winner's work has one more word for the loser. It is a picture only: the match is already decided,
 * nothing here can touch the rules. Everything is a function of `t`, seconds since it began.
 */
type Way = 'drop' | 'wear' | 'orbit' | 'sign' | 'pass' | 'tint';
interface Gag { way: Way; title: string; sub: string; n?: number; S?: () => Geo[]; E?: () => Geo[]; text?: string; color?: string }
const fur = (n: number, len: number, c: number, wild: number): Geo[] => Array.from({ length: n }, (_, i) => { const y = 1 - (i / n) * 1.05, a = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)), d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), l = len * (1 + wild * Math.sin(i * 7.3)); return paint(new THREE.ConeGeometry(0.075, l, 5).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)).translate(d.x * 0.2, d.y * 0.2 - 0.05, d.z * 0.2), c, M.hair); });
const book = (y: number, c: number, a: number): Geo[] => [box(0.42, 0.09, 0.3, 0, y, 0, c, M.leather, a), box(0.4, 0.06, 0.31, 0.015, y, 0.005, 0xf4ecd8, M.linen, a)];
export const GAGS: Record<FighterId, Gag> = {
  newton: { way: 'drop', title: 'One last apple', sub: 'Gravity always gets the last word', S: () => apple(0.24) },
  galileo: { way: 'drop', title: 'Heavy or light?', sub: 'It lands on you either way', S: () => [ball(0.27, 0, 0, 0, 0x3a3f4a, M.iron, 16)] },
  einstein: { way: 'wear', title: 'Relatively bad hair day', sub: 'It happens at high speeds', S: () => fur(46, 0.3, 0xf2f2f6, 0.35) },
  tesla: { way: 'wear', title: 'A shocking new hairstyle', sub: 'Free with every million volts', S: () => fur(40, 0.33, 0x2a2430, 0.25) },
  raman: { way: 'tint', title: 'Scattered', sub: 'Every colour comes out a little different' },
  curie: { way: 'tint', title: 'A healthy glow', sub: 'It should halve in about 1,600 years' },
  archimedes: { way: 'wear', title: 'Eureka, a duck!', sub: 'It floats, just as he said', S: () => [paint(new THREE.SphereGeometry(0.2, 14, 10).scale(1.25, 0.85, 1).translate(0, 0.16, 0), 0xffd02a, M.skin), ball(0.13, 0.17, 0.38, 0, 0xffd02a, M.skin, 12), paint(new THREE.ConeGeometry(0.055, 0.13, 8).rotateZ(-Math.PI / 2).translate(0.33, 0.36, 0), 0xff7a2a, M.skin), ball(0.022, 0.26, 0.43, 0.075, 0x1a1226, 0, 6), ball(0.022, 0.26, 0.43, -0.075, 0x1a1226, 0, 6)] },
  noether: { way: 'wear', title: 'Perfectly balanced', sub: 'What goes down must be conserved', S: () => [...book(0.1, 0x7a4ab8, 0.1), ...book(0.2, 0x2a8a7a, -0.25), ...book(0.3, 0xc84a5a, 0.2), ...apple(0.1, 0, 0.44)] },
  gupta: { way: 'sign', title: 'Task killed', sub: 'Have you tried turning it off and on again?', text: '404: FIGHT NOT FOUND', color: '#6fd8ff' },
  aryabhata: { way: 'orbit', title: 'Seeing planets', sub: 'It is you that is turning, not the sky', n: 5, S: () => [ball(0.09, 0, 0, 0, 0x5a9ae8, M.stone, 10), ring(0.14, 0.012, 0, 0, 0, 0xf0c860, M.metal, 18)] },
  bhaskara: { way: 'orbit', title: 'How many bees?', sub: 'Solve it before they do', n: 7, S: () => [paint(new THREE.SphereGeometry(0.06, 9, 7).scale(1.5, 1, 1), 0xffc22a, M.knit), cyl(0.062, 0.062, 0.025, 0, 0, 0, 0x2a1c14, 0, 9).rotateZ(Math.PI / 2), paint(new THREE.SphereGeometry(0.05, 7, 5).scale(0.8, 0.15, 1.5).translate(0, 0.06, 0), 0xe8f4ff, M.linen)] },
  sushruta: { way: 'wear', title: 'Rest and plenty of water', sub: 'He always looks after his patients', S: () => [paint(new THREE.TorusGeometry(0.27, 0.05, 6, 24).rotateX(Math.PI / 2).scale(1, 1.5, 1).translate(0, -0.06, 0), 0xf6f2e8, M.linen), box(0.05, 0.16, 0.03, 0.02, -0.06, 0.32, 0x4aa86a, M.linen), box(0.16, 0.05, 0.03, 0.02, -0.06, 0.32, 0x4aa86a, M.linen)] },
  patanjali: { way: 'sign', title: 'Perfectly still', sub: 'The first lesson has been learned', text: 'z z Z Z', color: '#ffd98a' },
  hawking: { way: 'wear', title: 'The party starts now', sub: 'Invitations will be sent out yesterday', S: () => [paint(new THREE.ConeGeometry(0.19, 0.46, 16).translate(0, 0.26, 0), 0xff5c9a, M.linen), ring(0.15, 0.022, 0, 0, 0, 0xffe08a, M.linen, 18).rotateX(Math.PI / 2).translate(0, 0.12, 0), ball(0.065, 0, 0.51, 0, 0x7fe0ff, M.linen, 9)] },
  ramanujan: { way: 'pass', title: 'Taxi number 1729', sub: 'Not a dull number at all', S: () => [box(1.1, 0.34, 0.56, 0, 0.32, 0, 0xffc42a, M.metal), box(0.62, 0.3, 0.5, -0.06, 0.62, 0, 0x2a2430, M.metal), box(0.66, 0.05, 0.54, -0.06, 0.79, 0, 0xffc42a, M.metal), ...[-0.34, 0.34].flatMap((x) => [-0.27, 0.27].map((z) => paint(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 14).rotateX(Math.PI / 2).translate(x, 0.15, z), 0x1a1620, M.leather)))], E: () => [ball(0.06, 0.55, 0.36, 0.17, 0xfff6c8, 0, 8), ball(0.06, 0.55, 0.36, -0.17, 0xfff6c8, 0, 8)], text: '1729' },
  ravan: { way: 'orbit', title: 'Ten out of ten', sub: 'All ten heads are pleased', n: 10, S: () => [cup([[0.09, 0], [0.1, 0.05], [0.06, 0.12]], 0xffc23a, M.metal, 8), bar([0, 0.1, 0], [0, 0.2, 0], 0.02, 0xff5a3a, M.metal)] },
};
/** seers and sages, and whoever sits in a chair, are not dressed up: it happens beside them */
const GENTLE: ReadonlySet<FighterId> = new Set(['patanjali', 'sushruta', 'aryabhata', 'bhaskara', 'hawking', 'ramanujan']);
export const GAG_START = 0.7;
type Emit = (o: { x: number; y: number; z?: number; vx?: number; vy?: number; vz?: number; life: number; s0: number; s1?: number; a?: number; str?: number }, c: number) => void;
const ease = (u: number): number => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); }, hop = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);

export class Finisher {
  readonly group = new THREE.Group();
  private made = new Map<FighterId, THREE.Group[]>(); private solid = celMaterial(0xfff0d0); private lit = glow(); private signs = new Map<FighterId, THREE.Sprite>();
  private on: { by: FighterId; view: FighterView; side: number; soft: boolean; t: number; hit: boolean; x: number } | null = null;
  private head = new THREE.Vector3(); private q = new THREE.Quaternion(); private col = new THREE.Color();
  /** the moment it lands: sound and a small shake */
  onLand: (by: FighterId, x: number, y: number) => void = () => {};
  constructor(scene: THREE.Scene, private emit: Emit) { scene.add(this.group); }

  private get(id: FighterId): THREE.Group[] {
    const had = this.made.get(id); if (had) return had; const G = GAGS[id], out: THREE.Group[] = [];
    if (G.S) { const s = mergeGeometries(G.S()), e = G.E ? mergeGeometries(G.E()) : null; for (let i = 0; i < (G.n ?? 1); i++) { const g = new THREE.Group(), m = new THREE.Mesh(s, this.solid); m.castShadow = true; g.add(m); if (e) g.add(new THREE.Mesh(e, this.lit)); g.visible = false; out.push(g); this.group.add(g); } }
    if (G.text) { const tex = canvasTex(1024, 192, (c) => { let z = 100; do { c.font = `400 ${z}px "Dela Gothic One", sans-serif`; z -= 4; } while (c.measureText(G.text!).width > 960); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 26; c.strokeStyle = '#1a1226'; c.strokeText(G.text!, 512, 96); c.fillStyle = G.color ?? '#fff6dc'; c.fillText(G.text!, 512, 96); }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false })); s.visible = false; s.renderOrder = 9; this.signs.set(id, s); this.group.add(s); }
    this.made.set(id, out); return out;
  }
  prewarm(ids: FighterId[], draw: () => void): THREE.Texture[] { const g: THREE.Object3D[] = ids.flatMap((id) => [...this.get(id), ...(this.signs.has(id) ? [this.signs.get(id)!] : [])]); for (const o of g) { o.visible = true; o.traverse((q) => { q.frustumCulled = false; }); } draw(); for (const o of g) o.visible = false; return ids.flatMap((id) => { const s = this.signs.get(id); return s ? [s.material.map!] : []; }); }
  clear(): void { this.on = null; for (const o of this.group.children) o.visible = false; }
  start(by: FighterId, loser: FighterId, view: FighterView, side: number): void { this.clear(); this.on = { by, view, side, soft: GENTLE.has(loser), t: 0, hit: false, x: view.model.root.position.x }; }

  update(dt: number, clock: number): void {
    const o = this.on; if (!o) return; const G = GAGS[o.by], parts = this.get(o.by), t = (o.t += dt), H = this.head, bone = o.view.model.bones.head;
    bone.updateWorldMatrix(true, false); H.set(0, 0.16, 0).applyMatrix4(bone.matrixWorld); bone.getWorldQuaternion(this.q);
    const fx = H.x + (o.soft ? (H.x > 0 ? -0.85 : 0.85) : 0), top = o.soft ? 0.25 : H.y + 0.2, land = (at: number): void => { if (!o.hit && t >= at) { o.hit = true; this.onLand(o.by, fx, top); } };
    const sign = this.signs.get(o.by), g = parts[0], rand = (k: number) => (Math.random() - 0.5) * k;
    switch (G.way) {
      case 'drop': {
        const at = 0.55, u = t - at; g.visible = true; land(at);
        if (u < 0) g.position.set(fx, top + 0.5 * 30 * u * u, 0.05); else { const b = Math.min(1, u / 0.75), s = H.x > 0 ? -1 : 1; g.position.set(fx + s * b * 0.9, Math.max(0.24, top * (1 - b) + Math.sin(b * Math.PI) * 0.75), 0.05 + b * 0.35); if (u > 0.75) g.position.x += s * 0.25 * (1 - Math.exp(-(u - 0.75) * 3)); }
        g.rotation.z = (H.x > 0 ? 1 : -1) * Math.max(0, u) * 4 * Math.exp(-Math.max(0, u - 0.6) * 2); break;
      }
      case 'wear': {
        const k = hop((t - 0.35) / 0.35); g.visible = t > 0.35; land(0.4); g.scale.setScalar(Math.max(0.01, k));
        if (o.soft) { g.position.set(fx, 0.3, 0.2); g.rotation.set(0, clock * 0.7, 0); } else { g.position.set(0, 0.24, 0.01).applyMatrix4(bone.matrixWorld); g.quaternion.copy(this.q); if (o.by === 'noether' || o.by === 'archimedes') { g.position.copy(H); g.position.y += 0.2; g.rotation.set(0, o.by === 'archimedes' ? Math.sin(clock * 2) * 0.4 : 0, Math.sin(clock * 5) * 0.07); } }
        if (dt > 0 && o.by === 'tesla' && Math.random() < 0.5) this.emit({ x: g.position.x + rand(0.4), y: g.position.y + 0.3, z: 0.1, vx: rand(0.3), vy: 0.8, life: 0.9, s0: 0.12, s1: 0.42, a: 0.5 }, 0x6a6478);
        if (dt > 0 && o.by === 'hawking' && t > 0.4 && t < 1.6) this.emit({ x: fx + rand(2), y: 2.6, z: rand(1), vx: rand(1), vy: -0.8, life: 1.3, s0: 0.07, s1: 0.06, a: 1 }, [0xff5c9a, 0xffe08a, 0x7fe0ff, 0xb48aff][Math.floor(Math.random() * 4)]);
        break;
      }
      case 'orbit': land(0.3); parts.forEach((p, i) => { const k = ease((t - 0.1 - i * 0.05) / 0.4), a = clock * (o.by === 'bhaskara' ? 3.4 : 2) + (i / parts.length) * Math.PI * 2, r = o.by === 'aryabhata' ? 0.45 + i * 0.13 : 0.62; p.visible = k > 0; p.scale.setScalar(Math.max(0.01, k * (o.by === 'aryabhata' ? 0.7 + i * 0.16 : 1))); p.position.set(H.x + Math.cos(a) * r, H.y + 0.42 + Math.sin(a * 2 + i) * 0.08, Math.sin(a) * r * 0.6); p.rotation.y = -a - Math.PI / 2; }); break;
      case 'pass': { const u = (t - 0.2) / 1.5, s = o.x > 0 ? -1 : 1; g.visible = u > 0 && u < 1.3; g.position.set(H.x + s * (-7 + u * 14), Math.abs(Math.sin(clock * 22)) * 0.03, 0.95); g.rotation.y = s > 0 ? 0 : Math.PI; if (t > 0.95) land(0.95); if (sign) { sign.visible = g.visible; sign.position.set(g.position.x, 1.25, 0.95); sign.scale.set(2.2, 0.42, 1); } if (dt > 0 && g.visible) this.emit({ x: g.position.x - s * 0.6, y: 0.2, z: 0.95, vx: -s, vy: 0.4, life: 0.5, s0: 0.1, s1: 0.35, a: 0.5 }, 0xb8a890); break; }
      case 'sign': if (sign) { const k = hop((t - 0.3) / 0.35); land(0.35); sign.visible = t > 0.3; sign.position.set(H.x, H.y + 0.85 + Math.sin(clock * 2) * 0.06, 0.4); sign.scale.set(2.9 * k, 0.55 * k, 1); } break;
      case 'tint': { land(0.3); const k = ease((t - 0.2) / 0.4); if (o.by === 'curie') this.col.setRGB(0.25, 1, 0.4); else this.col.setHSL((clock * 0.55) % 1, 0.95, 0.55); if (!o.soft) o.view.model.cel.userData.flash.value.set(this.col.r, this.col.g, this.col.b, k * (o.by === 'curie' ? 0.45 + 0.2 * Math.sin(clock * 5) : 0.55)); if (dt > 0 && Math.random() < 0.5) this.emit({ x: H.x + rand(1.4), y: 0.2 + Math.random() * 0.6, z: rand(0.6), vy: 0.9, life: 0.8, s0: 0.11, s1: 0.02 }, this.col.getHex()); break; }
    }
  }
}
