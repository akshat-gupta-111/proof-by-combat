import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Entity, EntityKind } from '../sim/types';
import { SEARCH, VERBOX } from '../sim/tuning';
import type { Emit, Glsl, Tick } from './attacks';
import { box, canvasTex, paint, ring, type Geo } from './kit';
import { REFLECT } from './mirror';
import { MAT as M } from './textures';
import { celMaterial, inkMaterial } from './toon';

/* Gupta Ji's effects. Same rules as attacks.ts: read the entity, never change it. */
export const BLUE = [0xffffff, 0xa8e8ff, 0x3aa8ff, 0x2a62ff], VERB = [0xffffff, 0xffd8a0, 0xffa030, 0xff7a00];
const rand = (a: number, b: number) => a + Math.random() * (b - a), pick = (a: readonly number[]) => a[(Math.random() * a.length) | 0], ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const solid = (g: Geo[], rim: number, ink = 0.012) => { const geo = mergeGeometries(g), m = new THREE.Mesh(geo, celMaterial(rim)), o = new THREE.Group(); m.castShadow = m.receiveShadow = true; m.layers.enable(REFLECT); o.add(m, new THREE.Mesh(geo, inkMaterial(ink))); return o; };
export const MONO = '700 60px ui-monospace, "SF Mono", Menlo, Consolas, monospace';

const CHIP = (s: number, x = 0, y = 0, z = 0): Geo[] => { const G = [box(s, s, s * 0.22, x, y, z, 0x1c2436, M.iron), box(s * 0.62, s * 0.62, s * 0.26, x, y, z, 0x39485f, M.iron)]; for (let i = 0; i < 5; i++) { const q = (i - 2) * s * 0.18; G.push(box(s * 0.07, s * 1.3, s * 0.08, x + q, y, z, 0xe8c060, M.metal), box(s * 1.3, s * 0.07, s * 0.08, x, y + q, z, 0xe8c060, M.metal)); } return G; };

/** the four wings of the Verbox mark, as an insect that can fly. `flap` folds them, 0…1 */
export function butterfly(size: number): { o: THREE.Group; flap: (k: number) => void } {
  const o = new THREE.Group(), up = new THREE.Shape(), low = new THREE.Shape(), S = size;
  up.moveTo(0.06 * S, 0.02 * S); up.bezierCurveTo(-0.02 * S, 0.14 * S, 0.06 * S, 0.2 * S, 0.12 * S, 0.27 * S); up.lineTo(0.5 * S, 0.88 * S); up.bezierCurveTo(0.55 * S, 0.95 * S, 0.62 * S, 0.98 * S, 0.72 * S, 0.97 * S); up.bezierCurveTo(0.82 * S, 0.6 * S, 0.83 * S, 0.4 * S, 0.76 * S, 0.26 * S); up.bezierCurveTo(0.66 * S, 0.08 * S, 0.34 * S, 0.02 * S, 0.06 * S, 0.02 * S);
  low.moveTo(0.05 * S, -0.03 * S); low.bezierCurveTo(-0.02 * S, -0.12 * S, 0, -0.18 * S, 0.06 * S, -0.26 * S); low.bezierCurveTo(0.16 * S, -0.38 * S, 0.28 * S, -0.5 * S, 0.37 * S, -0.53 * S); low.bezierCurveTo(0.43 * S, -0.4 * S, 0.44 * S, -0.26 * S, 0.36 * S, -0.16 * S); low.bezierCurveTo(0.28 * S, -0.07 * S, 0.16 * S, -0.03 * S, 0.05 * S, -0.03 * S);
  const geo = mergeGeometries([up, low].map((s) => { const g = new THREE.ShapeGeometry(s, 8); g.deleteAttribute('uv'); return g; })), fill = new THREE.MeshBasicMaterial({ color: 0xff8000, side: THREE.DoubleSide, fog: false }), halo = new THREE.MeshBasicMaterial({ color: 0xffb050, side: THREE.DoubleSide, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const wings = [1, -1].map((s) => { const w = new THREE.Group(), a = new THREE.Mesh(geo, fill), b = new THREE.Mesh(geo, halo); b.scale.setScalar(1.16); b.position.z = -0.01; w.add(a, b); w.scale.x = s; o.add(w); return w; });
  return { o, flap: (k) => wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * k * 1.25; }) };
}

export function buildGupta(kind: EntityKind, g: THREE.Group, emit: Emit, glsl: Glsl): Tick | null {
  const flat = (w: number, h: number, m: THREE.Material) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), m); q.position.y = 0.036; g.add(q); return q; };
  switch (kind) {
    case 'chips': {
      // one, two or four chips in formation, trailing circuit light
      const at: [number, number][][] = [[[0, 0]], [[0, 0.3], [0, -0.3]], [[0.1, 0.36], [-0.1, 0.12], [0.1, -0.12], [-0.1, -0.36]]], sets = at.map((ps, i) => { const s = solid(ps.flatMap(([x, y]) => CHIP(i === 2 ? 0.34 : 0.4, x, y * 1.35, 0)), 0x8fd8ff, 0.01); g.add(s); return s; });
      const tail = glsl('uniform float rows; void main(){ float y=abs(fract(u.y*rows)-.5)*2.; float w=smoothstep(.34,.0,y)*(.55+.45*step(.35,fract(u.x*7.+t*9.))); gl_FragColor=vec4(mix(vec3(.12,.4,1.),vec3(.75,.95,1.),smoothstep(.2,0.,y))*w*pow(u.x,1.6)*k*1.5,1.); }', { rows: { value: 1 } }), tq = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3).translate(-1.35, 0, 0), tail); g.add(tq);
      return (e, clock) => {
        const i = e.amp >= 4 ? 2 : e.amp >= 2 ? 1 : 0, s = Math.sign(e.vx) || 1; sets.forEach((q, j) => { q.visible = i === j; q.position.y = e.y; q.rotation.set(0, Math.sin(clock * 9) * 0.5 + s * 0.5, clock * -s * 5 * (i ? 0 : 1)); });
        tq.position.y = e.y; tq.scale.set(s, i ? 1.1 : 0.45, 1); tail.uniforms.rows.value = [1, 2, 4][i]; tail.uniforms.t.value = clock; tail.uniforms.k.value = 1;
        for (let k = 0; k <= i; k++) emit({ x: e.x - s * rand(0.2, 1.1), y: e.y + rand(-0.4, 0.4), z: rand(-0.2, 0.3), vx: -e.vx * 0.1, life: rand(0.15, 0.35), s0: 0.24, s1: 0.03, str: 3 }, pick(BLUE));
      };
    }
    case 'search': {
      const zone = glsl('uniform float w; void main(){ float x=(u.x-.5)*w, e=min(u.x,1.-u.x)*w, y=min(u.y,1.-u.y); float b=smoothstep(.09,.02,e)+smoothstep(.05,.02,y)*.8; float s=smoothstep(.12,0.,abs(fract(x*.5-t*1.6)-.5))*.25; float c=step(.93,fract(x*2.))+step(.93,fract(u.y*8.)); gl_FragColor=vec4(mix(vec3(.1,.45,1.),vec3(.8,.97,1.),b)*(b*1.3+s+c*.14+.1)*k,1.); }', { w: { value: 1 } }), zq = flat(1, 2.2, zone);
      const wall = glsl('uniform float w; void main(){ float e=min(u.x,1.-u.x)*w; float b=smoothstep(.1,.0,e); gl_FragColor=vec4(vec3(.25,.65,1.)*(b*1.4+.06+.12*step(.5,fract(u.y*9.-t*2.)))*pow(1.-u.y,1.3)*k,1.); }', { w: { value: 1 } }), wq = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.6).translate(0, 1.3, 0), wall); wq.position.z = -0.6; g.add(wq);
      const pillar = glsl('void main(){ float c=1.-abs(u.x*2.-1.); float n=ns(vec2(u.x*9.,u.y*5.-t*8.)); gl_FragColor=vec4(mix(vec3(.1,.4,1.),vec3(1.),smoothstep(.45,1.,c*n+c*.4))*smoothstep(0.,.35,c)*(1.-u.y)*k*1.8,1.); }', {}), pq = new THREE.Mesh(new THREE.PlaneGeometry(1, 5.2).translate(0, 2.6, 0), pillar); g.add(pq); let lo = -8, hi = 8;
      return (e, clock) => {
        if (e.t < 0.05) { lo = -8; hi = 8; } lo += (e.ox - lo) * 0.35; hi += (e.amp - hi) * 0.35; const w = Math.max(0.3, hi - lo), x = (lo + hi) / 2 - e.x, on = e.t < SEARCH.strike ? 1 : 0;
        zq.position.x = wq.position.x = pq.position.x = x; zq.scale.x = wq.scale.x = w; pq.scale.x = w * 1.1; for (const m of [zone, wall]) { m.uniforms.w.value = w; m.uniforms.t.value = clock; m.uniforms.k.value = on * (e.hits === 3 ? 1.1 + 0.6 * Math.sin(clock * 40) : 0.9); }
        zq.visible = wq.visible = on > 0; pq.visible = on === 0; pillar.uniforms.t.value = clock; pillar.uniforms.k.value = Math.max(0, 1 - (e.t - SEARCH.strike) / (e.life - SEARCH.strike));
        if (!on) for (let i = 0; i < 3; i++) emit({ x: e.x + rand(-w / 2, w / 2), y: rand(0, 0.5), z: rand(-0.4, 0.4), vy: rand(5, 13), life: 0.4, s0: 0.2, s1: 0.03, str: 5 }, pick(BLUE));
      };
    }
    case 'loop': {
      const tex = canvasTex(1024, 128, (c) => { c.font = MONO.replace('60', '74'); c.textBaseline = 'middle'; c.fillStyle = '#9fe4ff'; c.fillText('while (true) { }  ', 10, 66); }); tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = 2;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.34, 32, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      const arrow = solid([ring(0.86, 0.05, 0, 0, 0, 0x4ab8ff, M.metal, 22, 2.5), ring(0.86, 0.05, 0, 0, 0, 0x4ab8ff, M.metal, 22, 2.5).rotateZ(Math.PI), ...[0, Math.PI].map((r) => paint(new THREE.ConeGeometry(0.17, 0.34, 8).translate(0.86, 0.12, 0).rotateZ(2.5 + r), 0xd8f4ff, M.metal))], 0xffffff, 0.01); g.add(band, arrow);
      return (e, clock) => { const run = e.vx !== 0; tex.offset.x = -clock * 1.4; band.position.y = arrow.position.y = e.y; band.rotation.set(run ? 0.35 : 0.1 * Math.sin(clock * 7), 0, 0); band.visible = !run; arrow.rotation.set(run ? 0 : Math.PI / 2, 0, -clock * 13); const s = run ? 0.72 : 1 + 0.08 * Math.sin(clock * 18); arrow.scale.setScalar(s); band.scale.setScalar(s);
        emit({ x: e.x + rand(-0.7, 0.7), y: e.y + rand(-0.7, 0.7), z: rand(-0.5, 0.5), vx: -e.vx * 0.15, life: 0.3, s0: 0.2, s1: 0.02 }, pick(BLUE)); };
    }
    case 'verbox': {
      const b = butterfly(0.62); g.add(b.o);
      const shield = glsl('void main(){ float f=pow(1.-abs(dot(n,v)),2.2); vec2 h=u*vec2(26.,15.); h.x+=step(1.,mod(h.y,2.))*.5; vec2 q=abs(fract(h)-.5); float c=smoothstep(.42,.49,max(q.x,q.y)); gl_FragColor=vec4(vec3(1.,.55,.12)*(f*.95+c*.22*(.35+f))*k,1.); }', {}), bub = new THREE.Mesh(new THREE.SphereGeometry(1.16, 28, 20), shield); g.add(bub);
      const base = flat(3, 3, glsl('void main(){ vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x); float q=smoothstep(.03,0.,abs(r-.84))+smoothstep(.02,0.,abs(r-.7))*step(.4,fract(a*3.8197+t*.6)); gl_FragColor=vec4(vec3(1.,.55,.1)*q*k,1.); }', {}));
      return (e: Entity, clock) => {
        const next = e.hits < VERBOX.dives ? e.amp : 99, warn = ease(1 - (next - e.t) / VERBOX.warn), dive = ease(1 - (next - e.t) / 0.25), left = e.life - e.t, on = Math.min(1, e.t * 5) * (left < 0.8 ? 0.55 + 0.45 * Math.sin(clock * 34) : 1), own = e.ox - e.x, a = clock * 2.6;
        bub.position.set(own, e.y - 0.55, 0); base.position.x = own; shield.uniforms.k.value = on; const bm = base.material as THREE.ShaderMaterial; bm.uniforms.t.value = clock; bm.uniforms.k.value = on;
        b.o.position.set(Math.cos(a) * 1.05 * (1 - dive), e.y + (0.35 + warn * 0.55) * (1 - dive) - dive * 0.35 + Math.sin(clock * 5) * 0.12, Math.sin(a) * 0.7 * (1 - dive) + 0.35); b.o.rotation.set(-0.35 + dive * 0.6, Math.sin(a) * 0.5, Math.cos(a) * 0.25); b.flap(0.5 + 0.5 * Math.sin(clock * (warn > 0 ? 60 : 24))); b.o.scale.setScalar(1 + warn * 0.7);
        for (let i = 0; i < (warn > 0 ? 4 : 1); i++) emit({ x: e.x + b.o.position.x + rand(-0.2, 0.2), y: b.o.position.y + rand(-0.2, 0.2), z: b.o.position.z, vy: rand(-0.6, 0.2), life: rand(0.3, 0.6), s0: 0.16, s1: 0.02 }, pick(VERB));
      };
    }
    default: return null;
  }
}
