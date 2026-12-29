import * as THREE from 'three';
import { kumbakonam, party } from './venuesCosmos';
import { goldenLanka } from './venuesRavan';
import type { FighterId } from '../sim/types';
import { ball, bar, box, canvasTex, cyl, paint, ring, type Geo } from './kit';
import { lattice, MAT, rng } from './textures';
import { hermitage, kusumapura, ujjain, varanasi } from './venuesIndia';
import { throneRoom } from './venuesGupta';

export type Sky = 'day' | 'sunset' | 'night' | 'azure' | 'radium' | 'storm' | 'cosmos';
/** A venue is plain data plus a few animated extras; Arena merges and lights it. */
export interface Venue {
  name: string; place: string;
  /** fixed sky, or null to use whichever skies the player has unlocked */
  sky: Sky | null;
  /** static, shadow-casting and self-lit geometry */
  S: Geo[]; C: Geo[]; E: Geo[];
  floor: (c: CanvasRenderingContext2D, S: number) => void; repeat: [number, number]; far: number;
  /** ground plane beyond the floor: height, distance offset and colour (null = follow the sky's sea) */
  beyond: { y: number; z: number; color: number | null } | null;
  hills: boolean; clouds: boolean;
  props: { crate: number; trunk: number; rubble: number; apples: boolean };
  extras: THREE.Object3D[];
  tick?: (clock: number, timeLeft: number) => void;
  /** petals, embers or snow in the air; `fall` is metres per second, negative rises */
  air?: { colors: number[]; fall: number; size: number };
  /** how far the whole world gently rolls, in radians */
  sway?: number;
}

/* ---------------- floors ---------------- */
type Ctx = CanvasRenderingContext2D;
/** hand-painted grime and light on top of any floor pattern */
export function weather(c: Ctx, S: number, seed: number, cracks: number, ink = 'rgba(48,26,34,.7)'): void {
  const im = c.getImageData(0, 0, S, S), d = im.data, big = lattice(18, seed), fine = lattice(256, seed + 2), rr = rng(seed + 5);
  for (let i = 0; i < S * S; i++) { const u = (i % S) / S, w = Math.floor(i / S) / S, k = 0.86 + big(u, w) * 0.2 + (fine(u, w) - 0.5) * 0.16; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; }
  c.putImageData(im, 0, 0); c.strokeStyle = ink;
  for (let i = 0; i < cracks; i++) { let x = 80 + rr() * (S - 160), y = 80 + rr() * (S - 160); for (let k = 0; k < 5; k++) { c.lineWidth = 2.6 - k * 0.45; c.beginPath(); c.moveTo(x, y); x += rr() * 44 - 22; y += rr() * 44 - 22; c.lineTo(x, y); c.stroke(); } }
}
type RGB = [number, number, number];
export function slabs(o: { grout: string; a: RGB; b: RGB; alt: (x: number, y: number) => boolean; seed: number; n?: number; stagger?: boolean; cracks?: number }) {
  return (c: Ctx, S: number) => {
    const rr = rng(o.seed), n = o.n ?? 4, Q = S / n; c.fillStyle = o.grout; c.fillRect(0, 0, S, S);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = rr() * 26 - 13, base = (o.alt(x, y) ? o.b : o.a).map((k) => k + v), ox = (x * Q + (o.stagger === false ? 0 : (y % 2) * (Q / 2))) % S;
      for (const dx of [0, -S]) {
        const X = ox + dx, Y = y * Q; if (X + Q < 0) continue;
        c.save(); c.beginPath(); c.rect(X + 4, Y + 4, Q - 8, Q - 8); c.clip(); c.fillStyle = `rgb(${base})`; c.fillRect(X, Y, Q, Q);
        const vr = rng(100 + x + y * n + o.seed); for (let k = 0; k < 7; k++) { let px = vr() * Q, py = vr() * Q; c.strokeStyle = vr() < 0.6 ? 'rgba(255,248,230,.28)' : 'rgba(90,58,60,.22)'; c.lineWidth = 1 + vr() * 3; c.beginPath(); c.moveTo(X + px, Y + py); for (let q = 0; q < 7; q++) { px += vr() * 60 - 18; py += vr() * 52 - 26; c.lineTo(X + px, Y + py); } c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(X + 4, Y + 4, Q, 5); c.fillRect(X + 4, Y + 4, 4, Q); c.fillStyle = 'rgba(60,34,44,.3)'; c.fillRect(X, Y + Q - 10, Q, 6); c.fillRect(X + Q - 9, Y, 5, Q); c.restore();
      }
    }
    weather(c, S, o.seed + 24, o.cracks ?? 22);
  };
}
export function planks(o: { gap: string; tone: RGB; vary: number; rows: number; seed: number; nails: string }) {
  return (c: Ctx, S: number) => {
    const rr = rng(o.seed), H = S / o.rows; c.fillStyle = o.gap; c.fillRect(0, 0, S, S);
    for (let y = 0; y < o.rows; y++) { let x = -rr() * 300; while (x < S) { const w = 340 + rr() * 280, v = (rr() - 0.5) * o.vary; c.fillStyle = `rgb(${o.tone.map((k) => k + v)})`; c.fillRect(x + 2, y * H + 2, w - 4, H - 4); c.strokeStyle = 'rgba(50,26,20,.22)'; for (let g = 0; g < 5; g++) { c.lineWidth = 1 + rr() * 1.6; const gy = y * H + H * (0.15 + rr() * 0.7); c.beginPath(); c.moveTo(x + 6, gy); c.bezierCurveTo(x + w * 0.3, gy + rr() * 10 - 5, x + w * 0.6, gy + rr() * 10 - 5, x + w - 8, gy); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + 2, y * H + 2, w - 4, 3); c.fillStyle = o.nails; for (const q of [12, w - 14]) for (const r of [0.28, 0.72]) { c.beginPath(); c.arc(x + q, y * H + H * r, 3.2, 0, 7); c.fill(); } x += w; } }
    weather(c, S, o.seed + 9, 8);
  };
}

const TEAL = 0x1d6a63, TEAL_D = 0x124b4c, GOLD = 0xd9a441, STONE = 0xe8d6ae, STONE_D = 0xc4a97c, WOOD = 0x8a4b2c, INK = 0x2a1c2c;
const M = MAT;
const glow = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide, fog: false });
/** jagged electric arc, animated in the shader */
export const boltMaterial = (color: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 }, c: { value: new THREE.Color(color) }, seed: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float t,k,seed; uniform vec3 c; varying vec2 u; float h(float x){return fract(sin(x*127.1)*43758.5);} float n(float x,float s){float i=floor(x);return mix(h(i+s*13.7),h(i+1.+s*13.7),fract(x));}
    float line(float s,float w){ float e=min(1.,min(u.x,1.-u.x)*7.); float y=(n(u.x*7.,s)-.5)*1.1+(n(u.x*19.,s+3.)-.5)*.5; return smoothstep(w,0.,abs((u.y*2.-1.)-y*e)); }
    void main(){ float s=floor(t*16.)+seed; float a=line(s,.09)+line(s+.5,.05)*.7*step(.4,h(s)); float g=line(s,.55)*.35; gl_FragColor=vec4((vec3(1.)*a+c*(g+a*.4))*k,1.); }`,
});

/* ---------------- the eight home grounds ---------------- */
function tree(S: Geo[], x: number, z: number, h: number, seed: number, fruit: boolean): void {
  const r = rng(seed); S.push(cyl(0.16, 0.34, h * 0.62, x, h * 0.31, z, 0x6b4030, M.wood, 8), bar([x, h * 0.45, z], [x + 0.9, h * 0.75, z + 0.2], 0.1, 0x6b4030, M.wood), bar([x, h * 0.42, z], [x - 0.8, h * 0.72, z - 0.1], 0.1, 0x6b4030, M.wood));
  for (let i = 0; i < 11; i++) { const a = i * 2.4, q = 0.4 + r() * 1.25, y = h * (0.68 + r() * 0.36), s = 0.75 + r() * 0.55; S.push(paint(new THREE.IcosahedronGeometry(s, 1).scale(1.15, 0.8, 1).translate(x + Math.cos(a) * q, y, z + Math.sin(a) * q * 0.8), [0x4d9a4a, 0x63b255, 0x3a8448][i % 3], M.none, (v) => 0.72 + 0.34 * ((v - h * 0.55) / (h * 0.55)))); if (fruit) for (let k = 0; k < 2; k++) S.push(ball(0.1, x + Math.cos(a) * q + (r() - 0.5) * s, y - s * 0.55, z + Math.sin(a) * q * 0.8 + s * 0.75, 0xe2352b, M.skin, 7)); }
}

function orchard(): Venue {
  const S: Geo[] = [], C: Geo[] = [], E: Geo[] = [], r = rng(31);
  for (const [x, z, h, s] of [[-7.6, -6.5, 4.6, 3], [8.2, -7.5, 5, 5], [-12, -12.5, 5.2, 7], [13, -13, 5.4, 9], [-5.6, -15.5, 4.6, 11], [6.4, -17, 4.8, 13]] as const) tree(S, x, z, h, s, true);
  // Woolsthorpe Manor
  const hx = -12.5, hz = -27; S.push(box(11, 6.2, 6, hx, 3.1, hz, 0xd9c49a, M.stone), paint(new THREE.CylinderGeometry(0.01, 4.1, 3, 4, 1).rotateY(Math.PI / 4).scale(1.75, 1, 1.12).translate(hx, 7.7, hz), 0x8a5a4a, M.stone));
  for (const x of [-16, -9]) S.push(box(0.9, 2.6, 0.9, x, 9, hz, 0xb98a6a, M.stone)); for (const x of [-16.4, -13.8, -11.2, -8.6]) for (const y of [1.9, 4.6]) S.push(box(1.1, 1.4, 0.1, x, y, hz + 3.03, 0x5a86a8), box(1.3, 0.16, 0.16, x, y - 0.8, hz + 3.05, STONE)); S.push(box(1.2, 2.3, 0.12, -12.5, 1.1, hz + 3.05, 0x6b4030, M.wood));
  // drystone wall
  for (let i = 0; i < 46; i++) { const x = -23 + i + r() * 0.2; if (Math.abs(x) < 1.7) continue; S.push(box(1.02, 0.75 + r() * 0.18, 0.55, x, 0.4, -20, [0xb8ac94, 0xa89a86, 0xc8bca0][i % 3], M.stone, (r() - 0.5) * 0.12)); }
  // the prism experiment: white light in, colours out
  C.push(box(1.1, 1.5, 1.1, 0, 0.75, -8.6, STONE_D, M.stone), box(1.4, 0.16, 1.4, 0, 1.58, -8.6, STONE, M.stone));
  const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.9, 3).rotateX(Math.PI / 2).translate(0, 2.25, -8.6), new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.55, depthWrite: false }));
  S.push(paint(new THREE.TorusGeometry(0.95, 0.045, 4, 3).rotateZ(Math.PI / 2).translate(0, 2.25, -8.13), 0xffffff));
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.16).rotateZ(-0.2).translate(-5.2, 1.5, -8.6).translate(0, 1.6, 0), glow(0xfffbe8, 0.75));
  const fan: Geo[] = [0xff3b30, 0xff9326, 0xffe03a, 0x46d65a, 0x33b5ff, 0x4a5cff, 0x9a48ff].map((c, i) => { const y0 = 2.42 - i * 0.05, a0 = 0.3 - i * 0.075, a1 = a0 - 0.078, L = 11, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0.35, y0, -8.55, 0.35 + L, y0 + a1 * L, -8.55, 0.35 + L, y0 + a0 * L, -8.55, 0.35, y0, -8.55, 0.35 + L, y0 + a0 * L, -8.55, 0.35, y0 + 0.05, -8.55], 3)); g.computeVertexNormals(); return paint(g, c); });
  const rainbow = new THREE.Mesh(mergeAll(fan), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  // reflecting telescope
  C.push(bar([4.2, 1.15, -6.4], [5.3, 1.75, -6.6], 0.2, 0xb87838, M.metal, 12), bar([4.7, 1.3, -6.5], [4.2, 0, -6.1], 0.04, WOOD, M.wood), bar([4.7, 1.3, -6.5], [5.3, 0, -6.2], 0.04, WOOD, M.wood), bar([4.7, 1.3, -6.5], [4.7, 0, -7.1], 0.04, WOOD, M.wood));
  for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 34, z = -9.8 - r() * 9; S.push(ball(0.07 + r() * 0.05, x, 0.1, z, [0xffffff, 0xffd84a, 0xff8ab0][i % 3], 0, 5)); }
  return { name: 'The Orchard', place: 'Woolsthorpe, 1666', sky: null, S, C, E, floor: slabs({ grout: '#4f7a3c', a: [196, 190, 168], b: [150, 172, 126], alt: (x, y) => (x * 3 + y * 5) % 7 === 0, seed: 61 }), repeat: [9, 7.4], far: -9.4, beyond: { y: -0.03, z: 24, color: 0x6fb04e }, hills: true, clouds: true, props: { crate: 0xffffff, trunk: 0xffffff, rubble: 0xd2d8b8, apples: true }, extras: [prism, beam, rainbow] };
}

function station(): Venue {
  const S: Geo[] = [], C: Geo[] = [], R = 11.5;
  for (const z of [-0.62, 0.62]) S.push(box(46, 0.03, 0.2, 0, -0.006, z, 0x7a5a48), box(46, 0.05, 0.075, 0, 0, z, 0xb9c2cc));
  for (let i = 0; i < 6; i++) {
    const z = -3.5 - i * 5.2, t = i % 2 ? TEAL_D : TEAL;
    S.push(ring(R, 0.2, 0, 1.2, z, t, M.iron, 30, Math.PI), ring(R - 0.42, 0.055, 0, 1.2, z, GOLD, M.metal, 30, Math.PI));
    for (let k = 1; k < 16; k++) { const a = (k / 16) * Math.PI; S.push(paint(new THREE.BoxGeometry(0.07, 0.5, 0.07).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * (R - 0.2), 1.2 + Math.sin(a) * (R - 0.2), z), TEAL_D, M.iron)); }
    for (const sx of [-1, 1]) {
      S.push(cyl(0.2, 0.26, 3.4, sx * R, 1.6, z, TEAL, M.iron), cyl(0.42, 0.52, 0.5, sx * R, 0.25, z, STONE_D, M.stone), cyl(0.36, 0.22, 0.32, sx * R, 3.3, z, GOLD, M.metal));
      if (i < 5) S.push(paint(new THREE.TorusGeometry(2.2, 0.11, 4, 14, Math.PI).rotateY(Math.PI / 2).translate(sx * (R + 0.1), 2.1, z - 2.6), TEAL, M.iron), box(0.35, 1.05, 4.6, sx * (R + 0.15), 0.52, z - 2.6, STONE, M.stone));
    }
  }
  for (let k = 1; k < 12; k++) { const a = (k / 12) * Math.PI; S.push(box(0.09, 0.09, 26, Math.cos(a) * R, 1.2 + Math.sin(a) * R, -16.5, TEAL_D, M.iron)); }
  S.push(box(24, 0.18, 0.4, 0, 0.98, -30.6, STONE, M.stone), box(24, 0.2, 0.5, 0, 0.1, -30.6, STONE_D, M.stone));
  for (let i = 0; i < 40; i++) S.push(cyl(0.09, 0.14, 0.8, -11.7 + i * 0.6, 0.55, -30.6, STONE, M.stone, 6));
  for (const x of [-7.2, 7.2]) for (const z of [-5.5, -14]) C.push(cyl(0.05, 0.09, 3.2, x, 1.6, z, TEAL_D, M.iron, 8), cyl(0.16, 0.2, 0.2, x, 0.1, z, GOLD, M.metal, 8), ball(0.24, x, 3.4, z, 0xfff0b8), cyl(0.02, 0.26, 0.16, x, 3.66, z, TEAL_D, M.iron, 8));
  for (const x of [-4.4, 4.4]) { C.push(box(2.1, 0.08, 0.5, x, 0.5, -6.6, WOOD, M.wood), box(2.1, 0.4, 0.07, x, 0.86, -6.86, WOOD, M.wood)); for (const d of [-0.85, 0.85]) C.push(box(0.09, 0.5, 0.5, x + d, 0.25, -6.6, TEAL_D, M.iron)); }
  S.push(box(23, 0.16, 0.16, 0, 6.9, -9, TEAL_D, M.iron), cyl(0.05, 0.05, 3.2, 0, 5.4, -9, TEAL_D, M.iron, 6));
  S.push(paint(new THREE.CylinderGeometry(1.05, 1.05, 0.3, 28).rotateX(Math.PI / 2).translate(0, 3, -9), TEAL_D, M.iron), ring(1.03, 0.1, 0, 3, -8.86, GOLD, M.metal), paint(new THREE.CircleGeometry(0.95, 28).translate(0, 3, -8.84), 0xfff6df));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; S.push(paint(new THREE.BoxGeometry(i % 3 ? 0.03 : 0.06, 0.16, 0.02).rotateZ(a).translate(-Math.sin(a) * 0.82, 3 + Math.cos(a) * 0.82, -8.82), INK)); }
  const ink = new THREE.MeshBasicMaterial({ color: INK });
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.02).translate(0, 0.3, 0), ink); hand.position.set(0, 3, -8.79);
  const hour = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.02).translate(0, 0.18, 0), ink); hour.position.set(0, 3, -8.8); hour.rotation.z = -1;
  const lightTex = canvasTex(256, 256, (c) => { c.fillStyle = 'rgba(58,34,92,.34)'; for (let i = -3; i < 9; i++) { c.beginPath(); c.moveTo(i * 52, 0); c.lineTo(i * 52 + 13, 0); c.lineTo(i * 52 + 103, 256); c.lineTo(i * 52 + 78, 256); c.fill(); } for (const y of [40, 150]) c.fillRect(0, y, 256, 7); });
  const light = new THREE.Mesh(new THREE.PlaneGeometry(26, 30).rotateX(-Math.PI / 2).translate(0, 0.008, -13), new THREE.MeshBasicMaterial({ map: lightTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 26, 24, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 1.2, -16.5), new THREE.MeshBasicMaterial({ color: 0xbfeaf0, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
  return { name: 'Relativity Terminus', place: 'Bern, 1905', sky: null, S, C, E: [], floor: slabs({ grout: '#5d4038', a: [223, 199, 157], b: [135, 179, 161], alt: (x, y) => (x * 3 + y * 5) % 7 === 0, seed: 17 }), repeat: [9, 11.35], far: -31.6, beyond: { y: -1.2, z: 0, color: null }, hills: true, clouds: true, props: { crate: 0xffffff, trunk: 0xffffff, rubble: 0xffffff, apples: true }, extras: [hand, hour, light, glass],
    // the station clock counts the round down for real
    tick: (_c, left) => { hand.rotation.z = (left / 60) * Math.PI * 2; } };
}

function pisa(): Venue {
  const S: Geo[] = [], C: Geo[] = [], W = 0xf6ecd8, WD = 0xd8c8b0, G = 0x5f8f7a;
  // the tower, leaning just under four degrees
  const T: Geo[] = [], H = 1.55;
  for (let l = 0; l < 8; l++) { const R = l === 7 ? 1.75 : 2.15, y = l * H; T.push(cyl(R - 0.32, R - 0.32, H, 0, y + H / 2, 0, WD, M.stone, 18), cyl(R + 0.14, R + 0.14, 0.16, 0, y + H, 0, W, M.stone, 22)); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; T.push(cyl(0.07, 0.08, H - 0.4, Math.cos(a) * R, y + H / 2 - 0.12, Math.sin(a) * R, W, M.stone, 5)); if (l) T.push(paint(new THREE.TorusGeometry(R * 0.196, 0.055, 3, 6, Math.PI).rotateY(Math.PI / 2 - a - 0.196).translate(Math.cos(a + 0.196) * R, y + H - 0.4, Math.sin(a + 0.196) * R), W, M.stone)); } }
  T.push(cyl(2.7, 2.8, 0.3, 0, 0.1, 0, WD, M.stone, 22)); for (const g of T) S.push(g.rotateZ(-0.075).translate(6.6, 0, -19));
  // cathedral front and the baptistery
  S.push(box(9.5, 8, 7, -7.5, 4, -27, W, M.stone), box(6, 4, 6.8, -7.5, 9.6, -27, W, M.stone), paint(new THREE.CylinderGeometry(0.01, 3.4, 2.2, 4, 1).rotateY(Math.PI / 4).scale(1.28, 1, 1.5).translate(-7.5, 12.7, -27), 0xb87a5a, M.stone));
  for (let y = 0; y < 8; y++) S.push(box(9.6, 0.14, 0.1, -7.5, 0.9 + y * 0.95, -23.46, y % 2 ? G : 0x7a6a78)); for (let l = 0; l < 3; l++) for (let k = 0; k < 9; k++) { const x = -11.5 + k; if (l === 0 && k % 4 === 0) { S.push(box(1.3, 2.6, 0.2, x, 1.3, -23.45, 0x6b3a2c, M.wood), ring(0.65, 0.12, x, 2.6, -23.4, GOLD, M.metal, 12, Math.PI)); } else S.push(cyl(0.09, 0.09, 1.7, x, 4.2 + l * 1.9 - (l ? 0 : 3.2), -23.2, W, M.stone, 6)); }
  S.push(cyl(4.4, 4.4, 5.6, 17, 2.8, -31, W, M.stone, 20), cyl(4.6, 4.6, 0.3, 17, 5.6, -31, WD, M.stone, 20), paint(new THREE.SphereGeometry(4.1, 18, 10, 0, 6.283, 0, Math.PI / 2).scale(1, 1.15, 1).translate(17, 5.7, -31), 0xc8896a, M.stone), cyl(0.3, 0.5, 1.4, 17, 11, -31, W, M.stone, 8)); for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.283; S.push(cyl(0.1, 0.1, 4.6, 17 + Math.cos(a) * 4.6, 2.6, -31 + Math.sin(a) * 4.6, W, M.stone, 5)); }
  for (const [x, z, h] of [[-15, -15, 5.4], [-13.4, -16.5, 6.2], [12.6, -13, 5], [14.2, -14.6, 6.4], [1.2, -26, 6]] as const) S.push(paint(new THREE.ConeGeometry(0.72, h, 9).translate(x, h / 2 + 0.5, z), 0x2f6a4a, 0, (y) => 0.7 + (y / h) * 0.4), cyl(0.12, 0.14, 0.8, x, 0.3, z, 0x6b4030, M.wood, 6));
  // chains and bollards edging the piazza; Galileo's inclined plane and telescope
  for (let i = 0; i < 12; i++) { const x = -11 + i * 2; C.push(cyl(0.12, 0.17, 0.7, x, 0.35, -8.6, WD, M.stone, 8), ball(0.15, x, 0.76, -8.6, W, M.stone, 8)); }
  C.push(bar([-5.8, 0.2, -5.7], [-2.4, 1.5, -5.9], 0.07, 0x9a6236, M.wood), bar([-5.8, 0.2, -6.1], [-2.4, 1.5, -6.3], 0.07, 0x9a6236, M.wood), box(0.12, 1.5, 0.5, -2.4, 0.75, -6.1, 0x9a6236, M.wood), ball(0.16, -3.6, 1.24, -6, GOLD, M.metal));
  C.push(bar([2.9, 1.2, -6.1], [4.7, 1.9, -6.5], 0.09, 0x7a3a30, M.leather, 10), bar([4.3, 1.74, -6.4], [4.8, 1.94, -6.5], 0.13, GOLD, M.metal, 10), bar([3.7, 1.5, -6.3], [3.1, 0, -5.9], 0.035, WOOD, M.wood), bar([3.7, 1.5, -6.3], [4.2, 0, -5.9], 0.035, WOOD, M.wood), bar([3.7, 1.5, -6.3], [3.8, 0, -7], 0.035, WOOD, M.wood));
  return { name: 'Field of Miracles', place: 'Pisa, 1589', sky: null, S, C, E: [], floor: slabs({ grout: '#7a5a50', a: [236, 226, 206], b: [128, 160, 140], alt: (x, y) => (x + y) % 4 === 0, seed: 23, stagger: false }), repeat: [9, 7.4], far: -9.4, beyond: { y: -0.03, z: 24, color: 0x7fb858 }, hills: true, clouds: true, props: { crate: 0xffe8cc, trunk: 0xc88a70, rubble: 0xf4ead8, apples: false }, extras: [] };
}

function ship(): Venue {
  const S: Geo[] = [], C: Geo[] = [], WH = 0xf6f2ea, RED = 0xd8452e, BR = 0xd9a441, TK = 0xa86a3a, DK = 0x28344e;
  // rail along the far side of the deck
  for (const y of [0.45, 0.8]) S.push(box(46, 0.045, 0.045, 0, y, -7.4, WH, M.iron)); S.push(box(46, 0.09, 0.16, 0, 1.14, -7.4, TK, M.wood), box(46, 0.24, 0.34, 0, 0.06, -7.5, WH, M.iron)); for (let i = 0; i < 26; i++) S.push(cyl(0.035, 0.045, 1.1, -19 + i * 1.52, 0.56, -7.4, WH, M.iron, 6));
  for (const x of [-3.4, 3.4]) S.push(ring(0.36, 0.1, x, 0.72, -7.28, WH, M.linen, 18), ...[0, 1, 2, 3].map((k) => paint(new THREE.TorusGeometry(0.36, 0.108, 5, 4, 0.5).rotateZ(k * 1.571 + 0.55).translate(x, 0.72, -7.28), RED, M.linen)));
  // twin funnels with cowls and stays, either side of the open sea
  for (const s of [-1, 1]) { const x = s * 11.4; S.push(cyl(1.55, 1.75, 8.4, x, 4.6, -10.5, BR, M.iron, 20), cyl(1.6, 1.58, 1.5, x, 8.6, -10.5, DK, M.iron, 20), cyl(1.62, 1.62, 0.5, x, 6.9, -10.5, RED, M.iron, 20), box(5, 1.6, 3.4, x, 0.6, -10.5, WH, M.iron)); for (const q of [-1, 1]) S.push(bar([x + q * 1.4, 7.6, -10], [x + q * 4.2, 0, -8.6], 0.025, DK)); C.push(cyl(0.2, 0.24, 1.5, s * 7.6, 0.75, -5.6, WH, M.iron, 10), paint(new THREE.SphereGeometry(0.42, 12, 9, 0, 6.283, 0, 1.7).rotateX(1.25).translate(s * 7.6, 1.65, -5.45), RED, M.iron), paint(new THREE.SphereGeometry(0.44, 12, 9, 0, 6.283, 0, 1.65).rotateX(1.25).translate(s * 7.6, 1.66, -5.49), WH, M.iron)); }
  // lifeboats on their davits
  for (const x of [-6.2, 6.2]) { const hull = new THREE.SphereGeometry(1, 16, 8, 0, 6.283, Math.PI / 2, Math.PI / 2).scale(1.75, 0.72, 0.55); S.push(paint(hull.translate(x, 3.2, -8.1), WH, M.wood), box(3.3, 0.09, 1.06, x, 3.22, -8.1, TK, M.wood)); for (const d of [-1.35, 1.35]) S.push(bar([x + d, 0, -7.5], [x + d, 3.6, -7.5], 0.055, DK, M.iron), paint(new THREE.TorusGeometry(0.42, 0.05, 5, 9, Math.PI).rotateY(Math.PI / 2).translate(x + d, 3.6, -7.9), DK, M.iron), bar([x + d, 3.6, -8.3], [x + d, 3.2, -8.2], 0.02, DK)); }
  // mast with bunting
  S.push(cyl(0.12, 0.2, 13, 0, 6.5, -9.4, TK, M.wood, 8), box(5, 0.12, 0.12, 0, 8.6, -9.4, TK, M.wood)); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; S.push(paint(new THREE.ConeGeometry(0.24, 0.42, 3).rotateX(Math.PI).scale(1, 1, 0.15).translate(s * t * 10, 10.4 - t * 3.6 - Math.sin(t * Math.PI) * 0.7, -9.4), [RED, 0xffd23a, 0x3a8fe0, WH][i % 4])); }
  // deck spectrometer: a slit, a prism and a brass tube
  C.push(box(1.5, 0.08, 0.6, 2.2, 0.95, -5.9, TK, M.wood), cyl(0.05, 0.05, 0.95, 1.6, 0.47, -5.9, BR, M.metal, 6), cyl(0.05, 0.05, 0.95, 2.8, 0.47, -5.9, BR, M.metal, 6), bar([1.6, 1.14, -5.9], [2.2, 1.14, -5.9], 0.075, BR, M.metal, 10), paint(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 3).translate(2.55, 1.14, -5.9), 0x9fe4ff));
  return { name: 'Deck of the Narkunda', place: 'Mediterranean Sea, 1921', sky: 'azure', S, C, E: [], floor: planks({ gap: '#4a2f28', tone: [214, 164, 108], vary: 34, rows: 10, seed: 71, nails: 'rgba(90,60,40,.6)' }), repeat: [9, 6.8], far: -7.7, beyond: { y: -5.5, z: 24, color: 0x1f7fd8 }, hills: false, clouds: true, props: { crate: 0xffffff, trunk: 0x9fb4e0, rubble: 0xd8a070, apples: false }, extras: [], sway: 0.012 };
}

function harbour(): Venue {
  const S: Geo[] = [], C: Geo[] = [], MB = 0xf4ead2, MD = 0xd2bf9c, BZ = 0xc98a3a, TL = 0x1f8f8a;
  const column = (x: number, z: number, h: number, whole = true) => { S.push(cyl(0.38, 0.46, h, x, h / 2 + 0.35, z, MB, M.stone, 14), box(1.15, 0.35, 1.15, x, 0.17, z, MD, M.stone)); for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; S.push(cyl(0.035, 0.045, h, x + Math.cos(a) * 0.42, h / 2 + 0.35, z + Math.sin(a) * 0.42, MD, 0, 4)); } if (whole) S.push(cyl(0.62, 0.42, 0.3, x, h + 0.5, z, MB, M.stone, 14), box(1.3, 0.22, 1.3, x, h + 0.75, z, MB, M.stone)); };
  for (const s of [-1, 1]) { for (const x of [6, 8.6, 11.2]) column(s * x, -7.6, 5.2); S.push(box(6.8, 0.7, 1.2, s * 8.6, 6.4, -7.6, MB, M.stone), box(7, 0.22, 1.5, s * 8.6, 6.86, -7.6, MD, M.stone)); for (let k = 0; k < 8; k++) S.push(box(0.4, 0.5, 0.1, s * 8.6 - 2.9 + k * 0.83, 6.4, -6.97, k % 2 ? TL : 0xd8653a)); column(s * 11.2, -13, 5.2); column(s * 11.2, -18.5, s > 0 ? 2.4 : 5.2, s < 0); }
  // the great bronze mirrors on the quay
  const mirror = (x: number, z: number, y: number, r: number, ry: number) => { for (let k = 0; k < 4; k++) S.push(paint(new THREE.CylinderGeometry(r * (1 - k * 0.24), r * (1 - k * 0.24), 0.05, 26).rotateX(Math.PI / 2 + 0.12).rotateY(ry).translate(x, y, z + k * 0.035), [0xa8692c, 0xc98a3a, 0xe8b45a, 0xffeaa8][k], M.metal)); S.push( paint(new THREE.TorusGeometry(r, 0.09, 6, 26).rotateX(0.12).rotateY(ry).translate(x, y, z), GOLD, M.metal), bar([x, y - r, z], [x - 0.7, 0, z - 0.3], 0.07, WOOD, M.wood), bar([x, y - r, z], [x + 0.7, 0, z - 0.3], 0.07, WOOD, M.wood)); };
  mirror(-3.7, -9.4, 2.1, 1.15, 0.35); mirror(3.7, -9.4, 2.1, 1.15, -0.35);
  // Archimedes' claw, reaching over the water
  S.push(bar([13.5, 0, -26], [9, 11.5, -31], 0.28, WOOD, M.wood), bar([17, 0, -27], [9, 11.5, -31], 0.22, WOOD, M.wood), bar([9, 11.5, -31], [2.5, 12.4, -36], 0.2, WOOD, M.wood), bar([2.8, 12.3, -35.8], [2.8, 6.6, -35.8], 0.05, INK)); for (let k = 0; k < 4; k++) S.push(paint(new THREE.TorusGeometry(0.9, 0.12, 5, 9, 2.1).rotateZ(-0.4).rotateY(k * 1.571).translate(2.8, 5.9, -35.8), BZ, M.metal));
  // Roman galleys and the lighthouse
  for (const [x, z, k] of [[-13, -52, 1], [4, -60, 1.1], [22, -56, 0.9]] as const) { S.push(paint(new THREE.SphereGeometry(1, 16, 6, 0, 6.283, Math.PI / 2, Math.PI / 2).scale(6 * k, 2 * k, 1.4).translate(x, 1.1, z), 0x7a3a28, M.wood), box(12 * k, 0.3, 2, x, 1.2, z, BZ, M.wood), cyl(0.12, 0.16, 8 * k, x, 5, z, WOOD, M.wood, 6), paint(new THREE.CylinderGeometry(4 * k, 4 * k, 4.4 * k, 10, 1, true, -0.55, 1.1).rotateY(0).translate(x, 6 * k, z - 3.2 * k), 0xe85a3a, 0, (y) => 0.85 + 0.02 * y)); for (let i = 0; i < 9; i++) S.push(bar([x - 4.4 * k + i * 1.1 * k, 1, z + 1], [x - 5.2 * k + i * 1.1 * k, -1, z + 3], 0.07, BZ)); }
  S.push(box(4, 7, 4, -30, 2, -72, MB, M.stone), cyl(1.4, 1.6, 6, -30, 8.4, -72, MB, M.stone, 8), cyl(0.8, 1, 2, -30, 12.2, -72, MD, M.stone, 8)); const E = [ball(0.9, -30, 14, -72, 0xffd060)];
  for (const [x, z] of [[-2, -7.4], [1.9, -7.7], [-6, -5.4]] as const) C.push(cyl(0.16, 0.12, 0.12, x, 0.06, z, 0xc8653a, M.stone, 10), paint(new THREE.SphereGeometry(0.34, 12, 9).scale(1, 1.25, 1).translate(x, 0.5, z), 0xc8653a, M.stone), cyl(0.18, 0.12, 0.24, x, 1, z, 0xc8653a, M.stone, 10), ring(0.33, 0.03, x, 0.55, z, INK));
  S.push(box(46, 0.4, 0.7, 0, 0.05, -20.6, MD, M.stone));
  return { name: 'Harbour of Syracuse', place: 'Sicily, 213 BC', sky: null, S, C, E, floor: (c, Q) => { slabs({ grout: '#8a6a4c', a: [232, 212, 170], b: [206, 178, 132], alt: (x, y) => (x + y) % 2 === 0, seed: 83, n: 8, stagger: false, cracks: 0 })(c, Q);
    // a Greek key running across the paving
    c.strokeStyle = 'rgba(26,112,108,.85)'; c.lineWidth = 13; for (const y0 of [70, 582]) for (let i = 0; i < 8; i++) { const x = i * 128, y = y0; c.beginPath(); c.moveTo(x, y + 88); c.lineTo(x, y); c.lineTo(x + 100, y); c.lineTo(x + 100, y + 62); c.lineTo(x + 40, y + 62); c.lineTo(x + 40, y + 32); c.lineTo(x + 70, y + 32); c.moveTo(x, y + 88); c.lineTo(x + 128, y + 88); c.stroke(); } weather(c, Q, 90, 18); }, repeat: [9, 9.2], far: -21, beyond: { y: -1.2, z: 9, color: null }, hills: true, clouds: true, props: { crate: 0xffffff, trunk: 0xd89060, rubble: 0xfff0d0, apples: false }, extras: [] };
}

function shed(): Venue {
  const S: Geo[] = [], C: Geo[] = [], E: Geo[] = [], r = rng(47), W1 = 0x5a4638, W2 = 0x46362e, G1 = 0x8dffa0, G2 = 0x6ad8ff, Z = -10.5;
  for (let i = 0; i < 38; i++) S.push(box(0.98, 8, 0.2, -18.5 + i, 4, Z, i % 3 ? W1 : W2, M.wood));
  // tall panes with moonlight behind them
  for (const x of [-9.5, -5, 5, 9.5]) { E.push(box(3, 3.4, 0.05, x, 4, Z + 0.13, 0x4f78c8)); for (let k = 0; k < 4; k++) S.push(box(0.09, 3.5, 0.12, x - 1.5 + k, 4, Z + 0.18, 0x2f2622, M.wood)); for (let k = 0; k < 4; k++) S.push(box(3.1, 0.09, 0.12, x, 2.3 + k * 1.14, Z + 0.18, 0x2f2622, M.wood)); }
  for (const x of [-13, -7.2, -2.6, 2.6, 7.2, 13]) { S.push(box(0.34, 8, 0.34, x, 4, Z + 0.3, W2, M.wood), bar([x, 7, Z + 0.3], [x, 8.6, -2], 0.13, W2, M.wood)); }
  S.push(box(40, 0.36, 0.36, 0, 7.4, -7, W2, M.wood), box(40, 0.36, 0.36, 0, 8.2, -4, W2, M.wood));
  // benches crowded with glowing glassware
  const flask = (x: number, y: number, z: number, s: number, c: number) => { E.push(paint(new THREE.SphereGeometry(0.17 * s, 10, 8).translate(x, y + 0.15 * s, z), c, 0, (v) => 0.75 + (v - y) * 1.2), cyl(0.045 * s, 0.06 * s, 0.2 * s, x, y + 0.38 * s, z, 0xd8ffe8, 0, 8)); };
  for (const x of [-6.6, 0, 6.6]) { C.push(box(4.2, 0.12, 1, x, 1, -7.6, 0x7a5238, M.wood)); for (const a of [-1.9, 1.9]) for (const b of [-0.4, 0.4]) C.push(box(0.12, 1, 0.12, x + a, 0.5, -7.6 + b, W2, M.wood)); for (let k = 0; k < 7; k++) flask(x - 1.8 + k * 0.6, 1.06, -7.6 + (r() - 0.5) * 0.5, 0.8 + r() * 0.8, r() < 0.7 ? G1 : G2); }
  for (const x of [-2.4, 2.4]) for (const y of [2.2, 2.9]) S.push(box(2.2, 0.07, 0.4, x * 1.02, y, Z + 0.45, 0x7a5238, M.wood)); for (const x of [-2.4, 2.4]) for (const y of [2.24, 2.94]) for (let k = 0; k < 7; k++) E.push(cyl(0.05, 0.05, 0.3 + r() * 0.18, x - 0.9 + k * 0.3, y + 0.18, Z + 0.45, r() < 0.75 ? G1 : G2, 0, 7));
  // the electrometer, the stove and its pipe, sacks of pitchblende
  C.push(cyl(0.45, 0.52, 1.3, -10.4, 0.75, -6.4, 0x33303a, M.iron, 14), cyl(0.13, 0.13, 7, -10.4, 4.8, -6.4, 0x33303a, M.iron, 10)); E.push(box(0.4, 0.26, 0.06, -10.4, 0.7, -5.9, 0xff8a3a));
  C.push(cyl(0.22, 0.26, 0.4, 4.2, 0.2, -5.6, GOLD, M.metal, 12), cyl(0.05, 0.05, 1.1, 4.2, 0.9, -5.6, GOLD, M.metal, 8), ball(0.24, 4.2, 1.6, -5.6, GOLD, M.metal, 12));
  for (let i = 0; i < 9; i++) C.push(paint(new THREE.SphereGeometry(0.44, 9, 7).scale(1.15, 0.75, 0.85).translate(9.6 + (i % 3) * 0.75 + r() * 0.2, 0.3 + Math.floor(i / 6) * 0.5, -5.6 - (i % 2) * 0.7), 0x9a8464, M.linen));
  const board = canvasTex(512, 256, (c) => { c.fillStyle = '#1f3a34'; c.fillRect(0, 0, 512, 256); c.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 30; i++) c.fillRect(r() * 512, r() * 256, 90, 10); c.fillStyle = '#e8f6e8'; c.font = 'italic 600 42px "STIX Two Text", serif'; c.fillText('²²⁶Ra → ²²²Rn + ⁴He', 34, 78); c.fillText('N = N₀ (½)', 34, 148); c.font = 'italic 600 26px "STIX Two Text", serif'; c.fillText('t/T', 236, 128); c.strokeStyle = '#a8ffb8'; c.lineWidth = 4; c.beginPath(); for (let x = 0; x < 150; x++) c.lineTo(330 + x, 230 - 110 * 0.5 ** (x / 36)); c.stroke(); c.strokeRect(326, 112, 158, 120); });
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8).translate(0, 4.7, Z + 0.2), new THREE.MeshBasicMaterial({ map: board })); S.push(box(3.9, 2.1, 0.1, 0, 4.7, Z + 0.12, 0x7a5238, M.wood));
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(26, 7).rotateX(-Math.PI / 2).translate(0, 0.012, -6.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k; varying vec2 u; void main(){ float a=0.; for(int i=-1;i<2;i++) a+=smoothstep(.4,0.,length((u-vec2(float(i)*.5,.25))*vec2(1.,.42))); gl_FragColor=vec4(vec3(.16,.5,.3)*a*k,1.); }' }));
  return { name: 'The Shed', place: 'Rue Lhomond, Paris, 1898', sky: 'radium', S, C, E, floor: planks({ gap: '#1c1a20', tone: [116, 104, 100], vary: 26, rows: 8, seed: 97, nails: 'rgba(30,24,28,.7)' }), repeat: [9, 7.4], far: -10.6, beyond: null, hills: false, clouds: false, props: { crate: 0xb8a898, trunk: 0x8a9a90, rubble: 0x8a8a98, apples: false }, extras: [bd, pool], tick: (c) => { (pool.material as THREE.ShaderMaterial).uniforms.k.value = 0.85 + 0.15 * Math.sin(c * 1.7); } };
}

function coilLab(): Venue {
  const S: Geo[] = [], C: Geo[] = [], E: Geo[] = [], WD = 0x6a4636, W2 = 0x4c3230, CU = 0xe08a4a, ST = 0xc8ccd6, A = 0xb8a4ff;
  // the magnifying transmitter
  const cx = 0, cz = -14; S.push(cyl(4.9, 4.9, 2, cx, 1, cz, W2, M.wood, 36)); for (let k = 0; k < 9; k++) S.push(paint(new THREE.TorusGeometry(4.95, 0.045, 5, 44).rotateX(Math.PI / 2).translate(cx, 0.25 + k * 0.2, cz), CU, M.metal));
  S.push(cyl(1.05, 1.05, 4.6, cx, 4.2, cz, 0x3a2c44, 0, 24)); for (let k = 0; k < 26; k++) S.push(paint(new THREE.TorusGeometry(1.08, 0.055, 4, 26).rotateX(Math.PI / 2).translate(cx, 2.1 + k * 0.17, cz), CU, M.metal));
  S.push(paint(new THREE.TorusGeometry(1.75, 0.52, 10, 30).rotateX(Math.PI / 2).translate(cx, 6.9, cz), ST, M.metal), cyl(0.14, 0.2, 5, cx, 9.2, cz, ST, M.metal, 8), ball(0.8, cx, 12, cz, 0xe8b060, M.metal, 16));
  for (const s of [-1, 1]) { const x = s * 7.6, z = -9; S.push(cyl(0.95, 1.1, 0.7, x, 0.35, z, W2, M.wood, 16), cyl(0.4, 0.4, 2.7, x, 2, z, 0x3a2c44, 0, 16)); for (let k = 0; k < 15; k++) S.push(paint(new THREE.TorusGeometry(0.42, 0.035, 4, 16).rotateX(Math.PI / 2).translate(x, 0.85 + k * 0.17, z), CU, M.metal)); S.push(paint(new THREE.TorusGeometry(0.62, 0.2, 8, 20).rotateX(Math.PI / 2).translate(x, 3.55, z), ST, M.metal)); }
  // barn frame, open to the storm
  for (const x of [-12.5, 12.5]) for (const z of [-6, -12, -18]) S.push(box(0.5, 9.5, 0.5, x, 4.7, z, WD, M.wood), bar([x, 7, z], [x - Math.sign(x) * 2.6, 9.4, z], 0.16, WD, M.wood)); for (const z of [-6, -12, -18]) S.push(box(8.6, 0.42, 0.42, -8.6, 9.4, z, WD, M.wood), box(8.6, 0.42, 0.42, 8.6, 9.4, z, WD, M.wood));
  for (const x of [-12.7, 12.7]) for (let i = 0; i < 16; i++) S.push(box(0.12, 5.2, 0.86, x, 2.6, -4.5 - i * 0.92, i % 2 ? W2 : WD, M.wood));
  for (let i = 0; i < 26; i++) { const x = -12.5 + i; if (Math.abs(x) < 6) continue; S.push(box(0.94, 3.4 + (i % 3) * 0.3, 0.12, x, 1.7, -20, i % 2 ? W2 : WD, M.wood)); }
  // switchboard, meters, and lamps lit through the ground
  C.push(box(2.4, 2.2, 0.3, 4.7, 1.1, -6.3, 0x3a3448, M.stone), box(2.4, 2.2, 0.3, -4.7, 1.1, -6.3, 0x3a3448, M.stone)); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { E.push(paint(new THREE.CircleGeometry(0.24, 16).translate(s * 4.7 - 0.7 + k * 0.7, 1.65, -6.13), 0xfff2c8)); C.push(ring(0.25, 0.035, s * 4.7 - 0.7 + k * 0.7, 1.65, -6.13, CU, M.metal, 16), bar([s * 4.7 - 0.7 + k * 0.7, 0.7, -6.1], [s * 4.7 - 0.7 + k * 0.7, 1.05, -5.85], 0.03, CU, M.metal), bar([s * 4.7 - 0.7 + k * 0.7, 1.65, -6.11], [s * 4.7 - 0.6 + k * 0.7, 1.8, -6.11], 0.012, INK)); }
  for (let i = 0; i < 14; i++) { const x = -10.4 + i * 1.6; C.push(cyl(0.05, 0.08, 0.36, x, 0.18, -4.6, CU, M.metal, 6)); E.push(paint(new THREE.SphereGeometry(0.15, 8, 7).scale(1, 1.25, 1).translate(x, 0.5, -4.6), 0xfff0b0)); }
  const mats = [0, 1, 2, 3, 4].map(() => boltMaterial(A)), bolts = mats.map((m, i) => { const L = [7.6, 7.6, 6.4, 6.4, 8][i], g = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.2).translate(L / 2, 0, 0), m); m.uniforms.seed.value = i * 3.3; g.position.set(cx, 6.9, cz + 1.4); g.rotation.z = [2.72, 0.42, -2.62, -0.52, 1.5][i]; if (i < 2) g.rotation.z = i ? -0.36 : Math.PI + 0.36; return g; });
  return { name: 'The Lightning House', place: 'Colorado Springs, 1899', sky: 'storm', S, C, E, floor: (c, Q) => { planks({ gap: '#1c1622', tone: [128, 92, 84], vary: 28, rows: 8, seed: 103, nails: 'rgba(224,150,90,.75)' })(c, Q); c.strokeStyle = 'rgba(236,150,84,.8)'; c.lineWidth = 9; for (const k of [150, 210]) { c.beginPath(); c.arc(512, 512, k, 0, 7); c.stroke(); } }, repeat: [9, 9.6], far: -23, beyond: { y: -0.3, z: 10, color: 0x3a3458 }, hills: true, clouds: true, props: { crate: 0xd8b8a8, trunk: 0x9a8ac8, rubble: 0xb0a0b8, apples: false }, extras: bolts,
    tick: (t) => mats.forEach((m, i) => { m.uniforms.t.value = t; const on = Math.sin(t * (1.3 + i * 0.37) + i * 2.1) + Math.sin(t * 3.1 + i); m.uniforms.k.value = on > 0.35 ? 1 : 0; bolts[i].visible = on > 0.35; }) };
}

function symmetry(): Venue {
  const S: Geo[] = [], C: Geo[] = [], E: Geo[] = [], IV = 0xf4e6ff, VI = 0x7a58c8, GD = 0xffcf5a;
  // everything exists twice: the hall is its own mirror image
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const x = s * (6.4 + i * 1.7), z = -6.5 - i * 5, h = 5.4 + i * 1.3; S.push(paint(new THREE.CylinderGeometry(0.42, 0.62, h, 6).translate(x, h / 2, z), i % 2 ? VI : IV, M.stone, (y) => 0.7 + 0.35 * (y / h)), cyl(0.85, 0.95, 0.36, x, 0.18, z, GD, M.metal, 6), paint(new THREE.OctahedronGeometry(0.62).scale(1, 1.4, 1).translate(x, h + 1.15, z), GD, M.metal)); E.push(paint(new THREE.CylinderGeometry(0.44, 0.5, 0.12, 6).translate(x, h * 0.62, z), 0x9ff4ff)); }
    for (let i = 0; i < 6; i++) { const x = s * (3.2 + i * 2.6), y = 5.5 + ((i * 7) % 5) * 1.1, z = -20 - (i % 3) * 5; S.push(paint((i % 2 ? new THREE.IcosahedronGeometry(0.5 + (i % 3) * 0.16) : new THREE.OctahedronGeometry(0.66)).translate(x, y, z), [IV, GD, 0x58d8d0][i % 3], M.stone)); }
    C.push(paint(new THREE.CylinderGeometry(0.02, 0.62, 1.05, 4).rotateY(Math.PI / 4).translate(s * 4.6, 0.52, -5.8), GD, M.metal), paint(new THREE.CylinderGeometry(0.62, 0.02, 1.05, 4).rotateY(Math.PI / 4).translate(s * 4.6, 1.62, -5.8), IV, M.stone));
  }
  for (let k = 0; k < 3; k++) S.push(paint(new THREE.TorusGeometry(9 + k * 2.6, 0.12, 4, 6).rotateZ(Math.PI / 6).translate(0, 6, -28 - k * 3), k % 2 ? GD : VI, M.metal));
  const gold = new THREE.MeshBasicMaterial({ color: GD }), ivory = new THREE.MeshBasicMaterial({ color: 0xd8c8ff }), rings = [3.4, 2.75, 2.1].map((R, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 6, 48), i % 2 ? ivory : gold); m.position.set(0, 5.4, -19); return m; });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95), new THREE.MeshBasicMaterial({ color: 0xfff6d8, wireframe: true })); core.position.set(0, 5.4, -19); const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6), new THREE.MeshBasicMaterial({ color: 0xffe08a })); heart.position.copy(core.position);
  return { name: 'Hall of Symmetry', place: 'Göttingen, 1918', sky: 'cosmos', S, C, E, floor: (c, Q) => {
      c.fillStyle = '#e8dcf4'; c.fillRect(0, 0, Q, Q); const n = 6, w = Q / n, h = w * 1.1547 * 0.75, rows = Math.round(Q / h), H = Q / rows, R = w / 1.7321;
      for (let y = -1; y <= rows; y++) for (let x = -1; x <= n; x++) { const px = (x + ((((y % 2) + 2) % 2) ? 0.5 : 0)) * w + w / 2, py = y * H + H / 2, pal = [['#fbf4ff', '#cdb8ee', '#8f6fd0'], ['#fff0c4', '#f0c468', '#c08a38'], ['#d8fbf6', '#7fd8d0', '#3f9c9c']][((((x + (((y % 2) + 2) % 2) * 2 + y) % 3) + 3) % 3)]; for (let f = 0; f < 3; f++) { const a = f * 2.0944 + 0.5236; c.fillStyle = pal[f]; c.beginPath(); c.moveTo(px, py); for (const k of [0, 1, 2]) c.lineTo(px + Math.cos(a + k * 1.0472) * R, py + Math.sin(a + k * 1.0472) * R); c.closePath(); c.fill(); c.strokeStyle = 'rgba(60,36,96,.55)'; c.lineWidth = 3; c.stroke(); } }
      weather(c, Q, 119, 4, 'rgba(70,40,110,.4)'); }, repeat: [9, 9.2], far: -31.6, beyond: null, hills: false, clouds: false, props: { crate: 0xd0b8ff, trunk: 0xffd880, rubble: 0xe8d8ff, apples: false }, extras: [...rings, core, heart],
    tick: (t) => { rings.forEach((r, i) => r.rotation.set(t * (0.31 + i * 0.13), t * (0.43 - i * 0.17), 0)); core.rotation.set(t * 0.3, t * 0.4, 0); } };
}
/* merged by position + colour only; used for the unlit rainbow */
function mergeAll(g: Geo[]): Geo { const p: number[] = [], c: number[] = []; for (const q of g) { p.push(...q.attributes.position.array); c.push(...q.attributes.color.array); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return o; }

export const VENUES: Record<FighterId, () => Venue> = { gupta: throneRoom, newton: orchard, einstein: station, galileo: pisa, raman: ship, archimedes: harbour, curie: shed, tesla: coilLab, noether: symmetry, aryabhata: kusumapura, bhaskara: ujjain, sushruta: varanasi, patanjali: hermitage, hawking: party, ramanujan: kumbakonam, ravan: goldenLanka };
