import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Entity, EntityKind, FighterId } from '../sim/types';
import { LEVER_REACH, NODE_GAP, PULSES } from '../sim/tuning';
import { ball, box, cyl, paint, ring, type Geo } from './kit';
import { REFLECT } from './mirror';
import { MAT as M } from './textures';
import { celMaterial, inkMaterial } from './toon';
import { boltMaterial } from './venues';
import { buildIndian } from './attacksIndia';
import { buildCosmic } from './attacksCosmos';
import { buildGupta } from './attacksGupta';
import { buildRavan } from './attacksRavan';

/** Everything a prop may emit, supplied by Vfx so all particles share one draw call. */
export interface Emit { (o: { x: number; y: number; z?: number; vx?: number; vy?: number; vz?: number; g?: number; drag?: number; life?: number; s0?: number; s1?: number; a?: number; add?: number; str?: number; shape?: number }, color: number): void }
export type Tick = (e: Entity, clock: number, dt: number) => void;
export type Glsl = (frag: string, uniforms: Record<string, THREE.IUniform>, o?: THREE.ShaderMaterialParameters) => THREE.ShaderMaterial;
const rand = (a: number, b: number) => a + Math.random() * (b - a), pick = (a: readonly number[]) => a[(Math.random() * a.length) | 0], ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** which props each scientist needs, so only the two fighters in a match are prepared */
export const KINDS: Record<FighterId, EntityKind[]> = {
  gupta: ['chips', 'chips', 'chips', 'search', 'loop', 'loop', 'verbox'],
  newton: ['apple', 'inertia', 'train'], einstein: ['photon', 'photon', 'photon', 'singularity', 'bubble', 'annihilate'],
  galileo: ['pendulum', 'ball', 'ball', 'deck', 'moons'], raman: ['ray', 'ray', 'wave', 'shift', 'sea'], archimedes: ['lever', 'water', 'tip', 'mirrors'],
  curie: ['alpha', 'glow', 'decay', 'nobel'], tesla: ['arc', 'rotor', 'resonance', 'coil'], noether: ['momentum', 'burst', 'rotate', 'symmetry'],
  aryabhata: ['sine', 'eclipse', 'spin', 'circle'], bhaskara: ['wheel', 'pull', 'cycle', 'bees'], sushruta: ['needle', 'smoke', 'marma', 'kit'], patanjali: ['breath', 'om', 'nirodha', 'limbs'],
  hawking: ['radiation', 'radiation', 'horizon', 'drag', 'evaporate'], ramanujan: ['series', 'series', 'series', 'series', 'taxicab', 'fraction', 'pages'], ravan: ['crescent', 'crescent', 'peak', 'peak', 'peak', 'maya', 'heads', 'quake'],
};
export const SPECTRUM = [0xff4a3a, 0xffa03a, 0xffe74a, 0x5ae86a, 0x3ab8ff, 0x6a6aff, 0xc06aff] as const;
export const GREEN = [0xf4ffe0, 0xb4ff8a, 0x5af07a, 0x2cc86a], VOLT = [0xffffff, 0xdcd0ff, 0xa88aff, 0x7a5aff], AQUA = [0xffffff, 0xb0fff4, 0x4ae0d8, 0x2a9ee0], AMBER = [0xffffff, 0xfff0b8, 0xffcf5a, 0xffa040], ROSE = [0xffffff, 0xffc8e8, 0xff7ac8, 0x5ab8ff], CORAL = [0xfff0d8, 0xffc08a, 0xff7a5a, 0xe04a4a];

const solid = (g: Geo[], rim: number, ink = 0.012) => { const geo = mergeGeometries(g), m = new THREE.Mesh(geo, celMaterial(rim)), o = new THREE.Group(); m.castShadow = m.receiveShadow = true; m.layers.enable(REFLECT); o.add(m, new THREE.Mesh(geo, inkMaterial(ink))); return o; };
const RAD = 'vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x);';

export function buildAttack(kind: EntityKind, g: THREE.Group, emit: Emit, glsl: Glsl): Tick {
  const own = buildIndian(kind, g, emit, glsl) ?? buildGupta(kind, g, emit, glsl) ?? buildRavan(kind, g, emit, glsl) ?? buildCosmic(kind, g, emit, glsl); if (own) return own;
  const plane = (w: number, h: number, m: THREE.Material, flat = false) => { const q = new THREE.Mesh(flat ? new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(w, h), m); if (flat) q.position.y = 0.035; g.add(q); return q; };
  const tk = (m: THREE.ShaderMaterial, t: number, k: number) => { m.uniforms.t.value = t; m.uniforms.k.value = k; };
  const trail = (e: Entity, hue: readonly number[], n = 2, s = 0.35) => { for (let i = 0; i < n; i++) emit({ x: e.x - Math.sign(e.vx) * rand(0.1, 0.9), y: e.y + rand(-0.35, 0.35), z: rand(-0.3, 0.3), vx: -e.vx * 0.12, vy: rand(-0.6, 0.6), life: rand(0.18, 0.4), s0: s, s1: 0.03 }, pick(hue)); };
  /** warning circle drawn on the ground where something is about to land */
  const target = (R: number, color: number) => { const m = glsl(`uniform vec3 c; void main(){ ${RAD} float w=smoothstep(.07,.0,abs(r-.92))+smoothstep(.05,0.,abs(r-(1.-t)*.92))*.9+step(.9,sin(a*12.+k*3.))*smoothstep(.12,0.,abs(r-.78))*.8+smoothstep(.95,.2,r)*.12; gl_FragColor=vec4(c*w*k,1.);}`, { c: { value: new THREE.Color(color) } }); const q = plane(R * 2, R * 2, m, true); return (u: number, on = 1) => { m.uniforms.t.value = Math.min(1, u); m.uniforms.k.value = on; q.visible = on > 0; }; };

  switch (kind) {
    /* ------------------------------------------------ Galileo */
    case 'pendulum': {
      const bob = solid([ball(0.52, 0, 0, 0, 0xe0a63a, M.metal, 20), ring(0.53, 0.05, 0, 0, 0, 0x8a5a2a, M.metal, 24), cyl(0.09, 0.14, 0.24, 0, 0.6, 0, 0x8a5a2a, M.metal, 8)], 0xffe0a0), rod = solid([cyl(0.035, 0.035, 1, 0, 0.5, 0, 0x5a3a30)], 0xffe0a0, 0.01); g.add(bob, rod);
      const arc = glsl(`uniform float amp; void main(){ ${RAD} float q=smoothstep(.02,.0,abs(r-.86))*step(p.y,-.2); q*=.5+.5*step(.5,fract(a*14.)); gl_FragColor=vec4(vec3(1.,.72,.35)*q*k,1.);}`, { amp: { value: 1 } }), ap = plane(1, 1, arc);
      return (e) => { const px = e.ox - e.x, py = 7.4, L = Math.hypot(px, py - e.y); bob.position.y = rod.position.y = e.y; const th = Math.atan2(-px, py - e.y); bob.rotation.z = rod.rotation.z = th; rod.scale.y = L; ap.position.set(px, py, -0.3); ap.scale.setScalar((py - 0.95) * 2 / 0.86); arc.uniforms.k.value = 1 - e.t / e.life; const out = e.t > e.life - 0.1 ? (e.life - e.t) * 10 : 1; g.scale.setScalar(1); bob.scale.setScalar(Math.max(0.01, out));
        for (let i = 0; i < 3; i++) emit({ x: e.x + rand(-0.4, 0.4), y: e.y + rand(-0.4, 0.4), life: rand(0.2, 0.4), s0: 0.6, s1: 0.05, a: 0.6 }, pick(AMBER)); };
    }
    case 'ball': {
      const b = solid([ball(1, 0, 0, 0, 0x59586e, M.iron, 20), ring(1.0, 0.05, 0, 0, 0, 0x2e2c40, M.iron, 24)], 0xffb080, 0.014); g.add(b); const t = target(1.2, 0xff6a4a);
      return (e, c) => { b.scale.setScalar(e.amp); b.position.y = Math.max(e.amp, e.y); b.rotation.set(c * 2, 0, 0.4); t(1 - e.y / 7.5, e.spent ? 0 : 1); if (!e.spent) for (let i = 0; i < 2; i++) emit({ x: e.x + rand(-1, 1) * e.amp, y: e.y + rand(0.3, 1.8), life: 0.22, vy: 6, s0: 0.12, s1: 0.03, str: 5, shape: 2 }, pick(CORAL)); };
    }
    case 'deck': {
      const p: Geo[] = []; for (let i = 0; i < 5; i++) p.push(box(0.42, 0.14, 2.2, -i * 0.46, 0.34 - i * 0.07, 0, i % 2 ? 0xa86a3a : 0xc88a4e, M.wood)); const w = solid(p, 0x8ffff0); g.add(w);
      const m = glsl('void main(){ vec2 p=u*2.-1.; float w=step(.55,fract(p.x*2.5-t*5.+abs(p.y)*1.2))*smoothstep(1.,.6,abs(p.y))*(1.-abs(p.x)); gl_FragColor=vec4(vec3(.1,.95,.85)*w*k,1.);}', {}), q = plane(4.6, 1.7, m, true);
      return (e, c) => { const d = Math.sign(e.vx); w.scale.x = d; w.position.y = Math.abs(Math.sin(c * 30)) * 0.05; tk(m, c, 1); q.scale.x = d; q.position.x = -d * 1.6; emit({ x: e.x - d * rand(0, 2), y: 0.15, z: rand(-1, 1), vx: -d * 3, vy: rand(1, 3), g: 8, life: 0.35, s0: 0.1, str: 4, shape: 2 }, pick(AQUA)); };
    }
    case 'moons': {
      const list = [[0xe8d0a0, 0.55], [0xf4e8dc, 0.46], [0xa88a78, 0.66], [0x7a7488, 0.6]].map(([c, r]) => { const m = solid([ball(r, 0, 0, 0, c, M.stone, 16)], 0xffd0a0, 0.014); g.add(m); return m; });
      const J = glsl(`void main(){ ${RAD} float b=sin(p.y*26.+ns(vec2(p.x*3.+t,p.y*9.))*3.); vec3 c=mix(vec3(.95,.55,.3),vec3(1.,.9,.7),step(0.,b)); c=mix(c,vec3(.9,.25,.2),step(length((p-vec2(.25,-.25))*vec2(1.,2.)),.16)); float m=smoothstep(1.,.97,r); gl_FragColor=vec4(c*m*k*.8,m*k*.9);}`, {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), jp = plane(5.6, 5.6, J), tg = target(3.4, 0xff9a5a); jp.position.set(0, 4.8, -2.6);
      return (e, c) => { const s = ease(e.t / 0.25), fall = ease((e.t - 0.42) / 0.18), gone = e.t > 0.66 ? Math.max(0, 1 - (e.t - 0.66) * 4) : 1; list.forEach((m, i) => { const a = c * 0 + e.t * (7 - i * 0.9) + i * 1.571, R = (3.9 - i * 0.2) * s * (1 - fall); m.position.set(Math.cos(a) * R, 1.4 + (3.2 + Math.sin(a) * 0.7) * (1 - fall) * s, Math.sin(a) * R * 0.55); m.scale.setScalar(Math.max(0.01, s * gone)); emit({ x: e.x + m.position.x, y: m.position.y, z: m.position.z, life: 0.3, s0: 0.7, s1: 0.05, a: 0.7 }, pick(CORAL)); }); tk(J, c * 0.4, s * gone); tg(e.t / 0.6, e.t < 0.6 ? 1 : 0); };
    }
    /* ------------------------------------------------ Raman */
    case 'ray': {
      const m = glsl('uniform vec3 c; void main(){ vec2 p=u*2.-1.; float w=sin(p.x*13.-t*50.)*.3*(1.-p.x*p.x); float a=smoothstep(.2,.03,abs(p.y-w))+smoothstep(.6,0.,length(p-vec2(.68,0.)))*1.2; float gl=smoothstep(1.,0.,length(p*vec2(1.,1.4)))*.5; gl_FragColor=vec4(mix(c,vec3(1.),clamp(a-.55,0.,1.))*(a+gl)*1.15,1.);}', { c: { value: new THREE.Color() } }), q = plane(2.7, 1.15, m), RED = new THREE.Color(1, 0.16, 0.3), BLUE = new THREE.Color(0.12, 0.45, 1);
      return (e, c) => { q.visible = e.delay <= 0; m.uniforms.c.value = e.amp > 0 ? BLUE : RED; m.uniforms.t.value = c; q.position.y = e.y; q.scale.x = Math.sign(e.vx); if (q.visible) trail(e, e.amp > 0 ? [0xffffff, 0x6ab8ff, 0x3a6aff] : [0xffffff, 0xff8aa0, 0xff3a5a], 2, 0.26); };
    }
    case 'wave': {
      const W = 17, m = glsl(`uniform float ph; void main(){ float x=(u.x-.5)*${W.toFixed(1)}-ph, y=(u.y*2.-1.)*1.25; float s=cos(x*${(Math.PI / NODE_GAP).toFixed(4)}), g=t<.86?.25+t*.75:1.9-(t-.86)*5.; float w=0.; for(int i=0;i<5;i++){ float q=cos(t*26.+float(i)*.5); w+=smoothstep(.06,.0,abs(y-s*q*g))*(1.-float(i)*.17); } float env=smoothstep(.05,0.,abs(abs(y)-abs(s)*g))*.8+step(abs(y),abs(s)*g)*.14; float nd=smoothstep(.16,.05,length(vec2(mod(x+${(NODE_GAP / 2).toFixed(2)}+${(NODE_GAP / 2).toFixed(2)},${NODE_GAP.toFixed(2)})-${(NODE_GAP / 2).toFixed(2)},y))); vec3 c=mix(vec3(.25,.55,1.),vec3(1.,.4,.8),abs(s)); gl_FragColor=vec4((c*(w+env)+vec3(1.)*w*.35+vec3(.4,1.,.6)*nd*1.4)*k,1.);}`, { ph: { value: 0 } }), q = plane(W, 2.6, m); q.position.y = 1.25;
      const f = glsl(`uniform float ph; void main(){ float x=(u.x-.5)*${W.toFixed(1)}-ph; float s=abs(cos(x*${(Math.PI / NODE_GAP).toFixed(4)})), e=smoothstep(1.,.5,abs(u.y*2.-1.)); float safe=smoothstep(.62,.5,s); vec3 c=vec3(1.,.3,.6)*step(.62,s)*(.35+.3*step(.5,fract(u.y*5.+x*.9)))+vec3(.3,1.,.5)*safe*1.1; gl_FragColor=vec4(c*e*k,1.);}`, { ph: { value: 0 } }), fl = plane(W, 1.7, f, true);
      return (e) => { m.uniforms.ph.value = f.uniforms.ph.value = e.ox; g.position.x = 0; const k = Math.min(1, e.t * 6) * (e.t > 0.9 ? Math.max(0, 1 - (e.t - 0.9) * 4) : 1); tk(m, e.t, k); tk(f, e.t, k * 0.8); fl.visible = !e.spent; if (e.spent && e.t < 1) for (let i = 0; i < 6; i++) { const x = rand(-7.5, 7.5); if (Math.abs(Math.cos(((x - e.ox) * Math.PI) / NODE_GAP)) > 0.7) emit({ x, y: rand(0.2, 2), vy: rand(-7, 9), life: 0.35, s0: 0.14, str: 6, shape: 2, g: 6 }, pick(SPECTRUM)); } };
    }
    case 'shift': {
      const m = glsl('void main(){ vec2 p=u*2.-1.; float r=length(p); float w=smoothstep(.5,.0,abs(r-t)); vec3 c=.55+.45*cos(6.283*(r*1.4-t+vec3(0.,.33,.67))); gl_FragColor=vec4(c*w*(1.-t)*1.6,1.);}', {}), q = plane(5, 5, m); q.position.y = 1.1;
      return (e) => { g.position.x = e.ox; m.uniforms.t.value = Math.min(1, e.t / e.life); for (let i = 0; i < 4; i++) emit({ x: e.ox + rand(-0.4, 0.4), y: rand(0.2, 2), vx: rand(-4, 4), vy: rand(0, 3), life: 0.4, s0: 0.3, s1: 0 }, pick(SPECTRUM)); };
    }
    case 'sea': {
      const m = glsl('void main(){ float x=u.x, y=u.y; float top=.82+.1*sin(x*9.-t*5.)+.05*sin(x*23.+t*9.); float m=step(y,top); float foam=step(top-.1-.07*ns(vec2(x*18.,t*3.)),y); float b=step(.55,ns(vec2(x*7.-t*2.,y*9.-t*1.5))); vec3 c=mix(vec3(.02,.2,.75),vec3(.1,.55,1.),y); c=mix(c,vec3(.45,.85,1.),b*.55); c=mix(c,vec3(1.),foam); float e=smoothstep(0.,.12,x)*smoothstep(1.,.88,x); float al=m*e*k*.93; gl_FragColor=vec4(c*al,al);}', {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), qs = [0, 1, 2].map((i) => { const q = plane(7.5 - i, 5.4 - i * 0.7, m); q.position.set(0, 2.5 - i * 0.35, -0.9 + i * 0.9); return q; });
      return (e, c) => { const d = Math.sign(e.vx); tk(m, c, 1); qs.forEach((q, i) => (q.position.x = -d * (1.6 + i * 0.35))); for (let i = 0; i < 5; i++) emit({ x: e.x + d * rand(0, 2), y: rand(2.4, 5), z: rand(-0.8, 1), vx: d * rand(2, 9), vy: rand(0, 6), g: 14, life: rand(0.3, 0.7), s0: rand(0.1, 0.3), s1: 0.05, shape: i % 2 ? 1 : 0, add: i % 2 ? 0 : 0.2 }, pick([0xffffff, 0xd8f4ff, 0x7accff, 0x3a8aff])); };
    }
    /* ------------------------------------------------ Archimedes */
    case 'lever': {
      const L = LEVER_REACH, beam = solid([box(L + 1.4, 0.3, 0.42, L / 2 - 0.7, 0, 0, 0x9a5a30, M.wood), box(0.5, 0.36, 0.48, L - 0.3, 0, 0, 0xe0a63a, M.metal), box(0.3, 0.34, 0.46, 1.6, 0, 0, 0xe0a63a, M.metal), box(0.3, 0.34, 0.46, 3.4, 0, 0, 0xe0a63a, M.metal)], 0x9ffff0), ful = solid([paint(new THREE.CylinderGeometry(0.08, 0.52, 0.85, 4).rotateY(Math.PI / 4).translate(0, 0.42, 0), 0xe8d6ae, M.stone)], 0x9ffff0); beam.position.y = 0.95; g.add(ful, beam);
      return (e) => { const q = e.t < 0.2 ? (e.t / 0.2) ** 2 : 1, out = e.t > 0.4 ? Math.max(0.01, 1 - (e.t - 0.4) * 10) : 1; beam.scale.set(e.amp * out, out, out); ful.scale.setScalar(out); beam.rotation.z = e.amp * (1.75 * (1 - q) - 0.13 * q); if (q < 1) for (let i = 0; i < 5; i++) { const s = rand(2, L), a = 1.75 * (1 - q); emit({ x: e.x + e.amp * Math.cos(a) * s, y: 0.95 + Math.sin(a) * s, life: 0.22, s0: 0.45, s1: 0.05, a: 0.7 }, pick(AQUA)); } };
    }
    case 'water': {
      const m = glsl('void main(){ float y=u.y, w=ns(vec2(u.x*14.,y*5.-t*7.)); float s=step(.55,w); vec3 c=mix(vec3(.05,.45,.8),vec3(.3,.85,1.),y); c=mix(c,vec3(1.),s*.55+step(.93-w*.1,y)); float f=pow(abs(n.z),.6); float al=(.62+.3*s)*k*smoothstep(1.,.96,y); gl_FragColor=vec4(c*al,al);}', {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), col = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 1, 28, 1, true).translate(0, 0.5, 0), m); g.add(col);
      const pm = glsl(`void main(){ ${RAD} float w=sin(r*22.-t*14.+ns(p*4.)*3.); vec3 c=mix(vec3(.05,.4,.75),vec3(.6,.95,1.),step(.4,w)); float al=smoothstep(1.,.95,r)*k*.85; gl_FragColor=vec4(c*al,al);}`, {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), pool = plane(4.2, 4.2, pm, true);
      return (e, c) => { const rise = e.t < 0.72 ? 0.05 + ease(e.t / 0.72) * 0.5 : e.t < 0.86 ? 0.55 + (e.t - 0.72) * 30 : Math.max(0.01, 4.7 * (1 - (e.t - 0.86) / 0.5)); col.scale.set(1, rise, 1); tk(m, c, 1); tk(pm, c, e.t > 1.1 ? Math.max(0, (1.4 - e.t) * 3.3) : Math.min(1, e.t * 5)); pool.position.y = 0.04 + Math.min(rise, 0.55); const burst = e.t > 0.72 && e.t < 1; for (let i = 0; i < (burst ? 6 : 1); i++) { const a = rand(0, 6.28); emit({ x: e.x + Math.cos(a) * 1.8, y: burst ? rise * rand(0.5, 1) : 0.2, z: Math.sin(a) * 1.5, vx: Math.cos(a) * 3, vy: burst ? rand(3, 9) : 1.5, g: 14, life: 0.55, s0: 0.24, s1: 0.06, add: 0, shape: 1 }, pick([0xffffff, 0xd8fbff, 0x8ae4ff])); } };
    }
    case 'tip': {
      const m = glsl(`void main(){ ${RAD} float q=smoothstep(.05,0.,abs(r-.86))+smoothstep(.03,0.,abs(r-.7))*.5; float th=.75*sin(t*7.); vec2 z=vec2(p.x*cos(th)-p.y*sin(th),p.x*sin(th)+p.y*cos(th)); q+=smoothstep(.05,.01,abs(z.y))*step(abs(z.x),.62)*1.3; q+=smoothstep(.035,.01,abs(p.x))*step(-.62,p.y)*step(p.y,0.)+smoothstep(.13,.09,length(p-vec2(0.,-.62))); gl_FragColor=vec4(mix(vec3(.1,.9,.8),vec3(1.),q*.35)*q*k,1.);}`, {}), q = plane(2.3, 2.3, m); q.position.y = 1.15;
      return (e, c) => { tk(m, c, 1.2); trail(e, AQUA); };
    }
    case 'mirrors': {
      const dish = () => { const o = solid([...[0xa8692c, 0xe0a040, 0xffd070, 0xfff6c8].map((c, k) => paint(new THREE.CylinderGeometry(0.84 - k * 0.2, 0.84 - k * 0.2, 0.06, 24).rotateX(Math.PI / 2).translate(0, 0, k * 0.035), c, M.metal)), ring(0.84, 0.08, 0, 0, 0, 0xffcf5a, M.metal, 24)], 0xfff0a0, 0.014); g.add(o); return o; }, ds = [-2, -1, 1, 2].map((i) => { const o = dish(); o.position.set(i * 2, 3.4 + (Math.abs(i) === 1 ? 1.3 : 0), -2.6); o.lookAt(0, 1, 0); return o; });
      const bm = glsl('void main(){ float e=abs(u.x*2.-1.), w=mix(1.,.35,u.y); float a=smoothstep(w,0.,e)*(.7+.3*ns(vec2(u.x*6.,u.y*9.-t*9.))); gl_FragColor=vec4(mix(vec3(1.,.55,.12),vec3(1.,.98,.8),smoothstep(.4,.9,a))*a*k,1.);}', {}), beams = ds.map((d) => { const L = Math.hypot(d.position.x, d.position.y - 1, d.position.z), q = new THREE.Mesh(new THREE.PlaneGeometry(1.3, L).translate(0, -L / 2, 0), bm); q.position.copy(d.position); q.rotation.z = Math.atan2(-d.position.x, d.position.y - 1); q.rotation.x = -0.35; g.add(q); return q; }), tg = target(3.2, 0xffb03a);
      return (e, c) => { const s = ease(e.t / 0.22) * (e.t > 0.95 ? Math.max(0.01, 1 - (e.t - 0.95) * 5) : 1); ds.forEach((d) => d.scale.setScalar(Math.max(0.01, s))); const f = e.t < 0.24 ? 0 : e.t < 0.6 ? 0.45 : Math.max(0, 1.5 - (e.t - 0.6) * 3); tk(bm, c, f); beams.forEach((b) => (b.visible = f > 0)); tg(e.t / 0.6, e.t < 0.6 ? 1 : 0); if (e.t > 0.3) for (let i = 0; i < 6; i++) emit({ x: e.x + rand(-0.8, 0.8), y: rand(0, 1.6), vy: rand(3, 8), life: rand(0.25, 0.5), s0: rand(0.4, 1), s1: 0.04 }, pick([0xfff2b0, 0xffb03a, 0xff6a26])); };
    }
    /* ------------------------------------------------ Marie Curie */
    case 'alpha': {
      const n = solid([ball(0.24, 0.15, 0.13, 0.08, 0xff5a4a, 0, 14), ball(0.24, -0.15, -0.13, 0.08, 0xff5a4a, 0, 14), ball(0.24, -0.14, 0.15, -0.06, 0xe8f0f8, 0, 14), ball(0.24, 0.14, -0.15, -0.06, 0xe8f0f8, 0, 14)], 0xb4ff8a), m = glsl(`void main(){ ${RAD} float q=smoothstep(1.,.1,r)*.6+smoothstep(.05,0.,abs(r-.62-.05*sin(a*3.+t*12.))); gl_FragColor=vec4(vec3(.35,1.,.45)*q*k,1.);}`, {}), h = plane(2.4, 2.4, m); g.add(n); n.scale.setScalar(1.25);
      return (e, c) => { n.position.y = h.position.y = e.y; n.rotation.set(c * 9, c * 7, 0); tk(m, c, 1); trail(e, GREEN, 4, 0.5); };
    }
    case 'glow': {
      const m = glsl(`void main(){ ${RAD} float I=min(1.,.045/(r*r+.02)); float b=floor(I*6.+.5)/6.; float q=b*.8+smoothstep(.03,0.,abs(fract(r*5.-t*.7)-.5))*(1.-r)*.6; gl_FragColor=vec4(vec3(.32,1.,.42)*q*smoothstep(1.,.85,r)*k,1.);}`, {}), f = plane(6.2, 6.2, m, true), s = glsl(`void main(){ ${RAD} float ray=smoothstep(.55,1.,sin(a*9.+t*2.)*.5+.5*sin(a*5.-t*3.))*smoothstep(1.,.1,r); float q=smoothstep(.2,.12,r)*1.6+smoothstep(.95,0.,r)*.38+ray*.4; gl_FragColor=vec4(mix(vec3(.3,1.,.4),vec3(1.),smoothstep(.2,.05,r))*q*k,1.);}`, {}), q = plane(3.6, 3.6, s), sg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 12), new THREE.MeshBasicMaterial({ color: 0xeaffd8 })); g.add(sg);
      return (e, c) => { const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 3) * (e.t > 0.5 && e.t < 0.62 ? 1.9 : 1); tk(m, c, k); tk(s, c, k); f.visible = true; q.position.y = sg.position.y = 1.05 + Math.sin(c * 2) * 0.08; sg.rotation.set(0.4, c, 0.3); sg.scale.setScalar(Math.max(0.01, Math.min(1, k))); if (Math.random() < 0.7) { const a = rand(0, 6.28), r = rand(0.2, 2); emit({ x: e.x + Math.cos(a) * r, y: rand(0, 1), z: Math.sin(a) * r * 0.7, vy: rand(0.6, 1.8), life: rand(0.6, 1.1), s0: 0.16, s1: 0.02 }, pick(GREEN)); } };
    }
    case 'decay': {
      const m = glsl(`uniform float w; void main(){ vec2 p=u*2.-1.; vec2 c=p*5., i=floor(c), f=fract(c)-.5; float alive=step(w,h2(i)); float d=smoothstep(.36,.26,length(f)); float r=length(p); vec3 col=mix(vec3(.12,.4,.42),vec3(.5,1.,.55),alive); gl_FragColor=vec4(col*d*(.35+alive)*step(r,.98)*k+vec3(.3,1.,.8)*smoothstep(.05,0.,abs(r-.95))*k,1.);}`.replace('uniform float w;', 'uniform float w; float h2(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*4375.5);}'), { w: { value: 0 } }), q = plane(2.2, 2.2, m); q.position.y = 1.1;
      return (e) => { m.uniforms.w.value = 1 - 0.5 ** (e.t / 0.16); m.uniforms.k.value = 1.25; trail(e, GREEN); };
    }
    case 'nobel': {
      const medal = (c: number) => { const o = solid([paint(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 32).rotateX(Math.PI / 2), 0xffcf4a, M.metal), ring(0.9, 0.07, 0, 0, 0.08, 0xe09a2a, M.metal, 32), paint(new THREE.IcosahedronGeometry(0.34).scale(1, 1, 0.4).translate(0, 0, 0.12), c)], 0xfff0b0, 0.014); g.add(o); return o; }, a = medal(0x6ad8ff), b = medal(0x8dff8a), tg = target(3.4, 0xffd24a);
      const m = glsl(`void main(){ ${RAD} float ray=step(.1,sin(a*14.+t*2.))*smoothstep(1.,.15,r); gl_FragColor=vec4(mix(vec3(1.,.75,.2),vec3(.4,1.,.5),.5+.5*sin(t*4.))*(ray*.5+smoothstep(.7,0.,r)*.4)*k,1.);}`, {}), q = plane(9, 9, m); q.position.set(0, 1.6, -1.4);
      return (e, c) => { const drop = (o: THREE.Object3D, at: number, x: number) => { const u = (e.t - at + 0.36) / 0.36; o.visible = u > 0 && e.t < at + 0.16; o.position.set(x * (1 - Math.min(1, u)), 1.2 + 5 * (1 - Math.min(1, u) ** 2), 0.2); o.rotation.y = c * 11; o.scale.setScalar(1.15); if (o.visible) emit({ x: e.x + o.position.x + rand(-0.6, 0.6), y: o.position.y + rand(0, 0.8), life: 0.4, s0: 0.5, s1: 0.03 }, pick(AMBER)); }; drop(a, 0.42, -3); drop(b, 0.92, 3); tk(m, c, Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3)); tg((e.t % 0.5) / 0.45, e.t < 0.92 ? 1 : 0); };
    }
    /* ------------------------------------------------ Nikola Tesla */
    case 'arc': {
      const m = boltMaterial(0x8a6aff), q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.9).translate(0.5, 0, 0), m); g.add(q); const o = glsl(`void main(){ ${RAD} float q=smoothstep(1.,0.,r)*.8+smoothstep(.4,.25,r)+step(.62,ns(vec2(a*3.+t*9.,r*5.-t*12.)))*smoothstep(1.,.3,r)*.8; gl_FragColor=vec4(mix(vec3(.5,.35,1.),vec3(1.),smoothstep(.5,.1,r))*q*k,1.);}`, {}), b = plane(1.9, 1.9, o);
      return (e, c) => { b.position.y = q.position.y = e.y; tk(o, c, 1); tk(m, c, 1.1); q.position.x = e.ox - e.x; q.scale.x = Math.abs(e.x - e.ox) < 0.1 ? 0.1 : e.x - e.ox; for (let i = 0; i < 3; i++) emit({ x: e.x + rand(-0.4, 0.4), y: e.y + rand(-0.4, 0.4), vx: rand(-5, 5), vy: rand(-5, 5), life: 0.2, s0: 0.1, s1: 0.02, str: 6, shape: 2 }, pick(VOLT)); };
    }
    case 'rotor': {
      const hoops = [0, 1, 2].map((i) => { const h = new THREE.Mesh(new THREE.TorusGeometry(1.55 + i * 0.4, 0.05, 6, 40), new THREE.MeshBasicMaterial({ color: [0xffffff, 0xb8a4ff, 0x7a5aff][i], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); h.position.y = 1.15; g.add(h); return h; });
      const m = glsl(`void main(){ ${RAD} float s=sin(a*3.+log(r+.05)*7.+t*13.); float q=step(.35,s)*smoothstep(1.,.25,r)*smoothstep(.05,.2,r); gl_FragColor=vec4(vec3(.55,.38,1.)*q*k,1.);}`, {}); plane(9.4, 9.4, m, true);
      return (e, c) => { const k = Math.min(1, e.t * 5) * (e.t > 0.76 ? Math.max(0, 1 - (e.t - 0.76) * 5) : 1); tk(m, c * e.amp, k); hoops.forEach((h, i) => { h.rotation.set(1.571 + 0.35 * Math.sin(i * 2.1), 0, 0); h.rotation.y = 0.45 * Math.sin(c * 9 + i * 2.1); h.rotation.z = c * 10; h.scale.setScalar((0.4 + 0.6 * k) * (e.t > 0.72 ? 1 + (e.t - 0.72) * 5 : 1)); (h.material as THREE.MeshBasicMaterial).opacity = k; }); for (let i = 0; i < 3; i++) { const a = c * 9 * e.amp + i * 2.09, R = 3.6 * (1 - e.t * 0.7); emit({ x: e.x + Math.cos(a) * R, y: 0.4 + i * 0.6, z: Math.sin(a) * R * 0.6, life: 0.3, s0: 0.34, s1: 0.03 }, pick(VOLT)); } };
    }
    case 'resonance': {
      // the outer ring closes on the inner one exactly when the tap is due
      const m = glsl(`uniform float num,hit; void main(){ ${RAD} float q=smoothstep(.03,0.,abs(r-.34))*1.4; float R=mix(.98,.34,t); q+=smoothstep(.025,0.,abs(r-R))*step(t,1.)*1.6; float z=.5+num*.2; q+=hit*smoothstep(.09,0.,abs(r-(.34+(1.-hit)*z)))*2.; q+=smoothstep(.02,0.,abs(sin(a*(3.+num*3.))*.06*num+r-.42))*.5; vec3 c=mix(vec3(.2,.95,.9),vec3(1.,.85,.4),num*.5); gl_FragColor=vec4(c*q*k,1.);}`, { num: { value: 0 }, hit: { value: 0 } }), q = plane(6.6, 6.6, m), f = plane(10, 10, m, true); q.position.set(0, 1.25, 0.5);
      let flash = 0, seen = 0;
      return (e, _c, dt) => { if (e.t < 0.03) { seen = 0; flash = 0; } if (e.hits > seen) { seen = e.hits; flash = 1; } flash = Math.max(0, flash - dt * 4.5); const next = PULSES[Math.min(2, e.hits)], prev = e.hits ? PULSES[e.hits - 1].t : 0; m.uniforms.t.value = e.hits > 2 ? 1.01 : Math.min(1, (e.t - prev) / (next.t - prev)); m.uniforms.num.value = Math.min(2, e.hits); m.uniforms.hit.value = flash; m.uniforms.k.value = Math.min(1, (e.life - e.t) * 6); f.visible = flash > 0.05; if (flash > 0.7) for (let i = 0; i < 4 + e.hits * 3; i++) { const a = rand(0, 6.28); emit({ x: e.x + Math.cos(a), y: 1.2 + Math.sin(a), vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, life: 0.35, s0: 0.14, str: 7, shape: 2 }, pick(AQUA)); } };
    }
    case 'coil': {
      const ms = [0, 1, 2, 3, 4, 5, 6].map((i) => { const m = boltMaterial(i % 2 ? 0x6a8aff : 0x9a6aff); m.uniforms.seed.value = i * 5.1; const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.4), m); g.add(q); return { m, q }; }), cl = glsl(`void main(){ ${RAD} float w=ns(vec2(p.x*5.+t,p.y*8.)); float q=smoothstep(1.,.3,r+w*.4)*(.35+.4*step(.5,w)); gl_FragColor=vec4(vec3(.45,.3,.9)*q*k,1.);}`, {}), sky = plane(17, 4.6, cl); sky.position.set(0, 6.2, -1); const tg = target(3.4, 0xb8a4ff);
      return (e, c) => { const main = e.t > 0.6, k = e.t > 0.85 ? Math.max(0, 1 - (e.t - 0.85) * 4) : 1; tk(cl, c * 2, Math.min(1, e.t * 5) * k); ms.forEach(({ m, q }, i) => { const x = main ? (i - 3) * 0.28 : Math.sin(Math.floor(c * 11) * 2.4 + i * 1.9) * 7, H = 6.4; q.scale.x = H; q.rotation.z = Math.PI / 2 + (main ? (i - 3) * 0.05 : 0); q.position.set(x, H / 2 - 0.1, -0.4 + i * 0.12); q.visible = main || (Math.floor(c * 16) + i * 3) % 7 < 2; tk(m, c, (main ? 1.6 : 0.9) * k); }); tg(e.t / 0.6, main ? 0 : 1); if (main && k > 0.3) for (let i = 0; i < 7; i++) emit({ x: e.x + rand(-1, 1), y: rand(0, 2.5), vx: rand(-13, 13), vy: rand(0, 12), g: 10, life: 0.35, s0: 0.15, str: 7, shape: 2 }, pick(VOLT)); };
    }
    /* ------------------------------------------------ Emmy Noether */
    case 'momentum': {
      const b = solid([paint(new THREE.IcosahedronGeometry(0.42, 1), 0xffcf5a, M.metal)], 0xffffff), m = glsl('void main(){ vec2 p=u*2.-1.; float q=0.; for(int i=0;i<3;i++){ float o=float(i)*.42-.55; vec2 z=p-vec2(o,0.); q+=smoothstep(.07,.02,abs(z.x+abs(z.y)*.8))*step(abs(z.y),.72)*(.4+.3*float(i)); } q+=smoothstep(1.,.0,length(p*vec2(1.,1.4)))*.3; gl_FragColor=vec4(mix(vec3(1.,.7,.2),vec3(1.),q*.3)*q*k,1.);}', {}), q = plane(2.6, 1.8, m); g.add(b);
      return (e, c) => { const s = 1 + e.amp * 0.07, d = Math.sign(e.vx); b.position.y = q.position.y = e.y; b.rotation.set(c * 7, c * 5, 0); b.scale.setScalar(s); q.scale.set(d * s, s, 1); q.position.x = -d * 0.4; tk(m, c, 1); trail(e, AMBER, 3, 0.4 * s); };
    }
    case 'burst': {
      const m = glsl('void main(){ float f=pow(1.-abs(dot(n,v)),1.6); vec2 c=u*vec2(18.,10.); vec2 i=floor(c), q=fract(c)-.5; float hx=smoothstep(.5,.42,max(abs(q.x),abs(q.y))); float e=(1.-hx)*.9+f*1.3+step(.72,ns(i+floor(t*9.)))*.5; gl_FragColor=vec4(mix(vec3(.75,.45,1.),vec3(1.,.85,.4),f)*e*k,1.);}', {}), s = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), m); s.position.y = 1.15; g.add(s); const tg = target(1.8, 0xffcf5a);
      return (e, c) => { const R = 1.3 + e.amp * 0.05, u = e.t / 0.8; s.scale.setScalar(e.t < 0.8 ? Math.max(0.25, 1.9 - u * 1.6) : R * (1 + (e.t - 0.8) * 5)); tk(m, c, e.t < 0.8 ? 0.4 + u * 0.8 : Math.max(0, 1.6 - (e.t - 0.8) * 7)); tg(u, e.spent ? 0 : 1); if (e.t < 0.8) for (let i = 0; i < 3; i++) { const a = rand(0, 6.28), r = rand(1.6, 2.8); emit({ x: e.x + Math.cos(a) * r, y: 1.15 + Math.sin(a) * r * 0.8, vx: -Math.cos(a) * r * 3.4, vy: -Math.sin(a) * r * 2.8, life: 0.28, s0: 0.14, s1: 0.03, str: 5, shape: 2 }, pick(AMBER)); } };
    }
    case 'rotate': {
      const m = glsl(`void main(){ ${RAD} float q=smoothstep(.05,0.,abs(r-.88))*step(.25,fract(a*3.183+t*4.))+smoothstep(.04,0.,abs(r-.74))*.4; float ar=smoothstep(.16,.02,abs(r-.88))*step(.86,cos(2.*(a-t*8.))); gl_FragColor=vec4(mix(vec3(.2,.95,.85),vec3(1.,.9,.5),ar)*(q+ar)*k,1.);}`, {}), q = plane(1, 1, m), f = plane(1, 1, m, true); q.position.y = 1.2;
      return (e) => { const R = Math.max(2.6, Math.abs(e.x - e.ox) * 2.3); q.scale.set(R, Math.min(R, 3.4), 1); f.scale.set(R, 1, R * 0.7); tk(m, e.t * 2.4, 1.5 * (1 - e.t / e.life)); };
    }
    default: { // symmetry: a kaleidoscope with as many echoes as laws were shown to her
      const m = glsl(`void main(){ ${RAD} float s=abs(mod(a+t*.6,1.0472)-.5236); vec2 q=r*vec2(cos(s),sin(s)); float w=smoothstep(.03,0.,abs(sin(q.x*17.-t*5.)*.12+q.y-.16))+smoothstep(.025,0.,abs(q.x-.55-.1*sin(t*3.)))+smoothstep(.02,0.,abs(length(q-vec2(.42,.1))-.13))+smoothstep(.04,0.,abs(r-.94)); vec3 c=.6+.4*cos(6.283*(r*.7-t*.25+vec3(0.,.18,.42))); gl_FragColor=vec4((c*w+vec3(1.,.8,.4)*smoothstep(.6,0.,r)*.35)*k*smoothstep(1.,.94,r),1.);}`, {}), q = plane(8.4, 8.4, m), fl = plane(9, 9, m, true), tg = target(3.6, 0xffe08a); q.position.set(0, 2.1, -1.2);
      return (e, c) => { const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 4), since = e.hits ? e.t - (0.45 + (e.hits - 1) * 0.34) : 9; tk(m, c, k * (1 + Math.max(0, 0.25 - since) * 5)); q.scale.setScalar(1 + Math.max(0, 0.2 - since)); fl.visible = true; tg((e.t - 0.45) / 0.34 + 1 - e.hits, e.hits < e.amp ? k : 0); if (since < 0.12) for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + rand(-0.1, 0.1); emit({ x: e.x + Math.cos(a) * 0.5, y: 1.2 + Math.sin(a) * 0.5, vx: Math.cos(a) * 13, vy: Math.sin(a) * 13, life: 0.4, s0: 0.2, str: 7, shape: 2 }, pick(AMBER)); } };
    }
  }
}
