import * as THREE from 'three';
import { noiseTexture } from './textures';
import { detail } from './toon';

/** Objects on this layer appear in the floor. Everything else is skipped by the mirror pass. */
export const REFLECT = 1;
export const reflect = (o: THREE.Object3D): void => o.traverse((c) => c.layers.enable(REFLECT));

/** Planar mirror for the ground plane y = 0, rendered at a fraction of the screen resolution. */
export class Mirror {
  readonly uniforms = { tMirror: { value: null as THREE.Texture | null }, uMirror: { value: new THREE.Matrix4() }, uShine: { value: 0 }, /** 0: the short version of the floor, for the lightest tier */ uFine: { value: 1 }, tNoise: { value: noiseTexture() } };
  private rt = new THREE.WebGLRenderTarget(4, 4, { samples: 0, stencilBuffer: false, generateMipmaps: false });
  private cam = new THREE.PerspectiveCamera(); private scale = 0;
  private up = new THREE.Vector3(); private dir = new THREE.Vector3(); private at = new THREE.Vector3();
  private bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  constructor() { this.cam.layers.set(REFLECT); this.uniforms.tMirror.value = this.rt.texture; }

  configure(scale: number, w: number, h: number): void {
    this.uniforms.uFine.value = scale > 0 ? 1 : 0; this.scale = scale; this.uniforms.uShine.value = scale > 0 ? 1 : 0;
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

export interface FloorLight { uGloss: { value: number }; uWet: { value: number }; tGlow: { value: THREE.Texture | null }; uGlow: { value: number } }
/**
 * The ground as a physical surface: a share of polish everywhere, puddles that are mirrors, reflections that are stronger at a flat angle
 * and blurrier the rougher the stone is, and an emissive map for what shines by itself. Where the planar mirror is switched off,
 * the environment picture stands in for it.
 */
export function floorMaterial(map: THREE.Texture, m: Mirror, own: FloorLight): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ map });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.uniforms, own, { tEnv: detail.tEnv, uEnv: detail.uEnv, uClock: detail.uClock });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMirror; varying vec4 vMir; varying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wpM = modelMatrix * vec4(transformed, 1.0); vWp = wpM.xyz; vMir = uMirror * wpM;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tMirror, tGlow; uniform float uShine, uFine, uGloss, uWet, uGlow, uEnv, uClock; uniform samplerCube tEnv; varying vec4 vMir; varying vec3 vWp;
      uniform sampler2D tNoise;`)
      .replace('#include <opaque_fragment>', `
      if (uFine < 0.5) { // one look at the noise and one at the place instead of ten
        float pool = textureLod(tNoise, vWp.xz * 0.043 + 0.31, 0.0).r, edge = mix(0.66, 0.5, uWet), wet = smoothstep(edge, edge + 0.035, pool);
        vec3 toEye = normalize(cameraPosition - vWp); float fres = pow(1.0 - clamp(toEye.y, 0.0, 1.0), 4.0), lum = dot(diffuseColor.rgb, vec3(0.33));
        vec3 refl = min(textureLod(tEnv, reflect(-toEye, vec3(0.0, 1.0, 0.0)), mix(mix(3.8, 0.9, uGloss), 0.5, wet)).rgb, vec3(1.2)) * uEnv;
        float k = mix(uGloss * (0.13 + 0.62 * fres), 0.26 + 0.66 * fres, wet) * mix(1.0, smoothstep(0.02, 0.22, lum + wet), 0.7);
        outgoingLight = mix(outgoingLight * mix(1.0, 0.62, wet), refl, k * 0.8);
        if (uGlow > 0.0) outgoingLight += texture2D(tGlow, vMapUv).rgb * uGlow;
      } else {
        float pool = texture2D(tNoise, vWp.xz * 0.043 + 0.31).r, edge = mix(0.66, 0.5, uWet), wet = smoothstep(edge, edge + 0.035, pool);
        vec3 toEye = normalize(cameraPosition - vWp); float fres = pow(1.0 - clamp(toEye.y, 0.0, 1.0), 4.0);
        vec2 grain = texture2D(tNoise, vWp.xz * 0.14).gb - 0.5, wave = texture2D(tNoise, vWp.xz * 0.21 + vec2(uClock * 0.021, uClock * -0.017)).gb - 0.5;
        float lum = dot(diffuseColor.rgb, vec3(0.33)), rough = mix(mix(0.75, 0.12, uGloss) + grain.x * 0.25, 0.03, wet);
        vec3 refl;
        if (uShine > 0.0) {
          vec2 uvM = vMir.xy / vMir.w + grain * mix(0.014 * rough, 0.0, wet) + wave * 0.007 * wet; float b = 0.0006 + rough * 0.011;
          refl = (texture2D(tMirror, uvM + vec2(b, b * 1.7)).rgb + texture2D(tMirror, uvM - vec2(b, b * 1.7)).rgb + texture2D(tMirror, uvM + vec2(-b * 1.6, b)).rgb + texture2D(tMirror, uvM + vec2(b * 1.6, -b)).rgb) * 0.25;
        } else { vec3 n = normalize(vec3(grain.x * 0.05 + wave.x * 0.1 * wet, 1.0, grain.y * 0.05 + wave.y * 0.1 * wet)); refl = min(textureLod(tEnv, reflect(-toEye, n), 0.4 + rough * 4.5).rgb, vec3(1.2)) * uEnv; }
        // water shows 2% of what is above it when you look straight down, and nearly everything at a flat angle; stone a little less
        float k = mix(uGloss * (0.13 + 0.62 * fres), 0.26 + 0.66 * fres, wet) * mix(1.0, smoothstep(0.02, 0.22, lum + wet), 0.7);
        outgoingLight = mix(outgoingLight * mix(1.0, 0.62, wet), refl, k * (uShine > 0.0 ? 1.0 : 0.8));
        #if NUM_DIR_LIGHTS > 0
          vec3 H = normalize(directionalLights[0].direction + normalize(vViewPosition)); vec3 Nf = normalize(normal + vec3(grain, 0.0) * 0.035); float a2 = max(0.0016, rough * rough * rough * rough), nh = saturate(dot(Nf, H)), q = nh * nh * (a2 - 1.0) + 1.0;
          outgoingLight += directionalLights[0].color * min(a2 / (q * q) * 0.01, 0.5) * (uGloss * 0.7 + wet) * smoothstep(0.25, 0.7, dot(reflectedLight.directDiffuse, vec3(0.6)) / max(0.02, lum));
        #endif
        if (uGlow > 0.0) outgoingLight += texture2D(tGlow, vMapUv).rgb * uGlow;
      }
      #include <opaque_fragment>`);
  };
  return mat;
}

/** The sea and other water beyond the floor: the planar mirror again, drawn out into ripples. */
export function waterMaterial(map: THREE.Texture, m: Mirror): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ map });
  mat.userData.water = { value: 1 };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.uniforms, { tEnv: detail.tEnv, uEnv: detail.uEnv, uClock: detail.uClock, uWater: mat.userData.water });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMirror; varying vec4 vMir; varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wpM = modelMatrix * vec4(transformed, 1.0); vWp = wpM.xyz; vMir = uMirror * vec4(wpM.x, 0.0, wpM.z, 1.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMirror, tNoise; uniform float uShine, uEnv, uClock, uWater; uniform samplerCube tEnv; varying vec4 vMir; varying vec3 vWp;')
      .replace('#include <opaque_fragment>', `if (uWater > 0.0) {
        vec3 toEye = normalize(cameraPosition - vWp); vec2 r = texture2D(tNoise, vWp.xz * vec2(0.011, 0.05) + vec2(uClock * 0.004, uClock * 0.013)).gb + texture2D(tNoise, vWp.xz * vec2(0.031, 0.13) - vec2(uClock * 0.006, uClock * 0.017)).gb - 1.0; float fres = pow(1.0 - clamp(toEye.y, 0.0, 1.0), 3.0);
        vec3 refl = textureLod(tEnv, reflect(-toEye, normalize(vec3(r.x * 0.16, 1.0, r.y * 0.16))), 1.0).rgb * uEnv; if (uShine > 0.0) refl = mix(refl, texture2D(tMirror, vMir.xy / vMir.w + r * vec2(0.006, 0.03)).rgb, 0.6);
        outgoingLight = mix(outgoingLight, min(refl, vec3(1.3)), (0.12 + 0.42 * fres) * uWater) + smoothstep(0.42, 0.62, r.x + r.y) * 0.5 * uWater;
      }
      #include <opaque_fragment>`);
  };
  return mat;
}
