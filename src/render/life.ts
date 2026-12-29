import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FighterId } from '../sim/types';
import { Sheet } from './cloth';
import type { Geo } from './kit';
import { REFLECT } from './mirror';
import { rng } from './textures';
import { detail } from './toon';

type Kind = 'grass' | 'flower' | 'reed' | 'fern' | 'crystal';
/** plants grown over a strip of ground: x from…to, z from…to, how many, how high, their two colours */
interface Field { kind: Kind; x: [number, number]; z: [number, number]; n: number; h: number; a: number; b: number; /** keep the middle free, in metres to each side */ gap?: number }
/** a real piece of cloth: held along a pole ('side') or from above ('top') */
interface Flag { at: [number, number, number]; w: number; len: number; hang: 'side' | 'top'; color: number; hem: number; pole?: number; dir?: 1 | -1 }
interface Life { fields: Field[]; flags: Flag[]; wind: number }

const G1 = 0x4f9a3a, G2 = 0x9ccf56;
const LIFE: Partial<Record<FighterId, Life>> = {
  newton: { wind: 1, flags: [], fields: [{ kind: 'grass', x: [-15, 15], z: [-13, -8.9], n: 460, h: 0.42, a: G1, b: G2, gap: 1 }, { kind: 'flower', x: [-13, 13], z: [-11.5, -8.8], n: 70, h: 0.42, a: 0xfff4f8, b: 0xffd24a, gap: 1.2 }, { kind: 'grass', x: [-12, 12], z: [-8, -2.6], n: 50, h: 0.16, a: G1, b: G2 }] },
  einstein: { wind: 0.6, fields: [{ kind: 'fern', x: [-11, 11], z: [-7.6, -7], n: 26, h: 0.5, a: 0x3f8a4a, b: 0x8cc860, gap: 5 }], flags: [{ at: [-3.5, 3.7, -5.6], w: 0.9, len: 1.7, hang: 'top', color: 0x1f6a5c, hem: 0xe8c060 }, { at: [3.5, 3.7, -5.6], w: 0.9, len: 1.7, hang: 'top', color: 0x1f6a5c, hem: 0xe8c060 }] },
  galileo: { wind: 0.9, fields: [{ kind: 'grass', x: [-15, 15], z: [-14, -9.7], n: 420, h: 0.3, a: 0x5a9c3c, b: 0xb4d060 }, { kind: 'flower', x: [-14, 14], z: [-12, -9.8], n: 50, h: 0.34, a: 0xff5a4a, b: 0x2a2020 }], flags: [{ at: [-3.9, 3.35, -7.6], w: 1.1, len: 1.9, hang: 'side', color: 0xc8283a, hem: 0xf6e8c8, pole: 3.45 }] },
  raman: { wind: 1.9, fields: [], flags: [{ at: [-3.9, 3.35, -7.2], w: 0.9, len: 1.6, hang: 'side', color: 0xf0c030, hem: 0x1f4a9c, pole: 3.45 }, { at: [3.1, 3.35, -7.2], w: 0.9, len: 1.6, hang: 'side', color: 0xe8483a, hem: 0xfff4e0, pole: 3.45 }] },
  archimedes: { wind: 1.1, fields: [{ kind: 'grass', x: [-13, 13], z: [-9.2, -8.3], n: 70, h: 0.3, a: 0x7a9a4a, b: 0xd0c878, gap: 5 }], flags: [{ at: [-3.5, 3.7, -5.2], w: 1.1, len: 2.4, hang: 'top', color: 0x178a80, hem: 0xf0d080 }, { at: [3.5, 3.7, -5.2], w: 1.1, len: 2.4, hang: 'top', color: 0x178a80, hem: 0xf0d080 }] },
  noether: { wind: 0.3, flags: [], fields: [{ kind: 'crystal', x: [-12, 12], z: [-9, -6], n: 46, h: 0.6, a: 0xb890ff, b: 0xffe0a0, gap: 4.4 }] },
  aryabhata: { wind: 0.7, fields: [{ kind: 'fern', x: [-12, 12], z: [-8.4, -7.6], n: 30, h: 0.55, a: 0x2a6a5a, b: 0x5aa88a, gap: 4 }], flags: [{ at: [-3.5, 3.7, -5.4], w: 1, len: 2.2, hang: 'top', color: 0x2a3ca8, hem: 0xe8b84a }, { at: [3.5, 3.7, -5.4], w: 1, len: 2.2, hang: 'top', color: 0x2a3ca8, hem: 0xe8b84a }] },
  bhaskara: { wind: 1, fields: [{ kind: 'flower', x: [-13, 13], z: [-8.6, -7.8], n: 80, h: 0.36, a: 0xff9a20, b: 0xc85a10, gap: 3.4 }], flags: [{ at: [-3.9, 3.35, -7.4], w: 0.9, len: 1.7, hang: 'side', color: 0xff8a20, hem: 0xffd060, pole: 3.45 }, { at: [3.1, 3.35, -7.4], w: 0.9, len: 1.7, hang: 'side', color: 0xff8a20, hem: 0xffd060, pole: 3.45 }] },
  sushruta: { wind: 0.7, flags: [], fields: [{ kind: 'reed', x: [-9, 6], z: [-10.4, -8.7], n: 130, h: 1.05, a: 0x4a7a3c, b: 0xa8b858, gap: 1.4 }, { kind: 'fern', x: [-12, 12], z: [-8.5, -7.8], n: 34, h: 0.45, a: 0x2f7a40, b: 0x8cc060, gap: 4 }] },
  patanjali: { wind: 1.5, fields: [{ kind: 'grass', x: [-14, 14], z: [-11, -8.4], n: 150, h: 0.34, a: 0xa8b48a, b: 0xe8eccc, gap: 1.8 }], flags: [{ at: [-3.9, 3.35, -6.6], w: 0.7, len: 2.6, hang: 'side', color: 0xf08a28, hem: 0xffe0a0, pole: 3.45 }] },
  hawking: { wind: 0.3, fields: [], flags: [{ at: [-3.5, 3.7, -6.2], w: 1.2, len: 2.6, hang: 'top', color: 0x4a2a8c, hem: 0xf0c050 }, { at: [3.5, 3.7, -6.2], w: 1.2, len: 2.6, hang: 'top', color: 0x4a2a8c, hem: 0xf0c050 }] },
  ramanujan: { wind: 0.8, flags: [{ at: [-3.9, 3.35, -8.4], w: 0.8, len: 1.5, hang: 'side', color: 0xf0a030, hem: 0xc8283a, pole: 3.45 }, { at: [3.1, 3.35, -8.4], w: 0.8, len: 1.5, hang: 'side', color: 0xf0a030, hem: 0xc8283a, pole: 3.45 }], fields: [{ kind: 'fern', x: [-13, 13], z: [-8, -7.2], n: 36, h: 0.6, a: 0x2f8a40, b: 0x9cd05a, gap: 4.6 }, { kind: 'grass', x: [-13, 13], z: [-12, -8.6], n: 130, h: 0.26, a: 0x6a9a3c, b: 0xc8c060, gap: 3.6 }] },
  gupta: { wind: 0.2, flags: [], fields: [{ kind: 'crystal', x: [-11, 11], z: [-8, -5.5], n: 34, h: 0.55, a: 0x1f5aff, b: 0x7fe0ff, gap: 4.6 }] },
  ravan: { wind: 1.2, fields: [], flags: [{ at: [-3.5, 3.7, -6.6], w: 1.2, len: 2.8, hang: 'top', color: 0xa01420, hem: 0xf0b030 }, { at: [3.5, 3.7, -6.6], w: 1.2, len: 2.8, hang: 'top', color: 0xa01420, hem: 0xf0b030 }] },
};

/** One plant of a kind, built from a few triangles. Height 1; colour runs from a at the root to b at the tip. */
function plant(kind: Kind, a: number, b: number, seed: number): Geo {
  const p: number[] = [], c: number[] = [], A = new THREE.Color(a), B = new THREE.Color(b), t = new THREE.Color(), r = rng(seed);
  const v = (x: number, y: number, z: number, k: number, q?: THREE.Color) => { p.push(x, y, z); (q ?? t.lerpColors(A, B, k)).toArray(c, c.length); };
  /** a leaf that bends over: two quads and a point */
  const leaf = (x: number, z: number, h: number, w: number, dir: number, bend: number) => {
    const dx = Math.cos(dir), dz = Math.sin(dir), at = (k: number, s: number, q: number): [number, number, number, number] => [x + dx * bend * k * k - dz * w * s * q, h * k * (1 - 0.22 * bend * k), z + dz * bend * k * k + dx * w * s * q, k];
    v(...at(0, -1, 1)); v(...at(0, 1, 1)); v(...at(0.5, 1, 0.8)); v(...at(0, -1, 1)); v(...at(0.5, 1, 0.8)); v(...at(0.5, -1, 0.8)); v(...at(0.5, -1, 0.8)); v(...at(0.5, 1, 0.8)); v(...at(1, 0, 0));
  };
  if (kind === 'grass') for (let i = 0; i < 6; i++) leaf((r() - 0.5) * 0.4, (r() - 0.5) * 0.3, 0.6 + r() * 0.4, 0.045, r() * 6.3, 0.15 + r() * 0.35);
  else if (kind === 'fern') for (let i = 0; i < 8; i++) leaf(0, 0, 0.7 + r() * 0.3, 0.09, (i / 8) * 6.28 + r() * 0.4, 0.45 + r() * 0.3);
  else if (kind === 'reed') for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.3, z = (r() - 0.5) * 0.2, h = 0.75 + r() * 0.25; leaf(x, z, h, 0.022, r() * 6.3, 0.12 + r() * 0.2); if (i % 2) { const q = new THREE.Color(0x7a4a28); for (const s of [0, 1.57]) { const w = 0.024, cx = Math.cos(s) * w, cz = Math.sin(s) * w; v(x - cx, h * 0.72, z - cz, 0, q); v(x + cx, h * 0.72, z + cz, 0, q); v(x, h * 0.98, z, 0, q); } } }
  else if (kind === 'flower') { const S = new THREE.Color(0x4f9a3a); A.set(0x3f7a30); B.set(0x7ab84a); for (let i = 0; i < 3; i++) leaf(0, 0, 0.5, 0.05, i * 2.1 + r(), 0.3); v(-0.018, 0, 0, 0, S); v(0.018, 0, 0, 0, S); v(0, 0.86, 0, 0, S); const P = new THREE.Color(a), M = new THREE.Color(b); for (let i = 0; i < 6; i++) { const q = i * 1.047, d = 0.2, w = 0.4; v(0, 0.86, 0.02, 0, M); v(Math.cos(q - w) * d, 0.86 + Math.sin(q - w) * d, 0.06, 0, P); v(Math.cos(q + w) * d, 0.86 + Math.sin(q + w) * d, 0.06, 0, P); } }
  else for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.4, h = 0.5 + r() * 0.5, w = 0.07 + r() * 0.06, l = (r() - 0.5) * 0.3; for (let k = 0; k < 5; k++) { const q = k * 1.2566, s = q + 1.2566, f = 0.6 + 0.4 * Math.cos(q + 0.6); for (const [X, Y, Z, g] of [[x + Math.cos(s) * w, 0, z + Math.sin(s) * w, 0], [x + Math.cos(q) * w, 0, z + Math.sin(q) * w, 0], [x + l, h, z, 1]] as const) v(X, Y, Z, 0, t.lerpColors(A, B, g).multiplyScalar(f).clone()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}

const blow = { value: new THREE.Vector4() }, wind = { value: 1 };
/** plants lit flat like the painted ground they grow from; wind and blows bend them in the vertex shader */
const LEAF = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
LEAF.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { uClock: detail.uClock, blow, wind, tint });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uClock, wind; uniform vec4 blow;')
    .replace('#include <project_vertex>', `vec4 wq = modelMatrix * instanceMatrix * vec4(transformed, 1.0); float up = max(wq.y, 0.0); float g1 = sin(uClock * 1.3 + wq.x * 0.5 + wq.z * 0.3), g2 = sin(uClock * 3.7 + wq.x * 1.9);
      float give = up * up / (0.35 + up) * step(0.0, wind); wq.x += (0.22 * g1 + 0.07 * g2 + 0.16) * wind * give; vec2 d = wq.xz - vec2(blow.x, 0.0); wq.xz += normalize(d + 0.001) * blow.z * give * 14.0 * exp(-dot(d, d) * 0.012) * (0.7 + 0.3 * sin(uClock * 30.0 + wq.x * 3.0)) * 0.12;
      vec4 mvPosition = viewMatrix * wq; gl_Position = projectionMatrix * mvPosition;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 tint;').replace('#include <opaque_fragment>', 'outgoingLight *= tint;\n#include <opaque_fragment>');
};
const tint = { value: new THREE.Color(1, 1, 1) };

const NONE: Body[] = []; type Body = import('./cloth').Body;
/** Everything in a place that moves in the wind, and the glow around its lamps. */
export class Living {
  readonly group = new THREE.Group(); private fields: { m: THREE.InstancedMesh; n: number }[] = []; private flags: { s: Sheet; f: Flag }[] = []; private halo: THREE.Points | null = null; private life: Life | null; private share = 1;
  constructor(id: FighterId, lamps: readonly Geo[]) {
    const L = (this.life = LIFE[id] ?? null), r = rng(id.length * 131 + id.charCodeAt(0)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), poles: Geo[] = [];
    for (const f of L?.fields ?? []) {
      const m = new THREE.InstancedMesh(plant(f.kind, f.a, f.b, 7 + f.n), LEAF, f.n), c = new THREE.Color(); let i = 0;
      while (i < f.n) { const x = f.x[0] + r() * (f.x[1] - f.x[0]); if (f.gap && Math.abs(x) < f.gap) continue; const h = f.h * (0.65 + r() * 0.6), w = h * (f.kind === 'reed' ? 0.75 : 1.15); m.setMatrixAt(i, M.compose(new THREE.Vector3(x, -0.02, f.z[0] + r() * (f.z[1] - f.z[0])), Q.setFromAxisAngle(up, f.kind === 'flower' ? (r() - 0.5) * 0.8 : r() * 6.3), new THREE.Vector3(w, h, w))); m.setColorAt(i++, c.setScalar(0.78 + r() * 0.34)); }
      m.frustumCulled = false; this.fields.push({ m, n: f.n }); this.group.add(m);
    }
    for (const f of L?.flags ?? []) {
      const s = new Sheet(7, 10, f.w, f.len, f.color, f.hem, 0xfff0d0, f.hang === 'top' ? 1 : 0.9), side = f.hang === 'side'; this.flags.push({ s, f }); this.group.add(s.group);
      for (let i = 0; i < 7; i++) { const t = s.part[i]; s.pin(i, f.at[0] + (side ? 0 : (t - 0.5) * f.w), f.at[1] - (side ? t * f.w : 0), f.at[2]); }
      if (f.pole) poles.push(new THREE.CylinderGeometry(0.035, 0.05, f.pole, 7).translate(f.at[0] - 0.04, f.pole / 2, f.at[2]), new THREE.SphereGeometry(0.09, 8, 6).translate(f.at[0] - 0.04, f.pole + 0.05, f.at[2]));
      else poles.push(new THREE.CylinderGeometry(0.03, 0.03, f.w + 0.3, 7).rotateZ(Math.PI / 2).translate(f.at[0], f.at[1] + 0.01, f.at[2]), new THREE.CylinderGeometry(0.035, 0.05, f.at[1], 7).translate(f.at[0], f.at[1] / 2, f.at[2] - 0.09), new THREE.CylinderGeometry(0.2, 0.26, 0.09, 10).translate(f.at[0], 0.045, f.at[2] - 0.09));
    }
    if (poles.length) { const m = new THREE.Mesh(mergeGeometries(poles), new THREE.MeshLambertMaterial({ color: 0xb8863c })); m.castShadow = true; m.layers.enable(REFLECT); this.group.add(m); }
    // every small thing that shines by itself gets a soft halo in its own colour
    const p: number[] = [], c: number[] = [], z: number[] = [], b = new THREE.Box3(), at = new THREE.Vector3(), size = new THREE.Vector3();
    for (const g of lamps) { b.setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute); b.getCenter(at); b.getSize(size); const s = Math.max(size.x, size.y, size.z); if (s > 0.9 || s < 0.06 || Math.min(size.x, size.y) < 0.03 || at.z < -12) continue; const q = g.attributes.color; p.push(at.x, at.y, at.z + size.z / 2 + 0.05); c.push(q.getX(0), q.getY(0), q.getZ(0)); z.push(Math.min(1.5, s * 3.2)); if (z.length > 60) break; }
    if (z.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(z, 1));
      this.halo = new THREE.Points(g, new THREE.ShaderMaterial({ depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { t: detail.uClock, px: { value: 600 } }, vertexShader: 'attribute vec3 tone; attribute float size; uniform float t,px; varying vec3 c; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(size*px/-m.z,220.); c=tone*(.42+.07*sin(t*3.+position.x*7.)); }', fragmentShader: 'varying vec3 c; void main(){ float r=length(gl_PointCoord*2.-1.); float a=pow(max(0.,1.-r),2.4); gl_FragColor=vec4(c*a,1.); }' }));
      this.halo.frustumCulled = false; this.halo.userData.glass = true; this.group.add(this.halo);
    }
  }
  /** share of the plants, 0…1; without any, the flags stay */
  density(k: number): void { this.share = k; for (const f of this.fields) { f.m.count = Math.round(f.n * k); f.m.visible = k > 0; } }
  show(light: THREE.Color): void { tint.value.setRGB(1, 1, 1).lerp(light, 0.65); wind.value = this.life?.wind ?? 0; for (const f of this.flags) f.s.reset(); this.density(this.share); }
  static gust(x: number, k: number): void { if (k > blow.value.z) blow.value.set(x, 0, k, 0); }
  update(clock: number, dt: number, px: number): void {
    blow.value.z *= Math.exp(-dt * 3); if (this.halo) (this.halo.material as THREE.ShaderMaterial).uniforms.px.value = px; const W = this.life?.wind ?? 0, h = Math.min(dt, 1 / 20);
    for (const { s, f } of this.flags) { const d = f.at[0] - blow.value.x, k = (blow.value.z * 26 * Math.sign(d || 1)) / (1 + Math.abs(d) * 0.3), g = 0.6 + 0.4 * Math.sin(clock * 0.7 + f.at[0]), side = f.hang === 'side'; s.update(h, (side ? 15 : 2.2) * W * g + Math.sin(clock * 2.9 + f.at[0]) * 1.6 * W + k, (side ? 4.6 * W * g : 0) + Math.sin(clock * 5.3) * W * 1.4, Math.sin(clock * 3.6 + f.at[0] * 2) * (side ? 6 : 1.8) * W, NONE, 0.02, side ? 1 : 0); }
  }
  dispose(): void { for (const f of this.fields) { f.m.geometry.dispose(); f.m.dispose(); } for (const f of this.flags) f.s.dispose(); this.halo?.geometry.dispose(); }
}
