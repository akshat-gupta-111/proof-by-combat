import * as THREE from 'three';
import type { Fight } from '../sim/fight';
import type { Emit, Glsl } from '../render/attacks';
import type { FighterModel } from '../render/model';

/**
 * How the final boss arrives. A stream of blue cubes builds a block, the block turns red from the ground up,
 * and the cubes then find the shape of a man. The rest of him comes out later (see body.ts). Everything is a function of the time `t`.
 */
export const ENTRANCE = { block: 2.3, red: 3.1, body: 4.3, burst: 5.95, end: 8.2 } as const;
const NX = 10, NY = 14, NZ = 10, N = NX * NY * NZ, CELL = 0.152;
const clamp = (t: number) => Math.min(1, Math.max(0, t)), ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, seg = (t: number, a: number, b: number) => ease((t - a) / (b - a)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const hash = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

export class Entrance {
  private mat = new THREE.ShaderMaterial({ fog: false, uniforms: { t: { value: 0 }, red: { value: 0 }, hot: { value: 0 } },
    vertexShader: 'varying vec2 u; varying vec3 w,n; varying float s; void main(){ u=uv; vec4 p=instanceMatrix*vec4(position,1.); s=fract(sin(dot(instanceMatrix[3].xy,vec2(12.9,78.2))+float(gl_InstanceID))*43758.5); vec4 q=modelMatrix*p; w=q.xyz; n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `uniform float t,red,hot; varying vec2 u; varying vec3 w,n; varying float s; void main(){
      float e=max(abs(u.x-.5),abs(u.y-.5)), edge=smoothstep(.36,.47,e), k=smoothstep(red+.12,red-.12,w.y);
      vec3 v=normalize(cameraPosition-w); float gl=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.4,.8,.5)))),18.), fr=pow(1.-max(0.,dot(n,v)),2.5), li=.45+.55*max(0.,dot(n,normalize(vec3(.3,.8,.5))));
      vec3 base=mix(vec3(.004,.05,.5),vec3(.32,.002,.006),k), rim=mix(vec3(.05,.5,1.),vec3(1.,.09,.02),k); float beat=.6+.4*sin(t*5.+s*6.28);
      float front=smoothstep(.22,0.,abs(w.y-red))*step(.05,red); gl_FragColor=vec4(base*li+rim*(edge*(.55+beat*.6)+fr*.4)+vec3(1.)*(gl*.8+front*.8+hot*.5),1.);
      #include <colorspace_fragment>
      }` });
  readonly mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.mat, N);
  private pad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private body = new Float32Array(N * 3); private ready = false; private d = new THREE.Object3D(); private v = new THREE.Vector3(); private blew = false;

  constructor(scene: THREE.Scene, glsl: Glsl, private emit: Emit) {
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.pad = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), glsl('uniform vec3 c; void main(){ vec2 p=u*2.-1.; vec2 g=abs(fract(p*9.)-.5); float r=length(p), q=smoothstep(.42,.49,max(g.x,g.y))*.7+.35; gl_FragColor=vec4(c*q*pow(max(0.,1.-r),1.6)*k,1.); }', { c: { value: new THREE.Color() } }));
    this.pad.position.y = 0.05; this.pad.visible = false; scene.add(this.mesh, this.pad);
  }
  /** draw it once behind the versus card */
  prewarm(draw: () => void): void { this.mesh.visible = this.pad.visible = true; for (let i = 0; i < N; i++) this.mesh.setMatrixAt(i, this.d.matrix); this.mesh.instanceMatrix.needsUpdate = true; draw(); this.mesh.visible = this.pad.visible = false; }

  /** pick points on his skin in the pose he stands in, so that the cubes know where to go */
  private sample(m: FighterModel): void {
    let skin: THREE.SkinnedMesh | null = null; m.root.updateMatrixWorld(true); m.root.traverse((o) => { const k = o as THREE.SkinnedMesh; if (k.isSkinnedMesh && k.material === m.cel) skin = k; });
    const s = skin as THREE.SkinnedMesh | null; if (!s) return; s.skeleton.update(); const hid = s.skeleton.bones.map((k) => /^x[ah][LR]/.test(k.name)), J = s.geometry.attributes.skinIndex, idx = s.geometry.index!, P = s.geometry.attributes.position, n = idx.count / 3, sum = new Float32Array(n), a = new THREE.Vector3(), b = new THREE.Vector3(); let all = 0;
    // spread evenly over the surface: large triangles get more cubes
    for (let i = 0; i < n; i++) { const p = idx.getX(i * 3); this.v.fromBufferAttribute(P, p); a.fromBufferAttribute(P, idx.getX(i * 3 + 1)).sub(this.v); b.fromBufferAttribute(P, idx.getX(i * 3 + 2)).sub(this.v); sum[i] = all += hid[J.getX(p)] ? 0 : a.cross(b).length(); }
    for (let i = 0, j = 0; i < N; i++) { const at = ((i + 0.5) / N) * all; while (j < n - 1 && sum[j] < at) j++; s.getVertexPosition(idx.getX(j * 3), this.v); s.localToWorld(this.v); this.v.toArray(this.body, i * 3); }
  }
  stop(m: FighterModel): void { this.mesh.visible = this.pad.visible = false; this.ready = this.blew = false; m.root.visible = true; }

  update(t: number, f: Fight, m: FighterModel, cam: THREE.PerspectiveCamera, clock: number, reduced: boolean): void {
    const E = ENTRANCE, x0 = f.fighters[1].x, me = f.fighters[0].x, { d, body } = this, U = this.mat.uniforms;
    if (!this.ready) { this.sample(m); this.ready = true; }
    m.root.visible = t >= E.burst; this.mesh.visible = t < E.burst + 1.1; this.pad.visible = true; this.pad.position.x = x0;
    U.t.value = clock; const up = seg(t, E.red, E.red + 0.95); U.red.value = t < E.red ? -1 : up * 3.4; U.hot.value = seg(t, E.burst - 0.4, E.burst) * 0.9 * (t < E.burst ? 1 : 0);
    const p = this.pad.material.uniforms; p.k.value = seg(t, 0.2, 1.4) * (1.1 + 0.3 * Math.sin(clock * 6)); p.t.value = clock; p.c.value.setRGB(mix(0.15, 1, up), mix(0.55, 0.2, up), mix(1, 0.1, up));
    if (this.mesh.visible) {
      for (let i = 0; i < N; i++) {
        const ix = i % NX, iz = ((i / NX) | 0) % NZ, iy = (i / (NX * NZ)) | 0, h1 = hash(i, 1), h2 = hash(i, 2), h3 = hash(i, 3);
        // the block, with layers that turn like a puzzle being solved
        const gx = (ix - (NX - 1) / 2) * CELL, gz = (iz - (NZ - 1) / 2) * CELL, turn = (Math.PI / 2) * ease((t - E.block - (iy % 4) * 0.13) / 0.4) * (iy % 2 ? 1 : -1) + 0.5, cy = Math.cos(turn), sy = Math.sin(turn);
        let x = x0 + gx * cy + gz * sy, y = 0.11 + iy * CELL, z = -gx * sy + gz * cy, size = CELL * 0.93, spin = 0;
        // arriving: a river of cubes that hops along the ground, lowest layers first
        const at = 0.35 + (iy / NY) * 1.35 + h1 * 0.35, a = clamp((t - at + 0.95) / 0.95), k = ease(a);
        if (a < 1) { const q = 1 - k, s = Math.sin(q * 5 + h2 * 2); x = mix(x, x0 + 3 + s * 2.2 + (h1 - 0.5) * 2, Math.pow(q, 0.8)); z -= q * (11 + h3 * 7); y = y * k + Math.abs(Math.sin(a * 13 + h2 * 3)) * 0.8 * q + Math.sin(k * Math.PI) * 0.7; spin = q * 9; size *= a <= 0 ? 0.0001 : mix(0.55, 1, k); }
        // the body: every cube finds its place on the skin
        const b = ease((t - E.body - h1 * 0.75) / 0.8), j = i * 3;
        if (b > 0) { const w = Math.sin(b * Math.PI), ang = h2 * 6.28 + b * 3; x = mix(x, body[j], b) + Math.cos(ang) * w * 0.9; y = mix(y, body[j + 1], b) + w * 0.35; z = mix(z, body[j + 2], b) + Math.sin(ang) * w * 0.9; size = mix(size, 0.082 + h3 * 0.04, b); spin = (1 - b) * 5; }
        if (t > E.burst) { const u = t - E.burst, a2 = h2 * 6.28, sp = 2.5 + h3 * 7; x += Math.cos(a2) * sp * u; z += Math.sin(a2) * sp * u * 0.8 + u * 1.5; y = Math.max(0.03, y + (h1 * 6 - 0.5) * u - 7 * u * u); size *= Math.max(0.0001, 1 - u / 1.1); spin = u * 9; }
        d.position.set(x, y, z); d.rotation.set(spin * h1, b > 0 && b < 1 ? spin : a < 1 ? spin : turn * (1 - b), spin * h3); d.scale.setScalar(Math.max(0.0001, size)); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    if (t > E.burst && !this.blew) { this.blew = true; for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 11; this.emit({ x: x0, y: 1.3, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: Math.random() * 3, life: 0.4 + Math.random() * 0.5, s0: 0.24, s1: 0.03, str: 5 }, [0xffffff, 0xffb04a, 0xff3a2a][i % 3]); } }
    // after the reveal the last heat leaves his skin
    const heat = t > E.burst ? Math.max(0, 1 - (t - E.burst) / 0.8) : 0; if (heat > 0) m.cel.userData.flash.value.set(1, 0.34, 0.16, heat * 0.85);

    /* camera: over the player's shoulder, round the block, close on the body, then low before the king */
    const far = cam.aspect < 1 ? 1.5 : cam.aspect < 1.4 ? 1.12 : 1; let a: number, R: number, h: number, ly: number, fov: number, lx = x0;
    if (reduced) { a = 0.1; R = 7; h = 1.7; ly = 1.5; fov = 42; }
    else if (t < E.block) { const k = ease(t / E.block); a = mix(-0.95, -0.35, k); R = mix(8.6, 6.1, k); h = mix(1.9, 1.2, k); ly = 1.25; fov = 44; lx = mix((x0 + me) / 2 + 0.6, x0, k); }
    else if (t < E.body) { const k = (t - E.block) / (E.body - E.block); a = mix(-0.35, 0.42, k); R = mix(6.1, 4.7, k); h = mix(1.2, 0.8, k); ly = 1.25; fov = 42; }
    else if (t < E.burst) { const k = ease((t - E.body) / (E.burst - E.body)); a = mix(0.42, -0.12, k); R = mix(4.7, 5, k); h = mix(0.8, 1.45, k); ly = mix(1.25, 1.55, k); fov = 42; }
    else { const k = ease((t - E.burst) / (E.end - E.burst)); a = mix(-0.12, -0.5, k); R = mix(3.7, 4.7, k); h = mix(0.5, 0.75, k); ly = mix(1.75, 1.6, k); fov = 45; }
    R *= far; const jolt = reduced ? 0 : Math.max(0, 0.22 - Math.abs(t - E.burst - 0.1)) * 0.5;
    cam.position.set(lx + Math.sin(a) * R + Math.sin(clock * 71) * jolt, h + Math.sin(clock * 57) * jolt, Math.cos(a) * R); cam.lookAt(lx, ly, 0); cam.fov = fov; cam.updateProjectionMatrix();
  }
}
