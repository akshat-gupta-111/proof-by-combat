import * as THREE from 'three';

/**
 * Glow, colour grade and vignette, applied to the finished picture.
 * It copies the canvas after the normal draw instead of drawing into a target, so antialiasing, stencil shadows
 * and the additive effects look exactly as they do without it. Switched off on the lower quality tiers.
 */
const VERT = 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, fragmentShader, uniforms });

export class Post {
  on = false;
  private copy = new THREE.FramebufferTexture(4, 4); private a = this.target(); private b = this.target(); private w = 0; private h = 0;
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  // only what is close to full brightness glows, and coloured light more than plain white, so snow and clouds stay calm
  private bright = pass('uniform sampler2D s; uniform vec2 px; varying vec2 u; void main(){ vec3 c=(texture2D(s,u+px*vec2(-1.,-1.)).rgb+texture2D(s,u+px*vec2(1.,-1.)).rgb+texture2D(s,u+px*vec2(-1.,1.)).rgb+texture2D(s,u+px).rgb)*.25; float m=max(c.r,max(c.g,c.b)), n=min(c.r,min(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.72,1.,m)*mix(.42,1.,smoothstep(.0,.55,m-n)),1.); }', { s: { value: null }, px: { value: new THREE.Vector2() } });
  private blur = pass('uniform sampler2D s; uniform vec2 d; varying vec2 u; void main(){ vec3 c=texture2D(s,u).rgb*.196; c+=(texture2D(s,u+d*1.41).rgb+texture2D(s,u-d*1.41).rgb)*.176; c+=(texture2D(s,u+d*3.29).rgb+texture2D(s,u-d*3.29).rgb)*.121; c+=(texture2D(s,u+d*5.18).rgb+texture2D(s,u-d*5.18).rgb)*.065; c+=(texture2D(s,u+d*7.1).rgb+texture2D(s,u-d*7.1).rgb)*.04; gl_FragColor=vec4(c,1.); }', { s: { value: null }, d: { value: new THREE.Vector2() } });
  private mix = pass(`uniform sampler2D s,g; uniform float asp; varying vec2 u;
    void main(){ vec3 c=texture2D(s,u).rgb, b=texture2D(g,u).rgb; c=1.-(1.-c)*(1.-min(b*.62,vec3(1.)));
    float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.18); c+=mix(vec3(-.006,.0,.022),vec3(.016,.006,-.014),smoothstep(.15,.8,l));
    vec2 q=(u-.5)*vec2(min(asp,1.6),1.); c*=1.-.22*smoothstep(.42,1.02,length(q)); gl_FragColor=vec4(c,1.); }`, { s: { value: null }, g: { value: null }, asp: { value: 1 } });

  constructor() {
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.bright); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.bright.uniforms.s.value = this.mix.uniforms.s.value = this.copy; this.mix.uniforms.g.value = this.a.texture;
  }
  private target(): THREE.WebGLRenderTarget { return new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false }); }
  /** size of the canvas in real pixels */
  resize(w: number, h: number): void {
    w = Math.floor(w); h = Math.floor(h); this.mix.uniforms.asp.value = w / h; if (!this.on || (w === this.w && h === this.h)) return; this.w = w; this.h = h;
    this.copy.dispose(); this.copy = new THREE.FramebufferTexture(w, h); this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter; this.bright.uniforms.s.value = this.mix.uniforms.s.value = this.copy;
    const qw = Math.max(2, w >> 2), qh = Math.max(2, h >> 2); this.a.setSize(qw, qh); this.b.setSize(qw, qh); this.bright.uniforms.px.value.set(1 / w, 1 / h);
  }
  private draw(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void { this.quad.material = m; r.setRenderTarget(to); r.render(this.scene, this.cam); }
  render(r: THREE.WebGLRenderer): void {
    if (!this.on || !this.w) return;
    const u = this.blur.uniforms, auto = r.shadowMap.needsUpdate; r.copyFramebufferToTexture(this.copy); this.draw(r, this.bright, this.a);
    for (const k of [1, 2.3]) { u.s.value = this.a.texture; u.d.value.set(k / this.a.width, 0); this.draw(r, this.blur, this.b); u.s.value = this.b.texture; u.d.value.set(0, k / this.a.height); this.draw(r, this.blur, this.a); }
    this.draw(r, this.mix, null); r.shadowMap.needsUpdate = auto;
  }
}
