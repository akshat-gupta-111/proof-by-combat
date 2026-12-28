import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, box, cyl, paint, ring, type Geo } from './kit';
import { MAT as M, rng } from './textures';
import { weather, type Venue } from './venues';

/* Golden Lanka, as an AI would rebuild it from every description it has read: perfect gold, and cubes where the text ran out. */
const GOLD = 0xe8a83a, DEEP = 0xb46a20, PALE = 0xffd884, WINE = 0x7a1a2c, DARK = 0x3a1424, RED = 0xff3a2a, LAMP = 0xffd88a;

export function goldenLanka(): Venue {
  const S: Geo[] = [], C: Geo[] = [], E: Geo[] = [], r = rng(1010);
  const dome = (R: number, x: number, y: number, z: number) => { const pts = [[1, 0], [1.12, 0.22], [1.08, 0.5], [0.8, 0.82], [0.42, 1.06], [0.14, 1.26], [0.05, 1.6], [0, 1.85]].map(([a, b]) => new THREE.Vector2(a * R, b * R)); S.push(paint(new THREE.LatheGeometry(pts, 18).translate(x, y, z), GOLD, M.metal, (h) => 0.72 + ((h - y) / R) * 0.24), ring(R * 1.04, R * 0.08, 0, 0, 0, PALE, M.metal, 20).rotateX(Math.PI / 2).translate(x, y + 0.02, z)); };
  /** a storey: wall, cornice, columns and lit arches in front */
  const storey = (w: number, h: number, d: number, x: number, y: number, z: number, n: number) => {
    S.push(box(w, h, d, x, y + h / 2, z, DEEP, M.stone), box(w + 0.5, 0.22, d + 0.5, x, y + h, z, PALE, M.metal), box(w + 0.3, 0.18, d + 0.3, x, y + 0.09, z, WINE, M.stone));
    for (let i = 0; i <= n; i++) { const cx = x - w / 2 + (i / n) * w; S.push(cyl(0.13, 0.17, h - 0.3, cx, y + h / 2, z + d / 2 + 0.14, GOLD, M.metal, 8), box(0.46, 0.14, 0.4, cx, y + h - 0.2, z + d / 2 + 0.14, PALE, M.metal)); if (i < n) { const mx = cx + w / n / 2, aw = Math.min(0.9, (w / n) * 0.52); E.push(box(aw, h * 0.5, 0.04, mx, y + h * 0.36, z + d / 2 + 0.03, LAMP), paint(new THREE.CircleGeometry(aw / 2, 10, 0, Math.PI).translate(mx, y + h * 0.61, z + d / 2 + 0.05), LAMP)); } }
  };
  // the palace: five shrinking storeys, a dome on each corner
  let y = 1.3; const Z = -17; for (let k = 0; k < 9; k++) S.push(box(15 - k * 0.2, 0.15, 1, 0, 0.075 + k * 0.15, Z + 9 - k * 0.62, k % 2 ? 0xc07a34 : 0xd89444, M.stone));
  for (let k = 0; k < 5; k++) { const w = 17 - k * 3.3, h = 2.7 - k * 0.22, d = 6.4 - k * 0.8; storey(w, h, d, 0, y, Z, 8 - k); y += h; if (k < 4) for (const s of [-1, 1]) dome(0.72, s * (w / 2 - 0.75), y + 0.1, Z + d / 2 - 0.8); } dome(1.7, 0, y + 0.1, Z);
  // side towers, city behind, a wall to the sea
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (11.5 + i * 4.6), z = -14 - i * 4, h = 6.6 + ((i * 7) % 3) * 1.6; S.push(cyl(1.15, 1.4, h, x, h / 2, z, i % 2 ? DEEP : 0xcf8a30, M.stone, 12)); for (let k = 1; k < 4; k++) S.push(cyl(1.42, 1.42, 0.2, x, (h * k) / 4, z, PALE, M.metal, 12)); for (let k = 0; k < 3; k++) E.push(box(0.5, 0.9, 0.05, x, h * (0.16 + k * 0.25), z + 1.36, LAMP)); dome(1.35, x, h, z); }
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 76, z = -31 - r() * 14, h = 3 + r() * 8, w = 2 + r() * 2.4; S.push(box(w, h, w, x, h / 2, z, [0xa85c28, 0x8a3c30, 0xc07a34][i % 3], M.stone), paint(new THREE.SphereGeometry(w * 0.46, 10, 7, 0, 6.283, 0, 1.57).scale(1, 1.3, 1).translate(x, h, z), GOLD, M.metal)); for (let k = 0; k < 3; k++) if (r() < 0.7) E.push(box(0.3, 0.45, 0.04, x + (k - 1) * 0.6, h * (0.3 + r() * 0.5), z + w / 2 + 0.02, LAMP)); }
  // two veena-bearing pillars and tall lamps frame the fight
  for (const s of [-1, 1]) { C.push(cyl(0.34, 0.46, 5.2, s * 5.6, 2.6, -6.4, GOLD, M.metal, 14), box(1.3, 0.3, 1.3, s * 5.6, 0.15, -6.4, WINE, M.stone), box(1.15, 0.26, 1.15, s * 5.6, 5.3, -6.4, PALE, M.metal), ball(0.4, s * 5.6, 5.8, -6.4, RED, M.metal, 14)); for (let k = 0; k < 6; k++) C.push(ring(0.42, 0.05, 0, 0, 0, PALE, M.metal, 16).rotateX(Math.PI / 2).translate(s * 5.6, 0.8 + k * 0.78, -6.4)); C.push(cyl(0.05, 0.09, 1.9, s * 3.1, 0.95, -6.8, DEEP, M.metal, 8), paint(new THREE.CylinderGeometry(0.42, 0.14, 0.24, 14).translate(s * 3.1, 1.95, -6.8), GOLD, M.metal)); E.push(paint(new THREE.ConeGeometry(0.17, 0.6, 9).translate(s * 3.1, 2.35, -6.8), 0xffb040), paint(new THREE.ConeGeometry(0.08, 0.34, 8).translate(s * 3.1, 2.26, -6.66), 0xfff0b0)); }
  // where the city comes apart: red cells climbing out of the gold
  for (let i = 0; i < 130; i++) { const s = r() < 0.5 ? -1 : 1, q = 0.16 + r() * 0.5, x = s * (7.2 + r() * 11), yy = Math.pow(r(), 1.5) * 9, z = -9.5 - r() * 7; (r() < 0.45 ? E : S).push(box(q, q, q, x, yy + q / 2, z, r() < 0.6 ? RED : r() < 0.5 ? DARK : 0x5a0f1a, r() < 0.45 ? 0 : M.iron)); }
  const flock = [0, 1, 2].map((k) => { const G: Geo[] = []; for (let i = 0; i < 34; i++) { const a = r() * 6.28, R = 1.5 + r() * 5.5, q = 0.1 + r() * 0.34; G.push(box(q, q, q, Math.cos(a) * R * 1.6, (r() - 0.5) * 6, Math.sin(a) * R * 0.6, [RED, 0xffa03a, 0x5ac8ff][(r() * 2.25) | 0])); } const m = new THREE.Mesh(mergeGeometries(G), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.position.set((k - 1) * 11, 9 + (k % 2) * 2, -22); return m; });
  return { name: 'Golden Lanka', place: 'rebuilt by an AI', sky: 'sunset', S, C, E, floor: (c, Q) => {
      c.fillStyle = '#5a2230'; c.fillRect(0, 0, Q, Q); const rr = rng(33), n = 4, w = Q / n;
      for (let yy = 0; yy < n; yy++) for (let x = 0; x < n; x++) { const k = rr() * 20, alt = (x + yy) % 2; c.fillStyle = alt ? `rgb(${168 + k},${92 + k},${52 + k * 0.6})` : `rgb(${132 + k},${50 + k * 0.6},${54 + k * 0.6})`; c.fillRect(x * w + 5, yy * w + 5, w - 10, w - 10); c.strokeStyle = 'rgba(255,206,110,.8)'; c.lineWidth = 6; c.strokeRect(x * w + 26, yy * w + 26, w - 52, w - 52);
        if (alt) { c.save(); c.translate(x * w + w / 2, yy * w + w / 2); for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.ellipse(0, -44, 14, 32, 0, 0, 7); c.fillStyle = i % 2 ? 'rgba(255,214,120,.9)' : 'rgba(255,170,70,.85)'; c.fill(); } c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fillStyle = '#a81c2c'; c.fill(); c.restore(); } }
      weather(c, Q, 210, 7, 'rgba(40,10,20,.55)'); c.lineCap = 'square'; for (let i = 0; i < 40; i++) { const g = 32, x = Math.floor((rr() * Q) / g) * g, z = Math.floor((rr() * Q) / g) * g; c.fillStyle = i % 3 ? 'rgba(255,58,42,.75)' : 'rgba(30,8,14,.7)'; c.fillRect(x + 3, z + 3, g - 6, g - 6); }
    }, repeat: [9, 5.2], far: -8.6, beyond: { y: -0.03, z: 0, color: 0x8a3c34 }, hills: false, clouds: true, props: { crate: 0xf0a84a, trunk: 0xc87830, rubble: 0xe89a4a, apples: false }, extras: flock,
    tick: (t) => flock.forEach((m, i) => { m.rotation.y = t * (0.07 + i * 0.03) * (i % 2 ? -1 : 1); m.position.y = 9 + (i % 2) * 2 + Math.sin(t * 0.5 + i * 2) * 0.6; }), air: { colors: [0xffc04a, 0xff5a3a, 0xffe8b0], fall: -0.45, size: 0.075 } };
}
