import * as THREE from 'three';
import type { Look } from './look';
import { noiseTexture } from './textures';

const FULL = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

/**
 * Volumetric fog. For every pixel of a small picture a ray walks through the air behind the fight, collects drifting fog that
 * lies low over the ground, and light where the sun comes through. The result is laid over the place before the fighters are drawn,
 * so it needs no depth buffer and nobody disappears in it.
 */
export class Haze {
  private rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private walk: THREE.ShaderMaterial; readonly veil: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private steps = 0; private odd = false;
  constructor() {
    this.walk = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { cnt: { value: 12 }, eye: { value: new THREE.Vector3() }, inv: { value: new THREE.Matrix4() }, tN: { value: noiseTexture() }, col: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, k: { value: 0 }, high: { value: 2 }, shaft: { value: 0 }, far: { value: -9 }, t: { value: 0 }, stir: { value: new THREE.Vector4(0, 0, 0, 0) } },
      vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform vec3 eye,col,sunC,sunD; uniform mat4 inv; uniform sampler2D tN; uniform float k,high,shaft,far,t,cnt; uniform vec4 stir; varying vec2 p;
        // the 2D noise read at two heights that slide past each other is a cheap 3D one
        float fog(vec3 q){ vec2 w=vec2(t*.011,t*.004); float a=textureLod(tN,q.xz*.031+q.y*.043+w,0.).r, b=textureLod(tN,q.zx*.067-q.y*.06-w*1.7,0.).r; float d=smoothstep(.36,.68,a*.62+b*.38); d*=exp(-max(q.y,0.)/high*1.7); vec2 s=q.xz-stir.xy; d*=1.-stir.z*exp(-dot(s,s)*.5); return d; }
        void main(){ vec4 h=inv*vec4(p,1.,1.); vec3 dir=normalize(h.xyz/h.w-eye);
          // from just behind the fighters to the back of the place, or to the ground
          float a=dir.z<-.01?max(0.,(-.55-eye.z)/dir.z):0., b=dir.z<-.01?(far-6.-eye.z)/dir.z:28.; b=min(b,42.); if(dir.y<-.001) b=min(b,-eye.y/dir.y); if(b<=a){ gl_FragColor=vec4(0.); return; }
          float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), st=(b-a)/cnt, T=1.; vec3 L=vec3(0.); vec3 side=normalize(cross(sunD,vec3(0.,1.,0.))), up=cross(side,sunD);
          for(int i=0;i<18;i++){ if(float(i)>=cnt) break; vec3 q=eye+dir*(a+(float(i)+jit)*st); float d=fog(q)*k*.085+k*.002;
            // shafts: the sun shines through gaps that never change along its own direction
            float g=textureLod(tN,vec2(dot(q,side),dot(q,up))*vec2(.085,.02)+vec2(t*.0025,.37),0.).r; float s=smoothstep(.5,.64,g)*shaft*smoothstep(9.,3.,q.y);
            float e=exp(-d*st); L+=T*(1.-e)*(col*.72+sunC*s*.7)+T*sunC*s*.0021*st; T*=e; }
          gl_FragColor=vec4(min(L,vec3(1.)),1.-T); }` });
    const q = new THREE.Mesh(FULL, this.walk); q.frustumCulled = false; this.scene.add(q);
    // colours are kept as they will be shown, so the veil adds them without another conversion
    this.veil = new THREE.Mesh(FULL, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { s: { value: this.rt.texture } }, vertexShader: 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D s; varying vec2 u; void main(){ gl_FragColor=texture2D(s,u); }' }));
    this.veil.frustumCulled = false; this.veil.renderOrder = -2; this.veil.visible = false;
  }
  configure(steps: number, w: number, h: number): void {
    this.steps = steps; if (!steps) { this.veil.visible = false; return; }
    // a uniform and not a define: compiling another shader in the middle of a fight stops the picture for a tenth of a second
    this.walk.uniforms.cnt.value = Math.min(18, steps); const k = Math.min(0.34, 340 / Math.max(w, h)); this.rt.setSize(Math.max(8, Math.round(w * k)), Math.max(8, Math.round(h * k)));
  }
  place(L: Look, far: number, sun: THREE.Color): void { const u = this.walk.uniforms; u.k.value = L.fog.k; (u.col.value as THREE.Vector3).set(...L.fog.color); u.high.value = L.fog.high; u.shaft.value = L.fog.shafts; u.far.value = Math.max(far, -13); u.sunC.value.copy(sun); }
  /** a blow at x clears the fog there for a moment */
  stir(x: number, k: number): void { const v = this.walk.uniforms.stir.value as THREE.Vector4; if (k >= v.z) v.set(x, -1.2, Math.min(1, k), 0); }
  render(r: THREE.WebGLRenderer, main: THREE.PerspectiveCamera, sunDir: THREE.Vector3, clock: number, dt: number, on: boolean): void {
    this.veil.visible = on && this.steps > 0; if (!this.veil.visible) return; const u = this.walk.uniforms; main.updateMatrixWorld(); u.eye.value.copy(main.position); u.inv.value.multiplyMatrices(main.matrixWorld, main.projectionMatrixInverse); u.sunD.value.copy(sunDir); u.t.value = clock; (u.stir.value as THREE.Vector4).z *= Math.exp(-dt * 1.4);
    // fog drifts slowly: on the light settings every second frame is enough
    this.odd = !this.odd; if (this.odd && this.steps < 10) return;
    const auto = r.shadowMap.needsUpdate, prev = r.getRenderTarget(); r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.setRenderTarget(prev); r.shadowMap.needsUpdate = auto;
  }
}

/**
 * Colour grade. Two blended rectangles do it without copying the picture, so it works on every quality level: the first multiplies by a
 * gradient from the top of the picture to the bottom, brighter in the middle than in the corners, and the second lifts the shadows into a colour.
 */
export class Grade {
  readonly group = new THREE.Group(); private gain: THREE.ShaderMaterial; private lift: THREE.ShaderMaterial; private k = 1; private want: Look | null = null;
  constructor() {
    const vert = 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', add = (m: THREE.ShaderMaterial, o: number) => { const q = new THREE.Mesh(FULL, m); q.frustumCulled = false; q.renderOrder = o; this.group.add(q); return m; };
    // result = picture × (rgb + a): anything between darker and twice as bright
    this.gain = add(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, uniforms: { top: { value: new THREE.Vector3(1, 1, 1) }, low: { value: new THREE.Vector3(1, 1, 1) }, asp: { value: 1 }, k: { value: 1 } }, vertexShader: vert,
      fragmentShader: 'uniform vec3 top,low; uniform float asp,k; varying vec2 u; void main(){ vec3 g=mix(low,top,smoothstep(.12,.85,u.y)); vec2 q=(u-.5)*vec2(min(asp,1.6),1.); g*=1.03-.25*smoothstep(.4,1.05,length(q)); g=mix(vec3(1.),g,k); float a=.5; gl_FragColor=vec4(g-a,a); }' }), 48);
    this.lift = add(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor, uniforms: { c: { value: new THREE.Vector3() }, k: { value: 1 } }, vertexShader: vert, fragmentShader: 'uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(c*k,1.); }' }), 49);
  }
  place(L: Look): void { this.want = L; (this.gain.uniforms.top.value as THREE.Vector3).set(...L.top); (this.gain.uniforms.low.value as THREE.Vector3).set(...L.low); (this.lift.uniforms.c.value as THREE.Vector3).set(...L.shade); }
  /** in a cutscene away from the place, its colours go too */
  update(asp: number, here: boolean): void { this.k = here && this.want ? 1 : 0.25; this.gain.uniforms.k.value = this.lift.uniforms.k.value = this.k; this.gain.uniforms.asp.value = asp; }
}
