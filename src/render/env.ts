import * as THREE from 'three';
import { REFLECT } from './mirror';
import { detail } from './toon';

/** Things on this layer are seen by the environment camera only: the floor, which the floor's own mirror must not see. */
export const AROUND = 2;

/**
 * Image-based light. Instead of downloading an HDRI, a small high-dynamic-range picture is taken of the place itself, in
 * every direction from the middle of the fight. Its sharp levels are what polished brass shows, its blurred ones light the rest.
 */
export class Surroundings {
  private rt = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  private eye = new THREE.CubeCamera(0.2, 220, this.rt); private stale = true;
  constructor() { this.eye.layers.set(REFLECT); this.eye.layers.enable(AROUND); for (const c of this.eye.children) c.layers.mask = this.eye.layers.mask; this.eye.position.set(0, 1.5, 1.2); }
  /** the place or its sky has changed */
  mark(): void { this.stale = true; }
  /** `sun` makes the disc in the sky as bright as a sun is, for this picture only */
  take(r: THREE.WebGLRenderer, scene: THREE.Scene, sun: (k: number) => void): void {
    if (!this.stale) return; this.stale = false;
    // a few old phones cannot draw into half-float pictures: they get ordinary ones
    if (this.rt.texture.type === THREE.HalfFloatType && !r.extensions.has('EXT_color_buffer_float') && !r.extensions.has('EXT_color_buffer_half_float')) this.rt.texture.type = THREE.UnsignedByteType;
    const auto = r.shadowMap.needsUpdate, keep = detail.uEnv.value; detail.uEnv.value = 0; r.shadowMap.needsUpdate = false; sun(9);
    this.eye.update(r, scene); sun(1); detail.uEnv.value = Math.max(1, keep); detail.tEnv.value = this.rt.texture; r.shadowMap.needsUpdate = auto;
  }
}
