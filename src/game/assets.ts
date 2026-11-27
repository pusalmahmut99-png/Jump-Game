import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

export type ModelKey =
  | 'character'
  | 'blockGrass'
  | 'blockGrassLong'
  | 'blockGrassLarge'
  | 'blockMovingBlue'
  | 'coinGold'
  | 'star'
  | 'heart'
  | 'jewel'
  | 'saw'
  | 'spikeBlock'
  | 'trapSpikes'
  | 'spring'
  | 'crate'
  | 'tree'
  | 'treePine'
  | 'flowers'
  | 'grass'
  | 'flag'
  | 'cloud';

const MODEL_PATHS: Record<ModelKey, string> = {
  character: '/models/character-oobi.glb',
  blockGrass: '/models/block-grass.glb',
  blockGrassLong: '/models/block-grass-long.glb',
  blockGrassLarge: '/models/block-grass-large.glb',
  blockMovingBlue: '/models/block-moving-blue.glb',
  coinGold: '/models/coin-gold.glb',
  star: '/models/star.glb',
  heart: '/models/heart.glb',
  jewel: '/models/jewel.glb',
  saw: '/models/saw.glb',
  spikeBlock: '/models/spike-block.glb',
  trapSpikes: '/models/trap-spikes.glb',
  spring: '/models/spring.glb',
  crate: '/models/crate.glb',
  tree: '/models/tree.glb',
  treePine: '/models/tree-pine.glb',
  flowers: '/models/flowers.glb',
  grass: '/models/grass.glb',
  flag: '/models/flag.glb',
  cloud: '/models/starter/cloud.glb',
};

const SHINY_KEYS = new Set<ModelKey>(['coinGold', 'star', 'jewel', 'heart', 'saw']);

export interface LoadedAssets {
  characterGltf: GLTF;
  templates: Record<ModelKey, THREE.Group>;
  cloneProp: (key: Exclude<ModelKey, 'character'>) => THREE.Group;
}

function tuneMaterials(root: THREE.Object3D, key: ModelKey): void {
  const isShiny = SHINY_KEYS.has(key);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = key !== 'cloud' && key !== 'grass' && key !== 'flowers';
    mesh.receiveShadow = true;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      if ('roughness' in mat) {
        const std = mat as THREE.MeshStandardMaterial;
        std.roughness = isShiny ? 0.24 : 0.64;
        std.metalness = isShiny ? 0.42 : 0.06;
        std.envMapIntensity = isShiny ? 1.35 : 0.85;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.needsUpdate = true;
        }
      }
    }
  });
}

export async function loadAllGameAssets(
  onProgress?: (progress: number) => void,
): Promise<LoadedAssets> {
  const entries = Object.entries(MODEL_PATHS) as [ModelKey, string][];
  const total = entries.length;
  let loaded = 0;

  const loader = new GLTFLoader();
  const gltfMap = new Map<ModelKey, GLTF>();

  await Promise.all(
    entries.map(async ([key, url]) => {
      const gltf = await loader.loadAsync(url);
      tuneMaterials(gltf.scene, key);
      gltfMap.set(key, gltf);
      loaded += 1;
      onProgress?.(loaded / total);
    }),
  );

  const characterGltf = gltfMap.get('character')!;
  const templates = {} as Record<ModelKey, THREE.Group>;

  for (const [key] of entries) {
    templates[key] = gltfMap.get(key)!.scene;
  }

  return {
    characterGltf,
    templates,
    cloneProp: (key) => templates[key].clone(true),
  };
}
