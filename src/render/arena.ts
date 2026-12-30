import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FighterId } from '../sim/types';
import { celMaterial } from './toon';
import { ball, box, canvasTex, paint, type Geo } from './kit';
import { rng } from './textures';
import { floorMaterial, reflect, REFLECT, waterMaterial, type FloorLight, type Mirror } from './mirror';
import { AROUND, Surroundings } from './env';
import { Grade, Haze } from './haze';
import { Living } from './life';
import { LOOK, type Look } from './look';
import { Motes } from './motes';
import { VENUES, type Sky, type Venue } from './venues';
export type { Sky } from './venues';

interface Palette { top: number; mid: number; low: number; cloud: string; sun: number; amb: number; ground: number; sunK: number; ambK: number; fog: number; sea: number; hill: number; stars: number; disc: number }
const SKY: Record<Sky, Palette> = {
  day: { top: 0x1467d6, mid: 0x4fb8f5, low: 0xe8f8ff, cloud: '#ffffff', sun: 0xfff0cf, amb: 0xfff3dc, ground: 0x8f86b8, sunK: 2.9, ambK: 1.25, fog: 0xcfe8f2, sea: 0x2a9dd0, hill: 0x6da48c, stars: 0, disc: 0xffffff },
  sunset: { top: 0x3a2a8c, mid: 0xf0567e, low: 0xffd86a, cloud: '#ffc9b0', sun: 0xffc07a, amb: 0xffd6c0, ground: 0x7a5a9c, sunK: 2.6, ambK: 1.3, fog: 0xf3a08a, sea: 0xc8587e, hill: 0x7a4a88, stars: 0.12, disc: 0xfff0b0 },
  night: { top: 0x070b30, mid: 0x1c347c, low: 0x5a78d8, cloud: '#5468c8', sun: 0xcfdcff, amb: 0xb8c4ff, ground: 0x4a3f7c, sunK: 2.1, ambK: 1.25, fog: 0x3a4a8c, sea: 0x1b3a86, hill: 0x1f2c5c, stars: 0.9, disc: 0xf4f0ff },
  azure: { top: 0x0a4fc8, mid: 0x2f9cf4, low: 0xc8f2ff, cloud: '#ffffff', sun: 0xfff6dc, amb: 0xeaf4ff, ground: 0x7a90c8, sunK: 3, ambK: 1.3, fog: 0xa8dcf6, sea: 0x1f7fd8, hill: 0x4a8ac0, stars: 0, disc: 0xffffff },
  radium: { top: 0x0a1428, mid: 0x14304a, low: 0x1f5a54, cloud: '#2a5a68', sun: 0xc8ffd8, amb: 0xa8d8d0, ground: 0x3a5a6c, sunK: 1.7, ambK: 1.45, fog: 0x14283a, sea: 0x14343c, hill: 0x14283a, stars: 0.5, disc: 0xd8ffe8 },
  storm: { top: 0x140a34, mid: 0x3c2a7c, low: 0x9a6ad0, cloud: '#6a58b4', sun: 0xe0d0ff, amb: 0xc8b8f4, ground: 0x4a3a7c, sunK: 2.1, ambK: 1.35, fog: 0x4a3888, sea: 0x3a3458, hill: 0x2a2050, stars: 0.3, disc: 0xd8c8ff },
  cosmos: { top: 0x1a0c4c, mid: 0x7a3cc0, low: 0xffb8d8, cloud: '#c8a0f0', sun: 0xfff0d8, amb: 0xf0dcff, ground: 0x8a6ac8, sunK: 2.6, ambK: 1.35, fog: 0xc080d0, sea: 0x7a4cb8, hill: 0x5a38a0, stars: 1, disc: 0xfff0c8 },
};

/** Summer cumulus in three flat tones, the way a background painter would block them in. */
function cumulus(): THREE.CanvasTexture {
  const W = 2048, H = 512, t = canvasTex(W, H, (c) => {
    const r = rng(5), base = 430, puffs = (x: number, w: number, h: number, tone: string, dx: number, dy: number, k: number, seed: number) => {
      const q = rng(seed); c.fillStyle = tone; c.beginPath();
      for (let i = 0; i < 44; i++) { const u = q() * 2 - 1, v = q(), top = h * (1 - Math.abs(u) ** 1.6) * (0.72 + 0.28 * Math.sin(u * 9 + seed)), y = base - v * top, s = (14 + (1 - v * 0.5) * w * 0.17) * k * (0.7 + q() * 0.6); for (const o of [0, W, -W]) { c.moveTo(x + u * w + dx + s + o, y + dy); c.arc(x + u * w + dx + o, y + dy, s, 0, 7); } }
      c.fill();
    };
    for (let i = 0; i < 10; i++) { const x = (i + r() * 0.7) * (W / 10), big = i % 3 === 0, w = (big ? 170 : 90) + r() * 70, h = (big ? 300 : 100) + r() * 60, s = 40 + i * 17; puffs(x, w, h, '#8fa9d8', 0, 4, 1.06, s); puffs(x, w, h, '#cfe0f6', -5, -4, 0.95, s); puffs(x, w, h, '#ffffff', -12, -13, 0.76, s); }
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(0, base + 12, W, H); c.globalCompositeOperation = 'source-over';
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}

interface Built { v: Venue; group: THREE.Group; floor: THREE.Mesh; light: FloorLight; life: Living }

/** Lights, sky and the current venue. Each venue collapses into a handful of draw calls and is built once, on demand. */
export class Arena {
  readonly group = new THREE.Group();
  readonly sun = new THREE.DirectionalLight(); private amb = new THREE.HemisphereLight();
  private skyMat: THREE.ShaderMaterial; private clouds: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private sea: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private hills: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private far = new THREE.Group();
  private dimmer: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private built = new Map<FighterId, Built>(); private now!: Built; private id: FighterId | null = null; private mat = celMaterial(0x000000); private lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  private palette!: Palette; readonly around = new Surroundings(); readonly haze = new Haze(); readonly grade = new Grade(); readonly motes = new Motes(); private toSun = new THREE.Vector3(); look: Look = LOOK.einstein;

  constructor(private scene: THREE.Scene, private mirror: Mirror) {
    const g = this.group; scene.add(g);
    scene.fog = new THREE.Fog(0xffffff, 30, 260);
    g.add(this.sun, this.sun.target, this.amb, this.far); this.focus(0);
    const sc = this.sun.shadow; Object.assign(sc.camera, { left: -11.5, right: 11.5, top: 8.5, bottom: -6.5, near: 1, far: 34 }); sc.bias = -0.0006; sc.normalBias = 0.025; sc.radius = 3.2;

    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, d: { value: new THREE.Color() }, disc: { value: 1 }, stars: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 a,b,c,d; uniform float stars,t,disc; varying vec3 p;
        float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
        void main(){ vec3 n=normalize(p); float y=n.y; vec3 k=mix(c,b,smoothstep(-.02,.17,y)); k=mix(k,a,smoothstep(.13,.6,y));
        // painted sun with slowly turning rays
        vec2 s=n.xy/max(.2,-n.z)-vec2(.32,.4); float r=length(s), f=step(0.,-n.z); float ray=smoothstep(.1,.9,sin(atan(s.y,s.x)*11.+t*.05)*.5+.5);
        k=mix(k,d,f*(smoothstep(.052,.048,r)+.30*smoothstep(.5,.05,r)+.13*ray*smoothstep(.95,.1,r))); k+=d*(disc-1.)*f*smoothstep(.1,.02,r);
        vec2 g=p.xy*90./max(.2,abs(p.z)), q=floor(g); float w=h(q); float tw=step(.982,w)*smoothstep(.5,.1,length(fract(g)-.5)); k+=stars*tw*smoothstep(.04,.25,y)*(.65+.35*sin(t*2.+w*900.)); gl_FragColor=vec4(k,1.);
        #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), this.skyMat); sky.renderOrder = -10;
    this.clouds = new THREE.Mesh(new THREE.CylinderGeometry(130, 130, 62, 32, 1, true, Math.PI * 0.62, Math.PI * 0.76), new THREE.MeshBasicMaterial({ map: cumulus(), alphaTest: 0.35, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.clouds.position.y = 27; this.clouds.renderOrder = -9;

    const seaTex = canvasTex(256, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); const r = rng(9); for (let i = 0; i < 70; i++) { c.fillStyle = i % 3 ? 'rgba(20,60,110,.16)' : '#ffffff'; c.fillRect(r() * 256, r() * 256, 14 + r() * 60, 1.5 + r() * 2); } });
    seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping; seaTex.repeat.set(10, 9);
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 134).rotateX(-Math.PI / 2).translate(0, 0, -98), waterMaterial(seaTex, mirror));
    const hl: Geo[] = [], r = rng(3), pale = (y: number) => 0.8 + y * 0.018;
    for (let i = 0; i < 12; i++) { const x = -90 + i * 16.5 + r() * 8; if (Math.abs(x) < 16) continue; hl.push(paint(new THREE.ConeGeometry(12 + r() * 10, 7 + r() * 13, 7).translate(x, 1.5, -104 - r() * 18), 0xffffff, 0, pale)); }
    for (let i = 0; i < 44; i++) { const x = (r() < 0.5 ? -1 : 1) * (20 + r() * 58), h = 1.5 + r() * 3.4; hl.push(box(2 + r() * 2, h, 2, x, h / 2 - 2, -84 - r() * 6, [0xfff2d8, 0xffd9b0, 0xf2c9a0][i % 3])); }
    hl.push(ball(0.01, 0, -30, -84, 0xffffff));
    this.hills = new THREE.Mesh(mergeGeometries(hl), new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.far.add(sky, this.clouds, this.sea, this.hills);

    // drawn after the arena but before the fighters: lets casts darken the world without a post pass
    this.dimmer = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { k: { value: 0 }, tint: { value: new THREE.Color(0.075, 0.04, 0.16) }, hot: { value: 0 }, at: { value: new THREE.Vector2(0, 0.1) }, asp: { value: 1 }, t: { value: 0 } }, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 p; void main(){p=position.xy; gl_Position=vec4(position.xy,0.,1.);}',
      // manga backdrop: focus rays burst from the caster while the painted world falls away
      fragmentShader: `uniform float k,hot,asp,t; uniform vec3 tint; uniform vec2 at; varying vec2 p; float h(float x){return fract(sin(x*91.7)*4375.5);}
        void main(){ vec2 q=(p-at)*vec2(asp,1.); float a=atan(q.y,q.x)*22., i=floor(a), r=length(q), e=h(i+floor(t*10.)*3.1); float ray=step(abs(fract(a)-.5),.34*e*smoothstep(.12,1.1,r))*step(.3,e)*smoothstep(.18+e*.3,.45+e*.3,r);
        vec3 c=mix(vec3(.075,.04,.16),tint*(.34+.8*ray),hot); gl_FragColor=vec4(c,k+(hot*.3)*(1.-k)); }`,
    }));
    this.dimmer.frustumCulled = false; this.dimmer.renderOrder = -1; g.add(this.dimmer, this.haze.veil, this.grade.group, this.motes.points);
    for (const o of [sky, this.clouds, this.hills, this.sun, this.amb]) o.layers.enable(REFLECT);
    this.far.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.renderOrder === 0) m.renderOrder = -5; });
    this.use('einstein'); this.setSky('day');
  }

  get venue(): Venue { return this.now.v; }
  /** whose home ground this is */
  get home(): FighterId { return this.id ?? 'newton'; }

  private build(id: FighterId): Built {
    const v = VENUES[id](), group = new THREE.Group(), L = LOOK[id], light: FloorLight = { uGloss: { value: L.gloss }, uWet: { value: L.wet }, tGlow: { value: null }, uGlow: { value: 0 } };
    if (L.glow) { const e = canvasTex(1024, 1024, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); L.glow!(c, 1024); }); e.wrapS = e.wrapT = THREE.RepeatWrapping; light.tGlow.value = e; }
    const map = canvasTex(1024, 1024, (c) => v.floor(c, 1024)); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(...v.repeat); if (this.quality.fog < 10) map.anisotropy = 2; // chosen when the place is built: changing it later would send the picture to the card again
    const depth = 26 - v.far, floor = new THREE.Mesh(new THREE.PlaneGeometry(46, depth).rotateX(-Math.PI / 2).translate(0, 0, 26 - depth / 2), floorMaterial(map, this.mirror, light)); floor.receiveShadow = true; floor.layers.enable(AROUND); group.add(floor);
    map.repeat.y = depth / (46 / v.repeat[0]) * 1; // square texels whatever the depth
    const solid = (g: Geo[], m: THREE.Material, cast: boolean) => { if (!g.length) return; const o = new THREE.Mesh(mergeGeometries(g), m); o.castShadow = cast; o.receiveShadow = m === this.mat; o.matrixAutoUpdate = false; group.add(o); reflect(o); };
    const life = new Living(id, v.E); life.density(this.quality.grass); group.add(life.group);
    solid(v.S, this.mat, false); solid(v.C, this.mat, true); solid(v.E, this.lit, false); v.S = v.C = v.E = [];
    for (const o of v.extras) { group.add(o); const m = o as THREE.Mesh; const t = m.material as THREE.Material; if (!t?.transparent) { o.traverse((q) => { reflect(q); }); continue; }
      // blended in the opaque pass, so the cast dimmer darkens it with the rest of the scene
      t.transparent = false; if (t.blending === THREE.NormalBlending) t.blending = THREE.CustomBlending; o.userData.glass = true; }
    group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.renderOrder = o.userData.glass ? -3 : -5; });
    return { v, group, floor, light, life };
  }

  /** Move the fight to a scientist's home ground. Keeps the last three venues in memory. */
  use(id: FighterId): void {
    if (this.id === id) return;
    if (this.now) this.now.group.visible = false;
    let b = this.built.get(id); if (!b) { b = this.build(id); this.group.add(b.group); }
    this.built.delete(id); this.built.set(id, b); this.now = b; this.id = id; b.group.visible = true;
    if (this.built.size > 3) { const [old, o] = this.built.entries().next().value!; this.built.delete(old); this.group.remove(o.group); o.life.dispose(); o.light.tGlow.value?.dispose(); o.group.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const t = m.material as THREE.MeshBasicMaterial; if (t !== (this.mat as unknown) && t !== this.lit) { t.map?.dispose(); t.dispose(); } }); }
    this.look = LOOK[id]; this.grade.place(this.look); this.motes.place(this.look.motes);
    const B = b.v.beyond; this.sea.material.userData.water.value = B && B.color === null || b.v.sky === 'azure' && B && B.y < -1 ? 1 : 0; this.sea.visible = !!B; if (B) this.sea.position.set(0, B.y, B.z); this.hills.visible = b.v.hills; this.clouds.visible = b.v.clouds; this.far.rotation.z = 0;
  }

  /** during a cutscene only the lights stay, in neutral colours so that gold is gold in every arena */
  private away = false;
  set hidden(on: boolean) {
    if (on !== this.away) { this.away = on; const p = this.palette; this.sun.color.set(on ? 0xfff2de : p.sun); this.sun.intensity = on ? 2.8 : p.sunK; this.amb.color.set(on ? 0xfff0e6 : p.amb); this.amb.groundColor.set(on ? 0x8a80b4 : p.ground); this.amb.intensity = on ? 1.3 : p.ambK; }
    this.now.group.visible = this.far.visible = !on; this.motes.points.visible = !on && this.quality.motes > 0; if (on) this.dimmer.visible = false; }

  set dim(k: number) { const u = this.dimmer.material.uniforms; u.k.value = k; this.dimmer.visible = k > 0.01 || u.hot.value > 0.01; }
  /** colour the backdrop with the attack's own hue; x is the caster's place on screen, -1…1 */
  burst(k: number, color: THREE.Color, x: number, asp: number): void { const u = this.dimmer.material.uniforms; u.hot.value = k; u.tint.value.copy(color); u.at.value.x = x; u.asp.value = Math.max(1, asp); }

  /** `k` is one of the player's unlocked skies; venues with a sky of their own ignore it. */
  setSky(k: Sky): void {
    const p = (this.palette = SKY[this.now.v.sky ?? k]), u = this.skyMat.uniforms, B = this.now.v.beyond;
    u.a.value.set(p.top); u.b.value.set(p.mid); u.c.value.set(p.low); u.d.value.set(p.disc); u.stars.value = p.stars;
    this.clouds.material.color.set(p.cloud); this.hills.material.color.set(p.hill);
    const m = this.sea.material; m.color.set(B?.color ?? p.sea); if (B?.color && !this.now.v.sky && k !== 'day') m.color.lerp(new THREE.Color(p.sea), 0.62);
    this.sun.color.set(p.sun); this.sun.intensity = p.sunK; this.amb.color.set(p.amb); this.amb.groundColor.set(p.ground); this.amb.intensity = p.ambK;
    (this.scene.fog as THREE.Fog).color.set(this.palette.fog); this.around.mark(); this.haze.place(this.look, this.now.v.far, this.sun.color); this.now.life.show(this.tint.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.2).add(this.shade.copy(this.amb.color).multiplyScalar(this.amb.intensity * 0.3)));
  }

  private quality = { fog: 0, motes: 0, grass: 1 }; private tint = new THREE.Color(); private shade = new THREE.Color();
  /** how much of the air a quality level can afford */
  setAir(fog: number, motes: number, grass: number, w: number, h: number): void { this.quality = { fog, motes, grass }; for (const b of this.built.values()) b.life.density(grass); this.haze.configure(fog, w, h); this.motes.density(this.away ? 0 : motes); }
  /** everything that has to be drawn before the picture itself */
  before(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, clock: number, dt: number, asp: number, height: number, x: number): void {
    if (!this.away) this.around.take(r, this.scene, (k) => { this.skyMat.uniforms.disc.value = k; });
    this.toSun.subVectors(this.sun.position, this.sun.target.position).normalize(); this.haze.render(r, cam, this.toSun, clock, dt, !this.away); this.grade.update(asp, !this.away); this.motes.update(clock, dt, height, cam, x);
    if (!this.away) this.now.life.update(clock, dt, height / (2 * Math.tan((cam.fov * Math.PI) / 360)));
    const L = this.now.light; if (L.tGlow.value) L.uGlow.value = 0.62 + 0.3 * Math.sin(clock * (this.look.pulse ?? 1));
  }
  /** a heavy blow moves the air */
  gust(x: number, k: number): void { this.haze.stir(x, k); this.motes.blow(x, k); Living.gust(x, k); }

  /** Keep the shadow frustum on the fight, snapped to texels so edges never crawl. */
  focus(x: number): void {
    const step = 23 / 1024, sx = Math.round(x / step) * step;
    this.sun.position.set(sx - 6.5, 11, 7.5); this.sun.target.position.set(sx, 0, -1);
  }
  private shaded = true;
  /** must the shadows be drawn again? Without shadows once is enough. */
  get casts(): boolean { return this.shaded || !this.sun.shadow.map; }
  setShadow(size: number): void {
    // the light always counts as one with a shadow. Switching that off would make every material compile again, in the middle of a fight
    const s = size || 256, sh = this.sun.shadow; this.shaded = size > 0; this.sun.castShadow = true; sh.intensity = size > 0 ? 1 : 0;
    if (sh.mapSize.x !== s) { sh.mapSize.set(s, s); sh.map?.dispose(); sh.map = null; }
  }

  update(clock: number, timeLeft: number): void {
    this.clouds.rotation.y = clock * 0.0035; this.skyMat.uniforms.t.value = this.dimmer.material.uniforms.t.value = clock;
    if (this.sea.visible) this.sea.material.map!.offset.x = this.now.v.beyond!.color === null || this.now.v.sky === 'azure' ? Math.sin(clock * 0.25) * 0.06 : 0;
    if (this.now.v.sway) this.far.rotation.z = Math.sin(clock * 0.6) * this.now.v.sway;
    this.now.v.tick?.(clock, timeLeft);
  }
}
