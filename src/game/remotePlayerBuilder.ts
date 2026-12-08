import * as THREE from 'three';
import type { RemotePlayerState, TeamId } from './multiplayerClient';

export interface RemoteSoldierRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  gunPivot: THREE.Group;
  muzzleFlash: THREE.Mesh;
  headCollider: THREE.Mesh;
  bodyCollider: THREE.Mesh;
  nameSprite: THREE.Sprite;
  nameCanvas: HTMLCanvasElement;
  nameTex: THREE.CanvasTexture;
  muzzleTimer: number;
  walkPhase: number;
  lastHpDrawn: number;
  lastNameDrawn: string;
}

function drawNameplate(
  canvas: HTMLCanvasElement,
  name: string,
  team: TeamId,
  hp: number,
  maxHp: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Dark translucent pill frame
  ctx.fillStyle = 'rgba(10, 14, 20, 0.78)';
  ctx.fillRect(10, 8, canvas.width - 20, 56);
  ctx.strokeStyle = team === 'red' ? '#f87171' : '#60a5fa';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 8, canvas.width - 20, 56);

  // Player name
  ctx.font = '700 22px Chakra Petch, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team === 'red' ? '#fecaca' : '#bfdbfe';
  ctx.fillText(name, canvas.width / 2, 28);

  // Live HP bar
  const barX = 24;
  const barY = 46;
  const barW = canvas.width - 48;
  const barH = 10;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(barX, barY, barW, barH);
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.fillStyle = team === 'red' ? '#ef4444' : '#3b82f6';
  ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);
}

/**
 * Creates a BGMI-style 3D tactical soldier avatar (Level-3 helmet, tactical vest, backpack,
 * weapon, team accents, contact shadow, nameplate sprite, and exact head/body hitboxes).
 */
export function createRemoteSoldierRig(
  player: RemotePlayerState,
  shadowTex: THREE.Texture,
): RemoteSoldierRig {
  const root = new THREE.Group();
  root.position.set(player.x, player.y, player.z);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const teamHex = player.team === 'red' ? 0xdc2626 : 0x2563eb;
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x2b3036,
    roughness: 0.65,
    metalness: 0.22,
  });
  const uniformMat = new THREE.MeshStandardMaterial({
    color: player.team === 'red' ? 0x4b3532 : 0x2f3c4c,
    roughness: 0.85,
    metalness: 0.06,
  });
  const teamMat = new THREE.MeshStandardMaterial({
    color: teamHex,
    roughness: 0.45,
    metalness: 0.25,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0x20262b,
    roughness: 0.42,
    metalness: 0.48,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc99c7a,
    roughness: 0.78,
    metalness: 0.02,
  });
  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    roughness: 0.35,
    metalness: 0.78,
  });

  // Legs (articulated for stride animation)
  const legGeo = new THREE.BoxGeometry(0.18, 0.76, 0.2);
  const leftLeg = new THREE.Mesh(legGeo, uniformMat);
  leftLeg.position.set(-0.14, 0.38, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, uniformMat);
  rightLeg.position.set(0.14, 0.38, 0);
  bodyPivot.add(rightLeg);

  // Torso + Level-3 Armored Vest + Team Shoulder Strips
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.66, 0.28), uniformMat);
  torso.position.set(0, 1.08, 0);
  bodyPivot.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.5, 0.32), armorMat);
  vest.position.set(0, 1.1, 0);
  bodyPivot.add(vest);

  const leftPad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.26), teamMat);
  leftPad.position.set(-0.32, 1.32, 0);
  bodyPivot.add(leftPad);

  const rightPad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.26), teamMat);
  rightPad.position.set(0.32, 1.32, 0);
  bodyPivot.add(rightPad);

  // BGMI Level-3 Military Backpack on back (+Z in soldier local space; soldier faces -Z)
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.2), armorMat);
  backpack.position.set(0, 1.12, 0.24);
  bodyPivot.add(backpack);

  // Head + Spetsnaz Helmet + Visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), skinMat);
  head.position.set(0, 1.56, 0);
  bodyPivot.add(head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), helmetMat);
  helmet.scale.set(1, 0.92, 1.06);
  helmet.position.set(0, 1.64, 0.01);
  bodyPivot.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), teamMat);
  visor.position.set(0, 1.59, -0.14);
  bodyPivot.add(visor);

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
  const headCollider = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), invisibleMat);
  headCollider.position.set(0, 1.58, 0);
  headCollider.userData = { remotePlayerId: player.id, hitZone: 'head' };
  bodyPivot.add(headCollider);

  const bodyCollider = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.38, 0.52), invisibleMat);
  bodyCollider.position.set(0, 0.72, 0);
  bodyCollider.userData = { remotePlayerId: player.id, hitZone: 'body' };
  bodyPivot.add(bodyCollider);

  // Floating Nameplate + HP Bar Sprite
  const nameCanvas = document.createElement('canvas');
  nameCanvas.width = 256;
  nameCanvas.height = 72;
  drawNameplate(nameCanvas, player.name, player.team, player.hp, player.maxHp);
  const nameTex = new THREE.CanvasTexture(nameCanvas);
  nameTex.colorSpace = THREE.SRGBColorSpace;
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false }),
  );
  nameSprite.scale.set(1.55, 0.44, 1);
  nameSprite.position.set(0, 2.15, 0);
  root.add(nameSprite);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    gunPivot,
    muzzleFlash,
    headCollider,
    bodyCollider,
    nameSprite,
    nameCanvas,
    nameTex,
    muzzleTimer: 0,
    walkPhase: 0,
    lastHpDrawn: player.hp,
    lastNameDrawn: player.name,
  };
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

  // Shortest-angle yaw interpolation
  let dYaw = target.yaw - rig.root.rotation.y;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  rig.root.rotation.y += dYaw * lerpAlpha;

  // Crouch posture compression
  const targetScaleY = target.crouch ? 0.74 : 1.0;
  rig.bodyPivot.scale.y += (targetScaleY - rig.bodyPivot.scale.y) * lerpAlpha;
  rig.gunPivot.rotation.x = Math.max(-0.7, Math.min(0.7, target.pitch));

  // Stride animation proportional to ground movement
  const moved = Math.hypot(rig.root.position.x - prevX, rig.root.position.z - prevZ);
  if (moved > 0.004) {
    rig.walkPhase += moved * 7.5;
    const swing = Math.sin(rig.walkPhase) * 0.55;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
  } else {
    rig.leftLeg.rotation.x *= 0.82;
    rig.rightLeg.rotation.x *= 0.82;
  }

  // Remote muzzle flash countdown
  if (rig.muzzleTimer > 0) {
    rig.muzzleTimer = Math.max(0, rig.muzzleTimer - dt);
    rig.muzzleFlash.visible = rig.muzzleTimer > 0;
  }

  // Redraw nameplate only when HP or name changes (zero per-frame canvas overhead)
  if (rig.lastHpDrawn !== target.hp || rig.lastNameDrawn !== target.name) {
    rig.lastHpDrawn = target.hp;
    rig.lastNameDrawn = target.name;
    drawNameplate(rig.nameCanvas, target.name, target.team, target.hp, target.maxHp);
    rig.nameTex.needsUpdate = true;
  }
}
