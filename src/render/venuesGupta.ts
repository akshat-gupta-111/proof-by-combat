import * as THREE from 'three';
import { bar, box, canvasTex, cyl, paint, ring, type Geo } from './kit';
import { MAT as M, rng } from './textures';
import { weather, type Venue } from './venues';

/* Gupta Ji's home ground: a throne between server racks, somewhere on localhost. */
const INK = 0x141828, STEEL = 0x2a3350, PALE = 0x5a6a98, BLUE = 0x4ab8ff, ICE = 0xb8ecff, CLAY = 0xff9a5a;
export const THRONE_Z = -7.4;

/** steps, seat and a back of tall blades; the seat's top is 1.02 above the ground */
export function throne(S: Geo[], E: Geo[], z = THRONE_Z): void {
  S.push(box(5.2, 0.22, 3.2, 0, 0.11, z, STEEL, M.stone), box(3.9, 0.22, 2.4, 0, 0.33, z - 0.2, INK, M.stone), box(1.5, 0.5, 1.15, 0, 0.72, z - 0.35, STEEL, M.iron), box(1.24, 0.1, 1.0, 0, 0.99, z - 0.28, 0x6e1a2c, M.leather));
  E.push(box(5.22, 0.035, 0.03, 0, 0.2, z + 1.6, BLUE), box(3.92, 0.035, 0.03, 0, 0.42, z + 1.01, BLUE), box(1.52, 0.03, 0.03, 0, 0.9, z + 0.235, BLUE));
  for (const s of [-1, 1]) { S.push(box(0.26, 0.55, 1.1, s * 0.82, 1.2, z - 0.35, INK, M.iron), box(0.34, 0.09, 1.2, s * 0.82, 1.5, z - 0.33, PALE, M.iron)); E.push(box(0.05, 0.36, 0.03, s * 0.82, 1.2, z + 0.21, BLUE)); }
  for (let i = -4; i <= 4; i++) { const h = 3.5 - Math.abs(i) * 0.3, x = i * 0.27; S.push(box(0.22, h, 0.2, x * 1.12, 0.9 + h / 2, z - 0.95 - Math.abs(i) * 0.02, i % 2 ? STEEL : INK, M.iron), paint(new THREE.ConeGeometry(0.15, 0.5, 4).rotateY(Math.PI / 4).translate(x * 1.12, 1.13 + h, z - 0.95), PALE, M.iron)); if (i % 2 === 0) E.push(box(0.035, h * 0.7, 0.02, x * 1.12, 1.1 + h / 2, z - 0.84, BLUE)); }
}

export function throneRoom(): Venue {
  const S: Geo[] = [], C: Geo[] = [], E: Geo[] = [], r = rng(613); throne(S, E);
  // two walls of server racks run away from the fight
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = s * (5.4 + i * 1.35), z = -6.6 - i * 1.7, h = 4.4 + i * 0.55; S.push(box(1.7, h, 1.5, x, h / 2, z, i % 2 ? STEEL : INK, M.iron), box(1.8, 0.14, 1.6, x, h + 0.05, z, PALE, M.iron));
    for (let k = 0; k < 10; k++) { const y = 0.45 + k * (h - 0.7) / 10; S.push(box(1.46, 0.26, 0.06, x, y, z + 0.77, 0x1a2036, M.iron)); for (let q = 0; q < 5; q++) if (r() < 0.62) E.push(box(0.07, 0.05, 0.02, x - 0.58 + q * 0.13, y, z + 0.81, r() < 0.14 ? CLAY : r() < 0.4 ? ICE : BLUE)); if (r() < 0.6) E.push(box(0.42, 0.03, 0.02, x + 0.42, y, z + 0.81, BLUE)); }
  }
  // cables sag from rack to rack
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { let a: [number, number, number] = [s * (5.4 + i * 1.35), 4.4 + i * 0.55, -6 - i * 1.7]; for (let k = 1; k <= 5; k++) { const t = k / 5, b: [number, number, number] = [s * (5.4 + (i + t) * 1.35) * (1 - Math.sin(t * Math.PI) * 0.22), 4.4 + (i + t) * 0.55 - Math.sin(t * Math.PI) * 0.9, -6 - (i + t) * 1.7]; S.push(bar(a, b, 0.05, i % 2 ? 0x6e1a2c : INK, M.leather, 5)); a = b; } }
  // working desks: laptops, mugs, one more laptop
  for (const s of [-1, 1]) {
    C.push(box(2.3, 0.1, 0.9, s * 3.75, 0.92, -5.5, 0x8a5a3c, M.wood)); for (const x of [-1, 1]) C.push(box(0.09, 0.9, 0.7, s * 3.75 + x, 0.45, -5.5, INK, M.iron));
    for (const q of [-0.6, 0.45]) { C.push(box(0.62, 0.035, 0.42, s * 3.75 + q, 0.99, -5.4, 0xaeb6c8, M.iron), paint(new THREE.BoxGeometry(0.62, 0.42, 0.03).rotateX(-0.25).translate(s * 3.75 + q, 1.2, -5.66), 0xaeb6c8, M.iron)); E.push(paint(new THREE.BoxGeometry(0.55, 0.35, 0.01).rotateX(-0.25).translate(s * 3.75 + q, 1.2, -5.638), 0x0c2a5a)); for (let k = 0; k < 5; k++) E.push(paint(new THREE.BoxGeometry(0.12 + r() * 0.3, 0.022, 0.01).translate(-0.05 + r() * 0.04, 0.12 - k * 0.058, 0.008).rotateX(-0.25).translate(s * 3.75 + q, 1.2, -5.636), [BLUE, ICE, CLAY][k % 3])); }
    C.push(cyl(0.09, 0.08, 0.17, s * 3.75 + 1, 1.05, -5.3, 0xf3e9da, M.stone, 12));
  }
  for (let i = 0; i < 6; i++) S.push(ring(8.4 + i * 1.3, 0.1, 0, 5, -20 - i * 2.4, i % 2 ? PALE : STEEL, M.iron, 40));
  // the big curved monitor behind the throne, scrolling the game's own rules
  const code = canvasTex(1024, 1024, (c) => {
    c.fillStyle = '#050d22'; c.fillRect(0, 0, 1024, 1024); c.font = '600 27px ui-monospace, Menlo, Consolas, monospace'; const K = ['while (true) {', '  const rival = next(scientists);', '  await fight(rival);', '  if (won) unlock(rival);', '  exp += lessons.length;', '}', '', 'function aura(level: number) {', "  if (level > 19) return 'robot';", "  return level > 3 ? 'blue eyes' : 'human';", '}', '', '@guard(policy)', 'def swing(move):', '  return deny(move)', ''];
    for (let i = 0; i < 32; i++) for (let q = 0; q < 2; q++) { const s = K[(i + q * 7) % K.length]; c.fillStyle = s.startsWith('@') || s.startsWith('def') ? '#ffb060' : i % 5 === 1 ? '#8affc8' : i % 3 ? '#6fd0ff' : '#e4f6ff'; c.fillText(s, 24 + q * 520, 28 + i * 32, 470); }
  }); code.wrapT = THREE.RepeatWrapping;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 7.4, 40, 1, true, Math.PI - 0.62, 1.24).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ map: code, side: THREE.DoubleSide, fog: false, color: 0xb8c8e8 })); wall.position.set(0, 6.1, -2.4);
  // the AI that set him the task looks on
  const eye = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t; varying vec2 u; void main(){ vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x); float blink=smoothstep(.0,.06,abs(fract(t*.13)-.5)); vec2 q=p-vec2(sin(t*.6)*.09,cos(t*.43)*.04); float i=length(q); float lid=smoothstep(.02,0.,abs(abs(p.y)-.46*blink*(1.-p.x*p.x)))*step(abs(p.x),1.); float ins=step(abs(p.y),.46*blink*(1.-p.x*p.x)); float w=lid*1.3+ins*(smoothstep(.03,0.,abs(i-.3))*1.2+smoothstep(.3,.08,i)*(.45+.35*sin(atan(q.y,q.x)*22.+t*2.))+smoothstep(.1,.07,i)*1.6)+smoothstep(.02,0.,abs(r-.94))*step(.5,fract(a*1.9099+t*.12))*.7; gl_FragColor=vec4(mix(vec3(.16,.5,1.),vec3(.85,.97,1.),smoothstep(.9,1.6,w))*w*(.88+.12*sin(u.y*220.+t*8.)),1.); }' });
  const eq = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), eye); eq.position.set(0, 7.1, -9.6);
  return { name: 'The Throne Room', place: 'localhost, today', sky: 'night', S, C, E, floor: (c, Q) => {
      c.fillStyle = '#1c2440'; c.fillRect(0, 0, Q, Q); const rr = rng(71), n = 4, w = Q / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = rr() * 14; c.fillStyle = `rgb(${34 + k},${43 + k},${76 + k})`; c.fillRect(x * w + 4, y * w + 4, w - 8, w - 8); c.fillStyle = 'rgba(170,200,255,.12)'; c.fillRect(x * w + 4, y * w + 4, w - 8, 5); }
      weather(c, Q, 77, 5, 'rgba(8,12,28,.6)'); c.lineCap = 'round'; for (let i = 0; i < 26; i++) { let x = Math.floor(rr() * 16) * 64 + 32, y = Math.floor(rr() * 16) * 64 + 32; c.strokeStyle = i % 5 ? 'rgba(74,184,255,.75)' : 'rgba(255,154,90,.7)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { if (rr() < 0.5) x += rr() < 0.5 ? 64 : -64; else y += rr() < 0.5 ? 64 : -64; c.lineTo(x, y); } c.stroke(); c.fillStyle = '#c8f0ff'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
    }, repeat: [9, 9.2], far: -30, beyond: null, hills: false, clouds: false, props: { crate: 0x8a9ac8, trunk: 0x6a7ab0, rubble: 0x7a8ac0, apples: false }, extras: [wall, eq],
    tick: (t) => { code.offset.y = -t * 0.02; eye.uniforms.t.value = t; }, air: { colors: [0x6fd8ff, 0xb8ecff, 0xffb070], fall: -0.5, size: 0.07 } };
}
