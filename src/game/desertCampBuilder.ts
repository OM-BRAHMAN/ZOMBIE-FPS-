import * as THREE from 'three';
import type { BoxObstacle } from './fpsRules';

export interface DesertCampBombSiteVisual {
  id: 'A' | 'B';
  x: number;
  z: number;
  ring: THREE.Mesh;
  beaconLight: THREE.PointLight;
  c4Prop: THREE.Group;
  c4Led: THREE.Mesh;
}

export interface DesertCampArenaData {
  group: THREE.Group;
  obstacles: BoxObstacle[];
  collidableMeshes: THREE.Object3D[];
  sites: DesertCampBombSiteVisual[];
  update: (
    timeSec: number,
    bombState: { phase: string; plantedSite: 'A' | 'B' | null; fuseLeft: number },
  ) => void;
}

function makeDesertSandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9b7849';
  ctx.fillRect(0, 0, size, size);

  // Wind-swept sand dunes & subtle packed-earth streaks
  for (let y = 0; y < size; y += 6) {
    const wave = Math.sin(y * 0.045) * 10;
    ctx.fillStyle = y % 12 === 0 ? 'rgba(182, 146, 94, 0.28)' : 'rgba(104, 76, 42, 0.24)';
    ctx.fillRect(0, y + wave * 0.15, size, 4);
  }

  for (let i = 0; i < 4600; i++) {
    const x = (i * 113) % size;
    const y = (i * 227) % size;
    const tone = 118 + ((i * 31) % 52);
    ctx.fillStyle = `rgba(${tone}, ${Math.round(tone * 0.78)}, ${Math.round(tone * 0.48)}, 0.42)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire track marks in the courtyard sand
  ctx.fillStyle = 'rgba(72, 52, 28, 0.26)';
  ctx.fillRect(140, 0, 26, size);
  ctx.fillRect(346, 0, 26, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 11);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSandstoneWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a8875b';
  ctx.fillRect(0, 0, size, size);

  // Stucco plaster weathering & masonry courses
  const rows = 10;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.fillStyle = 'rgba(68, 48, 24, 0.42)';
    ctx.fillRect(0, y, size, 2.5);
    const offset = (r % 2) * 44;
    for (let x = offset; x < size; x += 88) {
      ctx.fillRect(x, y, 2.5, rowH);
    }
  }

  // Sun-baked plaster stains & lower dust grime
  const grime = ctx.createLinearGradient(0, size * 0.58, 0, size);
  grime.addColorStop(0, 'rgba(76, 52, 26, 0)');
  grime.addColorStop(1, 'rgba(76, 52, 26, 0.52)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, size * 0.58, size, size * 0.42);

  for (let i = 0; i < 3200; i++) {
    const x = (i * 89) % size;
    const y = (i * 179) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(218, 192, 152, 0.16)' : 'rgba(68, 48, 24, 0.2)';
    ctx.fillRect(x, y, 3, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMilitaryCrateTexture(tint: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(28, 22, 14, 0.68)';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  ctx.strokeStyle = 'rgba(22, 18, 12, 0.42)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(size - 16, size - 16);
  ctx.moveTo(size - 16, 16);
  ctx.lineTo(16, size - 16);
  ctx.stroke();

  // Military stencil lettering
  ctx.fillStyle = 'rgba(244, 226, 180, 0.72)';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('SF-OPS', 72, 136);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBombSiteStencilTexture(letter: 'A' | 'B'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 10;
  ctx.setLineDash([22, 12]);
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 108px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMilitaryCargoTruck(
  group: THREE.Group,
  obstacles: BoxObstacle[],
  collidableMeshes: THREE.Object3D[],
  castShadows: boolean,
): void {
  const truck = new THREE.Group();
  truck.position.set(0, 0, 2.5);
  truck.rotation.y = 0.14;

  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0x4b563c,
    roughness: 0.78,
    metalness: 0.22,
  });
  const canvasMat = new THREE.MeshStandardMaterial({
    color: 0x8e7c5b,
    roughness: 0.92,
    metalness: 0.04,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d20,
    roughness: 0.9,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b48,
    roughness: 0.18,
    metalness: 0.55,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x33383d,
    roughness: 0.45,
    metalness: 0.65,
  });

  // Chassis bed
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 7.2), metalMat);
  chassis.position.set(0, 0.85, 0);
  chassis.castShadow = castShadows;
  chassis.receiveShadow = castShadows;
  chassis.userData = { surface: 'metal' };
  truck.add(chassis);
  collidableMeshes.push(chassis);

  // Engine hood & armored cab
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 1.9), oliveMat);
  hood.position.set(0, 1.55, -2.55);
  hood.castShadow = castShadows;
  hood.receiveShadow = castShadows;
  hood.userData = { surface: 'metal' };
  truck.add(hood);
  collidableMeshes.push(hood);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.85, 1.75), oliveMat);
  cab.position.set(0, 2.02, -0.95);
  cab.castShadow = castShadows;
  cab.receiveShadow = castShadows;
  cab.userData = { surface: 'metal' };
  truck.add(cab);
  collidableMeshes.push(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 0.12), glassMat);
  windshield.position.set(0, 2.38, -1.82);
  truck.add(windshield);

  // Rear cargo canopy (classic Desert Camp military transport cover)
  const cargoSide = new THREE.Mesh(new THREE.BoxGeometry(2.62, 1.05, 4.55), oliveMat);
  cargoSide.position.set(0, 1.62, 1.45);
  cargoSide.castShadow = castShadows;
  cargoSide.receiveShadow = castShadows;
  cargoSide.userData = { surface: 'metal' };
  truck.add(cargoSide);
  collidableMeshes.push(cargoSide);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.38, 4.5), canvasMat);
  canopy.position.set(0, 2.78, 1.45);
  canopy.castShadow = castShadows;
  canopy.receiveShadow = castShadows;
  canopy.userData = { surface: 'wood' };
  truck.add(canopy);
  collidableMeshes.push(canopy);

  // 6 heavy off-road wheels
  const wheelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.42, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelZ = [-2.35, 1.05, 2.45];
  for (const wz of wheelZ) {
    for (const wx of [-1.25, 1.25]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, 0.56, wz);
      wheel.castShadow = castShadows;
      truck.add(wheel);
    }
  }

  group.add(truck);

  // Solid collision AABB matching the truck footprint
  obstacles.push({
    minX: -1.65,
    maxX: 1.65,
    minZ: -1.35,
    maxZ: 6.35,
  });
}

function buildC4Prop(): { group: THREE.Group; led: THREE.Mesh } {
  const g = new THREE.Group();
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x3b4238,
    roughness: 0.72,
    metalness: 0.25,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    emissive: 0x22c55e,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff2222,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.28), packMat);
  body.position.y = 0.07;
  g.add(body);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.1), screenMat);
  screen.position.set(-0.06, 0.145, 0);
  g.add(screen);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), ledMat);
  led.position.set(0.11, 0.16, 0);
  g.add(led);

  g.visible = false;
  return { group: g, led };
}

/**
 * Builds the iconic OpenSF / Soldier Front "Desert Camp" 3D tactical arena:
 * - Sunlit desert compound with weathered sandstone walls, archways & watchtower facades
 * - Central Military Cargo Truck cover in the open courtyard
 * - Two Demolition Bomb Sites (Site A West & Site B East) with painted stencils & C4 beacons
 * - Clean flank lanes, sandbag bunkers & military supply crates (spawns at z = +-25..28 stay clear)
 */
export function buildDesertCampArena(
  castShadows: boolean,
  maxAnisotropy = 4,
): DesertCampArenaData {
  const group = new THREE.Group();
  group.name = 'opensf_desert_camp_arena';
  const obstacles: BoxObstacle[] = [];
  const collidableMeshes: THREE.Object3D[] = [];
  const sites: DesertCampBombSiteVisual[] = [];

  const sandTex = makeDesertSandTexture(maxAnisotropy);
  const wallTex = makeSandstoneWallTexture(maxAnisotropy);
  const crateTanTex = makeMilitaryCrateTexture('#9c7b4c', maxAnisotropy);
  const crateOliveTex = makeMilitaryCrateTexture('#586448', maxAnisotropy);

  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    roughness: 0.94,
    metalness: 0.02,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const trimWallMat = new THREE.MeshStandardMaterial({
    color: 0xb79668,
    roughness: 0.85,
    metalness: 0.05,
  });
  const sandbagMat = new THREE.MeshStandardMaterial({
    color: 0xa48c64,
    roughness: 0.95,
    metalness: 0.02,
  });
  const crateTanMat = new THREE.MeshStandardMaterial({
    map: crateTanTex,
    roughness: 0.82,
    metalness: 0.08,
  });
  const crateOliveMat = new THREE.MeshStandardMaterial({
    map: crateOliveTex,
    roughness: 0.78,
    metalness: 0.14,
  });
  const canopyShadeMat = new THREE.MeshStandardMaterial({
    color: 0xc29b61,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0x5c4328,
    roughness: 0.85,
    metalness: 0.08,
  });

  const addSolidBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    surface: 'concrete' | 'metal' | 'wood' = 'concrete',
    registerObstacle = true,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadows;
    mesh.receiveShadow = castShadows;
    mesh.userData = { surface };
    group.add(mesh);
    collidableMeshes.push(mesh);
    if (registerObstacle) {
      obstacles.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  };

  // 1. Desert Ground Courtyard (64m x 80m matching arena movement bounds)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(66, 82), sandMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = castShadows;
  floor.userData = { surface: 'concrete' };
  group.add(floor);
  collidableMeshes.push(floor);

  // 2. Sandstone Perimeter Fortress Walls
  const wallH = 6.8;
  addSolidBox(64, wallH, 1.4, 0, wallH / 2, -39.3, wallMat);
  addSolidBox(64, wallH, 1.4, 0, wallH / 2, 39.3, wallMat);
  addSolidBox(1.4, wallH, 80, -31.3, wallH / 2, 0, wallMat);
  addSolidBox(1.4, wallH, 80, 31.3, wallH / 2, 0, wallMat);

  // Corner desert watchtowers (decorative skyline silhouette above perimeter)
  for (const [tx, tz] of [
    [-28, -36],
    [28, -36],
    [-28, 36],
    [28, 36],
  ]) {
    addSolidBox(4.8, 10.2, 4.8, tx, 5.1, tz, trimWallMat, 'concrete', false);
    addSolidBox(5.6, 0.45, 5.6, tx, 10.4, tz, beamMat, 'wood', false);
  }

  // 3. Central Iconic Desert Camp Military Cargo Truck
  buildMilitaryCargoTruck(group, obstacles, collidableMeshes, castShadows);

  // 4. Mid Compound Sandstone Buildings / Dividing Walls (creating 3 classic lanes: A-West, Mid-Truck, B-East)
  // West Compound Building (separating Mid from Site A)
  addSolidBox(4.2, 4.8, 11.5, -7.8, 2.4, -7.5, wallMat);
  addSolidBox(4.6, 0.35, 11.9, -7.8, 4.95, -7.5, trimWallMat, 'concrete', false);
  // East Compound Building (separating Mid from Site B)
  addSolidBox(4.2, 4.8, 11.5, 7.8, 2.4, -7.5, wallMat);
  addSolidBox(4.6, 0.35, 11.9, 7.8, 4.95, -7.5, trimWallMat, 'concrete', false);

  // Forward Low Compound Cover Walls (near Red/Blue approaches — wide sightlines + flank doorways)
  addSolidBox(7.2, 3.6, 1.4, -13.5, 1.8, 12.2, wallMat);
  addSolidBox(7.2, 3.6, 1.4, 13.5, 1.8, 12.2, wallMat);
  addSolidBox(7.2, 3.6, 1.4, -13.5, 1.8, -16.8, wallMat);
  addSolidBox(7.2, 3.6, 1.4, 13.5, 1.8, -16.8, wallMat);

  // Desert Market Sun-Shade Canopies over Bomb Sites A & B (overhead visual landmarks!)
  for (const sx of [-16.5, 16.5]) {
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 7.5), canopyShadeMat);
    shade.rotation.x = -Math.PI / 2 + 0.08;
    shade.position.set(sx, 4.9, -4.5);
    group.add(shade);

    for (const [px, pz] of [
      [sx - 4.0, -8.0],
      [sx + 4.0, -8.0],
      [sx - 4.0, -1.0],
      [sx + 4.0, -1.0],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.0, 8), beamMat);
      post.position.set(px, 2.5, pz);
      group.add(post);
    }
  }

  // 5. Sandbag Defensive Bunkers & Stacked Military Crates
  const sandbags: Array<[number, number, number, number]> = [
    [-4.8, 15.8, 4.4, 1.2],
    [4.8, 15.8, 4.4, 1.2],
    [-4.8, -15.5, 4.4, 1.2],
    [4.8, -15.5, 4.4, 1.2],
    [-21.5, 3.5, 1.3, 4.8],
    [21.5, 3.5, 1.3, 4.8],
  ];
  for (const [x, z, w, d] of sandbags) {
    addSolidBox(w, 1.25, d, x, 0.625, z, sandbagMat, 'concrete');
  }

  const crates: Array<[number, number, number, number, boolean]> = [
    [-19.5, -6.5, 2.2, 2.2, true],
    [-19.5, -4.2, 1.8, 1.8, false],
    [19.5, -6.5, 2.2, 2.2, false],
    [19.5, -4.2, 1.8, 1.8, true],
    [-11.5, 4.5, 2.1, 2.1, true],
    [11.5, 4.5, 2.1, 2.1, false],
    [0.0, -14.2, 2.8, 2.0, true],
    [-23.5, 18.0, 2.4, 2.4, false],
    [23.5, 18.0, 2.4, 2.4, true],
    [-23.5, -21.0, 2.4, 2.4, true],
    [23.5, -21.0, 2.4, 2.4, false],
  ];
  for (const [x, z, w, h, isTan] of crates) {
    addSolidBox(w, h, w, x, h / 2, z, isTan ? crateTanMat : crateOliveMat, 'wood');
  }

  // 6. Bomb Sites A (West: x=-16.5, z=-4.5) & B (East: x=16.5, z=-4.5)
  const siteCoords: Array<{ id: 'A' | 'B'; x: number; z: number }> = [
    { id: 'A', x: -16.5, z: -4.5 },
    { id: 'B', x: 16.5, z: -4.5 },
  ];

  for (const s of siteCoords) {
    const stencilTex = makeBombSiteStencilTexture(s.id);
    const ringMat = new THREE.MeshBasicMaterial({
      map: stencilTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, 0.03, s.z);
    group.add(ring);

    // Target ammo/comm console box inside the bomb site (where C4 sits when planted)
    addSolidBox(1.5, 1.05, 1.1, s.x, 0.525, s.z - 1.4, crateOliveMat, 'metal');

    const { group: c4Prop, led: c4Led } = buildC4Prop();
    c4Prop.position.set(s.x, 1.06, s.z - 1.4);
    group.add(c4Prop);

    const beaconLight = new THREE.PointLight(0xf59e0b, 1.2, 12);
    beaconLight.position.set(s.x, 2.2, s.z);
    group.add(beaconLight);

    sites.push({
      id: s.id,
      x: s.x,
      z: s.z,
      ring,
      beaconLight,
      c4Prop,
      c4Led,
    });
  }

  return {
    group,
    obstacles,
    collidableMeshes,
    sites,
    update: (timeSec, bombState) => {
      for (const site of sites) {
        const isPlantedHere = bombState.phase === 'planted' && bombState.plantedSite === site.id;
        site.c4Prop.visible = isPlantedHere || (bombState.phase === 'detonated' && bombState.plantedSite === site.id);
        if (isPlantedHere) {
          const blinkHz = bombState.fuseLeft < 6 ? 12 : bombState.fuseLeft < 12 ? 6 : 2.5;
          const pulse = Math.sin(timeSec * Math.PI * 2 * blinkHz) > 0;
          site.beaconLight.color.setHex(0xef4444);
          site.beaconLight.intensity = pulse ? 4.2 : 0.6;
          site.c4Led.visible = pulse;
          const ringMat = site.ring.material as THREE.MeshBasicMaterial;
          ringMat.opacity = pulse ? 1.0 : 0.45;
        } else {
          site.beaconLight.color.setHex(0xf59e0b);
          site.beaconLight.intensity = 1.0 + Math.sin(timeSec * 2.4) * 0.3;
          const ringMat = site.ring.material as THREE.MeshBasicMaterial;
          ringMat.opacity = 0.72 + Math.sin(timeSec * 2.0) * 0.14;
        }
      }
    },
  };
}
