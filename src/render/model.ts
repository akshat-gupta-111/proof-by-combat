import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { REFLECT } from './mirror';
import { makeChair } from './chair';
import type { Garment } from './cloth';
import { celMaterial, inkMaterial, type CelMaterial } from './toon';
import type { FighterId } from '../sim/types';

export type BoneName =
  | 'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'hair'
  | 'armL' | 'foreL' | 'handL' | 'armR' | 'foreR' | 'handR'
  | 'thighL' | 'shinL' | 'footL' | 'thighR' | 'shinR' | 'footR' | 'coatL' | 'coatR';

export interface FighterModel {
  root: THREE.Group;
  bones: Record<BoneName, THREE.Bone>;
  cel: CelMaterial;
  shadow: THREE.SkinnedMesh;
  /** its loose cloth, made when it first enters a fight */
  garment?: Garment | null;
}

const RIM: Record<FighterId, number> = { gupta: 0x7fc0ff, newton: 0xffa040, einstein: 0x7fc8ff, galileo: 0xff8a70, raman: 0xff8ad0, archimedes: 0x5ff0dc, curie: 0xa8ff80, tesla: 0xb0a0ff, noether: 0xffe6a0, aryabhata: 0x9ab0ff, bhaskara: 0xffc070, sushruta: 0xa0ffc0, patanjali: 0xffd890, hawking: 0xd0a0ff, ramanujan: 0xff8aa0, ravan: 0xff7a50 };

/** Skinned mesh flattened onto the ground plane; stencil keeps overlapping limbs from double-darkening. */
function shadowMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({
    color: 0x2a1c3a, transparent: true, opacity: 0.38, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 wp = modelMatrix * vec4(transformed, 1.0);
       float h = max(wp.y, 0.0);
       wp.x += h * 0.42; wp.z -= h * 0.34; wp.y = 0.012;
       vec4 mvPosition = viewMatrix * wp;
       gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return m;
}

const cache = new Map<FighterId, Promise<FighterModel>>();

export function loadFighter(id: FighterId): Promise<FighterModel> {
  let p = cache.get(id);
  if (!p) { cache.set(id, (p = load(id))); p.catch(() => cache.delete(id)); } // a dropped connection can be retried
  return p;
}

async function load(id: FighterId): Promise<FighterModel> {
  const gltf = await new GLTFLoader().loadAsync(`/models/${id}.glb`);
  const root = new THREE.Group();
  root.add(gltf.scene);
  let body!: THREE.SkinnedMesh;
  const bones = {} as Record<BoneName, THREE.Bone>;
  gltf.scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) body = o as THREE.SkinnedMesh;
    if ((o as THREE.Bone).isBone) bones[o.name as BoneName] = o as THREE.Bone;
  });
  const ids = body.geometry.getAttribute('_mat'); if (ids) { body.geometry.setAttribute('mat', ids); body.geometry.deleteAttribute('_mat'); }
  const cel = celMaterial(RIM[id]); root.updateMatrixWorld(true); cel.userData.rest.value.multiplyMatrices(body.skeleton.bones[0].matrixWorld, body.skeleton.boneInverses[0]);
  body.material = cel;
  body.frustumCulled = false; body.castShadow = body.receiveShadow = true; body.layers.enable(REFLECT);
  const twin = (mat: THREE.Material, order: number) => {
    const m = new THREE.SkinnedMesh(body.geometry, mat);
    m.bind(body.skeleton, body.bindMatrix);
    m.frustumCulled = false;
    m.renderOrder = order;
    body.parent!.add(m);
    return m;
  };
  twin(inkMaterial(0.0085, true), 0);
  const shadow = twin(shadowMaterial(), 1);
  if (id === 'hawking') root.add(makeChair());
  return { root, bones, cel, shadow };
}
