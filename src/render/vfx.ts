import * as THREE from 'three';
import { LANKA } from './attacksRavan';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Entity, EntityKind, FighterId } from '../sim/types';
import { REFLECT, reflect } from './mirror';
import type { PropWorld } from './physics';
import { celMaterial, inkMaterial } from './toon';
import { CHALK, HOLE } from './attacksCosmos';
import { LEAF, LOTUS, SAFFRON, STAR } from './attacksIndia';
import { BLUE } from './attacksGupta';
import { AMBER, AQUA, buildAttack, CORAL, GREEN, KINDS, ROSE, VOLT, type Emit } from './attacks';

const MAX_P = 420;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const tmpC = new THREE.Color();

/* ---------- one draw call for every spark, flame, dust puff ---------- */
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; t: number; life: number; s0: number; s1: number; r: number; gC: number; b: number; a: number; add: number; str: number; spin: number; shape: number }

class Particles {
  readonly mesh: THREE.Mesh;
  private ps: P[] = []; private n = 0;
  private a = new Float32Array(MAX_P * 4); private c = new Float32Array(MAX_P * 4); private d = new Float32Array(MAX_P * 4);
  private geo = new THREE.InstancedBufferGeometry(); private attrs: THREE.InstancedBufferAttribute[];
  constructor() {
    const q = new THREE.PlaneGeometry(1, 1); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position);
    this.attrs = [this.a, this.c, this.d].map((x) => new THREE.InstancedBufferAttribute(x, 4).setUsage(THREE.DynamicDrawUsage));
    ['iA', 'iC', 'iD'].forEach((k, i) => this.geo.setAttribute(k, this.attrs[i]));
    for (let i = 0; i < MAX_P; i++) this.ps.push({} as P);
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iA,iC,iD; varying vec4 vC; varying vec2 vU; varying vec2 vS;
        void main(){ vC=iC; vU=position.xy*2.; vS=iD.zw; vec4 m=modelViewMatrix*vec4(iA.xyz,1.);
        float c=cos(iD.x), s=sin(iD.x); vec2 q=position.xy*iA.w*vec2(iD.y,1.); m.xy+=mat2(c,s,-s,c)*q; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec4 vC; varying vec2 vU; varying vec2 vS;
        void main(){ float r=length(vU); float a;
          if(vS.y<.5) a=smoothstep(1.,.15,r); // glow
          else if(vS.y<1.5){ a=step(r,.86); } // hard cel puff
          else { a=smoothstep(1.,.5,abs(vU.y)/(1.-abs(vU.x)*.98)); } // streak
          vec3 k=vC.rgb; if(vS.y>.5&&vS.y<1.5) k*=mix(.74,1.,step(-.2,vU.y-vU.x*.3)); if(vS.y>.5&&vS.y<1.5&&r>.72) k=vec3(.36,.25,.24);
          if(vS.y>1.5) k=mix(k,vec3(1.,.98,.9),step(abs(vU.y),.2)*.55);
          a*=vC.a; if(a<.01) discard; gl_FragColor=vec4(k*a,a*(1.-vS.x)); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  add(o: Partial<P> & { x: number; y: number }, color: number): void {
    const p = this.ps[this.n < MAX_P ? this.n++ : (Math.random() * MAX_P) | 0];
    tmpC.set(color).convertLinearToSRGB();
    Object.assign(p, { z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, t: 0, life: 0.5, s0: 0.3, s1: 0, a: 1, add: 0.22, str: 1, spin: 0, shape: 0 }, o, { r: tmpC.r, gC: tmpC.g, b: tmpC.b });
  }
  update(dt: number): void {
    for (let i = 0; i < this.n; i++) {
      const p = this.ps[i]; p.t += dt;
      if (p.t >= p.life) { this.n--; this.ps[i] = this.ps[this.n]; this.ps[this.n] = p; i--; continue; }
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03 && p.g > 0) { p.y = 0.03; p.vy *= -0.3; }
      const u = p.t / p.life, j = i * 4, s = p.shape === 1 ? (p.s0 + (p.s1 - p.s0) * (1 - (1 - u) ** 3)) * (u > 0.45 ? Math.sqrt(1 - (u - 0.45) / 0.55) : 1) : p.s0 + (p.s1 - p.s0) * u;
      this.a[j] = p.x; this.a[j + 1] = p.y; this.a[j + 2] = p.z; this.a[j + 3] = Math.max(0.001, s);
      this.c[j] = p.r; this.c[j + 1] = p.gC; this.c[j + 2] = p.b; this.c[j + 3] = p.a * (p.shape === 1 ? 1 : 1 - u * u);
      this.d[j] = p.shape === 2 ? Math.atan2(p.vy, p.vx) : p.spin * p.t; this.d[j + 1] = p.str; this.d[j + 2] = p.add; this.d[j + 3] = p.shape;
    }
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
  clear(): void { this.n = 0; }
}

/* ---------- rings, decals ---------- */
const NOISE = `float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`;
export const glsl = (frag: string, uniforms: Record<string, THREE.IUniform>, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 }, ...uniforms },
  vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 v; void main(){u=uv; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m;}',
  fragmentShader: `uniform float t,k; varying vec2 u; varying vec3 n; varying vec3 v; ${NOISE} ${frag}`, ...o,
});
interface Ring { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; life: number; r: number; on: boolean }

function crackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  g.translate(128, 128); g.strokeStyle = 'rgba(40,22,34,.95)'; g.fillStyle = 'rgba(60,34,40,.75)';
  g.beginPath(); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, r = 20 + ((i * 37) % 13); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
  for (let i = 0; i < 15; i++) { let a = (i / 15) * 6.283 + ((i * 17) % 7) * 0.05, r = 18; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); while (r < 74 + ((i * 53) % 46)) { r += 14; a += (((i * 31 + r) | 0) % 5 - 2) * 0.075; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); g.lineWidth = Math.max(1, g.lineWidth * 0.8); g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } }
  return new THREE.CanvasTexture(c);
}

/* ---------- entity props ---------- */
interface Prop { o: THREE.Object3D; tick(e: Entity, clock: number, dt: number): void; free: boolean; kind: EntityKind }

const caster = (geo: THREE.BufferGeometry, rim: number) => { const m = new THREE.Mesh(geo, celMaterial(rim)); m.castShadow = m.receiveShadow = true; m.layers.enable(REFLECT); return m; };
function trainMesh(): THREE.Object3D {
  const G: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: number) => { const s = g.index ? g.toNonIndexed() : g; s.deleteAttribute('uv'); const n = s.attributes.position.count, a = new Float32Array(n * 3); tmpC.set(c); for (let i = 0; i < n; i++) a.set([tmpC.r, tmpC.g, tmpC.b], i * 3); s.setAttribute('color', new THREE.BufferAttribute(a, 3)); s.setAttribute('mat', new THREE.BufferAttribute(new Float32Array(n).fill(c === 0xe0ab46 || c === 0xc8ccd6 ? 6 : 10), 1)); G.push(s); };
  const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: number, axis: 'x' | 'y' | 'z' = 'y', seg = 16) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); if (axis === 'x') g.rotateZ(-Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); add(g.translate(x, y, z), c); };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const RED = 0xa32a2e, BLK = 0x262230, BR = 0xe0ab46;
  cyl(0.82, 0.82, 4.4, -1.2, 1.75, 0, BLK, 'x'); cyl(0.9, 0.9, 0.5, 1.15, 1.75, 0, BLK, 'x'); cyl(0.72, 0.8, 0.1, 1.44, 1.75, 0, 0x3a3446, 'x'); cyl(0.14, 0.14, 0.12, 1.5, 1.75, 0, BR, 'x');
  for (const x of [-2.8, -1.4, 0]) cyl(0.845, 0.845, 0.09, x, 1.75, 0, BR, 'x');
  cyl(0.32, 0.22, 0.95, 0.95, 2.9, 0, BLK); cyl(0.4, 0.34, 0.16, 0.95, 3.4, 0, BR); cyl(0.3, 0.34, 0.5, -0.8, 2.7, 0, BR); cyl(0.24, 0.3, 0.4, -2.1, 2.65, 0, BR);
  box(1.9, 2.1, 1.9, -4.1, 2.2, 0, RED); box(2.2, 0.14, 2.2, -4.1, 3.32, 0, BLK); box(0.9, 0.7, 1.94, -4.1, 2.75, 0, 0xffe3a0); box(6.8, 0.34, 1.5, -1.7, 0.85, 0, RED);
  box(3, 1.5, 1.8, -7, 1.7, 0, RED); box(3.1, 0.14, 1.9, -7, 2.45, 0, BR);
  for (const x of [-7.8, -6.2, -4.2]) for (const z of [-0.8, 0.8]) cyl(0.48, 0.48, 0.16, x, 0.48, z, BLK, 'z');
  for (const x of [-2.6, -1, 0.6]) for (const z of [-0.82, 0.82]) { cyl(0.62, 0.62, 0.16, x, 0.62, z, RED, 'z', 20); cyl(0.2, 0.2, 0.2, x, 0.62, z, BR, 'z', 10); }
  box(3.4, 0.12, 0.08, -1, 0.62, 0.98, 0xc8ccd6);
  for (let i = -3; i <= 3; i++) { const g = new THREE.BoxGeometry(0.09, 1.15, 0.09).rotateZ(-0.7).translate(1.8, 0.45, i * 0.24); add(g, BR); }
  cyl(0.24, 0.2, 0.2, 1.52, 2.72, 0, 0xfff3b0, 'x');
  const geo = mergeGeometries(G); const o = new THREE.Group();
  o.add(caster(geo, 0xffb050), new THREE.Mesh(geo, inkMaterial(0.012)));
  return o;
}
function appleMesh(): THREE.Object3D {
  const pts: THREE.Vector2[] = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI, r = 0.62 * Math.sin(a) * (1 + 0.16 * Math.cos(a)); pts.push(new THREE.Vector2(Math.max(0, r), -0.56 * Math.cos(a) - (a > 2.4 ? (a - 2.4) * 0.26 : 0) + (a < 0.5 ? (0.5 - a) * 0.16 : 0))); }
  const col = (g: THREE.BufferGeometry, c: number) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); tmpC.set(c); for (let i = 0; i < n; i++) a.set([tmpC.r, tmpC.g, tmpC.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('mat', new THREE.BufferAttribute(new Float32Array(n).fill(c === 0x5a3420 ? 9 : 1), 1)); return g; };
  const geo = mergeGeometries([col(new THREE.LatheGeometry(pts, 22), 0xe2352b), col(new THREE.CylinderGeometry(0.035, 0.05, 0.36, 6).rotateZ(0.2).translate(-0.03, 0.58, 0), 0x5a3420), col(new THREE.SphereGeometry(0.2, 8, 6).scale(1, 0.22, 0.5).rotateZ(0.5).translate(0.2, 0.68, 0), 0x6fb43a)]);
  const o = new THREE.Group(); o.add(caster(geo, 0xffc060), new THREE.Mesh(geo, inkMaterial(0.012))); return o;
}

const FIRE = [0xffe38a, 0xffa23a, 0xff5a26, 0xd8321e], ICE = [0xffffff, 0xa8e6ff, 0x4fb4ff, 0x6a7dff], VIOLET = [0xf0dcff, 0xb98aff, 0x7a4dff], CYAN = [0xffffff, 0x8ffff0, 0x25d8c8];
export const HUES: Record<FighterId, number[]> = { gupta: BLUE, newton: FIRE, einstein: ICE, galileo: CORAL, raman: ROSE, archimedes: AQUA, curie: GREEN, tesla: VOLT, noether: AMBER, aryabhata: STAR, bhaskara: SAFFRON, sushruta: LEAF, patanjali: LOTUS, hawking: HOLE, ramanujan: CHALK, ravan: LANKA };
const pick = (a: number[]) => a[(Math.random() * a.length) | 0];

const FRONT = new THREE.Vector3(0, 0, 1);
export class Vfx {
  readonly group = new THREE.Group();
  private parts = new Particles();
  private rings: Ring[] = []; private stars: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; a: number }[] = []; private sti = 0; private cracks: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number }[] = []; private ci = 0;
  private props: Prop[] = []; private live = new Map<number, Prop>();
  private formulas = new Map<string, THREE.Texture>(); private signs: { s: THREE.Sprite; t: number; x: number; y: number }[] = []; private si = 0; private words: { s: THREE.Sprite; t: number; w: number }[] = []; private wi = 0;

  constructor(scene: THREE.Scene, private bodies: PropWorld) {
    scene.add(this.group); this.group.add(this.parts.mesh, bodies.group); reflect(this.parts.mesh);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glsl('uniform vec3 c; void main(){ vec2 p=u*2.-1.; float r=length(p); float w=.2*(1.-t)+.015; float a=smoothstep(w,0.,abs(r-(1.-w)))*(1.-t*t); a=floor(a*4.+.5)/4.; gl_FragColor=vec4(c*a*1.4,a);}', { c: { value: new THREE.Color() } }));
      m.visible = false; m.renderOrder = 4; this.group.add(m); this.rings.push({ m, t: 0, life: 1, r: 1, on: false });
    }
    // the drawn flash behind a blow: uneven spikes, longest in the direction it travels
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glsl('uniform vec3 c; uniform float s; void main(){ vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x); float w=abs(fract(a*1.4324+s)-.5)*2.; float l=.34+.5*hh(vec2(floor(a*1.4324+s),s))+.3*max(0.,p.x/(r+.01)); float g=min(1.,t*7.); float e=mix(l*.32,l,pow(w,2.2))*g; float o=step(r,e)*step(t*1.25-.35,r+w*.2); float h=step(r,e*.62); gl_FragColor=vec4(mix(c,vec3(1.,.99,.93),h),o); }', { c: { value: new THREE.Color() }, s: { value: 0 } }, { blending: THREE.NormalBlending }));
      m.visible = false; m.renderOrder = 6; this.group.add(m); this.stars.push({ m, t: 1, a: 0 });
    }
    const ct = crackTexture();
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.y = 0.022; m.visible = false; this.group.add(m); this.cracks.push({ m, t: 9 }); }
    for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false })); s.visible = false; s.renderOrder = 3; this.group.add(s); this.signs.push({ s, t: 9, x: 0, y: 0 }); }
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, depthTest: false, fog: false })); s.visible = false; s.renderOrder = 9; this.group.add(s); this.words.push({ s, t: 9, w: 2 }); }
  }

  /** Build and compile everything these two scientists can throw, so the first ultimate never hitches. */
  prewarm(ids: FighterId[], draw: () => void, formulas: [string, string][]): THREE.Texture[] {
    const kinds = ids.flatMap((id) => KINDS[id]);
    const ps = kinds.map((k) => this.take(k));
    for (const p of ps) { p.o.traverse((q) => { q.userData.seen = [q.visible, q.frustumCulled]; q.visible = true; q.frustumCulled = false; }); p.o.visible = true; } // parts that only show later in the attack too
    for (const q of [...this.rings, ...this.stars]) q.m.visible = true; for (const q of this.cracks) q.m.visible = true;
    this.sparks(0, 1, 4, 2, FIRE); this.parts.update(0.001); this.bodies.rubble(0, 3, 1); this.bodies.update(1 / 60); for (const s of this.signs) s.s.visible = true;
    const tex = formulas.map(([t, c]) => this.formulaTexture(t, c)); this.signs[0].s.material.map = tex[0]; this.signs[0].s.material.needsUpdate = true;
    draw();
    for (const p of ps) { p.o.traverse((q) => { [q.visible, q.frustumCulled] = q.userData.seen as [boolean, boolean]; }); p.o.visible = false; p.free = true; }
    for (const q of this.rings) q.m.visible = false; this.clear(); return tex;
  }

  private build(kind: EntityKind): Prop {
    const g = new THREE.Group(); let tick: Prop['tick'] = () => {};
    const { parts } = this;
    if (kind === 'apple') {
      const a = appleMesh(); a.scale.setScalar(1.5);
      const target = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a22, transparent: true, depthWrite: false })); g.add(a, target);
      tick = (e, c) => { a.position.y = e.y + 0.25; a.rotation.set(0.3, c * 5, 0.25); target.position.y = 0.03; target.scale.setScalar(0.8 + 0.25 * Math.sin(c * 24) + Math.max(0, e.y) * 0.12); target.visible = a.visible = !e.spent;
        for (let i = 0; i < 3; i++) parts.add({ x: e.x + rand(-0.5, 0.5), y: e.y + rand(0.6, 1.4), z: rand(-0.4, 0.4), vy: rand(2, 5), life: rand(0.2, 0.42), s0: rand(0.5, 1), s1: 0.05, a: 0.9 }, pick(FIRE)); };
    } else if (kind === 'train') {
      const t = trainMesh(); g.add(t);
      tick = (e, c) => { t.scale.x = e.vx > 0 ? 1 : -1; t.position.y = Math.abs(Math.sin(c * 40)) * 0.05; const d = Math.sign(e.vx);
        for (let i = 0; i < 2; i++) parts.add({ x: e.x + d * 0.95, y: 3.5, z: rand(-0.2, 0.2), vx: -d * rand(2, 6), vy: rand(3, 7), drag: 2, life: rand(0.4, 0.9), s0: 0.4, s1: rand(1.2, 2.2), add: 0, shape: 1, a: 1 }, i ? 0xf4ecff : 0xcfc2dc);
        for (let i = 0; i < 4; i++) parts.add({ x: e.x + d * rand(-3, 1.8), y: 0.1, z: rand(-0.9, 0.9), vx: -d * rand(4, 14), vy: rand(1, 6), g: 14, life: rand(0.2, 0.5), s0: 0.16, s1: 0.04, str: 5, shape: 2 }, pick(FIRE)); };
    } else if (kind === 'photon') {
      const m = glsl('void main(){ vec2 p=u*2.-1.; float w=sin(p.x*16.-t*60.)*.34*(1.-p.x*p.x); float a=smoothstep(.16,.02,abs(p.y-w))+smoothstep(.55,0.,length(p-vec2(.7,0.))*1.1)*1.3; float gl=smoothstep(1.,0.,length(p*vec2(1.,1.5)))*.4; vec3 c=mix(vec3(.15,.45,1.),vec3(1.),clamp(a,0.,1.)); gl_FragColor=vec4(c*(a+gl),1.);}', {});
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1), m); g.add(q);
      tick = (e, c) => { m.uniforms.t.value = c; q.position.y = e.y; q.scale.x = Math.sign(e.vx); q.visible = e.delay <= 0; if (e.delay <= 0) parts.add({ x: e.x - Math.sign(e.vx) * 0.7, y: e.y + rand(-0.2, 0.2), vx: e.vx * 0.2, life: 0.25, s0: 0.24, s1: 0, }, pick(ICE)); };
    } else if (kind === 'inertia') {
      const m = glsl('void main(){ vec2 p=u*2.-1.; vec2 q=abs(p); float f=max(q.x,q.y); float a=smoothstep(.05,0.,abs(f-.9))*step(.45,min(1.,max(q.x,q.y)*1.))*step(.35,min(q.x,q.y)+.0); a+=smoothstep(.03,0.,abs(f-.72))*.6; a+=smoothstep(.02,0.,min(q.x,q.y))*step(f,.9)*.5; gl_FragColor=vec4(mix(vec3(.1,.85,.75),vec3(1.,.95,.7),a)*a*1.6,1.);}', {});
      const qs = [0, 1, 2].map((i) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), m); q.rotation.y = Math.PI / 2 - 0.5; q.scale.setScalar(1 - i * 0.18); g.add(q); return q; });
      tick = (e, c) => { const d = Math.sign(e.vx); qs.forEach((q, i) => { q.position.set(-d * i * 0.55, 1.05, 0); q.rotation.y = d * (Math.PI / 2 - 0.6); q.rotation.z = c * 0; }); parts.add({ x: e.x - d, y: rand(0.2, 2), vx: -d * 4, life: 0.3, s0: 0.12, str: 6, shape: 2 }, pick(CYAN)); };
    } else if (kind === 'singularity') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), new THREE.MeshBasicMaterial({ color: 0x05020c, fog: false }));
      const m = glsl('void main(){ vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x); float s=ns(vec2(a*2.6+r*9.-t*9.,r*7.-t*1.5)); s=max(s,ns(vec2(-a*2.6+r*9.-t*9.+9.,r*7.))*.8); float d=smoothstep(.24,.34,r)*smoothstep(1.,.35,r); float b=step(.5,s)*.6+step(.68,s)*.6; vec3 c=mix(vec3(.42,.16,1.),vec3(1.,.72,.35),smoothstep(.75,.25,r)); float rim=smoothstep(.06,0.,abs(r-.29))*1.6; gl_FragColor=vec4((c*b*d+vec3(1.,.85,.6)*rim)*k,1.);}', {});
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), m), ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8, 1, 1).rotateX(-Math.PI / 2), glsl('void main(){ vec2 p=u*2.-1.; float r=length(p); float f=1./(r+.12); vec2 q=p*f*.0+normalize(p)*log(r+.05); float g=max(smoothstep(.93,1.,sin(q.x*0.+log(r+.03)*9.+t*9.)),smoothstep(.95,1.,sin(atan(p.y,p.x)*16.))); g*=smoothstep(1.,.2,r); gl_FragColor=vec4(vec3(.55,.32,1.)*g*k,1.);}', {}));
      ground.position.y = 0.03; g.add(ground, disc, core); core.renderOrder = 6; disc.renderOrder = 5;
      tick = (e, c) => { const s = Math.min(1, e.t * 5) * (e.t > 0.85 ? Math.max(0.05, 1 - (e.t - 0.85) * 9) : 1); core.position.y = disc.position.y = e.y; core.scale.setScalar(s * (0.8 + e.t * 0.5)); disc.scale.setScalar(s * (0.8 + e.t * 0.4)); disc.rotation.x = -0.35; m.uniforms.t.value = c; const gm = ground.material as THREE.ShaderMaterial; gm.uniforms.t.value = c; gm.uniforms.k.value = s; g.visible = !e.spent;
        for (let i = 0; i < 3; i++) { const a = rand(0, 6.28), r = rand(2, 3.6), x = Math.cos(a) * r, y = Math.sin(a) * r; if (e.y + y > 0) parts.add({ x: e.x + x, y: e.y + y, z: rand(-0.5, 0.5), vx: -x * 3, vy: -y * 3, life: 0.3, s0: 0.12, s1: 0.03, str: 6, shape: 2 }, pick(VIOLET)); } };
    } else if (kind === 'bubble') {
      const m = glsl('void main(){ float f=pow(1.-abs(dot(n,v)),2.2); float l=smoothstep(.94,1.,sin(u.x*75.4))*.35+smoothstep(.96,1.,sin(u.y*50.))*.3; gl_FragColor=vec4((vec3(.2,.95,.9)*(f*1.5+l)+vec3(1.)*smoothstep(.75,1.,f))*k,1.);}', {});
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); g.add(s);
      tick = (e, c) => { s.scale.setScalar(Math.max(0.05, (e.t / e.life) * 6.2)); s.position.y = 1; s.rotation.y = c; m.uniforms.k.value = 1.1 - e.t / e.life; };
    } else if (kind === 'annihilate') {
      const m = glsl('void main(){ float f=abs(dot(n,v)); float s=ns(u*vec2(16.,9.)+t*3.); vec3 c=mix(vec3(1.,.35,.08),vec3(1.,.85,.35),step(.45,s+f*.4)); c=mix(c,vec3(1.),step(.72,f+s*.2)); gl_FragColor=vec4(c*k,k);}', {}, { blending: THREE.NormalBlending, side: THREE.FrontSide });
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m);
      const bm = glsl('void main(){ float e=abs(u.x*2.-1.); float a=smoothstep(1.,.2,e+ns(vec2(u.x*8.,u.y*6.-t*20.))*.5); gl_FragColor=vec4(mix(vec3(1.,.55,.15),vec3(1.),smoothstep(.6,1.,a))*a*k,1.);}', {});
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 24), bm); beam.position.y = 12; g.add(s, beam); s.renderOrder = 5;
      tick = (e, c) => { const q = e.t < 0.42 ? 0.25 + e.t * 0.7 : Math.min(3.7, 0.6 + (e.t - 0.42) * 26); s.scale.setScalar(q); s.position.y = e.t < 0.42 ? 6 - e.t * 11.6 : 1.1; m.uniforms.t.value = bm.uniforms.t.value = c; const f = e.t < 0.6 ? 1 : Math.max(0, 1 - (e.t - 0.6) * 2.5); m.uniforms.k.value = f; bm.uniforms.k.value = e.t > 0.42 ? f : 0;
        if (e.t < 0.42) for (let i = 0; i < 3; i++) parts.add({ x: e.x + rand(-0.3, 0.3), y: s.position.y + rand(0, 1), vy: 4, life: 0.35, s0: 0.7, s1: 0 }, pick(FIRE)); };
    }
    else tick = buildAttack(kind, g, (o, c) => parts.add(o, c), glsl);
    if (kind !== 'apple' && kind !== 'train') reflect(g);
    g.visible = false; this.group.add(g);
    return { o: g, tick, free: false, kind };
  }
  readonly emit: Emit = (o, c) => this.parts.add(o, c);
  /** hide the blows of the arena while a cutscene plays; particles stay */
  set curtain(on: boolean) { for (const p of this.live.values()) p.o.visible = !on; this.bodies.group.visible = !on; }
  private take(kind: EntityKind): Prop {
    let p = this.props.find((q) => q.free && q.kind === kind);
    if (!p) this.props.push((p = this.build(kind)));
    p.free = false; return p;
  }

  sync(es: Entity[], clock: number, dt: number): void {
    for (const e of es) {
      let p = this.live.get(e.id);
      // a two-player match was corrected, and this number now belongs to something else
      if (p && p.kind !== e.kind) { p.o.visible = false; p.free = true; p = undefined; }
      if (!p) { p = this.take(e.kind); this.live.set(e.id, p); }
      p.o.visible = true; p.o.position.x = e.x; p.o.scale.setScalar(1); p.tick(e, clock, dt);
    }
    for (const [id, p] of this.live) if (!es.some((e) => e.id === id)) { p.o.visible = false; p.free = true; this.live.delete(id); }
  }

  update(dt: number, cam: THREE.Camera): void {
    this.parts.update(dt); this.bodies.update(dt);
    for (const r of this.rings) {
      if (!r.on) continue; r.t += dt / r.life;
      if (r.t >= 1) { r.on = r.m.visible = false; continue; }
      r.m.scale.setScalar(r.r * (0.15 + 0.85 * (1 - (1 - r.t) ** 3))); r.m.material.uniforms.t.value = r.t;
      if (r.m.userData.face) r.m.quaternion.copy(cam.quaternion);
    }
    for (const s of this.stars) if (s.m.visible) { s.t += dt / 0.15; if (s.t >= 1) s.m.visible = false; s.m.material.uniforms.t.value = s.t; s.m.quaternion.copy(cam.quaternion).multiply(this.roll.setFromAxisAngle(FRONT, s.a)); }
    for (const c of this.cracks) if (c.m.visible) { c.t += dt; c.m.material.opacity = Math.min(1, (7 - c.t) * 0.7); if (c.t > 7) c.m.visible = false; }
    for (const s of this.signs) if (s.s.visible) { s.t += dt; const k = Math.min(1, s.t * 7); s.s.position.set(s.x, s.y + s.t * 0.22, -1.1); s.s.material.opacity = s.t < 1.1 ? k : Math.max(0, 1 - (s.t - 1.1) * 3); const q = s.s.userData.w * (0.7 + 0.3 * k); s.s.scale.set(q, q * 0.25, 1); if (s.t > 1.5) s.s.visible = false; }
    for (const w of this.words) if (w.s.visible) { w.t += dt; const pop = w.t < 0.07 ? 0.5 + w.t * 11 : 1.27 - Math.min(1, (w.t - 0.07) * 7) * 0.27; w.s.scale.set(w.w * pop, w.w * pop * 0.5, 1); w.s.material.opacity = w.t < 0.42 ? 1 : Math.max(0, 1 - (w.t - 0.42) * 6); if (w.t > 0.6) w.s.visible = false; }
  }

  private roll = new THREE.Quaternion();
  star(x: number, y: number, r: number, color: number, dir: number): void {
    const s = this.stars[(this.sti = (this.sti + 1) % this.stars.length)]; s.t = 0; s.a = (dir < 0 ? Math.PI : 0) + rand(-0.25, 0.25); s.m.visible = true; s.m.position.set(x, y, -0.4); s.m.scale.setScalar(r); const q = s.m.material.uniforms; q.c.value.set(color); q.s.value = rand(0, 9); q.t.value = 0;
  }
  ring(x: number, y: number, r: number, color: number, o: { life?: number; face?: boolean } = {}): void {
    const q = this.rings.find((k) => !k.on) ?? this.rings[0];
    q.on = q.m.visible = true; q.t = 0; q.life = o.life ?? 0.4; q.r = r; q.m.position.set(x, o.face ? y : 0.05 + y, 0); q.m.userData.face = !!o.face; if (!o.face) q.m.rotation.set(-Math.PI / 2, 0, 0);
    q.m.material.uniforms.c.value.set(color); q.m.scale.setScalar(0.01);
  }
  crack(x: number, s: number): void { const c = this.cracks[(this.ci = (this.ci + 1) % this.cracks.length)]; c.t = 0; c.m.visible = true; c.m.position.x = x; c.m.scale.setScalar(s); c.m.rotation.y = Math.random() * 6; }
  dust(x: number, n: number, pow: number, y = 0.15): void { for (let i = 0; i < n; i++) { const a = rand(0, 6.28); this.parts.add({ x: x + Math.cos(a) * 0.3, y, z: Math.sin(a) * 0.4, vx: Math.cos(a) * pow * rand(0.4, 1), vy: rand(0.2, 1) * pow * 0.4, vz: Math.sin(a) * pow * 0.4, drag: 4, life: rand(0.3, 0.7), s0: 0.1, s1: rand(0.2, 0.62), add: 0, shape: 1, a: 1 }, pick([0xf3e6c6, 0xdcc79c, 0xfff6e0])); } }
  sparks(x: number, y: number, n: number, pow: number, hue: number[], dir = 0): void { for (let i = 0; i < n; i++) { const a = rand(0, 6.28); this.parts.add({ x, y, z: rand(-0.2, 0.4), vx: Math.cos(a) * pow * rand(0.3, 1) + dir * pow * 0.7, vy: Math.sin(a) * pow * rand(0.3, 1), g: 9, drag: 2.5, life: rand(0.18, 0.5), s0: rand(0.08, 0.2), s1: 0.02, str: rand(4, 8), shape: 2 }, pick(hue)); } this.parts.add({ x, y, z: 0.5, life: 0.12, s0: pow * 0.28, s1: pow * 0.1 }, hue[0]); }
  /** power gathering around a caster */
  charge(x: number, y: number, hue: number[], n = 2): void { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), r = rand(0.7, 1.7); this.parts.add({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: rand(-0.4, 0.5), vx: -Math.cos(a) * r * 3.4, vy: -Math.sin(a) * r * 3.4, life: 0.28, s0: 0.16, s1: 0.04, str: 3, shape: 2 }, pick(hue)); } }
  aura(x: number, y: number, hue: number[]): void { this.parts.add({ x: x + rand(-0.4, 0.4), y: y + rand(0, 1), z: rand(-0.4, 0), vy: rand(1.5, 3.4), life: rand(0.25, 0.5), s0: rand(0.25, 0.55), s1: 0.02, a: 0.55 }, pick(hue)); }
  debrisBurst(x: number, n: number, pow: number, dir = 0): void { this.bodies.rubble(x, n, pow, dir); }

  private formulaTexture(text: string, color: string): THREE.Texture {
    const id = text + color; let t = this.formulas.get(id);
    if (!t) {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d')!;
      let size = 150; do { g.font = `italic 600 ${size}px "STIX Two Text", serif`; size -= 6; } while (g.measureText(text).width > 940);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 44; g.fillStyle = color; g.fillText(text, 512, 128); g.shadowBlur = 14; g.fillStyle = '#fffdf2'; g.fillText(text, 512, 128);
      t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.formulas.set(id, t);
    }
    return t;
  }

  /** glowing formula that hangs in the air behind the caster */
  formula(text: string, color: string, x: number, y: number, w = 4.4): void {
    const t = this.formulaTexture(text, color);
    const s = this.signs[(this.si = (this.si + 1) % this.signs.length)]; if (!s.s.material.map) s.s.material.needsUpdate = true; s.s.material.map = t; s.t = 0; s.x = x; s.y = y; s.s.userData.w = w; s.s.visible = true;
  }
  /** a hand-lettered sound effect, slammed over the hit */
  word(text: string, color: string, x: number, y: number, w = 2.6): void {
    const t = this.lettering(text, color);
    const q = this.words[(this.wi = (this.wi + 1) % this.words.length)]; q.s.material.map = t; q.t = 0; q.w = w; q.s.position.set(x, y, 1.1); q.s.material.rotation = rand(-0.22, 0.22); q.s.visible = true;
  }
  /** drawn once and kept; the common ones are made behind the versus card, because lettering takes longer than a frame */
  lettering(text: string, color: string): THREE.Texture {
    const id = '!' + text + color; let t = this.formulas.get(id);
    if (!t) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d')!; g.translate(256, 132); g.transform(1, -0.12, -0.18, 1, 0, 0);
      let size = 150; do { g.font = `400 ${size}px "Dela Gothic One", sans-serif`; size -= 6; } while (g.measureText(text).width > 410);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 40; g.strokeStyle = '#1a1226'; g.strokeText(text, 0, 0); g.lineWidth = 18; g.strokeStyle = '#fffdf2'; g.strokeText(text, 0, 0); g.fillStyle = color; g.fillText(text, 0, 0);
      t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.formulas.set(id, t);
    }
    return t;
  }
  hush(): void { for (const s of this.signs) s.t = Math.max(s.t, 1.35); }
  clear(): void { this.parts.clear(); for (const p of this.props) { p.o.visible = false; p.free = true; } this.live.clear(); for (const s of this.stars) s.m.visible = false; for (const c of this.cracks) c.m.visible = false; for (const s of this.signs) s.s.visible = false; for (const w of this.words) w.s.visible = false; }
}
export { FIRE, ICE, VIOLET, CYAN };
