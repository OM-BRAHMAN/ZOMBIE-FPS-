import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import {
  getEmotePreset,
  getLobbyCharacterPreset,
  getOutfitPreset,
  getWeaponSkinPreset,
  type EmoteId,
  type LobbyCharacterId,
  type OutfitId,
  type WeaponId,
  type WeaponSkinId,
} from './fpsRules';

const PEDESTAL_DECK_Y = 0.072;
const HERO_TARGET_HEIGHT = 1.78;

const _qX = new THREE.Quaternion();
const _qY = new THREE.Quaternion();
const _qZ = new THREE.Quaternion();
const _tintColor = new THREE.Color();

interface BoneHandle {
  bone: THREE.Bone;
  restLocalQuat: THREE.Quaternion;
  axisX: THREE.Vector3;
  axisY: THREE.Vector3;
  axisZ: THREE.Vector3;
}

interface CharacterPoseBones {
  spines: BoneHandle[];
  chests: BoneHandle[];
  necks: BoneHandle[];
  heads: BoneHandle[];
  leftArms: BoneHandle[];
  leftForeArms: BoneHandle[];
  rightArms: BoneHandle[];
  rightForeArms: BoneHandle[];
  leftLegs: BoneHandle[];
  rightLegs: BoneHandle[];
}

interface LoadedCharacterSlot {
  id: LobbyCharacterId;
  wrapper: THREE.Group;
  bones: CharacterPoseBones;
  tintableMaterials: THREE.MeshStandardMaterial[];
  baseColors: Map<THREE.MeshStandardMaterial, THREE.Color>;
  armDropRad: number;
}

export interface LobbyHeroRig {
  root: THREE.Group;
  turntable: THREE.Group;
  fallbackGroup: THREE.Group;
  characterMount: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  gunMount: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  helmetMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  uniformMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  pedestalRingMat: THREE.MeshStandardMaterial;
  activeCharacterId: LobbyCharacterId;
  activeOutfitId: OutfitId;
  activeWeaponId: WeaponId;
  loadedCharacters: Partial<Record<LobbyCharacterId, LoadedCharacterSlot>>;
  loadingPromises: Partial<Record<LobbyCharacterId, Promise<LoadedCharacterSlot | null>>>;
  currentYaw: number;
  targetYaw: number;
  activeEmote: EmoteId | null;
  emoteTimer: number;
  emoteDuration: number;
}

function captureBoneHandle(bone: THREE.Bone): BoneHandle {
  const worldQuat = new THREE.Quaternion();
  bone.getWorldQuaternion(worldQuat);
  const invWorld = worldQuat.clone().invert();
  return {
    bone,
    restLocalQuat: bone.quaternion.clone(),
    axisX: new THREE.Vector3(1, 0, 0).applyQuaternion(invWorld).normalize(),
    axisY: new THREE.Vector3(0, 1, 0).applyQuaternion(invWorld).normalize(),
    axisZ: new THREE.Vector3(0, 0, 1).applyQuaternion(invWorld).normalize(),
  };
}

function applyBoneListRotation(
  handles: BoneHandle[],
  rx: number,
  ry = 0,
  rz = 0,
): void {
  for (let i = 0; i < handles.length; i++) {
    const handle = handles[i];
    handle.bone.quaternion.copy(handle.restLocalQuat);
    if (rx !== 0) {
      _qX.setFromAxisAngle(handle.axisX, rx);
      handle.bone.quaternion.multiply(_qX);
    }
    if (ry !== 0) {
      _qY.setFromAxisAngle(handle.axisY, ry);
      handle.bone.quaternion.multiply(_qY);
    }
    if (rz !== 0) {
      _qZ.setFromAxisAngle(handle.axisZ, rz);
      handle.bone.quaternion.multiply(_qZ);
    }
  }
}

function findMatchingBones(bones: THREE.Bone[], patterns: RegExp[]): THREE.Bone[] {
  const matched: THREE.Bone[] = [];
  const seen = new Set<number>();
  for (const bone of bones) {
    if (seen.has(bone.id)) continue;
    for (const pat of patterns) {
      if (pat.test(bone.name)) {
        seen.add(bone.id);
        matched.push(bone);
        break;
      }
    }
  }
  return matched;
}

/**
 * Measures the actual rest elevation angle of the upper arm (in radians, where 0 is horizontal T-pose
 * and -PI/2 is straight down) and computes the exact downward drop needed to reach a confident
 * BGMI athletic combat-ready stance (~69° down from horizontal, ~21° clear of the torso).
 */
function computeArmDropRadians(
  leftArm: THREE.Bone | undefined,
  leftForeArm: THREE.Bone | undefined,
): number {
  if (!leftArm || !leftForeArm) return 0.55;
  const pArm = new THREE.Vector3();
  const pElbow = new THREE.Vector3();
  leftArm.getWorldPosition(pArm);
  leftForeArm.getWorldPosition(pElbow);
  const delta = pElbow.sub(pArm);
  const horiz = Math.max(0.0001, Math.abs(delta.x));
  const restAngleRad = Math.atan2(delta.y, horiz); // e.g., -10.8° for Diesel, -37.7° for GLB soldier
  const targetAngleRad = THREE.MathUtils.degToRad(-69);
  return THREE.MathUtils.clamp(restAngleRad - targetAngleRad, 0.12, 1.15);
}

export function createProceduralDieselTexture(baseHex: number, accentHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const baseCol = new THREE.Color(baseHex);
    const accentCol = new THREE.Color(accentHex);
    ctx.fillStyle = `#${baseCol.getHexString()}`;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle woven tactical fabric / carbon twill grain
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    for (let y = 0; y < 512; y += 8) {
      ctx.fillRect(0, y, 512, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let x = 0; x < 512; x += 12) {
      ctx.fillRect(x, 0, 2, 512);
    }

    // Diagonal tactical seam accents
    ctx.strokeStyle = `#${accentCol.getHexString()}`;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 4;
    for (let i = -512; i < 1024; i += 96) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 180, 512);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function buildLobbyWeaponMesh(weaponId: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x161a20,
    roughness: 0.3,
    metalness: 0.85,
  });
  const mattePolymer = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.58,
    metalness: 0.22,
  });
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x3b424d,
    roughness: 0.38,
    metalness: 0.72,
  });
  const brassTrim = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.32,
    metalness: 0.78,
  });

  if (weaponId === 'lr9_marksman') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.075, 0.46), darkSteel);
    receiver.position.set(0, 0.035, -0.04);
    g.add(receiver);

    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.064, 0.34), mattePolymer);
    handguard.position.set(0, 0.034, -0.34);
    g.add(handguard);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.42, 14), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.042, -0.62);
    g.add(barrel);

    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.28, 16), gunmetal);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.115, -0.08);
    g.add(scopeTube);

    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.04, 0.14), brassTrim);
    mount.position.set(0, 0.082, -0.08);
    g.add(mount);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.15, 0.08), darkSteel);
    mag.position.set(0, -0.075, -0.08);
    g.add(mag);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.28), mattePolymer);
    stock.position.set(0, 0.015, 0.31);
    g.add(stock);
    return g;
  }

  if (weaponId === 'kriss') {
    const upperReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.42), mattePolymer);
    upperReceiver.position.set(0, 0.04, -0.02);
    g.add(upperReceiver);

    const lowerHousing = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.135, 0.19), mattePolymer);
    lowerHousing.position.set(0, -0.055, -0.09);
    lowerHousing.rotation.x = 0.22;
    g.add(lowerHousing);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.43), darkSteel);
    rail.position.set(0, 0.092, -0.02);
    g.add(rail);

    const opticHood = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.058, 0.095), darkSteel);
    opticHood.position.set(0, 0.13, 0.01);
    g.add(opticHood);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.22, 16), darkSteel);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.028, -0.42);
    g.add(suppressor);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.24, 0.048), darkSteel);
    mag.position.set(0, -0.175, -0.115);
    mag.rotation.x = 0.28;
    g.add(mag);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.1, 0.22), gunmetal);
    stock.position.set(0, 0.02, 0.29);
    g.add(stock);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.16), brassTrim);
    trim.position.set(0, 0.052, -0.02);
    g.add(trim);
    return g;
  }

  if (weaponId === 'mk_23') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.066, 0.29), darkSteel);
    slide.position.set(0, 0.04, -0.04);
    g.add(slide);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.21, 16), darkSteel);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.042, -0.28);
    g.add(suppressor);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.145, 0.062), mattePolymer);
    grip.position.set(0, -0.065, 0.065);
    grip.rotation.x = -0.24;
    g.add(grip);
    return g;
  }

  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.058, 0.24), darkSteel);
  slide.position.set(0, 0.036, -0.02);
  g.add(slide);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.135, 0.058), mattePolymer);
  grip.position.set(0, -0.06, 0.062);
  grip.rotation.x = -0.25;
  g.add(grip);
  return g;
}

/**
 * Creates the 3D BGMI Lobby Showcase Rig with grounded chamfered turntable pedestal,
 * lightweight fallback silhouette while GLB/FBX streams, and async slots for
 * `3rd_person_model.glb` and `Diesel.fbx`.
 */
export function createLobbyHeroRig(
  shadowTex: THREE.Texture,
  initialOutfit: OutfitId = 'urban_ops',
  initialWeapon: WeaponId = 'kriss',
  initialCharacter: LobbyCharacterId = 'soldier_glb',
): LobbyHeroRig {
  const preset = getOutfitPreset(initialOutfit);

  const root = new THREE.Group();
  const turntable = new THREE.Group();
  root.add(turntable);

  // Sleek chamfered dark tactical turntable pedestal + luminous accent ring
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x181d25,
    roughness: 0.46,
    metalness: 0.58,
  });
  const pedestalInnerMat = new THREE.MeshStandardMaterial({
    color: 0x222833,
    roughness: 0.65,
    metalness: 0.35,
  });
  const pedestalRingMat = new THREE.MeshStandardMaterial({
    color: preset.accentHex,
    roughness: 0.28,
    metalness: 0.78,
    emissive: preset.accentHex,
    emissiveIntensity: 0.35,
  });

  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.06, 40), pedestalMat);
  baseDisc.position.y = 0.03;
  baseDisc.receiveShadow = true;
  root.add(baseDisc);

  const innerDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.71, 0.016, 40), pedestalInnerMat);
  innerDeck.position.y = 0.064;
  innerDeck.receiveShadow = true;
  root.add(innerDeck);

  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.765, 0.015, 12, 48), pedestalRingMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.062;
  root.add(trimRing);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.06, 28),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  root.add(shadow);

  // Real GLB / FBX Character Mount (sits directly on turntable)
  const characterMount = new THREE.Group();
  turntable.add(characterMount);

  // Lightweight procedural fallback operative (hidden automatically once GLB/FBX loads)
  const fallbackGroup = new THREE.Group();
  turntable.add(fallbackGroup);

  const helmetMat = new THREE.MeshStandardMaterial({
    color: preset.helmetHex,
    roughness: 0.36,
    metalness: 0.56,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: preset.armorHex,
    roughness: 0.54,
    metalness: 0.34,
  });
  const uniformMat = new THREE.MeshStandardMaterial({
    color: preset.uniformHex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: preset.accentHex,
    roughness: 0.34,
    metalness: 0.52,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: preset.visorHex,
    roughness: 0.12,
    metalness: 0.9,
  });
  const gearDarkMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.72,
    metalness: 0.22,
  });

  // Minimal clean fallback body while model streams
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.68, 6, 12), uniformMat);
    leg.position.set(side * 0.15, PEDESTAL_DECK_Y + 0.44, 0);
    fallbackGroup.add(leg);
  }
  const upperBody = new THREE.Group();
  upperBody.position.set(0, PEDESTAL_DECK_Y + 0.96, 0);
  fallbackGroup.add(upperBody);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.54, 16), armorMat);
  torso.scale.set(1.15, 1, 0.7);
  torso.position.set(0, 0.27, 0);
  upperBody.add(torso);

  const gunMount = new THREE.Group();
  gunMount.position.set(0.03, 0.255, 0.355);
  gunMount.rotation.set(0.08, 0.94, -0.16);
  upperBody.add(gunMount);

  const weaponMeshes: Record<WeaponId, THREE.Group> = {
    kriss: buildLobbyWeaponMesh('kriss'),
    mk_23: buildLobbyWeaponMesh('mk_23'),
    glock_17: buildLobbyWeaponMesh('glock_17'),
    lr9_marksman: buildLobbyWeaponMesh('lr9_marksman'),
  };
  for (const id of ['kriss', 'mk_23', 'glock_17', 'lr9_marksman'] as const) {
    weaponMeshes[id].visible = id === initialWeapon;
    gunMount.add(weaponMeshes[id]);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.615, 0.01);
  upperBody.add(headGroup);

  const helmetDome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), helmetMat);
  helmetDome.position.set(0, 0.17, 0);
  headGroup.add(helmetDome);

  const visorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.02), visorMat);
  visorGlass.position.set(0, 0.145, 0.155);
  headGroup.add(visorGlass);

  const shoulderTrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.18), gearDarkMat);
  shoulderTrim.position.set(0, 0.48, 0);
  upperBody.add(shoulderTrim);

  return {
    root,
    turntable,
    fallbackGroup,
    characterMount,
    upperBody,
    headGroup,
    gunMount,
    weaponMeshes,
    helmetMat,
    armorMat,
    uniformMat,
    accentMat,
    visorMat,
    pedestalRingMat,
    activeCharacterId: initialCharacter,
    activeOutfitId: initialOutfit,
    activeWeaponId: initialWeapon,
    loadedCharacters: {},
    loadingPromises: {},
    currentYaw: 0.12,
    targetYaw: 0.12,
    activeEmote: null,
    emoteTimer: 0,
    emoteDuration: 0,
  };
}

function prepareLoadedCharacter(
  characterId: LobbyCharacterId,
  rawModel: THREE.Object3D,
  outfitId: OutfitId,
  isSoftwareGl: boolean,
): LoadedCharacterSlot {
  const preset = getOutfitPreset(outfitId);
  const tintableMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors = new Map<THREE.MeshStandardMaterial, THREE.Color>();
  const keptMeshes: THREE.Mesh[] = [];
  const allBones: THREE.Bone[] = [];

  // Create fallback fabric map for Diesel.fbx slots whose external PNGs were not bundled in the FBX
  const dieselFabricTex =
    characterId === 'diesel_fbx'
      ? createProceduralDieselTexture(0x3a4350, preset.accentHex)
      : null;

  rawModel.updateMatrixWorld(true);

  // Strip embedded lights, cameras, rig-controller helpers, studio backdrop, and off-center duplicate figures
  const toRemove: THREE.Object3D[] = [];
  rawModel.traverse((obj) => {
    if ((obj as THREE.Light).isLight || (obj as THREE.Camera).isCamera) {
      toRemove.push(obj);
      return;
    }
    if (characterId === 'diesel_fbx') {
      const n = (obj.name || '').toLowerCase();
      if (n === 'backdrop' || n === 'cs_grp' || n.startsWith('cs_')) {
        toRemove.push(obj);
        return;
      }
      if ((obj as THREE.Mesh).isMesh) {
        const isSkinned = (obj as THREE.SkinnedMesh).isSkinnedMesh;
        const box = new THREE.Box3().setFromObject(obj);
        const sz = new THREE.Vector3();
        const ctr = new THREE.Vector3();
        box.getSize(sz);
        box.getCenter(ctr);
        // Keep ONLY the centered rigged hero Diesel figure (11 SkinnedMeshes around X=0, full human scale)
        if (!isSkinned || Math.abs(ctr.x) > 45 || sz.y < 0.5) {
          toRemove.push(obj);
        }
      }
    }
  });
  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }

  // Collect bones strictly from kept SkinnedMeshes (avoids driving orphaned duplicate rigs)
  const seenBoneIds = new Set<number>();
  rawModel.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      if (sm.skeleton) {
        for (const b of sm.skeleton.bones) {
          if (!seenBoneIds.has(b.id)) {
            seenBoneIds.add(b.id);
            allBones.push(b);
          }
        }
      }
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      keptMeshes.push(mesh);
      mesh.frustumCulled = false;
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;

      const meshNameLower = (mesh.name || '').toLowerCase();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((rawMat) => {
        if (!rawMat) return rawMat;
        const matNameLower = (rawMat.name || '').toLowerCase();
        const combinedLower = `${meshNameLower} ${matNameLower}`;
        const isSkinOrFace =
          /face|head|skin|retopo_body|diesel body/i.test(combinedLower);

        let stdMat: THREE.MeshStandardMaterial;
        if (characterId === 'diesel_fbx') {
          // Diesel.fbx references external PNGs not bundled — craft distinct PBR materials per clothing piece
          if (/hair|beard|eyebrow|eye_brow/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({
              name: `${mesh.name}_pbr`,
              color: 0x201814,
              roughness: 0.86,
              metalness: 0.04,
            });
          } else if (/eye/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({
              name: `${mesh.name}_pbr`,
              color: 0x2a2f36,
              roughness: 0.16,
              metalness: 0.12,
            });
          } else if (/retopo_body|body/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({
              name: `${mesh.name}_pbr`,
              color: 0xc69473,
              roughness: 0.64,
              metalness: 0.02,
            });
          } else if (/boot|shoe/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({
              name: `${mesh.name}_pbr`,
              color: 0x1a1d24,
              roughness: 0.58,
              metalness: 0.26,
            });
          } else if (/shirt/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({
              name: `${mesh.name}_pbr`,
              color: 0x4b535e,
              roughness: 0.78,
              metalness: 0.06,
            });
          } else if (/jacket/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({
              name: `${mesh.name}_pbr`,
              map: dieselFabricTex,
              color: 0x8f9aa8,
              roughness: 0.56,
              metalness: 0.22,
            });
            tintableMaterials.push(stdMat);
            baseColors.set(stdMat, stdMat.color.clone());
          } else {
            // Tactical cargo pants & remaining gear
            stdMat = new THREE.MeshStandardMaterial({
              name: `${mesh.name}_pbr`,
              map: dieselFabricTex,
              color: 0x76808d,
              roughness: 0.74,
              metalness: 0.1,
            });
            tintableMaterials.push(stdMat);
            baseColors.set(stdMat, stdMat.color.clone());
          }
          stdMat.envMapIntensity = 0.85;
          stdMat.needsUpdate = true;
          return stdMat;
        }

        if ((rawMat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          stdMat = rawMat as THREE.MeshStandardMaterial;
        } else {
          const phong = rawMat as THREE.MeshPhongMaterial;
          stdMat = new THREE.MeshStandardMaterial({
            name: phong.name,
            color: phong.color ? phong.color.clone() : new THREE.Color(0xffffff),
            map: phong.map ?? null,
            normalMap: phong.normalMap ?? null,
            roughness: isSkinOrFace ? 0.62 : 0.68,
            metalness: isSkinOrFace ? 0.02 : 0.16,
          });
        }

        if (stdMat.map) {
          stdMat.map.colorSpace = THREE.SRGBColorSpace;
          stdMat.map.needsUpdate = true;
        }

        stdMat.envMapIntensity = 0.95;
        if (!isSkinOrFace) {
          stdMat.roughness = Math.max(stdMat.roughness ?? 0.5, 0.42);
          tintableMaterials.push(stdMat);
          baseColors.set(stdMat, stdMat.color.clone());
        } else {
          stdMat.roughness = Math.max(stdMat.roughness ?? 0.55, 0.55);
        }

        stdMat.needsUpdate = true;
        return stdMat;
      });

      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
  });

  // Fallback bone collection if non-skinned hierarchy
  if (allBones.length === 0) {
    rawModel.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) allBones.push(obj as THREE.Bone);
    });
  }

  // Wrap and normalize bounding box over ONLY the kept hero meshes
  const wrapper = new THREE.Group();
  wrapper.add(rawModel);
  wrapper.updateMatrixWorld(true);

  const rawBox = new THREE.Box3();
  for (const m of keptMeshes) {
    rawBox.expandByObject(m);
  }
  if (rawBox.isEmpty()) {
    rawBox.setFromObject(rawModel);
  }
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const height = Math.max(0.01, rawSize.y);
  const scale = HERO_TARGET_HEIGHT / height;
  rawModel.scale.multiplyScalar(scale);

  wrapper.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3();
  for (const m of keptMeshes) {
    scaledBox.expandByObject(m);
  }
  if (scaledBox.isEmpty()) {
    scaledBox.setFromObject(rawModel);
  }
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  rawModel.position.x -= scaledCenter.x;
  rawModel.position.z -= scaledCenter.z;
  rawModel.position.y += PEDESTAL_DECK_Y - scaledBox.min.y;

  wrapper.updateMatrixWorld(true);

  // Locate ALL matching skeletal bones across every kept SkinnedMesh
  const spineBones = findMatchingBones(allBones, [/^spine_012$/i, /mixamorig:?Spine1$/i, /^spine1$/i, /^spine$/i]);
  const chestBones = findMatchingBones(allBones, [/^chest_013$/i, /mixamorig:?Spine2$/i, /^spine2$/i, /^chest$/i]);
  const neckBones = findMatchingBones(allBones, [/^neck_061$/i, /mixamorig:?Neck$/i, /^neck$/i]);
  const headBones = findMatchingBones(allBones, [/^head_062$/i, /mixamorig:?Head$/i, /^head$/i]);
  const leftArmBones = findMatchingBones(allBones, [/^L_arm_015$/i, /mixamorig:?LeftArm$/i, /^L_arm$/i]);
  const leftForeArmBones = findMatchingBones(allBones, [/^L_elbow_016$/i, /mixamorig:?LeftForeArm$/i, /^L_elbow$/i]);
  const rightArmBones = findMatchingBones(allBones, [/^R_arm_039$/i, /mixamorig:?RightArm$/i, /^R_arm$/i]);
  const rightForeArmBones = findMatchingBones(allBones, [/^R_elbow_040$/i, /mixamorig:?RightForeArm$/i, /^R_elbow$/i]);
  const leftLegBones = findMatchingBones(allBones, [/^L_leg_02$/i, /mixamorig:?LeftUpLeg$/i]);
  const rightLegBones = findMatchingBones(allBones, [/^R_leg_07$/i, /mixamorig:?RightUpLeg$/i]);

  const armDropRad =
    characterId === 'diesel_fbx'
      ? Math.min(0.68, computeArmDropRadians(leftArmBones[0], leftForeArmBones[0]))
      : computeArmDropRadians(leftArmBones[0], leftForeArmBones[0]);

  const bones: CharacterPoseBones = {
    spines: spineBones.map(captureBoneHandle),
    chests: chestBones.map(captureBoneHandle),
    necks: neckBones.map(captureBoneHandle),
    heads: headBones.map(captureBoneHandle),
    leftArms: leftArmBones.map(captureBoneHandle),
    leftForeArms: leftForeArmBones.map(captureBoneHandle),
    rightArms: rightArmBones.map(captureBoneHandle),
    rightForeArms: rightForeArmBones.map(captureBoneHandle),
    leftLegs: leftLegBones.map(captureBoneHandle),
    rightLegs: rightLegBones.map(captureBoneHandle),
  };

  // Apply initial natural lobby idle pose immediately (eliminates T-pose on first frame!)
  applyCharacterIdlePose(characterId, bones, armDropRad, 0);

  return {
    id: characterId,
    wrapper,
    bones,
    tintableMaterials,
    baseColors,
    armDropRad,
  };
}

function applyCharacterIdlePose(
  characterId: LobbyCharacterId,
  bones: CharacterPoseBones,
  armDropRad: number,
  elapsedSec: number,
): void {
  const breath = Math.sin(elapsedSec * 2.0);
  const headScan = Math.sin(elapsedSec * 0.55);

  // Gentle heroic breathing & calm upper torso poise
  applyBoneListRotation(bones.spines, breath * 0.016, 0.04, 0);
  applyBoneListRotation(bones.chests, breath * 0.02, -0.04, 0);
  applyBoneListRotation(bones.necks, Math.sin(elapsedSec * 1.1) * 0.018, headScan * 0.06, 0);
  applyBoneListRotation(bones.heads, Math.sin(elapsedSec * 1.05) * 0.022, headScan * 0.12, 0);

  // Confident shoulder-width BGMI power stance (Diesel keeps tighter leg angle so multi-layer pants never clip)
  const legSpread = characterId === 'diesel_fbx' ? 0.014 : 0.055;
  const legYaw = characterId === 'diesel_fbx' ? 0.025 : 0.07;
  applyBoneListRotation(bones.leftLegs, -0.015, legYaw, legSpread);
  applyBoneListRotation(bones.rightLegs, 0.015, -legYaw, -legSpread);

  // Drop arms cleanly out of T-pose / A-pose (~20° clear of torso — zero clipping!)
  const sway = breath * 0.014;
  const elbowBend = characterId === 'diesel_fbx' ? -0.14 : -0.22;
  applyBoneListRotation(bones.leftArms, -0.03 + sway, 0.03, -armDropRad);
  applyBoneListRotation(bones.leftForeArms, elbowBend, 0, -0.03);
  applyBoneListRotation(bones.rightArms, -0.03 + sway, -0.03, armDropRad);
  applyBoneListRotation(bones.rightForeArms, elbowBend - 0.02, 0, 0.03);
}

function applyCharacterEmotePose(
  characterId: LobbyCharacterId,
  bones: CharacterPoseBones,
  armDropRad: number,
  emoteId: EmoteId,
  emoteElapsed: number,
  emoteDuration: number,
): void {
  const progress = Math.max(0, Math.min(1, emoteElapsed / Math.max(0.1, emoteDuration)));
  // Smooth ease-in / ease-out envelope so emote blends effortlessly out of idle
  const env = Math.sin(Math.min(1, progress * 5) * (Math.PI / 2)) *
    Math.sin(Math.min(1, (1 - progress) * 4.5) * (Math.PI / 2));

  const legSpread = characterId === 'diesel_fbx' ? 0.014 : 0.055;
  const legYaw = characterId === 'diesel_fbx' ? 0.025 : 0.07;
  applyBoneListRotation(bones.leftLegs, -0.015, legYaw, legSpread);
  applyBoneListRotation(bones.rightLegs, 0.015, -legYaw, -legSpread);

  if (emoteId === 'hey') {
    // Raise right arm high and wave side-to-side with friendly head tilt!
    const wave = Math.sin(emoteElapsed * 10.5) * 0.42 * env;
    applyBoneListRotation(bones.spines, 0.02 * env, -0.06 * env, 0.04 * env);
    applyBoneListRotation(bones.chests, 0.03 * env, -0.08 * env, 0.04 * env);
    applyBoneListRotation(bones.necks, -0.03 * env, 0.08 * env, -0.05 * env);
    applyBoneListRotation(bones.heads, -0.04 * env, 0.1 * env + wave * 0.14, -0.08 * env);

    // Left arm relaxed at side
    applyBoneListRotation(bones.leftArms, -0.04, 0.04, -armDropRad);
    applyBoneListRotation(bones.leftForeArms, -0.18, 0, -0.03);

    // Right arm raised up waving 👋🏻
    applyBoneListRotation(bones.rightArms, -0.45 * env, -0.12 * env, armDropRad - 1.95 * env + wave * 0.35);
    applyBoneListRotation(bones.rightForeArms, -0.65 * env, 0.25 * env, -0.45 * env + wave);
    return;
  }

  if (emoteId === 'clap') {
    // Bring both arms forward in front of chest and clap rhythmically 👏
    const clapBeat = Math.abs(Math.sin(emoteElapsed * Math.PI * 3.8));
    const clapOpen = clapBeat * 0.34 * env;
    const bounce = Math.sin(emoteElapsed * Math.PI * 7.6) * 0.025 * env;

    applyBoneListRotation(bones.spines, 0.05 * env + bounce, 0, 0);
    applyBoneListRotation(bones.chests, 0.05 * env, 0, 0);
    applyBoneListRotation(bones.necks, 0.02 * env, 0, 0);
    applyBoneListRotation(bones.heads, 0.04 * env + bounce * 1.4, Math.sin(emoteElapsed * 4.5) * 0.08 * env, 0);

    applyBoneListRotation(bones.leftArms, -0.82 * env, 0.45 * env - clapOpen, -armDropRad * (1 - 0.55 * env));
    applyBoneListRotation(bones.leftForeArms, -1.05 * env, 0.55 * env - clapOpen * 0.8, 0.12 * env);

    applyBoneListRotation(bones.rightArms, -0.82 * env, -0.45 * env + clapOpen, armDropRad * (1 - 0.55 * env));
    applyBoneListRotation(bones.rightForeArms, -1.05 * env, -0.55 * env + clapOpen * 0.8, -0.12 * env);
    return;
  }

  if (emoteId === 'salute') {
    // Crisp tactical brow salute 🫡
    applyBoneListRotation(bones.spines, -0.04 * env, 0, 0);
    applyBoneListRotation(bones.chests, -0.04 * env, 0, 0);
    applyBoneListRotation(bones.necks, -0.02 * env, 0, 0);
    applyBoneListRotation(bones.heads, -0.03 * env, 0, 0);

    applyBoneListRotation(bones.leftArms, 0.02, 0.02, -armDropRad);
    applyBoneListRotation(bones.leftForeArms, -0.1, 0, 0);

    applyBoneListRotation(bones.rightArms, -0.68 * env, -0.32 * env, armDropRad - 1.65 * env);
    applyBoneListRotation(bones.rightForeArms, -1.55 * env, -0.4 * env, -0.35 * env);
    return;
  }

  // GG victory fist pump 🔥
  const pump = Math.sin(emoteElapsed * 8.5) * 0.22 * env;
  applyBoneListRotation(bones.spines, -0.05 * env, -0.06 * env, 0);
  applyBoneListRotation(bones.chests, -0.05 * env, -0.06 * env, 0);
  applyBoneListRotation(bones.necks, -0.04 * env, 0, 0);
  applyBoneListRotation(bones.heads, -0.06 * env, 0, 0);
  applyBoneListRotation(bones.leftArms, -0.35 * env, 0.15 * env, -armDropRad + 0.35 * env);
  applyBoneListRotation(bones.leftForeArms, -0.7 * env, 0, 0);
  applyBoneListRotation(bones.rightArms, -0.55 * env + pump, -0.1 * env, armDropRad - 2.1 * env);
  applyBoneListRotation(bones.rightForeArms, -0.45 * env - pump * 1.2, 0, 0);
}

export function triggerLobbyHeroEmote(rig: LobbyHeroRig, emoteId: EmoteId): void {
  const preset = getEmotePreset(emoteId);
  rig.activeEmote = preset.id;
  rig.emoteDuration = preset.durationSec;
  rig.emoteTimer = preset.durationSec;
}

function applySlotOutfitTint(slot: LoadedCharacterSlot, outfitId: OutfitId): void {
  const preset = getOutfitPreset(outfitId);
  for (const mat of slot.tintableMaterials) {
    const base = slot.baseColors.get(mat);
    if (!base) continue;
    if (outfitId === 'urban_ops') {
      // Pure original textures on default Shadow Commando preset
      mat.color.copy(base);
    } else {
      // Clean subtle tactical color-grade matching chosen BGMI squad outfit
      _tintColor.setHex(preset.uniformHex).offsetHSL(0, 0.08, 0.24);
      const blend = slot.id === 'diesel_fbx' ? 0.65 : 0.34;
      mat.color.copy(base).lerp(_tintColor, blend);
    }
    mat.needsUpdate = true;
  }
}

function loadCharacterAsset(
  rig: LobbyHeroRig,
  characterId: LobbyCharacterId,
  isSoftwareGl: boolean,
): Promise<LoadedCharacterSlot | null> {
  const existing = rig.loadedCharacters[characterId];
  if (existing) return Promise.resolve(existing);

  const inflight = rig.loadingPromises[characterId];
  if (inflight) return inflight;

  const preset = getLobbyCharacterPreset(characterId);
  const promise = new Promise<LoadedCharacterSlot | null>((resolve) => {
    if (preset.format === 'glb') {
      const gltfLoader = new GLTFLoader();
      gltfLoader.load(
        preset.modelUrl,
        (gltf) => {
          const slot = prepareLoadedCharacter(characterId, gltf.scene, rig.activeOutfitId, isSoftwareGl);
          rig.loadedCharacters[characterId] = slot;
          rig.characterMount.add(slot.wrapper);
          resolve(slot);
        },
        undefined,
        () => resolve(null),
      );
    } else {
      // Use a custom LoadingManager for Diesel.fbx so missing external PNG refs never trigger 404 console errors
      const manager = new THREE.LoadingManager();
      manager.setURLModifier((url) => {
        if (/\.(png|jpe?g|tga|dds)$/i.test(url) && !url.startsWith('blob:') && !url.startsWith('data:')) {
          // 1x1 transparent/neutral fallback data URI avoids network 404s; prepareLoadedCharacter applies clean PBR map
          return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
        }
        return url;
      });
      const fbxLoader = new FBXLoader(manager);
      fbxLoader.load(
        preset.modelUrl,
        (fbxGroup) => {
          // Clear any dummy 1x1 placeholder maps before prepareLoadedCharacter applies procedural PBR fabric
          fbxGroup.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                const pm = m as THREE.MeshPhongMaterial;
                if (pm?.map?.image && (pm.map.image as HTMLImageElement).src?.startsWith('data:image/png;base64,iVBOR')) {
                  pm.map = null;
                }
                if (pm?.normalMap?.image && (pm.normalMap.image as HTMLImageElement).src?.startsWith('data:image/png;base64,iVBOR')) {
                  pm.normalMap = null;
                }
              }
            }
          });
          const slot = prepareLoadedCharacter(characterId, fbxGroup, rig.activeOutfitId, isSoftwareGl);
          rig.loadedCharacters[characterId] = slot;
          rig.characterMount.add(slot.wrapper);
          resolve(slot);
        },
        undefined,
        () => resolve(null),
      );
    }
  });

  rig.loadingPromises[characterId] = promise;
  return promise;
}

/**
 * Switches the showcased 3D Lobby Character (`3rd_person_model.glb` or `Diesel.fbx`),
 * loading asynchronously if not yet cached and invoking `onReady` once visible.
 */
export function selectLobbyHeroCharacter(
  rig: LobbyHeroRig,
  characterId: LobbyCharacterId,
  isSoftwareGl: boolean,
  onReady?: () => void,
): void {
  rig.activeCharacterId = characterId;

  const showOnly = (targetId: LobbyCharacterId) => {
    let anyShown = false;
    for (const id of ['soldier_glb', 'diesel_fbx'] as const) {
      const slot = rig.loadedCharacters[id];
      if (!slot) continue;
      const isTarget = id === targetId;
      slot.wrapper.visible = isTarget;
      if (isTarget) {
        applySlotOutfitTint(slot, rig.activeOutfitId);
        anyShown = true;
      }
    }
    rig.fallbackGroup.visible = !anyShown;
  };

  if (rig.loadedCharacters[characterId]) {
    showOnly(characterId);
    onReady?.();
    return;
  }

  void loadCharacterAsset(rig, characterId, isSoftwareGl).then((slot) => {
    if (!slot) return;
    if (rig.activeCharacterId === characterId) {
      showOnly(characterId);
      onReady?.();
    } else {
      slot.wrapper.visible = false;
    }
  });
}

export function applyLobbyHeroOutfit(rig: LobbyHeroRig, outfitId: OutfitId): void {
  rig.activeOutfitId = outfitId;
  const preset = getOutfitPreset(outfitId);
  rig.helmetMat.color.setHex(preset.helmetHex);
  rig.armorMat.color.setHex(preset.armorHex);
  rig.uniformMat.color.setHex(preset.uniformHex);
  rig.accentMat.color.setHex(preset.accentHex);
  rig.visorMat.color.setHex(preset.visorHex);
  rig.pedestalRingMat.color.setHex(preset.accentHex);
  rig.pedestalRingMat.emissive.setHex(preset.accentHex);

  for (const id of ['soldier_glb', 'diesel_fbx'] as const) {
    const slot = rig.loadedCharacters[id];
    if (slot) {
      applySlotOutfitTint(slot, outfitId);
    }
  }
}

export function applyLobbyHeroWeapon(rig: LobbyHeroRig, weaponId: WeaponId): void {
  rig.activeWeaponId = weaponId;
  for (const id of ['kriss', 'mk_23', 'glock_17', 'lr9_marksman'] as const) {
    rig.weaponMeshes[id].visible = id === weaponId;
  }
}

export function applyLobbyHeroWeaponSkin(rig: LobbyHeroRig, skinId: WeaponSkinId): void {
  const skin = getWeaponSkinPreset(skinId);
  const primary = new THREE.Color(skin.primaryHex);
  const accent = new THREE.Color(skin.accentHex);
  const emissive = new THREE.Color(skin.emissiveHex);

  for (const id of ['kriss', 'mk_23', 'glock_17', 'lr9_marksman'] as const) {
    let idx = 0;
    rig.weaponMeshes[id].traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std || !('color' in std)) continue;
        if (!std.userData._origColorHex) {
          std.userData._origColorHex = std.color.getHex();
          std.userData._origMetalness = std.metalness ?? 0.4;
          std.userData._origRoughness = std.roughness ?? 0.5;
        }
        if (skin.tintStrength <= 0) {
          std.color.setHex(std.userData._origColorHex as number);
          std.metalness = std.userData._origMetalness as number;
          std.roughness = std.userData._origRoughness as number;
          if (std.emissive) {
            std.emissive.setHex(0x000000);
            std.emissiveIntensity = 0;
          }
        } else {
          std.color.copy(idx % 3 === 0 ? accent : primary);
          std.metalness = skin.metalness;
          std.roughness = skin.roughness;
          if (std.emissive) {
            std.emissive.copy(emissive);
            std.emissiveIntensity = idx % 3 === 0 ? skin.emissiveIntensity * 1.15 : skin.emissiveIntensity * 0.45;
          }
        }
        std.needsUpdate = true;
        idx++;
      }
    });
  }
}

export function animateLobbyHeroRig(rig: LobbyHeroRig, elapsedSec: number, dt: number): void {
  const clampedDt = Math.min(dt, 0.05);
  const damp = 1 - Math.exp(-10 * clampedDt);
  rig.currentYaw += (rig.targetYaw - rig.currentYaw) * damp;
  rig.turntable.rotation.y = rig.currentYaw;

  if (rig.activeEmote && rig.emoteTimer > 0) {
    rig.emoteTimer = Math.max(0, rig.emoteTimer - clampedDt);
    if (rig.emoteTimer <= 0) {
      rig.activeEmote = null;
    }
  }

  const activeSlot = rig.loadedCharacters[rig.activeCharacterId];
  if (activeSlot && activeSlot.wrapper.visible) {
    if (rig.activeEmote) {
      const emoteElapsed = rig.emoteDuration - rig.emoteTimer;
      applyCharacterEmotePose(
        activeSlot.id,
        activeSlot.bones,
        activeSlot.armDropRad,
        rig.activeEmote,
        emoteElapsed,
        rig.emoteDuration,
      );
    } else {
      applyCharacterIdlePose(activeSlot.id, activeSlot.bones, activeSlot.armDropRad, elapsedSec);
    }
    return;
  }

  // Fallback breathing / emote animation while model streams
  const breath = Math.sin(elapsedSec * 2.1);
  const emoteBoost = rig.activeEmote ? Math.sin(elapsedSec * 12) * 0.045 : 0;
  rig.upperBody.position.y = PEDESTAL_DECK_Y + 0.96 + breath * 0.01 + Math.abs(emoteBoost) * 0.5;
  rig.gunMount.position.y = 0.255 + breath * 0.006 + emoteBoost;
  rig.headGroup.rotation.y = Math.sin(elapsedSec * 0.65) * 0.12 + emoteBoost * 3.5;
}
