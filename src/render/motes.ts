import * as THREE from 'three';
import type { Look } from './look';

const KIND = { dust: 0, spark: 1, ember: 2, bit: 3, firefly: 4, petal: 5, snow: 6, spray: 7 } as const;
const MAX = 220;

/**
 * What floats in the air of a place: dust in the sunlight, embers, snow, fireflies, drops of spray. Every mote's whole path is a formula in
 * the vertex shader, so hundreds of them cost one draw call and no work on the processor.
 */
export class Motes {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private n = 0; private share = 1;
  constructor() {
    const g = new THREE.BufferGeometry(), a = new Float32Array(MAX * 4), p = new Float32Array(MAX * 3); let q = 77; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(a, 4)); g.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, kind: { value: 0 }, px: { value: 600 }, cx: { value: 0 }, blow: { value: new THREE.Vector4() } },
      vertexShader: `attribute vec4 seed; attribute vec3 tone; uniform float t,kind,px,cx; uniform vec4 blow; varying vec3 c; varying vec3 s; 
        void main(){ int K=int(kind+.5); vec3 box=vec3(19.,6.2,9.5), p=seed.xyz, v; float life=seed.w, size=.03, glow=1.;
          if(K==0){ v=vec3(.012,.008*(life-.5),.004); size=.022+life*.03; glow=.35+.65*pow(.5+.5*sin(t*(.5+life)+life*40.),2.); }
          else if(K==1){ v=vec3(.02,.03,.0); size=.02+life*.03; glow=step(.72,fract(sin(floor(t*9.)+life*71.)*43.7)); }
          else if(K==2){ v=vec3(.02,.07+life*.07,.01); size=.026+life*.035; glow=.5+.5*sin(t*7.+life*50.); }
          else if(K==3){ v=vec3(.0,.03+life*.04,.0); size=.03+life*.03; glow=.45+.55*step(.3,fract(t*.7+life*9.)); }
          else if(K==4){ v=vec3(.006,.004,.004); size=.045+life*.04; glow=pow(.5+.5*sin(t*(.9+life)+life*60.),3.); }
          else if(K==5){ v=vec3(.03,-.05-life*.03,.006); size=.05+life*.04; }
          else if(K==6){ v=vec3(.02,-.07-life*.05,.01); size=.03+life*.045; }
          else { v=vec3(.05,-.12*(life-.35),.0); size=.02+life*.03; glow=.7; }
          p=fract(p+v*t); p.x+=.012*sin(t*(.7+life)+life*30.)+.02*sin(t*.3+p.z*9.); p.y+=.02*sin(t*(.5+life*.6)+seed.x*30.); vec3 w=(p-vec3(.5,0.,.86))*box; w.x+=cx; w.y+=.05;
          // blows push the air away
          vec3 d=w-vec3(blow.x,1.1,0.); w+=normalize(d+1e-3)*blow.z*1.6*exp(-dot(d,d)*.16);
          vec3 e=smoothstep(vec3(0.),vec3(.1),p)*smoothstep(vec3(1.),vec3(.9),p); vec4 mv=modelViewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mv; float near=smoothstep(1.2,2.6,-mv.z); gl_PointSize=min(size*px/-mv.z*(K==4?2.6:1.6),90.); c=tone; s=vec3(e.x*e.y*e.z*glow*near,kind,life*6.28+t*(life-.5)*4.); }`,
      fragmentShader: `varying vec3 c; varying vec3 s; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q), a; int K=int(s.y+.5); float add=1.;
        if(K==3){ float o=cos(s.z*.0); vec2 b=abs(q)*o; a=step(max(b.x,b.y),.62)*.8; } else if(K==5){ float z=cos(s.z),y=sin(s.z); vec2 b=mat2(z,-y,y,z)*q; a=smoothstep(.75,.55,length(b*vec2(1.,1.9))); add=0.; } else if(K==6){ a=smoothstep(.8,.2,r)*.85; add=.25; } else if(K==4){ a=exp(-r*r*5.)*.55+smoothstep(.2,.1,r); } else a=smoothstep(.85,.1,r)*.75;
        a*=s.x; if(a<.004) discard; gl_FragColor=vec4(c*a,a*(1.-add)); 
        #include <colorspace_fragment>
      }` });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 3;
  }
  place(L: Look['motes']): void {
    this.n = Math.min(MAX, L.n); this.points.material.uniforms.kind.value = KIND[L.kind]; const a = this.points.geometry.attributes.tone as THREE.BufferAttribute, c = new THREE.Color();
    for (let i = 0; i < MAX; i++) { c.set(L.colors[i % L.colors.length]); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; this.density(this.share);
  }
  density(k: number): void { this.share = k; this.points.geometry.setDrawRange(0, Math.round(this.n * k)); this.points.visible = k > 0; }
  blow(x: number, k: number): void { const v = this.points.material.uniforms.blow.value as THREE.Vector4; if (k > v.z) v.set(x, 0, k, 0); }
  update(clock: number, dt: number, height: number, cam: THREE.PerspectiveCamera, x: number): void { const u = this.points.material.uniforms; u.t.value = clock; u.px.value = height / (2 * Math.tan((cam.fov * Math.PI) / 360)); u.cx.value += (x * 0.5 - u.cx.value) * Math.min(1, dt * 2); (u.blow.value as THREE.Vector4).z *= Math.exp(-dt * 3.2); }
}
