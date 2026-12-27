import * as THREE from 'three';
import { MAT } from './textures';

/** Tiny vertex-coloured geometry kit: every static thing in an arena is built from these and merged. */
export type Geo = THREE.BufferGeometry;
const col = new THREE.Color();
export function paint(g: Geo, c: number, mat: number = MAT.none, shade?: (y: number) => number): Geo {
  const src = g.index ? g.toNonIndexed() : g, n = src.attributes.position.count, a = new Float32Array(n * 3);
  col.set(c);
  for (let i = 0; i < n; i++) { const s = shade ? shade(src.attributes.position.getY(i)) : 1; a.set([col.r * s, col.g * s, col.b * s], i * 3); }
  src.setAttribute('color', new THREE.BufferAttribute(a, 3)); src.setAttribute('mat', new THREE.BufferAttribute(new Float32Array(n).fill(mat), 1)); src.deleteAttribute('uv');
  return src;
}
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, mat: number = 0, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c, mat);
export const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: number, mat: number = 0, seg = 10) => paint(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), c, mat);
export const ball = (r: number, x: number, y: number, z: number, c: number, mat: number = 0, seg = 10) => paint(new THREE.SphereGeometry(r, seg, Math.max(5, seg - 3)).translate(x, y, z), c, mat);
export const ring = (r: number, t: number, x: number, y: number, z: number, c: number, mat: number = 0, seg = 28, arc = Math.PI * 2) => paint(new THREE.TorusGeometry(r, t, 5, seg, arc).translate(x, y, z), c, mat);
/** a straight bar between two points */
export function bar(a: [number, number, number], b: [number, number, number], r: number, c: number, mat: number = 0, seg = 6): Geo {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return paint(g, c, mat);
}
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d', { willReadFrequently: true })!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
