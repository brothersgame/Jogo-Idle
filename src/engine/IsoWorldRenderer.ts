import * as THREE from 'three';
import { ClassDef, ResourceNode, VfxEvent, WorldEntity, ZoneDef } from '../core/types';
import { AssetLoader } from './AssetLoader';

export interface RenderSnapshot {
  player: {
    x: number; z: number; rotY: number; moving: boolean;
    attackAnim: number; classDef: ClassDef; summonActive: boolean;
  };
  entities: WorldEntity[];
  resources: ResourceNode[];
  selectedUid: string | null;
  vfx: VfxEvent[];
  zone: ZoneDef;
}

export class IsoWorldRenderer {
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private renderer: THREE.WebGLRenderer;
  private container: HTMLElement;
  readonly assetLoader = new AssetLoader();

  private playerGroup: THREE.Group;
  private playerModel: THREE.Group | null = null;
  private playerClassId = '';
  private playerPrimaryMats: THREE.MeshStandardMaterial[] = [];
  private playerAccentMats: THREE.MeshStandardMaterial[] = [];
  private playerLeftLeg!: THREE.Mesh;
  private playerRightLeg!: THREE.Mesh;
  private playerWeaponGroup!: THREE.Group;
  private selectionRing: THREE.Mesh;
  private summonMesh: THREE.Group;

  private entityMeshes = new Map<string, THREE.Group>();
  private resourceMeshes = new Map<string, THREE.Group>();
  private vfxMeshes = new Map<string, THREE.Mesh>();
  private propGroup = new THREE.Group();

  private groundMesh!: THREE.Mesh;
  private textureLoader = new THREE.TextureLoader();
  private groundTextures = new Map<string, THREE.Texture>();
  private dirLight!: THREE.DirectionalLight;
  private ambientLight!: THREE.AmbientLight;
  private playerLight!: THREE.PointLight;

  private cameraAngleIndex = 0;
  private currentAngleRad = Math.PI / 4;
  private zoom = 14;
  private currentZoneId = '';

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1310');
    this.scene.fog = new THREE.FogExp2('#0c1310', 0.018);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.OrthographicCamera(
      -this.zoom * aspect, this.zoom * aspect, this.zoom, -this.zoom, 0.1, 140,
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.setupLights();
    this.buildTerrain();

    this.playerGroup = this.createHumanoidRig('#b91c1c', '#fbbf24');
    this.scene.add(this.playerGroup);

    this.summonMesh = this.createSummonSpirit();
    this.summonMesh.visible = false;
    this.scene.add(this.summonMesh);

    const ringGeo = new THREE.RingGeometry(0.85, 1.1, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ef4444', side: THREE.DoubleSide, transparent: true, opacity: 0.85,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.position.y = 0.04;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    this.scene.add(this.propGroup);
    window.addEventListener('resize', this.handleResize);
  }

  private setupLights() {
    this.ambientLight = new THREE.AmbientLight('#475569', 1.35);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight('#e2e8f0', 2.2);
    this.dirLight.position.set(18, 28, 16);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    const d = 28;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.playerLight = new THREE.PointLight('#f59e0b', 1.6, 11);
    this.playerLight.position.set(0, 2.4, 0);
    this.scene.add(this.playerLight);
  }

  private buildTerrain() {
    const geo = new THREE.PlaneGeometry(76, 76, 48, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: '#1d2b1f', roughness: 0.92, metalness: 0.08 });
    this.groundMesh = new THREE.Mesh(geo, mat);
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    const grid = new THREE.GridHelper(76, 38, '#ffffff', '#ffffff');
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.02;
    grid.position.y = 0.01;
    this.scene.add(grid);
  }

  private applyZoneGroundTexture(zone: ZoneDef) {
    const mat = this.groundMesh.material as THREE.MeshStandardMaterial;
    const cached = this.groundTextures.get(zone.id);
    if (cached) {
      mat.map = cached;
      mat.color.set('#ffffff');
      mat.needsUpdate = true;
      return;
    }

    // Fallback imediato enquanto a textura carrega ou caso não exista.
    mat.map = null;
    mat.color.set(zone.groundColor);
    mat.needsUpdate = true;

    const tex = this.textureLoader.load(
      `/assets/textures/ground_${zone.id}.jpg`,
      (loaded) => {
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.repeat.set(14, 14);
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this.groundTextures.set(zone.id, loaded);
        if (this.currentZoneId === zone.id) {
          mat.map = loaded;
          mat.color.set('#ffffff');
          mat.needsUpdate = true;
        }
      },
      undefined,
      () => {
        // Mantém a cor sólida de fallback caso a imagem falhe.
        if (this.currentZoneId === zone.id) {
          mat.map = null;
          mat.color.set(zone.groundColor);
          mat.needsUpdate = true;
        }
      },
    );
    void tex;
  }

  /** Liberta geometrias/materiais de uma subárvore, cada recurso uma vez. */
  private disposeObject3D(root: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const mat = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => materials.add(m));
      else if (mat) materials.add(mat);
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }

  private rebuildEnvironmentProps(zone: ZoneDef) {
    while (this.propGroup.children.length > 0) {
      const child = this.propGroup.children[0];
      this.propGroup.remove(child);
      this.disposeObject3D(child);
    }
    const rockMat = new THREE.MeshStandardMaterial({
      color: zone.id === 'abyss' ? '#292524' : zone.id === 'ruins' ? '#57534e' : '#334155',
      roughness: 0.85,
    });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: zone.id === 'abyss' ? '#7f1d1d' : zone.id === 'ruins' ? '#78350f' : '#14532d',
      roughness: 0.8,
    });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#271c19', roughness: 0.9 });

    let seed = zone.id.charCodeAt(0) * 137;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 42; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = 7 + rand() * 27;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      if (i % 3 === 0) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + rand() * 0.9, 0), rockMat);
        rock.position.set(x, 0.4, z);
        rock.rotation.set(rand(), rand(), rand());
        rock.castShadow = true;
        rock.receiveShadow = true;
        this.propGroup.add(rock);
      } else if (zone.id === 'ruins') {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.48, 1.8 + rand() * 2.2, 8), rockMat,
        );
        pillar.position.set(x, 1.0, z);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        this.propGroup.add(pillar);
      } else if (zone.id === 'abyss') {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.2 + rand() * 2, 5), rockMat);
        spire.position.set(x, 1.1, z);
        spire.castShadow = true;
        this.propGroup.add(spire);
      } else {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.8, 7), trunkMat);
        trunk.position.y = 0.9;
        trunk.castShadow = true;
        const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.4, 7), foliageMat);
        crown1.position.y = 2.4;
        crown1.castShadow = true;
        const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1, 1.9, 7), foliageMat);
        crown2.position.y = 3.4;
        crown2.castShadow = true;
        tree.add(trunk, crown1, crown2);
        tree.position.set(x, 0, z);
        this.propGroup.add(tree);
      }
    }
  }

  private createHumanoidRig(primaryHex: string, accentHex: string): THREE.Group {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.55, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.7 });
    this.playerPrimaryMats = [bodyMat];
    this.playerAccentMats = [trimMat];
    const skinMat = new THREE.MeshStandardMaterial({ color: '#e2c6b3', roughness: 0.7 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.8 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.42), bodyMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    group.add(torso);

    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.95, 0.14), bodyMat);
    cloak.position.set(0, 0.98, -0.24);
    cloak.rotation.x = 0.14;
    cloak.castShadow = true;
    group.add(cloak);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), skinMat);
    head.position.y = 1.72;
    head.castShadow = true;
    group.add(head);

    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.45, 10), trimMat);
    hood.position.set(0, 1.88, -0.03);
    hood.castShadow = true;
    group.add(hood);

    const legGeo = new THREE.BoxGeometry(0.24, 0.62, 0.26);
    this.playerLeftLeg = new THREE.Mesh(legGeo, darkMat);
    this.playerLeftLeg.position.set(-0.18, 0.31, 0);
    this.playerLeftLeg.castShadow = true;
    this.playerRightLeg = new THREE.Mesh(legGeo, darkMat);
    this.playerRightLeg.position.set(0.18, 0.31, 0);
    this.playerRightLeg.castShadow = true;
    group.add(this.playerLeftLeg, this.playerRightLeg);

    this.playerWeaponGroup = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.25, 0.22), trimMat);
    blade.position.set(0, 0.45, 0.35);
    blade.rotation.x = 0.45;
    blade.castShadow = true;
    this.playerWeaponGroup.add(blade);
    this.playerWeaponGroup.position.set(0.46, 1.05, 0.1);
    group.add(this.playerWeaponGroup);

    return group;
  }

  private async ensurePlayerModel(classDef: ClassDef) {
    if (this.playerClassId === classDef.id) return;
    this.playerClassId = classDef.id;
    const model = await this.assetLoader.loadModel(classDef.id);
    if (this.playerClassId !== classDef.id) return;
    if (model) {
      if (this.playerModel) {
        this.playerGroup.remove(this.playerModel);
        this.disposeObject3D(this.playerModel);
      }
      this.playerModel = model;
      this.playerGroup.add(model);
      this.playerGroup.children.forEach((child) => {
        if (child !== model) child.visible = false;
      });
    } else {
      // Sem .glb: mantém o rig articulado com as cores da classe.
      if (this.playerModel) {
        this.playerGroup.remove(this.playerModel);
        this.disposeObject3D(this.playerModel);
        this.playerModel = null;
      }
      this.playerGroup.children.forEach((child) => { child.visible = true; });
      this.playerPrimaryMats.forEach((m) => m.color.set(classDef.primaryColor));
      this.playerAccentMats.forEach((m) => m.color.set(classDef.accentColor));
    }
  }

  private createSummonSpirit(): THREE.Group {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 1),
      new THREE.MeshStandardMaterial({
        color: '#d946ef', emissive: '#9333ea', emissiveIntensity: 1.2, roughness: 0.2,
      }),
    );
    core.position.y = 1.3;
    g.add(core);
    return g;
  }

  private createMonsterMesh(ent: WorldEntity): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: ent.color, roughness: 0.65, metalness: 0.2 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: ent.isBoss ? '#fbbf24' : '#ef4444' });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.15), mat);
    body.position.y = 0.65;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.62), mat);
    head.position.set(0, 0.95, 0.62);
    head.castShadow = true;
    g.add(head);

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), eyeMat);
    eyeL.position.set(-0.16, 1.02, 0.92);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;
    g.add(eyeL, eyeR);

    if (ent.isBoss) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.06, 8, 20),
        new THREE.MeshBasicMaterial({ color: '#f59e0b' }),
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.55;
      g.add(crown);
    }
    g.scale.setScalar(ent.scale);
    return g;
  }

  /** Ângulo atual da câmara (rad), para alinhar o movimento WASD/setas. */
  public getCameraAngleRad(): number {
    return this.currentAngleRad;
  }

  public rotateCamera(dir: 1 | -1) {
    this.cameraAngleIndex = (this.cameraAngleIndex + dir + 4) % 4;
  }

  public adjustZoom(delta: number) {
    this.zoom = Math.max(8, Math.min(24, this.zoom + delta));
    this.handleResize();
  }

  public screenToWorld(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, hit) ? hit : null;
  }

  public updateAndRender(snap: RenderSnapshot, timeSec: number) {
    if (this.currentZoneId !== snap.zone.id) {
      this.currentZoneId = snap.zone.id;
      this.scene.background = new THREE.Color(snap.zone.fogColor);
      this.scene.fog = new THREE.FogExp2(snap.zone.fogColor, 0.017);
      this.applyZoneGroundTexture(snap.zone);
      this.ambientLight.color.set(snap.zone.ambientColor);
      this.dirLight.color.set(snap.zone.lightColor);
      this.rebuildEnvironmentProps(snap.zone);
    }

    void this.ensurePlayerModel(snap.player.classDef);

    this.playerGroup.position.set(snap.player.x, 0, snap.player.z);
    this.playerGroup.rotation.y = snap.player.rotY;
    this.playerLight.position.set(snap.player.x, 2.5, snap.player.z);
    this.playerLight.color.set(snap.player.classDef.accentColor);

    const walkSwing = snap.player.moving ? Math.sin(timeSec * 12) * 0.45 : 0;
    this.playerLeftLeg.rotation.x = walkSwing;
    this.playerRightLeg.rotation.x = -walkSwing;
    if (snap.player.attackAnim > 0) {
      this.playerWeaponGroup.rotation.x = Math.sin(snap.player.attackAnim * Math.PI) * 1.4;
    } else {
      this.playerWeaponGroup.rotation.x = Math.sin(timeSec * 2.5) * 0.08;
    }

    if (snap.player.summonActive) {
      this.summonMesh.visible = true;
      this.summonMesh.position.set(
        snap.player.x + Math.cos(timeSec * 2) * 1.4,
        Math.sin(timeSec * 4) * 0.18,
        snap.player.z + Math.sin(timeSec * 2) * 1.4,
      );
      this.summonMesh.rotation.y = timeSec * 2.5;
    } else {
      this.summonMesh.visible = false;
    }

    const activeIds = new Set<string>();
    for (const ent of snap.entities) {
      if (ent.state === 'dead') continue;
      activeIds.add(ent.uid);
      let mesh = this.entityMeshes.get(ent.uid);
      if (!mesh) {
        mesh = this.createMonsterMesh(ent);
        this.entityMeshes.set(ent.uid, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(ent.x, Math.abs(Math.sin(timeSec * 6 + ent.x)) * 0.08, ent.z);
      mesh.rotation.y = ent.rotY;
      mesh.scale.setScalar(ent.scale * (ent.hitFlash > 0 ? 1.12 : 1));
    }
    for (const [uid, mesh] of this.entityMeshes.entries()) {
      if (!activeIds.has(uid)) {
        this.disposeObject3D(mesh);
        this.scene.remove(mesh);
        this.entityMeshes.delete(uid);
      }
    }

    const activeRes = new Set<string>();
    for (const res of snap.resources) {
      if (res.charges <= 0) continue;
      activeRes.add(res.uid);
      let mesh = this.resourceMeshes.get(res.uid);
      if (!mesh) {
        mesh = new THREE.Group();
        const geo = res.type === 'ore'
          ? new THREE.OctahedronGeometry(0.55, 0)
          : new THREE.ConeGeometry(0.45, 0.85, 6);
        const mat = new THREE.MeshStandardMaterial({
          color: res.type === 'ore' ? '#38bdf8' : '#4ade80',
          emissive: res.type === 'ore' ? '#0284c7' : '#15803d',
          emissiveIntensity: 0.45,
        });
        const m = new THREE.Mesh(geo, mat);
        m.position.y = 0.45;
        m.castShadow = true;
        mesh.add(m);
        this.resourceMeshes.set(res.uid, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(res.x, 0, res.z);
      mesh.rotation.y = timeSec * 0.8;
    }
    for (const [uid, mesh] of this.resourceMeshes.entries()) {
      if (!activeRes.has(uid)) {
        this.disposeObject3D(mesh);
        this.scene.remove(mesh);
        this.resourceMeshes.delete(uid);
      }
    }

    const selected = snap.entities.find((e) => e.uid === snap.selectedUid && e.state !== 'dead');
    if (selected) {
      this.selectionRing.visible = true;
      this.selectionRing.position.set(selected.x, 0.04, selected.z);
      this.selectionRing.scale.setScalar(selected.scale * (1 + Math.sin(timeSec * 6) * 0.06));
    } else {
      this.selectionRing.visible = false;
    }

    const activeVfx = new Set<string>();
    for (const v of snap.vfx) {
      activeVfx.add(v.id);
      let mesh = this.vfxMeshes.get(v.id);
      const progress = 1 - v.ttl / v.maxTtl;
      if (!mesh) {
        const geo = v.type === 'projectile'
          ? new THREE.SphereGeometry(0.28, 10, 10)
          : new THREE.RingGeometry(0.2, Math.max(0.5, v.radius), 28);
        if (v.type !== 'projectile') geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: v.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
        });
        mesh = new THREE.Mesh(geo, mat);
        this.vfxMeshes.set(v.id, mesh);
        this.scene.add(mesh);
      }
      if (v.type === 'projectile' && v.targetX !== undefined && v.targetZ !== undefined) {
        mesh.position.set(
          v.x + (v.targetX - v.x) * progress, 1.1, v.z + (v.targetZ - v.z) * progress,
        );
      } else {
        mesh.position.set(v.x, 0.12 + progress * 0.4, v.z);
        mesh.scale.setScalar(0.5 + progress * 0.9);
      }
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - progress);
    }
    for (const [id, mesh] of this.vfxMeshes.entries()) {
      if (!activeVfx.has(id)) {
        this.disposeObject3D(mesh);
        this.scene.remove(mesh);
        this.vfxMeshes.delete(id);
      }
    }

    const targetAngle = Math.PI / 4 + this.cameraAngleIndex * (Math.PI / 2);
    let diff = targetAngle - this.currentAngleRad;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentAngleRad += diff * 0.12;
    const camDist = 24;
    this.camera.position.set(
      snap.player.x + Math.cos(this.currentAngleRad) * camDist,
      19.6,
      snap.player.z + Math.sin(this.currentAngleRad) * camDist,
    );
    this.camera.lookAt(snap.player.x, 0.6, snap.player.z);

    this.dirLight.position.set(snap.player.x + 16, 26, snap.player.z + 14);
    this.dirLight.target.position.set(snap.player.x, 0, snap.player.z);

    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = () => {
    if (!this.container) return;
    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera.left = -this.zoom * aspect;
    this.camera.right = this.zoom * aspect;
    this.camera.top = this.zoom;
    this.camera.bottom = -this.zoom;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  };

  public dispose() {
    window.removeEventListener('resize', this.handleResize);
    this.disposeObject3D(this.scene);
    this.groundTextures.forEach((tex) => tex.dispose());
    this.groundTextures.clear();
    this.entityMeshes.clear();
    this.resourceMeshes.clear();
    this.vfxMeshes.clear();
    this.playerModel = null;
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
