import * as THREE from 'three';
import { DETAIL_AMT, DETAIL_SCALE, detailTexture, METAL, ROUGH } from './textures';

const glslFloats = (a: number[]) => `float[](${a.map((x) => x.toFixed(3)).join(',')})`;
/** shared by every cel surface; uDetail = 0 turns texturing off on the lowest tier */
export const detail = { tDetail: { value: detailTexture() }, uDetail: { value: 1 }, uDot: { value: 5 }, uClock: { value: 0 },
  /** the light of the place, see env.ts; uEnv is how much of it there is */
  tEnv: { value: null as THREE.Texture | null }, uEnv: { value: 0 } };

/** Three-step cel ramp shared by every lit surface. */
export const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([96, 96, 206, 255, 255]), 5, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

export interface CelMaterial extends THREE.MeshToonMaterial {
  userData: { rim: { value: THREE.Color }; flash: { value: THREE.Vector4 }; gold: { value: number }; /** Gupta Ji's experience, 0…5: how much of him is blue light */ aura: { value: number }; /** Ravan: 0 a man, 1 the king of the demons in his true colours */ wake: { value: number }; /** from the packed vertex positions of a downloaded model back to metres */ rest: { value: THREE.Matrix4 } };
}

/** Toon material with a hard rim light and a tintable full-body flash (used for hits and freezes). */
export function celMaterial(rim: number, opts: THREE.MeshToonMaterialParameters = {}): CelMaterial {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...opts }) as CelMaterial;
  m.userData = { rim: { value: new THREE.Color(rim) }, flash: { value: new THREE.Vector4(1, 1, 1, 0) }, gold: { value: 0 }, aura: { value: 0 }, wake: { value: 0 }, rest: { value: new THREE.Matrix4() } };
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = m.userData.rim;
    s.uniforms.uFlash = m.userData.flash; s.uniforms.uGold = m.userData.gold; s.uniforms.uAura = m.userData.aura; s.uniforms.uWake = m.userData.wake; s.uniforms.uRest = m.userData.rest;
    Object.assign(s.uniforms, detail);
    // projected from the rest pose, so the cloth pattern sticks to the body while it moves
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float mat; varying float vMat; varying vec3 vRest; varying vec3 vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = mat; vRest = position; vRestN = normal;\n#ifdef USE_SKINNING\nvRest = (bindMatrix * vec4(position, 1.0)).xyz;\n#endif');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform vec3 uRim; uniform vec4 uFlash; uniform mat4 uRest; uniform float uGold, uDot, uAura, uWake, uClock; uniform sampler2DArray tDetail; uniform float uDetail; varying float vMat; varying vec3 vRest; varying vec3 vRestN;
        const float dScale[11] = ${glslFloats(DETAIL_SCALE)}; const float dAmt[11] = ${glslFloats(DETAIL_AMT)}; const float dRough[11] = ${glslFloats(ROUGH)}; const float dMetal[11] = ${glslFloats(METAL)};
        uniform samplerCube tEnv; uniform float uEnv;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int mId = int(vMat + 0.5); float det = 0.5;
        // champion's outfit: every cloth keeps its light and dark, dyed in gold
        if (uGold > 0.5 && (mId == 3 || mId == 4)) { float gl = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(vec3(0.42, 0.17, 0.03), vec3(1.0, 0.76, 0.22), smoothstep(0.0, 0.3, gl)); }
        // "like a dark storm cloud": his skin turns blue-black, and his eyes burn like torches
        if (uWake > 0.0 && mId == 1) { vec3 dc = diffuseColor.rgb; float warm = smoothstep(0.02, 0.07, dc.r - dc.b), eye = warm * (1.0 - smoothstep(0.06, 0.14, dc.g / max(0.01, dc.r))) * step(0.3, dc.r), lum = dot(dc, vec3(0.5, 0.4, 0.1)); diffuseColor.rgb = mix(dc, mix(vec3(0.035, 0.05, 0.12), vec3(0.17, 0.24, 0.46), smoothstep(0.02, 0.3, lum)), uWake * warm * (1.0 - eye)); }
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
           if (mId == 2) { // the ring of light across combed hair
             float ring = smoothstep(0.30, 0.38, normal.y + (det - 0.5) * 0.5) * (1.0 - smoothstep(0.50, 0.58, normal.y + (det - 0.5) * 0.5));
             // jet-black hair shines less, or it would look grey
             outgoingLight += vec3(0.22, 0.21, 0.24) * ring * mix(0.12, 1.0, smoothstep(0.02, 0.05, dot(diffuseColor.rgb, vec3(0.34))));
           }
         }
         // physically based part: every material has its own roughness and metalness. The drawn shading above stays as the
         // diffuse light; this adds what really tells brass from cloth, reflections of the place and the glint of the sun
         if (uEnv > 0.0) {
           vec3 V = normalize(vViewPosition), N = normal; float ro = clamp(dRough[mId] - (det - 0.5) * 0.4 * uDetail, 0.12, 1.0), me = dMetal[mId];
           if (uDetail > 0.5 && mId > 0) { // the detail map is a height map too: weave, grain and hide catch the light
             vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, N), r2 = cross(N, px); float hx = dFdx(det), hy = dFdy(det), dt = dot(px, r1);
             N = normalize(abs(dt) * N - 0.0022 * sign(dt) * (hx * r1 + hy * r2));
           }
           vec3 alb = diffuseColor.rgb, F0 = mix(vec3(0.04), alb, me); float nv = clamp(dot(normal, V), 0.05, 1.0), a2 = ro * ro * ro * ro;
           vec3 F = F0 + (max(vec3(1.0 - ro), F0) - F0) * pow(1.0 - nv, 5.0);
           vec3 R = inverseTransformDirection(reflect(-V, N), viewMatrix), W = inverseTransformDirection(N, viewMatrix);
           vec3 sky = textureLod(tEnv, W, 5.0).rgb, img = min(textureLod(tEnv, R, ro * 5.2).rgb, vec3(3.0));
           outgoingLight *= 1.0 - me * 0.62; outgoingLight += (alb * sky * (1.0 - me) * 0.16 + img * F * (0.75 + me * 0.55)) * uEnv;
           #if NUM_DIR_LIGHTS > 0
             vec3 sunL = directionalLights[0].direction, H = normalize(sunL + V); float nh = saturate(dot(N, H)), q = nh * nh * (a2 - 1.0) + 1.0;
             vec3 Fs = F0 + (1.0 - F0) * pow(1.0 - saturate(dot(V, H)), 5.0);
             outgoingLight += min(directionalLights[0].color * Fs * a2 / (3.1416 * q * q) * 0.25 * saturate(dot(N, sunL)) * smoothstep(0.45, 0.8, lit), vec3(1.4)) * uEnv;
           #endif
           // light that goes through skin comes out red where day turns into shade
           if (mId == 1) outgoingLight += alb * vec3(0.20, 0.045, 0.02) * dark * nv;
         }
         if (uAura > 19.0) {
           // everybody but Gupta Ji: experience shows as a rim of light in their own colour
           outgoingLight += uRim * pow(rimK, 2.6) * (uAura - 20.0) * (0.17 + 0.03 * sin(uClock * 2.6));
         } else if (uAura > 9.0) {
           // Ravan's body is worn by an AI: here and there the skin still breaks into red cells, more often when he is hurt
           vec3 q = (uRest * vec4(vRest, 1.0)).xyz * 26.0, id = floor(q), fr = abs(fract(q) - 0.5); float h = fract(sin(dot(id, vec3(12.9, 78.2, 37.7))) * 43758.5), hurt = uAura - 10.0;
           float on = smoothstep(0.965 - hurt * 0.14, 1.0, 0.5 + 0.5 * sin(uClock * (1.2 + h * 2.4) + h * 40.0)) * step(0.62 - hurt * 0.25, h) * mix(1.0, hurt * 0.8, step(41.0, q.y) * step(float(mId), 1.5)), edge = smoothstep(0.36, 0.47, max(fr.x, max(fr.y, fr.z)));
           outgoingLight = mix(outgoingLight, mix(vec3(0.55, 0.02, 0.03), vec3(1.5, 0.34, 0.16), edge), on * 0.9);
           if (uWake > 0.0) { if (mId == 1 && diffuseColor.r > 0.3 && diffuseColor.g < diffuseColor.r * 0.14) outgoingLight += vec3(1.6, 0.42, 0.06) * uWake * (0.8 + 0.2 * sin(uClock * 17.0)); outgoingLight += vec3(1.0, 0.36, 0.08) * pow(rimK, 2.5) * uWake * 0.55; }
         } else if (uAura > 0.5) {
           // blue light grows with experience: eyes, hands and hair, circuits, half a machine, all of it
           vec3 q = (uRest * vec4(vRest, 1.0)).xyz; float ey = length((vec2(abs(q.x), q.y) - vec2(0.0435, 1.7306)) * vec2(1.0, 0.85)), eye = (1.0 - smoothstep(0.013, 0.021, ey)) * step(0.1, q.z) * step(float(mId), 1.5);
           vec3 hot = vec3(0.72, 0.95, 1.0), blue = vec3(0.10, 0.48, 1.0); float pulse = 0.75 + 0.25 * sin(uClock * 3.0), glowK = 0.0;
           float mech = uAura > 4.5 ? 1.0 : uAura > 3.5 ? smoothstep(0.004, -0.004, q.x) : 0.0;
           if (uAura > 1.5) { float hand = step(q.y, 0.965) * step(0.18, abs(q.x)) * step(float(mId), 1.5) * step(0.7, q.y); float vein = 1.0 - smoothstep(0.0, 0.2, abs(sin(q.y * 95.0 + sin(q.x * 130.0) * 1.6 + q.z * 70.0))); glowK += hand * (0.28 + vein); if (mId == 2) glowK += smoothstep(1.86, 2.02, q.y) * 0.55 * smoothstep(0.35, 0.9, sin(q.x * 150.0 + q.z * 60.0)); }
           if (uAura > 2.5 && mId != 1 && mId != 2 && q.y < 1.56) {
             vec2 g = vec2(atan(q.x, q.z + 0.02) * 2.6, q.y * 9.0), id = floor(g), fr = fract(g); float h = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5), ln = h < 0.42 ? abs(fr.x - 0.5) : h < 0.78 ? abs(fr.y - 0.5) : min(abs(fr.x - 0.5), abs(fr.y - 0.5));
             float run = 0.35 + 0.65 * smoothstep(0.75, 1.0, sin(q.y * 7.0 - uClock * 4.0 + h * 6.3)); glowK += (1.0 - smoothstep(0.035, 0.09, ln)) * step(h, 0.9) * run + (1.0 - smoothstep(0.07, 0.12, length(fr - 0.5))) * step(0.78, h);
           }
           if (mech > 0.0) {
             float lum = dot(outgoingLight, vec3(0.3, 0.6, 0.1)); vec3 steel = mix(vec3(0.01, 0.045, 0.22), vec3(0.07, 0.34, 1.0), smoothstep(0.02, 0.55, lum + 0.1)); float seam = 1.0 - smoothstep(0.02, 0.05, abs(fract(q.y * 7.5) - 0.5)); if (mId == 1 && q.y > 1.6) seam = max(1.0 - smoothstep(0.002, 0.0042, abs(abs(q.x) - 0.062)), 1.0 - smoothstep(0.0015, 0.0036, abs(q.y - 1.79)));
             outgoingLight = mix(outgoingLight, steel, mech * (1.0 - eye)); glowK += seam * mech * 0.9; if (mId == 2) glowK += mech * 0.35 * step(0.6, sin(q.x * 190.0 + q.y * 30.0));
             float edge = 1.0 - smoothstep(0.0, 0.006, abs(q.x)); if (uAura < 4.5) glowK += edge * 1.4;
           }
           float fres = pow(rimK, 3.0) * (uAura - 1.0) * 0.16; outgoingLight = mix(outgoingLight, mix(blue, hot, min(1.0, glowK * 0.7)), min(1.0, glowK * pulse)) + blue * (max(0.0, fres) + max(0.0, glowK - 0.6) * 0.5);
           outgoingLight = mix(outgoingLight, mix(vec3(0.03, 0.4, 1.3), hot * 1.3, 1.0 - smoothstep(0.002, 0.0095, ey)), eye * (0.86 + 0.14 * pulse));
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
