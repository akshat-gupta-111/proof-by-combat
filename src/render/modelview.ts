import * as THREE from 'three';
import { loadFighter } from './model';
import { BLOWS, CAST, GUARDED, IDLE, WIN, type Pose } from './poses';
import type { FighterId } from '../sim/types';
const RAD = Math.PI / 180;
/** put a freshly loaded model into a pose: `idle`, `win`, `guard`, `blow1` to `blow3`, or a law such as `force0` (wind-up) and `force1` (release) */
function stand(root: THREE.Object3D, id: FighterId, name: string): Pose {
  const n = Number(name.at(-1)), law = name.slice(0, -1), q: Pose = name === 'win' ? WIN[id] : name === 'guard' ? GUARDED[id] ?? IDLE[id] : law === 'blow' ? BLOWS[id]?.[n - 1].p ?? IDLE[id] : CAST[`${id}.${law}`]?.[n] ?? IDLE[id];
  for (const [bone, r] of Object.entries(q)) if (Array.isArray(r)) root.getObjectByName(bone)?.rotation.set(r[0] * RAD, r[1] * RAD, r[2] * RAD);
  const h = root.getObjectByName('hips'); if (h) h.position.y = 1 + (q.y ?? 0); return q;
}
// Dev-only turntable: /model.html
const r = new THREE.WebGLRenderer({ antialias: true, stencil: true });
r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color(0x9fd0e8);
s.add(new THREE.HemisphereLight(0xfff4e0, 0x8a86b8, 1.5));
const d = new THREE.DirectionalLight(0xfff0d0, 2.6); d.position.set(3, 5, 4); s.add(d);
const q = new URLSearchParams(location.search);
const face = q.has('face');
if (q.has('portrait')) await portrait(q.get('portrait') as FighterId);
if (q.has('place')) await landscape(q.get('place') as FighterId);

/** Ravan before his change, with `&man`: the further heads and arms folded away */
function fold(o: THREE.Object3D): void { o.traverse((k) => { if (/^x[ah][LR]\d/.test(k.name)) k.scale.setScalar(0.001); }); }
const cam = new THREE.PerspectiveCamera(face ? 16 : 30, innerWidth / innerHeight, 0.1, 50);
cam.position.set(0, face ? 1.75 : 1.1, face ? 6 : 6.4); cam.lookAt(0, face ? 1.72 : 0.98, 0);
let i = 0;
const ids = (q.get('ids') ?? 'newton,einstein').split(',') as FighterId[], turns = ids.length > 3 ? [0.35] : [0, 0.75, face ? 1.57 : 2.9], n = ids.length * turns.length;
for (const id of ids) for (const a of turns) {
  const { SkeletonUtils } = { SkeletonUtils: await import('three/examples/jsm/utils/SkeletonUtils.js') };
  const m = await loadFighter(id); if (q.has('man')) fold(m.root); else if (id === 'ravan') m.cel.userData.wake.value = 1;
  const c = SkeletonUtils.clone(m.root), as = q.get('pose'); if (as) { const o = stand(c, id, as); c.rotation.order = 'YXZ'; c.rotation.x = -(o.tilt ?? 0) * RAD; } c.position.x = (i++ - (n - 1) / 2) * (face ? 0.52 : as ? 1.4 : 0.95); c.rotation.y = a; s.add(c);
}
r.render(s, cam); (window as any).ready = true;

/** transparent head-and-shoulders shot, shown with a save link: put the file in public/faces */
async function portrait(id: FighterId): Promise<void> {
  const S = 384, R = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true, preserveDrawingBuffer: true }); R.setSize(S * 2, S * 2, false); R.setClearColor(0, 0);
  const sc = new THREE.Scene(), l = new THREE.DirectionalLight(0xfff0d0, 2.6); l.position.set(3, 4, 5); sc.add(l, new THREE.HemisphereLight(0xfff4e0, 0x8a86b8, 1.7));
  const m = await loadFighter(id), c = new THREE.PerspectiveCamera(19, 1, 0.1, 20); m.shadow.visible = false; m.root.rotation.y = 0.42; const ten = id === 'ravan' && !q.has('man'); if (q.has('man')) fold(m.root); else if (ten) { m.cel.userData.wake.value = 1; c.fov = 31; c.updateProjectionMatrix(); } sc.add(m.root); const y = id === 'hawking' ? stand(m.root, id, 'idle').y! + 0.02 : 0; c.position.set(0, 1.76 + y, 2.5); c.lookAt(0, 1.71 + y, 0); R.render(sc, c);
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, S, S); const a = document.createElement('a'); a.id = 'shot'; a.href = cv.toDataURL('image/webp', 0.86); a.download = `${id}${ten ? '-ten' : ''}.webp`; a.textContent = `Save ${a.download}`; a.style.cssText = 'position:fixed;left:16px;top:16px;font:700 20px sans-serif'; a.append(cv); document.body.append(a);
}

/** empty arena at the menu camera's height, for the location screen: put the file in public/places */
async function landscape(id: FighterId): Promise<void> {
  const [{ Arena }, { Mirror }] = await Promise.all([import('./arena'), import('./mirror')]), W = 480, H = 300;
  const R = new THREE.WebGLRenderer({ antialias: true, stencil: true, preserveDrawingBuffer: true }); R.setSize(W * 2, H * 2, false); R.shadowMap.enabled = true;
  const sc = new THREE.Scene(), mirror = new Mirror(), arena = new Arena(sc, mirror), c = new THREE.PerspectiveCamera(46, W / H, 0.1, 400); mirror.configure(0.5, W * 2, H * 2); arena.setShadow(1024); arena.use(id); arena.setSky('day'); arena.dim = 0; arena.setAir(18, 1, 1, W * 2, H * 2); arena.update(2, 60);
  c.position.set(0, 2.1, 8.5); c.lookAt(0, 2.3, 0); for (let i = 0; i < 40; i++) arena.before(R, c, 2 + i / 30, 1 / 30, W / H, H * 2, 0); mirror.render(R, sc, c); R.render(sc, c);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, W, H);
  const a = document.createElement('a'); a.id = 'shot'; a.href = cv.toDataURL('image/webp', 0.82); a.download = `${id}.webp`; a.textContent = `Save ${id}.webp`; a.style.cssText = 'position:fixed;left:16px;top:16px;font:700 20px sans-serif'; a.append(cv); document.body.append(a);
}
