import * as THREE from 'three';
import type { Fighter } from '../sim/types';
import { FORM, GIANT } from '../sim/tuning';
import type { FighterModel } from '../render/model';

/* Ravan's changing body. In the Ramayana (Aranya Kanda 49) he boasts that he can take any shape at will, claps his hands, and shows ten faces and twenty arms.
   Until then those nine heads and eighteen arms are shrunk to nothing inside him, each on a bone of its own. */
const D = Math.PI / 180, clamp = (v: number) => Math.min(1, Math.max(0, v)), ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
/** comes out too far and settles */
const burst = (t: number) => { t = clamp(t); const u = t - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
/** when, in seconds of `form`, the limbs start to come out, and when he towers up in the scene */
export const SHOW = { clap: 0.42, limbs: 0.6, tall: 1.55, down: 2.75 } as const;

/** how large he should look right now, 1 being life size */
export function sizeOf(f: Fighter): number {
  if (f.id !== 'ravan') return 1;
  switch (f.state) {
    case 'wake': return 1 + 1.5 * ease((f.form - SHOW.tall) / 0.4) * (1 - ease((f.form - SHOW.down) / (FORM.scene - SHOW.down)));
    case 'giant': return 1 + 1.45 * ease(f.t / GIANT.grow) * (1 - ease((f.t - GIANT.end + 0.35) / 0.35));
    case 'reach': return 1 + 0.3 * ease(f.t / 0.5);
    case 'grab': return 1.5;
    default: return 1;
  }
}

interface Limb { bone: THREE.Bone; arm: boolean; s: number; n: number; at: number }
export class Limbs {
  private list: Limb[] = []; private open = 0; private thrust = 0;
  constructor(model: FighterModel) {
    for (const [name, bone] of Object.entries(model.bones)) { const m = /^x([ah])([LR])(\d+)$/.exec(name); if (m) { const n = +m[3], arm = m[1] === 'a'; this.list.push({ bone, arm, s: m[2] === 'L' ? 1 : -1, n, at: arm ? SHOW.limbs + 0.08 * n : SHOW.limbs + 0.1 * (n - 1) }); } }
  }
  update(f: Fighter, clock: number, dt: number): void {
    if (!this.list.length) return; const st = f.state, go = (v: number, to: number, r: number) => v + (to - v) * (1 - Math.exp(-dt * r)), calm = st === 'down' || st === 'dead';
    this.open = go(this.open, st === 'cast' || st === 'ultcast' || st === 'giant' || st === 'wake' || st === 'win' ? 1 : 0, 12);
    this.thrust = go(this.thrust, (st === 'strike' || st === 'link') && f.t < 0.2 ? 1 : st === 'grab' ? 0.12 : st === 'reach' && f.t > 0.4 ? 0.6 : st === 'guard' ? 0.55 : 0, 26);
    const clap = st === 'flex' && f.emote % 8 === 1 ? Math.max(0, Math.sin(f.t * 11)) : 0, laugh = st === 'flex' && f.emote % 8 === 0 ? Math.sin(f.t * 27) * 5 : 0;
    for (const { bone, arm, s, n, at } of this.list) {
      const k = f.form <= 0 ? 0 : burst((f.form - at) / 0.34); bone.scale.setScalar(Math.max(0.001, k)); if (k <= 0) continue;
      const w = Math.sin(clock * (1.5 + (n % 3) * 0.35) + n * 1.7 + s);
      if (arm) {
        // each blow is struck by a different third of the hands
        const mine = st === 'strike' || st === 'link' ? (n % 3 === f.combo % 3 ? 1 : 0.25) : 1, fwd = this.thrust * mine * 72 + clap * 58;
        bone.rotation.set(calm ? 0 : w * 3, -s * (fwd + w * 4) * D, s * (w * 5 + this.open * (9 + n * 1.5) - (calm ? 34 : 0)) * D); bone.rotation.x *= D;
      } else bone.rotation.set((w * 3 + laugh) * D, s * (w * 5 - this.open * 4) * D, s * Math.sin(clock * 1.1 + n) * 2 * D);
    }
  }
}

/** The four lines of the first verse of the Shiva Tandava Stotra, by tradition Ravan's own hymn, turning behind him in gold. */
const VERSE = ['जटाटवीगलज्जलप्रवाहपावितस्थले', 'गलेऽवलम्ब्य लम्बितां भुजङ्गतुङ्गमालिकाम्', 'डमड्डमड्डमड्डमन्निनादवड्डमर्वयं', 'चकार चण्डताण्डवं तनोतु नः शिवः शिवम्'];
/** whole written syllables: a consonant that lost its vowel belongs to the next sign */
function signs(text: string): string[] {
  const S = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter; if (!S) return text.split(/(?<=\s)/);
  const out: string[] = []; for (const { segment } of new S('sa', { granularity: 'grapheme' }).segment(text)) { if (out.length && out.at(-1)!.endsWith('्') && segment !== ' ') out[out.length - 1] += segment; else out.push(segment); } return out;
}
function wheel(): THREE.CanvasTexture {
  const N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d')!; c.translate(N / 2, N / 2); c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const ring = (r: number, w: number) => { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); };
  const text = (t: string, r: number, px: number) => { c.font = `600 ${px}px "Kohinoor Devanagari","Noto Sans Devanagari","Nirmala UI",sans-serif`; const q = signs(t), w = q.map((s) => c.measureText(s).width), all = w.reduce((a, b) => a + b, 0); let a = 0; q.forEach((s, i) => { const d = (w[i] / all) * Math.PI * 2; c.save(); c.rotate(a + d / 2); c.fillText(s, 0, -r); c.restore(); a += d; }); };
  ring(500, 6); ring(424, 3); text(`${VERSE[0]} । ${VERSE[1]} ॥ `, 460, 52); ring(330, 3); text(`${VERSE[2]} । ${VERSE[3]} ॥ `, 376, 44);
  for (let i = 0; i < 20; i++) { c.save(); c.rotate((i / 20) * Math.PI * 2); c.lineWidth = 4; c.beginPath(); c.moveTo(0, -322); c.quadraticCurveTo(46, -270, 0, -206); c.quadraticCurveTo(-46, -270, 0, -322); c.stroke(); c.restore(); }
  ring(196, 5); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
export class Mantra {
  private tex = wheel(); private disks: { m: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; k: number }[];
  constructor(scene: THREE.Scene) {
    this.disks = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, color: 0xffb03a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; m.renderOrder = 2; scene.add(m); return { m, k: 0 }; });
  }
  prewarm(draw: () => void): void { const { m } = this.disks[0]; m.visible = true; draw(); m.visible = false; }
  hide(): void { for (const d of this.disks) { d.k = 0; d.m.visible = false; } }
  update(i: number, f: Fighter, size: number, x: number, clock: number, dt: number): void {
    const d = this.disks[i], on = f.id === 'ravan', st = f.state, loud = st === 'cast' || st === 'ultcast' || st === 'giant' || st === 'grab' || (st === 'wake' && f.form > SHOW.clap);
    const want = !on || st === 'dead' || st === 'down' || st === 'scene' ? 0 : loud ? 1 : f.form > 0 && st !== 'wake' ? 0.24 : 0;
    d.k += (want - d.k) * (1 - Math.exp(-dt * (want > d.k ? 11 : 5))); d.m.visible = d.k > 0.01; if (!d.m.visible) return;
    d.m.material.opacity = d.k * 0.62; d.m.position.set(x, 1.42 * size + f.y, -0.75 - 0.35 * (size - 1)); d.m.rotation.z = -f.face * clock * (0.18 + d.k * 0.3); d.m.scale.setScalar(size * (2.5 + d.k * 0.75));
  }
}
