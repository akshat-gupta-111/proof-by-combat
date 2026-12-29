import * as THREE from 'three';
import type { Entity, EntityKind } from '../sim/types';
import { BURSTS, HORIZON, PAGES, TAXICAB } from '../sim/tuning';
import type { Emit, Glsl, Tick } from './attacks';
import { canvasTex } from './kit';

/* Effects of Stephen Hawking and Srinivasa Ramanujan. Same rules as attacks.ts: read the entity, never change it. */
export const HOLE = [0xffffff, 0xffc88a, 0xc58bff, 0x7a4dff], CHALK = [0xffffff, 0xffd0d8, 0xff6a8c, 0xffc45a];
const rand = (a: number, b: number) => a + Math.random() * (b - a), pick = (a: readonly number[]) => a[(Math.random() * a.length) | 0], ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const RAD = 'vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x);';
const OVER = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
/** a black hole: nothing inside, a thin bright ring, and a disc of light that bends over the top */
export const holeFrag = `void main(){ ${RAD} float R=.42, d=1.-smoothstep(R-.02,R,r); float rim=smoothstep(.045,0.,abs(r-R-.025))*1.5; vec2 q=vec2(p.x,p.y*4.6); float l=length(q), disc=smoothstep(.98,.6,l)*smoothstep(.44,.56,l)*(.55+.45*ns(vec2(atan(q.y,q.x)*3.-t*5.,l*9.))); float front=step(p.y,0.)*disc; float back=disc*step(0.,p.y)*(1.-d); float arc=smoothstep(.1,0.,abs(r-R-.09))*smoothstep(-.1,.35,abs(p.y))*(.5+.3*sin(a*6.+t*4.)); float glow=smoothstep(1.,.45,r)*.22*(1.-d); vec3 hot=mix(vec3(1.,.55,.25),vec3(1.,.95,.85),.5+.5*sin(a+1.6)); vec3 c=hot*(front*1.7+back*1.2+arc)+vec3(1.,.9,1.)*rim+vec3(.55,.3,1.)*glow; float solid=clamp(d*(1.-front),0.,1.); gl_FragColor=vec4(c*k,clamp(solid+rim*.6+front,0.,1.)*k); }`;
/** a glowing piece of handwriting in chalk */
export function chalk(text: string, color = '#ff8aa6', w = 512, h = 256, size = 170): THREE.CanvasTexture {
  return canvasTex(w, h, (c) => { const font = (s: number) => `italic 600 ${s}px "STIX Two Text", serif`; c.font = font(size); while (c.measureText(text).width > w * 0.88 && size > 18) c.font = font((size -= 6)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = color; c.shadowBlur = 34; c.fillStyle = color; c.fillText(text, w / 2, h / 2); c.shadowBlur = 10; c.fillStyle = '#fffaf2'; c.fillText(text, w / 2, h / 2); });
}
const sign = (t: THREE.Texture, w: number, h: number) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));

export function buildCosmic(kind: EntityKind, g: THREE.Group, emit: Emit, glsl: Glsl): Tick | null {
  const plane = (w: number, h: number, m: THREE.Material, flat = false) => { const q = new THREE.Mesh(flat ? new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(w, h), m); if (flat) q.position.y = 0.035; g.add(q); return q; };
  const tk = (m: THREE.ShaderMaterial, t: number, k: number) => { m.uniforms.t.value = t; m.uniforms.k.value = k; };
  const trail = (e: Entity, hue: readonly number[], n = 2, s = 0.35) => { for (let i = 0; i < n; i++) emit({ x: e.x - Math.sign(e.vx) * rand(0.1, 0.9), y: e.y + rand(-0.3, 0.3), z: rand(-0.3, 0.3), vx: -e.vx * 0.12, vy: rand(-0.6, 0.6), life: rand(0.18, 0.4), s0: s, s1: 0.03 }, pick(hue)); };
  /** a ring on the ground at a given radius: the whole warning, so it has to be exact */
  const rim = (color: number, dashes = 0) => { const m = glsl(`uniform vec3 c; void main(){ ${RAD} float q=smoothstep(.06,0.,abs(r-.94))*1.5${dashes ? `*(.35+.65*step(0.,sin(a*${dashes.toFixed(1)}+t*3.)))` : ''}+smoothstep(.98,.2,r)*step(r,.98)*.16; gl_FragColor=vec4(c*q*k,1.); }`, { c: { value: new THREE.Color(color) } }), q = plane(2, 2, m, true); return (R: number, k: number, c: number) => { q.visible = k > 0.01; q.scale.set(R / 0.94, 1, R / 0.94); tk(m, c, k); }; };

  switch (kind) {
    /* ------------------------------------------------ Hawking */
    case 'radiation': {
      // one of the pair escapes, the other one comes back: amp tells which
      const m = glsl('uniform vec3 c; void main(){ vec2 p=u*2.-1.; float d=length((p-vec2(.62,0.))*vec2(1.6,1.)); float core=smoothstep(.3,.06,d)*1.5, halo=smoothstep(.75,0.,d)*.6; float tail=smoothstep(.3*(p.x+1.)*.5+.02,0.,abs(p.y+.12*sin(p.x*9.-t*38.)))*smoothstep(-1.,.6,p.x)*step(p.x,.66); gl_FragColor=vec4(mix(c,vec3(1.),clamp(core,0.,1.))*(core+halo+tail)*k,1.); }', { c: { value: new THREE.Color() } }), q = plane(2.6, 1.3, m), out = new THREE.Color(1, 0.62, 0.25), back = new THREE.Color(0.6, 0.35, 1);
      return (e, c) => { q.visible = e.delay <= 0; q.position.y = e.y; q.scale.x = Math.sign(e.vx); m.uniforms.c.value = e.amp > 0 ? out : back; tk(m, c, 1); if (q.visible) trail(e, e.amp > 0 ? [0xffffff, 0xffc88a, 0xff9a4a] : [0xffffff, 0xc58bff, 0x7a4dff], 2, 0.26); };
    }
    case 'horizon': {
      const m = glsl(holeFrag, {}, OVER), q = plane(1, 1, m), edge = rim(0xc58bff), end = rim(0xff7a4a, 24); q.renderOrder = 3; q.position.z = -0.25;
      const fall = glsl(`void main(){ ${RAD} float s=smoothstep(.1,.9,r)*smoothstep(1.,.85,r); float w=step(.5,fract(a*1.9099+log(r+.05)*2.2+t*2.6)); gl_FragColor=vec4(mix(vec3(.45,.2,1.),vec3(1.,.7,.4),1.-r)*w*s*k*.5,1.); }`, {}), fq = plane(2, 2, fall, true);
      return (e, c) => {
        const on = e.t > HORIZON.warn, gone = e.spent ? Math.max(0, 1 - (e.t - HORIZON.strike) * 5) : 1, R = e.amp;
        q.position.y = 1.35; q.scale.setScalar(Math.max(0.01, (0.7 + R * 1.05) * ease(e.t / 0.2) * (e.spent ? 1 + (1 - gone) * 0.5 : 1))); tk(m, c, gone);
        edge(R, gone, c); end(HORIZON.max, e.spent ? 0 : 0.55 * ease(e.t / 0.2), c); fq.scale.setScalar(R); fq.visible = on && gone > 0; tk(fall, c, gone);
        if (on && !e.spent) for (let i = 0; i < 2; i++) { const a = rand(0, 6.28); emit({ x: e.x + Math.cos(a) * R, y: 0.3 + rand(0, 2), z: Math.sin(a) * R * 0.6, vx: -Math.cos(a) * R * 3, vz: -Math.sin(a) * R * 2, life: 0.3, s0: 0.2, s1: 0.03 }, pick(HOLE)); }
      };
    }
    case 'drag': {
      const m = glsl(`void main(){ ${RAD} float s=a+log(r+.04)*2.6; float arm=smoothstep(.55,.95,sin(s*3.+t*22.)); float q=arm*smoothstep(1.,.35,r)*smoothstep(.12,.3,r)+smoothstep(.05,0.,abs(r-.2))*1.3; gl_FragColor=vec4(mix(vec3(1.,.8,.55),vec3(.6,.35,1.),r*1.2)*q*k,1.); }`, {}), q = plane(2.7, 2.7, m), core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshBasicMaterial({ color: 0x05030c, fog: false })); g.add(core);
      return (e, c) => { q.position.y = core.position.y = e.y; q.scale.x = Math.sign(e.vx); tk(m, c, 1); trail(e, HOLE, 2, 0.3); };
    }
    case 'evaporate': {
      const m = glsl(holeFrag, {}, OVER), q = plane(1, 1, m), warn = rim(0xff7a4a, 30); q.renderOrder = 3;
      const b = glsl(`void main(){ ${RAD} float w=smoothstep(.14,0.,abs(r-t))*(1.-t)*1.7, ray=step(.35,sin(a*16.+t*3.))*smoothstep(t+.05,t*.3,r)*(1.-t); gl_FragColor=vec4(mix(vec3(.65,.4,1.),vec3(1.,.93,.8),1.-r)*(w+ray*.8)*k,1.); }`, {}), bq = plane(9, 9, b);
      return (e, c) => {
        const n = e.hits, last = n >= BURSTS.length, since = n ? e.t - BURSTS[n - 1][0] : 9, size = [2.9, 2.4, 1.85, 1.3, 0.8, 0][n];
        q.visible = !last; q.position.y = bq.position.y = 3.1 - n * 0.28; q.scale.setScalar(Math.max(0.01, size * ease(e.t / 0.3) * (1 + 0.04 * Math.sin(c * (20 + n * 14))))); tk(m, c * (1 + n * 0.5), 1);
        const u = since / (last ? 0.34 : 0.26); bq.visible = u < 1; bq.scale.setScalar(0.45 + n * 0.14); tk(b, Math.min(1, u), 1); warn(4.4, last ? 0 : Math.min(1, e.t * 5) * 0.8, c);
        const heat = 1 + n; if (!last) for (let i = 0; i < heat; i++) { const a = rand(0, 6.28), v = 3 + n * 2.4; emit({ x: e.x + Math.cos(a) * size * 0.3, y: q.position.y + Math.sin(a) * size * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4, s0: 0.16, s1: 0.02 }, pick(HOLE)); }
        if (since < 0.05) for (let i = 0; i < 6 + n * 3; i++) { const a = rand(0, 6.28), v = rand(4, 9 + n * 2); emit({ x: e.x, y: q.position.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 5, life: 0.5, s0: 0.24, s1: 0.03, str: 4 }, pick(HOLE)); }
      };
    }
    /* ------------------------------------------------ Ramanujan */
    case 'series': {
      const T = ['1/2', '1/4', '1/8', '1/16'].map((s) => chalk(s, '#ff7a98', 256, 160, 118)), s = sign(T[0], 1, 0.62); g.add(s);
      const m = glsl('void main(){ vec2 p=u*2.-1.; float e=smoothstep(1.,.2,abs(p.y))*smoothstep(-1.,.8,p.x); float w=smoothstep(.12,0.,abs(abs(p.y)-.6*(p.x*.5+.5))); gl_FragColor=vec4(mix(vec3(1.,.35,.5),vec3(1.,.9,.7),w)*(w*1.2+e*.35)*k,1.); }', {}), q = plane(2, 1, m);
      return (e, c) => { const i = Math.round(-Math.log2(e.amp)) - 1, z = [1.75, 1.35, 1.05, 0.85][i] ?? 0.8, d = Math.sign(e.vx); (s.material as THREE.MeshBasicMaterial).map = T[i] ?? T[3]; g.visible = e.delay <= 0; s.scale.setScalar(z); s.position.set(0, e.y, 0.05); q.scale.set(d * z, z, 1); q.position.set(-d * z * 0.55, e.y, 0); tk(m, c, 0.9); if (g.visible) trail(e, CHALK, 1, 0.12 + z * 0.1); };
    }
    case 'taxicab': {
      const inner = rim(0xffc45a, 18), outer = rim(0xff6a8c, 40), a = sign(chalk('1³ + 12³', '#ffc45a'), 2, 1), b = sign(chalk('9³ + 10³', '#ff6a8c'), 2, 1), n = sign(chalk('1729', '#ffe0a0', 512, 256, 210), 2.6, 1.3); g.add(a, b, n);
      const up = glsl('uniform float way; void main(){ float s=mix(1.-abs(u.x*2.-1.)*.9,1.,way); float w=smoothstep(1.,.2,u.y/s)*(.55+.45*step(.5,fract(u.x*9.+t*2.))); gl_FragColor=vec4(mix(vec3(1.,.4,.55),vec3(1.,.85,.5),1.-way)*w*k,1.); }', { way: { value: 0 } });
      const column = (R: number) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 3.4, 40, 1, true).translate(0, 1.7, 0), up.clone()); g.add(q); return q; }, c1 = column(TAXICAB.inner * 0.94), c2 = column((TAXICAB.inner + TAXICAB.outer) / 2); (c2.material as THREE.ShaderMaterial).uniforms.way.value = 1; const op = (s: THREE.Mesh, k: number) => { (s.material as THREE.MeshBasicMaterial).opacity = k; s.visible = k > 0.01; };
      return (e, c) => {
        const one = Math.max(0, 1 - (e.t - TAXICAB.first) * 4.5), two = Math.max(0, 1 - (e.t - TAXICAB.second) * 4.5), A = e.t < TAXICAB.first, B = e.t < TAXICAB.second;
        inner(TAXICAB.inner, A ? 0.6 + 0.6 * (e.t / TAXICAB.first) : one * 0.7, c); outer(TAXICAB.outer, B ? 0.3 + (A ? 0 : 0.8) : two * 0.7, c);
        const u1 = c1.material as THREE.ShaderMaterial, u2 = c2.material as THREE.ShaderMaterial; c1.visible = !A && one > 0; c2.visible = !B && two > 0; tk(u1, c, one * 1.2); tk(u2, c, two * 1.1);
        op(a, A ? ease(e.t / 0.2) : one); a.position.set(-1.5, 2.9, -0.4); op(b, B ? ease((e.t - 0.25) / 0.2) : two); b.position.set(1.5, 2.9, -0.4); op(n, B ? 0 : two); n.position.set(0, 3.3 + (1 - two) * 0.5, -0.3);
        if (!A && one > 0.8) for (let i = 0; i < 5; i++) emit({ x: e.x + rand(-1, 1) * TAXICAB.inner, y: 0.2, vy: rand(6, 12), g: 12, life: 0.4, s0: 0.16, str: 4 }, pick([0xffffff, 0xffc45a]));
        if (!B && two > 0.8) for (let i = 0; i < 6; i++) { const q = rand(0, 6.28); emit({ x: e.x + Math.cos(q) * 1.9, y: 0.2, z: Math.sin(q) * 1.2, vy: rand(6, 12), g: 12, life: 0.4, s0: 0.16, str: 4 }, pick(CHALK)); }
      };
    }
    case 'fraction': {
      // squares inside squares, each 0.618 of the last: the picture of 1 / (1 + 1 / (1 + …))
      const m = glsl('void main(){ vec2 p=u*2.-1.; float q=0., s=.92; float an=t*3.; for(int i=0;i<7;i++){ float c=cos(an), n=sin(an); vec2 z=mat2(c,-n,n,c)*p; float d=max(abs(z.x),abs(z.y)); q+=smoothstep(.045,0.,abs(d-s*.7))*(1.1-float(i)*.08); s*=.618; an+=.9; } float l=length(p); gl_FragColor=vec4(mix(vec3(1.,.45,.6),vec3(1.,.9,.6),1.-l)*(q+smoothstep(.8,0.,l)*.3)*k,1.); }', {}), q = plane(2.5, 2.5, m);
      return (e, c) => { q.position.y = e.y; q.scale.x = Math.sign(e.vx); tk(m, c, 1); trail(e, CHALK, 2, 0.24); };
    }
    case 'pages': {
      const page = (i: number) => canvasTex(256, 340, (c) => {
        c.fillStyle = '#f6e9c8'; c.fillRect(0, 0, 256, 340); c.strokeStyle = '#d8b98a'; c.lineWidth = 6; c.strokeRect(3, 3, 250, 334); c.fillStyle = '#4a2a4a'; c.textAlign = 'left'; c.font = 'italic 600 25px "STIX Two Text", serif';
        const L = ['f(q) = 1 + q/(1+q)²', '+ q⁴/(1+q)²(1+q²)² …', 'φ(q) = 1 + q/(1+q²)', 'ψ(q) = q/(1−q) + …', '1/π = (2√2/9801) Σ …', 'p(5n+4) ≡ 0 (mod 5)', 'τ(2) = −24, τ(3) = 252', '√(1+2√(1+3√…)) = 3']; for (let k = 0; k < 7; k++) c.fillText(L[(k + i * 3) % L.length], 16, 48 + k * 42, 226);
      });
      const all = PAGES.map((k, i) => { const z = 0.75 + Math.sqrt(k) * 1.35, q = new THREE.Mesh(new THREE.PlaneGeometry(z, z * 1.33, 6, 1), new THREE.MeshBasicMaterial({ map: page(i), side: THREE.DoubleSide, fog: false })); const p = q.geometry.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, 0.12 * Math.sin((p.getX(j) / z) * 5)); g.add(q); return q; });
      const names = ['1/2', '1/4', '1/8', '1/16', '1/16'].map((s, i) => { const q = sign(chalk(s, '#ff7a98', 256, 160, 118), 2.2 - i * 0.25, 1.37 - i * 0.16); g.add(q); return q; }), warn = rim(0xff6a8c, 30);
      const m = glsl(`void main(){ ${RAD} float w=step(.45,fract(a*2.8648+r*3.-t*1.6))*smoothstep(1.,.3,r)*smoothstep(.1,.4,r); gl_FragColor=vec4(mix(vec3(1.,.8,.5),vec3(1.,.3,.5),r)*w*.55*k,1.); }`, {}), q = plane(8, 8, m); q.position.set(0, 2.2, -1.5);
      return (e, c) => {
        tk(m, c, Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 4)); warn(4.4, e.hits < PAGES.length ? Math.min(1, e.t * 5) * 0.8 : 0, c);
        all.forEach((o, i) => { const hit = 0.45 + i * 0.2, u = Math.min(1, Math.max(0, (e.t - hit + 0.3) / 0.3)), s = i % 2 ? 1 : -1, wait = c * 2.4 + i * 1.26; o.visible = e.t < hit + 0.1; o.position.set((s * 2.4 + Math.cos(wait) * 0.7) * (1 - u), 3.7 + Math.sin(wait) * 0.5 - u * u * 2.5, 0.35); o.rotation.set(u * 1.1, Math.sin(wait) * 0.6 * (1 - u), s * (0.3 + u * 0.5)); o.scale.setScalar(Math.max(0.01, ease(e.t / 0.3)));
          const n = names[i], v = e.t - hit; n.visible = v > 0 && v < 0.5; n.position.set(s * 0.7, 2 + v * 2.4, 0.6); (n.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - v * 2); if (v > 0 && v < 0.05) for (let k = 0; k < 12 - i * 2; k++) emit({ x: e.x + rand(-0.4, 0.4), y: 1.4, vx: rand(-6, 6), vy: rand(0, 7), g: 8, life: 0.45, s0: 0.2, s1: 0.03, str: 3 }, pick(CHALK)); });
        emit({ x: e.x + rand(-3, 3), y: rand(1, 5), vy: rand(-1, 1), life: 0.5, s0: 0.14, s1: 0.02 }, pick(CHALK));
      };
    }
  }
  return null;
}
