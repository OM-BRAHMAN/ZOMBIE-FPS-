import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import {
  GLOO_WALL_HEIGHT,
  GLOO_WALL_THICKNESS,
  GLOO_WALL_WIDTH,
  type GlooWallLogicState,
} from './fpsRules';

export const GLOO_WALL_MODEL_URL = '/assets/models/gloowall/Gloowall.fbx';
export const GLOO_WALL_DIFFUSE_URL = '/assets/models/gloowall/GlooShield_D.png';
export const GLOO_WALL_NORMAL_URL = '/assets/models/gloowall/GlooShield_N.png';

export interface GlooWallModelTemplate {
  root: THREE.Group;
  diffuseMap: THREE.Texture;
  normalMap: THREE.Texture;
}

export interface GlooWallRig {
  group: THREE.Group;
  visualRoot: THREE.Group;
  fallbackGroup: THREE.Group | null;
  customModelRoot: THREE.Group | null;
  hitCollider: THREE.Mesh;
  corePanels: THREE.Mesh[];
  energyMaterial: THREE.MeshStandardMaterial;
  frameMaterial: THREE.MeshStandardMaterial;
  customMaterial: THREE.MeshStandardMaterial | null;
  usingCustomModel: boolean;
  spawnAnimTimer: number;
  hitFlashTimer: number;
}

let cachedTemplate: GlooWallModelTemplate | null = null;
let templateLoadPromise: Promise<GlooWallModelTemplate | null> | null = null;

function loadTextureAsync(
  loader: THREE.TextureLoader,
  url: string,
  isColor: boolean,
  maxAnisotropy: number,
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = Math.max(1, maxAnisotropy);
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      reject,
    );
  });
}

function loadFbxAsync(url: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    const loader = new FBXLoader();
    loader.load(url, resolve, undefined, reject);
  });
}

/**
 * Loads, orients, scales, and grounds the user's custom Gloowall.fbx + GlooShield_D/N textures once.
 * Subsequent Gloo Wall deployments clone this normalized template instantaneously with zero network delay.
 */
export function preloadGlooWallTemplate(
  maxAnisotropy = 4,
): Promise<GlooWallModelTemplate | null> {
  if (cachedTemplate) return Promise.resolve(cachedTemplate);
  if (templateLoadPromise) return templateLoadPromise;

  const texLoader = new THREE.TextureLoader();
  templateLoadPromise = Promise.all([
    loadFbxAsync(GLOO_WALL_MODEL_URL),
    loadTextureAsync(texLoader, GLOO_WALL_DIFFUSE_URL, true, maxAnisotropy),
    loadTextureAsync(texLoader, GLOO_WALL_NORMAL_URL, false, maxAnisotropy),
  ])
    .then(([fbx, diffuseMap, normalMap]) => {
      // Strip any embedded FBX lights/cameras so they never blow out arena lighting
      const toRemove: THREE.Object3D[] = [];
      fbx.traverse((obj) => {
        if ((obj as THREE.Light).isLight || (obj as THREE.Camera).isCamera) {
          toRemove.push(obj);
        }
      });
      for (const node of toRemove) {
        node.parent?.remove(node);
      }

      // Measure raw FBX dimensions and orient wide shield face squarely along local X axis
      fbx.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(fbx);
      const rawSize = rawBox.getSize(new THREE.Vector3());

      const normalizedRoot = new THREE.Group();
      normalizedRoot.name = 'CustomGlooWallTemplate';
      normalizedRoot.add(fbx);

      if (rawSize.z > rawSize.x * 1.15) {
        fbx.rotation.y = Math.PI / 2;
      }

      // Re-measure after orientation, then scale uniformly to match Free Fire Gloo Wall cover size
      normalizedRoot.updateMatrixWorld(true);
      const orientedBox = new THREE.Box3().setFromObject(normalizedRoot);
      const orientedSize = orientedBox.getSize(new THREE.Vector3());
      const safeW = Math.max(0.001, orientedSize.x);
      const safeH = Math.max(0.001, orientedSize.y);

      const scaleByWidth = GLOO_WALL_WIDTH / safeW;
      const scaleByHeight = GLOO_WALL_HEIGHT / safeH;
      // Fit generously to standing cover height while keeping width proportional inside gameplay bounds
      const uniformScale = Math.min(scaleByWidth * 1.08, scaleByHeight * 1.06);
      fbx.scale.multiplyScalar(uniformScale);

      // Recompute final bounding box and ground bottom-center flush at (0, 0, 0)
      normalizedRoot.updateMatrixWorld(true);
      const finalBox = new THREE.Box3().setFromObject(normalizedRoot);
      const finalCenter = finalBox.getCenter(new THREE.Vector3());
      fbx.position.x -= finalCenter.x;
      fbx.position.y -= finalBox.min.y;
      fbx.position.z -= finalCenter.z;

      normalizedRoot.updateMatrixWorld(true);
      cachedTemplate = { root: normalizedRoot, diffuseMap, normalMap };
      return cachedTemplate;
    })
    .catch(() => {
      templateLoadPromise = null;
      return null;
    });

  return templateLoadPromise;
}

export function getCachedGlooWallTemplate(): GlooWallModelTemplate | null {
  return cachedTemplate;
}

function createCustomGlooMaterial(template: GlooWallModelTemplate): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: template.diffuseMap,
    normalMap: template.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    color: 0xffffff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.05,
    roughness: 0.48,
    metalness: 0.16,
    side: THREE.DoubleSide,
  });
}

function buildProceduralFallbackGroup(
  frameMaterial: THREE.MeshStandardMaterial,
  energyMaterial: THREE.MeshStandardMaterial,
  castShadow: boolean,
): { fallbackGroup: THREE.Group; corePanels: THREE.Mesh[] } {
  const fallbackGroup = new THREE.Group();
  const trimMaterial = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.5,
  });

  const baseGeo = new THREE.BoxGeometry(GLOO_WALL_WIDTH * 0.96, 0.26, GLOO_WALL_THICKNESS * 1.15);
  const baseMesh = new THREE.Mesh(baseGeo, frameMaterial);
  baseMesh.position.set(0, 0.13, 0);
  baseMesh.castShadow = castShadow;
  baseMesh.receiveShadow = true;
  fallbackGroup.add(baseMesh);

  const corePanels: THREE.Mesh[] = [];
  const centerPanelGeo = new THREE.BoxGeometry(1.36, GLOO_WALL_HEIGHT - 0.34, 0.24);
  const centerPanel = new THREE.Mesh(centerPanelGeo, energyMaterial);
  centerPanel.position.set(0, 0.24 + (GLOO_WALL_HEIGHT - 0.34) * 0.5, -0.06);
  centerPanel.castShadow = castShadow;
  centerPanel.receiveShadow = true;
  fallbackGroup.add(centerPanel);
  corePanels.push(centerPanel);

  const wingGeo = new THREE.BoxGeometry(0.96, GLOO_WALL_HEIGHT - 0.44, 0.22);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, energyMaterial);
    wing.position.set(side * 1.08, 0.22 + (GLOO_WALL_HEIGHT - 0.44) * 0.5, 0.12);
    wing.rotation.y = -side * 0.28;
    wing.castShadow = castShadow;
    wing.receiveShadow = true;
    fallbackGroup.add(wing);
    corePanels.push(wing);
  }

  const ribGeo = new THREE.BoxGeometry(0.14, GLOO_WALL_HEIGHT - 0.16, 0.34);
  const ribPositions: Array<{ x: number; z: number; ry: number }> = [
    { x: -1.48, z: 0.22, ry: 0.28 },
    { x: -0.66, z: -0.02, ry: 0.12 },
    { x: 0.66, z: -0.02, ry: -0.12 },
    { x: 1.48, z: 0.22, ry: -0.28 },
  ];
  for (const r of ribPositions) {
    const rib = new THREE.Mesh(ribGeo, frameMaterial);
    rib.position.set(r.x, 0.12 + (GLOO_WALL_HEIGHT - 0.16) * 0.5, r.z);
    rib.rotation.y = r.ry;
    rib.castShadow = castShadow;
    fallbackGroup.add(rib);
  }

  const topLipGeo = new THREE.BoxGeometry(GLOO_WALL_WIDTH * 0.92, 0.14, 0.34);
  const topLip = new THREE.Mesh(topLipGeo, frameMaterial);
  topLip.position.set(0, GLOO_WALL_HEIGHT - 0.08, -0.02);
  topLip.rotation.x = 0.22;
  fallbackGroup.add(topLip);

  const seamGeo = new THREE.BoxGeometry(GLOO_WALL_WIDTH * 0.86, 0.06, 0.28);
  const midSeam = new THREE.Mesh(seamGeo, trimMaterial);
  midSeam.position.set(0, GLOO_WALL_HEIGHT * 0.55, -0.04);
  fallbackGroup.add(midSeam);

  const topSeam = new THREE.Mesh(seamGeo, trimMaterial);
  topSeam.position.set(0, GLOO_WALL_HEIGHT - 0.22, -0.04);
  fallbackGroup.add(topSeam);

  return { fallbackGroup, corePanels };
}

function disposeSubtree(root: THREE.Object3D, disposeGeometry: boolean): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (disposeGeometry) {
      mesh.geometry.dispose();
    }
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else if (mesh.material) {
      mesh.material.dispose();
    }
  });
}

/**
 * Upgrades an active Gloo Wall rig to use the loaded Gloowall.fbx + GlooShield_D/N textures.
 */
export function attachCustomGlooWallToRig(
  rig: GlooWallRig,
  template: GlooWallModelTemplate,
  castShadow: boolean,
): void {
  if (rig.usingCustomModel) return;

  const customMaterial = createCustomGlooMaterial(template);
  const cloned = template.root.clone(true);
  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = customMaterial;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
  });

  if (rig.fallbackGroup) {
    rig.visualRoot.remove(rig.fallbackGroup);
    disposeSubtree(rig.fallbackGroup, true);
    rig.fallbackGroup = null;
    rig.corePanels = [];
  }

  rig.customModelRoot = cloned;
  rig.customMaterial = customMaterial;
  rig.usingCustomModel = true;
  rig.visualRoot.add(cloned);
}

/**
 * Builds a Deployable Free Fire Gloo Wall Shield rig using the user's custom Gloowall.fbx model
 * (or instant procedural shield fallback while the FBX finishes preloading).
 */
export function buildGlooWallRig(
  wall: GlooWallLogicState,
  castShadow: boolean,
): GlooWallRig {
  const group = new THREE.Group();
  group.position.set(wall.x, 0, wall.z);
  group.rotation.y = wall.yaw;

  // Ground contact shadow ellipse shaped tightly to the Gloo Wall base (zero Z-fighting at y = 0.015)
  const contactShadowGeo = new THREE.CircleGeometry(GLOO_WALL_WIDTH * 0.48, 24);
  contactShadowGeo.rotateX(-Math.PI / 2);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x05080d,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.position.y = 0.015;
  contactShadow.scale.set(1.0, 1.0, 0.38);
  group.add(contactShadow);

  const visualRoot = new THREE.Group();
  group.add(visualRoot);

  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.35,
  });

  const energyMaterial = new THREE.MeshStandardMaterial({
    color: 0xbfe9ff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.2,
    transparent: true,
    opacity: 0.92,
  });

  // Simplified invisible raycast collider box for zero-lag bullet interception
  const colliderGeo = new THREE.BoxGeometry(GLOO_WALL_WIDTH, GLOO_WALL_HEIGHT, GLOO_WALL_THICKNESS);
  const colliderMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitCollider = new THREE.Mesh(colliderGeo, colliderMat);
  hitCollider.position.set(0, GLOO_WALL_HEIGHT * 0.5, 0);
  hitCollider.userData = { glooWallId: wall.id };
  group.add(hitCollider);

  // Start compressed vertically for crisp pop-up deployment animation
  group.scale.set(0.92, 0.08, 0.92);

  const rig: GlooWallRig = {
    group,
    visualRoot,
    fallbackGroup: null,
    customModelRoot: null,
    hitCollider,
    corePanels: [],
    energyMaterial,
    frameMaterial,
    customMaterial: null,
    usingCustomModel: false,
    spawnAnimTimer: 0.22,
    hitFlashTimer: 0,
  };

  if (cachedTemplate) {
    attachCustomGlooWallToRig(rig, cachedTemplate, castShadow);
  } else {
    const built = buildProceduralFallbackGroup(frameMaterial, energyMaterial, castShadow);
    rig.fallbackGroup = built.fallbackGroup;
    rig.corePanels = built.corePanels;
    visualRoot.add(built.fallbackGroup);
  }

  return rig;
}

/**
 * Animates deployment pop-up, progressive fracture color shift as HP drops,
 * and impact hit flash on both the custom Gloowall.fbx model and fallback shield.
 */
export function updateGlooWallRig(
  rig: GlooWallRig,
  wall: GlooWallLogicState,
  dt: number,
  elapsedSec: number,
): void {
  if (rig.spawnAnimTimer > 0) {
    rig.spawnAnimTimer = Math.max(0, rig.spawnAnimTimer - dt);
    const t = 1 - rig.spawnAnimTimer / 0.22;
    const ease = 1 - Math.pow(1 - t, 3);
    rig.group.scale.set(0.92 + 0.08 * ease, 0.08 + 0.92 * ease, 0.92 + 0.08 * ease);
  } else {
    rig.group.scale.set(1, 1, 1);
  }

  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
  }

  const hpRatio = Math.max(0, Math.min(1, wall.hp / Math.max(1, wall.maxHp)));
  const pulse = 0.5 + 0.14 * Math.sin(elapsedSec * 5.2 + wall.id);

  if (rig.customMaterial) {
    if (rig.hitFlashTimer > 0) {
      rig.customMaterial.color.setHex(0xffffff);
      rig.customMaterial.emissive.setHex(0xe0f2fe);
      rig.customMaterial.emissiveIntensity = 0.95;
    } else if (hpRatio < 0.35) {
      rig.customMaterial.color.setHex(0xffc9c9);
      rig.customMaterial.emissive.setHex(0xef4444);
      rig.customMaterial.emissiveIntensity = 0.32 + pulse * 0.25;
    } else if (hpRatio < 0.7) {
      rig.customMaterial.color.setHex(0xdbeafe);
      rig.customMaterial.emissive.setHex(0x3b82f6);
      rig.customMaterial.emissiveIntensity = 0.2 + pulse * 0.14;
    } else {
      rig.customMaterial.color.setHex(0xffffff);
      rig.customMaterial.emissive.setHex(0x0ea5e9);
      rig.customMaterial.emissiveIntensity = 0.03 + pulse * 0.04;
    }
    return;
  }

  if (rig.hitFlashTimer > 0) {
    rig.energyMaterial.emissive.setHex(0xffffff);
    rig.energyMaterial.emissiveIntensity = 1.25;
  } else if (hpRatio < 0.35) {
    rig.energyMaterial.color.setHex(0xfca5a5);
    rig.energyMaterial.emissive.setHex(0xef4444);
    rig.energyMaterial.emissiveIntensity = 0.72 + pulse * 0.4;
    rig.energyMaterial.opacity = 0.78;
  } else if (hpRatio < 0.7) {
    rig.energyMaterial.color.setHex(0x93c5fd);
    rig.energyMaterial.emissive.setHex(0x3b82f6);
    rig.energyMaterial.emissiveIntensity = 0.62 + pulse * 0.25;
    rig.energyMaterial.opacity = 0.86;
  } else {
    rig.energyMaterial.color.setHex(0xbfe9ff);
    rig.energyMaterial.emissive.setHex(0x0ea5e9);
    rig.energyMaterial.emissiveIntensity = 0.45 + pulse * 0.25;
    rig.energyMaterial.opacity = 0.92;
  }
}

export function disposeGlooWallRig(rig: GlooWallRig): void {
  // Dispose per-wall fallback meshes (geometries + materials)
  if (rig.fallbackGroup) {
    disposeSubtree(rig.fallbackGroup, true);
    rig.fallbackGroup = null;
  }
  // Dispose ONLY per-wall custom material — keep shared cached FBX geometries & textures alive!
  if (rig.customMaterial) {
    rig.customMaterial.dispose();
    rig.customMaterial = null;
  }
  rig.energyMaterial.dispose();
  rig.frameMaterial.dispose();

  // Dispose per-wall contact shadow & invisible hit collider
  rig.group.children.forEach((child) => {
    if (child === rig.visualRoot) return;
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else if (mesh.material) {
        mesh.material.dispose();
      }
    }
  });
}
