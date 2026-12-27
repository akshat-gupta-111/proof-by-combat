import * as THREE from 'three';
import { noiseTexture } from './textures';

/** Objects on this layer appear in the floor. Everything else is skipped by the mirror pass. */
export const REFLECT = 1;
export const reflect = (o: THREE.Object3D): void => o.traverse((c) => c.layers.enable(REFLECT));

/** Planar mirror for the ground plane y = 0, rendered at a fraction of the screen resolution. */
export class Mirror {
  readonly uniforms = { tMirror: { value: null as THREE.Texture | null }, uMirror: { value: new THREE.Matrix4() }, uShine: { value: 0 }, tNoise: { value: noiseTexture() } };
  private rt = new THREE.WebGLRenderTarget(4, 4, { samples: 0, stencilBuffer: false, generateMipmaps: false });
  private cam = new THREE.PerspectiveCamera(); private scale = 0;
  private up = new THREE.Vector3(); private dir = new THREE.Vector3(); private at = new THREE.Vector3();
  private bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  constructor() { this.cam.layers.set(REFLECT); this.uniforms.tMirror.value = this.rt.texture; }

  configure(scale: number, w: number, h: number): void {
    this.scale = scale; this.uniforms.uShine.value = scale > 0 ? 1 : 0;
    if (scale > 0) this.rt.setSize(Math.max(8, Math.round(w * scale)), Math.max(8, Math.round(h * scale)));
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, main: THREE.PerspectiveCamera): void {
    if (!this.scale) return;
    const c = this.cam; main.updateMatrixWorld();
    c.position.copy(main.position); c.position.y *= -1;
    this.dir.set(0, 0, -1).applyQuaternion(main.quaternion); this.up.set(0, 1, 0).applyQuaternion(main.quaternion);
    this.dir.y *= -1; this.up.y *= -1;
    c.up.copy(this.up); c.lookAt(this.at.copy(c.position).add(this.dir));
    c.projectionMatrix.copy(main.projectionMatrix); c.projectionMatrixInverse.copy(main.projectionMatrixInverse); c.updateMatrixWorld();
    this.uniforms.uMirror.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const prev = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(prev);
  }
}

/** Polished stone: Fresnel reflection, stronger in wet patches, blurrier the further the object is from the floor. */
export function floorMaterial(map: THREE.Texture, m: Mirror): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ map });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMirror; varying vec4 vMir; varying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wpM = modelMatrix * vec4(transformed, 1.0); vWp = wpM.xyz; vMir = uMirror * wpM;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tMirror; uniform float uShine; varying vec4 vMir; varying vec3 vWp;
      uniform sampler2D tNoise;`)
      .replace('#include <opaque_fragment>', `
      if (uShine > 0.0) {
        float wet = smoothstep(0.535, 0.575, texture2D(tNoise, vWp.xz * 0.043 + 0.31).r);
        vec3 toEye = normalize(cameraPosition - vWp);
        float fres = pow(1.0 - clamp(toEye.y, 0.0, 1.0), 3.0);
        vec2 grain = texture2D(tNoise, vWp.xz * 0.14).gb - 0.5;
        float lum = dot(diffuseColor.rgb, vec3(0.33));
        vec2 uvM = vMir.xy / vMir.w + grain * mix(0.010, 0.0025, wet);
        float b = mix(0.0075, 0.0008, wet);
        vec3 refl = (texture2D(tMirror, uvM + vec2(b, b * 1.6)).rgb + texture2D(tMirror, uvM - vec2(b, b * 1.6)).rgb) * 0.5;
        float k = mix(0.17 + 0.32 * fres, 0.46 + 0.42 * fres, wet) * smoothstep(0.05, 0.3, lum + wet);
        outgoingLight = mix(outgoingLight * mix(1.0, 0.72, wet), refl, k);
      }
      #include <opaque_fragment>`);
  };
  return mat;
}
