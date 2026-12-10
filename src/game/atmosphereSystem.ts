import * as THREE from 'three';
import {
  computeAtmosphereConfig,
  type AtmosphereConfig,
  type AtmosphereSceneMode,
  type GraphicsModeId,
} from './fpsRules';

export interface ArenaAtmosphereRig {
  root: THREE.Group;
  mistMaterial: THREE.ShaderMaterial;
  beamMaterial: THREE.ShaderMaterial;
  particleMaterial: THREE.ShaderMaterial;
  disposables: Array<{ dispose: () => void }>;
  elapsed: number;
  currentConfig: AtmosphereConfig;
  targetFogColor: THREE.Color;
  targetMistColor: THREE.Color;
  targetBeamColor: THREE.Color;
  targetDustColor: THREE.Color;
  targetEmberColor: THREE.Color;
}

const _sunDir = new THREE.Vector3(30, 52, 26).normalize();
const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * Deterministic PRNG so volumetric shafts, mist sheets, and dust particles
 * always frame hero sightlines cleanly across TDM & Zombie Survival.
 */
function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds cinematic dynamic volumetric fog banks, god-ray sunbeam shafts,
 * and GPU-animated atmospheric dust motes & glowing embers for the TDM / Zombie map.
 */
export function createArenaAtmosphere(
  initialGraphics: GraphicsModeId,
): ArenaAtmosphereRig {
  const root = new THREE.Group();
  root.name = 'arena_volumetric_atmosphere';
  const disposables: Array<{ dispose: () => void }> = [];
  const cfg = computeAtmosphereConfig({ mode: 'title', graphicsMode: initialGraphics });

  // 1. Drifting Ground-Level Volumetric Fog Sheets (Dual-Octave Scrolling FBM Noise + Soft Radial Fade)
  const mistMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uWindSpeed: { value: cfg.windSpeed },
      uColor: { value: new THREE.Color(cfg.groundMistColorHex) },
      uOpacity: { value: cfg.groundMistOpacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vCamDist;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vCamDist = distance(cameraPosition, worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWindSpeed;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vCamDist;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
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
        vec2 centered = vUv - vec2(0.5);
        float radial = smoothstep(0.5, 0.14, length(centered));
        vec2 drift1 = vUv * 2.6 + vec2(uTime * 0.055 * uWindSpeed, -uTime * 0.032 * uWindSpeed);
        vec2 drift2 = vUv * 4.8 + vec2(-uTime * 0.042 * uWindSpeed, uTime * 0.048 * uWindSpeed);
        float wisps = noise2(drift1) * 0.62 + noise2(drift2) * 0.38;
        float fogDensity = smoothstep(0.28, 0.82, wisps) * radial;
        // Fade softly when very close to player camera so aiming remains razor-clear
        float nearFade = smoothstep(2.2, 7.5, vCamDist);
        float alpha = fogDensity * uOpacity * nearFade;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  disposables.push(mistMaterial);

  const mistGeo = new THREE.PlaneGeometry(24, 24);
  disposables.push(mistGeo);

  const mistPlacements: ReadonlyArray<readonly [number, number, number, number]> = [
    [0, 0.72, 16, 1.05],
    [-11, 0.85, 11, 0.95],
    [11, 0.85, 11, 0.95],
    [0, 1.15, 0, 1.25],
    [-16, 0.9, -2, 1.0],
    [16, 0.9, -2, 1.0],
    [0, 0.82, -16, 1.1],
    [-11, 1.35, -14, 0.95],
    [11, 1.35, -14, 0.95],
    [0, 2.05, 8, 1.2],
  ];

  for (let i = 0; i < mistPlacements.length; i++) {
    const [mx, my, mz, mScale] = mistPlacements[i];
    const sheet = new THREE.Mesh(mistGeo, mistMaterial);
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = (i * 0.67) % (Math.PI * 2);
    sheet.position.set(mx, my, mz);
    sheet.scale.setScalar(mScale);
    sheet.renderOrder = 2;
    sheet.frustumCulled = false;
    root.add(sheet);
  }

  // 2. Volumetric Sunbeam / God-Ray Light Shafts (Fresnel Edge Softening + Shimmer Striations)
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(cfg.sunbeamColorHex) },
      uOpacity: { value: cfg.sunbeamOpacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Smooth grazing falloff so shaft silhouette dissolves organically at edges
        float facing = abs(dot(viewDir, normalize(vNormalWorld)));
        float edgeSoft = pow(facing, 1.65);

        // Smooth fade at top & ground contact
        float verticalFade = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));

        // Animated light-shaft dust streaks
        float streaks = 0.72
          + 0.18 * sin(vUv.x * 25.1327 + uTime * 0.45)
          + 0.10 * sin(vUv.x * 50.2654 - uTime * 0.68 + vUv.y * 5.0);

        float alpha = edgeSoft * verticalFade * streaks * uOpacity;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  disposables.push(beamMaterial);

  const beamGeo = new THREE.CylinderGeometry(1.15, 4.1, 24, 14, 1, true);
  disposables.push(beamGeo);

  const beamQuat = new THREE.Quaternion().setFromUnitVectors(_upAxis, _sunDir);
  const beamPositions: ReadonlyArray<readonly [number, number, number, number]> = [
    [-4.5, 9.5, 14.5, 0.95],
    [5.5, 9.8, 11.5, 1.0],
    [0.0, 10.2, 0.5, 1.2],
    [-15.0, 9.6, 4.0, 0.92],
    [15.0, 9.6, -4.0, 0.92],
    [-4.0, 9.5, -14.0, 0.98],
    [6.0, 9.6, -16.5, 0.94],
  ];

  for (let i = 0; i < beamPositions.length; i++) {
    const [bx, by, bz, bScale] = beamPositions[i];
    const shaft = new THREE.Mesh(beamGeo, beamMaterial);
    shaft.position.set(bx, by, bz);
    shaft.quaternion.copy(beamQuat);
    shaft.scale.set(bScale, 1, bScale);
    shaft.renderOrder = 3;
    shaft.frustumCulled = false;
    root.add(shaft);
  }

  // 3. GPU-Animated Atmospheric Lighting Particles (Sunlit Dust Motes + Glowing Rising Embers)
  const particleCount = 260;
  const rand = createSeededRandom(20261209);
  const positions = new Float32Array(particleCount * 3);
  const scales = new Float32Array(particleCount);
  const phases = new Float32Array(particleCount);
  const kinds = new Float32Array(particleCount); // 0 = dust mote, 1 = glowing ember

  for (let i = 0; i < particleCount; i++) {
    const i3 = i * 3;
    // Concentrate extra hero particles around central & courtyard sightlines while covering full arena
    const tightZone = i < 90;
    positions[i3] = tightZone ? (rand() - 0.5) * 32 : (rand() - 0.5) * 60;
    positions[i3 + 1] = 0.5 + rand() * (tightZone ? 6.5 : 10.5);
    positions[i3 + 2] = tightZone ? (rand() - 0.5) * 36 + 6 : (rand() - 0.5) * 74;

    const isEmber = i % 3 === 0 ? 1.0 : 0.0;
    kinds[i] = isEmber;
    scales[i] = isEmber > 0.5 ? 11.0 + rand() * 14.0 : 15.0 + rand() * 20.0;
    phases[i] = rand() * Math.PI * 2;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  particleGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  particleGeo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
  disposables.push(particleGeo);

  const particleMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uWindSpeed: { value: cfg.windSpeed },
      uDustColor: { value: new THREE.Color(cfg.dustColorHex) },
      uEmberColor: { value: new THREE.Color(cfg.emberColorHex) },
      uOpacity: { value: cfg.particleOpacity },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uWindSpeed;
      attribute float aScale;
      attribute float aPhase;
      attribute float aKind;
      varying float vKind;
      varying float vTwinkle;

      void main() {
        vec3 p = position;
        float t = uTime * uWindSpeed;

        // Horizontal atmospheric breeze + organic swirl
        p.x += sin(t * 0.48 + aPhase) * 1.45 + cos(t * 0.25 + p.z * 0.08) * 0.75;
        p.z += cos(t * 0.42 + aPhase * 1.3) * 1.45;

        if (aKind > 0.5) {
          // Luminous embers rise continuously and wrap cleanly
          p.y = mod(p.y + t * 0.85 + aPhase, 10.5) + 0.35;
          vTwinkle = 0.55 + 0.45 * sin(uTime * 4.2 + aPhase * 3.0);
        } else {
          // Sunlit dust motes drift softly up & down
          p.y += sin(t * 0.62 + aPhase * 2.1) * 0.65;
          vTwinkle = 0.45 + 0.35 * sin(uTime * 1.9 + aPhase * 2.0);
        }

        vKind = aKind;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float dist = max(2.2, -mvPosition.z);
        gl_PointSize = clamp(aScale * (12.0 / dist), 2.5, 22.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uDustColor;
      uniform vec3 uEmberColor;
      uniform float uOpacity;
      varying float vKind;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        // Soft luminous bokeh core + halo
        float core = exp(-d * d * 18.0);
        float halo = smoothstep(0.5, 0.06, d) * 0.55;
        float shape = mix(halo + core * 0.45, core + halo * 0.65, vKind);

        vec3 col = mix(uDustColor, uEmberColor, vKind);
        // Bright hot center for embers
        col += vec3(1.0, 0.92, 0.72) * core * vKind * 0.55;

        float alpha = shape * vTwinkle * uOpacity * mix(0.58, 0.92, vKind);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  disposables.push(particleMaterial);

  const particlePoints = new THREE.Points(particleGeo, particleMaterial);
  particlePoints.renderOrder = 4;
  particlePoints.frustumCulled = false;
  root.add(particlePoints);

  return {
    root,
    mistMaterial,
    beamMaterial,
    particleMaterial,
    disposables,
    elapsed: 0,
    currentConfig: cfg,
    targetFogColor: new THREE.Color(cfg.fogColorHex),
    targetMistColor: new THREE.Color(cfg.groundMistColorHex),
    targetBeamColor: new THREE.Color(cfg.sunbeamColorHex),
    targetDustColor: new THREE.Color(cfg.dustColorHex),
    targetEmberColor: new THREE.Color(cfg.emberColorHex),
  };
}

/**
 * Updates volumetric fog density, horizon haze tint, sunbeams, and lighting particles
 * smoothly every frame (zero GC allocations).
 */
export function updateArenaAtmosphere(
  rig: ArenaAtmosphereRig,
  fog: THREE.FogExp2,
  dt: number,
  mode: AtmosphereSceneMode,
  wave: number,
  graphicsMode: GraphicsModeId,
): void {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  rig.elapsed += clampedDt;

  const nextCfg = computeAtmosphereConfig({ mode, wave, graphicsMode });
  rig.currentConfig = nextCfg;

  const damp = 1 - Math.exp(-3.2 * Math.max(0.016, clampedDt));

  rig.targetFogColor.setHex(nextCfg.fogColorHex);
  fog.color.lerp(rig.targetFogColor, damp);

  // Subtle dynamic volumetric fog breathing wave
  const fogBreath = Math.sin(rig.elapsed * 0.42) * nextCfg.fogPulseAmp;
  const targetDensity = Math.max(0.0012, nextCfg.baseFogDensity + fogBreath);
  fog.density += (targetDensity - fog.density) * damp;

  // Update ground mist shader uniforms
  rig.mistMaterial.uniforms.uTime.value = rig.elapsed;
  rig.mistMaterial.uniforms.uWindSpeed.value = nextCfg.windSpeed;
  rig.targetMistColor.setHex(nextCfg.groundMistColorHex);
  (rig.mistMaterial.uniforms.uColor.value as THREE.Color).lerp(rig.targetMistColor, damp);
  rig.mistMaterial.uniforms.uOpacity.value +=
    (nextCfg.groundMistOpacity - (rig.mistMaterial.uniforms.uOpacity.value as number)) * damp;

  // Update volumetric sunbeam uniforms
  rig.beamMaterial.uniforms.uTime.value = rig.elapsed;
  rig.targetBeamColor.setHex(nextCfg.sunbeamColorHex);
  (rig.beamMaterial.uniforms.uColor.value as THREE.Color).lerp(rig.targetBeamColor, damp);
  const beamBreath = 1.0 + Math.sin(rig.elapsed * 0.55) * 0.08;
  const targetBeamOpacity = nextCfg.sunbeamOpacity * beamBreath;
  rig.beamMaterial.uniforms.uOpacity.value +=
    (targetBeamOpacity - (rig.beamMaterial.uniforms.uOpacity.value as number)) * damp;

  // Update GPU lighting particles uniforms
  rig.particleMaterial.uniforms.uTime.value = rig.elapsed;
  rig.particleMaterial.uniforms.uWindSpeed.value = nextCfg.windSpeed;
  rig.targetDustColor.setHex(nextCfg.dustColorHex);
  rig.targetEmberColor.setHex(nextCfg.emberColorHex);
  (rig.particleMaterial.uniforms.uDustColor.value as THREE.Color).lerp(rig.targetDustColor, damp);
  (rig.particleMaterial.uniforms.uEmberColor.value as THREE.Color).lerp(rig.targetEmberColor, damp);
  rig.particleMaterial.uniforms.uOpacity.value +=
    (nextCfg.particleOpacity - (rig.particleMaterial.uniforms.uOpacity.value as number)) * damp;
}
