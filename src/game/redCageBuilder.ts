import * as THREE from 'three';
import {
  DUEL_BLUE_SPAWN,
  DUEL_CAGE_HALF_SIZE,
  DUEL_RED_SPAWN,
} from './fpsRules';

export interface DuelRedCagesRig {
  root: THREE.Group;
  wallsGroup: THREE.Group;
  wallMats: THREE.MeshBasicMaterial[];
  barMats: THREE.MeshBasicMaterial[];
  openProgress: number; // 0 = locked closed, 1 = fully opened/dropped
  lastCageOpen: boolean;
  transitionStartSec: number;
}

function buildSingleRedCage(
  cx: number,
  cz: number,
  half: number,
  wallMats: THREE.MeshBasicMaterial[],
  barMats: THREE.MeshBasicMaterial[],
  wallsParent: THREE.Group,
  pylonsParent: THREE.Group,
): void {
  const height = 3.6;
  const full = half * 2;

  const pylonGeo = new THREE.BoxGeometry(0.18, height + 0.25, 0.18);
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x26090b,
    emissive: 0x991b1b,
    emissiveIntensity: 0.75,
    roughness: 0.35,
    metalness: 0.65,
  });

  const corners: ReadonlyArray<readonly [number, number]> = [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ];

  for (const [dx, dz] of corners) {
    const pylon = new THREE.Mesh(pylonGeo, pylonMat);
    pylon.position.set(cx + dx, (height + 0.25) / 2, cz + dz);
    pylonsParent.add(pylon);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
    );
    beacon.position.set(cx + dx, height + 0.3, cz + dz);
    pylonsParent.add(beacon);
  }

  // Glowing floor perimeter ring (always visible so player sees cage zone!)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.85,
  });
  const borderThickness = 0.12;
  const northFloor = new THREE.Mesh(new THREE.BoxGeometry(full, 0.04, borderThickness), ringMat);
  northFloor.position.set(cx, 0.03, cz - half);
  pylonsParent.add(northFloor);
  const southFloor = new THREE.Mesh(new THREE.BoxGeometry(full, 0.04, borderThickness), ringMat);
  southFloor.position.set(cx, 0.03, cz + half);
  pylonsParent.add(southFloor);
  const westFloor = new THREE.Mesh(new THREE.BoxGeometry(borderThickness, 0.04, full), ringMat);
  westFloor.position.set(cx - half, 0.03, cz);
  pylonsParent.add(westFloor);
  const eastFloor = new THREE.Mesh(new THREE.BoxGeometry(borderThickness, 0.04, full), ringMat);
  eastFloor.position.set(cx + half, 0.03, cz);
  pylonsParent.add(eastFloor);

  // Translucent Glowing Red Energy Walls + Horizontal Laser Bars (retract smoothly when cage opens!)
  const wallMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  wallMats.push(wallMat);

  const barMat = new THREE.MeshBasicMaterial({
    color: 0xff3b3b,
    transparent: true,
    opacity: 0.92,
  });
  barMats.push(barMat);

  const wallGeoFB = new THREE.PlaneGeometry(full, height);
  const wallGeoLR = new THREE.PlaneGeometry(full, height);

  const frontWall = new THREE.Mesh(wallGeoFB, wallMat);
  frontWall.position.set(cx, height / 2, cz - half);
  wallsParent.add(frontWall);

  const backWall = new THREE.Mesh(wallGeoFB, wallMat);
  backWall.position.set(cx, height / 2, cz + half);
  wallsParent.add(backWall);

  const leftWall = new THREE.Mesh(wallGeoLR, wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(cx - half, height / 2, cz);
  wallsParent.add(leftWall);

  const rightWall = new THREE.Mesh(wallGeoLR, wallMat);
  rightWall.rotation.y = Math.PI / 2;
  rightWall.position.set(cx + half, height / 2, cz);
  wallsParent.add(rightWall);

  // Horizontal red laser cage bars (5 tiers)
  const barH = 0.055;
  const barGeoFB = new THREE.BoxGeometry(full, barH, barH);
  const barGeoLR = new THREE.BoxGeometry(barH, barH, full);
  for (let tier = 0; tier < 5; tier++) {
    const y = 0.55 + tier * 0.72;
    const bN = new THREE.Mesh(barGeoFB, barMat);
    bN.position.set(cx, y, cz - half);
    wallsParent.add(bN);

    const bS = new THREE.Mesh(barGeoFB, barMat);
    bS.position.set(cx, y, cz + half);
    wallsParent.add(bS);

    const bW = new THREE.Mesh(barGeoLR, barMat);
    bW.position.set(cx - half, y, cz);
    wallsParent.add(bW);

    const bE = new THREE.Mesh(barGeoLR, barMat);
    bE.position.set(cx + half, y, cz);
    wallsParent.add(bE);
  }
}

export function createDuelRedCagesRig(): DuelRedCagesRig {
  const root = new THREE.Group();
  root.visible = false;

  const pylonsGroup = new THREE.Group();
  const wallsGroup = new THREE.Group();
  root.add(pylonsGroup);
  root.add(wallsGroup);

  const wallMats: THREE.MeshBasicMaterial[] = [];
  const barMats: THREE.MeshBasicMaterial[] = [];

  buildSingleRedCage(
    DUEL_RED_SPAWN.x,
    DUEL_RED_SPAWN.z,
    DUEL_CAGE_HALF_SIZE,
    wallMats,
    barMats,
    wallsGroup,
    pylonsGroup,
  );
  buildSingleRedCage(
    DUEL_BLUE_SPAWN.x,
    DUEL_BLUE_SPAWN.z,
    DUEL_CAGE_HALF_SIZE,
    wallMats,
    barMats,
    wallsGroup,
    pylonsGroup,
  );

  return {
    root,
    wallsGroup,
    wallMats,
    barMats,
    openProgress: 0,
    lastCageOpen: false,
    transitionStartSec: 0,
  };
}

export function updateDuelRedCagesRig(
  rig: DuelRedCagesRig,
  active: boolean,
  cageOpen: boolean,
  elapsedSec: number,
  _dt: number,
): void {
  rig.root.visible = active;
  if (!active) return;

  if (rig.lastCageOpen !== cageOpen) {
    rig.lastCageOpen = cageOpen;
    rig.transitionStartSec = elapsedSec;
  }

  const transitionDuration = cageOpen ? 0.28 : 0.16;
  const t = Math.max(0, Math.min(1, (elapsedSec - rig.transitionStartSec) / transitionDuration));
  rig.openProgress = cageOpen ? t : 1 - t;

  // Smoothly drop laser bars & glass walls into the floor and fade out when opened!
  const closedFactor = 1 - rig.openProgress;
  rig.wallsGroup.visible = closedFactor > 0.01;
  rig.wallsGroup.position.y = -rig.openProgress * 3.85;

  const pulse = 0.85 + Math.sin(elapsedSec * 7.5) * 0.15;
  for (const m of rig.wallMats) {
    m.opacity = 0.28 * closedFactor * pulse;
  }
  for (const m of rig.barMats) {
    m.opacity = 0.94 * closedFactor * pulse;
  }
}
