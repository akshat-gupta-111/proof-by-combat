import * as THREE from 'three';
import { DETAIL_AMT, DETAIL_SCALE, detailTexture } from './textures';

const glslFloats = (a: number[]) => `float[](${a.map((x) => x.toFixed(3)).join(',')})`;
/** shared by every cel surface; uDetail = 0 turns texturing off on the lowest tier */
export const detail = { tDetail: { value: detailTexture() }, uDetail: { value: 1 }, uDot: { value: 5 } };

/** Three-step cel ramp shared by every lit surface. */
export const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([96, 96, 206, 255, 255]), 5, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

export interface CelMaterial extends THREE.MeshToonMaterial {
  userData: { rim: { value: THREE.Color }; flash: { value: THREE.Vector4 }; gold: { value: number } };
}

/** Toon material with a hard rim light and a tintable full-body flash (used for hits and freezes). */
export function celMaterial(rim: number, opts: THREE.MeshToonMaterialParameters = {}): CelMaterial {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...opts }) as CelMaterial;
  m.userData = { rim: { value: new THREE.Color(rim) }, flash: { value: new THREE.Vector4(1, 1, 1, 0) }, gold: { value: 0 } };
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = m.userData.rim;
    s.uniforms.uFlash = m.userData.flash; s.uniforms.uGold = m.userData.gold;
    Object.assign(s.uniforms, detail);
    // projected from the rest pose, so the cloth pattern sticks to the body while it moves
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float mat; varying float vMat; varying vec3 vRest; varying vec3 vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = mat; vRest = position; vRestN = normal;\n#ifdef USE_SKINNING\nvRest = (bindMatrix * vec4(position, 1.0)).xyz;\n#endif');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform vec3 uRim; uniform vec4 uFlash; uniform float uGold, uDot; uniform sampler2DArray tDetail; uniform float uDetail; varying float vMat; varying vec3 vRest; varying vec3 vRestN;
        const float dScale[11] = ${glslFloats(DETAIL_SCALE)}; const float dAmt[11] = ${glslFloats(DETAIL_AMT)};`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int mId = int(vMat + 0.5); float det = 0.5;
        // champion's outfit: every cloth keeps its light and dark, dyed in gold
        if (uGold > 0.5 && (mId == 3 || mId == 4)) { float gl = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(vec3(0.42, 0.17, 0.03), vec3(1.0, 0.76, 0.22), smoothstep(0.0, 0.3, gl)); }
        if (uDetail > 0.5 && mId > 0) {
          vec3 w = abs(normalize(vRestN)); w *= w; w *= w; w /= w.x + w.y + w.z; vec3 q = vRest * dScale[mId]; float L = float(mId);
          det = texture(tDetail, vec3(q.xy, L)).r * w.z + texture(tDetail, vec3(q.zy, L)).r * w.x + texture(tDetail, vec3(q.xz, L)).r * w.y;
          diffuseColor.rgb *= 1.0 + (det - 0.5) * dAmt[mId];
        }`)
      .replace(
        '#include <opaque_fragment>',
        `float rimK = 1.0 - saturate(dot(normalize(vViewPosition), normal));
         float rimS = smoothstep(0.62, 0.68, rimK) * smoothstep(-0.25, 0.35, normal.x * 0.8 + normal.y * 0.6);
         // manga screentone: shadows lean violet and dissolve into dots where they meet the light
         float lit = dot(outgoingLight, vec3(0.34)) / max(0.02, dot(diffuseColor.rgb, vec3(0.34)));
         float dark = 1.0 - smoothstep(0.42, 0.78, lit);
         outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.86, 0.80, 1.16), dark);
         if (uDot > 0.0) { vec2 hp = mat2(0.707, -0.707, 0.707, 0.707) * gl_FragCoord.xy / uDot; float dotR = length(fract(hp) - 0.5); float tone = dark * (0.30 + 0.16 * clamp(-normal.y + 0.3, 0.0, 1.0)); outgoingLight *= 1.0 - 0.17 * step(dotR, tone) * step(0.02, dark); }
         outgoingLight += uRim * rimS * 0.62;
         if (mId == 1) outgoingLight = max(outgoingLight, diffuseColor.rgb * 0.6); // faces stay readable under a wig's shadow
         if (uDetail > 0.5) {
           vec3 vv = normalize(vViewPosition);
           if (mId == 6) { // polished brass: a hard two-tone sky reflection
             vec3 rr = reflect(-vv, normal); float band = smoothstep(0.10, 0.16, rr.y + (det - 0.5) * 0.35) - 0.6 * smoothstep(0.52, 0.58, rr.y);
             outgoingLight = outgoingLight * 0.72 + vec3(1.0, 0.9, 0.62) * band * 0.42;
           } else if (mId == 2) { // the ring of light across combed hair
             float ring = smoothstep(0.30, 0.38, normal.y + (det - 0.5) * 0.5) * (1.0 - smoothstep(0.50, 0.58, normal.y + (det - 0.5) * 0.5));
             outgoingLight += vec3(0.22, 0.21, 0.24) * ring;
           } else if (mId == 5 || mId == 10) {
             vec3 rr = reflect(-vv, normal); outgoingLight += vec3(0.20, 0.19, 0.17) * smoothstep(0.62, 0.7, rr.y + (det - 0.5) * 0.4);
           }
         }
         outgoingLight = mix(outgoingLight, uFlash.rgb, uFlash.a);
         #include <opaque_fragment>`,
      );
  };
  return m;
}

/** Ink outline: back faces pushed out along the normal, constant-ish width on screen. */
export function inkMaterial(width: number, perVertex = false, color = 0x140d1c): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    // three already computes the skinned objectNormal for basic materials when skinning is on
    s.vertexShader = (perVertex ? 'attribute vec4 color;\n' : '') + s.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 inkP = vec4(transformed, 1.0);
       #ifdef USE_INSTANCING
       inkP = instanceMatrix * inkP;
       #endif
       vec4 mvPosition = modelViewMatrix * inkP;
       #ifdef USE_SKINNING
       vec3 inkN = normalize(normalMatrix * objectNormal);
       #else
       vec3 inkN = normal;
       #ifdef USE_INSTANCING
       inkN = mat3(instanceMatrix) * inkN;
       #endif
       inkN = normalize(normalMatrix * inkN + vec3(1e-5));
       #endif
       mvPosition.xyz += inkN * ${perVertex ? 'color.a *' : ''} ${width.toFixed(4)} * clamp(-mvPosition.z * 0.16, 0.25, 2.2);
       gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return m;
}
