import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  ZOMBIE_SPECS,
  type DropType,
  type ZombieArchetype,
  type ZombieLogicState,
} from './fpsRules';

export interface MonsterBoneHandle {
  bone: THREE.Bone;
  restLocalQuat: THREE.Quaternion;
  axisX: THREE.Vector3; // Character-space +X (pitch forward/back) in bone local space
  axisY: THREE.Vector3; // Character-space +Y (yaw/twist) in bone local space
  axisZ: THREE.Vector3; // Character-space +Z (roll/sway) in bone local space
}

export interface MonsterVisualAttachment {
  wrapper: THREE.Group;
  baseY: number;
  materials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  bones: {
    spine02?: MonsterBoneHandle;
    spine03?: MonsterBoneHandle;
    spine04?: MonsterBoneHandle;
    head?: MonsterBoneHandle;
    jaw?: MonsterBoneHandle;
    upperArmL?: MonsterBoneHandle;
    forearmL?: MonsterBoneHandle;
    upperArmR?: MonsterBoneHandle;
    forearmR?: MonsterBoneHandle;
    thighL?: MonsterBoneHandle;
    shinL?: MonsterBoneHandle;
    thighR?: MonsterBoneHandle;
    shinR?: MonsterBoneHandle;
  };
}

export interface Monster001Template {
  scene: THREE.Group;
  scale: number;
  groundOffsetY: number;
}

export interface ZombieVisualRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  leftShinPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  rightShinPivot: THREE.Group;
  headCollider: THREE.Mesh;
  bodyCollider: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  skinMat: THREE.MeshStandardMaterial;
  baseSkinColor: THREE.Color;
  shadow: THREE.Mesh;
  monster?: MonsterVisualAttachment;
}

interface PaletteSpec {
  skin: number;
  shirt: number;
  pants: number;
  blood: number;
  eye: number;
}

const ARCHETYPE_PALETTES: Record<ZombieArchetype, PaletteSpec> = {
  walker: {
    skin: 0x7e9176,
    shirt: 0x3b443b,
    pants: 0x26292e,
    blood: 0x6e1818,
    eye: 0xf59e0b,
  },
  runner: {
    skin: 0x8d8f7e,
    shirt: 0x5c2626,
    pants: 0x212026,
    blood: 0x8c1616,
    eye: 0xff3b30,
  },
  brute: {
    skin: 0x647862,
    shirt: 0x2b3440,
    pants: 0x1d2026,
    blood: 0x5c1111,
    eye: 0xfbbf24,
  },
  monster: {
    skin: 0x6b5c58,
    shirt: 0x3d2224,
    pants: 0x231b1c,
    blood: 0x8a1515,
    eye: 0xe879f9,
  },
};

const MONSTER_001_FBX_URL = '/assets/models/zombies/monster_001/Monster_001.fbx';
const MONSTER_TARGET_HEIGHT = 2.24;

// Scratch quaternions for zero-GC skeletal animation inside the frame loop
const _qX = new THREE.Quaternion();
const _qY = new THREE.Quaternion();
const _qZ = new THREE.Quaternion();

let monsterTemplatePromise: Promise<Monster001Template | null> | null = null;
let cachedMonsterMaps: {
  fleshMap: THREE.CanvasTexture;
  accentMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null = null;

function createMonsterOrganicTextures(): {
  fleshMap: THREE.CanvasTexture;
  accentMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (cachedMonsterMaps) return cachedMonsterMaps;

  const size = 256;
  const makeOrganicCanvas = (
    baseHex: string,
    mottleA: string,
    mottleB: string,
    veinColor: string,
    goreColor: string,
  ): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Deterministic pseudo-random mottled sinew & necrotic hide patches
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 6 + rand() * 28;
      ctx.fillStyle = i % 2 === 0 ? mottleA : mottleB;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dark branching veins & scarred creases
    ctx.strokeStyle = veinColor;
    for (let i = 0; i < 36; i++) {
      ctx.lineWidth = 0.8 + rand() * 1.9;
      ctx.beginPath();
      let vx = rand() * size;
      let vy = rand() * size;
      ctx.moveTo(vx, vy);
      for (let s = 0; s < 5; s++) {
        vx += (rand() - 0.5) * 38;
        vy += (rand() - 0.5) * 38;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    // Bloodied slash streaks
    ctx.fillStyle = goreColor;
    for (let i = 0; i < 42; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const rw = 2 + rand() * 9;
      const rh = 6 + rand() * 24;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate((rand() - 0.5) * 1.4);
      ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  };

  // Part 01 (head/chitin/claws/accents): dark crimson-charcoal mutated hide
  const accentMap = makeOrganicCanvas(
    '#573d3b',
    'rgba(42, 22, 24, 0.34)',
    'rgba(105, 52, 46, 0.24)',
    'rgba(24, 12, 14, 0.48)',
    'rgba(128, 18, 22, 0.36)',
  );

  // Part 02 (muscular torso & limbs): pale necrotic olive-ash sinew with dried gore
  const fleshMap = makeOrganicCanvas(
    '#6d7564',
    'rgba(66, 76, 58, 0.32)',
    'rgba(128, 120, 102, 0.22)',
    'rgba(34, 24, 28, 0.36)',
    'rgba(110, 20, 20, 0.26)',
  );

  // Procedural bumpy skin normal/height texture (linear space)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  let bSeed = 9187;
  const bRand = () => {
    bSeed = (bSeed * 1664525 + 1013904223) >>> 0;
    return bSeed / 4294967296;
  };
  for (let i = 0; i < 320; i++) {
    const v = Math.floor(85 + bRand() * 90);
    bctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.35)`;
    bctx.beginPath();
    bctx.arc(bRand() * size, bRand() * size, 2 + bRand() * 11, 0, Math.PI * 2);
    bctx.fill();
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  cachedMonsterMaps = { fleshMap, accentMap, bumpMap };
  return cachedMonsterMaps;
}

/**
 * Asynchronously loads and normalizes the Monster_001.fbx skeletal model once,
 * replacing its untextured Phong slots with detailed horror PBR materials.
 */
export function loadMonster001Template(): Promise<Monster001Template | null> {
  if (!monsterTemplatePromise) {
    monsterTemplatePromise = new Promise((resolve) => {
      const loader = new FBXLoader();
      loader.load(
        MONSTER_001_FBX_URL,
        (group) => {
          const maps = createMonsterOrganicTextures();

          const part01Mat = new THREE.MeshStandardMaterial({
            name: 'monster_part_01',
            map: maps.accentMap,
            bumpMap: maps.bumpMap,
            bumpScale: 0.032,
            roughness: 0.56,
            metalness: 0.08,
          });
          const part02Mat = new THREE.MeshStandardMaterial({
            name: 'monster_part_02',
            map: maps.fleshMap,
            bumpMap: maps.bumpMap,
            bumpScale: 0.026,
            roughness: 0.72,
            metalness: 0.05,
          });

          group.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.frustumCulled = false;
              if (Array.isArray(mesh.material)) {
                mesh.material = mesh.material.map((mat, idx) =>
                  idx === 0 || /part_01/i.test(mat.name) ? part01Mat : part02Mat,
                );
              } else {
                mesh.material = part02Mat;
              }
            }
          });

          group.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(group);
          const height = Math.max(0.1, box.max.y - box.min.y);
          const scale = MONSTER_TARGET_HEIGHT / height;
          const groundOffsetY = -box.min.y * scale;

          resolve({
            scene: group,
            scale,
            groundOffsetY,
          });
        },
        undefined,
        () => {
          resolve(null);
        },
      );
    });
  }
  return monsterTemplatePromise;
}

function captureMonsterBoneHandle(bone: THREE.Bone): MonsterBoneHandle {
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

function applyBoneCharRotation(
  handle: MonsterBoneHandle | undefined,
  rx: number,
  ry = 0,
  rz = 0,
): void {
  if (!handle) return;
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

/**
 * Clones the Monster_001 FBX skinned rig onto an existing ZombieVisualRig,
 * hiding the procedural fallback mesh while keeping colliders, shadow, and HP bar aligned.
 */
export function attachMonster001ToRig(
  rig: ZombieVisualRig,
  template: Monster001Template,
  isSoftwareGl: boolean,
): void {
  if (rig.monster) return;

  const clone = SkeletonUtils.clone(template.scene) as THREE.Group;
  clone.scale.setScalar(template.scale);
  clone.position.set(0, template.groundOffsetY, 0);

  const wrapper = new THREE.Group();
  wrapper.add(clone);
  // Capture rest bone axes in pure identity character space BEFORE attaching to rotated rig.root
  wrapper.updateMatrixWorld(true);

  const materials: THREE.MeshStandardMaterial[] = [];
  const baseColors: THREE.Color[] = [];
  const boneMap = new Map<string, THREE.Bone>();

  clone.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      boneMap.set(obj.name, obj as THREE.Bone);
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.frustumCulled = false;
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      if (Array.isArray(mesh.material)) {
        const clonedMats = mesh.material.map((m) => (m as THREE.MeshStandardMaterial).clone());
        mesh.material = clonedMats;
        for (const cm of clonedMats) {
          materials.push(cm);
          baseColors.push(cm.color.clone());
        }
      } else if (mesh.material) {
        const cm = (mesh.material as THREE.MeshStandardMaterial).clone();
        mesh.material = cm;
        materials.push(cm);
        baseColors.push(cm.color.clone());
      }
    }
  });

  const grab = (name: string): MonsterBoneHandle | undefined => {
    const b = boneMap.get(name);
    return b ? captureMonsterBoneHandle(b) : undefined;
  };

  const bones = {
    spine02: grab('spine_02'),
    spine03: grab('spine_03'),
    spine04: grab('spine_04'),
    head: grab('head'),
    jaw: grab('jaw'),
    upperArmL: grab('upper_arm_01L'),
    forearmL: grab('forearm_01L'),
    upperArmR: grab('upper_arm_01R'),
    forearmR: grab('forearm_01R'),
    thighL: grab('thigh_01L'),
    shinL: grab('shin_01L'),
    thighR: grab('thigh_01R'),
    shinR: grab('shin_01R'),
  };

  rig.root.add(wrapper);

  // Hide procedural humanoid fallback mesh
  rig.bodyPivot.visible = false;

  // Align raycast colliders & HP bar cleanly to Monster_001's 2.24m frame
  rig.root.add(rig.headCollider);
  rig.headCollider.position.set(0, 1.9, 0.04);
  rig.headCollider.scale.setScalar(1.38);

  rig.bodyCollider.position.set(0, 0.94, 0);
  rig.bodyCollider.scale.set(1.42, 1.28, 1.42);

  rig.hpBarGroup.position.set(0, 2.5, 0);
  rig.shadow.scale.setScalar(1.35);

  rig.monster = {
    wrapper,
    baseY: 0,
    materials,
    baseColors,
    bones,
  };
}

// Shared geometries to keep draw overhead and allocation minimal across waves
let sharedGeos: {
  torso: THREE.BoxGeometry;
  pelvis: THREE.BoxGeometry;
  belt: THREE.BoxGeometry;
  shoulder: THREE.BoxGeometry;
  chestWound: THREE.BoxGeometry;
  head: THREE.BoxGeometry;
  jaw: THREE.BoxGeometry;
  brow: THREE.BoxGeometry;
  eye: THREE.BoxGeometry;
  upperArm: THREE.BoxGeometry;
  forearm: THREE.BoxGeometry;
  hand: THREE.BoxGeometry;
  thigh: THREE.BoxGeometry;
  shin: THREE.BoxGeometry;
  boot: THREE.BoxGeometry;
  headHitbox: THREE.SphereGeometry;
  bodyHitbox: THREE.CylinderGeometry;
  hpBg: THREE.PlaneGeometry;
  hpFill: THREE.PlaneGeometry;
  shadowDisc: THREE.CircleGeometry;
} | null = null;

function getSharedZombieGeos() {
  if (!sharedGeos) {
    sharedGeos = {
      torso: new THREE.BoxGeometry(0.48, 0.56, 0.27),
      pelvis: new THREE.BoxGeometry(0.42, 0.2, 0.24),
      belt: new THREE.BoxGeometry(0.45, 0.06, 0.26),
      shoulder: new THREE.BoxGeometry(0.18, 0.16, 0.22),
      chestWound: new THREE.BoxGeometry(0.24, 0.22, 0.04),
      head: new THREE.BoxGeometry(0.26, 0.27, 0.26),
      jaw: new THREE.BoxGeometry(0.19, 0.09, 0.18),
      brow: new THREE.BoxGeometry(0.27, 0.06, 0.06),
      eye: new THREE.BoxGeometry(0.055, 0.032, 0.03),
      upperArm: new THREE.BoxGeometry(0.13, 0.34, 0.13),
      forearm: new THREE.BoxGeometry(0.11, 0.32, 0.11),
      hand: new THREE.BoxGeometry(0.1, 0.11, 0.08),
      thigh: new THREE.BoxGeometry(0.16, 0.42, 0.17),
      shin: new THREE.BoxGeometry(0.13, 0.4, 0.14),
      boot: new THREE.BoxGeometry(0.15, 0.11, 0.26),
      headHitbox: new THREE.SphereGeometry(0.24, 8, 8),
      bodyHitbox: new THREE.CylinderGeometry(0.36, 0.34, 1.32, 8),
      hpBg: new THREE.PlaneGeometry(0.68, 0.075),
      hpFill: new THREE.PlaneGeometry(0.64, 0.045),
      shadowDisc: new THREE.CircleGeometry(0.56, 16),
    };
  }
  return sharedGeos;
}

/**
 * Builds an articulated 12+ part humanoid zombie rig pivoted at ground center (y=0).
 */
export function createZombieRig(
  zombieId: string,
  archetype: ZombieArchetype,
  shadowTex: THREE.Texture,
): ZombieVisualRig {
  const g = getSharedZombieGeos();
  const pal = ARCHETYPE_PALETTES[archetype];
  const spec = ZOMBIE_SPECS[archetype];

  const skinMat = new THREE.MeshStandardMaterial({
    color: pal.skin,
    roughness: 0.84,
    metalness: 0.04,
  });
  const baseSkinColor = new THREE.Color(pal.skin);

  const shirtMat = new THREE.MeshStandardMaterial({
    color: pal.shirt,
    roughness: 0.9,
    metalness: 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pal.pants,
    roughness: 0.88,
    metalness: 0.05,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1a1817,
    roughness: 0.62,
    metalness: 0.25,
  });
  const bloodMat = new THREE.MeshStandardMaterial({
    color: pal.blood,
    roughness: 0.32,
    metalness: 0.18,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: pal.eye,
    emissive: pal.eye,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x4b535e,
    roughness: 0.42,
    metalness: 0.72,
  });

  const root = new THREE.Group();
  root.scale.setScalar(spec.scale);

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    g.shadowDisc,
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Body hip pivot (sits at hip height 0.88m)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.88;
  root.add(bodyPivot);

  const pelvis = new THREE.Mesh(g.pelvis, pantsMat);
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  const belt = new THREE.Mesh(g.belt, bootMat);
  belt.position.y = 0.08;
  bodyPivot.add(belt);

  // Upper Torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.11;
  bodyPivot.add(torsoPivot);

  const torso = new THREE.Mesh(g.torso, shirtMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoPivot.add(torso);

  // Tattered chest blood stain / rib mark (or tactical armor plate on Brute)
  const chestDetail = new THREE.Mesh(g.chestWound, archetype === 'brute' ? armorMat : bloodMat);
  chestDetail.position.set(0.02, 0.31, 0.135);
  torsoPivot.add(chestDetail);

  if (archetype === 'brute') {
    for (const sx of [-0.28, 0.28]) {
      const pauldron = new THREE.Mesh(g.shoulder, armorMat);
      pauldron.position.set(sx, 0.5, 0);
      pauldron.castShadow = true;
      torsoPivot.add(pauldron);
    }
  }

  // Head & Neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.59, 0.03);
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(g.head, skinMat);
  head.position.y = 0.14;
  head.castShadow = true;
  headPivot.add(head);

  const jaw = new THREE.Mesh(g.jaw, skinMat);
  jaw.position.set(0, 0.02, 0.045);
  jaw.rotation.x = 0.16;
  headPivot.add(jaw);

  const brow = new THREE.Mesh(g.brow, skinMat);
  brow.position.set(0, 0.2, 0.125);
  headPivot.add(brow);

  const leftEye = new THREE.Mesh(g.eye, eyeMat);
  leftEye.position.set(-0.062, 0.155, 0.132);
  headPivot.add(leftEye);

  const rightEye = new THREE.Mesh(g.eye, eyeMat);
  rightEye.position.set(0.062, 0.155, 0.132);
  headPivot.add(rightEye);

  // Left Arm (upper + elbow + forearm + hand)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 0.49, 0.02);
  torsoPivot.add(leftArmPivot);

  const lUpper = new THREE.Mesh(g.upperArm, shirtMat);
  lUpper.position.y = -0.15;
  lUpper.castShadow = true;
  leftArmPivot.add(lUpper);

  const leftForearmPivot = new THREE.Group();
  leftForearmPivot.position.y = -0.3;
  leftArmPivot.add(leftForearmPivot);

  const lFore = new THREE.Mesh(g.forearm, skinMat);
  lFore.position.y = -0.15;
  lFore.castShadow = true;
  leftForearmPivot.add(lFore);

  const lHand = new THREE.Mesh(g.hand, bloodMat);
  lHand.position.y = -0.33;
  leftForearmPivot.add(lHand);

  // Right Arm
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 0.49, 0.02);
  torsoPivot.add(rightArmPivot);

  const rUpper = new THREE.Mesh(g.upperArm, shirtMat);
  rUpper.position.y = -0.15;
  rUpper.castShadow = true;
  rightArmPivot.add(rUpper);

  const rightForearmPivot = new THREE.Group();
  rightForearmPivot.position.y = -0.3;
  rightArmPivot.add(rightForearmPivot);

  const rFore = new THREE.Mesh(g.forearm, skinMat);
  rFore.position.y = -0.15;
  rFore.castShadow = true;
  rightForearmPivot.add(rFore);

  const rHand = new THREE.Mesh(g.hand, bloodMat);
  rHand.position.y = -0.33;
  rightForearmPivot.add(rHand);

  // Left Leg (thigh + knee + shin + boot)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.13, -0.04, 0);
  bodyPivot.add(leftLegPivot);

  const lThigh = new THREE.Mesh(g.thigh, pantsMat);
  lThigh.position.y = -0.2;
  lThigh.castShadow = true;
  leftLegPivot.add(lThigh);

  const leftShinPivot = new THREE.Group();
  leftShinPivot.position.y = -0.4;
  leftLegPivot.add(leftShinPivot);

  const lShin = new THREE.Mesh(g.shin, pantsMat);
  lShin.position.y = -0.2;
  lShin.castShadow = true;
  leftShinPivot.add(lShin);

  const lBoot = new THREE.Mesh(g.boot, bootMat);
  lBoot.position.set(0, -0.41, 0.05);
  leftShinPivot.add(lBoot);

  // Right Leg
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.13, -0.04, 0);
  bodyPivot.add(rightLegPivot);

  const rThigh = new THREE.Mesh(g.thigh, pantsMat);
  rThigh.position.y = -0.2;
  rThigh.castShadow = true;
  rightLegPivot.add(rThigh);

  const rightShinPivot = new THREE.Group();
  rightShinPivot.position.y = -0.4;
  rightLegPivot.add(rightShinPivot);

  const rShin = new THREE.Mesh(g.shin, pantsMat);
  rShin.position.y = -0.2;
  rShin.castShadow = true;
  rightShinPivot.add(rShin);

  const rBoot = new THREE.Mesh(g.boot, bootMat);
  rBoot.position.set(0, -0.41, 0.05);
  rightShinPivot.add(rBoot);

  // Dedicated invisible raycast colliders (head vs body for accurate 2x headshots)
  const invisibleMat = new THREE.MeshBasicMaterial({ visible: false });
  const headCollider = new THREE.Mesh(g.headHitbox, invisibleMat);
  headCollider.position.set(0, 0.14, 0.02);
  headCollider.userData = { zombieId, hitZone: 'head' };
  headPivot.add(headCollider);

  const bodyCollider = new THREE.Mesh(g.bodyHitbox, invisibleMat);
  bodyCollider.position.set(0, 0.72, 0);
  bodyCollider.userData = { zombieId, hitZone: 'body' };
  root.add(bodyCollider);

  // Compact diegetic HP bar (shown only while damaged)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.08, 0);
  hpBarGroup.visible = false;
  root.add(hpBarGroup);

  const hpBg = new THREE.Mesh(
    g.hpBg,
    new THREE.MeshBasicMaterial({ color: 0x0d1016, transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
  );
  hpBarGroup.add(hpBg);

  const hpBarFill = new THREE.Mesh(
    g.hpFill,
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
  );
  hpBarFill.position.z = 0.005;
  hpBarGroup.add(hpBarFill);

  return {
    root,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftArmPivot,
    leftForearmPivot,
    rightArmPivot,
    rightForearmPivot,
    leftLegPivot,
    leftShinPivot,
    rightLegPivot,
    rightShinPivot,
    headCollider,
    bodyCollider,
    hpBarGroup,
    hpBarFill,
    skinMat,
    baseSkinColor,
    shadow,
  };
}

/**
 * Animates a zombie rig with realistic shambling/running gait, knee/elbow bending,
 * outstretched grabbing arms, melee lunge slash, hit-flinch snap, and death collapse.
 */
export function animateZombieRig(
  rig: ZombieVisualRig,
  logic: ZombieLogicState,
  cameraPos: THREE.Vector3,
): void {
  rig.root.position.set(logic.x, 0, logic.z);
  rig.root.rotation.y = logic.yaw;

  // Dedicated skeletal animation path when Monster_001.fbx is attached
  if (rig.monster) {
    const m = rig.monster;

    // Hit flash red emissive tint across Monster_001 materials
    for (let i = 0; i < m.materials.length; i++) {
      const mat = m.materials[i];
      if (logic.hitFlashTimer > 0) {
        mat.color.setHex(0xe05858);
        mat.emissive.setHex(0x6b1212);
      } else {
        mat.color.copy(m.baseColors[i]);
        mat.emissive.setHex(0x000000);
      }
    }

    // Death collapse for Monster_001
    if (logic.dead) {
      rig.hpBarGroup.visible = false;
      const t = Math.min(1, logic.deathTimer / 0.62);
      const ease = 1 - (1 - t) * (1 - t);
      m.wrapper.position.y = m.baseY + ease * 0.22;
      m.wrapper.rotation.x = -ease * (Math.PI * 0.48);
      m.wrapper.rotation.z = ease * 0.14;
      applyBoneCharRotation(m.bones.spine02, -0.18 * ease);
      applyBoneCharRotation(m.bones.spine03, -0.14 * ease);
      applyBoneCharRotation(m.bones.head, -0.25 * ease);
      applyBoneCharRotation(m.bones.jaw, 0.35 * ease);
      applyBoneCharRotation(m.bones.upperArmL, -0.4 * ease, 0, 0.22 * ease);
      applyBoneCharRotation(m.bones.upperArmR, -0.35 * ease, 0, -0.24 * ease);
      applyBoneCharRotation(m.bones.thighL, 0.15 * ease);
      applyBoneCharRotation(m.bones.thighR, -0.12 * ease);
      rig.shadow.scale.setScalar(1.35 + ease * 0.55);
      return;
    }

    // Living heavy beast stalking gait, forward-clawing lunge, snarling jaw, and gunshot flinch
    const p = logic.walkPhase;
    const flinchAmt = logic.flinchTimer > 0 ? Math.sin((logic.flinchTimer / 0.25) * Math.PI) : 0;
    const attackT = logic.attackAnimTimer > 0 ? logic.attackAnimTimer / 0.45 : 0;
    const lungeCurve = attackT > 0 ? Math.sin(attackT * Math.PI) : 0;

    // Heavy body bob & lumbering sway
    m.wrapper.position.y = m.baseY + Math.abs(Math.sin(p)) * 0.065;
    m.wrapper.rotation.x = 0.04 + lungeCurve * 0.14 - flinchAmt * 0.12;
    m.wrapper.rotation.z = Math.sin(p) * 0.075;

    // Legs: alternating stride (-X swings leg forward toward +Z, +X swings backward)
    const stride = 0.44;
    const leftLegRx = -Math.sin(p) * stride;
    const rightLegRx = Math.sin(p) * stride;
    applyBoneCharRotation(m.bones.thighL, leftLegRx);
    applyBoneCharRotation(m.bones.thighR, rightLegRx);
    applyBoneCharRotation(m.bones.shinL, Math.max(0, Math.cos(p) * 0.52));
    applyBoneCharRotation(m.bones.shinR, Math.max(0, Math.cos(p + Math.PI) * 0.52));

    // Spine hunch, twist & flinch recoil
    const spinePitch = 0.1 + lungeCurve * 0.16 - flinchAmt * 0.22;
    const spineTwist = Math.cos(p) * 0.1;
    applyBoneCharRotation(m.bones.spine02, spinePitch * 0.5, spineTwist * 0.5);
    applyBoneCharRotation(m.bones.spine03, spinePitch * 0.65, spineTwist * 0.6);
    applyBoneCharRotation(m.bones.spine04, spinePitch * 0.55, spineTwist * 0.4);

    // Head stare + aggressive snarling jaw
    applyBoneCharRotation(
      m.bones.head,
      -0.08 - flinchAmt * 0.3 + lungeCurve * 0.12,
      Math.sin(p * 0.5) * 0.12,
      Math.sin(p * 0.5) * 0.1,
    );
    const jawOpen = 0.14 + Math.abs(Math.sin(p * 1.5)) * 0.18 + lungeCurve * 0.42 + flinchAmt * 0.25;
    applyBoneCharRotation(m.bones.jaw, jawOpen);

    // Arms: bring bulky A-pose arms forward into menacing clawing reach + ferocious swipe on attack
    const armSwing = Math.sin(p) * 0.28;
    if (lungeCurve > 0.01) {
      const swipe = Math.sin(attackT * Math.PI * 1.35);
      applyBoneCharRotation(m.bones.upperArmL, -0.65 - swipe * 0.65, 0.15, -0.25);
      applyBoneCharRotation(m.bones.upperArmR, -0.7 - swipe * 0.72, -0.15, 0.25);
      applyBoneCharRotation(m.bones.forearmL, -0.48 - swipe * 0.25);
      applyBoneCharRotation(m.bones.forearmR, -0.52 - swipe * 0.25);
    } else {
      applyBoneCharRotation(
        m.bones.upperArmL,
        -0.48 + armSwing - flinchAmt * 0.3,
        0.08,
        -0.22,
      );
      applyBoneCharRotation(
        m.bones.upperArmR,
        -0.48 - armSwing - flinchAmt * 0.28,
        -0.08,
        0.22,
      );
      applyBoneCharRotation(m.bones.forearmL, -0.34 + Math.sin(p) * 0.12);
      applyBoneCharRotation(m.bones.forearmR, -0.34 - Math.sin(p) * 0.12);
    }

    // Update diegetic HP bar (positioned cleanly above Monster_001's 2.24m head)
    if (logic.hp < logic.maxHp && logic.hp > 0) {
      rig.hpBarGroup.visible = true;
      const ratio = Math.max(0.02, logic.hp / logic.maxHp);
      rig.hpBarFill.scale.x = ratio;
      rig.hpBarFill.position.x = -(1 - ratio) * 0.32;
      rig.hpBarGroup.lookAt(cameraPos.x, rig.root.position.y + 2.5, cameraPos.z);
    } else {
      rig.hpBarGroup.visible = false;
    }
    return;
  }

  // Hit flash material tint
  if (logic.hitFlashTimer > 0) {
    rig.skinMat.color.setHex(0xd94848);
    rig.skinMat.emissive.setHex(0x4a0f0f);
  } else {
    rig.skinMat.color.copy(rig.baseSkinColor);
    rig.skinMat.emissive.setHex(0x000000);
  }

  // Death collapse animation (dramatic backward/forward slump to ground)
  if (logic.dead) {
    rig.hpBarGroup.visible = false;
    const t = Math.min(1, logic.deathTimer / 0.55);
    const ease = 1 - (1 - t) * (1 - t); // quad ease-out fall
    rig.bodyPivot.position.y = 0.88 - ease * 0.72;
    rig.bodyPivot.rotation.x = -ease * (Math.PI * 0.48);
    rig.bodyPivot.rotation.z = ease * 0.18;
    rig.torsoPivot.rotation.x = 0.12;
    rig.headPivot.rotation.x = -0.3 * ease;
    rig.leftArmPivot.rotation.x = -0.45 * (1 - ease) - 0.9 * ease;
    rig.rightArmPivot.rotation.x = -0.6 * (1 - ease) - 0.75 * ease;
    rig.leftArmPivot.rotation.z = -0.35 * ease;
    rig.rightArmPivot.rotation.z = 0.42 * ease;
    rig.leftLegPivot.rotation.x = 0.12 * ease;
    rig.rightLegPivot.rotation.x = -0.18 * ease;
    rig.shadow.scale.setScalar(1 + ease * 0.45);
    return;
  }

  // Living gait + attack lunge + hit flinch
  const p = logic.walkPhase;
  const isRunner = logic.archetype === 'runner';
  const strideAmp = isRunner ? 0.72 : logic.archetype === 'brute' ? 0.44 : 0.56;
  const swayAmp = isRunner ? 0.08 : 0.14;

  // Hip vertical bounce & shambling side roll
  const bounce = Math.abs(Math.sin(p)) * (isRunner ? 0.08 : 0.05);
  rig.bodyPivot.position.y = 0.88 + bounce;
  rig.bodyPivot.rotation.x = 0;
  rig.bodyPivot.rotation.z = Math.sin(p) * swayAmp;

  // Leg swing + knee flexion
  const leftSwing = Math.sin(p) * strideAmp;
  const rightSwing = Math.sin(p + Math.PI) * strideAmp;
  rig.leftLegPivot.rotation.x = leftSwing;
  rig.rightLegPivot.rotation.x = rightSwing;
  rig.leftShinPivot.rotation.x = Math.max(0, -Math.cos(p) * 0.65);
  rig.rightShinPivot.rotation.x = Math.max(0, -Math.cos(p + Math.PI) * 0.65);

  // Torso forward hunch + hit-flinch snap back
  const flinchAmt = logic.flinchTimer > 0 ? Math.sin((logic.flinchTimer / 0.25) * Math.PI) : 0;
  const attackT = logic.attackAnimTimer > 0 ? logic.attackAnimTimer / 0.45 : 0;
  const lungeCurve = attackT > 0 ? Math.sin(attackT * Math.PI) : 0;

  const baseLean = isRunner ? 0.28 : 0.18;
  rig.torsoPivot.rotation.x = baseLean - flinchAmt * 0.42 + lungeCurve * 0.34;
  rig.torsoPivot.rotation.y = Math.cos(p) * 0.12;

  // Head twitch / stagger
  rig.headPivot.rotation.z = Math.sin(p * 0.5) * 0.16 + flinchAmt * 0.25;
  rig.headPivot.rotation.x = -0.1 - flinchAmt * 0.38;

  // Outstretched zombie arms + slashing lunge when attacking
  const armReach = isRunner ? -1.32 : -1.18;
  if (lungeCurve > 0.01) {
    // Double-arm windup & downward claw strike
    const slash = Math.sin(attackT * Math.PI * 1.4);
    rig.leftArmPivot.rotation.x = armReach - 0.65 * slash;
    rig.rightArmPivot.rotation.x = armReach - 0.8 * slash;
    rig.leftForearmPivot.rotation.x = -0.45;
    rig.rightForearmPivot.rotation.x = -0.5;
  } else {
    rig.leftArmPivot.rotation.x = armReach + Math.sin(p + 0.4) * 0.22 - flinchAmt * 0.4;
    rig.rightArmPivot.rotation.x = armReach + Math.sin(p + Math.PI + 0.4) * 0.22 - flinchAmt * 0.35;
    rig.leftForearmPivot.rotation.x = -0.28 + Math.sin(p) * 0.1;
    rig.rightForearmPivot.rotation.x = -0.28 + Math.cos(p) * 0.1;
  }
  rig.leftArmPivot.rotation.z = -0.1;
  rig.rightArmPivot.rotation.z = 0.1;

  // Update diegetic HP bar (only when damaged)
  if (logic.hp < logic.maxHp && logic.hp > 0) {
    rig.hpBarGroup.visible = true;
    const ratio = Math.max(0.02, logic.hp / logic.maxHp);
    rig.hpBarFill.scale.x = ratio;
    rig.hpBarFill.position.x = -(1 - ratio) * 0.32;
    rig.hpBarGroup.lookAt(cameraPos.x, rig.root.position.y + 2.08, cameraPos.z);
  } else {
    rig.hpBarGroup.visible = false;
  }
}

/**
 * Builds a composite 5-part 3D pickup crate (HP Medkit or Ammo Box) with glowing floor beacon ring.
 */
export function createPickupVisual(type: DropType): {
  group: THREE.Group;
  cratePivot: THREE.Group;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();
  const cratePivot = new THREE.Group();
  cratePivot.position.y = 0.42;
  group.add(cratePivot);

  if (type === 'hp') {
    // White tactical medkit case + glowing emerald/red cross + dark latches
    const caseMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.38,
      metalness: 0.15,
    });
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.85,
      roughness: 0.3,
      metalness: 0.1,
    });
    const latchMat = new THREE.MeshStandardMaterial({
      color: 0x272a30,
      roughness: 0.45,
      metalness: 0.7,
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.36), caseMat);
    box.castShadow = true;
    cratePivot.add(box);

    // Cross on top & front/back
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.08), crossMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.24), crossMat);
    cratePivot.add(crossH, crossV);

    const frontH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.38), crossMat);
    const frontV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.38), crossMat);
    cratePivot.add(frontH, frontV);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.05), latchMat);
    handle.position.y = 0.19;
    cratePivot.add(handle);
  } else {
    // Olive tactical military ammo crate + amber stripe + brass clasps
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0x3f4a36,
      roughness: 0.65,
      metalness: 0.32,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      roughness: 0.35,
      metalness: 0.2,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x26292e,
      roughness: 0.35,
      metalness: 0.82,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.32), crateMat);
    body.castShadow = true;
    cratePivot.add(body);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.35), metalMat);
    lid.position.y = 0.15;
    cratePivot.add(lid);

    const band = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.34), stripeMat);
    band.position.y = -0.02;
    cratePivot.add(band);

    for (const cx of [-0.15, 0.15]) {
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.36), stripeMat);
      clasp.position.set(cx, 0.09, 0);
      cratePivot.add(clasp);
    }
  }

  // Glowing ground ring beacon so player immediately spots dropped HP/Ammo
  const ringColor = type === 'hp' ? 0x10b981 : 0xf59e0b;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.56, 24),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  return { group, cratePivot, ring };
}

/**
 * Procedural starburst muzzle flash texture & plane mesh for realistic gunfire.
 */
export function createMuzzleFlashMesh(): THREE.Mesh {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  // Radial core glow
  const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
  grad.addColorStop(0, 'rgba(255, 255, 235, 1)');
  grad.addColorStop(0.24, 'rgba(255, 210, 110, 0.92)');
  grad.addColorStop(0.55, 'rgba(255, 120, 30, 0.42)');
  grad.addColorStop(1, 'rgba(255, 70, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Sharp muzzle spikes
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    const spikeGrad = ctx.createLinearGradient(0, 0, c * 0.92, 0);
    spikeGrad.addColorStop(0, 'rgba(255, 248, 210, 0.95)');
    spikeGrad.addColorStop(0.6, 'rgba(255, 155, 45, 0.45)');
    spikeGrad.addColorStop(1, 'rgba(255, 90, 0, 0)');
    ctx.fillStyle = spikeGrad;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(c * 0.92, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), mat);
  mesh.visible = false;
  return mesh;
}
