import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { EntityKind } from '../sim/types';
import { GIANT, RAVAN } from '../sim/tuning';
import type { Emit, Glsl, Tick } from './attacks';
import { box, canvasTex, paint, type Geo } from './kit';
import { REFLECT } from './mirror';
import { MAT as M } from './textures';
import { celMaterial, inkMaterial } from './toon';

/* Ravan's effects. Same rules as attacks.ts: read the entity, never change it. */
export const LANKA = [0xfff0c8, 0xffc23a, 0xff5a2a, 0xe01c2c];
const rand = (a: number, b: number) => a + Math.random() * (b - a), pick = (a: readonly number[]) => a[(Math.random() * a.length) | 0], ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const RAD = 'vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x);';

/** one crowned head as a light drawing; used for the ultimate and nowhere near the real sculpture */
export const headTex = () => canvasTex(256, 320, (c) => {
  c.lineJoin = c.lineCap = 'round'; const path = (f: () => void, w: number, s: string, fill?: string) => { c.beginPath(); f(); if (fill) { c.fillStyle = fill; c.fill(); } c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
  path(() => { c.moveTo(66, 150); c.quadraticCurveTo(62, 238, 96, 276); c.quadraticCurveTo(128, 306, 160, 276); c.quadraticCurveTo(194, 238, 190, 150); c.closePath(); }, 7, '#ffb84a', 'rgba(150,24,20,.72)');
  path(() => { c.moveTo(52, 150); c.lineTo(60, 96); c.lineTo(84, 116); c.quadraticCurveTo(96, 58, 128, 14); c.quadraticCurveTo(160, 58, 172, 116); c.lineTo(196, 96); c.lineTo(204, 150); c.closePath(); }, 7, '#fff0b8', 'rgba(255,170,30,.85)');
  c.fillStyle = '#ff2a2a'; c.beginPath(); c.arc(128, 104, 11, 0, 7); c.fill();
  for (const s of [-1, 1]) { path(() => { c.moveTo(128 + s * 14, 186); c.lineTo(128 + s * 48, 170); }, 9, '#1a0608'); c.fillStyle = '#fff6d0'; c.beginPath(); c.ellipse(128 + s * 30, 196, 16, 9, 0, 0, 7); c.fill(); path(() => { c.moveTo(128, 240); c.quadraticCurveTo(128 + s * 34, 232, 128 + s * 56, 214); }, 9, '#1a0608'); }
  path(() => { c.moveTo(108, 260); c.quadraticCurveTo(128, 270, 148, 260); }, 5, '#ffd9a0');
});

export function buildRavan(kind: EntityKind, g: THREE.Group, emit: Emit, glsl: Glsl): Tick | null {
  const plane = (w: number, h: number, m: THREE.Material, flat = false) => { const q = new THREE.Mesh(flat ? new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(w, h), m); if (flat) q.position.y = 0.036; g.add(q); return q; };
  switch (kind) {
    case 'crescent': {
      // the moon thins from a slab to an edge as the pressure rises
      const m = glsl(`uniform float thin; void main(){ ${RAD} float o=mix(.42,.16,thin); float d=max(r-.92,.92-o*.55-length(p+vec2(o,0.))); float body=smoothstep(.015,-.03,d), edge=smoothstep(.05,0.,abs(r-.9))*step(-.35,p.x)*smoothstep(1.35,.9,abs(a)); float gl=smoothstep(.35,0.,abs(r-.86))*smoothstep(1.7,.6,abs(a))*.45; gl_FragColor=vec4(mix(vec3(1.,.3,.12),vec3(1.,.93,.72),edge*.9+body*thin*.35)*(body*mix(.34,.85,thin)+edge*(.7+thin)+gl)*k,1.); }`, { thin: { value: 0 } }), q = plane(3, 3, m), q2 = plane(3, 3, m); q2.scale.set(0.8, 0.8, 1);
      return (e, c) => { const s = Math.sign(e.vx) || 1; m.uniforms.thin.value = e.amp; m.uniforms.t.value = c; q.position.set(-s * 0.95, 1.2, 0.1); q2.position.set(-s * 1.3, 1.2, -0.1); const z = 0.62 + 0.42 * Math.min(1, e.t * 7); q.scale.set(s * z, z, 1); q2.scale.set(s * z * 0.8, z * 0.8, 1); q2.visible = e.t > 0.12; for (let i = 0; i < 3; i++) emit({ x: e.x - s * rand(0.1, 1), y: 1.2 + rand(-1.2, 1.2), z: rand(-0.3, 0.3), vx: -e.vx * 0.15, life: 0.3, s0: 0.1, s1: 0.02, str: 5 }, pick(LANKA)); };
    }
    case 'peak': {
      const rock: Geo[] = [], cone = (r: number, h: number, x: number, z: number, n: number) => { rock.push(paint(new THREE.ConeGeometry(r, h, n).translate(x, h / 2, z), 0x6a6a8c, M.stone, (y) => 0.7 + y * 0.12), paint(new THREE.ConeGeometry(r * 0.46, h * 0.42, n).translate(x, h * 0.81, z), 0xffffff, M.none)); };
      cone(1.35, 3.7, 0, -0.2, 7); cone(0.8, 2.3, -0.75, 0.15, 6); cone(0.75, 1.9, 0.8, 0.2, 6);
      const geo = mergeGeometries(rock), o = new THREE.Group(), mm = new THREE.Mesh(geo, celMaterial(0xffc890)); mm.castShadow = true; mm.layers.enable(REFLECT); o.add(mm, new THREE.Mesh(geo, inkMaterial(0.016))); g.add(o);
      const ring = glsl(`void main(){ ${RAD} float w=smoothstep(.07,.0,abs(r-.92))+smoothstep(.05,0.,abs(r-(1.-t)*.92))+step(.86,cos(a*3.))*smoothstep(.9,.2,r)*.5+.12*step(r,.92); gl_FragColor=vec4(vec3(1.,.62,.2)*w*k,1.); }`, {}), q = plane(RAVAN.half * 2, RAVAN.half * 2, ring, true);
      return (e) => { const up = e.t - RAVAN.rise, k = up < 0 ? 0 : Math.min(1, up / 0.1), out = ease((up - 0.36) / 0.28); o.visible = up >= 0; o.position.y = -3.8 * (1 - k + out); ring.uniforms.t.value = Math.min(1, e.t / RAVAN.rise); ring.uniforms.k.value = up < 0 ? 1.2 : 0; q.visible = up < 0;
        if (up < 0) emit({ x: e.x + rand(-1.4, 1.4), y: 0.05, z: rand(-0.6, 0.6), vy: rand(1, 3), g: 8, life: 0.35, s0: 0.12, s1: 0.04, add: 0 }, 0xd8c8a8); else if (up < 0.2) for (let i = 0; i < 6; i++) emit({ x: e.x + rand(-1.5, 1.5), y: rand(0, 1), z: rand(-0.4, 0.8), vx: rand(-5, 5), vy: rand(4, 11), g: 20, life: 0.6, s0: 0.24, s1: 0.08, add: 0 }, pick([0x8a8aa8, 0xffffff, 0x5a5a78])); };
    }
    case 'quake': {
      // slabs of the floor rise where the wave passes, on both sides of his foot
      const slab: Geo[] = []; for (let i = 0; i < 5; i++) slab.push(paint(new THREE.ConeGeometry(0.24 - i * 0.02, 0.75 - Math.abs(i - 2) * 0.12, 5).translate(0, 0.32, 0).rotateZ((i - 2) * 0.16).translate((i % 2) * 0.14, 0, (i - 2) * 0.42), i % 2 ? 0x8a4030 : 0xb8703a, M.stone));
      const geo = mergeGeometries(slab), sides = [-1, 1].map((s) => { const o = new THREE.Group(), m = new THREE.Mesh(geo, celMaterial(0xffc060)); m.castShadow = true; o.add(m, new THREE.Mesh(geo, inkMaterial(0.013))); o.scale.x = s; g.add(o); return { o, s }; });
      const glow = glsl(`uniform float r0; void main(){ ${RAD} float d=abs(r-r0); float w=smoothstep(.055,0.,d)*1.3+smoothstep(.2,0.,r0-r)*step(r,r0)*.5; gl_FragColor=vec4(mix(vec3(1.,.25,.06),vec3(1.,.85,.4),smoothstep(.03,0.,d))*w*k*step(r,1.),1.); }`, { r0: { value: 0 } }), q = plane(GIANT.reach * 2.1, GIANT.reach * 2.1, glow, true);
      return (e) => { const r = e.t * GIANT.speed, out = Math.min(1, (e.life - e.t) * 5); q.scale.z = 0.4; glow.uniforms.r0.value = r / (GIANT.reach * 1.05); glow.uniforms.k.value = out * 1.2;
        for (const { o, s } of sides) { o.position.set(s * r, -0.12 + 0.1 * Math.sin(e.t * 40), 0.1); o.scale.y = out * (0.8 + 0.25 * Math.sin(e.t * 31)); o.visible = Math.abs(e.x + s * r) < 11; if (o.visible) for (let i = 0; i < 2; i++) emit({ x: e.x + s * r, y: 0.1, z: rand(-0.8, 0.8), vx: s * rand(0, 4), vy: rand(2, 6), g: 16, life: 0.45, s0: 0.2, s1: 0.06, add: 0 }, pick([0xd8a878, 0x8a4a34, 0xffb050])); } };
    }
    case 'maya': {
      // heat haze: three copies of a doorway that will not agree on where they are
      const m = glsl(`void main(){ vec2 p=u*2.-1.; float q=0.; vec3 c=vec3(0.); for(int i=0;i<3;i++){ float f=float(i)-1.; vec2 s=p; s.x+=f*.16*sin(t*5.+f)+.09*sin(p.y*13.-t*15.+f*2.); float d=abs(length(s*vec2(1.15,.8))-.62); float w=smoothstep(.09,.0,d)+smoothstep(.5,0.,length(s))*.22*(.5+.5*sin(s.y*34.+t*11.)); c+=(i==0?vec3(1.,.35,.2):i==1?vec3(1.,.85,.4):vec3(.65,.3,1.))*w; } gl_FragColor=vec4(c*k,1.); }`, {}), q = plane(2.3, 2.9, m); q.position.y = 1.2;
      return (e, c) => { m.uniforms.t.value = c; m.uniforms.k.value = 1; for (let i = 0; i < 2; i++) emit({ x: e.x - Math.sign(e.vx) * rand(0, 1), y: rand(0.3, 2.1), z: rand(-0.3, 0.3), vx: -e.vx * 0.1, vy: rand(-0.3, 1), life: 0.4, s0: 0.3, s1: 0.03 }, pick([0xffc23a, 0xb070ff, 0xff6a4a])); };
    }
    case 'heads': {
      const tex = headTex(), heads = Array.from({ length: RAVAN.heads }, (_, i) => { const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), q = plane(1.05, 1.31, mat), a = Math.PI * (0.02 + 0.96 * (i / (RAVAN.heads - 1))); q.position.set(-Math.cos(a) * 3.1, 1.15 + Math.sin(a) * 2.7, -0.9); q.renderOrder = 4; return { q, mat, a }; });
      const waves = glsl(`uniform float hit; void main(){ ${RAD} float q=0.; for(int i=0;i<10;i++){ float b=3.1416*(.02+.96*float(i)/9.); vec2 s=vec2(-cos(b),sin(b))*.86; float d=length(p-s); q+=smoothstep(.6,1.,cos(d*38.-t*26.))*step(float(i),hit-.5)*.22*smoothstep(1.3,.1,d); } gl_FragColor=vec4(mix(vec3(1.,.25,.12),vec3(1.,.93,.65),min(1.,q*.6))*q*k,1.); }`, { hit: { value: 0 } }), wq = plane(7.2, 7.2, waves); wq.position.set(0, 1.15, -1);
      const tg = glsl(`void main(){ ${RAD} float q=smoothstep(.03,0.,abs(r-.94))+smoothstep(.02,0.,abs(r-.8))*step(.4,fract(a*1.5915+t))+smoothstep(.9,.0,r)*.14; gl_FragColor=vec4(vec3(1.,.4,.18)*q*k,1.); }`, {}); plane(8.8, 8.8, tg, true);
      return (e, c) => {
        const on = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 4), since = e.hits ? e.t - (0.45 + (e.hits - 1) * 0.085) : 9;
        heads.forEach((h, i) => { const lit = i < e.hits, now = i === e.hits - 1 ? Math.max(0, 1 - since * 7) : 0; h.mat.opacity = on * ease(e.t * 9 - i * 0.28) * (lit ? 1 : 0.5); h.q.scale.setScalar(1 + now * 0.5 + 0.03 * Math.sin(c * 6 + i)); });
        waves.uniforms.hit.value = e.hits; waves.uniforms.t.value = tg.uniforms.t.value = c; waves.uniforms.k.value = tg.uniforms.k.value = on;
        if (since < 0.05) { const h = heads[Math.max(0, e.hits - 1)].q.position; for (let i = 0; i < 7; i++) { const k = i / 7; emit({ x: e.x + h.x * (1 - k), y: h.y + (1.15 - h.y) * k, z: 0, vx: -h.x * 4, vy: (1.15 - h.y) * 4, life: 0.25, s0: 0.24, str: 5 }, pick(LANKA)); } }
      };
    }
    default: return null;
  }
}

/** loose glowing cubes, the matter the AI is made of; also scenery in Lanka */
export const dataCube = (s: number, x: number, y: number, z: number, c: number, turn = 0) => box(s, s, s, x, y, z, c, 0, turn);
