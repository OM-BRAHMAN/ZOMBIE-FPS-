import * as THREE from 'three';
import type { BoxObstacle } from './fpsRules';

export interface FoundryArenaData {
  group: THREE.Group;
  obstacles: BoxObstacle[];
  collidableMeshes: THREE.Object3D[];
}

function makeFoundryConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base polished industrial grey concrete
  ctx.fillStyle = '#3b424c';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete aggregate grain & wet sheen streaks
  for (let i = 0; i < 4200; i++) {
    const x = (i * 97) % size;
    const y = (i * 193) % size;
    const v = 50 + ((i * 29) % 28);
    ctx.fillStyle = `rgba(${v},${v + 5},${v + 12},0.22)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Wet puddle reflections (darker smooth patches)
  const puddles: Array<[number, number, number, number]> = [
    [130, 140, 95, 58],
    [370, 320, 110, 68],
    [255, 420, 82, 46],
  ];
  for (const [cx, cy, rx, ry] of puddles) {
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, 'rgba(20, 26, 36, 0.55)');
    grad.addColorStop(0.7, 'rgba(28, 36, 48, 0.25)');
    grad.addColorStop(1, 'rgba(59, 66, 76, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expansion joint grid lines
  ctx.strokeStyle = 'rgba(18, 22, 28, 0.72)';
  ctx.lineWidth = 3;
  for (let p = 0; p <= size; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 14);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function makeCladdingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#47525e';
  ctx.fillRect(0, 0, size, size);

  // Vertical corrugated steel ribs
  for (let x = 0; x < size; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 0, 5, size);
    ctx.fillStyle = 'rgba(12,16,22,0.28)';
    ctx.fillRect(x + 8, 0, 6, size);
  }

  // Horizontal panel seam + yellow industrial hazard trim near bottom
  ctx.fillStyle = 'rgba(15, 20, 28, 0.55)';
  ctx.fillRect(0, size * 0.5, size, 4);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, size - 22, size, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function makeCrateTexture(baseHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal wood/metal slats
  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, y, size, 3);
  }

  // Heavy steel perimeter frame + diagonal brace
  ctx.strokeStyle = '#1e242c';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(size - 16, size - 16);
  ctx.stroke();

  // Lid seam
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(14, size * 0.28, size - 28, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the authentic OpenStrike Foundry Industrial Arena:
 * - Central Foundry Hall (z: -11..11, height 8m) with 4 open skylights casting volumetric sunlight beams
 * - Polished wet-sheen reflective concrete floor inside the hall + outdoor asphalt/alley yards
 * - Overhead steel gantry deck & trusses + glowing high-bay industrial lamps
 * - Corrugated steel cladding walls with tactical Counter-Strike doorway choke points
 * - Steel-framed industrial shipping crates & concrete columns providing clean combat cover
 */
export function buildFoundryArena(
  castShadows: boolean,
  maxAnisotropy = 4,
): FoundryArenaData {
  const group = new THREE.Group();
  group.name = 'openstrike_foundry_arena';
  const obstacles: BoxObstacle[] = [];
  const collidableMeshes: THREE.Object3D[] = [];

  const concreteTex = makeFoundryConcreteTexture(maxAnisotropy);
  const claddingTex = makeCladdingTexture(maxAnisotropy);
  const woodCrateTex = makeCrateTexture('#9a6b3e', maxAnisotropy);
  const oliveCrateTex = makeCrateTexture('#4a5d48', maxAnisotropy);
  const rustContainerTex = makeCrateTexture('#8c3c2b', maxAnisotropy);

  const floorMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    roughness: 0.22, // Polished wet-concrete sheen matching OpenStrike Foundry
    metalness: 0.24,
  });

  const yardMat = new THREE.MeshStandardMaterial({
    color: 0x373e47,
    roughness: 0.84,
    metalness: 0.08,
  });

  const claddingMat = new THREE.MeshStandardMaterial({
    map: claddingTex,
    roughness: 0.56,
    metalness: 0.42,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e252e,
    roughness: 0.38,
    metalness: 0.78,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x1b212a,
    roughness: 0.72,
    metalness: 0.35,
  });

  const redTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.3,
    roughness: 0.45,
    metalness: 0.35,
  });

  const blueTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.3,
    roughness: 0.45,
    metalness: 0.35,
  });

  const woodCrateMat = new THREE.MeshStandardMaterial({
    map: woodCrateTex,
    roughness: 0.72,
    metalness: 0.14,
  });

  const oliveCrateMat = new THREE.MeshStandardMaterial({
    map: oliveCrateTex,
    roughness: 0.65,
    metalness: 0.22,
  });

  const rustCrateMat = new THREE.MeshStandardMaterial({
    map: rustContainerTex,
    roughness: 0.58,
    metalness: 0.38,
  });

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const sunShaftMat = new THREE.MeshBasicMaterial({
    color: 0xfff4d6,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const addBox = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    mat: THREE.Material,
    solid = true,
  ) => {
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    const d = Math.abs(z1 - z0);
    const cx = (x0 + x1) * 0.5;
    const cy = (y0 + y1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = castShadows && y1 <= 8.5;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (solid) {
      collidableMeshes.push(mesh);
      // Ground-level obstacle AABB (only if it blocks standing players: y0 < 2.2 && y1 > 0.2)
      if (y0 < 2.2 && y1 > 0.2) {
        obstacles.push({
          minX: Math.min(x0, x1),
          maxX: Math.max(x0, x1),
          minZ: Math.min(z0, z1),
          maxZ: Math.max(z0, z1),
        });
      }
    }
    return mesh;
  };

  // 1. Ground planes (Polished wet concrete Foundry Hall + North/South outdoor asphalt yards)
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(52, 26), floorMat);
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.position.set(0, 0, 0);
  hallFloor.receiveShadow = true;
  group.add(hallFloor);
  collidableMeshes.push(hallFloor);

  const northYard = new THREE.Mesh(new THREE.PlaneGeometry(52, 28), yardMat);
  northYard.rotation.x = -Math.PI / 2;
  northYard.position.set(0, -0.01, -26);
  northYard.receiveShadow = true;
  group.add(northYard);
  collidableMeshes.push(northYard);

  const southAlley = new THREE.Mesh(new THREE.PlaneGeometry(52, 28), yardMat);
  southAlley.rotation.x = -Math.PI / 2;
  southAlley.position.set(0, -0.01, 26);
  southAlley.receiveShadow = true;
  group.add(southAlley);
  collidableMeshes.push(southAlley);

  // 2. Outer industrial compound perimeter walls (matches arena bounds x: ±24.5, z: ±39.5)
  addBox(-25.5, 0, -40, -24.5, 7.2, 40, claddingMat, true);
  addBox(24.5, 0, -40, 25.5, 7.2, 40, claddingMat, true);
  addBox(-25.5, 0, -40.5, 25.5, 7.2, -39.5, claddingMat, true);
  addBox(-25.5, 0, 39.5, 25.5, 7.2, 40.5, claddingMat, true);

  // Team Spawn Accent Banners (Team Red = South z=+39, Team Blue = North z=-39)
  addBox(-10, 3.8, 39.2, 10, 4.4, 39.5, redTrimMat, false);
  addBox(-10, 3.8, -39.5, 10, 4.4, -39.2, blueTrimMat, false);

  // 3. Central Foundry Hall North & South Walls (with 3 wide Counter-Strike tactical doorways each!)
  // Openings along X: [-16..-11], [-3..3], [11..16]
  const hallWallSegments: Array<[number, number]> = [
    [-24.5, -16],
    [-11, -3],
    [3, 11],
    [16, 24.5],
  ];
  for (const [x0, x1] of hallWallSegments) {
    addBox(x0, 0, -12, x1, 8.0, -11, claddingMat, true);
    addBox(x0, 0, 11, x1, 8.0, 12, claddingMat, true);
  }
  // Upper lintels above doorways (non-blocking at y = 3.6..8.0)
  const doorwaySpans: Array<[number, number]> = [
    [-16, -11],
    [-3, 3],
    [11, 16],
  ];
  for (const [x0, x1] of doorwaySpans) {
    addBox(x0, 3.6, -12, x1, 8.0, -11, claddingMat, true);
    addBox(x0, 3.6, 11, x1, 8.0, 12, claddingMat, true);
    // Steel door frame posts
    addBox(x0 - 0.15, 0, -12.1, x0 + 0.12, 3.65, -10.9, steelMat, false);
    addBox(x1 - 0.12, 0, -12.1, x1 + 0.15, 3.65, -10.9, steelMat, false);
    addBox(x0 - 0.15, 0, 10.9, x0 + 0.12, 3.65, 12.1, steelMat, false);
    addBox(x1 - 0.12, 0, 10.9, x1 + 0.15, 3.65, 12.1, steelMat, false);
  }

  // 4. Foundry Hall Roof with 4 Open Skylight Shafts (iconic OpenStrike sunlit interior!)
  // Roof bands between skylights along Z (-12..-7, -1..1, 7..12) + center spine beams
  addBox(-25, 8.0, -12, 25, 8.35, -7, roofMat, false);
  addBox(-25, 8.0, -1.5, 25, 8.35, 1.5, roofMat, false);
  addBox(-25, 8.0, 7, 25, 8.35, 12, roofMat, false);
  addBox(-25, 8.0, -7, -18, 8.35, 7, roofMat, false);
  addBox(-5, 8.0, -7, 5, 8.35, 7, roofMat, false);
  addBox(18, 8.0, -7, 25, 8.35, 7, roofMat, false);

  // 4 Volumetric Skylight Sunlight Shafts pouring onto the wet concrete floor
  const skylightCenters: Array<[number, number]> = [
    [-11.5, -4.2],
    [11.5, -4.2],
    [-11.5, 4.2],
    [11.5, 4.2],
  ];
  for (const [sx, sz] of skylightCenters) {
    // Dark steel skylight collar frame
    addBox(sx - 6.5, 7.82, sz - 2.8, sx + 6.5, 8.05, sz - 2.6, steelMat, false);
    addBox(sx - 6.5, 7.82, sz + 2.6, sx + 6.5, 8.05, sz + 2.8, steelMat, false);

    // Tilted additive volumetric sunbeam column
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.4, 9.2, 8, 1, true), sunShaftMat);
    beam.position.set(sx + 0.8, 4.1, sz + 0.5);
    beam.rotation.z = -0.14;
    beam.rotation.x = 0.08;
    group.add(beam);
  }

  // 5. Overhead Steel Gantry Beams & Glowing High-Bay Lamps
  for (const gz of [-8, 0, 8]) {
    addBox(-24.4, 6.9, gz - 0.25, 24.4, 7.35, gz + 0.25, steelMat, false);
  }
  const lampCoords: Array<[number, number]> = [
    [-15, 0],
    [-5.5, -6],
    [5.5, 6],
    [15, 0],
  ];
  for (const [lx, lz] of lampCoords) {
    addBox(lx - 0.12, 6.45, lz - 0.12, lx + 0.12, 7.3, lz + 0.12, steelMat, false);
    addBox(lx - 0.75, 6.28, lz - 0.35, lx + 0.75, 6.46, lz + 0.35, lampMat, false);
  }

  // Overhead gantry catwalk span across south side of hall (visual landmark for snipers!)
  addBox(-12, 3.9, 9.0, 12, 4.15, 10.9, steelMat, false);
  addBox(-12, 4.15, 8.95, 12, 4.95, 9.08, steelMat, false);

  // 6. Central Foundry Hall Tactical Cover (Pillars, Steel-Framed Crates & Central Smelter Core)
  // 4 Structural Steel I-Beam Columns inside Hall
  const pillars: Array<[number, number]> = [
    [-9.5, -4.5],
    [9.5, -4.5],
    [-9.5, 4.5],
    [9.5, 4.5],
  ];
  for (const [px, pz] of pillars) {
    addBox(px - 0.65, 0, pz - 0.65, px + 0.65, 8.0, pz + 0.65, steelMat, true);
  }

  // Center Foundry Smelter / Industrial Cover Block (creates classic CS mid peek lanes)
  addBox(-2.2, 0, -1.6, 2.2, 2.35, 1.6, rustCrateMat, true);
  addBox(-2.35, 2.35, -1.75, 2.35, 2.55, 1.75, steelMat, false);

  // Stacked industrial crates inside the Foundry Hall
  addBox(-16.5, 0, -1.5, -13.6, 2.1, 1.5, woodCrateMat, true);
  addBox(13.6, 0, -1.5, 16.5, 2.1, 1.5, oliveCrateMat, true);
  addBox(-5.8, 0, 1.4, -3.9, 1.45, 3.2, woodCrateMat, true);
  addBox(3.9, 0, -3.2, 5.8, 1.45, -1.4, oliveCrateMat, true);

  // 7. North Yard (Blue Side) & South Alley (Red Side) Shipping Containers & Tactical Cover
  // Symmetric tactical shipping containers protecting spawn exits (clear of z = +-25..34 spawns!)
  addBox(-15, 0, -21.5, -8.5, 2.8, -18.5, rustCrateMat, true);
  addBox(8.5, 0, -21.5, 15, 2.8, -18.5, oliveCrateMat, true);
  addBox(-3.5, 0, -19.5, 3.5, 1.6, -17, woodCrateMat, true);

  addBox(-15, 0, 18.5, -8.5, 2.8, 21.5, oliveCrateMat, true);
  addBox(8.5, 0, 18.5, 15, 2.8, 21.5, rustCrateMat, true);
  addBox(-3.5, 0, 17, 3.5, 1.6, 19.5, woodCrateMat, true);

  // Flank crates for sniper head-glitches & Gloo Wall combos
  addBox(-20.5, 0, -18, -18, 1.8, -15.5, woodCrateMat, true);
  addBox(18, 0, -18, 20.5, 1.8, -15.5, woodCrateMat, true);
  addBox(-20.5, 0, 15.5, -18, 1.8, 18, woodCrateMat, true);
  addBox(18, 0, 15.5, 20.5, 1.8, 18, woodCrateMat, true);

  return { group, obstacles, collidableMeshes };
}
