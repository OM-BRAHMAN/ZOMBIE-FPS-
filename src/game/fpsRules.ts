export type WeaponId = 'mk_23' | 'glock_17' | 'kriss' | 'lr9_marksman';

export interface WeaponConfig {
  id: WeaponId;
  slot: number;
  label: string;
  role: string;
  firerate: number; // Godot firerate multiplier
  shotCooldown: number; // Seconds between shots
  maxBullets: number;
  startAmmo: number; // Limited starting reserve ammo
  maxReserveAmmo: number; // Hard cap for reserve ammo pickups
  pickupAmmo: number; // Ammo granted by an ammo drop
  damage: number;
  reloadDuration: number;
  recoilPitch: number;
  recoilYaw: number;
  adsFov: number;
  modelUrl: string;
  shootAudioUrl: string;
  reloadAudioUrl: string;
  drawAudioUrl: string;
  outAudioUrl: string;
}

export const WEAPON_CONFIGS: readonly WeaponConfig[] = [
  {
    id: 'mk_23',
    slot: 1,
    label: 'MK 23',
    role: 'Heavy Pistol',
    firerate: 2.0,
    shotCooldown: 0.34,
    maxBullets: 12,
    startAmmo: 36,
    maxReserveAmmo: 72,
    pickupAmmo: 12,
    damage: 45,
    reloadDuration: 1.2,
    recoilPitch: 0.044,
    recoilYaw: 0.014,
    adsFov: 44,
    modelUrl: '/assets/models/weapons/mk_23/scene.gltf',
    shootAudioUrl: '/assets/audios/weapons/mk_23/fire.ogg',
    reloadAudioUrl: '/assets/audios/weapons/mk_23/reload.ogg',
    drawAudioUrl: '/assets/audios/weapons/mk_23/draw.ogg',
    outAudioUrl: '/assets/audios/weapons/mk_23/out.ogg',
  },
  {
    id: 'glock_17',
    slot: 2,
    label: 'Glock 17',
    role: 'Tactical Sidearm',
    firerate: 3.0,
    shotCooldown: 0.22,
    maxBullets: 12,
    startAmmo: 48,
    maxReserveAmmo: 84,
    pickupAmmo: 16,
    damage: 36,
    reloadDuration: 1.15,
    recoilPitch: 0.032,
    recoilYaw: 0.012,
    adsFov: 45,
    modelUrl: '/assets/models/weapons/glock_17/scene.gltf',
    shootAudioUrl: '/assets/audios/weapons/glock_17/fire.ogg',
    reloadAudioUrl: '/assets/audios/weapons/glock_17/reload.ogg',
    drawAudioUrl: '/assets/audios/weapons/glock_17/draw.ogg',
    outAudioUrl: '/assets/audios/weapons/glock_17/out.ogg',
  },
  {
    id: 'kriss',
    slot: 3,
    label: 'Kriss Vector',
    role: 'Rapid SMG',
    firerate: 6.0,
    shotCooldown: 0.1,
    maxBullets: 32,
    startAmmo: 64,
    maxReserveAmmo: 128,
    pickupAmmo: 32,
    damage: 26,
    reloadDuration: 1.45,
    recoilPitch: 0.025,
    recoilYaw: 0.016,
    adsFov: 40,
    modelUrl: '/assets/models/weapons/kriss/scene.gltf',
    shootAudioUrl: '/assets/audios/weapons/kriss/shoot.ogg',
    reloadAudioUrl: '/assets/audios/weapons/kriss/reload.ogg',
    drawAudioUrl: '/assets/audios/weapons/kriss/draw.ogg',
    outAudioUrl: '/assets/audios/weapons/kriss/out.ogg',
  },
  {
    id: 'lr9_marksman',
    slot: 5,
    label: 'LR-9 Marksman',
    role: 'OpenStrike 4x Sniper',
    firerate: 1.5,
    shotCooldown: 0.68,
    maxBullets: 8,
    startAmmo: 24,
    maxReserveAmmo: 48,
    pickupAmmo: 8,
    damage: 88,
    reloadDuration: 1.75,
    recoilPitch: 0.068,
    recoilYaw: 0.014,
    adsFov: 22,
    modelUrl: '/assets/models/weapons/lr9_marksman/dmr.glb',
    shootAudioUrl: '/assets/audios/weapons/lr9_marksman/fire.ogg',
    reloadAudioUrl: '/assets/audios/weapons/lr9_marksman/reload.ogg',
    drawAudioUrl: '/assets/audios/weapons/lr9_marksman/draw.ogg',
    outAudioUrl: '/assets/audios/weapons/lr9_marksman/out.ogg',
  },
] as const;

export interface WeaponRuntimeState {
  id: WeaponId;
  bullets: number;
  ammo: number;
  maxBullets: number;
  cooldownTimer: number;
  reloadTimer: number;
  drawTimer: number;
}

export function createInitialArsenal(): Record<WeaponId, WeaponRuntimeState> {
  const out = {} as Record<WeaponId, WeaponRuntimeState>;
  for (const cfg of WEAPON_CONFIGS) {
    out[cfg.id] = {
      id: cfg.id,
      bullets: cfg.maxBullets,
      ammo: cfg.startAmmo,
      maxBullets: cfg.maxBullets,
      cooldownTimer: 0,
      reloadTimer: 0,
      drawTimer: 0,
    };
  }
  return out;
}

export function getWeaponConfig(id: WeaponId): WeaponConfig {
  const found = WEAPON_CONFIGS.find((w) => w.id === id);
  return found ?? WEAPON_CONFIGS[0];
}

export type AmmoColorTier = 'normal' | 'warning' | 'critical';

/**
 * Matches Godot hud.gd thresholds:
 * < max_bullets / 4 => red (#ff0000)
 * < max_bullets / 2 => amber (#dd761b)
 * otherwise => white (#ffffff)
 */
export function getAmmoColorTier(bullets: number, maxBullets: number): AmmoColorTier {
  if (bullets < maxBullets / 4) return 'critical';
  if (bullets < maxBullets / 2) return 'warning';
  return 'normal';
}

export type FireOutcome = 'fired' | 'empty' | 'busy';

export function attemptFire(state: WeaponRuntimeState, config: WeaponConfig): FireOutcome {
  if (state.reloadTimer > 0 || state.drawTimer > 0 || state.cooldownTimer > 0) {
    return 'busy';
  }
  if (state.bullets <= 0) {
    state.cooldownTimer = 0.25;
    return 'empty';
  }
  state.bullets -= 1;
  state.cooldownTimer = config.shotCooldown;
  return 'fired';
}

export function attemptReload(state: WeaponRuntimeState, config: WeaponConfig): boolean {
  if (state.reloadTimer > 0 || state.drawTimer > 0) return false;
  if (state.bullets >= state.maxBullets || state.ammo <= 0) return false;
  state.reloadTimer = config.reloadDuration;
  return true;
}

/**
 * Returns true when the equipped magazine is completely empty, reserve ammo is available,
 * and the weapon is not currently reloading or drawing — triggers BGMI-style auto-reload.
 */
export function shouldAutoReload(state: WeaponRuntimeState): boolean {
  return state.bullets <= 0 && state.ammo > 0 && state.reloadTimer <= 0 && state.drawTimer <= 0;
}

export type ActiveHandMode = 'weapon' | 'knife' | 'grenade';

export const KNIFE_DAMAGE = 85;
export const KNIFE_HEADSHOT_DAMAGE = 140;
export const KNIFE_RANGE = 3.4;
export const KNIFE_SLASH_COOLDOWN = 0.44;
export const KNIFE_SLASH_DURATION = 0.34;

/**
 * Returns true when every firearm in the player's arsenal has 0 magazine + 0 reserve ammo.
 */
export function areAllFirearmsEmpty(arsenal: Record<WeaponId, WeaponRuntimeState>): boolean {
  for (const cfg of WEAPON_CONFIGS) {
    const st = arsenal[cfg.id];
    if (st.bullets > 0 || st.ammo > 0) return false;
  }
  return true;
}

/**
 * Determines whether the player should automatically switch to the Combat Knife
 * when ammo runs out (either all guns are completely dry, or the active gun is 0/0
 * and the player pulls the trigger again).
 */
export function shouldAutoSwitchToKnife(
  arsenal: Record<WeaponId, WeaponRuntimeState>,
  activeWeaponId: WeaponId,
  pressedFireOnEmpty = false,
): boolean {
  const active = arsenal[activeWeaponId];
  if (!active || active.bullets > 0 || active.ammo > 0 || active.reloadTimer > 0) {
    return false;
  }
  if (areAllFirearmsEmpty(arsenal)) return true;
  return pressedFireOnEmpty;
}

export function tickWeaponTimers(state: WeaponRuntimeState, dt: number): { reloadCompleted: boolean } {
  let reloadCompleted = false;
  if (state.cooldownTimer > 0) {
    state.cooldownTimer = Math.max(0, state.cooldownTimer - dt);
  }
  if (state.drawTimer > 0) {
    state.drawTimer = Math.max(0, state.drawTimer - dt);
  }
  if (state.reloadTimer > 0) {
    state.reloadTimer = Math.max(0, state.reloadTimer - dt);
    if (state.reloadTimer === 0) {
      const needed = state.maxBullets - state.bullets;
      const transfer = Math.min(needed, state.ammo);
      state.bullets += transfer;
      state.ammo -= transfer;
      reloadCompleted = true;
    }
  }
  return { reloadCompleted };
}

/**
 * Replenishes limited reserve ammo from a zombie Ammo Crate drop.
 * Grants primary pack to active weapon and a smaller backup pack to sidearms.
 */
export function applyAmmoPickup(
  arsenal: Record<WeaponId, WeaponRuntimeState>,
  activeWeaponId: WeaponId,
): { activeAdded: number; totalAdded: number } {
  let activeAdded = 0;
  let totalAdded = 0;

  for (const cfg of WEAPON_CONFIGS) {
    const st = arsenal[cfg.id];
    const grant = cfg.id === activeWeaponId ? cfg.pickupAmmo : Math.max(6, Math.round(cfg.pickupAmmo * 0.45));
    const room = Math.max(0, cfg.maxReserveAmmo - st.ammo);
    const added = Math.min(grant, room);
    st.ammo += added;
    totalAdded += added;
    if (cfg.id === activeWeaponId) {
      activeAdded = added;
    }
  }

  return { activeAdded, totalAdded };
}

export function computeArsenalAmmoRatio(arsenal: Record<WeaponId, WeaponRuntimeState>): number {
  let current = 0;
  let max = 0;
  for (const cfg of WEAPON_CONFIGS) {
    const st = arsenal[cfg.id];
    current += st.bullets + st.ammo;
    max += cfg.maxBullets + cfg.maxReserveAmmo;
  }
  return max > 0 ? current / max : 1;
}

export interface JoystickOutput {
  x: number; // -1 (left) to +1 (right)
  y: number; // -1 (forward/up) to +1 (backward/down)
  knobX: number; // pixel offset X clamped to radius
  knobY: number; // pixel offset Y clamped to radius
  magnitude: number; // 0..1
  autoSprint: boolean;
}

export function computeJoystickInput(
  dx: number,
  dy: number,
  radius: number,
  deadzone = 0.14,
  autoSprintThreshold = 0.85,
): JoystickOutput {
  const safeRadius = Math.max(1, radius);
  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, safeRadius);
  const scale = dist > 0 ? clampedDist / dist : 0;
  const knobX = dx * scale;
  const knobY = dy * scale;
  const normMag = clampedDist / safeRadius;

  if (normMag < deadzone) {
    return { x: 0, y: 0, knobX, knobY, magnitude: 0, autoSprint: false };
  }

  const rescaled = (normMag - deadzone) / (1 - deadzone);
  const dirX = dist > 0 ? dx / dist : 0;
  const dirY = dist > 0 ? dy / dist : 0;
  const x = dirX * rescaled;
  const y = dirY * rescaled;
  const autoSprint = y < -autoSprintThreshold && Math.abs(x) < 0.55;

  return {
    x,
    y,
    knobX,
    knobY,
    magnitude: rescaled,
    autoSprint,
  };
}

export const MAX_PITCH_RAD = (85 * Math.PI) / 180;

export const DEFAULT_TOUCH_SENSITIVITY = 0.0062;
export const DEFAULT_MOUSE_SENSITIVITY = 0.0031;

export function computeMouseSensitivity(touchSensitivity: number): number {
  const safeTouch = Number.isFinite(touchSensitivity) ? Math.max(0.002, Math.min(0.014, touchSensitivity)) : DEFAULT_TOUCH_SENSITIVITY;
  return Number((DEFAULT_MOUSE_SENSITIVITY * (safeTouch / DEFAULT_TOUCH_SENSITIVITY)).toFixed(6));
}

export function applyLookDelta(
  yaw: number,
  pitch: number,
  dx: number,
  dy: number,
  sensitivity: number,
): { yaw: number; pitch: number } {
  const nextYaw = yaw - dx * sensitivity;
  const nextPitch = Math.max(
    -MAX_PITCH_RAD,
    Math.min(MAX_PITCH_RAD, pitch - dy * sensitivity),
  );
  return { yaw: nextYaw, pitch: nextPitch };
}

export interface BarrelLogicState {
  id: string;
  x: number;
  z: number;
  durability: number;
  exploded: boolean;
}

export const BARREL_BLAST_RADIUS = 11.5;

/**
 * Matches Godot barrel.gd chain-reaction damage formula:
 * explosion_distance = 5 * distance
 * damage = 300 - explosion_distance
 */
export function computeBarrelSplashDamage(distance: number): number {
  if (distance > BARREL_BLAST_RADIUS) return 0;
  return Math.max(0, Math.round(300 - 5 * distance));
}

export function applyBarrelDamage(
  barrel: BarrelLogicState,
  damage: number,
): { justExploded: boolean } {
  if (barrel.exploded || barrel.durability <= 0) {
    return { justExploded: false };
  }
  barrel.durability -= Math.max(0, damage);
  if (barrel.durability <= 0) {
    barrel.durability = 0;
    barrel.exploded = true;
    return { justExploded: true };
  }
  return { justExploded: false };
}

// ============================================================
// Player Health & Zombie Combat / Wave / Drop Rules
// ============================================================

export const PLAYER_MAX_HP = 100;
export const HP_PICKUP_AMOUNT = 28;
export const HEADSHOT_MULTIPLIER = 2.0;

export function applyPlayerDamage(currentHp: number, damage: number): { hp: number; dead: boolean } {
  const next = Math.max(0, Math.round(currentHp - Math.max(0, damage)));
  return { hp: next, dead: next <= 0 };
}

export function applyPlayerHeal(
  currentHp: number,
  amount: number,
  maxHp = PLAYER_MAX_HP,
): { hp: number; healed: number } {
  const clamped = Math.min(maxHp, Math.round(currentHp + Math.max(0, amount)));
  return { hp: clamped, healed: Math.max(0, clamped - currentHp) };
}

export type ZombieArchetype = 'walker' | 'runner' | 'brute' | 'monster';

export interface ZombieArchetypeSpec {
  archetype: ZombieArchetype;
  maxHp: number;
  speed: number;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  radius: number;
  scale: number;
}

export const ZOMBIE_SPECS: Record<ZombieArchetype, ZombieArchetypeSpec> = {
  walker: {
    archetype: 'walker',
    maxHp: 90,
    speed: 3.1,
    attackDamage: 14,
    attackRange: 1.9,
    attackCooldown: 1.15,
    radius: 0.48,
    scale: 1.0,
  },
  runner: {
    archetype: 'runner',
    maxHp: 65,
    speed: 4.9,
    attackDamage: 11,
    attackRange: 1.8,
    attackCooldown: 0.85,
    radius: 0.44,
    scale: 0.94,
  },
  brute: {
    archetype: 'brute',
    maxHp: 210,
    speed: 2.35,
    attackDamage: 24,
    attackRange: 2.15,
    attackCooldown: 1.45,
    radius: 0.62,
    scale: 1.24,
  },
  monster: {
    archetype: 'monster',
    maxHp: 175,
    speed: 3.45,
    attackDamage: 21,
    attackRange: 2.2,
    attackCooldown: 1.25,
    radius: 0.62,
    scale: 1.0,
  },
};

export interface ZombieLogicState {
  id: string;
  archetype: ZombieArchetype;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  attackAnimTimer: number;
  hitFlashTimer: number;
  flinchTimer: number;
  walkPhase: number;
  dead: boolean;
  deathTimer: number;
  deathDirX: number;
  deathDirZ: number;
}

export type WaveThreatLevel = 'Standard' | 'Elevated' | 'Severe' | 'Extreme' | 'Nightmare';

export interface WaveDifficultyProfile {
  wave: number;
  speedMultiplier: number;
  damageMultiplier: number;
  hpMultiplier: number;
  attackCooldownMultiplier: number;
  threatLevel: WaveThreatLevel;
}

export const WAVE_SCALING_LIMITS = {
  speedPerWave: 0.075,
  maxSpeedBonus: 0.65,
  damagePerWave: 0.12,
  maxDamageBonus: 1.5,
  hpPerWave: 0.12,
  maxHpBonus: 1.8,
  cooldownReductionPerWave: 0.03,
  minCooldownMultiplier: 0.72,
} as const;

/**
 * Dynamically scales zombie movement speed, melee damage output, health,
 * and attack cadence based on the current wave number.
 */
export function computeWaveDifficulty(wave: number): WaveDifficultyProfile {
  const safeWave = Number.isFinite(wave) ? Math.max(1, Math.floor(wave)) : 1;
  const steps = safeWave - 1;

  const speedMultiplier = Number(
    (1 + Math.min(WAVE_SCALING_LIMITS.maxSpeedBonus, steps * WAVE_SCALING_LIMITS.speedPerWave)).toFixed(3),
  );
  const damageMultiplier = Number(
    (1 + Math.min(WAVE_SCALING_LIMITS.maxDamageBonus, steps * WAVE_SCALING_LIMITS.damagePerWave)).toFixed(3),
  );
  const hpMultiplier = Number(
    (1 + Math.min(WAVE_SCALING_LIMITS.maxHpBonus, steps * WAVE_SCALING_LIMITS.hpPerWave)).toFixed(3),
  );
  const attackCooldownMultiplier = Number(
    Math.max(
      WAVE_SCALING_LIMITS.minCooldownMultiplier,
      1 - steps * WAVE_SCALING_LIMITS.cooldownReductionPerWave,
    ).toFixed(3),
  );

  let threatLevel: WaveThreatLevel = 'Standard';
  if (safeWave >= 11) threatLevel = 'Nightmare';
  else if (safeWave >= 8) threatLevel = 'Extreme';
  else if (safeWave >= 5) threatLevel = 'Severe';
  else if (safeWave >= 3) threatLevel = 'Elevated';

  return {
    wave: safeWave,
    speedMultiplier,
    damageMultiplier,
    hpMultiplier,
    attackCooldownMultiplier,
    threatLevel,
  };
}

export function createZombieLogic(
  id: string,
  archetype: ZombieArchetype,
  x: number,
  z: number,
  wave: number,
): ZombieLogicState {
  const spec = ZOMBIE_SPECS[archetype];
  const difficulty = computeWaveDifficulty(wave);
  const maxHp = Math.round(spec.maxHp * difficulty.hpMultiplier);
  const scaledSpeed = Number((spec.speed * difficulty.speedMultiplier).toFixed(3));
  const scaledDamage = Math.max(1, Math.round(spec.attackDamage * difficulty.damageMultiplier));
  const scaledCooldown = Number((spec.attackCooldown * difficulty.attackCooldownMultiplier).toFixed(3));

  return {
    id,
    archetype,
    x,
    z,
    yaw: 0,
    hp: maxHp,
    maxHp,
    speed: scaledSpeed,
    attackDamage: scaledDamage,
    attackRange: spec.attackRange,
    attackCooldown: scaledCooldown,
    attackTimer: 0.35,
    attackAnimTimer: 0,
    hitFlashTimer: 0,
    flinchTimer: 0,
    walkPhase: Math.random() * Math.PI * 2,
    dead: false,
    deathTimer: 0,
    deathDirX: 0,
    deathDirZ: -1,
  };
}

export function getWaveZombieCount(wave: number): number {
  const safeWave = Number.isFinite(wave) ? Math.max(1, Math.floor(wave)) : 1;
  return Math.min(18, 4 + safeWave * 2);
}

export function pickZombieArchetypeForWave(wave: number, index: number): ZombieArchetype {
  // Spawn the Monster_001 FBX apex zombie starting right in Wave 1 (dead-center lane 1) and across higher waves
  if (index === 1 || (wave >= 2 && index % 5 === 1)) return 'monster';
  if (wave >= 2 && index % 4 === 3) return 'runner';
  if (wave >= 3 && index % 5 === 4) return 'brute';
  if (wave === 1 && index === 4) return 'runner';
  return 'walker';
}

export function applyZombieDamage(
  zombie: ZombieLogicState,
  baseDamage: number,
  isHeadshot: boolean,
  knockDirX = 0,
  knockDirZ = -1,
): { dealtDamage: number; justDied: boolean; headshot: boolean } {
  if (zombie.dead || zombie.hp <= 0) {
    return { dealtDamage: 0, justDied: false, headshot: isHeadshot };
  }
  const dealtDamage = Math.max(1, Math.round(baseDamage * (isHeadshot ? HEADSHOT_MULTIPLIER : 1)));
  zombie.hp -= dealtDamage;
  zombie.hitFlashTimer = 0.14;
  zombie.flinchTimer = isHeadshot ? 0.28 : 0.18;

  if (zombie.hp <= 0) {
    zombie.hp = 0;
    zombie.dead = true;
    zombie.deathTimer = 0;
    const len = Math.hypot(knockDirX, knockDirZ) || 1;
    zombie.deathDirX = knockDirX / len;
    zombie.deathDirZ = knockDirZ / len;
    return { dealtDamage, justDied: true, headshot: isHeadshot };
  }
  return { dealtDamage, justDied: false, headshot: isHeadshot };
}

export type DropType = 'hp' | 'ammo';

/**
 * Determines whether a slain zombie drops an HP Medkit, an Ammo Crate, or nothing.
 * Adaptive weights: injured players see more HP drops, low-ammo players see more Ammo drops.
 * Approximately 82% of zombie kills drop a useful supply crate (some HP, some Ammo).
 */
export function determineZombieDrop(
  playerHp: number,
  playerMaxHp: number,
  ammoRatio: number,
  roll: number,
): DropType | null {
  const r = Math.max(0, Math.min(0.9999, roll));
  const hpRatio = playerMaxHp > 0 ? playerHp / playerMaxHp : 1;

  let hpChance = 0.32;
  let ammoChance = 0.5;

  if (hpRatio < 0.55) {
    hpChance = 0.48;
    ammoChance = 0.38;
  } else if (hpRatio >= 0.98) {
    hpChance = 0.22;
    ammoChance = 0.6;
  }

  if (ammoRatio < 0.35) {
    ammoChance = Math.min(0.66, ammoChance + 0.14);
    hpChance = Math.max(0.22, 0.88 - ammoChance);
  }

  if (r < hpChance) return 'hp';
  if (r < hpChance + ammoChance) return 'ammo';
  return null;
}

export function stepZombieAi(
  zombie: ZombieLogicState,
  playerX: number,
  playerZ: number,
  obstacles: readonly BoxObstacle[],
  peers: readonly ZombieLogicState[],
  dt: number,
): { attackedPlayer: boolean; damage: number } {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);

  if (zombie.hitFlashTimer > 0) zombie.hitFlashTimer = Math.max(0, zombie.hitFlashTimer - clampedDt);
  if (zombie.flinchTimer > 0) zombie.flinchTimer = Math.max(0, zombie.flinchTimer - clampedDt);
  if (zombie.attackAnimTimer > 0) {
    zombie.attackAnimTimer = Math.max(0, zombie.attackAnimTimer - clampedDt);
  }

  if (zombie.dead) {
    zombie.deathTimer += clampedDt;
    return { attackedPlayer: false, damage: 0 };
  }

  if (zombie.attackTimer > 0) {
    zombie.attackTimer = Math.max(0, zombie.attackTimer - clampedDt);
  }

  const dx = playerX - zombie.x;
  const dz = playerZ - zombie.z;
  const dist = Math.hypot(dx, dz);

  // Smoothly turn to face player
  const targetYaw = Math.atan2(dx, dz);
  let yawDiff = targetYaw - zombie.yaw;
  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
  zombie.yaw += yawDiff * (1 - Math.exp(-8 * clampedDt));

  let attackedPlayer = false;
  let damage = 0;

  // Melee attack check
  if (dist <= zombie.attackRange) {
    if (zombie.attackTimer <= 0 && zombie.flinchTimer <= 0.06) {
      zombie.attackTimer = zombie.attackCooldown;
      zombie.attackAnimTimer = 0.45;
      attackedPlayer = true;
      damage = zombie.attackDamage;
    }
  } else {
    // Advance toward player with brief slow-down during hit flinch
    const flinchSlow = zombie.flinchTimer > 0 ? 0.35 : 1.0;
    const invDist = dist > 0.001 ? 1 / dist : 0;
    let moveX = dx * invDist;
    let moveZ = dz * invDist;

    // Soft separation from other living zombies so hordes fan out naturally
    for (const other of peers) {
      if (other === zombie || other.dead) continue;
      const sx = zombie.x - other.x;
      const sz = zombie.z - other.z;
      const sDistSq = sx * sx + sz * sz;
      const minSep = 1.25;
      if (sDistSq > 0.0001 && sDistSq < minSep * minSep) {
        const sDist = Math.sqrt(sDistSq);
        const push = (minSep - sDist) / minSep;
        moveX += (sx / sDist) * push * 1.4;
        moveZ += (sz / sDist) * push * 1.4;
      }
    }

    const mLen = Math.hypot(moveX, moveZ) || 1;
    let nextX = zombie.x + (moveX / mLen) * zombie.speed * flinchSlow * clampedDt;
    let nextZ = zombie.z + (moveZ / mLen) * zombie.speed * flinchSlow * clampedDt;

    const spec = ZOMBIE_SPECS[zombie.archetype];
    const r = spec.radius;
    const limitX = ARENA_HALF_X - r;
    const limitZ = ARENA_HALF_Z - r;
    nextX = Math.max(-limitX, Math.min(limitX, nextX));
    nextZ = Math.max(-limitZ, Math.min(limitZ, nextZ));

    // Slide around cover / walls
    for (const box of obstacles) {
      const closestX = Math.max(box.minX, Math.min(nextX, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(nextZ, box.maxZ));
      const ox = nextX - closestX;
      const oz = nextZ - closestZ;
      const dSq = ox * ox + oz * oz;
      if (dSq < r * r) {
        const d = Math.sqrt(dSq);
        if (d > 0.0001) {
          const push = r - d;
          nextX += (ox / d) * push;
          nextZ += (oz / d) * push;
        }
      }
    }

    zombie.x = nextX;
    zombie.z = nextZ;
    zombie.walkPhase += clampedDt * zombie.speed * 2.55;
  }

  return { attackedPlayer, damage };
}

// ============================================================
// Device Auto-Detection, Orientation Gate & HUD Layout State
// ============================================================

export interface DeviceProbe {
  hasTouchPoints: boolean;
  coarsePointer: boolean;
  userAgent: string;
}

export function detectIsTouchDevice(probe: DeviceProbe): boolean {
  if (probe.coarsePointer) return true;
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(probe.userAgent)) {
    return true;
  }
  return probe.hasTouchPoints && probe.userAgent.includes('Touch');
}

export function shouldShowRotateOverlay(params: {
  width: number;
  height: number;
  isTouchDevice: boolean;
}): boolean {
  if (params.height <= params.width) return false;
  // Enforce landscape-only on mobile/touch devices and compact portrait viewports
  return params.isTouchDevice || params.width < 900;
}

export interface HudOffset {
  x: number;
  y: number;
}

export type HudControlId =
  | 'fire_right'
  | 'fire_left'
  | 'ads'
  | 'joystick'
  | 'sprint'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'medkit'
  | 'grenade'
  | 'gloo_wall'
  | 'scorestreak'
  | 'weapons'
  | 'vitals'
  | 'chat'
  | 'emote';

export interface HudControlConfig {
  x: number; // -540 .. 540 px offset from default anchor
  y: number; // -360 .. 360 px offset from default anchor
  scale: number; // 0.55 .. 1.85 individual button size multiplier
  opacity: number; // 0.25 .. 1.0 individual button opacity
}

export interface HudControlMeta {
  id: HudControlId;
  label: string;
  shortLabel: string;
  touchOnly?: boolean;
}

export const HUD_CONTROL_META: readonly HudControlMeta[] = [
  { id: 'fire_right', label: 'Right Fire', shortLabel: 'R-FIRE', touchOnly: true },
  { id: 'fire_left', label: 'Left Fire', shortLabel: 'L-FIRE', touchOnly: true },
  { id: 'ads', label: 'Aim / Scope', shortLabel: 'AIM', touchOnly: true },
  { id: 'joystick', label: 'Joystick', shortLabel: 'JOY', touchOnly: true },
  { id: 'sprint', label: 'Sprint Lock', shortLabel: 'SPRINT', touchOnly: true },
  { id: 'jump', label: 'Jump', shortLabel: 'JUMP', touchOnly: true },
  { id: 'crouch', label: 'Crouch / Slide', shortLabel: 'SLIDE', touchOnly: true },
  { id: 'reload', label: 'Reload', shortLabel: 'RELOAD', touchOnly: true },
  { id: 'medkit', label: 'Medkit', shortLabel: 'MEDKIT' },
  { id: 'grenade', label: 'Grenade', shortLabel: 'FRAG' },
  { id: 'gloo_wall', label: 'Gloo Wall', shortLabel: 'GLOO' },
  { id: 'scorestreak', label: 'UAV / Surge', shortLabel: 'STREAK' },
  { id: 'chat', label: 'Chat Button', shortLabel: 'CHAT' },
  { id: 'emote', label: 'Emotes Button', shortLabel: 'EMOTES' },
  { id: 'weapons', label: 'Weapon Deck', shortLabel: 'GUNS' },
  { id: 'vitals', label: 'Match Bar', shortLabel: 'STATS' },
] as const;

export const DEFAULT_HUD_CONTROL_CONFIG: HudControlConfig = {
  x: 0,
  y: 0,
  scale: 1,
  opacity: 1,
};

export function createDefaultHudControls(): Record<HudControlId, HudControlConfig> {
  return {
    fire_right: { ...DEFAULT_HUD_CONTROL_CONFIG },
    fire_left: { ...DEFAULT_HUD_CONTROL_CONFIG },
    ads: { ...DEFAULT_HUD_CONTROL_CONFIG },
    joystick: { ...DEFAULT_HUD_CONTROL_CONFIG },
    sprint: { ...DEFAULT_HUD_CONTROL_CONFIG },
    jump: { ...DEFAULT_HUD_CONTROL_CONFIG },
    crouch: { ...DEFAULT_HUD_CONTROL_CONFIG },
    reload: { ...DEFAULT_HUD_CONTROL_CONFIG },
    medkit: { ...DEFAULT_HUD_CONTROL_CONFIG },
    grenade: { ...DEFAULT_HUD_CONTROL_CONFIG },
    gloo_wall: { ...DEFAULT_HUD_CONTROL_CONFIG },
    scorestreak: { ...DEFAULT_HUD_CONTROL_CONFIG },
    chat: { ...DEFAULT_HUD_CONTROL_CONFIG },
    emote: { ...DEFAULT_HUD_CONTROL_CONFIG },
    weapons: { ...DEFAULT_HUD_CONTROL_CONFIG },
    vitals: { ...DEFAULT_HUD_CONTROL_CONFIG },
  };
}

export interface HudLayoutSettings {
  visible: boolean;
  minimalMode: boolean;
  opacity: number; // 0.35 .. 1.0
  controlScale: number; // 0.78 .. 1.25
  offsets: {
    joystick: HudOffset;
    actions: HudOffset;
    weapons: HudOffset;
    vitals: HudOffset;
  };
  controls: Record<HudControlId, HudControlConfig>;
}

export const DEFAULT_HUD_LAYOUT: HudLayoutSettings = {
  visible: true,
  minimalMode: false,
  opacity: 0.92,
  controlScale: 1.0,
  offsets: {
    joystick: { x: 0, y: 0 },
    actions: { x: 0, y: 0 },
    weapons: { x: 0, y: 0 },
    vitals: { x: 0, y: 0 },
  },
  controls: createDefaultHudControls(),
};

export function clampHudControlConfig(cfg?: Partial<HudControlConfig>): HudControlConfig {
  const xNum = Number(cfg?.x ?? 0);
  const yNum = Number(cfg?.y ?? 0);
  const scaleNum = Number(cfg?.scale ?? 1);
  const opacityNum = Number(cfg?.opacity ?? 1);
  return {
    x: Math.round(Math.max(-540, Math.min(540, Number.isFinite(xNum) ? xNum : 0))),
    y: Math.round(Math.max(-360, Math.min(360, Number.isFinite(yNum) ? yNum : 0))),
    scale: Number(
      Math.max(0.55, Math.min(1.85, Number.isFinite(scaleNum) && scaleNum > 0 ? scaleNum : 1)).toFixed(2),
    ),
    opacity: Number(
      Math.max(0.25, Math.min(1, Number.isFinite(opacityNum) && opacityNum > 0 ? opacityNum : 1)).toFixed(2),
    ),
  };
}

export function clampHudLayout(layout: Partial<HudLayoutSettings>): HudLayoutSettings {
  const clampOffset = (o?: Partial<HudOffset>): HudOffset => ({
    x: Math.max(-220, Math.min(220, Number(o?.x ?? 0) || 0)),
    y: Math.max(-180, Math.min(180, Number(o?.y ?? 0) || 0)),
  });
  const srcControls = (layout.controls ?? {}) as Partial<Record<HudControlId, Partial<HudControlConfig>>>;
  const controls = createDefaultHudControls();
  for (const meta of HUD_CONTROL_META) {
    controls[meta.id] = clampHudControlConfig(srcControls[meta.id]);
  }
  return {
    visible: layout.visible ?? true,
    minimalMode: layout.minimalMode ?? false,
    opacity: Math.max(0.35, Math.min(1, Number(layout.opacity ?? 0.92) || 0.92)),
    controlScale: Math.max(0.78, Math.min(1.25, Number(layout.controlScale ?? 1) || 1)),
    offsets: {
      joystick: clampOffset(layout.offsets?.joystick),
      actions: clampOffset(layout.offsets?.actions),
      weapons: clampOffset(layout.offsets?.weapons),
      vitals: clampOffset(layout.offsets?.vitals),
    },
    controls,
  };
}

export function updateSingleHudControl(
  layout: HudLayoutSettings,
  id: HudControlId,
  patch: Partial<HudControlConfig>,
): HudLayoutSettings {
  const prev = layout.controls?.[id] ?? DEFAULT_HUD_CONTROL_CONFIG;
  return clampHudLayout({
    ...layout,
    controls: {
      ...layout.controls,
      [id]: clampHudControlConfig({ ...prev, ...patch }),
    },
  });
}

export function resetSingleHudControl(
  layout: HudLayoutSettings,
  id: HudControlId,
): HudLayoutSettings {
  return updateSingleHudControl(layout, id, { ...DEFAULT_HUD_CONTROL_CONFIG });
}

/**
 * While editing HUD controls:
 * - Offline / Solo mode pauses background gameplay simulation so zombies cannot attack.
 * - Online Multiplayer (TDM / 1v1 Red Cage) keeps the live match running in real time.
 */
export function shouldPauseSimulationDuringHudEdit(
  mode: 'solo' | 'multiplayer',
  editingHud: boolean,
  isOfflineBotMatch = false,
): boolean {
  return editingHud && (mode === 'solo' || isOfflineBotMatch);
}

// ============================================================
// FEMALE VOICE COMBAT ANNOUNCER (FIRST BLOOD / DOUBLE KILL / STREAKS)
// ============================================================

export type KillCalloutId =
  | 'first_blood'
  | 'double_kill'
  | 'triple_kill'
  | 'unstoppable'
  | 'headshot';

export interface KillCalloutAnnouncement {
  id: KillCalloutId;
  bannerText: string;
  spokenText: string;
  durationSec: number;
}

/**
 * Pure combat announcer resolver.
 * - First kill of a match always announces "First Blood!" (classic BGMI / Free Fire callout).
 * - Multi-kill streaks announce "Double Kill!", "Triple Kill!", and "Unstoppable!".
 * - Standalone headshots announce "Headshot!".
 */
export function resolveKillAnnouncerCallout(params: {
  isFirstBlood: boolean;
  killStreakCount: number;
  headshot: boolean;
}): KillCalloutAnnouncement | null {
  if (params.isFirstBlood) {
    return {
      id: 'first_blood',
      bannerText: params.headshot ? 'FIRST BLOOD · HEADSHOT!' : 'FIRST BLOOD!',
      spokenText: 'First Blood!',
      durationSec: 2.4,
    };
  }
  if (params.killStreakCount >= 4) {
    return {
      id: 'unstoppable',
      bannerText: 'UNSTOPPABLE · 4X STREAK!',
      spokenText: 'Unstoppable!',
      durationSec: 2.5,
    };
  }
  if (params.killStreakCount === 3) {
    return {
      id: 'triple_kill',
      bannerText: 'TRIPLE KILL!',
      spokenText: 'Triple Kill!',
      durationSec: 2.2,
    };
  }
  if (params.killStreakCount === 2) {
    return {
      id: 'double_kill',
      bannerText: params.headshot ? 'DOUBLE KILL · HEADSHOT!' : 'DOUBLE KILL!',
      spokenText: 'Double Kill!',
      durationSec: 2.1,
    };
  }
  if (params.headshot) {
    return {
      id: 'headshot',
      bannerText: 'HEADSHOT!',
      spokenText: 'Headshot!',
      durationSec: 1.6,
    };
  }
  return null;
}

const FEMALE_VOICE_PRIORITY_PATTERNS: readonly RegExp[] = [
  /google uk english female/i,
  /google us english/i,
  /\b(samantha|aria|jenny|zira|victoria|karen|moira|tessa|susan|heera|veena|neerja|sonia|natasha|ava|allison|allie|serena|kate|fiona|emily|emma|olivia)\b/i,
  /\bfemale\b|\bwoman\b/i,
];

/**
 * Picks the clearest female English speechSynthesis voice available on the device.
 */
export function selectPreferredFemaleVoiceName(
  voices: ReadonlyArray<{ name: string; lang: string }>,
): string | null {
  if (!voices || voices.length === 0) return null;
  const englishVoices = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  for (const pattern of FEMALE_VOICE_PRIORITY_PATTERNS) {
    const match = pool.find((v) => pattern.test(v.name));
    if (match) return match.name;
  }
  return pool[0]?.name ?? null;
}

// ============================================================
// Player Kinematics & Arena Collision
// ============================================================

export interface BoxObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PlayerKinematics {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  speed: number;
  eyeHeight: number;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
}

export interface MoveInputState {
  moveX: number; // -1..1 right
  moveZ: number; // -1..1 back (-1 forward)
  sprint: boolean;
  crouch: boolean;
  jumpPressed: boolean;
}

export const PLAYER_RADIUS = 0.55;
export const STAND_EYE_HEIGHT = 1.72;
export const CROUCH_EYE_HEIGHT = 0.96;
export const WALK_SPEED = 9.6;
export const SPRINT_SPEED = 14.4;
export const CROUCH_SPEED = 5.4;
export const GRAVITY = 32.0;
export const JUMP_VELOCITY = 10.6;
export const ARENA_HALF_X = 32;
export const ARENA_HALF_Z = 40;
export const ARENA_HALF_EXTENT = ARENA_HALF_X;

export function createInitialPlayer(): PlayerKinematics {
  return {
    x: 0,
    y: 0,
    z: 31,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0, // Facing straight North (-Z) from Team Red base down the TDM center arena
    pitch: -0.03,
    speed: WALK_SPEED,
    eyeHeight: STAND_EYE_HEIGHT,
    onGround: true,
    coyoteTimer: 0.1,
    jumpBufferTimer: 0,
  };
}

export function stepPlayerMovement(
  player: PlayerKinematics,
  input: MoveInputState,
  obstacles: readonly BoxObstacle[],
  dt: number,
): { jumped: boolean; landed: boolean; horizontalSpeed: number } {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  let jumped = false;
  let landed = false;

  // Target speed & eye height (matches Godot movement.gd with agile BGMI tuning)
  const isMovingForward = input.moveZ < -0.15;
  const effectiveSprint = input.sprint && !input.crouch && isMovingForward;
  const targetSpeed = input.crouch
    ? CROUCH_SPEED
    : effectiveSprint
      ? SPRINT_SPEED
      : WALK_SPEED;
  const speedBlend = 1 - Math.exp(-7 * clampedDt);
  player.speed += (targetSpeed - player.speed) * speedBlend;

  const targetEye = input.crouch ? CROUCH_EYE_HEIGHT : STAND_EYE_HEIGHT;
  const crouchBlend = 1 - Math.exp(-10 * clampedDt);
  player.eyeHeight += (targetEye - player.eyeHeight) * crouchBlend;

  const sinY = Math.sin(player.yaw);
  const cosY = Math.cos(player.yaw);

  let inX = input.moveX;
  let inZ = input.moveZ;
  const len = Math.hypot(inX, inZ);
  if (len > 1) {
    inX /= len;
    inZ /= len;
  }

  const worldDirX = cosY * inX + sinY * inZ;
  const worldDirZ = -sinY * inX + cosY * inZ;

  const targetVx = worldDirX * player.speed;
  const targetVz = worldDirZ * player.speed;
  const accelRate = player.onGround ? 12 : 4;
  const velBlend = 1 - Math.exp(-accelRate * clampedDt);
  player.vx += (targetVx - player.vx) * velBlend;
  player.vz += (targetVz - player.vz) * velBlend;

  if (input.jumpPressed) {
    player.jumpBufferTimer = 0.12;
  } else if (player.jumpBufferTimer > 0) {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - clampedDt);
  }

  if (player.onGround) {
    player.coyoteTimer = 0.1;
  } else if (player.coyoteTimer > 0) {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - clampedDt);
  }

  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.onGround = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    jumped = true;
  }

  if (!player.onGround) {
    player.vy -= GRAVITY * clampedDt;
  }
  player.y += player.vy * clampedDt;
  if (player.y <= 0) {
    if (!player.onGround && player.vy < -2) {
      landed = true;
    }
    player.y = 0;
    player.vy = 0;
    player.onGround = true;
  }

  let nextX = player.x + player.vx * clampedDt;
  let nextZ = player.z + player.vz * clampedDt;

  const limitX = ARENA_HALF_X - PLAYER_RADIUS;
  const limitZ = ARENA_HALF_Z - PLAYER_RADIUS;
  nextX = Math.max(-limitX, Math.min(limitX, nextX));
  nextZ = Math.max(-limitZ, Math.min(limitZ, nextZ));

  for (const box of obstacles) {
    const closestX = Math.max(box.minX, Math.min(nextX, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(nextZ, box.maxZ));
    const dx = nextX - closestX;
    const dz = nextZ - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = PLAYER_RADIUS - dist;
        nextX += (dx / dist) * push;
        nextZ += (dz / dist) * push;
      } else {
        const penLeft = Math.abs(nextX - box.minX);
        const penRight = Math.abs(box.maxX - nextX);
        const penTop = Math.abs(nextZ - box.minZ);
        const penBottom = Math.abs(box.maxZ - nextZ);
        const m = Math.min(penLeft, penRight, penTop, penBottom);
        if (m === penLeft) nextX = box.minX - PLAYER_RADIUS;
        else if (m === penRight) nextX = box.maxX + PLAYER_RADIUS;
        else if (m === penTop) nextZ = box.minZ - PLAYER_RADIUS;
        else nextZ = box.maxZ + PLAYER_RADIUS;
      }
    }
  }

  player.x = nextX;
  player.z = nextZ;

  return {
    jumped,
    landed,
    horizontalSpeed: Math.hypot(player.vx, player.vz),
  };
}

// ============================================================
// True Multi-Touch Pointer Tracker (3+ / 4+ Simultaneous Fingers)
// ============================================================

export interface MultiTouchState {
  joyPointerId: number | null;
  lookPointerId: number | null;
  firePointers: Set<number>;
  jumpPointers: Set<number>;
  firePos: Map<number, { x: number; y: number }>;
  lastTapByAction: Map<string, number>;
}

export function createMultiTouchState(): MultiTouchState {
  return {
    joyPointerId: null,
    lookPointerId: null,
    firePointers: new Set<number>(),
    jumpPointers: new Set<number>(),
    firePos: new Map<number, { x: number; y: number }>(),
    lastTapByAction: new Map<string, number>(),
  };
}

export function resetMultiTouchState(state: MultiTouchState): void {
  state.joyPointerId = null;
  state.lookPointerId = null;
  state.firePointers.clear();
  state.jumpPointers.clear();
  state.firePos.clear();
  state.lastTapByAction.clear();
}

export function claimJoystickPointer(state: MultiTouchState, pointerId: number): boolean {
  if (state.joyPointerId !== null && state.joyPointerId !== pointerId) return false;
  state.joyPointerId = pointerId;
  return true;
}

export function releaseJoystickPointer(state: MultiTouchState, pointerId: number): boolean {
  if (state.joyPointerId !== pointerId) return false;
  state.joyPointerId = null;
  return true;
}

export function claimLookPointer(state: MultiTouchState, pointerId: number): boolean {
  if (state.lookPointerId !== null && state.lookPointerId !== pointerId) return false;
  if (state.joyPointerId === pointerId) return false;
  state.lookPointerId = pointerId;
  return true;
}

export function releaseLookPointer(state: MultiTouchState, pointerId: number): boolean {
  if (state.lookPointerId !== pointerId) return false;
  state.lookPointerId = null;
  return true;
}

export function pressFirePointer(
  state: MultiTouchState,
  pointerId: number,
  x: number,
  y: number,
): boolean {
  state.firePointers.add(pointerId);
  state.firePos.set(pointerId, { x, y });
  return true;
}

export function moveFirePointer(
  state: MultiTouchState,
  pointerId: number,
  x: number,
  y: number,
): { dx: number; dy: number } | null {
  const prev = state.firePos.get(pointerId);
  if (!prev) return null;
  const dx = x - prev.x;
  const dy = y - prev.y;
  state.firePos.set(pointerId, { x, y });
  return { dx, dy };
}

export function releaseFirePointer(state: MultiTouchState, pointerId: number): boolean {
  state.firePointers.delete(pointerId);
  state.firePos.delete(pointerId);
  return state.firePointers.size > 0;
}

export function pressJumpPointer(state: MultiTouchState, pointerId: number): boolean {
  state.jumpPointers.add(pointerId);
  return true;
}

export function releaseJumpPointer(state: MultiTouchState, pointerId: number): boolean {
  state.jumpPointers.delete(pointerId);
  return state.jumpPointers.size > 0;
}

/**
 * Prevents double-activation if a browser fires a synthetic click right after pointerdown,
 * while guaranteeing immediate 1-tap response even when 2+ other fingers are active.
 */
export function shouldAcceptInstantTap(
  state: MultiTouchState,
  actionKey: string,
  nowMs: number,
  minIntervalMs = 60,
): boolean {
  const prev = state.lastTapByAction.get(actionKey) ?? -Infinity;
  if (nowMs - prev < minIntervalMs) return false;
  state.lastTapByAction.set(actionKey, nowMs);
  return true;
}

// ============================================================
// Independent Audio Volume Mix (Sound Effects vs. Music)
// ============================================================

export interface AudioMixSettings {
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
}

export const DEFAULT_AUDIO_MIX: AudioMixSettings = {
  sfxVolume: 0.85,
  musicVolume: 0.45,
  muted: false,
};

function clampUnit(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

export function clampAudioMix(partial?: Partial<AudioMixSettings> | null): AudioMixSettings {
  return {
    sfxVolume: clampUnit(partial?.sfxVolume, DEFAULT_AUDIO_MIX.sfxVolume),
    musicVolume: clampUnit(partial?.musicVolume, DEFAULT_AUDIO_MIX.musicVolume),
    muted: typeof partial?.muted === 'boolean' ? partial.muted : DEFAULT_AUDIO_MIX.muted,
  };
}

export function computeEffectiveBusGain(volume: number, muted: boolean): number {
  if (muted) return 0;
  const clamped = clampUnit(volume, 0);
  if (clamped <= 0) return 0;
  return Math.pow(clamped, 1.35);
}

// ============================================================
// Tactical Minimap Radar Projection (Heading-Up, Player-Centered)
// ============================================================

export const MINIMAP_RADAR_RANGE = 28; // Meters covered from center to radar edge

export interface MinimapProjectedPoint {
  x: number; // -1 (left) .. +1 (right)
  y: number; // -1 (ahead/up) .. +1 (behind/down)
  distance: number;
  clamped: boolean;
}

export interface MinimapZombieBlip {
  id: string;
  archetype: ZombieArchetype;
  x: number;
  y: number;
  distance: number;
  clamped: boolean;
}

export interface MinimapPickupBlip {
  id: number;
  type: DropType;
  x: number;
  y: number;
  clamped: boolean;
}

export interface MinimapRemotePlayerBlip {
  id: string;
  team: 'red' | 'blue';
  x: number;
  y: number;
  distance: number;
  clamped: boolean;
}

export interface MinimapSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  radarRange: number;
  northX: number;
  northY: number;
  zombies: MinimapZombieBlip[];
  pickups: MinimapPickupBlip[];
  remotePlayers: MinimapRemotePlayerBlip[];
}

export const INITIAL_MINIMAP_SNAPSHOT: MinimapSnapshot = {
  playerX: 0,
  playerZ: 31,
  playerYaw: 0,
  radarRange: MINIMAP_RADAR_RANGE,
  northX: 0,
  northY: -1,
  zombies: [],
  pickups: [],
  remotePlayers: [],
};

/**
 * Projects a world (targetX, targetZ) position into player-relative heading-up
 * normalized minimap coordinates in [-1, 1], where -y is straight ahead and +x is right.
 */
export function projectToMinimap(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  targetX: number,
  targetZ: number,
  radarRange = MINIMAP_RADAR_RANGE,
): MinimapProjectedPoint {
  const safeRange = Math.max(1, radarRange);
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const distance = Math.hypot(dx, dz);

  // Matches stepPlayerMovement basis:
  // forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw))
  const sinY = Math.sin(playerYaw);
  const cosY = Math.cos(playerYaw);
  const localRight = dx * cosY - dz * sinY;
  const localForward = -dx * sinY - dz * cosY;

  let nx = localRight / safeRange;
  let ny = -localForward / safeRange;
  const normDist = Math.hypot(nx, ny);
  const clamped = normDist > 1;
  if (clamped && normDist > 0.0001) {
    nx /= normDist;
    ny /= normDist;
  }

  return {
    x: Number(nx.toFixed(4)),
    y: Number(ny.toFixed(4)),
    distance: Number(distance.toFixed(2)),
    clamped,
  };
}

export function buildMinimapState(
  player: Pick<PlayerKinematics, 'x' | 'z' | 'yaw'>,
  zombies: ReadonlyArray<Pick<ZombieLogicState, 'id' | 'archetype' | 'x' | 'z' | 'dead'>>,
  pickups: ReadonlyArray<{ id: number; type: DropType; x: number; z: number }>,
  radarRange = MINIMAP_RADAR_RANGE,
  remotePlayers: ReadonlyArray<{ id: string; team: 'red' | 'blue'; x: number; z: number; alive: boolean }> = [],
): MinimapSnapshot {
  const north = projectToMinimap(player.x, player.z, player.yaw, player.x, player.z - radarRange, radarRange);

  const zombieBlips: MinimapZombieBlip[] = [];
  for (const z of zombies) {
    if (z.dead) continue;
    const p = projectToMinimap(player.x, player.z, player.yaw, z.x, z.z, radarRange);
    zombieBlips.push({
      id: z.id,
      archetype: z.archetype,
      x: p.x,
      y: p.y,
      distance: p.distance,
      clamped: p.clamped,
    });
  }

  const pickupBlips: MinimapPickupBlip[] = [];
  for (const item of pickups) {
    const p = projectToMinimap(player.x, player.z, player.yaw, item.x, item.z, radarRange);
    pickupBlips.push({
      id: item.id,
      type: item.type,
      x: p.x,
      y: p.y,
      clamped: p.clamped,
    });
  }

  const remoteBlips: MinimapRemotePlayerBlip[] = [];
  for (const rp of remotePlayers) {
    if (!rp.alive) continue;
    const p = projectToMinimap(player.x, player.z, player.yaw, rp.x, rp.z, radarRange);
    remoteBlips.push({
      id: rp.id,
      team: rp.team,
      x: p.x,
      y: p.y,
      distance: p.distance,
      clamped: p.clamped,
    });
  }

  return {
    playerX: Number(player.x.toFixed(2)),
    playerZ: Number(player.z.toFixed(2)),
    playerYaw: player.yaw,
    radarRange,
    northX: north.x,
    northY: north.y,
    zombies: zombieBlips,
    pickups: pickupBlips,
    remotePlayers: remoteBlips,
  };
}

// ============================================================
// Top-Center Tactical Compass Strip Helpers (0° = North / -Z)
// ============================================================

export interface CompassTick {
  deg: number;
  label: string;
  isCardinal: boolean;
  offsetDeg: number; // Relative to player heading (-halfSpan .. +halfSpan)
}

const COMPASS_LABELS: Record<number, { label: string; isCardinal: boolean }> = {
  0: { label: 'N', isCardinal: true },
  45: { label: 'NE', isCardinal: true },
  90: { label: 'E', isCardinal: true },
  135: { label: 'SE', isCardinal: true },
  180: { label: 'S', isCardinal: true },
  225: { label: 'SW', isCardinal: true },
  270: { label: 'W', isCardinal: true },
  315: { label: 'NW', isCardinal: true },
};

/**
 * Converts Three.js player yaw (where yaw = 0 faces North / -Z, turning right decreases yaw)
 * into a clockwise compass bearing in [0, 360).
 */
export function computeCompassHeadingDeg(yaw: number): number {
  if (!Number.isFinite(yaw)) return 0;
  const raw = ((-yaw * 180) / Math.PI) % 360;
  const normalized = raw < 0 ? raw + 360 : raw;
  return normalized === 0 ? 0 : normalized;
}

/**
 * Returns visible 15-degree compass ticks within [-halfSpanDeg, +halfSpanDeg] of headingDeg.
 */
export function getCompassWindowTicks(headingDeg: number, halfSpanDeg = 75): CompassTick[] {
  const norm = ((headingDeg % 360) + 360) % 360;
  const ticks: CompassTick[] = [];
  for (let deg = 0; deg < 360; deg += 15) {
    let diff = deg - norm;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) <= halfSpanDeg) {
      const meta = COMPASS_LABELS[deg];
      ticks.push({
        deg,
        label: meta ? meta.label : String(deg),
        isCardinal: meta ? meta.isCardinal : false,
        offsetDeg: Number(diff.toFixed(2)),
      });
    }
  }
  ticks.sort((a, b) => a.offsetDeg - b.offsetDeg);
  return ticks;
}

// ============================================================
// 5-Tier Anti-Blur Graphics Modes (Low / Normal / Max / Ultra / Advanced)
// + Always-On Adaptive FPS Booster
// ============================================================

export type GraphicsModeId = 'low' | 'normal' | 'max' | 'ultra' | 'advanced';

export interface GraphicsModePreset {
  id: GraphicsModeId;
  label: string;
  tagline: string;
  minPixelRatio: number;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  anisotropy: number;
  exposure: number;
  sunIntensity: number;
  hemiIntensity: number;
  fillIntensity: number;
  envMapMultiplier: number;
  fogDensity: number;
  particleScale: number;
  canvasFilter: string;
}

export const DEFAULT_GRAPHICS_MODE: GraphicsModeId = 'ultra';

export const GRAPHICS_MODES: readonly GraphicsModePreset[] = [
  {
    id: 'low',
    label: 'Low',
    tagline: 'Max FPS · Sharp 100% Native',
    minPixelRatio: 1.0,
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    anisotropy: 2,
    exposure: 1.08,
    sunIntensity: 2.15,
    hemiIntensity: 1.25,
    fillIntensity: 0.45,
    envMapMultiplier: 0.65,
    fogDensity: 0.0046,
    particleScale: 0.55,
    canvasFilter: 'none',
  },
  {
    id: 'normal',
    label: 'Normal',
    tagline: 'Balanced HD · Soft Shadows',
    minPixelRatio: 1.0,
    maxPixelRatio: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    anisotropy: 4,
    exposure: 1.12,
    sunIntensity: 2.38,
    hemiIntensity: 1.18,
    fillIntensity: 0.62,
    envMapMultiplier: 0.9,
    fogDensity: 0.0036,
    particleScale: 0.78,
    canvasFilter: 'none',
  },
  {
    id: 'max',
    label: 'Max',
    tagline: 'Crisp High-Res · 2K Shadows',
    minPixelRatio: 1.05,
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    anisotropy: 8,
    exposure: 1.15,
    sunIntensity: 2.58,
    hemiIntensity: 1.14,
    fillIntensity: 0.74,
    envMapMultiplier: 1.12,
    fogDensity: 0.0028,
    particleScale: 0.92,
    canvasFilter: 'contrast(1.03) saturate(1.06)',
  },
  {
    id: 'ultra',
    label: 'Ultra',
    tagline: 'BGMI HDR · Razor Sharp Textures',
    minPixelRatio: 1.15,
    maxPixelRatio: 1.85,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    anisotropy: 12,
    exposure: 1.18,
    sunIntensity: 2.75,
    hemiIntensity: 1.1,
    fillIntensity: 0.86,
    envMapMultiplier: 1.3,
    fogDensity: 0.002,
    particleScale: 1.0,
    canvasFilter: 'contrast(1.05) saturate(1.1)',
  },
  {
    id: 'advanced',
    label: 'Advanced',
    tagline: 'Native Retina · 4K Shadows · Zero Blur',
    minPixelRatio: 1.5,
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 4096,
    anisotropy: 16,
    exposure: 1.22,
    sunIntensity: 2.95,
    hemiIntensity: 1.08,
    fillIntensity: 0.98,
    envMapMultiplier: 1.48,
    fogDensity: 0.0012,
    particleScale: 1.0,
    canvasFilter: 'contrast(1.07) saturate(1.14)',
  },
] as const;

export function getGraphicsModePreset(id: GraphicsModeId | string | undefined): GraphicsModePreset {
  const found = GRAPHICS_MODES.find((m) => m.id === id);
  return found ?? GRAPHICS_MODES.find((m) => m.id === DEFAULT_GRAPHICS_MODE)!;
}

export function sanitizeGraphicsMode(raw: unknown): GraphicsModeId {
  if (typeof raw === 'string') {
    const lower = raw.toLowerCase();
    if (
      lower === 'low' ||
      lower === 'normal' ||
      lower === 'max' ||
      lower === 'ultra' ||
      lower === 'advanced'
    ) {
      return lower;
    }
  }
  return DEFAULT_GRAPHICS_MODE;
}

export interface FpsBoosterState {
  alwaysOn: true;
  graphicsMode: GraphicsModeId;
  avgFrameMs: number;
  pixelRatio: number;
  minPixelRatio: number;
  maxPixelRatio: number;
  particleScale: number; // 0.45..1.0 multiplier on burst particle counts
  shadowsEnabled: boolean;
  allowShadowFallback: boolean;
  cooldownSec: number;
}

export function createFpsBoosterState(
  devicePixelRatio: number,
  isSoftwareGl: boolean,
  graphicsMode: GraphicsModeId = DEFAULT_GRAPHICS_MODE,
): FpsBoosterState {
  const safeDpr = Number.isFinite(devicePixelRatio) ? Math.max(1.0, devicePixelRatio) : 1.0;
  const preset = getGraphicsModePreset(graphicsMode);
  // Anti-blur floor: never drop below 1.0x native resolution on real GPUs so text & textures stay razor-sharp
  const maxPixelRatio = isSoftwareGl
    ? 1.0
    : Number(Math.max(1.0, Math.min(safeDpr, preset.maxPixelRatio)).toFixed(2));
  const minPixelRatio = isSoftwareGl
    ? 1.0
    : Number(Math.min(maxPixelRatio, Math.max(1.0, preset.minPixelRatio)).toFixed(2));
  return {
    alwaysOn: true,
    graphicsMode: preset.id,
    avgFrameMs: 16.67,
    pixelRatio: maxPixelRatio,
    minPixelRatio,
    maxPixelRatio,
    particleScale: preset.particleScale,
    shadowsEnabled: !isSoftwareGl && preset.shadowsEnabled,
    allowShadowFallback: preset.id === 'low' || preset.id === 'normal',
    cooldownSec: 0,
  };
}

/**
 * Continuously adjusts render pixel ratio and particle density to keep gameplay silky-smooth
 * without sudden stutter or manual user intervention.
 */
export function stepFpsBooster(
  state: FpsBoosterState,
  frameMs: number,
  isSoftwareGl: boolean,
): { pixelRatioChanged: boolean; shadowsChanged: boolean } {
  if (isSoftwareGl || !Number.isFinite(frameMs) || frameMs <= 0) {
    return { pixelRatioChanged: false, shadowsChanged: false };
  }
  const clampedMs = Math.min(120, Math.max(4, frameMs));
  state.avgFrameMs = state.avgFrameMs * 0.9 + clampedMs * 0.1;
  state.cooldownSec = Math.max(0, state.cooldownSec - clampedMs / 1000);

  if (state.cooldownSec > 0) {
    return { pixelRatioChanged: false, shadowsChanged: false };
  }

  let pixelRatioChanged = false;
  let shadowsChanged = false;

  // Frame time rising above 21ms (< ~47 FPS): step down pixel ratio & particle density smoothly
  if (state.avgFrameMs > 21) {
    const nextPr = Number(Math.max(state.minPixelRatio, state.pixelRatio - 0.12).toFixed(2));
    if (nextPr !== state.pixelRatio) {
      state.pixelRatio = nextPr;
      pixelRatioChanged = true;
    }
    state.particleScale = Number(Math.max(0.45, state.particleScale - 0.18).toFixed(2));
    if (state.allowShadowFallback && state.avgFrameMs > 30 && state.shadowsEnabled) {
      state.shadowsEnabled = false;
      shadowsChanged = true;
    }
    state.cooldownSec = 0.75;
  } else if (state.avgFrameMs < 15.2) {
    // Plenty of GPU headroom (>= ~65 FPS): restore sharpness gradually
    const nextPr = Number(Math.min(state.maxPixelRatio, state.pixelRatio + 0.08).toFixed(2));
    if (nextPr !== state.pixelRatio) {
      state.pixelRatio = nextPr;
      pixelRatioChanged = true;
    }
    const preset = getGraphicsModePreset(state.graphicsMode);
    state.particleScale = Number(Math.min(preset.particleScale, state.particleScale + 0.15).toFixed(2));
    if (preset.shadowsEnabled && !state.shadowsEnabled && state.avgFrameMs < 13.5 && state.pixelRatio >= 1.0) {
      state.shadowsEnabled = true;
      shadowsChanged = true;
    }
    state.cooldownSec = 1.6;
  }

  return { pixelRatioChanged, shadowsChanged };
}

// ============================================================
// BGMI-Style Frag Grenade Physics & Splash Damage
// ============================================================

export const INITIAL_GRENADES = 3;
export const MAX_GRENADES = 5;
export const GRENADE_FUSE_SECONDS = 5.0;
export const GRENADE_BLAST_RADIUS = 8.5;
export const GRENADE_MAX_DAMAGE = 170;
export const GRENADE_GRAVITY = 19.5;
export const GRENADE_THROW_SPEED = 18.5;

export interface GrenadeCookState {
  cooking: boolean;
  fuseRemaining: number;
  maxFuse: number;
  throwAnimTimer: number;
}

export function createInitialGrenadeCookState(): GrenadeCookState {
  return {
    cooking: false,
    fuseRemaining: GRENADE_FUSE_SECONDS,
    maxFuse: GRENADE_FUSE_SECONDS,
    throwAnimTimer: 0,
  };
}

export function startGrenadeCook(state: GrenadeCookState): void {
  state.cooking = true;
  state.fuseRemaining = state.maxFuse;
}

export function cancelGrenadeCook(state: GrenadeCookState): void {
  state.cooking = false;
  state.fuseRemaining = state.maxFuse;
}

export function stepGrenadeCook(
  state: GrenadeCookState,
  dt: number,
): { explodedInHand: boolean } {
  const clampedDt = Math.min(Math.max(dt, 0), 0.15);
  if (state.throwAnimTimer > 0) {
    state.throwAnimTimer = Math.max(0, state.throwAnimTimer - clampedDt);
  }
  if (!state.cooking) return { explodedInHand: false };
  state.fuseRemaining = Math.max(0, state.fuseRemaining - clampedDt);
  if (state.fuseRemaining <= 0) {
    state.cooking = false;
    state.fuseRemaining = state.maxFuse;
    return { explodedInHand: true };
  }
  return { explodedInHand: false };
}

export interface GrenadeLogicState {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuseRemaining: number;
  exploded: boolean;
}

export function createThrownGrenade(
  id: string,
  ownerId: string,
  originX: number,
  originY: number,
  originZ: number,
  yaw: number,
  pitch: number,
  fuseRemainingOverride?: number,
): GrenadeLogicState {
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);

  // Forward unit vector matching Three.js YXZ camera look direction
  const dirX = -sinY * cosP;
  const dirY = sinP;
  const dirZ = -cosY * cosP;

  const safeFuse =
    typeof fuseRemainingOverride === 'number' && Number.isFinite(fuseRemainingOverride)
      ? Math.max(0.12, Math.min(GRENADE_FUSE_SECONDS, fuseRemainingOverride))
      : GRENADE_FUSE_SECONDS;

  return {
    id,
    ownerId,
    x: originX + dirX * 0.55,
    y: Math.max(0.3, originY + dirY * 0.45),
    z: originZ + dirZ * 0.55,
    vx: dirX * GRENADE_THROW_SPEED,
    vy: dirY * GRENADE_THROW_SPEED + 4.2,
    vz: dirZ * GRENADE_THROW_SPEED,
    fuseRemaining: safeFuse,
    exploded: false,
  };
}

export function computeGrenadeSplashDamage(
  distance: number,
  maxDamage = GRENADE_MAX_DAMAGE,
  blastRadius = GRENADE_BLAST_RADIUS,
): number {
  if (distance >= blastRadius) return 0;
  const falloff = 1 - Math.max(0, distance) / blastRadius;
  return Math.round(maxDamage * (0.28 + 0.72 * falloff * falloff));
}

export function stepGrenadePhysics(
  g: GrenadeLogicState,
  obstacles: readonly BoxObstacle[],
  dt: number,
): { bounced: boolean; explodedNow: boolean } {
  if (g.exploded) return { bounced: false, explodedNow: false };
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  let bounced = false;

  g.vy -= GRENADE_GRAVITY * clampedDt;
  let nextX = g.x + g.vx * clampedDt;
  let nextY = g.y + g.vy * clampedDt;
  let nextZ = g.z + g.vz * clampedDt;

  // Floor bounce with rolling friction
  if (nextY < 0.14) {
    nextY = 0.14;
    if (Math.abs(g.vy) > 1.4) {
      g.vy = -g.vy * 0.44;
      bounced = true;
    } else {
      g.vy = 0;
    }
    g.vx *= 0.76;
    g.vz *= 0.76;
  }

  // Arena perimeter walls
  const limitX = ARENA_HALF_X - 0.25;
  const limitZ = ARENA_HALF_Z - 0.25;
  if (nextX < -limitX || nextX > limitX) {
    nextX = Math.max(-limitX, Math.min(limitX, nextX));
    g.vx = -g.vx * 0.52;
    bounced = true;
  }
  if (nextZ < -limitZ || nextZ > limitZ) {
    nextZ = Math.max(-limitZ, Math.min(limitZ, nextZ));
    g.vz = -g.vz * 0.52;
    bounced = true;
  }

  // Bounce off solid TDM walls, crates & containers when below obstacle roof height
  if (nextY < 2.6) {
    const r = 0.18;
    for (const box of obstacles) {
      const cx = Math.max(box.minX, Math.min(nextX, box.maxX));
      const cz = Math.max(box.minZ, Math.min(nextZ, box.maxZ));
      const dx = nextX - cx;
      const dz = nextZ - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        if (Math.abs(dx) >= Math.abs(dz)) {
          g.vx = -g.vx * 0.48;
          nextX = g.x;
        } else {
          g.vz = -g.vz * 0.48;
          nextZ = g.z;
        }
        bounced = true;
        break;
      }
    }
  }

  g.x = nextX;
  g.y = nextY;
  g.z = nextZ;

  g.fuseRemaining = Math.max(0, g.fuseRemaining - clampedDt);
  if (g.fuseRemaining <= 0) {
    g.exploded = true;
    return { bounced, explodedNow: true };
  }
  return { bounced, explodedNow: false };
}

// ============================================================
// BGMI-Style Medkit Channel Heal System
// ============================================================

export const INITIAL_MEDKITS = 2;
export const MAX_MEDKITS = 4;
export const MEDKIT_USE_DURATION = 3.0;
export const MEDKIT_HEAL_AMOUNT = 60;

export interface MedkitState {
  count: number;
  active: boolean;
  timer: number;
  duration: number;
}

export function createInitialMedkitState(count = INITIAL_MEDKITS): MedkitState {
  return {
    count: Math.max(0, Math.min(MAX_MEDKITS, Math.floor(count))),
    active: false,
    timer: 0,
    duration: MEDKIT_USE_DURATION,
  };
}

export function startMedkitHeal(
  state: MedkitState,
  currentHp: number,
  maxHp = PLAYER_MAX_HP,
): boolean {
  if (state.active || state.count <= 0 || currentHp <= 0 || currentHp >= maxHp) {
    return false;
  }
  state.active = true;
  state.timer = state.duration;
  return true;
}

export function cancelMedkitHeal(state: MedkitState): void {
  state.active = false;
  state.timer = 0;
}

export function stepMedkitHeal(
  state: MedkitState,
  currentHp: number,
  dt: number,
  maxHp = PLAYER_MAX_HP,
): { completed: boolean; nextHp: number; healed: number; progress: number } {
  if (!state.active) {
    return { completed: false, nextHp: currentHp, healed: 0, progress: 0 };
  }
  const clampedDt = Math.min(Math.max(dt, 0), 0.15);
  state.timer = Math.max(0, state.timer - clampedDt);
  if (state.timer <= 0) {
    state.active = false;
    state.count = Math.max(0, state.count - 1);
    const healRes = applyPlayerHeal(currentHp, MEDKIT_HEAL_AMOUNT, maxHp);
    return {
      completed: true,
      nextHp: healRes.hp,
      healed: healRes.healed,
      progress: 1,
    };
  }
  return {
    completed: false,
    nextHp: currentHp,
    healed: 0,
    progress: Number((1 - state.timer / Math.max(0.01, state.duration)).toFixed(3)),
  };
}

// ============================================================
// Online Multiplayer Input Sanitization (Shared Client + Server)
// ============================================================

export function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Operative';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'Operative';
}

export function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'GLOBAL-TDM';
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  return cleaned.length >= 3 ? cleaned : 'GLOBAL-TDM';
}

// ============================================================
// BGMI-Style Lobby Armory Outfits & Persistent Career Rank System
// ============================================================

export type OutfitId = 'urban_ops' | 'desert_storm' | 'crimson_guard' | 'cobalt_strike';
export type BotMatchMode =
  | 'bot_1v1'
  | 'bot_2v2'
  | 'bot_4v4'
  | 'openstrike_foundry'
  | 'opensf_desert_camp';
export type LobbyModeId = 'multiplayer' | 'solo' | BotMatchMode;
export type CameraViewMode = 'fpp' | 'tpp';

export interface OutfitPreset {
  id: OutfitId;
  name: string;
  subtitle: string;
  helmetHex: number;
  armorHex: number;
  uniformHex: number;
  accentHex: number;
  visorHex: number;
  swatchColor: string;
}

export const OUTFIT_PRESETS: readonly OutfitPreset[] = [
  {
    id: 'urban_ops',
    name: 'Shadow Commando',
    subtitle: 'Level 3 Spetsnaz · Matte Graphite',
    helmetHex: 0x1e242b,
    armorHex: 0x2a313a,
    uniformHex: 0x3b444f,
    accentHex: 0xf59e0b,
    visorHex: 0x38bdf8,
    swatchColor: '#f59e0b',
  },
  {
    id: 'desert_storm',
    name: 'Desert Ranger',
    subtitle: 'Arid Camo · Khaki Plate Carrier',
    helmetHex: 0x5c5343,
    armorHex: 0x7a6b52,
    uniformHex: 0x9b8969,
    accentHex: 0xd97706,
    visorHex: 0xfbbf24,
    swatchColor: '#c29a5b',
  },
  {
    id: 'crimson_guard',
    name: 'Crimson Spec-Ops',
    subtitle: 'Red Squad Elite · Carbon Armor',
    helmetHex: 0x261a1c,
    armorHex: 0x382024,
    uniformHex: 0x5c2328,
    accentHex: 0xef4444,
    visorHex: 0xf87171,
    swatchColor: '#ef4444',
  },
  {
    id: 'cobalt_strike',
    name: 'Cobalt Vanguard',
    subtitle: 'Blue Squad Elite · Titanium Trim',
    helmetHex: 0x172336,
    armorHex: 0x1e304a,
    uniformHex: 0x26436b,
    accentHex: 0x3b82f6,
    visorHex: 0x60a5fa,
    swatchColor: '#3b82f6',
  },
] as const;

export function getOutfitPreset(id: string | undefined): OutfitPreset {
  return OUTFIT_PRESETS.find((o) => o.id === id) ?? OUTFIT_PRESETS[0];
}

export type LobbyCharacterId = 'soldier_glb' | 'diesel_fbx';

export interface LobbyCharacterPreset {
  id: LobbyCharacterId;
  name: string;
  subtitle: string;
  modelUrl: string;
  format: 'glb' | 'fbx';
  badge: string;
}

export const LOBBY_CHARACTERS: readonly LobbyCharacterPreset[] = [
  {
    id: 'soldier_glb',
    name: 'Tactical Soldier',
    subtitle: '3rd_person_model.glb · Textured Spec-Ops Rig',
    modelUrl: '/assets/models/characters/3rd_person_model.glb',
    format: 'glb',
    badge: 'GLB',
  },
  {
    id: 'diesel_fbx',
    name: 'Diesel',
    subtitle: 'Diesel.fbx · Heavy Mixamo Operative',
    modelUrl: '/assets/models/characters/Diesel.fbx',
    format: 'fbx',
    badge: 'FBX',
  },
] as const;

export function getLobbyCharacterPreset(id: string | undefined): LobbyCharacterPreset {
  return LOBBY_CHARACTERS.find((c) => c.id === id) ?? LOBBY_CHARACTERS[0];
}

export interface CareerProfile {
  callsign: string;
  totalKills: number;
  totalHeadshots: number;
  bestWave: number;
  matchesPlayed: number;
  characterId: LobbyCharacterId;
  outfitId: OutfitId;
  primaryWeapon: WeaponId;
  weaponSkinId: WeaponSkinId;
}

export const DEFAULT_CAREER_PROFILE: CareerProfile = {
  callsign: 'Operative',
  totalKills: 0,
  totalHeadshots: 0,
  bestWave: 1,
  matchesPlayed: 0,
  characterId: 'soldier_glb',
  outfitId: 'urban_ops',
  primaryWeapon: 'kriss',
  weaponSkinId: 'tactical_matte',
};

export function clampCareerProfile(raw: Partial<CareerProfile> | null | undefined): CareerProfile {
  if (!raw) return { ...DEFAULT_CAREER_PROFILE };
  const validWeapon =
    raw.primaryWeapon === 'mk_23' ||
    raw.primaryWeapon === 'glock_17' ||
    raw.primaryWeapon === 'kriss' ||
    raw.primaryWeapon === 'lr9_marksman'
      ? raw.primaryWeapon
      : DEFAULT_CAREER_PROFILE.primaryWeapon;
  const outfit = getOutfitPreset(raw.outfitId).id;
  const character = getLobbyCharacterPreset(raw.characterId).id;
  const weaponSkin = getWeaponSkinPreset(raw.weaponSkinId).id;
  return {
    callsign: sanitizePlayerName(raw.callsign ?? DEFAULT_CAREER_PROFILE.callsign),
    totalKills: Math.max(0, Math.floor(Number(raw.totalKills) || 0)),
    totalHeadshots: Math.max(0, Math.floor(Number(raw.totalHeadshots) || 0)),
    bestWave: Math.max(1, Math.floor(Number(raw.bestWave) || 1)),
    matchesPlayed: Math.max(0, Math.floor(Number(raw.matchesPlayed) || 0)),
    characterId: character,
    outfitId: outfit,
    primaryWeapon: validWeapon,
    weaponSkinId: weaponSkin,
  };
}

export interface RankTierInfo {
  tierName: string;
  tierColor: string;
  level: number;
  xp: number;
  nextLevelXp: number;
  levelProgress: number;
}

const RANK_TIERS: ReadonlyArray<{ minXp: number; name: string; color: string }> = [
  { minXp: 0, name: 'Bronze', color: '#cd7f32' },
  { minXp: 350, name: 'Silver', color: '#cbd5e1' },
  { minXp: 900, name: 'Gold', color: '#facc15' },
  { minXp: 1800, name: 'Platinum', color: '#38bdf8' },
  { minXp: 3200, name: 'Diamond', color: '#818cf8' },
  { minXp: 5200, name: 'Crown', color: '#f472b6' },
  { minXp: 8000, name: 'Ace', color: '#fb923c' },
  { minXp: 12000, name: 'Conqueror', color: '#ef4444' },
];

export function computeRankTier(profile: CareerProfile): RankTierInfo {
  const xp = Math.max(
    0,
    profile.totalKills * 25 +
      profile.totalHeadshots * 15 +
      Math.max(0, profile.bestWave - 1) * 120 +
      profile.matchesPlayed * 50,
  );
  const xpPerLevel = 250;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const currentLevelBase = (level - 1) * xpPerLevel;
  const nextLevelXp = level * xpPerLevel;
  const levelProgress = Number(((xp - currentLevelBase) / xpPerLevel).toFixed(3));

  let tier = RANK_TIERS[0];
  for (const candidate of RANK_TIERS) {
    if (xp >= candidate.minXp) tier = candidate;
  }

  return {
    tierName: tier.name,
    tierColor: tier.color,
    level,
    xp,
    nextLevelXp,
    levelProgress,
  };
}

export function recordCareerMatchDelta(
  profile: CareerProfile,
  delta: { killsAdded: number; headshotsAdded: number; waveReached: number; matchStarted?: boolean },
): CareerProfile {
  return {
    ...profile,
    totalKills: profile.totalKills + Math.max(0, Math.floor(delta.killsAdded)),
    totalHeadshots: profile.totalHeadshots + Math.max(0, Math.floor(delta.headshotsAdded)),
    bestWave: Math.max(profile.bestWave, Math.max(1, Math.floor(delta.waveReached))),
    matchesPlayed: profile.matchesPlayed + (delta.matchStarted ? 1 : 0),
  };
}

// ==================== MULTIPLAYER KILL FEED LIFECYCLE ====================

export const KILL_FEED_VISIBLE_MS = 6400;
export const KILL_FEED_EXIT_MS = 380;
export const KILL_FEED_MAX_ACTIVE = 4;

export interface KillFeedLifecycleItem {
  id: number;
  timestamp: number;
  exiting?: boolean;
  exitStartedAt?: number;
}

/**
 * Transitions expired or overflowed kill-feed entries into an `exiting` state so the HUD
 * can play a smooth CSS slide-out animation for `KILL_FEED_EXIT_MS` before removing them.
 */
export function reconcileKillFeedItems<T extends KillFeedLifecycleItem>(
  items: readonly T[],
  nowMs: number,
): { items: T[]; changed: boolean } {
  if (items.length === 0) {
    return { items: items as T[], changed: false };
  }

  let changed = false;
  let activeCount = 0;
  const next: T[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.exiting) {
      const started = item.exitStartedAt ?? item.timestamp + KILL_FEED_VISIBLE_MS;
      if (nowMs - started >= KILL_FEED_EXIT_MS) {
        changed = true;
        continue;
      }
      next.push(item);
      continue;
    }

    const expired = nowMs - item.timestamp >= KILL_FEED_VISIBLE_MS;
    const overflowed = activeCount >= KILL_FEED_MAX_ACTIVE;
    if (expired || overflowed) {
      changed = true;
      next.push({
        ...item,
        exiting: true,
        exitStartedAt: nowMs,
      });
    } else {
      activeCount += 1;
      next.push(item);
    }
  }

  return { items: changed ? next : (items as T[]), changed };
}

// ==================== INTERACTIVE COMBAT TUTORIAL STATE MACHINE ====================

export type TutorialStepId =
  | 'move'
  | 'look'
  | 'kill_zombie'
  | 'reload'
  | 'grenade'
  | 'knife'
  | 'complete';

export type TutorialHighlightTarget =
  | 'move'
  | 'aim'
  | 'fire'
  | 'reload'
  | 'grenade'
  | 'knife'
  | 'none';

export interface TutorialStepMeta {
  id: TutorialStepId;
  stepNumber: number;
  totalSteps: number;
  badge: string;
  title: string;
  instruction: string;
  controlHintDesktop: string;
  controlHintMobile: string;
  highlight: TutorialHighlightTarget;
}

export const TUTORIAL_STEPS: readonly TutorialStepMeta[] = [
  {
    id: 'move',
    stepNumber: 1,
    totalSteps: 6,
    badge: 'STEP 1 · MOVEMENT',
    title: 'AAGE BADHO (MOVE FORWARD)',
    instruction: 'Aage badhne ke liye W key ya Left Joystick ko aage push karo.',
    controlHintDesktop: 'Press W / A / S / D to Walk',
    controlHintMobile: 'Push Left Joystick Forward',
    highlight: 'move',
  },
  {
    id: 'look',
    stepNumber: 2,
    totalSteps: 6,
    badge: 'STEP 2 · AIM & LOOK',
    title: 'CAMERA GHUMAO & ZOMBIE PAR AIM KARO',
    instruction: 'Mouse hilao ya right screen drag karke saamne khade Zombie par crosshair lao.',
    controlHintDesktop: 'Click Arena & Move Mouse to Aim',
    controlHintMobile: 'Drag Right Side of Screen to Aim',
    highlight: 'aim',
  },
  {
    id: 'kill_zombie',
    stepNumber: 3,
    totalSteps: 6,
    badge: 'STEP 3 · COMBAT FIRE',
    title: 'SAAMNE KHADE ZOMBIE KO MAARO!',
    instruction: 'FIRE button (Left Click / Fire Icon) dabakar target Zombie ko eliminate karo.',
    controlHintDesktop: 'Left Click (LMB) to Fire · Right Click to Scope',
    controlHintMobile: 'Tap FIRE Button to Shoot Zombie',
    highlight: 'fire',
  },
  {
    id: 'reload',
    stepNumber: 4,
    totalSteps: 6,
    badge: 'STEP 4 · RELOAD',
    title: 'APNI GUN RELOAD KARO',
    instruction: 'R key ya Reload button dabakar magazine full karo (empty mag auto-reloads!).',
    controlHintDesktop: 'Press R to Reload Magazine',
    controlHintMobile: 'Tap RELOAD Icon',
    highlight: 'reload',
  },
  {
    id: 'grenade',
    stepNumber: 5,
    totalSteps: 6,
    badge: 'STEP 5 · V40 GRENADE (5s TIMER)',
    title: 'GRENADE HAATH ME LO AUR FEKO',
    instruction: 'G key ya Grenade button dabao, phir Fire dabakar 5 sec timer ke sath feko!',
    controlHintDesktop: 'Press G to Hold Grenade · Hold/Click LMB to Throw (5s)',
    controlHintMobile: 'Tap Grenade Icon · Hold/Tap FIRE to Throw (5s)',
    highlight: 'grenade',
  },
  {
    id: 'knife',
    stepNumber: 6,
    totalSteps: 6,
    badge: 'STEP 6 · COMBAT KNIFE',
    title: 'KNIFE NIKALO & SLASH KARO',
    instruction: 'Ammo khatam hone par Knife auto-equip hota hai — Slot 4 / V dabao aur Fire se slash karo!',
    controlHintDesktop: 'Press 4 or V for Knife · Left Click to Slash',
    controlHintMobile: 'Tap KNIFE Slot · Tap FIRE to Slash',
    highlight: 'knife',
  },
  {
    id: 'complete',
    stepNumber: 6,
    totalSteps: 6,
    badge: 'TRAINING COMPLETE',
    title: 'SHABAASH! WAVE 1 SHURU HO RAHI HAI!',
    instruction: 'Saare controls seekh liye — ab Zombies ki Wave 1 ka saamna karo!',
    controlHintDesktop: 'Launching Wave 1...',
    controlHintMobile: 'Launching Wave 1...',
    highlight: 'none',
  },
] as const;

export function getTutorialStepMeta(id: TutorialStepId): TutorialStepMeta {
  return TUTORIAL_STEPS.find((s) => s.id === id) ?? TUTORIAL_STEPS[0];
}

export interface CombatTutorialState {
  active: boolean;
  step: TutorialStepId;
  movedDistance: number;
  lookedRadians: number;
  zombieKilled: boolean;
  reloaded: boolean;
  grenadeThrown: boolean;
  knifeSlashed: boolean;
  completeTimer: number;
}

export function createCombatTutorialState(active = false): CombatTutorialState {
  return {
    active,
    step: 'move',
    movedDistance: 0,
    lookedRadians: 0,
    zombieKilled: false,
    reloaded: false,
    grenadeThrown: false,
    knifeSlashed: false,
    completeTimer: 0,
  };
}

export interface TutorialTickEvents {
  distanceMoved?: number;
  lookRadiansDelta?: number;
  zombieKilledNow?: boolean;
  reloadedNow?: boolean;
  grenadeThrownNow?: boolean;
  knifeSlashedNow?: boolean;
  dt?: number;
}

export function stepCombatTutorial(
  state: CombatTutorialState,
  events: TutorialTickEvents,
): { stepAdvanced: boolean; launchWave1Now: boolean } {
  if (!state.active) {
    return { stepAdvanced: false, launchWave1Now: false };
  }

  let stepAdvanced = false;
  if (events.distanceMoved && events.distanceMoved > 0) {
    state.movedDistance += events.distanceMoved;
  }
  if (events.lookRadiansDelta && events.lookRadiansDelta > 0) {
    state.lookedRadians += events.lookRadiansDelta;
  }
  if (events.zombieKilledNow) state.zombieKilled = true;
  if (events.reloadedNow) state.reloaded = true;
  if (events.grenadeThrownNow) state.grenadeThrown = true;
  if (events.knifeSlashedNow) state.knifeSlashed = true;

  if (state.step === 'move' && state.movedDistance >= 1.8) {
    state.step = 'look';
    stepAdvanced = true;
  } else if (state.step === 'look' && (state.lookedRadians >= 0.22 || state.zombieKilled)) {
    state.step = state.zombieKilled ? 'reload' : 'kill_zombie';
    stepAdvanced = true;
  } else if (state.step === 'kill_zombie' && state.zombieKilled) {
    state.step = 'reload';
    stepAdvanced = true;
  } else if (state.step === 'reload' && state.reloaded) {
    state.step = 'grenade';
    stepAdvanced = true;
  } else if (state.step === 'grenade' && state.grenadeThrown) {
    state.step = 'knife';
    stepAdvanced = true;
  } else if (state.step === 'knife' && state.knifeSlashed) {
    state.step = 'complete';
    state.completeTimer = 2.0;
    stepAdvanced = true;
  } else if (state.step === 'complete') {
    const dt = Math.min(Math.max(events.dt ?? 0, 0), 0.2);
    state.completeTimer = Math.max(0, state.completeTimer - dt);
    if (state.completeTimer <= 0) {
      state.active = false;
      return { stepAdvanced: false, launchWave1Now: true };
    }
  }

  return { stepAdvanced, launchWave1Now: false };
}

// ============================================================
// Hit Marker Colors & Critical Headshot Sound Customization
// ============================================================

export type HeadshotSoundId =
  | 'classic'
  | 'helmet_dink'
  | 'crunch'
  | 'bell'
  | 'arcade'
  | 'silent';

export interface HeadshotSoundPreset {
  id: HeadshotSoundId;
  label: string;
  tagline: string;
}

export const HEADSHOT_SOUND_PRESETS: readonly HeadshotSoundPreset[] = [
  { id: 'classic', label: 'Classic Ping', tagline: 'Crisp tactical ping' },
  { id: 'helmet_dink', label: 'Helmet Dink', tagline: 'Steel metallic ring' },
  { id: 'crunch', label: 'Heavy Crunch', tagline: 'Sharp bone snap + sub' },
  { id: 'bell', label: 'Tactical Bell', tagline: 'Bright dual chime' },
  { id: 'arcade', label: 'Laser Crit', tagline: 'Rising synth sparkle' },
  { id: 'silent', label: 'Visual Only', tagline: 'No extra crit ping' },
] as const;

export type HitmarkerSoundId =
  | 'classic_tick'
  | 'tactical_snap'
  | 'heavy_thud'
  | 'steel_click'
  | 'crisp_pop';

export interface HitmarkerSoundPreset {
  id: HitmarkerSoundId;
  label: string;
  tagline: string;
}

export const HITMARKER_SOUND_PRESETS: readonly HitmarkerSoundPreset[] = [
  { id: 'classic_tick', label: 'Classic Tick', tagline: 'Signature BGMI hit tick' },
  { id: 'tactical_snap', label: 'Free Fire Snap', tagline: 'Punchy high-snap impact' },
  { id: 'heavy_thud', label: 'Armor Thud', tagline: 'Deep vest impact punch' },
  { id: 'steel_click', label: 'Steel Click', tagline: 'Dry metallic hit click' },
  { id: 'crisp_pop', label: 'Crisp Pop', tagline: 'Clean esports micro-pop' },
] as const;

export interface HitMarkerColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export const HIT_MARKER_COLORS: readonly HitMarkerColorSwatch[] = [
  { id: 'white', label: 'White', hex: '#ffffff' },
  { id: 'gold', label: 'Gold', hex: '#facc15' },
  { id: 'crimson', label: 'Crimson', hex: '#ef4444' },
  { id: 'emerald', label: 'Emerald', hex: '#22c55e' },
  { id: 'cyan', label: 'Cyan', hex: '#38bdf8' },
  { id: 'orange', label: 'Orange', hex: '#f97316' },
  { id: 'magenta', label: 'Magenta', hex: '#e879f9' },
] as const;

export type CrosshairStyleId = 'classic' | 'sf_tcross' | 'ring' | 'dot';

export interface CrosshairStylePreset {
  id: CrosshairStyleId;
  label: string;
  tagline: string;
}

export const CROSSHAIR_STYLE_PRESETS: readonly CrosshairStylePreset[] = [
  { id: 'classic', label: 'Classic 4-Tick', tagline: 'Standard tactical cross' },
  { id: 'sf_tcross', label: 'SF T-Cross', tagline: 'OpenSF open-top headshot sight' },
  { id: 'ring', label: 'Tactical Ring', tagline: 'OpenSF circular reticle' },
  { id: 'dot', label: 'Precision Dot', tagline: 'Minimal red-dot center' },
];

export const CROSSHAIR_COLORS: ReadonlyArray<{ label: string; hex: string }> = [
  { label: 'White', hex: '#ffffff' },
  { label: 'SF Green', hex: '#22c55e' },
  { label: 'Cyan', hex: '#38bdf8' },
  { label: 'Amber', hex: '#facc15' },
  { label: 'Crimson', hex: '#ef4444' },
];

export interface HitFeedbackSettings {
  bodyHitColor: string;
  headshotColor: string;
  hitmarkerSoundEnabled: boolean;
  hitmarkerSound: HitmarkerSoundId;
  headshotChimeEnabled: boolean;
  headshotSound: HeadshotSoundId;
  hitAudioVolume: number; // 0.2 .. 1.5 relative multiplier
  announcerVoiceEnabled: boolean;
  crosshairStyle: CrosshairStyleId;
  crosshairColor: string;
  crosshairDot: boolean;
}

export const DEFAULT_HIT_FEEDBACK: HitFeedbackSettings = {
  bodyHitColor: '#facc15',
  headshotColor: '#ef4444',
  hitmarkerSoundEnabled: true,
  hitmarkerSound: 'classic_tick',
  headshotChimeEnabled: true,
  headshotSound: 'classic',
  hitAudioVolume: 1.0,
  announcerVoiceEnabled: true,
  crosshairStyle: 'classic',
  crosshairColor: '#ffffff',
  crosshairDot: true,
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return fallback;
  return trimmed.toLowerCase();
}

export function sanitizeHitmarkerSoundId(raw: unknown): HitmarkerSoundId {
  if (typeof raw === 'string') {
    const match = HITMARKER_SOUND_PRESETS.find((p) => p.id === raw);
    if (match) return match.id;
  }
  return DEFAULT_HIT_FEEDBACK.hitmarkerSound;
}

export function getHitmarkerSoundPreset(id: HitmarkerSoundId): HitmarkerSoundPreset {
  return HITMARKER_SOUND_PRESETS.find((p) => p.id === id) ?? HITMARKER_SOUND_PRESETS[0];
}

export function sanitizeHeadshotSoundId(raw: unknown): HeadshotSoundId {
  if (typeof raw === 'string') {
    const match = HEADSHOT_SOUND_PRESETS.find((p) => p.id === raw);
    if (match) return match.id;
  }
  return DEFAULT_HIT_FEEDBACK.headshotSound;
}

export function getHeadshotSoundPreset(id: HeadshotSoundId): HeadshotSoundPreset {
  return HEADSHOT_SOUND_PRESETS.find((p) => p.id === id) ?? HEADSHOT_SOUND_PRESETS[0];
}

export function sanitizeCrosshairStyleId(raw: unknown): CrosshairStyleId {
  if (typeof raw === 'string') {
    const match = CROSSHAIR_STYLE_PRESETS.find((p) => p.id === raw);
    if (match) return match.id;
  }
  return DEFAULT_HIT_FEEDBACK.crosshairStyle;
}

export function clampHitFeedback(
  partial?: Partial<HitFeedbackSettings> | null,
): HitFeedbackSettings {
  const rawVol = Number(partial?.hitAudioVolume);
  const hitAudioVolume = Number.isFinite(rawVol)
    ? Math.round(Math.max(0.2, Math.min(1.5, rawVol)) * 100) / 100
    : DEFAULT_HIT_FEEDBACK.hitAudioVolume;
  return {
    bodyHitColor: sanitizeHexColor(partial?.bodyHitColor, DEFAULT_HIT_FEEDBACK.bodyHitColor),
    headshotColor: sanitizeHexColor(partial?.headshotColor, DEFAULT_HIT_FEEDBACK.headshotColor),
    hitmarkerSoundEnabled:
      typeof partial?.hitmarkerSoundEnabled === 'boolean'
        ? partial.hitmarkerSoundEnabled
        : DEFAULT_HIT_FEEDBACK.hitmarkerSoundEnabled,
    hitmarkerSound: sanitizeHitmarkerSoundId(partial?.hitmarkerSound),
    headshotChimeEnabled:
      typeof partial?.headshotChimeEnabled === 'boolean'
        ? partial.headshotChimeEnabled
        : DEFAULT_HIT_FEEDBACK.headshotChimeEnabled,
    headshotSound: sanitizeHeadshotSoundId(partial?.headshotSound),
    hitAudioVolume,
    announcerVoiceEnabled:
      typeof partial?.announcerVoiceEnabled === 'boolean'
        ? partial.announcerVoiceEnabled
        : DEFAULT_HIT_FEEDBACK.announcerVoiceEnabled,
    crosshairStyle: sanitizeCrosshairStyleId(partial?.crosshairStyle),
    crosshairColor: sanitizeHexColor(partial?.crosshairColor, DEFAULT_HIT_FEEDBACK.crosshairColor),
    crosshairDot:
      typeof partial?.crosshairDot === 'boolean'
        ? partial.crosshairDot
        : DEFAULT_HIT_FEEDBACK.crosshairDot,
  };
}

// ============================================================
// Free Fire / BGMI Combat Feel: Floating Damage Numbers & Directional Hit Arc
// ============================================================

export interface DamageNumberPopup {
  id: number;
  amount: number;
  headshot: boolean;
  xPct: number; // 8 .. 92 screen %
  yPct: number; // 10 .. 88 screen %
  ageSec: number;
  maxAgeSec: number;
}

export function stepDamagePopups(
  popups: readonly DamageNumberPopup[],
  dt: number,
  maxActive = 12,
): DamageNumberPopup[] {
  const safeDt = Math.max(0, dt);
  const next: DamageNumberPopup[] = [];
  for (const p of popups) {
    const ageSec = p.ageSec + safeDt;
    if (ageSec < p.maxAgeSec) {
      next.push({ ...p, ageSec });
    }
  }
  return next.length > maxActive ? next.slice(next.length - maxActive) : next;
}

export function computeDamagePopupMotion(popup: DamageNumberPopup): {
  offsetYPx: number;
  opacity: number;
  scale: number;
} {
  const t = Math.max(0, Math.min(1, popup.ageSec / Math.max(0.05, popup.maxAgeSec)));
  const easeOut = 1 - Math.pow(1 - t, 2.2);
  const offsetYPx = -(popup.headshot ? 52 : 36) * easeOut;
  const opacity = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
  const popBoost = t < 0.16 ? 1 + (1 - t / 0.16) * (popup.headshot ? 0.45 : 0.25) : 1;
  const scale = (popup.headshot ? 1.18 : 0.96) * popBoost;
  return {
    offsetYPx: Number(offsetYPx.toFixed(1)),
    opacity: Number(opacity.toFixed(2)),
    scale: Number(scale.toFixed(2)),
  };
}

/**
 * Computes the clockwise screen-space angle (degrees, 0 = straight ahead / top,
 * 90 = right, 180 = behind / bottom, 270 = left) pointing from player toward attacker.
 */
export function computeDirectionalHitAngleDeg(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  attackerX: number,
  attackerZ: number,
): number {
  const dx = attackerX - playerX;
  const dz = attackerZ - playerZ;
  if (dx * dx + dz * dz < 1e-6) return 180;
  const fwd = dx * -Math.sin(playerYaw) + dz * -Math.cos(playerYaw);
  const rgt = dx * Math.cos(playerYaw) + dz * -Math.sin(playerYaw);
  const deg = ((Math.atan2(rgt, fwd) * 180) / Math.PI + 360) % 360;
  return Number(deg.toFixed(1));
}

// ============================================================
// 1v1 Red Cage Duel Rules (First to 5 Wins) & Quick Tactical Chat
// ============================================================

export const DUEL_WIN_TARGET = 5;
export const DUEL_TOTAL_ROUNDS = DUEL_WIN_TARGET * 2 - 1; // 9 max rounds so First-to-5 never ends in a draw
export const DUEL_CAGE_SECONDS = 5;
export const DUEL_CAGE_HALF_SIZE = 2.6;

export const DUEL_RED_SPAWN = { x: 0, z: 20, yaw: 0 } as const;
export const DUEL_BLUE_SPAWN = { x: 0, z: -20, yaw: Math.PI } as const;

export type DuelPhase = 'waiting' | 'cage_countdown' | 'fighting' | 'round_end' | 'match_end';

export interface DuelHudSnapshot {
  active: boolean;
  phase: DuelPhase;
  round: number;
  totalRounds: number;
  winTarget: number;
  cageSecondsLeft: number;
  cageOpen: boolean;
  redName: string;
  blueName: string;
  redScore: number;
  blueScore: number;
  roundHistory: Array<'red' | 'blue'>;
  lastRoundWinnerName: string | null;
  lastRoundWinnerTeam: 'red' | 'blue' | null;
  lastRoundLoserName: string | null;
  lastRoundWeapon: string | null;
  lastRoundHeadshot: boolean;
  matchWinnerName: string | null;
  matchWinnerTeam: 'red' | 'blue' | null;
  fightBannerTimer: number;
}

export const INITIAL_DUEL_HUD: DuelHudSnapshot = {
  active: false,
  phase: 'waiting',
  round: 1,
  totalRounds: DUEL_TOTAL_ROUNDS,
  winTarget: DUEL_WIN_TARGET,
  cageSecondsLeft: DUEL_CAGE_SECONDS,
  cageOpen: false,
  redName: 'RED',
  blueName: 'BLUE',
  redScore: 0,
  blueScore: 0,
  roundHistory: [],
  lastRoundWinnerName: null,
  lastRoundWinnerTeam: null,
  lastRoundLoserName: null,
  lastRoundWeapon: null,
  lastRoundHeadshot: false,
  matchWinnerName: null,
  matchWinnerTeam: null,
  fightBannerTimer: 0,
};

export function clampPlayerInsideRedCage(
  x: number,
  z: number,
  team: 'red' | 'blue',
  halfSize = DUEL_CAGE_HALF_SIZE,
): { x: number; z: number } {
  const center = team === 'red' ? DUEL_RED_SPAWN : DUEL_BLUE_SPAWN;
  const margin = Math.max(0.6, halfSize - 0.55);
  return {
    x: Math.max(center.x - margin, Math.min(center.x + margin, x)),
    z: Math.max(center.z - margin, Math.min(center.z + margin, z)),
  };
}

/**
 * Lobby / Leave controls stay locked while a 1v1 Red Cage match is actively underway
 * so neither player sees Rematch/Lobby before someone completes all 5 round wins.
 */
export function isDuelExitLocked(params: {
  mode: 'solo' | 'multiplayer';
  roomType: 'tdm' | 'duel_1v1';
  duelActive: boolean;
  duelPhase: DuelPhase;
}): boolean {
  if (params.mode !== 'multiplayer' || params.roomType !== 'duel_1v1' || !params.duelActive) {
    return false;
  }
  return (
    params.duelPhase === 'cage_countdown' ||
    params.duelPhase === 'fighting' ||
    params.duelPhase === 'round_end'
  );
}

export function evaluateDuelRoundOutcome(params: {
  redScore: number;
  blueScore: number;
  winnerTeam: 'red' | 'blue';
  currentRound: number;
  totalRounds?: number;
  winTarget?: number;
}): {
  nextRedScore: number;
  nextBlueScore: number;
  isMatchOver: boolean;
  matchWinnerTeam: 'red' | 'blue' | null;
  nextRound: number;
} {
  const totalRounds = params.totalRounds ?? DUEL_TOTAL_ROUNDS;
  const winTarget = params.winTarget ?? DUEL_WIN_TARGET;
  const nextRedScore = params.redScore + (params.winnerTeam === 'red' ? 1 : 0);
  const nextBlueScore = params.blueScore + (params.winnerTeam === 'blue' ? 1 : 0);

  let matchWinnerTeam: 'red' | 'blue' | null = null;
  if (nextRedScore >= winTarget) {
    matchWinnerTeam = 'red';
  } else if (nextBlueScore >= winTarget) {
    matchWinnerTeam = 'blue';
  } else if (params.currentRound >= totalRounds) {
    matchWinnerTeam = nextRedScore >= nextBlueScore ? 'red' : 'blue';
  }

  return {
    nextRedScore,
    nextBlueScore,
    isMatchOver: matchWinnerTeam !== null,
    matchWinnerTeam,
    nextRound: Math.min(totalRounds, params.currentRound + 1),
  };
}

export const QUICK_CHAT_PRESETS: readonly string[] = [
  'Nice Shot!',
  '1v1 Come!',
  'Watch Out!',
  'Rush Now!',
  'GG Well Played!',
] as const;

// ==================== TDM VICTORY, ANIMATED RANK BADGES & CELEBRATION FX ====================

export const TDM_WIN_TARGET = 20;

export interface TdmVictorySnapshot {
  active: boolean;
  winnerTeam: 'red' | 'blue' | null;
  redScore: number;
  blueScore: number;
  targetScore: number;
  mvpName: string | null;
  mvpKills: number;
  mvpTeam: 'red' | 'blue' | null;
}

export const INITIAL_TDM_VICTORY: TdmVictorySnapshot = {
  active: false,
  winnerTeam: null,
  redScore: 0,
  blueScore: 0,
  targetScore: TDM_WIN_TARGET,
  mvpName: null,
  mvpKills: 0,
  mvpTeam: null,
};

export function evaluateTdmVictory(params: {
  redScore: number;
  blueScore: number;
  targetScore?: number;
}): { isMatchOver: boolean; winnerTeam: 'red' | 'blue' | null } {
  const target = Math.max(1, Math.floor(params.targetScore ?? TDM_WIN_TARGET));
  if (params.redScore >= target) {
    return { isMatchOver: true, winnerTeam: 'red' };
  }
  if (params.blueScore >= target) {
    return { isMatchOver: true, winnerTeam: 'blue' };
  }
  return { isMatchOver: false, winnerTeam: null };
}

export type RankTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'crown'
  | 'ace'
  | 'conqueror';

export interface RankBadgeMeta {
  id: RankTierId;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  stars: number;
}

export const RANK_BADGE_META: Record<RankTierId, RankBadgeMeta> = {
  bronze: {
    id: 'bronze',
    name: 'Bronze',
    primaryColor: '#cd7f32',
    secondaryColor: '#7c4516',
    glowColor: 'rgba(205, 127, 50, 0.55)',
    stars: 1,
  },
  silver: {
    id: 'silver',
    name: 'Silver',
    primaryColor: '#e2e8f0',
    secondaryColor: '#64748b',
    glowColor: 'rgba(203, 213, 225, 0.55)',
    stars: 2,
  },
  gold: {
    id: 'gold',
    name: 'Gold',
    primaryColor: '#facc15',
    secondaryColor: '#b45309',
    glowColor: 'rgba(250, 204, 21, 0.65)',
    stars: 3,
  },
  platinum: {
    id: 'platinum',
    name: 'Platinum',
    primaryColor: '#38bdf8',
    secondaryColor: '#0369a1',
    glowColor: 'rgba(56, 189, 248, 0.65)',
    stars: 3,
  },
  diamond: {
    id: 'diamond',
    name: 'Diamond',
    primaryColor: '#818cf8',
    secondaryColor: '#4338ca',
    glowColor: 'rgba(129, 140, 248, 0.7)',
    stars: 4,
  },
  crown: {
    id: 'crown',
    name: 'Crown',
    primaryColor: '#f472b6',
    secondaryColor: '#9d174d',
    glowColor: 'rgba(244, 114, 182, 0.7)',
    stars: 4,
  },
  ace: {
    id: 'ace',
    name: 'Ace',
    primaryColor: '#fb923c',
    secondaryColor: '#c2410c',
    glowColor: 'rgba(251, 146, 60, 0.75)',
    stars: 5,
  },
  conqueror: {
    id: 'conqueror',
    name: 'Conqueror',
    primaryColor: '#facc15',
    secondaryColor: '#dc2626',
    glowColor: 'rgba(239, 68, 68, 0.78)',
    stars: 5,
  },
};

export function getRankBadgeMeta(tierName: string): RankBadgeMeta {
  const key = tierName.trim().toLowerCase() as RankTierId;
  return RANK_BADGE_META[key] ?? RANK_BADGE_META.bronze;
}

export interface MatchRankSummary {
  before: RankTierInfo;
  after: RankTierInfo;
  badge: RankBadgeMeta;
  xpEarned: number;
  leveledUp: boolean;
  tierPromoted: boolean;
  previousTierName: string;
}

export function computeMatchRankSummary(
  profile: CareerProfile,
  params: {
    mode: 'duel_1v1' | 'tdm';
    won: boolean;
    kills: number;
    headshots: number;
    scoreMargin: number;
  },
): MatchRankSummary {
  const before = computeRankTier(profile);
  const safeKills = Math.max(0, Math.floor(params.kills));
  const safeHeadshots = Math.max(0, Math.floor(params.headshots));
  const safeMargin = Math.max(0, Math.floor(params.scoreMargin));

  const baseOutcomeXp = params.mode === 'duel_1v1'
    ? params.won
      ? 220
      : 75
    : params.won
      ? 260
      : 90;
  const xpEarned =
    baseOutcomeXp + safeKills * 25 + safeHeadshots * 15 + Math.min(100, safeMargin * 15);

  const afterXp = before.xp + xpEarned;
  const xpPerLevel = 250;
  const afterLevel = Math.floor(afterXp / xpPerLevel) + 1;
  const currentLevelBase = (afterLevel - 1) * xpPerLevel;
  const afterNextLevelXp = afterLevel * xpPerLevel;
  const afterProgress = Number(((afterXp - currentLevelBase) / xpPerLevel).toFixed(3));

  let afterTier = RANK_TIERS[0];
  for (const candidate of RANK_TIERS) {
    if (afterXp >= candidate.minXp) afterTier = candidate;
  }

  const after: RankTierInfo = {
    tierName: afterTier.name,
    tierColor: afterTier.color,
    level: afterLevel,
    xp: afterXp,
    nextLevelXp: afterNextLevelXp,
    levelProgress: afterProgress,
  };

  return {
    before,
    after,
    badge: getRankBadgeMeta(after.tierName),
    xpEarned,
    leveledUp: after.level > before.level,
    tierPromoted: after.tierName !== before.tierName,
    previousTierName: before.tierName,
  };
}

export type CelebrationParticleKind = 'confetti' | 'spark' | 'burst';

export interface CelebrationParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotationSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: CelebrationParticleKind;
}

export function createCelebrationParticles(params: {
  width: number;
  height: number;
  victory: boolean;
  accentColors: readonly string[];
  count?: number;
}): CelebrationParticle[] {
  const w = Math.max(320, params.width);
  const h = Math.max(240, params.height);
  const count = Math.max(12, Math.min(140, params.count ?? (params.victory ? 76 : 30)));
  const palette =
    params.accentColors.length > 0
      ? params.accentColors
      : params.victory
        ? ['#facc15', '#f59e0b', '#34d399', '#ffffff']
        : ['#ef4444', '#f87171', '#94a3b8'];

  const particles: CelebrationParticle[] = [];

  // Deterministic pseudo-random helper so initial bursts look sculpted & unit-testable
  let seed = params.victory ? 1337 : 4209;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const color = palette[i % palette.length];
    if (params.victory && i < Math.floor(count * 0.42)) {
      // Dual flanking esports cannons on left & right of the victory card
      const fromLeft = i % 2 === 0;
      const originX = fromLeft ? w * 0.14 : w * 0.86;
      const originY = h * 0.62;
      const baseAngle = fromLeft ? -Math.PI * 0.34 : -Math.PI * 0.66;
      const angle = baseAngle + (nextRand() - 0.5) * 0.72;
      const speed = 210 + nextRand() * 290;
      particles.push({
        x: originX + (nextRand() - 0.5) * 24,
        y: originY + (nextRand() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4.2 + nextRand() * 5.0,
        rotation: angle,
        rotationSpeed: (nextRand() - 0.5) * 9,
        flipPhase: nextRand() * Math.PI * 2,
        flipSpeed: 4.5 + nextRand() * 6,
        alpha: 1,
        life: 0,
        maxLife: 1.8 + nextRand() * 1.4,
        color,
        kind: 'burst',
      });
    } else if (params.victory && i < Math.floor(count * 0.82)) {
      // Metallic tumbling confetti ribbons cascading across the entire viewport (already mid-air on frame 1)
      particles.push({
        x: nextRand() * w,
        y: -30 + nextRand() * (h * 0.95),
        vx: (nextRand() - 0.5) * 72,
        vy: 62 + nextRand() * 98,
        size: 6.2 + nextRand() * 6.0,
        rotation: nextRand() * Math.PI * 2,
        rotationSpeed: (nextRand() - 0.5) * 6.2,
        flipPhase: nextRand() * Math.PI * 2,
        flipSpeed: 3.8 + nextRand() * 5.2,
        alpha: 0.94,
        life: nextRand() * 1.8,
        maxLife: 4.5 + nextRand() * 3.0,
        color,
        kind: 'confetti',
      });
    } else {
      // Rising golden/crimson celebratory embers distributed vertically so frame 1 glows immediately
      particles.push({
        x: nextRand() * w,
        y: h * 0.25 + nextRand() * (h * 0.82),
        vx: (nextRand() - 0.5) * 38,
        vy: -(42 + nextRand() * 78),
        size: 2.8 + nextRand() * 3.6,
        rotation: 0,
        rotationSpeed: 0,
        flipPhase: nextRand() * Math.PI * 2,
        flipSpeed: 2.6 + nextRand() * 3.2,
        alpha: 0.9,
        life: nextRand() * 1.8,
        maxLife: 3.2 + nextRand() * 2.8,
        color,
        kind: 'spark',
      });
    }
  }

  return particles;
}

export function stepCelebrationParticles(
  particles: CelebrationParticle[],
  dt: number,
  width: number,
  height: number,
): void {
  const clampedDt = Math.max(0, Math.min(0.05, dt));
  const w = Math.max(320, width);
  const h = Math.max(240, height);

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.life += clampedDt;
    p.rotation += p.rotationSpeed * clampedDt;
    p.flipPhase += p.flipSpeed * clampedDt;

    if (p.kind === 'burst') {
      p.vx *= Math.pow(0.36, clampedDt);
      p.vy = p.vy * Math.pow(0.45, clampedDt) + 175 * clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      const ratio = p.life / p.maxLife;
      p.alpha = Math.max(0, 1 - ratio * ratio);
      if (p.life >= p.maxLife) {
        // Re-fire alternating left/right celebratory starburst cannons
        const fromLeft = i % 2 === 0;
        const baseAngle = fromLeft ? -Math.PI * 0.34 : -Math.PI * 0.66;
        const spread = (((i * 31) % 100) / 100 - 0.5) * 0.72;
        const angle = baseAngle + spread;
        const speed = 200 + ((i * 43) % 210);
        p.x = fromLeft ? w * 0.14 : w * 0.86;
        p.y = h * 0.62;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.life = 0;
        p.alpha = 1;
      }
    } else if (p.kind === 'confetti') {
      p.x += (p.vx + Math.sin(p.flipPhase * 0.7) * 26) * clampedDt;
      p.y += p.vy * clampedDt;
      p.alpha = 0.92;
      if (p.y > h + 24) {
        p.y = -18;
        p.x = ((p.x + w * 0.37) % w + w) % w;
        p.life = 0;
      }
    } else {
      // Rising glowing sparks
      p.x += (p.vx + Math.sin(p.flipPhase) * 14) * clampedDt;
      p.y += p.vy * clampedDt;
      const ratio = Math.min(1, p.life / p.maxLife);
      p.alpha = Math.sin(ratio * Math.PI) * 0.88;
      if (p.y < -20 || p.life >= p.maxLife) {
        p.y = h + 12;
        p.x = ((p.x + w * 0.29) % w + w) % w;
        p.life = 0;
      }
    }
  }
}

// ============================================================
// Dynamic Volumetric Fog & Atmospheric Lighting Particles Config
// ============================================================

export type AtmosphereSceneMode = 'title' | 'tdm' | 'zombie';

export interface AtmosphereConfig {
  mode: AtmosphereSceneMode;
  fogColorHex: number;
  baseFogDensity: number;
  fogPulseAmp: number;
  groundMistColorHex: number;
  groundMistOpacity: number;
  sunbeamColorHex: number;
  sunbeamOpacity: number;
  dustColorHex: number;
  emberColorHex: number;
  particleOpacity: number;
  windSpeed: number;
}

export function computeAtmosphereConfig(params: {
  mode: AtmosphereSceneMode;
  wave?: number;
  graphicsMode: GraphicsModeId;
}): AtmosphereConfig {
  const preset = getGraphicsModePreset(params.graphicsMode);
  const qualityFactor =
    preset.id === 'low'
      ? 0.55
      : preset.id === 'normal'
        ? 0.78
        : preset.id === 'max'
          ? 0.92
          : 1.0;

  if (params.mode === 'zombie') {
    const wave = Math.max(1, Math.floor(params.wave ?? 1));
    const waveBoost = Math.min(1, (wave - 1) * 0.14);
    return {
      mode: 'zombie',
      fogColorHex: wave >= 4 ? 0x6f7a88 : 0x8ea0b2,
      baseFogDensity: Number((0.0095 + waveBoost * 0.0055).toFixed(5)),
      fogPulseAmp: 0.0014,
      groundMistColorHex: wave >= 4 ? 0xc8a47e : 0xb5c8d8,
      groundMistOpacity: Number(((0.28 + waveBoost * 0.12) * qualityFactor).toFixed(3)),
      sunbeamColorHex: wave >= 4 ? 0xffb366 : 0xffdf9e,
      sunbeamOpacity: Number(((0.22 + waveBoost * 0.06) * qualityFactor).toFixed(3)),
      dustColorHex: 0xffe4b8,
      emberColorHex: wave >= 4 ? 0xff5a2b : 0xff9b3d,
      particleOpacity: Number((0.88 * qualityFactor).toFixed(3)),
      windSpeed: 0.95 + waveBoost * 0.45,
    };
  }

  if (params.mode === 'tdm') {
    return {
      mode: 'tdm',
      fogColorHex: 0xcbd9e8,
      baseFogDensity: Number(Math.max(0.0055, preset.fogDensity * 2.2).toFixed(5)),
      fogPulseAmp: 0.0009,
      groundMistColorHex: 0xe6dfd0,
      groundMistOpacity: Number((0.22 * qualityFactor).toFixed(3)),
      sunbeamColorHex: 0xffe9b5,
      sunbeamOpacity: Number((0.24 * qualityFactor).toFixed(3)),
      dustColorHex: 0xfff5d6,
      emberColorHex: 0xffbe55,
      particleOpacity: Number((0.82 * qualityFactor).toFixed(3)),
      windSpeed: 0.75,
    };
  }

  // Title / 3D BGMI Hero Lobby Showcase
  return {
    mode: 'title',
    fogColorHex: 0xd1dfec,
    baseFogDensity: 0.0048,
    fogPulseAmp: 0.0006,
    groundMistColorHex: 0xeadec6,
    groundMistOpacity: Number((0.2 * qualityFactor).toFixed(3)),
    sunbeamColorHex: 0xffe8b0,
    sunbeamOpacity: Number((0.26 * qualityFactor).toFixed(3)),
    dustColorHex: 0xfff3cc,
    emberColorHex: 0xf59e0b,
    particleOpacity: Number((0.8 * qualityFactor).toFixed(3)),
    windSpeed: 0.55,
  };
}

// ============================================================
// Player Emotes (Clap 👏, Hey 👋🏻, Salute 🫡, GG 🔥)
// ============================================================

export type EmoteId = 'hey' | 'clap' | 'salute' | 'gg';

export interface EmotePreset {
  id: EmoteId;
  name: string;
  emoji: string;
  chatText: string;
  durationSec: number;
  accentColor: string;
}

export const EMOTE_PRESETS: readonly EmotePreset[] = [
  {
    id: 'hey',
    name: 'Hey',
    emoji: '👋🏻',
    chatText: 'Hey 👋🏻',
    durationSec: 2.8,
    accentColor: '#38bdf8',
  },
  {
    id: 'clap',
    name: 'Clap',
    emoji: '👏',
    chatText: 'Clap 👏',
    durationSec: 3.0,
    accentColor: '#facc15',
  },
  {
    id: 'salute',
    name: 'Salute',
    emoji: '🫡',
    chatText: 'Salute 🫡',
    durationSec: 2.6,
    accentColor: '#34d399',
  },
  {
    id: 'gg',
    name: 'GG',
    emoji: '🔥',
    chatText: 'GG 🔥',
    durationSec: 2.6,
    accentColor: '#f97316',
  },
] as const;

export function sanitizeEmoteId(raw: unknown): EmoteId | null {
  if (raw === 'hey' || raw === 'clap' || raw === 'salute' || raw === 'gg') {
    return raw;
  }
  return null;
}

export function getEmotePreset(id: EmoteId): EmotePreset {
  return EMOTE_PRESETS.find((e) => e.id === id) ?? EMOTE_PRESETS[0];
}

// ============================================================
// Live Multiplayer Typed Chat Sanitizer
// ============================================================

export const MAX_CHAT_MESSAGE_LENGTH = 80;

export function sanitizeChatMessage(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CHAT_MESSAGE_LENGTH);
}

// ============================================================
// Online Quick Match Matchmaking Queue Resolver
// ============================================================

export type QuickMatchMode = 'tdm' | 'duel_1v1';

export interface QuickMatchQueueEntry {
  userId: string;
  name: string;
  mode: QuickMatchMode;
  enqueuedAt: number;
}

export interface QuickMatchOpenRoom {
  roomCode: string;
  mode: QuickMatchMode;
  playerCount: number;
  maxPlayers: number;
  isMatchOver: boolean;
}

export type QuickMatchResolution =
  | {
      kind: 'join_existing';
      roomCode: string;
      mode: QuickMatchMode;
      matchedUserIds: string[];
    }
  | {
      kind: 'create_matched_room';
      mode: QuickMatchMode;
      matchedUserIds: string[];
    }
  | {
      kind: 'waiting';
      mode: QuickMatchMode;
      queueCount: number;
    };

/**
 * Resolves online Quick Match pairing deterministically:
 * 1) If an open live Quick Match TDM room has an online player waiting/fighting (< maxPlayers),
 *    immediately route the queued player(s) into that live game so everyone plays together.
 * 2) Otherwise, as soon as 2+ online players are searching Quick Match in the same mode,
 *    pair them into one shared match room!
 */
export function resolveQuickMatchPairing(params: {
  mode: QuickMatchMode;
  queue: readonly QuickMatchQueueEntry[];
  openRooms: readonly QuickMatchOpenRoom[];
}): QuickMatchResolution {
  const modeQueue = params.queue.filter((q) => q.mode === params.mode);
  if (modeQueue.length === 0) {
    return { kind: 'waiting', mode: params.mode, queueCount: 0 };
  }

  // Prefer filling an existing active Quick Match room that already has online player(s)
  const joinableRoom = params.openRooms
    .filter(
      (r) =>
        r.mode === params.mode &&
        !r.isMatchOver &&
        r.playerCount >= 1 &&
        r.playerCount < r.maxPlayers,
    )
    .sort((a, b) => b.playerCount - a.playerCount)[0];

  if (joinableRoom) {
    const slotsAvailable = joinableRoom.maxPlayers - joinableRoom.playerCount;
    const picked = modeQueue.slice(0, slotsAvailable).map((q) => q.userId);
    if (picked.length > 0) {
      return {
        kind: 'join_existing',
        roomCode: joinableRoom.roomCode,
        mode: params.mode,
        matchedUserIds: picked,
      };
    }
  }

  // Pair 2+ searching online players into ONE shared match room immediately
  const minPlayers = 2;
  const maxBatch = params.mode === 'duel_1v1' ? 2 : 12;
  if (modeQueue.length >= minPlayers) {
    return {
      kind: 'create_matched_room',
      mode: params.mode,
      matchedUserIds: modeQueue.slice(0, maxBatch).map((q) => q.userId),
    };
  }

  return {
    kind: 'waiting',
    mode: params.mode,
    queueCount: modeQueue.length,
  };
}

// ============================================================
// Offline Bot Modes: 1v1 Red Cage (First to 5), 2v2 & 4v4 Bots
// ============================================================

export interface BotMatchConfig {
  id: BotMatchMode;
  title: string;
  shortLabel: string;
  badgeText: string;
  roomCode: string;
  roomType: 'duel_1v1' | 'tdm';
  teamSize: number;
  allyBotCount: number;
  enemyBotCount: number;
  winTarget: number;
  respawnDelaySec: number;
  description: string;
}

export const BOT_MATCH_CONFIGS: Record<BotMatchMode, BotMatchConfig> = {
  bot_1v1: {
    id: 'bot_1v1',
    title: '1v1 vs Bot',
    shortLabel: '1v1 Bot',
    badgeText: 'OFFLINE · RED CAGE · FIRST TO 5',
    roomCode: 'BOT-1V1',
    roomType: 'duel_1v1',
    teamSize: 1,
    allyBotCount: 0,
    enemyBotCount: 1,
    winTarget: DUEL_WIN_TARGET,
    respawnDelaySec: 0,
    description:
      'Offline 1v1 Red Cage duel against a tactical AI rival. 5s cage lock, First to 5 Wins, Rematch & Lobby after match ends.',
  },
  bot_2v2: {
    id: 'bot_2v2',
    title: '2v2 vs Bots',
    shortLabel: '2v2 Bots',
    badgeText: 'OFFLINE · 2v2 SQUAD · FIRST TO 15',
    roomCode: 'BOT-2V2',
    roomType: 'tdm',
    teamSize: 2,
    allyBotCount: 1,
    enemyBotCount: 2,
    winTarget: 15,
    respawnDelaySec: 3.0,
    description:
      'Team up offline with 1 allied tactical bot against 2 enemy bots in fast warehouse TDM action. First team to 15 kills wins!',
  },
  bot_4v4: {
    id: 'bot_4v4',
    title: '4v4 vs Bots',
    shortLabel: '4v4 Bots',
    badgeText: 'OFFLINE · 4v4 TDM · FIRST TO 25',
    roomCode: 'BOT-4V4',
    roomType: 'tdm',
    teamSize: 4,
    allyBotCount: 3,
    enemyBotCount: 4,
    winTarget: 25,
    respawnDelaySec: 3.0,
    description:
      'Full 4v4 offline Warehouse TDM squad battle: You + 3 allied bots vs 4 enemy bots with nonstop gunfights. First to 25 kills wins!',
  },
  openstrike_foundry: {
    id: 'openstrike_foundry',
    title: 'OpenStrike: Foundry',
    shortLabel: 'OpenStrike',
    badgeText: 'OPENSTRIKE · FOUNDRY · 5v5 TACTICAL',
    roomCode: 'OPENSTRIKE',
    roomType: 'tdm',
    teamSize: 5,
    allyBotCount: 4,
    enemyBotCount: 5,
    winTarget: 25,
    respawnDelaySec: 2.5,
    description:
      'Counter-Strike style 5v5 battle in the sunlit OpenStrike Foundry hall with wet concrete floor, skylights, gantry cover & LR-9 4x Sniper!',
  },
  opensf_desert_camp: {
    id: 'opensf_desert_camp',
    title: 'OpenSF: Desert Camp',
    shortLabel: 'OpenSF Camp',
    badgeText: 'SOLDIER FRONT · 5v5 C4 DEMOLITION',
    roomCode: 'OPENSF-DC',
    roomType: 'tdm',
    teamSize: 5,
    allyBotCount: 4,
    enemyBotCount: 5,
    winTarget: 25,
    respawnDelaySec: 2.5,
    description:
      'Classic Soldier Front Legacy Desert Camp 5v5: Special Forces squads, military cargo truck courtyard, Plant C4 at Site A/B & FPP/TPP camera!',
  },
};

export function isBotLobbyMode(mode: LobbyModeId): mode is BotMatchMode {
  return (
    mode === 'bot_1v1' ||
    mode === 'bot_2v2' ||
    mode === 'bot_4v4' ||
    mode === 'openstrike_foundry' ||
    mode === 'opensf_desert_camp'
  );
}

export function getBotMatchConfig(mode: BotMatchMode): BotMatchConfig {
  return BOT_MATCH_CONFIGS[mode];
}

export interface BotRosterEntry {
  id: string;
  name: string;
  team: 'red' | 'blue';
  characterId: LobbyCharacterId;
  outfitId: OutfitId;
  weaponId: WeaponId;
  spawnIndex: number;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
  aggression: number; // 0.7..1.2 tuning for varied tactical movement
}

const ALLY_BOT_PROFILES: ReadonlyArray<{
  name: string;
  characterId: LobbyCharacterId;
  outfitId: OutfitId;
  weaponId: WeaponId;
  aggression: number;
}> = [
  { name: 'ARJUN_BOT', characterId: 'soldier_glb', outfitId: 'crimson_guard', weaponId: 'kriss', aggression: 1.05 },
  { name: 'KABIR_BOT', characterId: 'diesel_fbx', outfitId: 'desert_storm', weaponId: 'mk_23', aggression: 0.92 },
  { name: 'AARAV_BOT', characterId: 'soldier_glb', outfitId: 'urban_ops', weaponId: 'kriss', aggression: 1.12 },
  { name: 'SHIVAM_SNIPER', characterId: 'soldier_glb', outfitId: 'crimson_guard', weaponId: 'lr9_marksman', aggression: 0.88 },
];

const ENEMY_BOT_PROFILES: ReadonlyArray<{
  name: string;
  characterId: LobbyCharacterId;
  outfitId: OutfitId;
  weaponId: WeaponId;
  aggression: number;
}> = [
  { name: 'VIKRAM_BOT', characterId: 'soldier_glb', outfitId: 'cobalt_strike', weaponId: 'kriss', aggression: 1.08 },
  { name: 'ROHAN_BOT', characterId: 'diesel_fbx', outfitId: 'urban_ops', weaponId: 'mk_23', aggression: 0.96 },
  { name: 'DEV_BOT', characterId: 'soldier_glb', outfitId: 'desert_storm', weaponId: 'glock_17', aggression: 1.02 },
  { name: 'NEEL_BOT', characterId: 'soldier_glb', outfitId: 'cobalt_strike', weaponId: 'kriss', aggression: 1.14 },
  { name: 'RAVI_SNIPER', characterId: 'diesel_fbx', outfitId: 'cobalt_strike', weaponId: 'lr9_marksman', aggression: 0.9 },
];

export const BOT_RED_TEAM_SPAWNS: ReadonlyArray<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: 26, yaw: 0 },
  { x: -7, z: 25, yaw: -0.1 },
  { x: 7, z: 25, yaw: 0.1 },
  { x: -13, z: 26, yaw: -0.2 },
  { x: 13, z: 26, yaw: 0.2 },
];

export const BOT_BLUE_TEAM_SPAWNS: ReadonlyArray<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: -26, yaw: Math.PI },
  { x: 7, z: -25, yaw: Math.PI - 0.1 },
  { x: -7, z: -25, yaw: Math.PI + 0.1 },
  { x: 13, z: -26, yaw: Math.PI - 0.2 },
  { x: -13, z: -26, yaw: Math.PI + 0.2 },
];

export function getOfflineBotSpawn(
  team: 'red' | 'blue',
  slotIndex: number,
  isDuel: boolean,
): { x: number; z: number; yaw: number } {
  if (isDuel) {
    return team === 'red' ? { ...DUEL_RED_SPAWN } : { ...DUEL_BLUE_SPAWN };
  }
  const pool = team === 'red' ? BOT_RED_TEAM_SPAWNS : BOT_BLUE_TEAM_SPAWNS;
  return { ...pool[Math.abs(slotIndex) % pool.length] };
}

/**
 * Generates a balanced offline bot squad roster for 1v1, 2v2, or 4v4 modes.
 * Player always occupies Red Slot 0 so allies join Red Slots 1..N and enemies occupy Blue Slots 0..M.
 */
const SF_ALLY_NAMES = ['DELTA_FORCE', 'SAS_GHOST', 'GSG9_VIPER', 'ROKMC_TIGER'];
const SF_ENEMY_NAMES = ['SPETSNAZ_K', 'GIGN_HAWK', 'KSF_FALCON', 'SRG_REAPER', 'ARTC_BLADE'];

export function createBotSquadRoster(mode: BotMatchMode): BotRosterEntry[] {
  const cfg = BOT_MATCH_CONFIGS[mode];
  const isDuel = cfg.roomType === 'duel_1v1';
  const isOpenSf = mode === 'opensf_desert_camp';
  const roster: BotRosterEntry[] = [];

  for (let i = 0; i < cfg.allyBotCount; i++) {
    const profile = ALLY_BOT_PROFILES[i % ALLY_BOT_PROFILES.length];
    const spawnSlot = i + 1;
    const sp = getOfflineBotSpawn('red', spawnSlot, false);
    roster.push({
      id: `bot_red_${i + 1}`,
      name: isOpenSf ? SF_ALLY_NAMES[i % SF_ALLY_NAMES.length] : profile.name,
      team: 'red',
      characterId: profile.characterId,
      outfitId: isOpenSf ? 'desert_storm' : profile.outfitId,
      weaponId: profile.weaponId,
      spawnIndex: spawnSlot,
      spawnX: sp.x,
      spawnZ: sp.z,
      spawnYaw: sp.yaw,
      aggression: profile.aggression,
    });
  }

  for (let i = 0; i < cfg.enemyBotCount; i++) {
    const profile = ENEMY_BOT_PROFILES[i % ENEMY_BOT_PROFILES.length];
    const sp = getOfflineBotSpawn('blue', i, isDuel);
    roster.push({
      id: `bot_blue_${i + 1}`,
      name: isOpenSf ? SF_ENEMY_NAMES[i % SF_ENEMY_NAMES.length] : profile.name,
      team: 'blue',
      characterId: profile.characterId,
      outfitId: isOpenSf ? 'urban_ops' : profile.outfitId,
      weaponId: profile.weaponId,
      spawnIndex: i,
      spawnX: sp.x,
      spawnZ: sp.z,
      spawnYaw: sp.yaw,
      aggression: profile.aggression,
    });
  }

  return roster;
}

export interface BotCombatantSnapshot {
  id: string;
  team: 'red' | 'blue';
  x: number;
  z: number;
  alive: boolean;
}

export interface BotTacticalDecisionInput {
  bot: {
    id: string;
    team: 'red' | 'blue';
    x: number;
    z: number;
    yaw: number;
    strafeDir: number; // -1 or 1
    aggression: number;
    fireCooldown: number;
    weaponId: WeaponId;
  };
  targets: readonly BotCombatantSnapshot[];
  lockedInCage: boolean;
  dt: number;
  hasLineOfSight?: boolean;
  randomRoll?: number; // 0..1 deterministic hook for unit tests
}

export interface BotTacticalDecisionOutput {
  targetId: string | null;
  moveVx: number;
  moveVz: number;
  desiredYaw: number;
  shouldFire: boolean;
  hitConfirmed: boolean;
  isHeadshot: boolean;
  damage: number;
  nextFireCooldown: number;
  crouch: boolean;
}

/**
 * Pure tactical FPS Bot AI brain:
 * - Acquires nearest living opposing combatant (player or enemy bot)
 * - Advances toward optimal mid-range combat distance (~9–15m), strafes laterally in gunfights
 * - Respects Red Cage lock (stays inside cage, holds fire until cage opens)
 * - Fires fair, readable tactical bursts with realistic hit probability based on distance
 */
export function stepBotTacticalDecision(
  input: BotTacticalDecisionInput,
): BotTacticalDecisionOutput {
  const { bot, targets, lockedInCage, dt } = input;
  const clampedDt = Math.max(0, Math.min(0.1, dt));
  const nextCooldown = Math.max(0, bot.fireCooldown - clampedDt);

  let nearest: BotCombatantSnapshot | null = null;
  let nearestDist = Number.POSITIVE_INFINITY;
  for (const t of targets) {
    if (!t.alive || t.id === bot.id || t.team === bot.team) continue;
    const d = Math.hypot(t.x - bot.x, t.z - bot.z);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = t;
    }
  }

  if (!nearest) {
    return {
      targetId: null,
      moveVx: 0,
      moveVz: 0,
      desiredYaw: bot.yaw,
      shouldFire: false,
      hitConfirmed: false,
      isHeadshot: false,
      damage: 0,
      nextFireCooldown: nextCooldown,
      crouch: false,
    };
  }

  const dx = nearest.x - bot.x;
  const dz = nearest.z - bot.z;
  const dist = Math.max(0.001, nearestDist);
  const dirX = dx / dist;
  const dirZ = dz / dist;
  // Engine yaw convention: forward = (-sin(yaw), -cos(yaw))
  const desiredYaw = Math.atan2(-dx, -dz);

  if (lockedInCage) {
    return {
      targetId: nearest.id,
      moveVx: 0,
      moveVz: 0,
      desiredYaw,
      shouldFire: false,
      hitConfirmed: false,
      isHeadshot: false,
      damage: 0,
      nextFireCooldown: Math.max(0.35, nextCooldown),
      crouch: false,
    };
  }

  const baseSpeed = 4.65 * Math.max(0.75, Math.min(1.25, bot.aggression));
  const preferredMin = 8.0;
  const preferredMax = 15.5;
  const strafeSign = bot.strafeDir >= 0 ? 1 : -1;
  // Perpendicular right vector to (dirX, dirZ)
  const perpX = -dirZ * strafeSign;
  const perpZ = dirX * strafeSign;

  let forwardWeight = 0;
  let strafeWeight = 0.72;
  if (dist > preferredMax) {
    forwardWeight = 0.95;
    strafeWeight = 0.35;
  } else if (dist < preferredMin) {
    forwardWeight = -0.58;
    strafeWeight = 0.85;
  } else {
    forwardWeight = 0.14;
    strafeWeight = 0.92;
  }

  let vx = dirX * forwardWeight + perpX * strafeWeight;
  let vz = dirZ * forwardWeight + perpZ * strafeWeight;
  const vLen = Math.hypot(vx, vz);
  if (vLen > 0.001) {
    vx = (vx / vLen) * baseSpeed;
    vz = (vz / vLen) * baseSpeed;
  }

  const los = input.hasLineOfSight ?? true;
  const engageRange = 36;
  const shouldFire = los && dist <= engageRange && nextCooldown <= 0;

  let hitConfirmed = false;
  let isHeadshot = false;
  let damage = 0;
  let resetCooldown = nextCooldown;

  if (shouldFire) {
    const roll = input.randomRoll ?? 0.5;
    // Distance falloff accuracy: fair & fun (close ~52%, mid ~36%, far ~20%)
    const hitChance = Math.max(0.18, Math.min(0.58, 0.56 - (dist / 42) * 0.34));
    hitConfirmed = roll < hitChance;
    isHeadshot = hitConfirmed && roll < hitChance * 0.22;
    const baseDmg = bot.weaponId === 'mk_23' ? 17 : bot.weaponId === 'glock_17' ? 14 : 13;
    damage = hitConfirmed ? (isHeadshot ? Math.round(baseDmg * 1.65) : baseDmg) : 0;
    const baseInterval = bot.weaponId === 'kriss' ? 0.32 : bot.weaponId === 'glock_17' ? 0.48 : 0.62;
    resetCooldown = baseInterval + (roll * 0.22);
  }

  return {
    targetId: nearest.id,
    moveVx: vx,
    moveVz: vz,
    desiredYaw,
    shouldFire,
    hitConfirmed,
    isHeadshot,
    damage,
    nextFireCooldown: resetCooldown,
    crouch: dist > 11 && dist < 21 && bot.strafeDir < 0,
  };
}

// ============================================================
// 3rd-Person Skeletal Combat Walk, Aim & Recoil Pose Kinematics
// ============================================================

export interface SoldierLocomotionPose {
  strideBlend: number;
  leftLegPitch: number;
  rightLegPitch: number;
  leftKneeBend: number;
  rightKneeBend: number;
  spinePitch: number;
  chestYaw: number;
  bodyBobY: number;
  gunBobY: number;
  gunRecoilZ: number;
  gunRecoilPitch: number;
  armAimPitchOffset: number;
}

/**
 * Pure kinematic solver for 3rd-person Online Player & Offline Bot skeletal rigs.
 * Guarantees natural opposite-phase leg strides, anatomically valid backward knee bends (>= 0),
 * steady two-handed weapon-aim posture, and crisp recoil kick without T-pose drift.
 */
export function computeSoldierLocomotionPose(input: {
  moveSpeed: number; // meters per second (0..9)
  walkPhase: number;
  pitch: number; // vertical aim pitch (-1.2..1.2)
  crouch: boolean;
  muzzleTimer: number; // > 0 right after firing
  elapsedSec: number;
}): SoldierLocomotionPose {
  const safeSpeed = Number.isFinite(input.moveSpeed) ? Math.max(0, input.moveSpeed) : 0;
  const strideBlend = Math.max(0, Math.min(1, safeSpeed / 4.2));
  const phase = Number.isFinite(input.walkPhase) ? input.walkPhase : 0;
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);

  const legAmp = input.crouch ? 0.42 : 0.68;
  const leftLegPitch = sinP * legAmp * strideBlend + 0;
  const rightLegPitch = -sinP * legAmp * strideBlend + 0;

  // Knees bend ONLY backward (>= 0): peak bend occurs while the leg swings forward
  const baseKnee = input.crouch ? 0.58 : 0.08;
  const leftKneeBend = baseKnee + Math.max(0, -cosP) * 0.62 * strideBlend;
  const rightKneeBend = baseKnee + Math.max(0, cosP) * 0.62 * strideBlend;

  const breath = Math.sin((Number.isFinite(input.elapsedSec) ? input.elapsedSec : 0) * 2.4) * 0.014;
  const recoilNorm = Math.max(0, Math.min(1, (input.muzzleTimer || 0) / 0.085));
  const clampedPitch = Math.max(-0.65, Math.min(0.65, Number.isFinite(input.pitch) ? input.pitch : 0));

  return {
    strideBlend,
    leftLegPitch: Object.is(leftLegPitch, -0) ? 0 : leftLegPitch,
    rightLegPitch: Object.is(rightLegPitch, -0) ? 0 : rightLegPitch,
    leftKneeBend,
    rightKneeBend,
    spinePitch: (input.crouch ? 0.2 : 0.08 * strideBlend) + breath - recoilNorm * 0.06,
    chestYaw: sinP * 0.14 * strideBlend + 0,
    bodyBobY: Math.abs(sinP) * 0.052 * strideBlend - (input.crouch ? 0.24 : 0),
    gunBobY: Math.sin(phase * 2) * 0.018 * strideBlend + breath * 0.5,
    gunRecoilZ: recoilNorm * 0.065,
    gunRecoilPitch: recoilNorm * 0.14,
    armAimPitchOffset: clampedPitch * 0.55 - recoilNorm * 0.14,
  };
}

// ============================================================
// Weapon Skin Armory (Free Fire Evo / BGMI Mythic Finishes)
// ============================================================

export type WeaponSkinId =
  | 'tactical_matte'
  | 'cobra_evo'
  | 'glacier_frost'
  | 'pharaoh_gold'
  | 'venom_viper'
  | 'cyber_phantom';

export interface WeaponSkinPreset {
  id: WeaponSkinId;
  label: string;
  tier: 'Standard' | 'Epic' | 'Evo' | 'Mythic';
  primaryHex: string;
  accentHex: string;
  emissiveHex: string;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
  tintStrength: number; // 0 = original GLTF albedo, > 0 blends metallic finish
}

export const WEAPON_SKIN_PRESETS: readonly WeaponSkinPreset[] = [
  {
    id: 'tactical_matte',
    label: 'Tactical Matte',
    tier: 'Standard',
    primaryHex: '#3f4752',
    accentHex: '#94a3b8',
    emissiveHex: '#000000',
    emissiveIntensity: 0,
    metalness: 0.42,
    roughness: 0.56,
    tintStrength: 0,
  },
  {
    id: 'cobra_evo',
    label: 'Cobra Evo Crimson',
    tier: 'Evo',
    primaryHex: '#991b1b',
    accentHex: '#ef4444',
    emissiveHex: '#dc2626',
    emissiveIntensity: 0.34,
    metalness: 0.78,
    roughness: 0.26,
    tintStrength: 0.72,
  },
  {
    id: 'glacier_frost',
    label: 'Glacier Frost',
    tier: 'Mythic',
    primaryHex: '#7dd3fc',
    accentHex: '#e0f2fe',
    emissiveHex: '#38bdf8',
    emissiveIntensity: 0.36,
    metalness: 0.64,
    roughness: 0.18,
    tintStrength: 0.76,
  },
  {
    id: 'pharaoh_gold',
    label: 'Pharaoh X-Gold',
    tier: 'Mythic',
    primaryHex: '#eab308',
    accentHex: '#fef08a',
    emissiveHex: '#ca8a04',
    emissiveIntensity: 0.28,
    metalness: 0.92,
    roughness: 0.2,
    tintStrength: 0.78,
  },
  {
    id: 'venom_viper',
    label: 'Venom Viper',
    tier: 'Epic',
    primaryHex: '#15803d',
    accentHex: '#4ade80',
    emissiveHex: '#22c55e',
    emissiveIntensity: 0.3,
    metalness: 0.7,
    roughness: 0.28,
    tintStrength: 0.68,
  },
  {
    id: 'cyber_phantom',
    label: 'Cyber Phantom',
    tier: 'Evo',
    primaryHex: '#3730a3',
    accentHex: '#818cf8',
    emissiveHex: '#6366f1',
    emissiveIntensity: 0.32,
    metalness: 0.82,
    roughness: 0.22,
    tintStrength: 0.72,
  },
] as const;

export function getWeaponSkinPreset(id: string | undefined): WeaponSkinPreset {
  return WEAPON_SKIN_PRESETS.find((s) => s.id === id) ?? WEAPON_SKIN_PRESETS[0];
}

// ============================================================
// Free Fire Deployable Gloo Wall Energy Shield
// ============================================================

export const GLOO_WALL_START_CHARGES = 2;
export const GLOO_WALL_MAX_CHARGES = 3;
export const GLOO_WALL_MAX_HP = 280;
export const GLOO_WALL_LIFETIME_SEC = 22;
export const GLOO_WALL_COOLDOWN_SEC = 1.25;
export const GLOO_WALL_WIDTH = 3.2;
export const GLOO_WALL_HEIGHT = 2.25;
export const GLOO_WALL_THICKNESS = 0.55;

export interface GlooWallLogicState {
  id: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  lifetimeLeft: number;
  maxLifetime: number;
  obstacleBox: BoxObstacle;
}

/**
 * Computes a safe world position & axis-aligned blocking box for a Free Fire Gloo Wall
 * deployed ~3.4m ahead of the player along their aim yaw, clamped inside arena bounds.
 */
export function computeGlooWallPlacement(input: {
  id: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  distance?: number;
  arenaHalfX?: number;
  arenaHalfZ?: number;
}): GlooWallLogicState {
  const dist = input.distance ?? 3.4;
  const halfX = (input.arenaHalfX ?? ARENA_HALF_X) - 2.0;
  const halfZ = (input.arenaHalfZ ?? ARENA_HALF_Z) - 2.0;
  const forwardX = -Math.sin(input.playerYaw);
  const forwardZ = -Math.cos(input.playerYaw);

  const rawX = input.playerX + forwardX * dist;
  const rawZ = input.playerZ + forwardZ * dist;
  const x = Math.max(-halfX, Math.min(halfX, rawX));
  const z = Math.max(-halfZ, Math.min(halfZ, rawZ));

  // Rotate wall footprint extents into world AABB for fast collision & bullet blocking
  const cos = Math.abs(Math.cos(input.playerYaw));
  const sin = Math.abs(Math.sin(input.playerYaw));
  const halfW = GLOO_WALL_WIDTH * 0.5;
  const halfD = GLOO_WALL_THICKNESS * 0.5;
  const extX = Math.max(0.45, halfW * cos + halfD * sin);
  const extZ = Math.max(0.45, halfW * sin + halfD * cos);

  return {
    id: input.id,
    x,
    z,
    yaw: input.playerYaw,
    hp: GLOO_WALL_MAX_HP,
    maxHp: GLOO_WALL_MAX_HP,
    lifetimeLeft: GLOO_WALL_LIFETIME_SEC,
    maxLifetime: GLOO_WALL_LIFETIME_SEC,
    obstacleBox: {
      minX: x - extX,
      maxX: x + extX,
      minZ: z - extZ,
      maxZ: z + extZ,
    },
  };
}

export function damageGlooWall(
  wall: GlooWallLogicState,
  damage: number,
): { destroyed: boolean; hpRatio: number } {
  const dmg = Math.max(0, Number(damage) || 0);
  wall.hp = Math.max(0, wall.hp - dmg);
  return {
    destroyed: wall.hp <= 0,
    hpRatio: wall.hp / Math.max(1, wall.maxHp),
  };
}

export function stepGlooWallLifetime(wall: GlooWallLogicState, dt: number): boolean {
  wall.lifetimeLeft = Math.max(0, wall.lifetimeLeft - Math.max(0, dt));
  return wall.lifetimeLeft <= 0 || wall.hp <= 0;
}

// ============================================================
// BGMI Tactical Power Slide Kinematics
// ============================================================

export const TACTICAL_SLIDE_DURATION_SEC = 0.52;
export const TACTICAL_SLIDE_COOLDOWN_SEC = 1.65;
export const TACTICAL_SLIDE_SPEED = 11.6;

export interface TacticalSlideState {
  active: boolean;
  timer: number;
  cooldown: number;
  dirX: number;
  dirZ: number;
}

export function createInitialSlideState(): TacticalSlideState {
  return {
    active: false,
    timer: 0,
    cooldown: 0,
    dirX: 0,
    dirZ: -1,
  };
}

/**
 * Triggers a BGMI-style high-speed forward Tactical Slide when crouching while moving forward on ground.
 */
export function tryTriggerTacticalSlide(
  state: TacticalSlideState,
  params: {
    onGround: boolean;
    isMovingForward: boolean;
    yaw: number;
  },
): boolean {
  if (state.active || state.cooldown > 0 || !params.onGround || !params.isMovingForward) {
    return false;
  }
  state.active = true;
  state.timer = TACTICAL_SLIDE_DURATION_SEC;
  state.cooldown = TACTICAL_SLIDE_COOLDOWN_SEC;
  state.dirX = -Math.sin(params.yaw);
  state.dirZ = -Math.cos(params.yaw);
  return true;
}

export function stepTacticalSlide(
  state: TacticalSlideState,
  dt: number,
): { active: boolean; speed: number; fovBoostDeg: number; cameraRollRad: number } {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  if (state.cooldown > 0) {
    state.cooldown = Math.max(0, state.cooldown - safeDt);
  }
  if (!state.active) {
    return { active: false, speed: 0, fovBoostDeg: 0, cameraRollRad: 0 };
  }
  state.timer = Math.max(0, state.timer - safeDt);
  if (state.timer <= 0) {
    state.active = false;
    return { active: false, speed: 0, fovBoostDeg: 0, cameraRollRad: 0 };
  }
  const t = state.timer / TACTICAL_SLIDE_DURATION_SEC; // 1 -> 0
  // Smooth ease-out surge: fastest at launch, smoothly decelerates into tactical crouch
  const speed = TACTICAL_SLIDE_SPEED * (0.48 + 0.52 * t);
  const fovBoostDeg = 8.5 * Math.sin(t * Math.PI);
  const cameraRollRad = -0.055 * Math.sin(t * Math.PI);
  return { active: true, speed, fovBoostDeg, cameraRollRad };
}

// ============================================================
// Killstreak Scorestreaks (UAV Radar Sweep & Combat Overdrive)
// ============================================================

export const UAV_KILL_THRESHOLD = 3;
export const OVERDRIVE_KILL_THRESHOLD = 5;
export const UAV_DURATION_SEC = 12;
export const OVERDRIVE_DURATION_SEC = 10;

export type ScorestreakType = 'none' | 'uav' | 'overdrive';

export interface ScorestreakState {
  points: number; // consecutive kills toward streak (0..5)
  readyType: ScorestreakType;
  uavActiveTimer: number;
  overdriveActiveTimer: number;
}

export function createInitialScorestreakState(): ScorestreakState {
  return {
    points: 0,
    readyType: 'none',
    uavActiveTimer: 0,
    overdriveActiveTimer: 0,
  };
}

export function awardScorestreakKill(
  state: ScorestreakState,
): { unlocked: ScorestreakType | null } {
  const prevReady = state.readyType;
  state.points = Math.min(OVERDRIVE_KILL_THRESHOLD, state.points + 1);
  if (state.points >= OVERDRIVE_KILL_THRESHOLD) {
    state.readyType = 'overdrive';
  } else if (state.points >= UAV_KILL_THRESHOLD) {
    state.readyType = 'uav';
  }
  const unlocked = state.readyType !== prevReady && state.readyType !== 'none' ? state.readyType : null;
  return { unlocked };
}

export function activateReadyScorestreak(
  state: ScorestreakState,
): { activated: ScorestreakType; healAmount: number; bonusGlooWalls: number } {
  if (state.readyType === 'overdrive') {
    state.points = 0;
    state.readyType = 'none';
    state.overdriveActiveTimer = OVERDRIVE_DURATION_SEC;
    state.uavActiveTimer = Math.max(state.uavActiveTimer, UAV_DURATION_SEC * 0.75);
    return { activated: 'overdrive', healAmount: 35, bonusGlooWalls: 1 };
  }
  if (state.readyType === 'uav') {
    state.points = 0;
    state.readyType = 'none';
    state.uavActiveTimer = UAV_DURATION_SEC;
    return { activated: 'uav', healAmount: 0, bonusGlooWalls: 0 };
  }
  return { activated: 'none', healAmount: 0, bonusGlooWalls: 0 };
}

export function stepScorestreakState(state: ScorestreakState, dt: number): void {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  if (state.uavActiveTimer > 0) {
    state.uavActiveTimer = Math.max(0, state.uavActiveTimer - safeDt);
  }
  if (state.overdriveActiveTimer > 0) {
    state.overdriveActiveTimer = Math.max(0, state.overdriveActiveTimer - safeDt);
  }
}

// ============================================================
// OpenSF / Soldier Front Legacy: C4 Bomb Demolition & Gamepad Helpers
// ============================================================

export type BombSiteId = 'A' | 'B';
export type BombPhase = 'carry' | 'planting' | 'planted' | 'detonated' | 'defused';

export interface BombSitePoint {
  id: BombSiteId;
  x: number;
  z: number;
  radius: number;
}

export const DESERT_CAMP_SITES: readonly BombSitePoint[] = [
  { id: 'A', x: -16.5, z: -4.5, radius: 4.2 },
  { id: 'B', x: 16.5, z: -4.5, radius: 4.2 },
];

export const BOMB_PLANT_DURATION_SEC = 2.4;
export const BOMB_DEFUSE_DURATION_SEC = 3.0;
export const BOMB_FUSE_DURATION_SEC = 25.0;
export const BOMB_DETONATION_BONUS_SCORE = 5;

export interface BombObjectiveState {
  active: boolean;
  phase: BombPhase;
  plantedSite: BombSiteId | null;
  nearbySite: BombSiteId | null;
  plantProgress: number; // 0..1
  defuseProgress: number; // 0..1
  fuseLeft: number; // seconds
  resetCooldown: number;
}

export function createInitialBombState(active: boolean): BombObjectiveState {
  return {
    active,
    phase: 'carry',
    plantedSite: null,
    nearbySite: null,
    plantProgress: 0,
    defuseProgress: 0,
    fuseLeft: BOMB_FUSE_DURATION_SEC,
    resetCooldown: 0,
  };
}

export function findNearbyBombSite(
  x: number,
  z: number,
  sites: readonly BombSitePoint[] = DESERT_CAMP_SITES,
): BombSiteId | null {
  for (const s of sites) {
    const dx = x - s.x;
    const dz = z - s.z;
    if (dx * dx + dz * dz <= s.radius * s.radius) {
      return s.id;
    }
  }
  return null;
}

export interface BombStepEvents {
  justPlanted: BombSiteId | null;
  justDetonated: BombSiteId | null;
  justDefused: BombSiteId | null;
  justReset: boolean;
}

export function stepBombObjective(
  state: BombObjectiveState,
  dt: number,
  input: {
    playerX: number;
    playerZ: number;
    playerAlive: boolean;
    holdingPlant: boolean;
    enemyDefusing: boolean;
  },
): BombStepEvents {
  const events: BombStepEvents = {
    justPlanted: null,
    justDetonated: null,
    justDefused: null,
    justReset: false,
  };
  if (!state.active) return events;
  const safeDt = Math.max(0, Math.min(0.1, dt));

  state.nearbySite = input.playerAlive ? findNearbyBombSite(input.playerX, input.playerZ) : null;

  if (state.phase === 'detonated' || state.phase === 'defused') {
    state.resetCooldown = Math.max(0, state.resetCooldown - safeDt);
    if (state.resetCooldown === 0) {
      state.phase = 'carry';
      state.plantedSite = null;
      state.plantProgress = 0;
      state.defuseProgress = 0;
      state.fuseLeft = BOMB_FUSE_DURATION_SEC;
      events.justReset = true;
    }
    return events;
  }

  if (state.phase === 'carry' || state.phase === 'planting') {
    if (input.playerAlive && input.holdingPlant && state.nearbySite) {
      state.phase = 'planting';
      state.plantProgress = Math.min(1, state.plantProgress + safeDt / BOMB_PLANT_DURATION_SEC);
      if (state.plantProgress >= 1) {
        state.phase = 'planted';
        state.plantedSite = state.nearbySite;
        state.plantProgress = 0;
        state.defuseProgress = 0;
        state.fuseLeft = BOMB_FUSE_DURATION_SEC;
        events.justPlanted = state.plantedSite;
      }
    } else {
      state.phase = 'carry';
      state.plantProgress = Math.max(0, state.plantProgress - safeDt * 1.8);
    }
    return events;
  }

  if (state.phase === 'planted') {
    state.fuseLeft = Math.max(0, state.fuseLeft - safeDt);
    if (input.enemyDefusing) {
      state.defuseProgress = Math.min(1, state.defuseProgress + safeDt / BOMB_DEFUSE_DURATION_SEC);
      if (state.defuseProgress >= 1) {
        const site = state.plantedSite;
        state.phase = 'defused';
        state.defuseProgress = 0;
        state.resetCooldown = 4.0;
        events.justDefused = site;
        return events;
      }
    } else {
      state.defuseProgress = Math.max(0, state.defuseProgress - safeDt * 1.4);
    }

    if (state.fuseLeft <= 0) {
      const site = state.plantedSite;
      state.phase = 'detonated';
      state.defuseProgress = 0;
      state.resetCooldown = 4.5;
      events.justDetonated = site;
    }
  }

  return events;
}

/**
 * OpenSF-style analog stick deadzone & response curve for Xbox / DualShock / DualSense controllers.
 */
export function applyGamepadDeadzone(value: number, deadzone = 0.16): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.max(-1, Math.min(1, value));
  const abs = Math.abs(clamped);
  if (abs <= deadzone) return 0;
  const scaled = (abs - deadzone) / Math.max(0.01, 1 - deadzone);
  return Math.sign(clamped) * Math.min(1, scaled * scaled * 0.45 + scaled * 0.55);
}


