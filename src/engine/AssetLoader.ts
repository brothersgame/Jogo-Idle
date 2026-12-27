import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Pipeline de modelos .glb.
 * Coloque os ficheiros em public/assets/models/ com estes nomes:
 * warrior.glb, archer.glb, mage.glb, assassin.glb, summoner.glb, paladin.glb,
 * monster_wolf.glb, monster_golem.glb, boss_abyssal.glb.
 * Se o .glb existir, é carregado (com sombras ligadas); caso contrário,
 * retorna null e o motor usa o rig 3D articulado de fallback.
 */
export class AssetLoader {
  private loader = new GLTFLoader();
  private cache = new Map<string, THREE.Group>();
  private missing = new Set<string>();

  async loadModel(modelId: string): Promise<THREE.Group | null> {
    // Space: ainda sem ficheiros .glb empacotados — usa o rig de fallback
    // (o mesmo comportamento do original sem modelos em public/assets/models/).
    // Quando os modelos forem empacotados, pôr MODELS_PACKAGED = true.
    const MODELS_PACKAGED = false as boolean;
    if (!MODELS_PACKAGED) return null;
    if (this.cache.has(modelId)) return cloneSkinned(this.cache.get(modelId)!) as THREE.Group;
    if (this.missing.has(modelId)) return null;
    const url = `/assets/models/${modelId}.glb`;
    try {
      const response = await fetch(url, { method: 'HEAD' });
      const contentType = response.headers.get('content-type') || '';
      // SPA fallback pode servir index.html (200 text/html) para um .glb
      // inexistente; tratar como missing em vez de tentar parsear HTML.
      if (!response.ok || contentType.includes('text/html')) {
        this.missing.add(modelId);
        return null;
      }
      return await new Promise<THREE.Group | null>((resolve) => {
        this.loader.load(
          url,
          (gltf) => {
            gltf.scene.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (mesh.isMesh) {
                mesh.castShadow = true;
                mesh.receiveShadow = true;
              }
            });
            this.cache.set(modelId, gltf.scene);
            resolve(cloneSkinned(gltf.scene) as THREE.Group);
          },
          undefined,
          () => {
            this.missing.add(modelId);
            resolve(null);
          },
        );
      });
    } catch {
      this.missing.add(modelId);
      return null;
    }
  }
}
