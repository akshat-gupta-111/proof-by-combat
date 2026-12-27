import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { REFLECT } from './mirror';
import { celMaterial, inkMaterial } from './toon';
import { G } from '../sim/tuning';

type Kind = 'crate' | 'trunk' | 'apple' | 'plank' | 'rubble';
interface Item { body: CANNON.Body; kind: Kind; i: number; on: boolean; home: [number, number, number, number]; life: number; s: number }
const rand = (a: number, b: number) => a + Math.random() * (b - a);
// collision groups: rubble only ever meets the ground, which keeps the pair count tiny
const GROUND = 1, SOLID = 2, SCRAP = 4, ACTOR = 8;
const CR = 0.4, TR = [0.46, 0.25, 0.19] as const;

const LAYOUT: { crate: [number, number, number, number][]; trunk: [number, number, number, number][]; apple: [number, number, number, number][] } = {
  crate: [[8.35, 0.4, 0, 0.1], [-8.35, 0.4, 0, -0.1], [8.45, 1.2, -0.05, -0.2], [-8.45, 1.2, -0.05, 0.25], [-5.5, 0.4, -2.5, 0.1], [-4.6, 0.4, -2.65, -0.15], [-5.05, 1.2, -2.55, 0.3], [2.9, 0.4, -2.9, 0.2]],
  trunk: [[5.3, 0.25, -2.4, 0.1], [5.25, 0.75, -2.4, -0.25], [4.2, 0.25, -2.7, 0.35], [-2.3, 0.25, -2.9, -0.2], [9.3, 0.25, -0.5, 0.4], [-9.3, 0.25, -0.5, 0.2]],
  apple: [[2.7, 0.93, -2.8, 0], [2.96, 0.93, -2.75, 0], [3.1, 0.93, -2.98, 0], [2.82, 0.93, -3.03, 0], [2.9, 1.14, -2.88, 0], [2.3, 0.13, -2.4, 0], [3.6, 0.13, -2.5, 0], [1.9, 0.13, -2.7, 0]],
};
const COUNT: Record<Kind, number> = { crate: LAYOUT.crate.length, trunk: LAYOUT.trunk.length, apple: LAYOUT.apple.length, plank: 20, rubble: 34 };

const tint = (g: THREE.BufferGeometry, c: number, mat: number) => {
  const s = g.index ? g.toNonIndexed() : g, n = s.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3), m = new Float32Array(n).fill(mat);
  for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
  s.deleteAttribute('uv'); s.setAttribute('color', new THREE.BufferAttribute(a, 3)); s.setAttribute('mat', new THREE.BufferAttribute(m, 1)); return s;
};
const WOOD = 9, LEATHER = 5, METAL = 6, STONE = 8, SKIN = 1;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, m: number) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, m);
const GEO: Record<Kind, () => THREE.BufferGeometry> = {
  crate: () => {
    const g = [box(0.74, 0.74, 0.74, 0, 0, 0, 0xb9793f, WOOD)], e = 0.355;
    for (const a of [-e, e]) for (const b of [-e, e]) g.push(box(0.8, 0.09, 0.09, 0, a, b, 0x8a5128, WOOD), box(0.09, 0.8, 0.09, a, 0, b, 0x8a5128, WOOD), box(0.09, 0.09, 0.8, a, b, 0, 0x8a5128, WOOD));
    for (const z of [-0.375, 0.375]) g.push(tint(new THREE.BoxGeometry(0.98, 0.08, 0.03).rotateZ(0.785).translate(0, 0, z), 0x9a5d30, WOOD));
    return mergeGeometries(g);
  },
  trunk: () => mergeGeometries([box(0.9, 0.48, 0.36, 0, 0, 0, 0x7a3a30, LEATHER), box(0.07, 0.5, 0.38, -0.25, 0, 0, 0xd9a441, LEATHER), box(0.07, 0.5, 0.38, 0.25, 0, 0, 0xd9a441, LEATHER), box(0.24, 0.05, 0.06, 0, 0.27, 0, 0x3a2430, LEATHER), box(0.1, 0.09, 0.04, 0, 0.06, 0.19, 0xe8c25a, METAL)]),
  apple: () => mergeGeometries([tint(new THREE.SphereGeometry(0.13, 12, 9).scale(1, 0.92, 1), 0xdc3428, SKIN), box(0.018, 0.09, 0.018, 0, 0.14, 0, 0x5a3420, WOOD)]),
  plank: () => box(0.78, 0.045, 0.15, 0, 0, 0, 0xa86a36, WOOD),
  rubble: () => tint(new THREE.DodecahedronGeometry(0.5, 0), 0xd2bb8c, STONE),
};

/**
 * Everything loose on the platform, simulated with real rigid bodies. Purely visual:
 * it is told what the fight did and can never push back on it, so the sim stays deterministic.
 */
export class PropWorld {
  readonly group = new THREE.Group();
  onBreak: (x: number, y: number, z: number) => void = () => {};
  private world = new CANNON.World({ gravity: new CANNON.Vec3(0, -G, 0), allowSleep: true });
  private items: Item[] = []; private byKind = {} as Record<Kind, Item[]>;
  private meshes = {} as Record<Kind, THREE.InstancedMesh>;
  private actors: CANNON.Body[] = []; private train: CANNON.Body;
  private broken: Item[] = []; private next: Record<'plank' | 'rubble', number> = { plank: 0, rubble: 0 };
  private m = new THREE.Matrix4(); private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private sc = new THREE.Vector3(); private f = new CANNON.Vec3();
  private dirty = true;

  constructor() {
    const w = this.world; w.broadphase = new CANNON.SAPBroadphase(w); (w.broadphase as CANNON.SAPBroadphase).axisIndex = 0; (w.solver as CANNON.GSSolver).iterations = 7;
    w.defaultContactMaterial.friction = 0.42; w.defaultContactMaterial.restitution = 0.24;
    w.addBody(new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), quaternion: new CANNON.Quaternion().setFromEuler(-Math.PI / 2, 0, 0), collisionFilterGroup: GROUND }));
    const shapes: Record<Kind, () => CANNON.Shape> = { crate: () => new CANNON.Box(new CANNON.Vec3(CR, CR, CR)), trunk: () => new CANNON.Box(new CANNON.Vec3(...TR)), apple: () => new CANNON.Sphere(0.13), plank: () => new CANNON.Box(new CANNON.Vec3(0.39, 0.03, 0.075)), rubble: () => new CANNON.Sphere(0.36) };
    const mass: Record<Kind, number> = { crate: 6, trunk: 4, apple: 0.3, plank: 0.8, rubble: 1 };
    for (const kind of Object.keys(COUNT) as Kind[]) {
      const mesh = new THREE.InstancedMesh(GEO[kind](), celMaterial(0x4a3a20), COUNT[kind]); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.layers.enable(REFLECT); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh); this.meshes[kind] = mesh; this.byKind[kind] = [];
      if (kind === 'crate' || kind === 'trunk') { const ink = new THREE.InstancedMesh(mesh.geometry, inkMaterial(0.009), COUNT[kind]); ink.instanceMatrix = mesh.instanceMatrix; ink.frustumCulled = false; this.group.add(ink); }
      const scrap = kind === 'plank' || kind === 'rubble';
      for (let i = 0; i < COUNT[kind]; i++) {
        const body = new CANNON.Body({ mass: mass[kind], shape: shapes[kind](), collisionFilterGroup: scrap ? SCRAP : SOLID, collisionFilterMask: scrap ? GROUND : GROUND | SOLID | ACTOR, linearDamping: 0.08, angularDamping: kind === 'rubble' ? 0.6 : 0.25, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.4 });
        const it: Item = { body, kind, i, on: false, home: scrap ? [0, -40, 0, 0] : LAYOUT[kind as 'crate'][i], life: 0, s: 1 };
        if (kind === 'crate') body.addEventListener('collide', (e: { contact: CANNON.ContactEquation }) => { if (it.on && Math.abs(e.contact.getImpactVelocityAlongNormal()) > 8.5 && !this.broken.includes(it)) this.broken.push(it); });
        this.items.push(it); this.byKind[kind].push(it);
      }
    }
    for (let i = 0; i < 2; i++) { const b = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, collisionFilterGroup: ACTOR, collisionFilterMask: SOLID }); b.addShape(new CANNON.Sphere(0.4), new CANNON.Vec3(0, 0.45, 0)); b.addShape(new CANNON.Sphere(0.4), new CANNON.Vec3(0, 1.25, 0)); b.allowSleep = false; w.addBody(b); this.actors.push(b); }
    this.train = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, shape: new CANNON.Box(new CANNON.Vec3(4.4, 1.6, 1)), collisionFilterGroup: ACTOR, collisionFilterMask: SOLID, position: new CANNON.Vec3(0, -30, 0) }); this.train.allowSleep = false; w.addBody(this.train);
    this.reset();
  }

  /** repaint the loose props to suit the venue */
  theme(p: { crate: number; trunk: number; rubble: number; apples: boolean }): void {
    for (const [k, c] of [['crate', p.crate], ['plank', p.crate], ['trunk', p.trunk], ['rubble', p.rubble]] as const) (this.meshes[k].material as THREE.MeshToonMaterial).color.set(c);
    this.meshes.apple.visible = p.apples;
  }
  set gravity(k: number) { this.world.gravity.set(0, -G * k, 0); }

  private put(it: Item, on: boolean): void { if (on !== it.on) { on ? this.world.addBody(it.body) : this.world.removeBody(it.body); it.on = on; } this.dirty = true; }

  /** Rebuild the luggage piles for a new round. */
  reset(): void {
    this.broken.length = 0;
    for (const it of this.items) {
      const b = it.body, [x, y, z, r] = it.home, scrap = it.kind === 'plank' || it.kind === 'rubble';
      b.velocity.setZero(); b.angularVelocity.setZero(); b.position.set(x, y, z); b.quaternion.setFromEuler(0, r, 0); b.previousPosition.copy(b.position); b.interpolatedPosition.copy(b.position); b.interpolatedQuaternion.copy(b.quaternion); it.life = 0;
      this.put(it, !scrap); if (!scrap) b.sleep();
    }
  }

  private spawn(kind: 'plank' | 'rubble', x: number, y: number, z: number, v: [number, number, number], s: number): void {
    const list = this.byKind[kind], it = list[(this.next[kind] = (this.next[kind] + 1) % list.length)], b = it.body;
    b.position.set(x, y, z); b.previousPosition.copy(b.position); b.interpolatedPosition.copy(b.position); b.quaternion.setFromEuler(rand(0, 6), rand(0, 6), rand(0, 6)); b.interpolatedQuaternion.copy(b.quaternion);
    b.velocity.set(...v); b.angularVelocity.set(rand(-14, 14), rand(-14, 14), rand(-14, 14)); it.life = rand(3, 5); it.s = s;
    if (kind === 'rubble') { (b.shapes[0] as CANNON.Sphere).radius = 0.36 * s; b.updateBoundingRadius(); }
    this.put(it, true); b.wakeUp();
  }

  rubble(x: number, n: number, pow: number, dir = 0): void {
    for (let i = 0; i < n; i++) this.spawn('rubble', x + rand(-0.5, 0.5), 0.2, rand(-0.6, 0.5), [rand(-1, 1) * pow * 0.7 + dir * pow * 0.6, rand(0.5, 1.2) * pow, rand(-0.7, 0.35) * pow], rand(0.14, 0.42));
  }

  /** Radial shockwave: impulse falls off with the square of distance and lifts what it reaches. */
  blast(x: number, y: number, power: number, reach = 6): void {
    for (const it of this.items) {
      if (!it.on || it.kind === 'rubble') continue;
      const b = it.body, dx = b.position.x - x, dy = b.position.y - y + 0.7, dz = b.position.z, r2 = dx * dx + dy * dy + dz * dz;
      if (r2 > reach * reach) continue;
      const r = Math.sqrt(r2) || 1, dv = power / (1 + r2 * 0.22) / Math.sqrt(b.mass * 0.35 + 0.6);
      if (dv < 0.5) continue;
      b.wakeUp(); b.velocity.x += (dx / r) * dv; b.velocity.y += (Math.max(0.35, dy / r)) * dv; b.velocity.z += (dz / r) * dv * 0.7 - dv * 0.12;
      b.angularVelocity.x += rand(-1, 1) * dv; b.angularVelocity.y += rand(-1, 1) * dv; b.angularVelocity.z += rand(-1, 1) * dv;
      if (it.kind === 'crate' && dv > 5.2 && !this.broken.includes(it)) this.broken.push(it);
    }
    this.dirty = true;
  }

  /** GM/r² towards a point: loose luggage orbits and falls into the gravity well. */
  attract(x: number, y: number, gm: number): void {
    for (const it of this.items) {
      if (!it.on) continue;
      const b = it.body; this.f.set(x - b.position.x, y - b.position.y, -b.position.z); const r2 = Math.max(0.8, this.f.lengthSquared());
      if (r2 > 60) continue;
      b.wakeUp(); this.f.scale((gm * b.mass) / (r2 * Math.sqrt(r2)), this.f); b.applyForce(this.f);
    }
  }

  actor(i: number, x: number, y: number, vx: number, vy: number): void { const b = this.actors[i]; b.position.set(x, y, 0); b.velocity.set(vx, vy, 0); }
  loco(x: number | null, vx = 0): void { this.train.position.set(x === null ? 0 : x - Math.sign(vx) * 2.9, x === null ? -30 : 1.6, 0); this.train.velocity.set(x === null ? 0 : vx, 0, 0); }

  update(dt: number): void {
    if (dt > 0) {
      this.world.step(1 / 60, dt, 2);
      if (this.broken.length) { for (const it of this.broken) if (it.on) this.shatter(it); this.broken.length = 0; }
    }
    let awake = this.dirty; this.dirty = false;
    for (const it of this.items) {
      if (!it.on) continue;
      if (it.body.sleepState !== CANNON.Body.SLEEPING) awake = true;
      if (it.life > 0) { it.life -= dt; awake = true; if (it.life <= 0) this.put(it, false); }
      if (it.body.position.y < -2) this.put(it, false);
    }
    if (awake) this.write();
  }

  private shatter(it: Item): void {
    const { position: p, velocity: v } = it.body; this.put(it, false); this.onBreak(p.x, p.y, p.z);
    for (let k = 0; k < 5; k++) this.spawn('plank', p.x + rand(-0.3, 0.3), Math.max(0.15, p.y + rand(-0.3, 0.3)), p.z + rand(-0.3, 0.3), [v.x * 0.7 + rand(-3, 3), Math.abs(v.y) * 0.5 + rand(1.5, 5.5), v.z * 0.7 + rand(-2.5, 1.5)], 1);
  }

  private write(): void {
    for (const it of this.items) {
      const b = it.body, s = it.on ? it.s * (it.life > 0 ? Math.min(1, it.life * 2.5) : 1) : 0;
      this.m.compose(this.p.copy(b.interpolatedPosition as unknown as THREE.Vector3), this.q.copy(b.interpolatedQuaternion as unknown as THREE.Quaternion), this.sc.setScalar(s));
      this.meshes[it.kind].setMatrixAt(it.i, this.m);
    }
    for (const k in this.meshes) this.meshes[k as Kind].instanceMatrix.needsUpdate = true;
  }
}
