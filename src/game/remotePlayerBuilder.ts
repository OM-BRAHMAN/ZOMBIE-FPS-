import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getEmotePreset, getOutfitPreset, type EmoteId, type LobbyCharacterId, type OutfitId } from './fpsRules';
import type { RemotePlayerState, TeamId } from './multiplayerClient';

export interface RemoteSoldierRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  fallbackVisual: THREE.Group;
  modelMount: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  gunPivot: THREE.Group;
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
  lastHpDrawn: number;
  lastNameDrawn: string;
  outfitId: OutfitId;
  characterId: LobbyCharacterId;
}

const _remoteGltfLoader = new GLTFLoader();
let _cachedSoldierScene: THREE.Group | null = null;
let _soldierLoadPromise: Promise<THREE.Group | null> | null = null;

function loadSharedSoldierTemplate(): Promise<THREE.Group | null> {
  if (_cachedSoldierScene) return Promise.resolve(_cachedSoldierScene);
  if (_soldierLoadPromise) return _soldierLoadPromise;
  _soldierLoadPromise = new Promise((resolve) => {
    _remoteGltfLoader.load(
      '/assets/models/characters/3rd_person_model.glb',
      (gltf) => {
        _cachedSoldierScene = gltf.scene;
        resolve(_cachedSoldierScene);
      },
      undefined,
      () => {
        resolve(null);
      },
    );
  });
  return _soldierLoadPromise;
}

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

  // Dark translucent tactical frame
  ctx.fillStyle = 'rgba(10, 14, 20, 0.82)';
  ctx.fillRect(8, 6, canvas.width - 16, 60);
  ctx.strokeStyle = team === 'red' ? '#f87171' : '#60a5fa';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 6, canvas.width - 16, 60);

  // Player name + lobby outfit tag
  ctx.font = '700 20px Chakra Petch, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team === 'red' ? '#fecaca' : '#bfdbfe';
  ctx.fillText(name, canvas.width / 2, 23);

  ctx.font = '600 11px JetBrains Mono, monospace';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(outfitName.toUpperCase(), canvas.width / 2, 39);

  // Live HP bar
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

/**
 * Creates a 3D online player avatar wearing the EXACT Lobby Character & Outfit clothes
 * (same uniform, tactical vest, helmet, accent strips, visor, and GLB soldier model synced from Lobby!).
 */
export function createRemoteSoldierRig(
  player: RemotePlayerState,
  shadowTex: THREE.Texture,
  isSoftwareGl = false,
): RemoteSoldierRig {
  const root = new THREE.Group();
  root.position.set(player.x, player.y, player.z);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const outfit = getOutfitPreset(player.outfitId);
  const isDiesel = player.characterId === 'diesel_fbx';
  const teamHex = player.team === 'red' ? 0xef4444 : 0x3b82f6;

  // Fallback / Immediate Synced Lobby-Outfit 3D Soldier Visual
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
    opacity: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc99c7a,
    roughness: 0.76,
    metalness: 0.02,
  });
  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    roughness: 0.35,
    metalness: 0.78,
  });

  const bulkX = isDiesel ? 1.12 : 1.0;

  // Articulated legs wearing Lobby outfit pants
  const legGeo = new THREE.BoxGeometry(0.18 * bulkX, 0.76, 0.2);
  const leftLeg = new THREE.Mesh(legGeo, uniformMat);
  leftLeg.position.set(-0.14 * bulkX, 0.38, 0);
  fallbackVisual.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, uniformMat);
  rightLeg.position.set(0.14 * bulkX, 0.38, 0);
  fallbackVisual.add(rightLeg);

  // Torso + Armored Tactical Vest + Outfit Accent Shoulder Pads
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5 * bulkX, 0.66, 0.28), uniformMat);
  torso.position.set(0, 1.08, 0);
  fallbackVisual.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.54 * bulkX, 0.5, 0.32), armorMat);
  vest.position.set(0, 1.1, 0);
  fallbackVisual.add(vest);

  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46 * bulkX, 0.08, 0.34), accentMat);
  chestStripe.position.set(0, 1.24, 0);
  fallbackVisual.add(chestStripe);

  const leftPad = new THREE.Mesh(new THREE.BoxGeometry(0.15 * bulkX, 0.17, 0.26), accentMat);
  leftPad.position.set(-0.33 * bulkX, 1.32, 0);
  fallbackVisual.add(leftPad);

  const rightPad = new THREE.Mesh(new THREE.BoxGeometry(0.15 * bulkX, 0.17, 0.26), accentMat);
  rightPad.position.set(0.33 * bulkX, 1.32, 0);
  fallbackVisual.add(rightPad);

  // Military Backpack in matching Lobby armor color
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.2), armorMat);
  backpack.position.set(0, 1.12, 0.24);
  fallbackVisual.add(backpack);

  // Head + Lobby Outfit Helmet & Glowing Visor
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

  // Real 3D Lobby Soldier GLB Mount (clones exact Lobby 3D character mesh & applies Lobby Outfit tint!)
  const modelMount = new THREE.Group();
  bodyPivot.add(modelMount);

  if (!isSoftwareGl) {
    void loadSharedSoldierTemplate().then((template) => {
      if (!template) return;
      const clone = template.clone(true);
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const targetH = isDiesel ? 1.84 : 1.78;
      const scale = targetH / Math.max(0.1, size.y);
      clone.scale.setScalar(scale);
      if (isDiesel) clone.scale.x *= 1.07;
      clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      clone.rotation.y = Math.PI; // Soldier faces -Z

      const tintUniform = new THREE.Color(outfit.uniformHex);
      const tintArmor = new THREE.Color(outfit.armorHex);
      const tintAccent = new THREE.Color(outfit.accentHex);

      clone.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const nextMats = mats.map((m) => {
            if (!m) return m;
            const std = m.clone() as THREE.MeshStandardMaterial;
            if (std.color) {
              const nm = `${mesh.name} ${std.name}`.toLowerCase();
              const targetCol = /vest|armor|helmet|pack/.test(nm)
                ? tintArmor
                : /trim|accent|patch|visor/.test(nm)
                  ? tintAccent
                  : tintUniform;
              std.color.lerp(targetCol, 0.58);
            }
            return std;
          });
          mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
        }
      });

      modelMount.add(clone);
      // Swap fallback blocky body out cleanly once high-detail Lobby 3D model is dressed!
      fallbackVisual.visible = false;
    });
  }

  // Forward Weapon & Muzzle Flash
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0.24, 1.18, -0.18);
  bodyPivot.add(gunPivot);

  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.56), gunMat);
  gunBody.position.set(0, 0, -0.22);
  gunPivot.add(gunBody);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd166 }),
  );
  muzzleFlash.position.set(0, 0.02, -0.54);
  muzzleFlash.visible = false;
  gunPivot.add(muzzleFlash);

  // Subtle team foot-ring indicator so friends/opponents stay instantly readable while wearing full Lobby clothes!
  const teamRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.54, 24), teamRingMat);
  teamRing.rotation.x = -Math.PI / 2;
  teamRing.position.y = 0.03;
  root.add(teamRing);

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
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

  // Invisible exact Head & Body hit colliders for PvP raycasting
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
  nameSprite.position.set(0, 2.2, 0);
  root.add(nameSprite);

  // Floating 3D Emote Callout Sprite (Clap 👏, Hey 👋🏻, Salute 🫡, GG 🔥)
  const emoteCanvas = document.createElement('canvas');
  emoteCanvas.width = 256;
  emoteCanvas.height = 76;
  const emoteTex = new THREE.CanvasTexture(emoteCanvas);
  emoteTex.colorSpace = THREE.SRGBColorSpace;
  const emoteSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: emoteTex, transparent: true, depthTest: false }),
  );
  emoteSprite.scale.set(1.5, 0.45, 1);
  emoteSprite.position.set(0, 2.74, 0);
  emoteSprite.visible = false;
  root.add(emoteSprite);

  return {
    root,
    bodyPivot,
    fallbackVisual,
    modelMount,
    leftLeg,
    rightLeg,
    gunPivot,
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
    lastHpDrawn: player.hp,
    lastNameDrawn: player.name,
    outfitId: player.outfitId,
    characterId: player.characterId,
  };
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

  const prevX = rig.root.position.x;
  const prevZ = rig.root.position.z;
  const lerpAlpha = 1 - Math.exp(-14 * dt);

  rig.root.position.x += (target.x - rig.root.position.x) * lerpAlpha;
  rig.root.position.y += (target.y - rig.root.position.y) * lerpAlpha;
  rig.root.position.z += (target.z - rig.root.position.z) * lerpAlpha;

  let dYaw = target.yaw - rig.root.rotation.y;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  rig.root.rotation.y += dYaw * lerpAlpha;

  const targetScaleY = target.crouch ? 0.74 : 1.0;
  rig.bodyPivot.scale.y += (targetScaleY - rig.bodyPivot.scale.y) * lerpAlpha;
  rig.gunPivot.rotation.x = Math.max(-0.7, Math.min(0.7, target.pitch));

  const moved = Math.hypot(rig.root.position.x - prevX, rig.root.position.z - prevZ);
  if (moved > 0.004) {
    rig.walkPhase += moved * 7.5;
    const swing = Math.sin(rig.walkPhase) * 0.55;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.modelMount.position.y = Math.abs(Math.sin(rig.walkPhase)) * 0.04;
  } else {
    rig.leftLeg.rotation.x *= 0.82;
    rig.rightLeg.rotation.x *= 0.82;
    rig.modelMount.position.y *= 0.85;
  }

  if (rig.muzzleTimer > 0) {
    rig.muzzleTimer = Math.max(0, rig.muzzleTimer - dt);
    rig.muzzleFlash.visible = rig.muzzleTimer > 0;
  }

  // Live 3D Emote Bubble & Character Celebration Motion (Clap 👏 / Hey 👋🏻 / Salute 🫡 / GG 🔥)
  if (rig.emoteTimer > 0 && rig.activeEmote) {
    rig.emoteTimer = Math.max(0, rig.emoteTimer - dt);
    const elapsed = rig.emoteDuration - rig.emoteTimer;
    rig.emoteSprite.visible = rig.emoteTimer > 0;
    rig.emoteSprite.position.y = 2.74 + Math.sin(elapsed * 7.5) * 0.08;
    const pop = Math.min(1, elapsed * 7);
    const scaleBoost = pop * (1 + Math.sin(elapsed * 9) * 0.05);
    rig.emoteSprite.scale.set(1.5 * scaleBoost, 0.45 * scaleBoost, 1);
    if (rig.activeEmote === 'clap') {
      rig.modelMount.position.y = Math.abs(Math.sin(elapsed * Math.PI * 3.8)) * 0.07;
      rig.bodyPivot.rotation.z = Math.sin(elapsed * 6.5) * 0.06;
    } else if (rig.activeEmote === 'hey') {
      rig.bodyPivot.rotation.z = Math.sin(elapsed * 10.5) * 0.09;
    } else {
      rig.modelMount.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.06;
      rig.bodyPivot.rotation.z = 0;
    }
    if (rig.emoteTimer <= 0) {
      rig.activeEmote = null;
      rig.emoteSprite.visible = false;
      rig.bodyPivot.rotation.z = 0;
    }
  } else {
    rig.bodyPivot.rotation.z *= 0.84;
  }

  if (rig.lastHpDrawn !== target.hp || rig.lastNameDrawn !== target.name) {
    rig.lastHpDrawn = target.hp;
    rig.lastNameDrawn = target.name;
    const outfit = getOutfitPreset(target.outfitId);
    drawNameplate(rig.nameCanvas, target.name, target.team, target.hp, target.maxHp, outfit.name);
    rig.nameTex.needsUpdate = true;
  }
}
