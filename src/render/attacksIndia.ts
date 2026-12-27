import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Entity, EntityKind } from '../sim/types';
import { BEES, OM, PENUMBRA, SINE_SPAN, UMBRA } from '../sim/tuning';
import type { Emit, Glsl, Tick } from './attacks';
import { ball, bar, box, canvasTex, cyl, paint, ring, type Geo } from './kit';
import { REFLECT } from './mirror';
import { MAT as M } from './textures';
import { celMaterial, inkMaterial } from './toon';

/* Effects of Aryabhata, Bhaskaracharya, Sushruta and Patanjali. Same rules as attacks.ts: read the entity, never change it. */
export const STAR = [0xffffff, 0xc8d8ff, 0x7a96ff, 0xffd060], SAFFRON = [0xffffff, 0xffe3a0, 0xffa53a, 0xf0506a], LEAF = [0xffffff, 0xdcffdc, 0x84e8a4, 0x36b070], LOTUS = [0xffffff, 0xfff0c0, 0xffc44a, 0xff8c2a];
const rand = (a: number, b: number) => a + Math.random() * (b - a), pick = (a: readonly number[]) => a[(Math.random() * a.length) | 0], ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const RAD = 'vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x);';
/** painted over the scene instead of added to it, so shadows can darken */
const OVER = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
export const DEVA = '"Tiro Devanagari Sanskrit", "Nirmala UI", "Noto Serif Devanagari", serif';

const solid = (g: Geo[], rim: number, ink = 0.012) => { const geo = mergeGeometries(g), m = new THREE.Mesh(geo, celMaterial(rim)), o = new THREE.Group(); m.castShadow = m.receiveShadow = true; m.layers.enable(REFLECT); o.add(m, new THREE.Mesh(geo, inkMaterial(ink))); return o; };
/** many small copies of one thing in two draw calls */
function swarm(g: Geo[], n: number, rim: number, ink: number) {
  const geo = mergeGeometries(g), a = new THREE.InstancedMesh(geo, celMaterial(rim), n), b = new THREE.InstancedMesh(geo, inkMaterial(ink), n), o = new THREE.Group(), d = new THREE.Object3D();
  b.instanceMatrix = a.instanceMatrix; a.instanceMatrix.setUsage(THREE.DynamicDrawUsage); a.frustumCulled = b.frustumCulled = false; a.castShadow = true; o.add(a, b);
  return { o, d, set: (i: number) => { d.updateMatrix(); a.setMatrixAt(i, d.matrix); }, done: () => { a.instanceMatrix.needsUpdate = true; } };
}
/** a glowing line of script, drawn once */
function script(text: string, color: string, size = 190, w = 512, h = 512): THREE.CanvasTexture {
  return canvasTex(w, h, (c) => { c.font = `400 ${size}px ${DEVA}`; while (c.measureText(text).width > w * 0.9 && size > 20) c.font = `400 ${(size -= 6)}px ${DEVA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = color; c.shadowBlur = 40; c.fillStyle = color; c.fillText(text, w / 2, h / 2); c.shadowBlur = 12; c.fillStyle = '#fffbea'; c.fillText(text, w / 2, h / 2); });
}
const sign = (t: THREE.Texture, w: number, h: number) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })); return s; };

/* shapes shared with the cutscenes */
/** Bhaskara's wheel: curved spokes, each partly filled with mercury */
export function wheelGeo(R: number): Geo[] {
  const G: Geo[] = [ring(R, R * 0.09, 0, 0, 0, 0x9a4a24, M.wood, 32), ring(R * 1.06, R * 0.035, 0, 0, 0, 0xe6ac3c, M.metal, 32), paint(new THREE.CylinderGeometry(R * 0.2, R * 0.2, R * 0.3, 14).rotateX(Math.PI / 2), 0xe6ac3c, M.metal), paint(new THREE.CylinderGeometry(R * 0.08, R * 0.08, R * 0.38, 10).rotateX(Math.PI / 2), 0x7a3a20, M.metal)];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, at = (t: number): [number, number, number] => { const q = a + t * 0.95, r = R * (0.16 + t * 0.8); return [Math.cos(q) * r, Math.sin(q) * r, 0]; };
    for (let k = 0; k < 4; k++) { const hg = Math.sin(a) < 0 ? k >= 2 : k < 2; G.push(bar(at(k / 4), at((k + 1) / 4), R * (hg ? 0.062 : 0.045), hg ? 0xd4dee8 : 0xb8642e, hg ? M.metal : M.wood, 7)); }
  }
  return G;
}
export function beeGeo(): Geo[] {
  const wing = (s: number) => paint(new THREE.SphereGeometry(0.11, 8, 5).scale(0.7, 0.12, 1.25).rotateX(-0.5 * s).translate(0.01, 0.12, 0.12 * s), 0xe8f6ff);
  return [paint(new THREE.SphereGeometry(0.13, 10, 8).scale(1.35, 1, 1), 0xffc22a, M.none), ...[-0.07, 0.03, 0.12].map((x) => paint(new THREE.TorusGeometry(0.118 - Math.abs(x - 0.02) * 0.22, 0.021, 5, 12).rotateY(Math.PI / 2).translate(x, 0, 0), 0x2a1a20)), ball(0.085, -0.19, 0.01, 0, 0x2a1a20, 0, 8), wing(1), wing(-1)];
}
/** probe, hook, forceps, blade: the shapes the Sushruta Samhita names after animals and leaves */
export function toolGeo(): Geo[] {
  const st = 0xd4dee8; return [cyl(0.018, 0.026, 0.62, 0, 0, 0, st, M.metal, 6), paint(new THREE.SphereGeometry(0.06, 8, 6).scale(0.75, 2, 0.28).translate(0, 0.4, 0), st, M.metal), ring(0.05, 0.016, 0, -0.35, 0, 0xe6ac3c, M.metal, 10), ball(0.034, 0, -0.14, 0, 0xe6ac3c, M.metal, 6)];
}
/** the great wheel of the pi problem: hub, diameter and a rim of many short straight sides */
export function circleGeo(R: number): Geo[] {
  const G: Geo[] = [ring(R, R * 0.07, 0, 0, 0, 0xe6ac3c, M.metal, 64), ring(R * 0.86, R * 0.025, 0, 0, 0, 0x5a78e8, M.metal, 48), paint(new THREE.CylinderGeometry(R * 0.13, R * 0.13, R * 0.24, 18).rotateX(Math.PI / 2), 0xffd970, M.metal), box(R * 2, R * 0.07, R * 0.09, 0, 0, 0, 0x5a78e8, M.metal)];
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; G.push(bar([Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88, 0], [Math.cos(a) * R * (i % 6 ? 0.78 : 0.62), Math.sin(a) * R * (i % 6 ? 0.78 : 0.62), 0], R * 0.018, 0xfff0c0, M.metal, 5)); }
  return G;
}

export function buildIndian(kind: EntityKind, g: THREE.Group, emit: Emit, glsl: Glsl): Tick | null {
  const plane = (w: number, h: number, m: THREE.Material, flat = false) => { const q = new THREE.Mesh(flat ? new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(w, h), m); if (flat) q.position.y = 0.035; g.add(q); return q; };
  const tk = (m: THREE.ShaderMaterial, t: number, k: number) => { m.uniforms.t.value = t; m.uniforms.k.value = k; };
  const trail = (e: Entity, hue: readonly number[], n = 2, s = 0.35) => { for (let i = 0; i < n; i++) emit({ x: e.x - Math.sign(e.vx) * rand(0.1, 0.9), y: e.y + rand(-0.35, 0.35), z: rand(-0.3, 0.3), vx: -e.vx * 0.12, vy: rand(-0.6, 0.6), life: rand(0.18, 0.4), s0: s, s1: 0.03 }, pick(hue)); };
  const target = (R: number, color: number) => { const m = glsl(`uniform vec3 c; void main(){ ${RAD} float w=smoothstep(.07,.0,abs(r-.92))+smoothstep(.05,0.,abs(r-(1.-t)*.92))*.9+smoothstep(.95,.2,r)*.12+step(.8,sin(a*8.))*smoothstep(.1,0.,abs(r-.78))*.7; gl_FragColor=vec4(c*w*k,1.);}`, { c: { value: new THREE.Color(color) } }), q = plane(R * 2, R * 2, m, true); return (u: number, on = 1) => { tk(m, Math.min(1, u), on); q.visible = on > 0; }; };

  switch (kind) {
    /* ------------------------------------------------ Aryabhata */
    case 'sine': {
      const arrow = solid([bar([-0.95, 0, 0], [0.6, 0, 0], 0.035, 0x8a4a28, M.wood), paint(new THREE.ConeGeometry(0.13, 0.42, 4).rotateZ(-Math.PI / 2).translate(0.78, 0, 0), 0xffd060, M.metal), box(0.34, 0.22, 0.02, -0.85, 0, 0, 0x5a78e8), box(0.34, 0.02, 0.22, -0.85, 0, 0, 0xfff0c0)], 0xc8d8ff); g.add(arrow);
      const m = glsl('void main(){ float x=u.x, y=u.y*2.-1.; float w=sin(x*18.85-t*22.)*.62*x; float q=smoothstep(.13,.02,abs(y-w))*x+smoothstep(.09,.0,abs(y))*.25*x+step(.86,fract(x*9.))*step(min(0.,w),y)*step(y,max(0.,w))*.5; gl_FragColor=vec4(mix(vec3(.3,.42,1.),vec3(1.,.86,.45),k*k)*q*(.45+k),1.);}', {}), q = plane(4.4, 1.5, m), h = glsl(`void main(){ ${RAD} gl_FragColor=vec4(vec3(1.,.8,.35)*(smoothstep(1.,0.,r)*.7+smoothstep(.06,0.,abs(r-.7)))*k,1.);}`, {}), hq = plane(1.7, 1.7, h);
      return (e, c) => { const d = Math.sign(e.vx), s = Math.sin(Math.min(1, (e.t * Math.abs(e.vx)) / SINE_SPAN) * Math.PI); arrow.position.y = q.position.y = hq.position.y = e.y; arrow.scale.set(d * (1 + s * 0.35), 1 + s * 0.35, 1 + s * 0.35); arrow.rotation.x = c * 14; q.scale.x = d * Math.min(1, e.t * 5); q.position.x = -d * 2 * Math.min(1, e.t * 5); hq.position.x = d * 0.6; tk(m, c, s); tk(h, c, s); trail(e, STAR, 1 + Math.round(s * 3), 0.2 + s * 0.35); };
    }
    case 'eclipse': {
      const P = (PENUMBRA * 2).toFixed(2), f = glsl(`void main(){ ${RAD} float R=r*${P}*.5; float um=smoothstep(${(UMBRA + 0.05).toFixed(2)},${(UMBRA - 0.05).toFixed(2)},R), pe=smoothstep(${PENUMBRA.toFixed(2)},${(PENUMBRA - 0.12).toFixed(2)},R); float al=(pe*.38+um*.5)*k; float rim=smoothstep(.09,0.,abs(R-${UMBRA.toFixed(2)}))+smoothstep(.07,0.,abs(R-${(PENUMBRA - 0.08).toFixed(2)}))*(.55+.45*step(.5,fract(a*5.))); gl_FragColor=vec4(vec3(.03,.02,.12)*al+vec3(1.,.72,.25)*rim*k,al);}`, {}, OVER), fq = plane(PENUMBRA * 2, PENUMBRA * 2, f, true); fq.position.y = 0.04;
      const sun = glsl(`uniform float m; void main(){ ${RAD} float d=length(p-vec2(m,0.)); float moon=smoothstep(.405,.395,d); float disc=smoothstep(.41,.4,r); float cor=pow(max(0.,1.-r),2.2)*(1.+.6*sin(a*7.+t)*sin(a*11.-t*.6)); float full=smoothstep(.35,0.,abs(m)); vec3 c=vec3(1.,.86,.42)*disc*(1.-moon)*1.3+mix(vec3(1.,.6,.2),vec3(.85,.9,1.),full)*cor*(1.-moon)*(1.-disc*.6)*(1.+full*1.2); float al=(moon*.96*step(r,.95)+disc*(1.-moon))*k; gl_FragColor=vec4(c*k+vec3(.03,.02,.1)*moon*k,al);}`, { m: { value: 1 } }, OVER), sq = plane(4.6, 4.6, sun); sq.position.set(0, 4.7, -1.6);
      const cone = glsl('void main(){ float e=1.-abs(u.x*2.-1.); float al=smoothstep(0.,.5,e)*(.25+.45*(1.-u.y))*k; gl_FragColor=vec4(vec3(.03,.02,.14)*al,al);}', {}, OVER), cq = new THREE.Mesh(new THREE.CylinderGeometry(0.75, UMBRA, 4.5, 24, 1, true).translate(0, 2.25, 0), cone); g.add(cq);
      return (e, c) => { const s = ease(e.t / 0.8), out = e.t > 0.95 ? Math.max(0, 1 - (e.t - 0.95) * 4) : 1; sun.uniforms.m.value = -0.95 * (1 - s); tk(sun, c, Math.min(1, e.t * 5) * out); tk(f, c, Math.min(1, e.t * 3) * out); tk(cone, c, s * s * out); if (e.spent && out > 0.6) for (let i = 0; i < 4; i++) { const a = rand(0, 6.28); emit({ x: e.x + Math.cos(a) * 0.5, y: rand(0.2, 2), z: Math.sin(a) * 0.5, vx: Math.cos(a) * 7, vy: rand(0, 5), life: 0.4, s0: 0.35, s1: 0.03 }, pick(STAR)); } };
    }
    case 'spin': {
      // star trails, turning about a still point
      const m = glsl(`void main(){ ${RAD} float q=0.; for(int i=0;i<6;i++){ float R=.2+float(i)*.135, s=hh(vec2(float(i),3.)); float an=fract((a/6.2832)+s+t*.9); q+=smoothstep(.03,.0,abs(r-R))*smoothstep(0.,.55,an)*step(an,.62)*1.2; } q+=smoothstep(.09,.03,r)*1.6; gl_FragColor=vec4(mix(vec3(.45,.6,1.),vec3(1.,.9,.6),step(.6,fract(r*3.7)))*q*k,1.);}`, {}), q = plane(2.7, 2.7, m); q.position.y = 1.15;
      return (e, c) => { q.scale.x = Math.sign(e.vx); tk(m, c, 1.25); trail(e, STAR); };
    }
    case 'circle': {
      const R = 1.75, w = solid(circleGeo(R), 0xc8d8ff, 0.016); g.add(w); w.position.y = R + 0.05;
      const m = glsl(`void main(){ ${RAD} float q=smoothstep(.05,0.,abs(r-.8))*(.6+.4*step(.5,fract(a*20.-t*6.)))+smoothstep(1.,.55,r)*.28; gl_FragColor=vec4(vec3(.55,.68,1.)*q*k,1.);}`, {}), q = plane(R * 2.7, R * 2.7, m); q.position.set(0, R, -0.2); const tx = sign(script('π', '#7a96ff', 300), 1.6, 1.6); tx.position.set(0, R, 0.45); g.add(tx);
      return (e, c) => { w.rotation.z = -e.x / R; tk(m, c, 1); const d = Math.sign(e.vx); for (let i = 0; i < 5; i++) emit({ x: e.x - d * rand(0, 1.6), y: rand(0.03, 0.3), z: rand(-0.5, 0.5), vx: -d * rand(4, 13), vy: rand(1, 7), g: 13, life: rand(0.25, 0.5), s0: 0.15, s1: 0.04, str: 5, shape: 2 }, pick(STAR)); };
    }

    /* ------------------------------------------------ Bhaskaracharya */
    case 'wheel': {
      const R = 0.82, w = solid(wheelGeo(R), 0xffc070, 0.012); g.add(w); w.position.y = R + 0.03;
      const m = glsl(`void main(){ ${RAD} float q=smoothstep(.25,.0,abs(r-.72))*(.3+.7*smoothstep(.3,1.,fract(a*.4775-t*3.))); gl_FragColor=vec4(vec3(1.,.55,.2)*q*k,1.);}`, {}), q = plane(R * 2.9, R * 2.9, m); q.position.set(0, R, -0.12);
      return (e, c) => { const d = Math.sign(e.vx), v = Math.min(1, Math.abs(e.vx) / 19); w.rotation.z = -e.x / R; q.scale.x = d; tk(m, c, v); if (Math.random() < v) for (let i = 0; i < 2; i++) emit({ x: e.x - d * 0.4, y: 0.08, z: rand(-0.2, 0.2), vx: -d * rand(3, 9) * v, vy: rand(1, 5) * v, g: 13, life: 0.35, s0: 0.13, str: 5, shape: 2 }, pick(SAFFRON)); };
    }
    case 'pull': {
      const m = glsl(`void main(){ ${RAD} float q=smoothstep(.12,0.,abs(fract(r*3.6+t*1.8)-.5))*smoothstep(1.,.75,r)*smoothstep(.0,.3,r); float ar=step(abs(sin(a*4.)),.16*(1.4-r))*smoothstep(1.,.4,r); gl_FragColor=vec4((vec3(1.,.5,.16)*q+vec3(1.,.85,.45)*ar*.6)*k,1.);}`, {}), f = plane(4, 4, m, true);
      const s = glsl('void main(){ float x=u.x*16., i=floor(x), h=hh(vec2(i,1.)); float y=fract(u.y*.8+t*(1.6+h)+h*7.); float q=smoothstep(.5,.0,abs(fract(x)-.5))*smoothstep(.55,1.,1.-y)*step(.35,h); gl_FragColor=vec4(mix(vec3(1.,.45,.15),vec3(1.,.95,.7),1.-u.y)*q*k*smoothstep(1.,.5,u.y),1.);}', {}), col = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.7, 4.2, 28, 1, true).translate(0, 2.1, 0), s); g.add(col);
      const stones = [0, 1, 2, 3, 4, 5].map((i) => { const o = solid([paint(new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.05), 0xb8804e, M.stone)], 0xffc070, 0.008); g.add(o); return o; }), tg = target(1.9, 0xff9a3a);
      return (e, c) => { const u = e.t / 0.8, k = Math.min(1, e.t * 5) * (e.spent ? Math.max(0, 1 - (e.t - 0.8) * 4) : 1); tk(m, c, k); tk(s, c, k * 0.9); f.visible = col.visible = k > 0.01; tg(u, e.spent ? 0 : 1);
        stones.forEach((o, i) => { const a = i * 1.047 + 0.4, y = e.spent ? 0.14 : 3.6 * (1 - Math.min(1, u) ** 3) + 0.14; o.position.set(Math.cos(a) * 1.25, y, Math.sin(a) * 0.8); o.rotation.set(c * 2 + i, c * 3, 0); o.scale.setScalar(Math.max(0.01, k)); }); };
    }
    case 'cycle': {
      const m = glsl(`void main(){ ${RAD} float q=0.; for(int i=0;i<2;i++){ float R=.82-float(i)*.3, dr=i==0?1.:-1.; float an=fract(a*dr/6.2832+t*1.1+float(i)*.3); q+=smoothstep(.07,.02,abs(r-R))*smoothstep(.06,.12,an)*step(an,.95); float hd=abs(r-R); q+=step(hd,(an)*1.9)*step(an,.09)*step(hd,.15)*1.2; } gl_FragColor=vec4(mix(vec3(1.,.42,.35),vec3(1.,.85,.45),step(.65,r))*q*k,1.);}`, {}), q = plane(2.5, 2.5, m); q.position.y = 1.15;
      return (e, c) => { q.scale.x = Math.sign(e.vx); tk(m, c, 1.2); trail(e, SAFFRON); };
    }
    case 'bees': {
      const N = 15, b = swarm(beeGeo(), N, 0xffe0a0, 0.008); g.add(b.o); const tg = target(3.2, 0xffb03a), lotus = solid([...Array(8)].flatMap((_, i) => [paint(new THREE.SphereGeometry(0.36, 8, 6).scale(0.45, 0.16, 1).translate(0, 0, 0.42).rotateX(-0.45).rotateY((i / 8) * 6.283).translate(0, 0.16, 0), i % 2 ? 0xff9ac0 : 0xffc8dc)]).concat(ball(0.16, 0, 0.24, 0, 0xffd040, 0, 10)), 0xffe0f0, 0.008); lotus.scale.setScalar(1.5); g.add(lotus);
      const group = (i: number) => { let q = 0; for (; i >= BEES[q]; q++) i -= BEES[q]; return q; };
      return (e, c) => {
        const born = ease(e.t / 0.35), gone = e.t > 1.5 ? Math.max(0.01, 1 - (e.t - 1.5) * 4) : 1;
        for (let i = 0; i < N; i++) {
          const q = group(i), at = 0.5 + q * 0.28, dive = ease((e.t - at + 0.16) / 0.16), away = Math.max(0, e.t - at) * 7, a = i * 2.4 + c * (3 + (i % 4)), R = 2.6 + Math.sin(i * 1.7) * 0.7, x = Math.cos(a) * R * (1 - dive) + Math.cos(i * 2.4) * away, y = (2.9 + Math.sin(c * 6 + i) * 0.4 + Math.cos(i * 3.1) * 0.6) * (1 - dive) + 1.2 * dive + Math.abs(Math.sin(i * 2.4)) * away, z = Math.sin(a) * R * 0.4 * (1 - dive) + 0.3;
          b.d.position.set(x, y, z); b.d.rotation.set(Math.sin(c * 40 + i) * 0.2, -a - Math.PI / 2, Math.sin(c * 9 + i) * 0.3); b.d.scale.setScalar(Math.max(0.01, born * gone * 1.55)); b.set(i);
          if (dive > 0.2 && dive < 1) emit({ x: e.x + x, y, z, life: 0.2, s0: 0.3, s1: 0.03 }, pick(SAFFRON));
        }
        b.done(); lotus.position.y = 0; lotus.scale.setScalar(1.5 * born * gone); lotus.rotation.y = c * 0.5; tg((e.t - 0.22) / 0.28 - Math.max(0, e.hits - 0), e.hits < BEES.length ? 1 : 0);
      };
    }

    /* ------------------------------------------------ Sushruta */
    case 'needle': {
      const n = solid([paint(new THREE.TorusGeometry(0.62, 0.045, 7, 20, 2.3).rotateZ(0.42), 0xd4dee8, M.metal), paint(new THREE.ConeGeometry(0.048, 0.26, 7).rotateZ(Math.PI + 0.42).translate(0.6, 0.12, 0), 0xffffff, M.metal), ring(0.075, 0.022, -0.6, 0.22, 0, 0xe6ac3c, M.metal, 10)], 0xc8ffd8); g.add(n);
      const m = glsl('void main(){ float y=u.y*2.-1., w=sin(u.x*30.-t*16.)*.2*sin(u.x*3.1416)*k; gl_FragColor=vec4(mix(vec3(.3,1.,.55),vec3(1.),.6)*(smoothstep(.1,.02,abs(y-w))*1.3+smoothstep(.6,0.,abs(y-w))*.25),1.);}', {}), q = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8).translate(-0.5, 0, 0), m); g.add(q); let from = 0;
      return (e, c) => { if (e.t < 0.03) from = e.x - Math.sign(e.vx || 1) * 0.5; const L = e.x - from; n.position.y = e.y + 0.1; if (!e.spent) { n.scale.x = Math.sign(e.vx || 1); n.rotation.z = -Math.sign(e.vx || 1) * (0.9 + Math.sin(c * 30) * 0.15); } q.position.y = e.y + 0.1; q.scale.x = Math.abs(L) < 0.05 ? 0.05 : L; tk(m, c, e.spent ? 0.15 : 1); if (!e.spent) trail(e, LEAF, 2, 0.24); };
    }
    case 'smoke': {
      const pot = solid([cyl(0.3, 0.16, 0.22, 0, 0.3, 0, 0xb8642e, M.metal, 14), cyl(0.12, 0.26, 0.2, 0, 0.1, 0, 0xb8642e, M.metal, 14), ring(0.3, 0.035, 0, 0, 0, 0xe6ac3c, M.metal, 16).rotateX(Math.PI / 2).translate(0, 0.42, 0), ball(0.14, 0, 0.42, 0, 0xff7a2a, 0, 8)], 0xc8ffd8, 0.01); g.add(pot);
      const m = glsl(`void main(){ ${RAD} float n1=ns(p*3.+vec2(t*.5,-t*.35)), n2=ns(p*6.-vec2(t*.6,t*.2)); float q=smoothstep(1.,.45,r+n1*.35)*step(.42,n1*.6+n2*.4); float al=(q*.5+smoothstep(.06,0.,abs(r-.93))*.8)*k; gl_FragColor=vec4(mix(vec3(.5,.85,.62),vec3(.95,1.,.92),n2)*al,al*.8);}`, {}, OVER); plane(3.95, 3.95, m, true);
      return (e, c) => { const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 3); tk(m, c, k); pot.scale.setScalar(Math.max(0.01, k)); if (Math.random() < 0.55) { const a = rand(0, 6.28), R = rand(0, 1.5) * k; emit({ x: e.x + Math.cos(a) * R, y: rand(0.3, 0.9), z: Math.sin(a) * R * 0.6 - 0.2, vx: rand(-0.5, 0.5), vy: rand(0.7, 1.7), life: rand(0.7, 1.2), s0: rand(0.3, 0.5), s1: rand(0.7, 1.15), add: 0.25, shape: 0, a: 0.42 }, pick([0xe8ffe8, 0xc8f0d0, 0xa8e0b8])); } if (Math.random() < 0.3) emit({ x: e.x + rand(-1.4, 1.4), y: rand(0.2, 1.2), vy: rand(0.8, 1.6), life: 0.7, s0: 0.12, s1: 0.02 }, pick(LEAF)); };
    }
    case 'marma': {
      const m = glsl(`void main(){ ${RAD} float q=smoothstep(.05,.01,abs(r-.88))*step(.2,fract(a*1.91+t*1.4)); for(int i=0;i<7;i++){ float an=float(i)*.8976+t*1.5; vec2 c=i==6?vec2(0.):vec2(cos(an),sin(an))*(.42+.12*sin(t*7.+float(i))); float d=length(p-c); q+=smoothstep(.13,.03,d)*1.3+smoothstep(.02,0.,abs(d-.17))*.6; } gl_FragColor=vec4(mix(vec3(.25,1.,.5),vec3(1.),smoothstep(.5,1.4,q)*.7)*q*k,1.);}`, {}), q = plane(2.3, 2.3, m); q.position.y = 1.15;
      return (e, c) => { tk(m, c, 1.2); trail(e, LEAF); };
    }
    case 'kit': {
      const N = 121, b = swarm(toolGeo(), N, 0xc8ffd8, 0.006); g.add(b.o); const tg = target(3.2, 0x84e8a4), m = glsl(`void main(){ ${RAD} float q=smoothstep(.04,0.,abs(r-.9))+smoothstep(.02,0.,abs(r-.8))*.6+step(.93,sin(a*21.+t))*smoothstep(.1,0.,abs(r-.7)); gl_FragColor=vec4(vec3(.4,1.,.6)*q*k,1.);}`, {}), q = plane(7, 7, m, true);
      return (e, c) => {
        const s = ease(e.t / 0.3), at = hitTime, u = Math.min(1, Math.max(0, (e.t - at + 0.2) / 0.2)), gone = e.t > at + 0.25 ? Math.max(0.01, 1 - (e.t - at - 0.25) * 5) : 1;
        for (let i = 0; i < N; i++) { const row = i < 101 ? (i % 3) : 3, a = i * 2.39996 + c * (row % 2 ? -1.6 : 1.3), R = (row === 3 ? 1.1 : 1.9 + row * 0.55) * (1 - u * 0.78), y = (4.3 + row * 0.42 + Math.sin(i * 1.3 + c * 3) * 0.12) * (1 - u) + (0.5 + (i % 9) * 0.16) * u; b.d.position.set(Math.cos(a) * R, y, Math.sin(a) * R * 0.5); b.d.rotation.set(0, -a, Math.PI + Math.cos(a) * 0.35 * (1 - u)); b.d.scale.setScalar(Math.max(0.01, s * gone * (row === 3 ? 1.25 : 0.95))); b.set(i); }
        b.done(); tk(m, c, s * gone); q.visible = true; tg(e.t / at, e.spent || e.t > at ? 0 : 1); if (u > 0 && gone > 0.9) for (let i = 0; i < 6; i++) emit({ x: e.x + rand(-1, 1), y: rand(0.5, 3), vy: -9, life: 0.2, s0: 0.12, str: 7, shape: 2 }, pick(LEAF));
      };
    }

    /* ------------------------------------------------ Patanjali */
    case 'breath': {
      const m = glsl('void main(){ vec2 p=u*2.-1.; float q=0.; for(int i=0;i<4;i++){ float o=float(i)*.36, c=p.x-(.72-o)+p.y*p.y*(.55+o*.3); q+=smoothstep(.1,.0,abs(c))*smoothstep(1.,.55,abs(p.y))*(1.-float(i)*.2); } q+=smoothstep(.55,.7,ns(vec2(p.x*3.+t*9.,p.y*9.)))*smoothstep(1.,.2,length(p))*.5; gl_FragColor=vec4(mix(vec3(1.,.6,.2),vec3(1.,.97,.85),q*.5)*q*k,1.);}', {}), q = plane(2.8, 2.1, m);
      return (e, c) => { const d = Math.sign(e.vx), s = 0.8 + e.amp * 0.26; q.position.set(-d * 0.35, e.y, 0); q.scale.set(d * s, s, 1); tk(m, c, 0.95 + e.amp * 0.12); trail(e, LOTUS, 2 + Math.round(e.amp), 0.26 + e.amp * 0.07); };
    }
    case 'om': {
      const wall = glsl('void main(){ float q=smoothstep(1.,0.,u.y)*.75+smoothstep(.1,0.,abs(u.y-.86))*.7+step(.78,sin(u.x*150.+t*5.))*(1.-u.y)*.35; gl_FragColor=vec4(mix(vec3(1.,.5,.14),vec3(1.,.93,.65),1.-u.y)*q*k,1.);}', {}), hoops = [0, 1, 2].map(() => { const h = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.95, 48, 1, true).translate(0, 0.475, 0), wall.clone()); g.add(h); return h; }), s = sign(script('ॐ', '#ff9a2a', 330), 2.1, 2.1); s.position.set(0, 1.55, -0.9); g.add(s);
      return (e, c) => { hoops.forEach((h, i) => { const R = (e.t - i * OM.gap) * OM.speed, m = h.material as THREE.ShaderMaterial; h.visible = R > 0.1 && R < OM.reach; h.scale.set(Math.max(0.1, R), 1, Math.max(0.1, R * 0.8)); tk(m, c, 1.15 * (1 - (R / OM.reach) ** 3 * 0.8)); }); const k = Math.min(1, e.t * 8) * Math.min(1, (e.life - e.t) * 4); (s.material as THREE.MeshBasicMaterial).opacity = k; s.scale.setScalar(1 + e.t * 0.35); if (Math.random() < 0.6) { const a = rand(0, 6.28); emit({ x: e.x + Math.cos(a) * 1.2, y: rand(0.4, 2.4), vy: 1.4, life: 0.6, s0: 0.2, s1: 0.02 }, pick(LOTUS)); } };
    }
    case 'nirodha': {
      // a restless line that settles into a straight one
      const m = glsl(`void main(){ ${RAD} float A=.45*k*(1.-r*r); float w=(sin(p.x*9.-t*17.)+sin(p.x*17.+t*13.)*.5)*A; float q=smoothstep(.07,.01,abs(p.y-w))*step(r,.84)*1.4+smoothstep(.05,.0,abs(r-.88)); float s=abs(sin(a*4.)); q+=smoothstep(.05,0.,abs(r-(.9+.09*s)))*.7; gl_FragColor=vec4(mix(vec3(1.,.62,.2),vec3(1.),.25)*q,1.);}`, {}), q = plane(2.4, 2.4, m); q.position.y = 1.15;
      return (e, c) => { tk(m, c, Math.max(0, 1 - e.t * 2.6)); trail(e, LOTUS); };
    }
    case 'limbs': {
      const m = glsl(`uniform float n8,fl; void main(){ ${RAD} float an=mod(a-1.5708,6.2832)/6.2832*8., i=floor(an), f=fract(an)-.5; float on=step(i,n8-.5), last=step(abs(i-(n8-1.)),.1); float R=.44+.46*sqrt(max(0.,1.-f*f*4.)); float pet=smoothstep(R+.01,R-.02,r)*smoothstep(.2,.24,r); float edge=smoothstep(.035,0.,abs(r-R))+smoothstep(.03,0.,abs(abs(f)-.5)*r)*step(r,R)*step(.22,r); vec3 c=mix(vec3(1.,.45,.12),vec3(1.,.86,.4),smoothstep(.2,.9,r)); float q=pet*(.08+on*.5+last*fl*1.2)+edge*(.35+on*.7)+smoothstep(.2,.1,r)*.8; gl_FragColor=vec4(c*q*k,1.);}`, { n8: { value: 0 }, fl: { value: 0 } }), q = plane(6.6, 6.6, m), fl = plane(7.6, 7.6, m, true); q.position.set(0, 2.2, -1.1);
      const s = sign(script('ॐ', '#ff9a2a', 330), 1.5, 1.5); s.position.set(0, 2.2, -1); g.add(s); const tg = target(3.2, 0xffc44a);
      return (e, c) => { const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 4), since = e.hits ? e.t - (0.45 + (e.hits - 1) * 0.1) : 9; m.uniforms.n8.value = e.hits; m.uniforms.fl.value = Math.max(0, 1 - since * 6); tk(m, c, k); q.rotation.z = fl.rotation.y = c * 0.1; (s.material as THREE.MeshBasicMaterial).opacity = k; tg(e.t / 0.45, e.hits ? 0 : 1); if (since < 0.05) for (let i = 0; i < 7; i++) { const a = rand(0, 6.28); emit({ x: e.x + Math.cos(a) * 0.4, y: 1.2 + Math.sin(a) * 0.4, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, life: 0.35, s0: 0.17, str: 6, shape: 2 }, pick(LOTUS)); } };
    }
    default: return null;
  }
}
/** when the instruments land, see the 'kit' case in Fight.stepEntities */
const hitTime = 0.6;
