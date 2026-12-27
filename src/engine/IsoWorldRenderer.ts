import * as THREE from 'three';
import type { ClassDef, ClassId, ResourceNode, VfxEvent, WorldEntity, ZoneDef } from '../core/types';
import { AssetLoader } from './AssetLoader';
import { VfxFlipbookPlayer } from './VfxFlipbookPlayer';
// Sprites 2.5D recortados das folhas de personagens (2026-12-27):
// grelha 3x3 = linhas [frente, costas, lateral p/ direita] x
// colunas [idle, walk, attack], fundo transparente. As 6 classes têm
// sprite; o rig 3D/.glb fica como fallback se a textura falhar.
const spriteWarriorUrl = '/assets/sprites/warrior.png';
const spriteMageUrl = '/assets/sprites/mage.png';
const spriteArcherUrl = '/assets/sprites/archer.png';
const spriteAssassinUrl = '/assets/sprites/assassin.png';
const spriteSummonerUrl = '/assets/sprites/summoner.png';
const spritePaladinUrl = '/assets/sprites/paladin.png';
// Folhas de efeitos das habilidades: grelha 6 frames x 4 linhas (uma por
// habilidade, ver fxRow no catálogo), fundo preto convertido em alpha por
// luminância para blending aditivo. As 6 classes têm folha própria.
const fxWarriorUrl = '/assets/effects/warrior.png';
const fxArcherUrl = '/assets/effects/archer.png';
const fxMageUrl = '/assets/effects/mage.png';
const fxAssassinUrl = '/assets/effects/assassin.png';
const fxSummonerUrl = '/assets/effects/summoner.png';
const fxPaladinUrl = '/assets/effects/paladin.png';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SPRITE_URLS: Partial<Record<ClassId, string>> = {
  warrior: spriteWarriorUrl,
  mage: spriteMageUrl,
  archer: spriteArcherUrl,
  assassin: spriteAssassinUrl,
  summoner: spriteSummonerUrl,
  paladin: spritePaladinUrl,
};
/** Altura do quad do sprite por classe: compensa a margem acima da cabeça
 *  em cada recorte para o corpo ter a mesma altura em todas as classes. */
const SPRITE_HEIGHTS: Partial<Record<ClassId, number>> = {
  warrior: 2.55, archer: 2.82, mage: 2.95, assassin: 2.55, summoner: 2.76, paladin: 2.68,
};
const FX_URLS: Partial<Record<ClassId, string>> = {
  warrior: fxWarriorUrl,
  archer: fxArcherUrl,
  mage: fxMageUrl,
  assassin: fxAssassinUrl,
  summoner: fxSummonerUrl,
  paladin: fxPaladinUrl,
};
// Texturas seamless de terreno por zona (commit 2ea99ff no Jogo-Idle:
// public/assets/textures/ground_<zona>.jpg), servidas em /assets/...
const groundForestUrl = '/assets/textures/ground_forest.jpg';
const groundRuinsUrl = '/assets/textures/ground_ruins.jpg';
const groundAbyssUrl = '/assets/textures/ground_abyss.jpg';


// Props billboard 2.5D do Bosque recortados da folha enviada pelo Jordan
// (2026-12-27): árvores retorcidas/secas nas margens, elementos baixos
// espalhados com parcimónia fora da clareira central. Sem colisão.
const propTreeBigUrl = '/assets/props/forest_tree_big.png';
const propTreeMidUrl = '/assets/props/forest_tree_mid.png';
const propDeadTreeUrl = '/assets/props/forest_dead_tree.png';
const propDeadLeanUrl = '/assets/props/forest_dead_lean.png';
const propTreeSmallUrl = '/assets/props/forest_tree_small.png';
const propRockRootsUrl = '/assets/props/forest_rock_roots.png';
const propStumpUrl = '/assets/props/forest_stump.png';
const propRootsMoundUrl = '/assets/props/forest_roots_mound.png';
const propBushUrl = '/assets/props/forest_bush.png';
const propLogUrl = '/assets/props/forest_log.png';
const propStonesUrl = '/assets/props/forest_stones.png';
const propRootsAUrl = '/assets/props/forest_roots_a.png';
const propRootsBUrl = '/assets/props/forest_roots_b.png';
const propRootsCUrl = '/assets/props/forest_roots_c.png';

const FOREST_PROP_URLS: Record<string, string> = {
  tree_big: propTreeBigUrl, tree_mid: propTreeMidUrl, dead_tree: propDeadTreeUrl,
  dead_lean: propDeadLeanUrl, tree_small: propTreeSmallUrl,
  rock_roots: propRockRootsUrl, stump: propStumpUrl, roots_mound: propRootsMoundUrl,
  bush: propBushUrl, log: propLogUrl, stones: propStonesUrl,
  roots_a: propRootsAUrl, roots_b: propRootsBUrl, roots_c: propRootsCUrl,
};
/** name, count, minR, maxR, minH, maxH — árvores nas margens, baixos fora da clareira. */
const FOREST_PROP_PLAN: [string, number, number, number, number, number][] = [
  ['tree_big', 10, 29, 46, 8.5, 11],
  ['tree_mid', 10, 26, 45, 7, 9],
  ['dead_tree', 7, 27, 46, 7, 9],
  ['dead_lean', 7, 27, 46, 6.5, 8.5],
  ['tree_small', 8, 21, 43, 5, 6.5],
  ['rock_roots', 7, 18, 44, 2.6, 3.4],
  ['stump', 6, 15, 42, 1.9, 2.5],
  ['roots_mound', 7, 14, 43, 1.5, 2],
  ['bush', 10, 14, 44, 1.7, 2.3],
  ['log', 5, 15, 42, 1.4, 1.8],
  ['stones', 7, 14, 43, 1.6, 2.1],
  ['roots_a', 4, 13, 42, 1.1, 1.5],
  ['roots_b', 4, 13, 42, 1.1, 1.5],
  ['roots_c', 4, 13, 42, 0.8, 1.1],
];

const GROUND_TEXTURE_URLS: Record<string, string> = {
  forest: groundForestUrl,
  ruins: groundRuinsUrl,
  abyss: groundAbyssUrl,
};

// ---------------------------------------------------------------------------
// Solo do mapa em geometria Three.js (2026-12-27): ilha elevada de
// 100x100 unidades com heightmap procedural por zona — clareira central
// plana onde o herói caça, relevo a subir para as bordas, taludes de terra
// escura a afunilar por baixo (referência do Jordan para o Bosque:
// clareira elevada, névoa roxa, luz quente central, árvores retorcidas e
// raízes nas margens). Ruínas/Fenda usam a mesma base com identidade
// própria (terraços de pedra / cristas vulcânicas).
export const WORLD_HALF = 50; // terreno de 100x100 unidades (metros)

interface TerrainStyle {
  seed: number; rim: number; roll: number; stepped: boolean; ridged: boolean;
  fogDensity: number; skyTop: string; skyBottom: string;
  cliffTop: string; cliffBottom: string;
  slopeTint: [number, number, number]; pathTint: [number, number, number];
  groundTint: [number, number, number];
  moteColor: string; centerLight: string; centerIntensity: number;
}
const TERRAIN_STYLES: Record<string, TerrainStyle> = {
  forest: {
    seed: 11, rim: 2.7, roll: 0.55, stepped: false, ridged: false,
    fogDensity: 0.0092, skyTop: '#2a1850', skyBottom: '#6d4a9e',
    cliffTop: '#54402c', cliffBottom: '#33224d',
    slopeTint: [0.6, 0.55, 0.48], pathTint: [1.38, 1.2, 0.84], groundTint: [0.9, 1.1, 0.88],
    moteColor: '#ffd98a', centerLight: '#ffb36b', centerIntensity: 185,
  },
  ruins: {
    seed: 29, rim: 3.5, roll: 0.85, stepped: true, ridged: false,
    fogDensity: 0.0115, skyTop: '#17110d', skyBottom: '#4a3423',
    cliffTop: '#4c3b2c', cliffBottom: '#171008',
    slopeTint: [0.58, 0.52, 0.46], pathTint: [1.3, 1.16, 0.9], groundTint: [1.02, 0.99, 0.93],
    moteColor: '#ffb36b', centerLight: '#ff9a4d', centerIntensity: 150,
  },
  abyss: {
    seed: 47, rim: 4.4, roll: 1.05, stepped: false, ridged: true,
    fogDensity: 0.012, skyTop: '#12060a', skyBottom: '#4a1220',
    cliffTop: '#3d2320', cliffBottom: '#12060a',
    slopeTint: [0.55, 0.42, 0.4], pathTint: [1.25, 0.95, 0.8], groundTint: [1.06, 0.92, 0.88],
    moteColor: '#ff8a4d', centerLight: '#ff6a33', centerIntensity: 190,
  },
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function hash2(ix: number, iz: number, seed: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x); const iz = Math.floor(z);
  const fx = x - ix; const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx); const uz = fz * fz * (3 - 2 * fz);
  return lerp(
    lerp(hash2(ix, iz, seed), hash2(ix + 1, iz, seed), ux),
    lerp(hash2(ix, iz + 1, seed), hash2(ix + 1, iz + 1, seed), ux), uz,
  );
}
function fbm(x: number, z: number, seed: number): number {
  return valueNoise(x, z, seed) * 0.55
    + valueNoise(x * 2.1 + 13.7, z * 2.1 + 7.3, seed + 5) * 0.3
    + valueNoise(x * 4.3 + 31.1, z * 4.3 + 17.9, seed + 9) * 0.15;
}
/** Transforma uma geometria (posição/rotação/escala) para fundir props. */
function xform(
  geo: THREE.BufferGeometry, x: number, y: number, z: number,
  rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1,
): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  geo.applyMatrix4(m);
  return geo;
}
/** Cilindro entre dois pontos (ramos, raízes, troncos inclinados). */
function limb(
  ax: number, ay: number, az: number, bx: number, by: number, bz: number,
  r0: number, r1: number,
): THREE.BufferGeometry {
  const a = new THREE.Vector3(ax, ay, az);
  const b = new THREE.Vector3(bx, by, bz);
  const dir = b.clone().sub(a);
  const len = Math.max(0.01, dir.length());
  const geo = new THREE.CylinderGeometry(r1, r0, len, 7);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), dir.normalize(),
  );
  const mid = a.add(b).multiplyScalar(0.5);
  geo.applyMatrix4(new THREE.Matrix4().compose(
    mid, q, new THREE.Vector3(1, 1, 1),
  ));
  return geo;
}

export interface RenderSnapshot {
  player: {
    x: number; z: number; rotY: number; moving: boolean;
    attackAnim: number; classDef: ClassDef; summonActive: boolean;
    /** 0..1 logo após levar um golpe: recuo + flash no sprite. */
    hitFlash?: number;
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
  private fxSprites = new Map<string, VfxFlipbookPlayer>();
  private propGroup = new THREE.Group();

  // Sprite 2.5D do herói (billboard) + sombra de contacto.
  private playerSprite: THREE.Sprite;
  private playerShadow: THREE.Mesh;
  private spriteTextures = new Map<ClassId, THREE.Texture>();
  private fxTextures = new Map<ClassId, THREE.Texture>();

  private groundMesh!: THREE.Mesh;
  private apronMesh: THREE.Mesh | null = null;
  private mistMesh: THREE.Mesh | null = null;
  private summonPlayer: VfxFlipbookPlayer | null = null;
  private lastTimeSec = 0;
  // Direção suavizada do sprite (lerp angular + histerese de linha).
  private displayRotY: number | null = null;
  private spriteRow = 0;
  private spriteFlip = false;
  private cliffMesh: THREE.Mesh | null = null;
  private skyMesh!: THREE.Mesh;
  private skyUniforms!: { topColor: { value: THREE.Color }; bottomColor: { value: THREE.Color } };
  private motes: THREE.Points | null = null;
  private terrainStyle: TerrainStyle = TERRAIN_STYLES.forest as TerrainStyle;
  private centerLight!: THREE.PointLight;
  private billboardGroup = new THREE.Group();
  private billboardShadow: THREE.Mesh | null = null;
  private propTextures = new Map<string, THREE.Texture>();
  private propMaterials = new Map<string, THREE.SpriteMaterial>();
  private lastZone: ZoneDef | null = null;
  private textureLoader = new THREE.TextureLoader();
  private groundTextures = new Map<string, THREE.Texture>();
  private groundTexturesLoading = new Set<string>();
  private dirLight!: THREE.DirectionalLight;
  private ambientLight!: THREE.AmbientLight;
  private playerLight!: THREE.PointLight;

  private cameraAngleIndex = 0;
  private currentAngleRad = Math.PI / 4;
  private zoom = 14.5;
  private currentZoneId = '';

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#3d2766');
    this.scene.fog = new THREE.FogExp2('#3d2766', 0.0092);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.OrthographicCamera(
      -this.zoom * aspect, this.zoom * aspect, this.zoom, -this.zoom, 0.1, 420,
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
    this.buildSky();
    this.buildTerrain();
    this.buildApronAndMist();

    this.playerGroup = this.createHumanoidRig('#b91c1c', '#fbbf24');
    this.scene.add(this.playerGroup);

    this.playerSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      transparent: true, alphaTest: 0.08, depthWrite: true,
    }));
    this.playerSprite.visible = false;
    this.scene.add(this.playerSprite);

    const shadowGeo = new THREE.CircleGeometry(0.58, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    this.playerShadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({
      color: '#000000', transparent: true, opacity: 0.38, depthWrite: false,
    }));
    this.playerShadow.scale.set(1.3, 1, 0.82);
    this.playerShadow.position.y = 0.03;
    this.playerShadow.visible = false;
    this.scene.add(this.playerShadow);

    this.preloadSpriteAndFxTextures();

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
    this.scene.add(this.billboardGroup);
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

    this.playerLight = new THREE.PointLight('#f59e0b', 14, 13, 2);
    this.playerLight.position.set(0, 2.4, 0);
    this.scene.add(this.playerLight);

    // Luz quente sobre a clareira central (referência do Bosque).
    this.centerLight = new THREE.PointLight('#ffb36b', 240, 85, 2);
    this.centerLight.position.set(0, 12, 0);
    this.scene.add(this.centerLight);
  }

  /** Céu em gradiente (névoa roxa do Bosque; tons próprios nas outras zonas). */
  private buildSky() {
    this.skyUniforms = {
      topColor: { value: new THREE.Color('#1d1038') },
      bottomColor: { value: new THREE.Color('#4b2a72') },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vPos;
        void main() {
          float t = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(t, 0.72)), 1.0);
        }`,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(190, 24, 16), mat);
    this.skyMesh.renderOrder = -1;
    this.scene.add(this.skyMesh);
  }

  /** Máscara do caminho de terra que cruza a clareira (tint + aplanamento). */
  private pathMask(x: number, z: number): number {
    const d1 = Math.abs(z - 2.4 * Math.sin(x * 0.11));
    const d2 = Math.abs(x - 2.2 * Math.sin(z * 0.09 + 1.3));
    return smoothstep(3.6, 1.5, Math.min(d1, d2));
  }

  /** Altura do solo em (x,z) na zona atual: clareira plana, relevo e bordas. */
  public terrainHeight(x: number, z: number): number {
    const st = this.terrainStyle;
    const r = Math.hypot(x, z);
    const edge = Math.max(Math.abs(x), Math.abs(z)) / WORLD_HALF;
    const clear = smoothstep(15, 34, r);
    let base = fbm(x * 0.045, z * 0.045, st.seed) * 2 - 1;
    if (st.ridged) base = 1 - Math.abs(base) * 1.6;
    const detail = fbm(x * 0.17, z * 0.17, st.seed + 21) * 2 - 1;
    let h = base * st.roll * clear + detail * 0.13 * (0.25 + 0.75 * clear);
    h += Math.pow(smoothstep(0.56, 1, edge), 1.7) * st.rim;
    h -= smoothstep(0.93, 1, edge) * 0.55; // lábio que rola para o talude
    h *= 1 - this.pathMask(x, z) * 0.5 * smoothstep(16, 42, r);
    if (st.stepped) h = lerp(h, Math.round(h / 0.55) * 0.55, 0.38 * clear);
    return h;
  }

  /** Piso contínuo à volta da ilha + anel de névoa: sem void preto.
   *  O avental (disco largo sob os taludes, com ruído de cor) liga as
   *  bordas da ilha ao horizonte de névoa roxa da referência. */
  private buildApronAndMist() {
    const geo = new THREE.RingGeometry(38, 240, 96, 14);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const near = new THREE.Color('#2c3d2a');
    const far = new THREE.Color('#4b3673');
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const n = fbm(x * 0.03, z * 0.03, 77);
      tmp.copy(near).lerp(far, smoothstep(52, 190, r));
      tmp.multiplyScalar(0.82 + n * 0.4);
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.apronMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 1, metalness: 0,
    }));
    this.apronMesh.position.y = -7.6;
    this.scene.add(this.apronMesh);

    // Anel de névoa roxa a abraçar as bordas da ilha (gradiente radial).
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 256;
    const c2 = canvas.getContext('2d');
    if (c2) {
      const g = c2.createRadialGradient(128, 128, 52, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.62, 'rgba(255,255,255,0.34)');
      g.addColorStop(0.85, 'rgba(255,255,255,0.16)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c2.fillStyle = g;
      c2.fillRect(0, 0, 256, 256);
    }
    const mistGeo = new THREE.PlaneGeometry(196, 196);
    mistGeo.rotateX(-Math.PI / 2);
    this.mistMesh = new THREE.Mesh(mistGeo, new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas), color: '#8b6cc9', transparent: true,
      opacity: 0.85, depthWrite: false,
    }));
    this.mistMesh.position.y = 0.9;
    this.mistMesh.renderOrder = 2;
    this.scene.add(this.mistMesh);
  }

  private buildTerrain() {
    const geo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, 8, 8);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: '#24351f', roughness: 0.95, metalness: 0.02, vertexColors: true,
    });
    this.groundMesh = new THREE.Mesh(geo, mat);
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);
  }

  /** Reconstrói o solo da zona: heightmap 128x128, tint por altura/
   *  inclinação/caminho/luz central, taludes da ilha e motes no ar. */
  private buildTerrainForZone(zone: ZoneDef) {
    const st = TERRAIN_STYLES[zone.id] ?? (TERRAIN_STYLES.forest as TerrainStyle);
    this.terrainStyle = st;

    const geo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, 128, 128);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const eps = 1.1;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = this.terrainHeight(x, z);
      pos.setY(i, h);
      const slope = Math.hypot(
        this.terrainHeight(x + eps, z) - this.terrainHeight(x - eps, z),
        this.terrainHeight(x, z + eps) - this.terrainHeight(x, z - eps),
      ) / (2 * eps);
      const r = Math.hypot(x, z);
      const warm = Math.exp(-(r * r) / (2 * 23 * 23));
      let cr = st.groundTint[0] + warm * 0.16;
      let cg = st.groundTint[1] + warm * 0.09;
      let cb = st.groundTint[2] - warm * 0.04;
      const slopeT = smoothstep(0.3, 0.9, slope);
      cr = lerp(cr, st.slopeTint[0], slopeT);
      cg = lerp(cg, st.slopeTint[1], slopeT);
      cb = lerp(cb, st.slopeTint[2], slopeT);
      const lowT = smoothstep(0.3, -0.7, h) * 0.3;
      cr = lerp(cr, 0.7, lowT); cg = lerp(cg, 0.78, lowT); cb = lerp(cb, 0.7, lowT);
      const pathT = this.pathMask(x, z) * 0.85;
      cr = lerp(cr, st.pathTint[0], pathT);
      cg = lerp(cg, st.pathTint[1], pathT);
      cb = lerp(cb, st.pathTint[2], pathT);
      colors[i * 3] = cr; colors[i * 3 + 1] = cg; colors[i * 3 + 2] = cb;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    this.groundMesh.geometry.dispose();
    this.groundMesh.geometry = geo;
    this.applyZoneGroundTexture(zone);

    this.buildCliff(st, zone.id);
    this.buildMotes(st);

    this.skyUniforms.topColor.value.set(st.skyTop);
    this.skyUniforms.bottomColor.value.set(st.skyBottom);
    this.scene.background = new THREE.Color(zone.fogColor);
    this.scene.fog = new THREE.FogExp2(zone.fogColor, st.fogDensity);
    this.centerLight.color.set(st.centerLight);
    this.centerLight.intensity = st.centerIntensity;
    if (this.mistMesh) {
      (this.mistMesh.material as THREE.MeshBasicMaterial).color.set(
        zone.id === 'forest' ? '#8b6cc9' : zone.id === 'ruins' ? '#a98a68' : '#c96a5a',
      );
    }
    if (this.apronMesh) {
      (this.apronMesh.material as THREE.MeshStandardMaterial).color.set(
        zone.id === 'forest' ? '#ffffff' : zone.id === 'ruins' ? '#cbb49a' : '#d9a08f',
      );
    }
  }

  /** Taludes de terra escura: anéis que afunilam por baixo da ilha. */
  private buildCliff(st: TerrainStyle, zoneId: string) {
    const perimeter: [number, number][] = [];
    const step = 2.5;
    for (let t = -WORLD_HALF; t < WORLD_HALF; t += step) perimeter.push([t, -WORLD_HALF]);
    for (let t = -WORLD_HALF; t < WORLD_HALF; t += step) perimeter.push([WORLD_HALF, t]);
    for (let t = WORLD_HALF; t > -WORLD_HALF; t -= step) perimeter.push([t, WORLD_HALF]);
    for (let t = WORLD_HALF; t > -WORLD_HALF; t -= step) perimeter.push([-WORLD_HALF, t]);

    const rings = [
      { inset: 0, dy: -0.06 }, { inset: 1.6, dy: -3.6 }, { inset: 5, dy: -8 },
      { inset: 12, dy: -12.5 }, { inset: 24, dy: -16 },
    ];
    const top = new THREE.Color(st.cliffTop);
    const bottom = new THREE.Color(st.cliffBottom);
    const moss = new THREE.Color('#2e4a2a');
    const ringVerts: THREE.Vector3[][] = rings.map((ring, ri) =>
      perimeter.map(([x, z], pi) => {
        const scale = (WORLD_HALF - ring.inset) / WORLD_HALF;
        const jitter = ri === 0 ? 0 : (hash2(pi, ri * 7, st.seed) - 0.5) * 1.7;
        const jx = (hash2(pi * 3, ri, st.seed + 3) - 0.5) * (ri === 0 ? 0 : 1.4);
        const jz = (hash2(pi * 5, ri, st.seed + 6) - 0.5) * (ri === 0 ? 0 : 1.4);
        return new THREE.Vector3(
          x * scale + jx,
          this.terrainHeight(x, z) + ring.dy + jitter,
          z * scale + jz,
        );
      }),
    );
    const positions: number[] = [];
    const colors: number[] = [];
    const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, col: THREE.Color) => {
      for (const v of [a, b, c]) {
        positions.push(v.x, v.y, v.z);
        colors.push(col.r, col.g, col.b);
      }
    };
    const n = perimeter.length;
    for (let ri = 0; ri < rings.length - 1; ri++) {
      const upper = ringVerts[ri] as THREE.Vector3[];
      const lower = ringVerts[ri + 1] as THREE.Vector3[];
      for (let pi = 0; pi < n; pi++) {
        const pj = (pi + 1) % n;
        const t = (ri + 0.5) / (rings.length - 1);
        const col = top.clone().lerp(bottom, t);
        const vary = 0.82 + hash2(pi, ri * 11, st.seed + 13) * 0.36;
        col.multiplyScalar(vary);
        if (zoneId === 'forest' && ri < 2 && hash2(pi, ri, st.seed + 17) > 0.55) {
          col.lerp(moss, 0.45);
        }
        const a = upper[pi] as THREE.Vector3;
        const b = upper[pj] as THREE.Vector3;
        const c = lower[pj] as THREE.Vector3;
        const d = lower[pi] as THREE.Vector3;
        pushTri(a, d, c, col);
        pushTri(a, c, b, col);
      }
    }
    const last = ringVerts[rings.length - 1] as THREE.Vector3[];
    const tip = new THREE.Vector3(0, -19, 0);
    for (let pi = 0; pi < n; pi++) {
      const pj = (pi + 1) % n;
      pushTri(last[pi] as THREE.Vector3, tip, last[pj] as THREE.Vector3, bottom);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    if (!this.cliffMesh) {
      this.cliffMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        vertexColors: true, flatShading: true, roughness: 1, metalness: 0,
      }));
      this.cliffMesh.receiveShadow = true;
      this.scene.add(this.cliffMesh);
    } else {
      this.cliffMesh.geometry.dispose();
      this.cliffMesh.geometry = geo;
    }
  }

  /** Pirilampos/brasas a flutuar sobre o mapa (cor por zona). */
  private buildMotes(st: TerrainStyle) {
    if (this.motes) {
      this.scene.remove(this.motes);
      this.motes.geometry.dispose();
      (this.motes.material as THREE.Material).dispose();
      this.motes = null;
    }
    const count = 150;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = hash2(i, 1, st.seed) * Math.PI * 2;
      const dist = 4 + hash2(i, 2, st.seed) * 43;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      positions[i * 3] = x;
      positions[i * 3 + 1] = this.terrainHeight(x, z) + 0.6 + hash2(i, 3, st.seed) * 3.2;
      positions[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx2d = canvas.getContext('2d');
    if (ctx2d) {
      const grad = ctx2d.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.4, 'rgba(255,255,255,0.55)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx2d.fillStyle = grad;
      ctx2d.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(canvas);
    this.motes = new THREE.Points(geo, new THREE.PointsMaterial({
      color: st.moteColor, size: 0.34, map: tex, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    }));
    this.scene.add(this.motes);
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

    const url = GROUND_TEXTURE_URLS[zone.id];
    if (!url || this.groundTexturesLoading.has(zone.id)) return;
    this.groundTexturesLoading.add(zone.id);

    this.textureLoader.load(
      url,
      (loaded) => {
        this.groundTexturesLoading.delete(zone.id);
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.repeat.set(18, 18);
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
        this.groundTexturesLoading.delete(zone.id);
        // Mantém a cor sólida de fallback caso a imagem falhe.
        if (this.currentZoneId === zone.id) {
          mat.map = null;
          mat.color.set(zone.groundColor);
          mat.needsUpdate = true;
        }
      },
    );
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

  private propMaterial(name: string, flip: boolean): THREE.SpriteMaterial | null {
    const tex = this.propTextures.get(name);
    if (!tex) return null;
    const key = flip ? `${name}_flip` : name;
    let mat = this.propMaterials.get(key);
    if (!mat) {
      let map = tex;
      if (flip) {
        map = tex.clone();
        map.wrapS = THREE.RepeatWrapping;
        map.repeat.x = -1;
        map.needsUpdate = true;
      }
      mat = new THREE.SpriteMaterial({
        map, transparent: true, alphaTest: 0.38, depthWrite: true,
      });
      this.propMaterials.set(key, mat);
    }
    return mat;
  }

  /** Props billboard do Bosque assentes no terreno, com sombra de contacto
   *  fundida numa só malha. Depth-write + alphaTest dão a ordenação
   *  correta: o herói passa atrás/frente conforme a posição. */
  private buildForestBillboards(
    rand: () => number,
    ringPos: (minR: number, maxR: number) => [number, number],
  ) {
    const shadowGeos: THREE.BufferGeometry[] = [];
    for (const [name, count, minR, maxR, minH, maxH] of FOREST_PROP_PLAN) {
      const tex = this.propTextures.get(name);
      if (!tex) continue;
      const img = tex.image as { width: number; height: number };
      const aspect = img.width / Math.max(1, img.height);
      for (let i = 0; i < count; i++) {
        const [x, z] = ringPos(minR, maxR);
        const h = minH + rand() * (maxH - minH);
        const mat = this.propMaterial(name, rand() > 0.5);
        if (!mat) continue;
        const sprite = new THREE.Sprite(mat);
        const w = h * aspect;
        sprite.scale.set(w, h, 1);
        sprite.position.set(x, this.terrainHeight(x, z) + h / 2 - 0.18, z);
        this.billboardGroup.add(sprite);
        const shadow = new THREE.CircleGeometry(1, 20);
        shadow.rotateX(-Math.PI / 2);
        shadowGeos.push(xform(
          shadow, x, this.terrainHeight(x, z) + 0.06, z,
          0, 0, 0, w * 0.44, 1, w * 0.2,
        ));
      }
    }
    if (shadowGeos.length > 0) {
      this.billboardShadow = new THREE.Mesh(
        mergeGeometries(shadowGeos),
        new THREE.MeshBasicMaterial({
          color: '#000000', transparent: true, opacity: 0.32, depthWrite: false,
        }),
      );
      this.billboardShadow.renderOrder = 1;
      this.billboardGroup.add(this.billboardShadow);
    }
  }

  /** Props da zona assentes na altura do terreno: árvores retorcidas com
   *  raízes nas margens do Bosque, pilares nas Ruínas, cristais na Fenda. */
  private rebuildEnvironmentProps(zone: ZoneDef) {
    while (this.propGroup.children.length > 0) {
      const child = this.propGroup.children[0];
      if (!child) break;
      this.propGroup.remove(child);
      this.disposeObject3D(child);
    }
    while (this.billboardGroup.children.length > 0) {
      const child = this.billboardGroup.children[0];
      if (!child) break;
      this.billboardGroup.remove(child);
    }
    if (this.billboardShadow) {
      this.billboardShadow.geometry.dispose();
      (this.billboardShadow.material as THREE.Material).dispose();
      this.billboardShadow = null;
    }
    let seed = zone.id.charCodeAt(0) * 137 + 41;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const seat = (obj: THREE.Object3D, x: number, z: number, sink = 0.06) => {
      obj.position.set(x, this.terrainHeight(x, z) - sink, z);
      this.propGroup.add(obj);
      return obj;
    };
    const ringPos = (minR: number, maxR: number): [number, number] => {
      const angle = rand() * Math.PI * 2;
      const dist = minR + rand() * (maxR - minR);
      return [
        Math.max(-47, Math.min(47, Math.cos(angle) * dist)),
        Math.max(-47, Math.min(47, Math.sin(angle) * dist)),
      ];
    };

    const trunkMat = new THREE.MeshStandardMaterial({ color: '#3a2a20', roughness: 0.95 });
    const deadMat = new THREE.MeshStandardMaterial({ color: '#5a4a3c', roughness: 0.95 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#1e4634', roughness: 0.9, flatShading: true });
    const canopyMat2 = new THREE.MeshStandardMaterial({ color: '#2a5a3c', roughness: 0.9, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({
      color: zone.id === 'abyss' ? '#33272a' : zone.id === 'ruins' ? '#6a5f52' : '#4a5568',
      roughness: 0.9, flatShading: true,
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#7a6f60', roughness: 0.92 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#7c2d12', emissive: '#ea580c', emissiveIntensity: 1.5, roughness: 0.3, flatShading: true,
    });

    const makeTree = (dead: boolean): THREE.Group => {
      const g = new THREE.Group();
      const lean = (rand() - 0.5) * 0.55;
      const leanZ = (rand() - 0.5) * 0.4;
      const topX = lean * 2.6;
      const topZ = leanZ * 2.6;
      const wood: THREE.BufferGeometry[] = [
        limb(0, -0.2, 0, topX * 0.45, 1.7, topZ * 0.45, 0.44, 0.26),
        limb(topX * 0.45, 1.7, topZ * 0.45, topX, 3.1, topZ, 0.26, 0.13),
      ];
      const branchTips: [number, number, number][] = [[topX, 3.3, topZ]];
      for (let i = 0; i < 3; i++) {
        const a = rand() * Math.PI * 2;
        const bx = topX + Math.cos(a) * (1 + rand() * 0.9);
        const bz = topZ + Math.sin(a) * (1 + rand() * 0.9);
        const by = 3 + rand() * 0.9;
        wood.push(limb(topX * 0.8, 2.5, topZ * 0.8, bx, by, bz, 0.13, 0.045));
        branchTips.push([bx, by, bz]);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + rand() * 0.7;
        wood.push(limb(
          0, 0.42, 0, Math.cos(a) * (1.1 + rand() * 0.7), -0.12,
          Math.sin(a) * (1.1 + rand() * 0.7), 0.17, 0.05,
        ));
      }
      const woodMesh = new THREE.Mesh(mergeGeometries(wood), dead ? deadMat : trunkMat);
      woodMesh.castShadow = true;
      g.add(woodMesh);
      if (!dead) {
        const blobs = branchTips.map(([bx, by, bz]) => {
          const r = 1.05 + rand() * 0.75;
          return xform(
            new THREE.IcosahedronGeometry(r, 1), bx, by + 0.55, bz,
            rand() * 0.6, rand() * Math.PI, rand() * 0.6, 1.15, 0.62, 1.15,
          );
        });
        const canopy = new THREE.Mesh(
          mergeGeometries(blobs), rand() > 0.5 ? canopyMat : canopyMat2,
        );
        canopy.castShadow = true;
        g.add(canopy);
      }
      const s = 0.9 + rand() * 0.85;
      g.scale.setScalar(s);
      g.rotation.y = rand() * Math.PI * 2;
      return g;
    };

    const makeRock = (scale: number): THREE.Mesh => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(scale, 0), rockMat);
      rock.scale.y = 0.62;
      rock.rotation.set(rand() * 0.7, rand() * Math.PI, rand() * 0.7);
      rock.castShadow = true;
      rock.receiveShadow = true;
      return rock;
    };

    if (zone.id === 'forest') {
      this.buildForestBillboards(rand, ringPos);
      for (let i = 0; i < 14; i++) {
        const [x, z] = ringPos(12, 46);
        seat(makeRock(0.35 + rand() * 0.95), x, z, 0.16);
      }
    } else if (zone.id === 'ruins') {
      for (let i = 0; i < 20; i++) {
        const [x, z] = ringPos(19, 46);
        const h = 1.6 + rand() * 3.4;
        const parts = [
          xform(new THREE.BoxGeometry(1.5, 0.4, 1.5), 0, 0.2, 0),
          xform(new THREE.CylinderGeometry(0.46, 0.54, h, 10), 0, 0.4 + h / 2, 0),
        ];
        if (rand() > 0.45) parts.push(xform(new THREE.BoxGeometry(1.35, 0.36, 1.35), 0, 0.58 + h, 0));
        const pillar = new THREE.Mesh(mergeGeometries(parts), stoneMat);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        if (rand() > 0.82) pillar.rotation.z = 1.32; // coluna tombada
        else pillar.rotation.z = (rand() - 0.5) * 0.07;
        seat(pillar, x, z, 0.1);
      }
      for (let i = 0; i < 10; i++) {
        const [x, z] = ringPos(22, 46);
        seat(makeTree(true), x, z, 0.12);
      }
      for (let i = 0; i < 26; i++) {
        const [x, z] = ringPos(6, 46);
        seat(makeRock(0.3 + rand() * 0.9), x, z, 0.16);
      }
    } else {
      for (let i = 0; i < 24; i++) {
        const [x, z] = ringPos(20, 46);
        const h = 2 + rand() * 3.6;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.75 + rand() * 0.5, h, 6), rockMat);
        spire.position.y = h / 2 - 0.25;
        spire.rotation.z = (rand() - 0.5) * 0.24;
        spire.castShadow = true;
        const holder = new THREE.Group();
        holder.add(spire);
        seat(holder, x, z, 0.1);
      }
      for (let i = 0; i < 16; i++) {
        const [x, z] = ringPos(15, 45);
        const shards: THREE.BufferGeometry[] = [];
        for (let j = 0; j < 3; j++) {
          const sh = 0.7 + rand() * 1.3;
          shards.push(xform(
            new THREE.OctahedronGeometry(0.34, 0),
            (rand() - 0.5) * 0.9, sh * 0.42, (rand() - 0.5) * 0.9,
            (rand() - 0.5) * 0.7, rand() * Math.PI, (rand() - 0.5) * 0.7,
            1, sh / 0.68, 1,
          ));
        }
        const crystal = new THREE.Mesh(mergeGeometries(shards), crystalMat);
        seat(crystal, x, z, 0.05);
      }
      for (let i = 0; i < 22; i++) {
        const [x, z] = ringPos(6, 46);
        seat(makeRock(0.35 + rand() * 1), x, z, 0.16);
      }
    }

    // Tufo de erva/arbustos baixos instanciados (barato no telemóvel).
    const tuftCount = zone.id === 'forest' ? 170 : zone.id === 'ruins' ? 130 : 90;
    const tuftGeo = new THREE.ConeGeometry(0.17, 0.58, 5);
    tuftGeo.translate(0, 0.26, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    const dummy = new THREE.Object3D();
    const tuftColor = new THREE.Color();
    const tuftPalette = zone.id === 'forest'
      ? ['#2e6b3e', '#3f7d46', '#27543a', '#4a7d3a']
      : zone.id === 'ruins' ? ['#7a6a42', '#8a7a4e', '#66582f'] : ['#4a2a28', '#5c3226', '#3d2320'];
    for (let i = 0; i < tuftCount; i++) {
      const [x, z] = ringPos(zone.id === 'forest' ? 15 : 9, 48);
      dummy.position.set(x, this.terrainHeight(x, z) - 0.03, z);
      dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
      const s = 0.55 + rand() * 1.05;
      dummy.scale.set(s, s * (0.8 + rand() * 0.7), s);
      dummy.updateMatrix();
      tufts.setMatrixAt(i, dummy.matrix);
      tuftColor.set(tuftPalette[Math.floor(rand() * tuftPalette.length)] as string);
      tufts.setColorAt(i, tuftColor);
    }
    tufts.receiveShadow = true;
    this.propGroup.add(tufts);

    if (zone.id === 'forest') {
      const flowerCount = 70;
      const flowers = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(0.1, 0),
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
        flowerCount,
      );
      const palette = ['#a78bfa', '#f9a8d4', '#fde68a', '#93c5fd'];
      for (let i = 0; i < flowerCount; i++) {
        const [x, z] = ringPos(11, 44);
        dummy.position.set(x, this.terrainHeight(x, z) + 0.22, z);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.setScalar(0.8 + rand() * 0.9);
        dummy.updateMatrix();
        flowers.setMatrixAt(i, dummy.matrix);
        tuftColor.set(palette[Math.floor(rand() * palette.length)] as string);
        flowers.setColorAt(i, tuftColor);
      }
      this.propGroup.add(flowers);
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

  /** Pré-carrega as folhas de sprites/efeitos; até chegarem (ou se falharem)
   *  o herói usa o rig 3D e as habilidades o VFX genérico. */
  private preloadSpriteAndFxTextures() {
    const loadInto = (urls: Partial<Record<ClassId, string>>, cache: Map<ClassId, THREE.Texture>) => {
      for (const [id, url] of Object.entries(urls) as [ClassId, string][]) {
        this.textureLoader.load(url, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
          cache.set(id, tex);
        }, undefined, () => { /* mantém fallback */ });
      }
    };
    loadInto(SPRITE_URLS, this.spriteTextures);
    loadInto(FX_URLS, this.fxTextures);
    let propsLoaded = 0;
    const propTotal = Object.keys(FOREST_PROP_URLS).length;
    for (const [name, url] of Object.entries(FOREST_PROP_URLS)) {
      this.textureLoader.load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
        this.propTextures.set(name, tex);
        propsLoaded += 1;
        if (propsLoaded === propTotal && this.lastZone?.id === 'forest') {
          this.rebuildEnvironmentProps(this.lastZone);
        }
      }, undefined, () => { /* prop em falta: mapa mantém os restantes */ });
    }
  }

  /** Sprite billboard do herói: direção pela orientação face à câmara
   *  (frente/costas/lateral espelhada), idle/walk/attack pelos frames. */
  private updatePlayerSprite(snap: RenderSnapshot, timeSec: number) {
    const classId = snap.player.classDef.id;
    const tex = this.spriteTextures.get(classId);
    const active = !!tex;
    this.playerSprite.visible = active;
    this.playerShadow.visible = active;
    this.playerGroup.visible = !active;
    if (!tex) return;

    const mat = this.playerSprite.material as THREE.SpriteMaterial;
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
    const height = SPRITE_HEIGHTS[classId] ?? 2.65;
    const img = tex.image as { width: number; height: number };
    const aspect = img.width / Math.max(1, img.height);

    // Direção suavizada: a orientação exibida persegue a do sim por lerp
    // angular (caminho curto), sem saltos ao trocar de alvo.
    if (this.displayRotY === null) this.displayRotY = snap.player.rotY;
    let dRot = snap.player.rotY - this.displayRotY;
    while (dRot > Math.PI) dRot -= Math.PI * 2;
    while (dRot < -Math.PI) dRot += Math.PI * 2;
    this.displayRotY += dRot * 0.22;
    const rotY = this.displayRotY;

    const fx = Math.sin(rotY);
    const fz = Math.cos(rotY);
    const toCamX = Math.cos(this.currentAngleRad);
    const toCamZ = Math.sin(this.currentAngleRad);
    const facingCamera = fx * toCamX + fz * toCamZ;
    const rightX = Math.sin(this.currentAngleRad);
    const rightZ = -Math.cos(this.currentAngleRad);
    const side = fx * rightX + fz * rightZ;
    // Histerese: só muda de linha (frente/costas/lateral) ao cruzar a
    // faixa morta, para o sprite não piscar entre direções no limiar.
    if (facingCamera > 0.62) this.spriteRow = 0;
    else if (facingCamera < -0.62) this.spriteRow = 1;
    else if (Math.abs(facingCamera) < 0.38) this.spriteRow = 2;
    if (this.spriteRow === 2 && Math.abs(side) > 0.18) this.spriteFlip = side < 0;
    const row = this.spriteRow;
    const flip = row === 2 && this.spriteFlip;

    let col = 0; // idle
    if (snap.player.attackAnim > 0.12) col = 2; // attack
    else if (snap.player.moving) col = Math.floor(timeSec * 6) % 2 === 0 ? 1 : 0; // walk/idle

    tex.repeat.set((flip ? -1 : 1) / 3, 1 / 3);
    tex.offset.set(col / 3 + (flip ? 1 / 3 : 0), 1 - (row + 1) / 3);

    // Bob: respiração leve no idle, passo no movimento; recuo curto e
    // flash avermelhado logo após levar um golpe (hitFlash 1 -> 0).
    const hit = Math.max(0, Math.min(1, snap.player.hitFlash ?? 0));
    const bob = snap.player.moving
      ? Math.abs(Math.sin(timeSec * 12)) * 0.07
      : Math.sin(timeSec * 2.4) * 0.045;
    const breathe = snap.player.moving ? 1 : 1 + Math.sin(timeSec * 2.4) * 0.012;
    const recoil = hit * hit * 0.34;
    const px = snap.player.x - fx * recoil;
    const pz = snap.player.z - fz * recoil;
    const groundY = this.terrainHeight(snap.player.x, snap.player.z);
    this.playerSprite.scale.set(height * aspect, height * breathe, 1);
    this.playerSprite.position.set(px, groundY + (height * breathe) / 2 + bob, pz);
    this.playerShadow.position.set(snap.player.x, groundY + 0.04, snap.player.z);
    mat.color.setRGB(1, 1 - hit * 0.45, 1 - hit * 0.45);
  }

  private createSummonSpirit(): THREE.Group {
    const g = new THREE.Group();
    // Marcador discreto no chão (anel espectral) em vez de proxy sólido.
    const ringGeo = new THREE.RingGeometry(0.55, 0.78, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: '#c084fc', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false,
    }));
    ring.position.y = 0.05;
    ring.name = 'summon-ring';
    g.add(ring);
    // Núcleo de reserva enquanto a folha de efeitos carrega: esfera de luz
    // pequena (nunca cubo); é substituído pelo flipbook fantasma.
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 14, 14),
      new THREE.MeshBasicMaterial({ color: '#e9d5ff', transparent: true, opacity: 0.85 }),
    );
    core.position.y = 1.25;
    core.name = 'summon-core';
    g.add(core);
    return g;
  }

  /** Liga o flipbook do espírito (linha dos fantasmas do Invocador, loop
   *  aditivo) assim que a folha de efeitos estiver carregada. */
  private ensureSummonFlipbook() {
    if (this.summonPlayer) return;
    const tex = this.fxTextures.get('summoner');
    if (!tex) return;
    this.summonPlayer = new VfxFlipbookPlayer(tex, { row: 2, fps: 9, loop: true, additive: true });
    this.summonPlayer.sprite.scale.set(2.3, 2.3 * (162 / 192), 1);
    this.summonPlayer.sprite.position.y = 1.25;
    const core = this.summonMesh.getObjectByName('summon-core');
    if (core) core.visible = false;
    this.summonMesh.add(this.summonPlayer.sprite);
  }

  private createMonsterMesh(ent: WorldEntity): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: ent.color, roughness: 0.7, metalness: 0.15,
      emissive: '#000000', emissiveIntensity: 1,
    });
    const dark = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.85, emissive: '#000000' });
    const bone = new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.8, emissive: '#000000' });
    const eyeMat = new THREE.MeshBasicMaterial({ color: ent.isBoss ? '#fbbf24' : '#ef4444' });
    g.userData.flashMats = [mat, dark, bone];
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number,
      rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      g.add(mesh);
      return mesh;
    };
    const eyes = (y: number, z: number, spread = 0.16, s = 0.09) => {
      add(new THREE.SphereGeometry(s, 8, 8), eyeMat, -spread, y, z);
      add(new THREE.SphereGeometry(s, 8, 8), eyeMat, spread, y, z);
    };
    const quadruped = (snout: boolean, tusks: boolean) => {
      add(new THREE.SphereGeometry(0.62, 14, 12), mat, 0, 0.68, -0.08, 0, 0, 0, 0.92, 0.82, 1.3);
      add(new THREE.SphereGeometry(0.4, 12, 10), mat, 0, 0.88, 0.72);
      if (snout) add(new THREE.ConeGeometry(0.2, 0.52, 8), mat, 0, 0.78, 1.12, Math.PI / 2.2);
      if (tusks) {
        add(new THREE.ConeGeometry(0.06, 0.34, 6), bone, -0.24, 0.78, 1.02, -0.7, 0, 0.35);
        add(new THREE.ConeGeometry(0.06, 0.34, 6), bone, 0.24, 0.78, 1.02, -0.7, 0, -0.35);
        for (let i = 0; i < 5; i++) {
          add(new THREE.ConeGeometry(0.09, 0.34, 5), dark, 0, 1.18 - Math.abs(i - 2) * 0.05, 0.35 - i * 0.3, -0.5);
        }
      } else {
        add(new THREE.ConeGeometry(0.11, 0.34, 5), mat, -0.22, 1.28, 0.62, 0, 0, 0.25);
        add(new THREE.ConeGeometry(0.11, 0.34, 5), mat, 0.22, 1.28, 0.62, 0, 0, -0.25);
      }
      for (const [lx, lz] of [[-0.34, 0.42], [0.34, 0.42], [-0.34, -0.52], [0.34, -0.52]] as const) {
        add(new THREE.CylinderGeometry(0.1, 0.08, 0.55, 7), mat, lx, 0.28, lz);
      }
      add(new THREE.ConeGeometry(0.13, 0.8, 6), mat, 0, 0.82, -0.95, -Math.PI / 2.6);
      eyes(0.98, 1.05);
    };

    switch (ent.templateId) {
      case 'wolf': quadruped(true, false); break;
      case 'boar': quadruped(true, true); break;
      case 'ent_boss': {
        add(new THREE.CylinderGeometry(0.42, 0.68, 1.9, 9), mat, 0, 0.95, 0);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          add(new THREE.CylinderGeometry(0.05, 0.13, 1.25, 6), mat,
            Math.cos(a) * 0.62, 2.15, Math.sin(a) * 0.62, Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85);
          add(new THREE.CylinderGeometry(0.04, 0.1, 0.9, 6), mat,
            Math.cos(a) * 0.55, 0.22, Math.sin(a) * 0.55, Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
        }
        const leaf = new THREE.MeshStandardMaterial({ color: '#2f6b3a', roughness: 0.9, flatShading: true, emissive: '#000000' });
        (g.userData.flashMats as THREE.MeshStandardMaterial[]).push(leaf);
        add(new THREE.IcosahedronGeometry(0.95, 1), leaf, 0, 2.75, 0, 0, 0, 0, 1.25, 0.7, 1.25);
        add(new THREE.IcosahedronGeometry(0.6, 1), leaf, -0.75, 2.35, 0.25, 0, 0, 0, 1.1, 0.65, 1.1);
        add(new THREE.IcosahedronGeometry(0.6, 1), leaf, 0.75, 2.4, -0.2, 0, 0, 0, 1.1, 0.65, 1.1);
        eyes(1.45, 0.52, 0.18, 0.1);
        break;
      }
      case 'skeleton': {
        add(new THREE.SphereGeometry(0.34, 12, 10), bone, 0, 1.62, 0);
        add(new THREE.BoxGeometry(0.34, 0.2, 0.3), bone, 0, 1.34, 0.05);
        for (let i = 0; i < 3; i++) {
          add(new THREE.TorusGeometry(0.34 - i * 0.04, 0.045, 6, 14), bone, 0, 1.12 - i * 0.2, 0, Math.PI / 2);
        }
        add(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 6), bone, 0, 0.85, 0);
        for (const s of [-1, 1]) {
          add(new THREE.CylinderGeometry(0.055, 0.05, 0.78, 6), bone, s * 0.48, 1.02, 0.08, 0.5, 0, s * 0.55);
          add(new THREE.CylinderGeometry(0.06, 0.05, 0.82, 6), bone, s * 0.2, 0.42, 0);
        }
        add(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), dark, 0.72, 1.05, 0.18, 0.25, 0, -0.15);
        add(new THREE.ConeGeometry(0.09, 0.34, 6), bone, 0.84, 1.86, 0.36, 0.25, 0, -0.15);
        eyes(1.66, 0.3, 0.13, 0.085);
        break;
      }
      case 'scorpion': {
        add(new THREE.SphereGeometry(0.55, 12, 10), mat, 0, 0.52, 0, 0, 0, 0, 1, 0.62, 1.45);
        for (const s of [-1, 1]) {
          add(new THREE.SphereGeometry(0.3, 10, 8), mat, s * 0.62, 0.55, 0.85, 0, 0, 0, 0.8, 0.6, 1.25);
          add(new THREE.ConeGeometry(0.13, 0.5, 6), mat, s * 0.68, 0.55, 1.32, Math.PI / 2);
          for (let i = 0; i < 3; i++) {
            add(new THREE.CylinderGeometry(0.045, 0.035, 0.85, 5), dark,
              s * 0.72, 0.3, 0.4 - i * 0.42, 0, 0, s * 1.05);
          }
        }
        for (let i = 0; i < 4; i++) {
          const a = i / 3;
          add(new THREE.SphereGeometry(0.2 - i * 0.025, 9, 8), mat,
            0, 0.62 + Math.sin(a * 1.9) * 0.95, -0.85 - Math.cos(a * 1.9) * 0.55 + 0.55);
        }
        add(new THREE.ConeGeometry(0.11, 0.46, 6), dark, 0, 1.78, -0.62, 2.5);
        eyes(0.66, 0.78, 0.15, 0.075);
        break;
      }
      case 'imp': {
        add(new THREE.SphereGeometry(0.44, 12, 10), mat, 0, 0.78, 0, 0, 0, 0, 0.9, 1.05, 0.9);
        add(new THREE.SphereGeometry(0.34, 12, 10), mat, 0, 1.42, 0.05);
        for (const s of [-1, 1]) {
          add(new THREE.ConeGeometry(0.09, 0.42, 6), dark, s * 0.24, 1.78, 0, 0, 0, -s * 0.45);
          add(new THREE.ConeGeometry(0.34, 0.95, 4), dark, s * 0.62, 1.12, -0.28, 0.4, 0, s * 1.15, 1, 1, 0.18);
          add(new THREE.CylinderGeometry(0.07, 0.06, 0.62, 6), mat, s * 0.44, 0.92, 0.12, 0.7, 0, s * 0.5);
          add(new THREE.CylinderGeometry(0.08, 0.06, 0.5, 6), mat, s * 0.2, 0.26, 0);
        }
        add(new THREE.ConeGeometry(0.07, 0.85, 5), mat, 0, 0.55, -0.62, -Math.PI / 2.4);
        eyes(1.48, 0.36, 0.14, 0.085);
        break;
      }
      case 'golem': {
        add(new THREE.DodecahedronGeometry(0.78, 0), mat, 0, 1.0, 0, 0.3, 0.4, 0, 1.05, 1.15, 0.95);
        add(new THREE.DodecahedronGeometry(0.4, 0), mat, 0, 1.98, 0.08, 0.2, 0.7, 0);
        for (const s of [-1, 1]) {
          add(new THREE.DodecahedronGeometry(0.42, 0), mat, s * 0.92, 1.35, 0, 0, s, 0.4);
          add(new THREE.DodecahedronGeometry(0.34, 0), mat, s * 1.0, 0.62, 0.1, s, 0, 0);
          add(new THREE.DodecahedronGeometry(0.36, 0), mat, s * 0.42, 0.3, 0, 0, s * 0.8, 0, 1, 1.25, 1);
        }
        const lava = new THREE.MeshBasicMaterial({ color: '#f97316' });
        add(new THREE.OctahedronGeometry(0.2, 0), lava, 0, 1.12, 0.68, 0, 0, 0, 1, 1.5, 0.5);
        eyes(2.04, 0.42, 0.15, 0.08);
        break;
      }
      case 'warden_boss':
      case 'ignis_boss': {
        const robe = new THREE.MeshStandardMaterial({
          color: ent.templateId === 'ignis_boss' ? '#7f1d1d' : '#44403c',
          roughness: 0.85, emissive: '#000000',
        });
        (g.userData.flashMats as THREE.MeshStandardMaterial[]).push(robe);
        add(new THREE.ConeGeometry(0.72, 1.95, 10), robe, 0, 0.98, 0);
        add(new THREE.SphereGeometry(0.36, 12, 10), mat, 0, 2.12, 0.02);
        add(new THREE.ConeGeometry(0.44, 0.62, 9), robe, 0, 2.42, -0.05);
        for (const s of [-1, 1]) {
          add(new THREE.ConeGeometry(0.1, 0.55, 6), bone, s * 0.34, 2.5, 0, 0, 0, -s * 0.7);
          add(new THREE.CylinderGeometry(0.09, 0.07, 0.95, 6), robe, s * 0.58, 1.45, 0.16, 0.85, 0, s * 0.45);
          if (ent.templateId === 'ignis_boss') {
            add(new THREE.ConeGeometry(0.5, 1.7, 4), dark, s * 0.95, 1.85, -0.4, 0.35, 0, s * 1.2, 1, 1, 0.16);
          }
        }
        add(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 6), dark, 0.85, 1.35, 0.42, 0.12, 0, -0.1);
        const orb = new THREE.MeshBasicMaterial({ color: ent.isBoss ? '#f59e0b' : '#ef4444' });
        add(new THREE.OctahedronGeometry(0.17, 0), orb, 0.96, 2.48, 0.55);
        eyes(2.16, 0.34, 0.14, 0.09);
        break;
      }
      default: quadruped(true, false);
    }
    if (ent.isBoss) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.06, 8, 20),
        new THREE.MeshBasicMaterial({ color: '#f59e0b' }),
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = ent.templateId === 'ent_boss' ? 3.35 : 2.85;
      g.add(crown);
    }
    // Marcador discreto de seleção no chão (elipse suave sob a criatura).
    const markerGeo = new THREE.RingGeometry(0.72, 0.88, 28);
    markerGeo.rotateX(-Math.PI / 2);
    const marker = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({
      color: ent.isBoss ? '#f59e0b' : '#f87171', transparent: true, opacity: 0.4,
      side: THREE.DoubleSide, depthWrite: false,
    }));
    marker.position.y = 0.045;
    marker.scale.set(1.15, 1, 0.85);
    g.add(marker);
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
    this.zoom = Math.max(8, Math.min(30, this.zoom + delta));
    this.handleResize();
  }

  public screenToWorld(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.groundMesh);
    if (hits.length > 0) return (hits[0] as THREE.Intersection).point;
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, hit) ? hit : null;
  }

  public updateAndRender(snap: RenderSnapshot, timeSec: number) {
    if (this.currentZoneId !== snap.zone.id) {
      this.currentZoneId = snap.zone.id;
      this.lastZone = snap.zone;
      this.buildTerrainForZone(snap.zone);
      this.ambientLight.color.set(snap.zone.ambientColor);
      this.dirLight.color.set(snap.zone.lightColor);
      this.rebuildEnvironmentProps(snap.zone);
    }
    const playerGroundY = this.terrainHeight(snap.player.x, snap.player.z);

    void this.ensurePlayerModel(snap.player.classDef);

    this.playerGroup.position.set(snap.player.x, playerGroundY, snap.player.z);
    this.playerGroup.rotation.y = snap.player.rotY;
    this.playerLight.position.set(snap.player.x, playerGroundY + 2.5, snap.player.z);
    this.playerLight.color.set(snap.player.classDef.accentColor);

    const walkSwing = snap.player.moving ? Math.sin(timeSec * 12) * 0.45 : 0;
    this.playerLeftLeg.rotation.x = walkSwing;
    this.playerRightLeg.rotation.x = -walkSwing;
    if (snap.player.attackAnim > 0) {
      this.playerWeaponGroup.rotation.x = Math.sin(snap.player.attackAnim * Math.PI) * 1.4;
    } else {
      this.playerWeaponGroup.rotation.x = Math.sin(timeSec * 2.5) * 0.08;
    }

    const frameDt = Math.min(0.05, Math.max(0, timeSec - this.lastTimeSec));
    this.lastTimeSec = timeSec;
    if (snap.player.summonActive) {
      this.ensureSummonFlipbook();
      this.summonPlayer?.update(frameDt);
      const ring = this.summonMesh.getObjectByName('summon-ring');
      if (ring) ring.scale.setScalar(1 + Math.sin(timeSec * 5) * 0.1);
      this.summonMesh.visible = true;
      const summonX = snap.player.x + Math.cos(timeSec * 2) * 1.4;
      const summonZ = snap.player.z + Math.sin(timeSec * 2) * 1.4;
      this.summonMesh.position.set(
        summonX,
        this.terrainHeight(summonX, summonZ) + Math.sin(timeSec * 4) * 0.18,
        summonZ,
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
      const hit = Math.max(0, Math.min(1, ent.hitFlash / 0.16));
      const recoil = hit * hit * 0.3;
      mesh.position.set(
        ent.x - Math.sin(ent.rotY) * recoil,
        this.terrainHeight(ent.x, ent.z) + Math.abs(Math.sin(timeSec * 6 + ent.x)) * 0.08,
        ent.z - Math.cos(ent.rotY) * recoil,
      );
      mesh.rotation.y = ent.rotY;
      mesh.scale.setScalar(ent.scale * (1 + hit * 0.1));
      const flashMats = mesh.userData.flashMats as THREE.MeshStandardMaterial[] | undefined;
      if (flashMats) {
        for (const m of flashMats) m.emissive.setRGB(hit * 0.75, hit * 0.12, hit * 0.12);
      }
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
        const markerGeo = new THREE.RingGeometry(0.62, 0.8, 26);
        markerGeo.rotateX(-Math.PI / 2);
        const marker = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({
          color: res.type === 'ore' ? '#38bdf8' : '#4ade80', transparent: true,
          opacity: 0.45, side: THREE.DoubleSide, depthWrite: false,
        }));
        marker.position.y = 0.05;
        marker.scale.set(1.15, 1, 0.85);
        mesh.add(marker);
        if (res.type === 'ore') {
          const rockMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9, flatShading: true });
          const crystalMat = new THREE.MeshStandardMaterial({
            color: '#7dd3fc', emissive: '#0284c7', emissiveIntensity: 0.85, roughness: 0.25, flatShading: true,
          });
          const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), rockMat);
          base.position.y = 0.32; base.scale.y = 0.72; base.castShadow = true;
          mesh.add(base);
          for (const [cx, cz, ch, tilt] of [[-0.22, 0.1, 0.95, 0.35], [0.14, -0.08, 1.25, -0.2], [0.3, 0.22, 0.7, -0.5]] as const) {
            const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), crystalMat);
            crystal.position.set(cx, ch * 0.52, cz);
            crystal.scale.set(1, ch / 0.4, 1);
            crystal.rotation.z = tilt;
            crystal.castShadow = true;
            mesh.add(crystal);
          }
        } else {
          const stemMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.9 });
          const leafMat = new THREE.MeshStandardMaterial({
            color: '#4ade80', emissive: '#15803d', emissiveIntensity: 0.35, roughness: 0.8, flatShading: true,
          });
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.72, 6), stemMat);
            stem.position.set(Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2);
            stem.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
            mesh.add(stem);
            const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), leafMat);
            leaf.position.set(Math.cos(a) * 0.36, 0.78, Math.sin(a) * 0.36);
            leaf.scale.set(1.15, 0.55, 1.15);
            leaf.castShadow = true;
            mesh.add(leaf);
          }
          const bud = new THREE.Mesh(
            new THREE.SphereGeometry(0.15, 10, 10),
            new THREE.MeshBasicMaterial({ color: '#bbf7d0' }),
          );
          bud.position.y = 0.95;
          mesh.add(bud);
        }
        this.resourceMeshes.set(res.uid, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(res.x, this.terrainHeight(res.x, res.z) + Math.sin(timeSec * 2.6 + res.x) * 0.03, res.z);
      mesh.rotation.y = Math.sin(timeSec * 0.6 + res.z) * 0.25;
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
      this.selectionRing.position.set(
        selected.x, this.terrainHeight(selected.x, selected.z) + 0.06, selected.z,
      );
      this.selectionRing.scale.setScalar(selected.scale * (1 + Math.sin(timeSec * 6) * 0.06));
    } else {
      this.selectionRing.visible = false;
    }

    // Câmara antes dos sprites/VFX: a direção do sprite e a rotação dos
    // projéteis dependem do ângulo atual.
    const targetAngle = Math.PI / 4 + this.cameraAngleIndex * (Math.PI / 2);
    let diff = targetAngle - this.currentAngleRad;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentAngleRad += diff * 0.12;
    const camDist = 24;
    this.camera.position.set(
      snap.player.x + Math.cos(this.currentAngleRad) * camDist,
      playerGroundY + 19.6,
      snap.player.z + Math.sin(this.currentAngleRad) * camDist,
    );
    this.camera.lookAt(snap.player.x, playerGroundY + 0.6, snap.player.z);
    this.camera.updateMatrixWorld();

    this.updatePlayerSprite(snap, timeSec);

    const activeVfx = new Set<string>();
    for (const v of snap.vfx) {
      activeVfx.add(v.id);
      const progress = 1 - v.ttl / v.maxTtl;

      // Efeito animado da folha de habilidades, quando carregado.
      const fxTex = v.fxClass ? this.fxTextures.get(v.fxClass) : undefined;
      if (fxTex && v.fxRow !== undefined && v.fxMode) {
        let player = this.fxSprites.get(v.id);
        if (!player) {
          player = new VfxFlipbookPlayer(fxTex, {
            row: v.fxRow, fps: 6 / Math.max(0.1, v.maxTtl), loop: false, additive: true,
          });
          this.fxSprites.set(v.id, player);
          this.scene.add(player.sprite);
        }
        const sprite = player.sprite;
        player.setProgress(progress);
        const mat = player.material;
        mat.opacity = progress < 0.78 ? 1 : Math.max(0, 1 - (progress - 0.78) / 0.22);
        // Frame 192x162 nas folhas geradas.
        const frameAspect = 162 / 192;
        if (v.fxMode === 'projectile' && v.targetX !== undefined && v.targetZ !== undefined) {
          const px = v.x + (v.targetX - v.x) * progress;
          const pz = v.z + (v.targetZ - v.z) * progress;
          sprite.position.set(px, this.terrainHeight(px, pz) + 1.3, pz);
          sprite.scale.set(2.1, 2.1 * frameAspect, 1);
          // Orienta o projétil (desenhado a apontar p/ a direita) no ecrã.
          const a = new THREE.Vector3(v.x, this.terrainHeight(v.x, v.z) + 1.3, v.z).project(this.camera);
          const b = new THREE.Vector3(v.targetX, this.terrainHeight(v.targetX, v.targetZ) + 1.3, v.targetZ).project(this.camera);
          mat.rotation = Math.atan2(b.y - a.y, b.x - a.x);
        } else {
          mat.rotation = 0;
          const width = v.fxMode === 'aoe'
            ? Math.max(3.2, v.radius * 1.9)
            : v.fxMode === 'impact'
              ? Math.max(2.6, v.radius * 1.5)
              : 2.8;
          sprite.position.set(v.x, this.terrainHeight(v.x, v.z) + (v.fxMode === 'aoe' ? 1.05 : 1.25), v.z);
          sprite.scale.set(width, width * frameAspect, 1);
        }
        continue;
      }

      let mesh = this.vfxMeshes.get(v.id);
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
        const px = v.x + (v.targetX - v.x) * progress;
        const pz = v.z + (v.targetZ - v.z) * progress;
        mesh.position.set(px, this.terrainHeight(px, pz) + 1.1, pz);
      } else {
        mesh.position.set(v.x, this.terrainHeight(v.x, v.z) + 0.12 + progress * 0.4, v.z);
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
    for (const [id, player] of this.fxSprites.entries()) {
      if (!activeVfx.has(id)) {
        player.dispose();
        this.scene.remove(player.sprite);
        this.fxSprites.delete(id);
      }
    }

    this.dirLight.position.set(snap.player.x + 16, playerGroundY + 26, snap.player.z + 14);
    this.dirLight.target.position.set(snap.player.x, playerGroundY, snap.player.z);
    if (this.motes) {
      this.motes.rotation.y = timeSec * 0.008;
      this.motes.position.y = Math.sin(timeSec * 0.5) * 0.3;
    }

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
    if (this.motes) {
      (this.motes.material as THREE.PointsMaterial).map?.dispose();
    }
    if (this.mistMesh) {
      (this.mistMesh.material as THREE.MeshBasicMaterial).map?.dispose();
    }
    this.summonPlayer?.dispose();
    this.summonPlayer = null;
    this.fxSprites.forEach((player) => player.dispose());
    this.disposeObject3D(this.scene);
    this.groundTextures.forEach((tex) => tex.dispose());
    this.groundTextures.clear();
    this.spriteTextures.forEach((tex) => tex.dispose());
    this.spriteTextures.clear();
    this.fxTextures.forEach((tex) => tex.dispose());
    this.fxTextures.clear();
    this.propMaterials.forEach((mat) => {
      if (mat.map && ![...this.propTextures.values()].includes(mat.map)) mat.map.dispose();
      mat.dispose();
    });
    this.propMaterials.clear();
    this.propTextures.forEach((tex) => tex.dispose());
    this.propTextures.clear();
    this.entityMeshes.clear();
    this.resourceMeshes.clear();
    this.vfxMeshes.clear();
    this.fxSprites.clear();
    this.playerModel = null;
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
