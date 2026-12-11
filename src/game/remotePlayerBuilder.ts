import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import {
  computeSoldierLocomotionPose,
  getEmotePreset,
  getLobbyCharacterPreset,
  getOutfitPreset,
  type EmoteId,
  type LobbyCharacterId,
  type OutfitId,
  type WeaponId,
} from './fpsRules';
import { buildLobbyWeaponMesh, createProceduralDieselTexture } from './lobbyHeroBuilder';
import type { RemotePlayerState, TeamId } from './multiplayerClient';

const REMOTE_TARGET_HEIGHT = 1.78;

const _qX = new THREE.Quaternion();
const _qY = new THREE.Quaternion();
const _qZ = new THREE.Quaternion();
const _tintColor = new THREE.Color();
const _worldPosA = new THREE.Vector3();
const _worldPosB = new THREE.Vector3();
const _handWorldPos = new THREE.Vector3();

interface BoneHandle {
  bone: THREE.Bone;
  restLocalQuat: THREE.Quaternion;
  axisX: THREE.Vector3;
  axisY: THREE.Vector3;
  axisZ: THREE.Vector3;
}

interface RemotePoseBones {
  spines: BoneHandle[];
  chests: BoneHandle[];
  necks: BoneHandle[];
  heads: BoneHandle[];
  leftArms: BoneHandle[];
  leftForeArms: BoneHandle[];
  rightArms: BoneHandle[];
  rightForeArms: BoneHandle[];
  leftLegs: BoneHandle[];
  leftKnees: BoneHandle[];
  rightLegs: BoneHandle[];
  rightKnees: BoneHandle[];
  rightHandBone: THREE.Bone | null;
}

interface RemoteModelInstance {
  wrapper: THREE.Group;
  bones: RemotePoseBones;
  armDropRad: number;
  characterId: LobbyCharacterId;
  disposableMaterials: THREE.Material[];
  disposableTextures: THREE.Texture[];
}

export interface RemoteSoldierRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  fallbackVisual: THREE.Group;
  modelMount: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArmFallback: THREE.Mesh;
  rightArmFallback: THREE.Mesh;
  gunPivot: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  activeWeaponId: WeaponId;
  muzzleFlash: THREE.Mesh;
  headCollider: THREE.Mesh;
  bodyCollider: THREE.Mesh;
  nameSprite: THREE.Sprite;
  nameCanvas: HTMLCanvasElement;
  nameTex: THREE.CanvasTexture;
  emoteSprite: THREE.Sprite;
  emoteCanvas: HTMLCanvasElement;
  emoteTex: THREE.CanvasTexture;
  activeEmote: EmoteId | null;
  emoteTimer: number;
  emoteDuration: number;
  muzzleTimer: number;
  walkPhase: number;
  smoothedSpeed: number;
  elapsedSec: number;
  lastHpDrawn: number;
  lastNameDrawn: string;
  outfitId: OutfitId;
  characterId: LobbyCharacterId;
  loadedModel: RemoteModelInstance | null;
  disposed: boolean;
}

// ============================================================
// Shared Untouched Character Templates (NEVER mutated directly;
// every player/bot gets an independent SkeletonUtils.clone!)
// ============================================================

const _templateCache: Partial<Record<LobbyCharacterId, THREE.Object3D>> = {};
const _templatePromises: Partial<Record<LobbyCharacterId, Promise<THREE.Object3D | null>>> = {};

function loadCharacterTemplate(characterId: LobbyCharacterId): Promise<THREE.Object3D | null> {
  const cached = _templateCache[characterId];
  if (cached) return Promise.resolve(cached);

  const inflight = _templatePromises[characterId];
  if (inflight) return inflight;

  const preset = getLobbyCharacterPreset(characterId);
  const promise = new Promise<THREE.Object3D | null>((resolve) => {
    if (preset.format === 'glb') {
      const loader = new GLTFLoader();
      loader.load(
        preset.modelUrl,
        (gltf) => {
          _templateCache[characterId] = gltf.scene;
          resolve(gltf.scene);
        },
        undefined,
        () => resolve(null),
      );
      return;
    }

    // Diesel.fbx references external PNGs not bundled — intercept to avoid 404 console errors
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      if (/\.(png|jpe?g|tga|dds)$/i.test(url) && !url.startsWith('blob:') && !url.startsWith('data:')) {
        return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      }
      return url;
    });
    const fbxLoader = new FBXLoader(manager);
    fbxLoader.load(
      preset.modelUrl,
      (fbxGroup) => {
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
        _templateCache[characterId] = fbxGroup;
        resolve(fbxGroup);
      },
      undefined,
      () => resolve(null),
    );
  });

  _templatePromises[characterId] = promise;
  return promise;
}

// ============================================================
// Skeletal Bone Axis Capture & Rotation Helpers
// ============================================================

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

function computeArmDropRadians(
  leftArm: THREE.Bone | undefined,
  leftForeArm: THREE.Bone | undefined,
): number {
  if (!leftArm || !leftForeArm) return 0.55;
  leftArm.getWorldPosition(_worldPosA);
  leftForeArm.getWorldPosition(_worldPosB);
  const dx = _worldPosB.x - _worldPosA.x;
  const dy = _worldPosB.y - _worldPosA.y;
  const horiz = Math.max(0.0001, Math.abs(dx));
  const restAngleRad = Math.atan2(dy, horiz);
  const targetAngleRad = THREE.MathUtils.degToRad(-68);
  return THREE.MathUtils.clamp(restAngleRad - targetAngleRad, 0.14, 1.15);
}

/**
 * Clones a Lobby 3D Character (`3rd_person_model.glb` or `Diesel.fbx`) using `SkeletonUtils.clone`
 * so EVERY Online Player & Offline Bot owns an independent, human-scale (~1.78m), properly bound
 * SkinnedMesh skeleton with Lobby outfit colors and full combat walking/aiming bone handles.
 */
function instantiateRemoteCharacterModel(
  characterId: LobbyCharacterId,
  template: THREE.Object3D,
  outfitId: OutfitId,
  isSoftwareGl: boolean,
): RemoteModelInstance {
  const preset = getOutfitPreset(outfitId);
  const cloned = cloneSkinned(template);
  const disposableMaterials: THREE.Material[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const keptMeshes: THREE.Mesh[] = [];
  const allBones: THREE.Bone[] = [];

  let dieselFabricTex: THREE.CanvasTexture | null = null;
  if (characterId === 'diesel_fbx') {
    dieselFabricTex = createProceduralDieselTexture(0x3a4350, preset.accentHex);
    disposableTextures.push(dieselFabricTex);
  }

  cloned.updateMatrixWorld(true);

  // Strip embedded lights, cameras, rig controllers, Diesel studio backdrop & off-center duplicates
  const toRemove: THREE.Object3D[] = [];
  cloned.traverse((obj) => {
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
        if (!isSkinned || Math.abs(ctr.x) > 45 || sz.y < 0.5) {
          toRemove.push(obj);
        }
      }
    }
  });
  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }

  // Collect bones strictly from kept SkinnedMeshes & apply Lobby Outfit PBR materials
  const seenBoneIds = new Set<number>();
  cloned.traverse((obj) => {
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
        const isSkinOrFace = /face|head|skin|retopo_body|diesel body/i.test(combinedLower);

        let stdMat: THREE.MeshStandardMaterial;
        if (characterId === 'diesel_fbx') {
          if (/hair|beard|eyebrow|eye_brow/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({ color: 0x201814, roughness: 0.86, metalness: 0.04 });
          } else if (/eye/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.16, metalness: 0.12 });
          } else if (/retopo_body|body/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({ color: 0xc69473, roughness: 0.64, metalness: 0.02 });
          } else if (/boot|shoe/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.58, metalness: 0.26 });
          } else if (/shirt/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({ color: 0x4b535e, roughness: 0.78, metalness: 0.06 });
          } else if (/jacket/i.test(meshNameLower)) {
            stdMat = new THREE.MeshStandardMaterial({
              map: dieselFabricTex,
              color: 0x8f9aa8,
              roughness: 0.56,
              metalness: 0.22,
            });
            if (outfitId !== 'urban_ops') {
              _tintColor.setHex(preset.uniformHex).offsetHSL(0, 0.08, 0.24);
              stdMat.color.lerp(_tintColor, 0.65);
            }
          } else {
            stdMat = new THREE.MeshStandardMaterial({
              map: dieselFabricTex,
              color: 0x76808d,
              roughness: 0.74,
              metalness: 0.1,
            });
            if (outfitId !== 'urban_ops') {
              _tintColor.setHex(preset.uniformHex).offsetHSL(0, 0.08, 0.24);
              stdMat.color.lerp(_tintColor, 0.65);
            }
          }
          stdMat.envMapIntensity = 0.85;
          disposableMaterials.push(stdMat);
          return stdMat;
        }

        if ((rawMat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          stdMat = (rawMat as THREE.MeshStandardMaterial).clone();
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
        }
        stdMat.envMapIntensity = 0.95;

        if (!isSkinOrFace) {
          stdMat.roughness = Math.max(stdMat.roughness ?? 0.5, 0.42);
          if (outfitId !== 'urban_ops') {
            _tintColor.setHex(preset.uniformHex).offsetHSL(0, 0.08, 0.24);
            stdMat.color.lerp(_tintColor, 0.36);
          }
        } else {
          stdMat.roughness = Math.max(stdMat.roughness ?? 0.55, 0.55);
        }

        stdMat.needsUpdate = true;
        disposableMaterials.push(stdMat);
        return stdMat;
      });

      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
  });

  if (allBones.length === 0) {
    cloned.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) allBones.push(obj as THREE.Bone);
    });
  }

  // Normalize exact human height (~1.78m) and place feet flush on Y=0 while detached at identity rotation!
  const wrapper = new THREE.Group();
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);

  const rawBox = new THREE.Box3();
  for (const m of keptMeshes) {
    rawBox.expandByObject(m);
  }
  if (rawBox.isEmpty()) {
    rawBox.setFromObject(cloned);
  }
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const scale = REMOTE_TARGET_HEIGHT / Math.max(0.01, rawSize.y);
  cloned.scale.multiplyScalar(scale);

  wrapper.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3();
  for (const m of keptMeshes) {
    scaledBox.expandByObject(m);
  }
  if (scaledBox.isEmpty()) {
    scaledBox.setFromObject(cloned);
  }
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  cloned.position.x -= scaledCenter.x;
  cloned.position.z -= scaledCenter.z;
  cloned.position.y -= scaledBox.min.y;
  wrapper.updateMatrixWorld(true);

  // Discover all upper-body, arm, leg, knee, and hand bones across both GLB & Mixamo FBX skeletons
  const spineBones = findMatchingBones(allBones, [/^spine_012$/i, /mixamorig:?Spine1$/i, /^spine1$/i, /^spine$/i]);
  const chestBones = findMatchingBones(allBones, [/^chest_013$/i, /mixamorig:?Spine2$/i, /^spine2$/i, /^chest$/i]);
  const neckBones = findMatchingBones(allBones, [/^neck_061$/i, /mixamorig:?Neck$/i, /^neck$/i]);
  const headBones = findMatchingBones(allBones, [/^head_062$/i, /mixamorig:?Head$/i, /^head$/i]);
  const leftArmBones = findMatchingBones(allBones, [/^L_arm_015$/i, /mixamorig:?LeftArm$/i, /^L_arm$/i]);
  const leftForeArmBones = findMatchingBones(allBones, [/^L_elbow_016$/i, /mixamorig:?LeftForeArm$/i, /^L_elbow$/i]);
  const rightArmBones = findMatchingBones(allBones, [/^R_arm_039$/i, /mixamorig:?RightArm$/i, /^R_arm$/i]);
  const rightForeArmBones = findMatchingBones(allBones, [/^R_elbow_040$/i, /mixamorig:?RightForeArm$/i, /^R_elbow$/i]);
  const leftLegBones = findMatchingBones(allBones, [/^L_leg_02$/i, /mixamorig:?LeftUpLeg$/i, /^L_leg$/i]);
  const leftKneeBones = findMatchingBones(allBones, [/^L_knee_03$/i, /mixamorig:?LeftLeg$/i, /^L_knee$/i]);
  const rightLegBones = findMatchingBones(allBones, [/^R_leg_07$/i, /mixamorig:?RightUpLeg$/i, /^R_leg$/i]);
  const rightKneeBones = findMatchingBones(allBones, [/^R_knee_08$/i, /mixamorig:?RightLeg$/i, /^R_knee$/i]);
  const rightHandBones = findMatchingBones(allBones, [/^R_wrist_041$/i, /mixamorig:?RightHand$/i, /^R_hand$/i]);

  const armDropRad = computeArmDropRadians(leftArmBones[0], leftForeArmBones[0]);

  // Capture rest quaternions & world-aligned local axes while wrapper is at identity (+Z forward)!
  const bones: RemotePoseBones = {
    spines: spineBones.map(captureBoneHandle),
    chests: chestBones.map(captureBoneHandle),
    necks: neckBones.map(captureBoneHandle),
    heads: headBones.map(captureBoneHandle),
    leftArms: leftArmBones.map(captureBoneHandle),
    leftForeArms: leftForeArmBones.map(captureBoneHandle),
    rightArms: rightArmBones.map(captureBoneHandle),
    rightForeArms: rightForeArmBones.map(captureBoneHandle),
    leftLegs: leftLegBones.map(captureBoneHandle),
    leftKnees: leftKneeBones.map(captureBoneHandle),
    rightLegs: rightLegBones.map(captureBoneHandle),
    rightKnees: rightKneeBones.map(captureBoneHandle),
    rightHandBone: rightHandBones[0] ?? null,
  };

  const instance: RemoteModelInstance = {
    wrapper,
    bones,
    armDropRad,
    characterId,
    disposableMaterials,
    disposableTextures,
  };

  // Immediately pose into tactical gun-ready stance so the character NEVER flashes a single frame of T-pose!
  poseRemoteSoldierCombat(instance, {
    moveSpeed: 0,
    walkPhase: 0,
    pitch: 0,
    crouch: false,
    muzzleTimer: 0,
    elapsedSec: 0,
  });

  return instance;
}

function poseRemoteSoldierCombat(
  model: RemoteModelInstance,
  params: {
    moveSpeed: number;
    walkPhase: number;
    pitch: number;
    crouch: boolean;
    muzzleTimer: number;
    elapsedSec: number;
  },
): void {
  const { bones, armDropRad, characterId } = model;
  const pose = computeSoldierLocomotionPose(params);

  // Upper torso combat lean + counter-twist while running
  applyBoneListRotation(bones.spines, pose.spinePitch, pose.chestYaw * 0.45, 0);
  applyBoneListRotation(bones.chests, pose.spinePitch * 0.5, pose.chestYaw * 0.65, 0);
  applyBoneListRotation(bones.necks, -pose.armAimPitchOffset * 0.35, -pose.chestYaw * 0.4, 0);
  applyBoneListRotation(bones.heads, -pose.armAimPitchOffset * 0.45, -pose.chestYaw * 0.4, 0);

  // Full animated bipedal stride (Diesel uses tighter stride amplitude so layered pants never clip torso mesh)
  const isDiesel = characterId === 'diesel_fbx';
  const legSpread = isDiesel ? 0.014 : 0.05;
  const legAmpScale = isDiesel ? 0.46 : 1.0;
  const kneeAmpScale = isDiesel ? 0.44 : 1.0;
  applyBoneListRotation(bones.leftLegs, pose.leftLegPitch * legAmpScale, 0.025, legSpread);
  applyBoneListRotation(bones.rightLegs, pose.rightLegPitch * legAmpScale, -0.025, -legSpread);
  applyBoneListRotation(bones.leftKnees, pose.leftKneeBend * kneeAmpScale, 0, 0);
  applyBoneListRotation(bones.rightKnees, pose.rightKneeBend * kneeAmpScale, 0, 0);

  // Two-handed tactical rifle/SMG combat hold (elbows tucked, both hands cradling weapon — zero T-pose!)
  const runArmBob = Math.sin(params.walkPhase * 2) * 0.03 * pose.strideBlend;
  const aimPitch = -pose.armAimPitchOffset;

  // Right arm (trigger hand): drops neatly beside ribs, upper arm angled forward, forearm bent up-inward to grip
  applyBoneListRotation(
    bones.rightArms,
    -0.5 + aimPitch + runArmBob,
    0.22,
    armDropRad * 0.94,
  );
  applyBoneListRotation(bones.rightForeArms, -0.92, 0.3, 0.0);

  // Left arm (support foregrip hand): drops tightly and swings forward-inward across chest to cradle barrel/foregrip
  applyBoneListRotation(
    bones.leftArms,
    -0.68 + aimPitch - runArmBob,
    isDiesel ? -0.58 : -0.44,
    -armDropRad * 0.94,
  );
  applyBoneListRotation(bones.leftForeArms, -0.86, isDiesel ? -0.78 : -0.66, 0.0);
}

function poseRemoteSoldierEmote(
  model: RemoteModelInstance,
  emoteId: EmoteId,
  emoteElapsed: number,
  emoteDuration: number,
): void {
  const { bones, armDropRad, characterId } = model;
  const progress = Math.max(0, Math.min(1, emoteElapsed / Math.max(0.1, emoteDuration)));
  const env =
    Math.sin(Math.min(1, progress * 5) * (Math.PI / 2)) *
    Math.sin(Math.min(1, (1 - progress) * 4.5) * (Math.PI / 2));

  const legSpread = characterId === 'diesel_fbx' ? 0.016 : 0.055;
  applyBoneListRotation(bones.leftLegs, -0.015, 0.04, legSpread);
  applyBoneListRotation(bones.rightLegs, 0.015, -0.04, -legSpread);
  applyBoneListRotation(bones.leftKnees, 0.06, 0, 0);
  applyBoneListRotation(bones.rightKnees, 0.06, 0, 0);

  if (emoteId === 'hey') {
    const wave = Math.sin(emoteElapsed * 10.5) * 0.42 * env;
    applyBoneListRotation(bones.spines, 0.02 * env, -0.06 * env, 0.04 * env);
    applyBoneListRotation(bones.chests, 0.03 * env, -0.08 * env, 0.04 * env);
    applyBoneListRotation(bones.necks, -0.03 * env, 0.08 * env, -0.05 * env);
    applyBoneListRotation(bones.heads, -0.04 * env, 0.1 * env + wave * 0.14, -0.08 * env);
    applyBoneListRotation(bones.leftArms, -0.04, 0.04, -armDropRad);
    applyBoneListRotation(bones.leftForeArms, -0.18, 0, -0.03);
    applyBoneListRotation(bones.rightArms, -0.45 * env, -0.12 * env, armDropRad - 1.95 * env + wave * 0.35);
    applyBoneListRotation(bones.rightForeArms, -0.65 * env, 0.25 * env, -0.45 * env + wave);
    return;
  }

  if (emoteId === 'clap') {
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

// ============================================================
// Nameplate & Emote Sprites
// ============================================================

function drawNameplate(
  canvas: HTMLCanvasElement,
  name: string,
  team: TeamId,
  hp: number,
  maxHp: number,
  outfitName: string,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(10, 14, 20, 0.82)';
  ctx.fillRect(8, 6, canvas.width - 16, 60);
  ctx.strokeStyle = team === 'red' ? '#f87171' : '#60a5fa';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 6, canvas.width - 16, 60);

  ctx.font = '700 20px Chakra Petch, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team === 'red' ? '#fecaca' : '#bfdbfe';
  ctx.fillText(name, canvas.width / 2, 23);

  ctx.font = '600 11px JetBrains Mono, monospace';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(outfitName.toUpperCase(), canvas.width / 2, 39);

  const barX = 22;
  const barY = 50;
  const barW = canvas.width - 44;
  const barH = 9;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(barX, barY, barW, barH);
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.fillStyle = team === 'red' ? '#ef4444' : '#3b82f6';
  ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);
}

function drawEmoteBubble(canvas: HTMLCanvasElement, emoteId: EmoteId): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const preset = getEmotePreset(emoteId);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(12, 16, 24, 0.92)';
  ctx.fillRect(10, 8, canvas.width - 20, canvas.height - 20);
  ctx.strokeStyle = preset.accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 8, canvas.width - 20, canvas.height - 20);

  ctx.font = '700 28px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${preset.emoji} ${preset.name.toUpperCase()}`, canvas.width / 2, (canvas.height - 4) / 2);
}

function getWeaponMuzzleOffsetZ(weaponId: WeaponId): number {
  if (weaponId === 'lr9_marksman') return -0.86;
  if (weaponId === 'kriss') return -0.58;
  if (weaponId === 'mk_23') return -0.44;
  return -0.22;
}

// ============================================================
// Main Remote Soldier Rig Factory (Used by BOTH Online PvP & Offline Bots)
// ============================================================

export function createRemoteSoldierRig(
  player: RemotePlayerState,
  shadowTex: THREE.Texture,
  isSoftwareGl = false,
): RemoteSoldierRig {
  const root = new THREE.Group();
  root.position.set(player.x, player.y, player.z);
  root.rotation.y = player.yaw;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const outfit = getOutfitPreset(player.outfitId);
  const isDiesel = player.characterId === 'diesel_fbx';
  const teamHex = player.team === 'red' ? 0xef4444 : 0x3b82f6;

  // Immediate Synced Lobby-Outfit 3D Fallback (swapped out cleanly once real GLB/FBX clone finishes streaming)
  const fallbackVisual = new THREE.Group();
  bodyPivot.add(fallbackVisual);

  const uniformMat = new THREE.MeshStandardMaterial({
    color: outfit.uniformHex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: outfit.armorHex,
    roughness: 0.56,
    metalness: 0.28,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: outfit.accentHex,
    roughness: 0.36,
    metalness: 0.42,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: outfit.helmetHex,
    roughness: 0.4,
    metalness: 0.48,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: outfit.visorHex,
    emissive: outfit.visorHex,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.65,
  });
  const teamRingMat = new THREE.MeshBasicMaterial({
    color: teamHex,
    transparent: true,
    opacity: 0.82,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc99c7a,
    roughness: 0.76,
    metalness: 0.02,
  });

  const bulkX = isDiesel ? 1.12 : 1.0;

  const legGeo = new THREE.BoxGeometry(0.18 * bulkX, 0.76, 0.2);
  const leftLeg = new THREE.Mesh(legGeo, uniformMat);
  leftLeg.position.set(-0.14 * bulkX, 0.38, 0);
  fallbackVisual.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, uniformMat);
  rightLeg.position.set(0.14 * bulkX, 0.38, 0);
  fallbackVisual.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5 * bulkX, 0.66, 0.28), uniformMat);
  torso.position.set(0, 1.08, 0);
  fallbackVisual.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.54 * bulkX, 0.5, 0.32), armorMat);
  vest.position.set(0, 1.1, 0);
  fallbackVisual.add(vest);

  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46 * bulkX, 0.08, 0.34), accentMat);
  chestStripe.position.set(0, 1.24, 0);
  fallbackVisual.add(chestStripe);

  // Forward-aiming fallback arms holding the weapon
  const armGeo = new THREE.BoxGeometry(0.14, 0.14, 0.44);
  const leftArmFallback = new THREE.Mesh(armGeo, uniformMat);
  leftArmFallback.position.set(-0.24 * bulkX, 1.2, -0.18);
  leftArmFallback.rotation.y = -0.34;
  fallbackVisual.add(leftArmFallback);

  const rightArmFallback = new THREE.Mesh(armGeo, uniformMat);
  rightArmFallback.position.set(0.24 * bulkX, 1.2, -0.18);
  rightArmFallback.rotation.y = 0.2;
  fallbackVisual.add(rightArmFallback);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.2), armorMat);
  backpack.position.set(0, 1.12, 0.24);
  fallbackVisual.add(backpack);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), skinMat);
  head.position.set(0, 1.56, 0);
  fallbackVisual.add(head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.195, 10, 8), helmetMat);
  helmet.scale.set(1, 0.92, 1.06);
  helmet.position.set(0, 1.64, 0.01);
  fallbackVisual.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), visorMat);
  visor.position.set(0, 1.59, -0.14);
  fallbackVisual.add(visor);

  // Real 3D Lobby Character Mount (rotated PI on Y so +Z native character faces -Z forward!)
  const modelMount = new THREE.Group();
  modelMount.rotation.y = Math.PI;
  bodyPivot.add(modelMount);

  // Detailed Multi-Part 3D Weapon Mounted Right in Character's Hands (Kriss Vector / MK 23 / Glock 17)
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0.15, 1.22, -0.34);
  bodyPivot.add(gunPivot);

  const weaponMeshes: Record<WeaponId, THREE.Group> = {
    kriss: buildLobbyWeaponMesh('kriss'),
    mk_23: buildLobbyWeaponMesh('mk_23'),
    glock_17: buildLobbyWeaponMesh('glock_17'),
    lr9_marksman: buildLobbyWeaponMesh('lr9_marksman'),
  };
  for (const id of ['kriss', 'mk_23', 'glock_17', 'lr9_marksman'] as const) {
    weaponMeshes[id].scale.setScalar(1.12);
    weaponMeshes[id].visible = id === player.weaponId;
    gunPivot.add(weaponMeshes[id]);
  }

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd166 }),
  );
  muzzleFlash.position.set(0, 0.035, getWeaponMuzzleOffsetZ(player.weaponId));
  muzzleFlash.visible = false;
  gunPivot.add(muzzleFlash);

  // Subtle team foot-ring indicator
  const teamRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.53, 24), teamRingMat);
  teamRing.rotation.x = -Math.PI / 2;
  teamRing.position.y = 0.03;
  root.add(teamRing);

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 16),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Exact invisible Head & Body hit colliders for raycasting
  const invisibleMat = new THREE.MeshBasicMaterial({ visible: false });
  const headCollider = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), invisibleMat);
  headCollider.position.set(0, 1.58, 0);
  headCollider.userData = { remotePlayerId: player.id, hitZone: 'head' };
  bodyPivot.add(headCollider);

  const bodyCollider = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.38, 0.54), invisibleMat);
  bodyCollider.position.set(0, 0.72, 0);
  bodyCollider.userData = { remotePlayerId: player.id, hitZone: 'body' };
  bodyPivot.add(bodyCollider);

  // Floating Nameplate + Outfit Tag + HP Bar Sprite
  const nameCanvas = document.createElement('canvas');
  nameCanvas.width = 272;
  nameCanvas.height = 72;
  drawNameplate(nameCanvas, player.name, player.team, player.hp, player.maxHp, outfit.name);
  const nameTex = new THREE.CanvasTexture(nameCanvas);
  nameTex.colorSpace = THREE.SRGBColorSpace;
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false }),
  );
  nameSprite.scale.set(1.65, 0.44, 1);
  nameSprite.position.set(0, 2.22, 0);
  root.add(nameSprite);

  // Floating 3D Emote Callout Sprite
  const emoteCanvas = document.createElement('canvas');
  emoteCanvas.width = 256;
  emoteCanvas.height = 76;
  const emoteTex = new THREE.CanvasTexture(emoteCanvas);
  emoteTex.colorSpace = THREE.SRGBColorSpace;
  const emoteSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: emoteTex, transparent: true, depthTest: false }),
  );
  emoteSprite.scale.set(1.5, 0.45, 1);
  emoteSprite.position.set(0, 2.76, 0);
  emoteSprite.visible = false;
  root.add(emoteSprite);

  const rig: RemoteSoldierRig = {
    root,
    bodyPivot,
    fallbackVisual,
    modelMount,
    leftLeg,
    rightLeg,
    leftArmFallback,
    rightArmFallback,
    gunPivot,
    weaponMeshes,
    activeWeaponId: player.weaponId,
    muzzleFlash,
    headCollider,
    bodyCollider,
    nameSprite,
    nameCanvas,
    nameTex,
    emoteSprite,
    emoteCanvas,
    emoteTex,
    activeEmote: null,
    emoteTimer: 0,
    emoteDuration: 0,
    muzzleTimer: 0,
    walkPhase: 0,
    smoothedSpeed: 0,
    elapsedSec: Math.random() * 6,
    lastHpDrawn: player.hp,
    lastNameDrawn: player.name,
    outfitId: player.outfitId,
    characterId: player.characterId,
    loadedModel: null,
    disposed: false,
  };

  // Stream & clone the EXACT Lobby Character (soldier_glb OR diesel_fbx) via SkeletonUtils.clone!
  // Always load on BOTH real GPUs and Software WebGL so browser tests verify the identical scene!
  void loadCharacterTemplate(player.characterId).then((template) => {
    if (!template || rig.disposed) return;
    const instance = instantiateRemoteCharacterModel(
      player.characterId,
      template,
      player.outfitId,
      isSoftwareGl,
    );
    if (rig.disposed) {
      for (const m of instance.disposableMaterials) m.dispose();
      for (const t of instance.disposableTextures) t.dispose();
      return;
    }
    rig.loadedModel = instance;
    rig.modelMount.add(instance.wrapper);
    rig.fallbackVisual.visible = false;
  });

  return rig;
}

export function disposeRemoteSoldierRig(rig: RemoteSoldierRig): void {
  rig.disposed = true;
  rig.nameTex.dispose();
  rig.emoteTex.dispose();
  if (rig.loadedModel) {
    for (const m of rig.loadedModel.disposableMaterials) m.dispose();
    for (const t of rig.loadedModel.disposableTextures) t.dispose();
    rig.loadedModel = null;
  }
}

export function triggerRemoteSoldierEmote(rig: RemoteSoldierRig, emoteId: EmoteId): void {
  const preset = getEmotePreset(emoteId);
  rig.activeEmote = preset.id;
  rig.emoteDuration = preset.durationSec;
  rig.emoteTimer = preset.durationSec;
  drawEmoteBubble(rig.emoteCanvas, preset.id);
  rig.emoteTex.needsUpdate = true;
  rig.emoteSprite.visible = true;
}

export function updateRemoteSoldierRig(
  rig: RemoteSoldierRig,
  target: RemotePlayerState,
  dt: number,
): void {
  rig.root.visible = target.alive;
  if (!target.alive) return;

  const safeDt = Math.max(0.001, Math.min(0.1, dt));
  rig.elapsedSec += safeDt;

  const prevX = rig.root.position.x;
  const prevZ = rig.root.position.z;
  const lerpAlpha = 1 - Math.exp(-14 * safeDt);

  rig.root.position.x += (target.x - rig.root.position.x) * lerpAlpha;
  rig.root.position.y += (target.y - rig.root.position.y) * lerpAlpha;
  rig.root.position.z += (target.z - rig.root.position.z) * lerpAlpha;

  let dYaw = target.yaw - rig.root.rotation.y;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  rig.root.rotation.y += dYaw * lerpAlpha;

  // Live 3D weapon swap when remote player switches guns!
  if (rig.activeWeaponId !== target.weaponId) {
    rig.activeWeaponId = target.weaponId;
    for (const id of ['kriss', 'mk_23', 'glock_17', 'lr9_marksman'] as const) {
      rig.weaponMeshes[id].visible = id === target.weaponId;
    }
    rig.muzzleFlash.position.z = getWeaponMuzzleOffsetZ(target.weaponId);
  }

  // Smooth horizontal locomotion velocity for natural walk/run leg & knee cadence
  const moved = Math.hypot(rig.root.position.x - prevX, rig.root.position.z - prevZ);
  const instSpeed = moved / safeDt;
  rig.smoothedSpeed += (instSpeed - rig.smoothedSpeed) * (1 - Math.exp(-12 * safeDt));
  if (rig.smoothedSpeed > 0.12) {
    rig.walkPhase += Math.min(0.65, moved * 6.8);
  }

  if (rig.muzzleTimer > 0) {
    rig.muzzleTimer = Math.max(0, rig.muzzleTimer - safeDt);
    rig.muzzleFlash.visible = rig.muzzleTimer > 0;
  }

  const pose = computeSoldierLocomotionPose({
    moveSpeed: rig.smoothedSpeed,
    walkPhase: rig.walkPhase,
    pitch: target.pitch,
    crouch: target.crouch,
    muzzleTimer: rig.muzzleTimer,
    elapsedSec: rig.elapsedSec,
  });

  // Animate either the real cloned Lobby Character Skeleton OR the temporary fallback
  const isEmoting = rig.emoteTimer > 0 && rig.activeEmote !== null;
  if (isEmoting && rig.activeEmote) {
    rig.emoteTimer = Math.max(0, rig.emoteTimer - safeDt);
    const elapsed = rig.emoteDuration - rig.emoteTimer;
    rig.emoteSprite.visible = rig.emoteTimer > 0;
    rig.emoteSprite.position.y = 2.76 + Math.sin(elapsed * 7.5) * 0.08;
    const pop = Math.min(1, elapsed * 7);
    const scaleBoost = pop * (1 + Math.sin(elapsed * 9) * 0.05);
    rig.emoteSprite.scale.set(1.5 * scaleBoost, 0.45 * scaleBoost, 1);

    if (rig.loadedModel) {
      poseRemoteSoldierEmote(rig.loadedModel, rig.activeEmote, elapsed, rig.emoteDuration);
      rig.modelMount.position.y = 0;
      rig.bodyPivot.rotation.z = 0;
      // Lower weapon neatly to hip during emote so hands are free to wave/clap!
      rig.gunPivot.position.set(0.24, 0.88, -0.14);
      rig.gunPivot.rotation.set(0.65, 0.25, 0);
    } else {
      rig.bodyPivot.rotation.z = Math.sin(elapsed * 8.5) * 0.08;
    }

    if (rig.emoteTimer <= 0) {
      rig.activeEmote = null;
      rig.emoteSprite.visible = false;
      rig.bodyPivot.rotation.z = 0;
    }
  } else {
    rig.bodyPivot.rotation.z *= 0.84;
    if (rig.loadedModel) {
      poseRemoteSoldierCombat(rig.loadedModel, {
        moveSpeed: rig.smoothedSpeed,
        walkPhase: rig.walkPhase,
        pitch: target.pitch,
        crouch: target.crouch,
        muzzleTimer: rig.muzzleTimer,
        elapsedSec: rig.elapsedSec,
      });
      rig.modelMount.position.y = pose.bodyBobY;
      rig.bodyPivot.scale.y = 1.0;

      // Anchor the detailed 3D weapon directly to the character's right hand bone so it NEVER floats!
      if (rig.loadedModel.bones.rightHandBone) {
        rig.bodyPivot.updateMatrixWorld(true);
        rig.loadedModel.bones.rightHandBone.getWorldPosition(_handWorldPos);
        rig.bodyPivot.worldToLocal(_handWorldPos);
        rig.gunPivot.position.set(
          _handWorldPos.x - 0.015,
          _handWorldPos.y + 0.015 + pose.gunBobY,
          _handWorldPos.z - 0.07 + pose.gunRecoilZ,
        );
      } else {
        const gunBaseY = target.crouch ? 0.98 : 1.24;
        rig.gunPivot.position.set(
          0.13,
          gunBaseY + pose.gunBobY + (pose.bodyBobY > 0 ? pose.bodyBobY * 0.5 : 0),
          -0.34 + pose.gunRecoilZ,
        );
      }
      rig.gunPivot.rotation.set(
        Math.max(-0.65, Math.min(0.65, target.pitch)) + pose.gunRecoilPitch,
        0.03,
        0,
      );
    } else {
      const targetScaleY = target.crouch ? 0.76 : 1.0;
      rig.bodyPivot.scale.y += (targetScaleY - rig.bodyPivot.scale.y) * lerpAlpha;
      rig.leftLeg.rotation.x = pose.leftLegPitch;
      rig.rightLeg.rotation.x = pose.rightLegPitch;
      rig.gunPivot.position.set(0.15, 1.22 + pose.gunBobY, -0.34 + pose.gunRecoilZ);
      rig.gunPivot.rotation.set(Math.max(-0.65, Math.min(0.65, target.pitch)), 0, 0);
    }
  }

  if (rig.lastHpDrawn !== target.hp || rig.lastNameDrawn !== target.name) {
    rig.lastHpDrawn = target.hp;
    rig.lastNameDrawn = target.name;
    const outfit = getOutfitPreset(target.outfitId);
    drawNameplate(rig.nameCanvas, target.name, target.team, target.hp, target.maxHp, outfit.name);
    rig.nameTex.needsUpdate = true;
  }
}
