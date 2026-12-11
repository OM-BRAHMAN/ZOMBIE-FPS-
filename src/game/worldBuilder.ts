import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BoxObstacle, WeaponId } from './fpsRules';

export interface ArenaLightingRefs {
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  fog: THREE.FogExp2;
}

export interface ArenaBuildResult {
  root: THREE.Group;
  obstacles: BoxObstacle[];
  shootableMeshes: THREE.Object3D[];
  disposables: Array<{ dispose: () => void }>;
  lighting: ArenaLightingRefs;
}

export interface BarrelSpawnPoint {
  id: string;
  x: number;
  z: number;
  rotY: number;
}

export const TDM_MAP_GLTF_URL = '/assets/models/maps/tdm_map/tdm_map.gltf';

/**
 * Verified open-floor explosive barrel positions inside the FPS TDM map courtyard and flank lanes.
 */
export const INITIAL_BARREL_SPAWNS: readonly BarrelSpawnPoint[] = [
  { id: 'barrel_0', x: -4.2, z: 15.5, rotY: 0.75 },
  { id: 'barrel_1', x: 4.5, z: 12.8, rotY: 0.25 },
  { id: 'barrel_2', x: -6.0, z: 17.6, rotY: 1.9 },
  { id: 'barrel_3', x: -15.5, z: 14.2, rotY: 2.6 },
  { id: 'barrel_4', x: 15.8, z: 13.5, rotY: 0.45 },
  { id: 'barrel_5', x: -3.5, z: 1.5, rotY: 1.2 },
  { id: 'barrel_6', x: 14.5, z: -15.5, rotY: 2.1 },
  { id: 'barrel_7', x: -14.5, z: -15.5, rotY: 0.9 },
  { id: 'barrel_8', x: 5.5, z: -13.0, rotY: 1.6 },
];

/**
 * Verified open-floor zombie spawn coordinates inside the FPS TDM map (X in [-32,32], Z in [-40,40]).
 * Lane 1 is dead-center ahead of Team Red spawn so Monster_001 is immediately visible on Wave 1.
 */
export const TDM_ZOMBIE_SPAWN_LANES: ReadonlyArray<readonly [number, number]> = [
  [-8.5, 11.5],
  [0.0, 12.5],
  [8.5, 11.5],
  [-16.5, 19.5],
  [13.5, 19.5],
  [0.0, 0.0],
  [-18.0, -8.0],
  [18.0, -8.0],
  [0.0, -18.0],
  [-12.0, -23.0],
  [12.0, -23.0],
  [0.0, -32.0],
];

/**
 * Exact ground-level collision AABBs extracted directly from tdm_map.gltf
 * (preserving both 4m wide central brick building doorways at X in [-2, 2], Z = +/-6).
 */
export const TDM_MAP_OBSTACLES: readonly BoxObstacle[] = [
  // Center brick stronghold walls (TDM_Ma / TDM_Map_15 / TDM_Map_16) with North & South doorways open
  { minX: -8.0, maxX: -2.0, minZ: 5.4, maxZ: 6.0 },
  { minX: 2.0, maxX: 8.0, minZ: 5.4, maxZ: 6.0 },
  { minX: -8.0, maxX: -2.0, minZ: -6.0, maxZ: -5.4 },
  { minX: 2.0, maxX: 8.0, minZ: -6.0, maxZ: -5.4 },
  { minX: -8.0, maxX: -7.4, minZ: -6.0, maxZ: 6.0 },
  { minX: 7.4, maxX: 8.0, minZ: -6.0, maxZ: 6.0 },

  // Side stairways & raised concrete decks (TDM_Ma_1, TDM_Map_13, TDM_Map_12)
  { minX: -16.3, maxX: -8.3, minZ: -2.0, maxZ: 2.0 },
  { minX: 8.3, maxX: 16.3, minZ: -2.0, maxZ: 2.0 },
  { minX: -28.0, maxX: -20.0, minZ: 1.0, maxZ: 5.0 },
  { minX: 20.0, maxX: 28.0, minZ: -5.0, maxZ: -1.0 },
  { minX: -20.15, maxX: -19.55, minZ: -6.84, maxZ: -0.84 },

  // Concrete tactical walls, base blast baffles, pillars & low cover (TDM_Map_11)
  { minX: -30.0, maxX: -12.0, minZ: 26.6, maxZ: 27.4 },
  { minX: 12.0, maxX: 30.0, minZ: 26.6, maxZ: 27.4 },
  { minX: -30.0, maxX: -12.0, minZ: -27.4, maxZ: -26.6 },
  { minX: 12.0, maxX: 30.0, minZ: -27.4, maxZ: -26.6 },
  { minX: -10.3, maxX: -9.7, minZ: 16.5, maxZ: 23.5 },
  { minX: 9.7, maxX: 10.3, minZ: -23.5, maxZ: -16.5 },
  { minX: 5.0, maxX: 11.0, minZ: 15.7, maxZ: 16.3 },
  { minX: -11.0, maxX: -5.0, minZ: -16.3, maxZ: -15.7 },
  { minX: -14.6, maxX: -13.4, minZ: 9.4, maxZ: 10.6 },
  { minX: 13.4, maxX: 14.6, minZ: 9.4, maxZ: 10.6 },
  { minX: -14.6, maxX: -13.4, minZ: -10.6, maxZ: -9.4 },
  { minX: 13.4, maxX: 14.6, minZ: -10.6, maxZ: -9.4 },
  { minX: 25.9, maxX: 26.5, minZ: 8.0, maxZ: 12.0 },
  { minX: 21.5, maxX: 26.5, minZ: 7.7, maxZ: 8.3 },
  { minX: -26.5, maxX: -25.9, minZ: -12.0, maxZ: -8.0 },
  { minX: -26.5, maxX: -21.5, minZ: -8.3, maxZ: -7.7 },

  // Wooden supply crates (TDM_Map_10)
  { minX: -7.05, maxX: -5.55, minZ: 21.45, maxZ: 22.95 },
  { minX: -5.0, maxX: -3.0, minZ: 21.0, maxZ: 23.0 },
  { minX: -26.6, maxX: -25.4, minZ: 32.4, maxZ: 33.6 },
  { minX: -18.0, maxX: -16.8, minZ: -19.2, maxZ: -18.0 },
  { minX: -21.2, maxX: -18.8, minZ: -19.2, maxZ: -16.8 },
  { minX: 16.8, maxX: 18.0, minZ: 18.0, maxZ: 19.2 },
  { minX: 18.8, maxX: 21.2, minZ: 16.8, maxZ: 19.2 },
  { minX: 5.55, maxX: 7.05, minZ: -22.95, maxZ: -21.45 },
  { minX: 3.0, maxX: 5.0, minZ: -23.0, maxZ: -21.0 },
  { minX: 25.4, maxX: 26.6, minZ: -33.6, maxZ: -32.4 },

  // Steel shipping containers (TDM_Map_9)
  { minX: -25.0, maxX: -19.0, minZ: 10.8, maxZ: 13.2 },
  { minX: -28.2, maxX: -25.8, minZ: -23.0, maxZ: -17.0 },
  { minX: 19.0, maxX: 25.0, minZ: -13.2, maxZ: -10.8 },
  { minX: 25.8, maxX: 28.2, minZ: 17.0, maxZ: 23.0 },
];

function createRadialShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(220, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x215ca6) },
      midColor: { value: new THREE.Color(0x6da4dc) },
      horizonColor: { value: new THREE.Color(0xdbe5ef) },
      bottomColor: { value: new THREE.Color(0x6d685e) },
      sunDir: { value: new THREE.Vector3(30, 52, 26).normalize() },
      sunColor: { value: new THREE.Color(0xfff4d6) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col;
        if (h >= 0.0) {
          vec3 lowToMid = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(lowToMid, topColor, smoothstep(0.22, 0.88, h));

          // Fast 2-octave sunlit cumulus clouds above horizon (BGMI daylight feel)
          if (h > 0.04) {
            vec2 cloudUv = dir.xz / (h + 0.16) * 1.45;
            float n = noise2(cloudUv) * 0.65 + noise2(cloudUv * 2.3 + vec2(4.1, 2.7)) * 0.35;
            float cloudMask = smoothstep(0.54, 0.78, n) * smoothstep(0.04, 0.22, h) * (1.0 - smoothstep(0.72, 0.96, h));
            float sunLit = max(dot(dir, sunDir), 0.0);
            vec3 cloudCol = mix(vec3(0.91, 0.94, 0.98), vec3(1.0, 0.98, 0.93), 0.45 + 0.55 * sunLit);
            col = mix(col, cloudCol, cloudMask * 0.72);
          }

          // Warm solar halo & sun disc
          float sunAmt = max(dot(dir, sunDir), 0.0);
          col += sunColor * pow(sunAmt, 14.0) * 0.24;
          col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9965, 0.9992, sunAmt) * 0.95;
        } else {
          col = mix(horizonColor, bottomColor, clamp(-h * 3.0, 0.0, 1.0));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Detailed composite 3D V40 Mini Fragmentation Grenade mesh with metallic golfball-style body,
 * explosive band, brass fuse collar, safety spoon lever, pull ring, and armed indicator LED.
 */
export function createGrenadeMesh(): {
  group: THREE.Group;
  fuseLed: THREE.Mesh;
  pinRing: THREE.Mesh;
  lever: THREE.Mesh;
} {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d34,
    roughness: 0.46,
    metalness: 0.42,
    flatShading: true,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.42,
    metalness: 0.28,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb8964c,
    roughness: 0.34,
    metalness: 0.82,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.24,
    metalness: 0.9,
  });
  const ledMat = new THREE.MeshBasicMaterial({
    color: 0xff3b2f,
  });

  // Faceted V40 Mini fragmentation body
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 1), bodyMat);
  body.scale.set(0.96, 1.12, 0.96);
  group.add(body);

  // High-explosive tactical yellow stripe around equator
  const eqBand = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.011, 8, 18), bandMat);
  eqBand.rotation.x = Math.PI / 2;
  eqBand.position.y = 0.01;
  group.add(eqBand);

  // Chamfered brass fuse neck & striker cap
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.052, 10), brassMat);
  collar.position.y = 0.125;
  group.add(collar);

  const fuseCap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.026, 0.038), steelMat);
  fuseCap.position.set(0.012, 0.155, 0);
  group.add(fuseCap);

  // Curved steel safety spoon lever
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.135, 0.026), steelMat);
  lever.position.set(0.072, 0.082, 0);
  lever.rotation.z = -0.34;
  group.add(lever);

  // Pull-pin ring
  const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0045, 8, 16), steelMat);
  pinRing.position.set(-0.042, 0.155, 0);
  pinRing.rotation.y = Math.PI / 2;
  group.add(pinRing);

  // Blinking red armed indicator LED on fuse cap
  const fuseLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), ledMat);
  fuseLed.position.set(0, 0.174, 0);
  group.add(fuseLed);

  return { group, fuseLed, pinRing, lever };
}

export interface GrenadeHandRig {
  root: THREE.Group;
  grenadePivot: THREE.Group;
  pinRing: THREE.Mesh;
  lever: THREE.Mesh;
  fuseLed: THREE.Mesh;
}

/**
 * First-person tactical gloved hand gripping a V40 Mini Frag Grenade.
 * Pin visibly detaches and lever pops when player cooks the 5-second fuse!
 */
export function createGrenadeHandViewModel(): GrenadeHandRig {
  const root = new THREE.Group();
  const grenadePivot = new THREE.Group();
  grenadePivot.position.set(0.02, -0.02, -0.06);
  root.add(grenadePivot);

  const v40 = createGrenadeMesh();
  v40.group.scale.setScalar(0.76);
  v40.group.position.set(0, 0.03, 0);
  v40.group.rotation.set(0.18, -0.45, 0.1);
  grenadePivot.add(v40.group);

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x3b4232,
    roughness: 0.85,
    metalness: 0.06,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x2a2723,
    roughness: 0.78,
    metalness: 0.12,
  });
  const knuckleMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c20,
    roughness: 0.48,
    metalness: 0.35,
  });

  // Right forearm & tactical glove cradling the grenade
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.28, 10), sleeveMat);
  forearm.rotation.x = Math.PI / 2.25;
  forearm.rotation.z = -0.18;
  forearm.position.set(0.055, -0.11, 0.17);
  grenadePivot.add(forearm);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.074, 0.092), gloveMat);
  palm.position.set(0.024, -0.038, 0.025);
  palm.rotation.set(0.22, -0.2, 0.15);
  grenadePivot.add(palm);

  const knuckleGuard = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.024, 0.032), knuckleMat);
  knuckleGuard.position.set(0.022, -0.008, -0.015);
  grenadePivot.add(knuckleGuard);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.042, 4, 8), gloveMat);
  thumb.position.set(-0.036, 0.028, 0.015);
  thumb.rotation.set(0.35, 0, -0.58);
  grenadePivot.add(thumb);

  return {
    root,
    grenadePivot,
    pinRing: v40.pinRing,
    lever: v40.lever,
    fuseLed: v40.fuseLed,
  };
}

export interface KnifeHandRig {
  root: THREE.Group;
  knifePivot: THREE.Group;
  bladeMesh: THREE.Mesh;
}

/**
 * First-person composite 9-part PBR Tactical Combat Knife held in a gloved hand.
 * Used as Slot 4 melee weapon & automatic fallback when gun ammo runs out.
 */
export function createKnifeHandViewModel(): KnifeHandRig {
  const root = new THREE.Group();
  const knifePivot = new THREE.Group();
  knifePivot.position.set(0.03, -0.04, -0.05);
  root.add(knifePivot);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.18,
    metalness: 0.94,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262a30,
    roughness: 0.36,
    metalness: 0.85,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x1d1f24,
    roughness: 0.88,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.4,
    metalness: 0.55,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x3b4232,
    roughness: 0.85,
    metalness: 0.06,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x2a2723,
    roughness: 0.78,
    metalness: 0.12,
  });

  // Knife assembly angled forward-left in classic FPS tactical ready grip
  const knifeAssembly = new THREE.Group();
  knifeAssembly.rotation.set(-0.22, 0.32, 0.18);
  knifeAssembly.position.set(-0.015, 0.025, -0.04);
  knifePivot.add(knifeAssembly);

  // Beveled tactical Bowie / Tanto blade extruded from 2D profile
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.014);
  bladeShape.lineTo(0.22, -0.011);
  bladeShape.lineTo(0.285, 0.008);
  bladeShape.lineTo(0.245, 0.026);
  bladeShape.lineTo(0, 0.022);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.005,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  bladeGeo.center();
  const bladeMesh = new THREE.Mesh(bladeGeo, steelMat);
  bladeMesh.rotation.y = Math.PI / 2;
  bladeMesh.position.set(0, 0.012, -0.155);
  knifeAssembly.add(bladeMesh);

  // Matte black spine fuller strip along blade back
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.01, 0.185), darkSteelMat);
  fuller.position.set(0, 0.022, -0.13);
  knifeAssembly.add(fuller);

  // Anodized steel crossguard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.064, 0.016), darkSteelMat);
  guard.position.set(0, 0.006, -0.012);
  knifeAssembly.add(guard);

  // Ergonomic ribbed handle + gold tactical accent collar + pommel ring
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.125), gripMat);
  handle.position.set(0, 0.002, 0.056);
  knifeAssembly.add(handle);

  const collarRing = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.034, 0.012), accentMat);
  collarRing.position.set(0, 0.002, 0.006);
  knifeAssembly.add(collarRing);

  const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0045, 8, 16), darkSteelMat);
  pommel.rotation.y = Math.PI / 2;
  pommel.position.set(0, 0.002, 0.13);
  knifeAssembly.add(pommel);

  // Gloved hand & forearm gripping the knife handle
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.068, 0.095), gloveMat);
  palm.position.set(0.01, -0.012, 0.068);
  knifeAssembly.add(palm);

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.28, 10), sleeveMat);
  forearm.rotation.x = Math.PI / 2.1;
  forearm.rotation.z = -0.14;
  forearm.position.set(0.04, -0.072, 0.22);
  knifeAssembly.add(forearm);

  return { root, knifePivot, bladeMesh };
}

/**
 * Composite 6-part explosive steel drum fallback (used immediately before GLTF finishes loading).
 */
export function createFallbackBarrelMesh(shadowTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xb83024,
    roughness: 0.42,
    metalness: 0.52,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xe6b532,
    roughness: 0.5,
    metalness: 0.2,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x2b2d30,
    roughness: 0.35,
    metalness: 0.78,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 1.26, 20), bodyMat);
  body.position.y = 0.63;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.416, 0.416, 0.22, 20), stripeMat);
  band.position.y = 0.65;
  group.add(band);

  const ribHeights = [0.05, 0.42, 0.88, 1.23];
  for (const y of ribHeights) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.022, 8, 20), rimMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = y;
    group.add(rib);
  }

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), rimMat);
  cap.position.set(0.16, 1.28, 0.08);
  group.add(cap);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 18),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  return group;
}

/**
 * Composite procedural viewmodel fallback for MK23, Glock 17, and Kriss Vector.
 */
export function createFallbackWeaponMesh(weaponId: WeaponId): THREE.Group {
  const group = new THREE.Group();

  const polymerMat = new THREE.MeshStandardMaterial({
    color: weaponId === 'kriss' ? 0x2a2d32 : 0x202226,
    roughness: 0.72,
    metalness: 0.12,
  });
  const slideMat = new THREE.MeshStandardMaterial({
    color: weaponId === 'mk_23' ? 0x3b3f47 : weaponId === 'glock_17' ? 0x2e3138 : 0x454952,
    roughness: 0.3,
    metalness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd8a848,
    roughness: 0.35,
    metalness: 0.65,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x3d3832,
    roughness: 0.86,
    metalness: 0.05,
  });

  if (weaponId === 'lr9_marksman') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.44), slideMat);
    receiver.position.set(0, 0.015, -0.06);
    group.add(receiver);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.48, 12), slideMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.5);
    group.add(barrel);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 12), polymerMat);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.025, -0.78);
    group.add(suppressor);

    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.24, 14), polymerMat);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.088, -0.08);
    group.add(scopeTube);

    const scopeRing = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.028), accentMat);
    scopeRing.position.set(0, 0.064, -0.04);
    group.add(scopeRing);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.14, 0.075), polymerMat);
    mag.position.set(0, -0.085, -0.1);
    group.add(mag);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.06), polymerMat);
    grip.position.set(0, -0.06, 0.1);
    grip.rotation.x = -0.22;
    group.add(grip);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.082, 0.095), gloveMat);
    hand.position.set(0, -0.065, 0.11);
    group.add(hand);
    return group;
  }

  if (weaponId === 'kriss') {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.42), slideMat);
    upper.position.set(0, 0.02, -0.05);
    group.add(upper);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.14, 0.16), polymerMat);
    housing.position.set(0, -0.06, -0.14);
    housing.rotation.x = 0.22;
    group.add(housing);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.2, 0.052), polymerMat);
    mag.position.set(0, -0.17, -0.17);
    mag.rotation.x = 0.22;
    group.add(mag);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 12), slideMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.01, -0.32);
    group.add(barrel);

    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.042, 0.075), slideMat);
    sight.position.set(0, 0.078, -0.02);
    group.add(sight);

    const sightDot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.008), accentMat);
    sightDot.position.set(0, 0.082, -0.055);
    group.add(sightDot);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.065), polymerMat);
    grip.position.set(0, -0.06, 0.09);
    grip.rotation.x = -0.22;
    group.add(grip);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.1), gloveMat);
    hand.position.set(0, -0.065, 0.1);
    group.add(hand);
  } else {
    const isMk23 = weaponId === 'mk_23';
    const slideLen = isMk23 ? 0.31 : 0.25;

    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.046, slideLen), slideMat);
    slide.position.set(0, 0.022, -slideLen * 0.32);
    group.add(slide);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, slideLen * 0.92), polymerMat);
    frame.position.set(0, -0.012, -slideLen * 0.28);
    group.add(frame);

    if (isMk23) {
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 12), slideMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.018, -0.29);
      group.add(muzzle);
    }

    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.016), slideMat);
    rearSight.position.set(0, 0.05, 0.035);
    group.add(rearSight);

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.014), accentMat);
    frontSight.position.set(0, 0.05, -slideLen * 0.78);
    group.add(frontSight);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.125, 0.058), polymerMat);
    grip.position.set(0, -0.075, 0.03);
    grip.rotation.x = -0.24;
    group.add(grip);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.08, 0.095), gloveMat);
    hand.position.set(0, -0.078, 0.04);
    group.add(hand);
  }

  return group;
}

/**
 * Builds the FPS TDM Map arena (replaces the old proving ground completely):
 * sets up outdoor sunlit lighting, sky dome, exact TDM collision AABBs,
 * and loads the user's real tdm_map.gltf (Brick, Concrete, Containers, Crates, Team Red/Blue bases).
 */
export function buildTdmArena(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): { result: ArenaBuildResult; shadowTexture: THREE.CanvasTexture } {
  const disposables: Array<{ dispose: () => void }> = [];
  const arenaGroup = new THREE.Group();
  arenaGroup.name = 'tdm_arena_root';
  scene.add(arenaGroup);
  const obstacles: BoxObstacle[] = [...TDM_MAP_OBSTACLES];
  const shootableMeshes: THREE.Object3D[] = [];

  // Upgraded BGMI daylight sky dome with clouds, solar halo & matched atmospheric horizon fog
  const sky = createSkyDome();
  scene.add(sky);
  disposables.push(sky.geometry, sky.material as THREE.Material);
  scene.background = new THREE.Color(0xdbe5ef);
  const fog = new THREE.FogExp2(0xd8e2ec, 0.002);
  scene.fog = fog;

  // Warm golden sun key light + vibrant sky hemisphere + crisp shadow bounce
  const hemi = new THREE.HemisphereLight(0xcbe4ff, 0x6b6052, 1.12);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1cf, 2.75);
  sun.position.set(30, 52, 26);
  if (!isSoftwareGl) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 140;
    const d = 46;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
  }
  scene.add(sun);

  // Crisp cool rim/fill light from the opposite angle so brick walls, crates & operatives pop with 3D depth
  const fillLight = new THREE.DirectionalLight(0x8fb8e8, 0.86);
  fillLight.position.set(-28, 26, -34);
  scene.add(fillLight);

  // Temporary concrete safety deck directly under y=0 so the brief initial frame before GLTF resolves is grounded
  const safetyGeo = new THREE.PlaneGeometry(66, 82);
  const safetyMat = new THREE.MeshStandardMaterial({
    color: 0x6b6c6a,
    roughness: 0.92,
    metalness: 0.04,
  });
  const safetyFloor = new THREE.Mesh(safetyGeo, safetyMat);
  safetyFloor.rotation.x = -Math.PI / 2;
  safetyFloor.position.y = -0.03;
  safetyFloor.userData = { surface: 'concrete' };
  arenaGroup.add(safetyFloor);
  shootableMeshes.push(safetyFloor);
  disposables.push(safetyGeo, safetyMat);

  // Load the real fps-tdm-map GLTF (64m x 80m enclosed brick & concrete TDM arena)
  // High anisotropic filtering keeps ground/wall textures razor-sharp at every angle (zero distance blur)
  const tunedAniso = Math.min(12, Math.max(1, renderer.capabilities.getMaxAnisotropy()));
  const loader = new GLTFLoader();
  loader.load(
    TDM_MAP_GLTF_URL,
    (gltf) => {
      const mapRoot = gltf.scene;
      mapRoot.name = 'fps_tdm_map';

      mapRoot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const meshName = mesh.name || obj.parent?.name || '';
          const isFloor = /TDM_Map_1$/i.test(meshName);
          const isContainer = /TDM_Map_9$/i.test(meshName);
          const isCrate = /TDM_Map_10$/i.test(meshName);

          mesh.castShadow = !isSoftwareGl && !isFloor;
          mesh.receiveShadow = !isSoftwareGl;
          mesh.userData = { surface: isContainer ? 'metal' : 'concrete' };

          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat) continue;
            const std = mat as THREE.MeshStandardMaterial;
            if (std.map) {
              std.map.colorSpace = THREE.SRGBColorSpace;
              std.map.anisotropy = tunedAniso;
              std.map.minFilter = THREE.LinearMipmapLinearFilter;
              std.map.magFilter = THREE.LinearFilter;
              std.map.needsUpdate = true;
            }
            if ('roughness' in std) {
              std.roughness = isContainer ? 0.38 : isCrate ? 0.72 : isFloor ? 0.8 : 0.75;
            }
            if ('metalness' in std) {
              std.metalness = isContainer ? 0.58 : 0.08;
            }
            if ('envMapIntensity' in std) {
              const baseEnv = isContainer ? 1.25 : 0.82;
              std.userData.baseEnvMapIntensity = baseEnv;
              std.envMapIntensity = baseEnv;
            }
            std.needsUpdate = true;
          }

          shootableMeshes.push(mesh);
        }
      });

      arenaGroup.add(mapRoot);
      // Always-on FPS Booster: freeze static arena world matrices so Three.js skips redundant per-frame matrix math
      mapRoot.updateMatrixWorld(true);
      mapRoot.traverse((obj) => {
        obj.matrixAutoUpdate = false;
      });
      safetyFloor.visible = false;
    },
    undefined,
    () => {
      // Keep safety floor visible if network fetch is interrupted
    },
  );

  const shadowTexture = createRadialShadowTexture();
  disposables.push(shadowTexture);

  return {
    result: {
      root: arenaGroup,
      obstacles,
      shootableMeshes,
      disposables,
      lighting: { hemi, sun, fillLight, fog },
    },
    shadowTexture,
  };
}

/**
 * Loads the real Godot barrel GLTF model once and normalizes it to ~1.32m height pivoted at y=0.
 */
export function loadBarrelGltfTemplate(): Promise<THREE.Group | null> {
  return new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      '/assets/models/barrel/scene.gltf',
      (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetHeight = 1.32;
        const scale = size.y > 0.001 ? targetHeight / size.y : 0.02;
        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        const wrapper = new THREE.Group();
        wrapper.add(root);
        wrapper.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        resolve(wrapper);
      },
      undefined,
      () => resolve(null),
    );
  });
}
