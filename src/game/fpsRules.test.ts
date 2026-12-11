import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAmmoPickup,
  applyBarrelDamage,
  applyLookDelta,
  applyPlayerDamage,
  applyPlayerHeal,
  applyZombieDamage,
  attemptFire,
  attemptReload,
  clampHudLayout,
  computeBarrelSplashDamage,
  computeJoystickInput,
  createInitialArsenal,
  createInitialPlayer,
  createZombieLogic,
  CROUCH_EYE_HEIGHT,
  determineZombieDrop,
  detectIsTouchDevice,
  getAmmoColorTier,
  getWeaponConfig,
  HEADSHOT_MULTIPLIER,
  MAX_PITCH_RAD,
  PLAYER_MAX_HP,
  shouldShowRotateOverlay,
  stepPlayerMovement,
  stepZombieAi,
  tickWeaponTimers,
} from './fpsRules';

test('virtual joystick deadzone, clamping, and auto-sprint ring', () => {
  const insideDeadzone = computeJoystickInput(4, -3, 52, 0.14, 0.85);
  assert.equal(insideDeadzone.x, 0);
  assert.equal(insideDeadzone.y, 0);
  assert.equal(insideDeadzone.autoSprint, false);

  const farForward = computeJoystickInput(0, -120, 52, 0.14, 0.85);
  assert.equal(farForward.knobY, -52);
  assert.ok(farForward.y < -0.95);
  assert.equal(farForward.autoSprint, true);

  const strafeRight = computeJoystickInput(52, 0, 52, 0.14, 0.85);
  assert.ok(strafeRight.x > 0.95);
  assert.equal(strafeRight.autoSprint, false);
});

test('touch look delta integrates yaw and clamps pitch to +/-85 degrees', () => {
  const turnRight = applyLookDelta(0, 0, 100, 0, 0.004);
  assert.ok(turnRight.yaw < 0);
  assert.equal(turnRight.pitch, 0);

  const extremeUp = applyLookDelta(0, 0, 0, -5000, 0.01);
  assert.equal(extremeUp.pitch, MAX_PITCH_RAD);

  const extremeDown = applyLookDelta(0, 0, 0, 5000, 0.01);
  assert.equal(extremeDown.pitch, -MAX_PITCH_RAD);
});

test('limited ammo firing, reload transfer, ammo pickup cap, and HUD tiers', () => {
  const arsenal = createInitialArsenal();
  const mk23 = arsenal.mk_23;
  const cfg = getWeaponConfig('mk_23');

  // Verify ammo is genuinely limited (not 999)
  assert.equal(mk23.ammo, 36);
  assert.ok(mk23.ammo < 100);

  for (let i = 0; i < 12; i++) {
    assert.equal(attemptFire(mk23, cfg), 'fired');
    tickWeaponTimers(mk23, cfg.shotCooldown + 0.01);
  }
  assert.equal(mk23.bullets, 0);
  assert.equal(getAmmoColorTier(mk23.bullets, mk23.maxBullets), 'critical');
  assert.equal(attemptFire(mk23, cfg), 'empty');

  tickWeaponTimers(mk23, 0.3);
  assert.equal(attemptReload(mk23, cfg), true);
  const done = tickWeaponTimers(mk23, cfg.reloadDuration + 0.01);
  assert.equal(done.reloadCompleted, true);
  assert.equal(mk23.bullets, 12);
  assert.equal(mk23.ammo, 24);
  assert.equal(getAmmoColorTier(mk23.bullets, mk23.maxBullets), 'normal');

  // Ammo pickup replenishes reserve ammo without exceeding cap
  const picked = applyAmmoPickup(arsenal, 'mk_23');
  assert.equal(picked.activeAdded, cfg.pickupAmmo);
  assert.equal(mk23.ammo, 36);
});

test('barrel damage and chain-reaction splash formula match barrel.gd', () => {
  assert.equal(computeBarrelSplashDamage(0), 300);
  assert.equal(computeBarrelSplashDamage(10), 250);
  assert.equal(computeBarrelSplashDamage(20), 0);

  const barrel = { id: 'b0', x: 0, z: 0, durability: 100, exploded: false };
  assert.equal(applyBarrelDamage(barrel, 40).justExploded, false);
  assert.equal(barrel.durability, 60);
  assert.equal(applyBarrelDamage(barrel, 65).justExploded, true);
  assert.equal(barrel.exploded, true);
  assert.equal(applyBarrelDamage(barrel, 50).justExploded, false);
});

test('zombie damage, headshot multiplier, death state, and HP/Ammo drops', () => {
  const z = createZombieLogic('z1', 'walker', -12, 10, 1);
  const bodyHit = applyZombieDamage(z, 30, false);
  assert.equal(bodyHit.dealtDamage, 30);
  assert.equal(bodyHit.justDied, false);

  const headHit = applyZombieDamage(z, 40, true);
  assert.equal(headHit.dealtDamage, 40 * HEADSHOT_MULTIPLIER);
  assert.equal(headHit.headshot, true);
  assert.equal(headHit.justDied, true);
  assert.equal(z.dead, true);

  // Drop table awards both HP and Ammo across rolls
  assert.equal(determineZombieDrop(40, PLAYER_MAX_HP, 0.7, 0.1), 'hp');
  assert.equal(determineZombieDrop(100, PLAYER_MAX_HP, 0.2, 0.55), 'ammo');

  // Player damage & heal bounds
  const hurt = applyPlayerDamage(100, 35);
  assert.equal(hurt.hp, 65);
  assert.equal(hurt.dead, false);

  const healed = applyPlayerHeal(hurt.hp, 28);
  assert.equal(healed.hp, 93);
  assert.equal(healed.healed, 28);

  const lethal = applyPlayerDamage(20, 30);
  assert.equal(lethal.hp, 0);
  assert.equal(lethal.dead, true);
});

test('zombie AI chases player, separates from peers, and melee attacks in range', () => {
  const z = createZombieLogic('z1', 'walker', -10, 10, 1);
  const startDist = Math.hypot(0 - z.x, 10 - z.z);
  for (let i = 0; i < 20; i++) {
    stepZombieAi(z, 0, 10, [], [z], 0.05);
  }
  const endDist = Math.hypot(0 - z.x, 10 - z.z);
  assert.ok(endDist < startDist - 1.5, 'Zombie should advance toward player');

  // Move zombie into melee range and verify attack triggers
  z.x = -1.2;
  z.z = 10;
  z.attackTimer = 0;
  z.flinchTimer = 0;
  const hit = stepZombieAi(z, 0, 10, [], [z], 0.05);
  assert.equal(hit.attackedPlayer, true);
  assert.ok(hit.damage > 0);
});

test('device auto-detection, landscape rotate-lock, and HUD layout clamping', () => {
  assert.equal(
    detectIsTouchDevice({
      hasTouchPoints: false,
      coarsePointer: false,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    }),
    false,
  );
  assert.equal(
    detectIsTouchDevice({
      hasTouchPoints: true,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
    }),
    true,
  );

  // Portrait phone triggers rotate gate; landscape phone & desktop do not
  assert.equal(shouldShowRotateOverlay({ width: 390, height: 844, isTouchDevice: true }), true);
  assert.equal(shouldShowRotateOverlay({ width: 844, height: 390, isTouchDevice: true }), false);
  assert.equal(shouldShowRotateOverlay({ width: 1440, height: 900, isTouchDevice: false }), false);

  // HUD layout clamping
  const clamped = clampHudLayout({ opacity: 0.1, controlScale: 3.0, offsets: { joystick: { x: 999, y: -999 }, actions: { x: 0, y: 0 }, weapons: { x: 0, y: 0 }, vitals: { x: 0, y: 0 } } });
  assert.equal(clamped.opacity, 0.35);
  assert.equal(clamped.controlScale, 1.25);
  assert.equal(clamped.offsets.joystick.x, 220);
  assert.equal(clamped.offsets.joystick.y, -180);
});

test('player movement, crouch interpolation, jump, and wall collision work cleanly', () => {
  const player = createInitialPlayer();
  const wall = [{ minX: 6.2, maxX: 7.8, minZ: -2, maxZ: 18 }];

  for (let i = 0; i < 30; i++) {
    stepPlayerMovement(player, { moveX: 0, moveZ: 0, sprint: false, crouch: true, jumpPressed: false }, wall, 0.04);
  }
  assert.ok(Math.abs(player.eyeHeight - CROUCH_EYE_HEIGHT) < 0.06);

  const jumpRes = stepPlayerMovement(
    player,
    { moveX: 0, moveZ: 0, sprint: false, crouch: false, jumpPressed: true },
    wall,
    0.02,
  );
  assert.equal(jumpRes.jumped, true);
  assert.equal(player.onGround, false);

  player.x = 5.4;
  player.z = 10;
  player.yaw = 0;
  for (let i = 0; i < 20; i++) {
    stepPlayerMovement(player, { moveX: 1, moveZ: 0, sprint: false, crouch: false, jumpPressed: false }, wall, 0.04);
  }
  assert.ok(player.x <= 5.7, `Expected wall collision to keep x <= 5.7, got ${player.x}`);
});

test('multi-touch tracker supports 4+ simultaneous fingers without blocking instant taps', async () => {
  const {
    createMultiTouchState,
    claimJoystickPointer,
    releaseJoystickPointer,
    pressFirePointer,
    moveFirePointer,
    releaseFirePointer,
    pressJumpPointer,
    releaseJumpPointer,
    shouldAcceptInstantTap,
  } = await import('./fpsRules');

  const mt = createMultiTouchState();

  // Finger 1 holds joystick
  assert.equal(claimJoystickPointer(mt, 101), true);
  // Finger 2 holds fire while joystick stays active
  assert.equal(pressFirePointer(mt, 102, 700, 300), true);
  assert.equal(mt.joyPointerId, 101);
  assert.equal(mt.firePointers.has(102), true);

  // Dragging Finger 2 on fire button tracks aim delta smoothly
  const delta = moveFirePointer(mt, 102, 718, 292);
  assert.deepEqual(delta, { dx: 18, dy: -8 });

  // Finger 3 taps ADS immediately while Finger 1 (joystick) & Finger 2 (fire) remain held!
  assert.equal(shouldAcceptInstantTap(mt, 'ads', 1000), true);
  // Synthetic duplicate click 15ms later is rejected so ADS does not double-toggle
  assert.equal(shouldAcceptInstantTap(mt, 'ads', 1015), false);
  // Second intentional tap 120ms later works immediately
  assert.equal(shouldAcceptInstantTap(mt, 'ads', 1120), true);

  // Finger 4 hits Jump simultaneously
  assert.equal(pressJumpPointer(mt, 104), true);
  assert.equal(mt.jumpPointers.size, 1);

  // Releasing Jump (104) does not disturb Joystick (101) or Fire (102)
  assert.equal(releaseJumpPointer(mt, 104), false);
  assert.equal(mt.joyPointerId, 101);
  assert.equal(mt.firePointers.has(102), true);

  // Releasing Fire (102) keeps Joystick (101) active
  assert.equal(releaseFirePointer(mt, 102), false);
  assert.equal(mt.joyPointerId, 101);

  // Releasing Joystick (101) clears joystick cleanly
  assert.equal(releaseJoystickPointer(mt, 101), true);
  assert.equal(mt.joyPointerId, null);
});

test('independent SFX and background music volume clamping and effective bus gain', async () => {
  const { clampAudioMix, computeEffectiveBusGain, DEFAULT_AUDIO_MIX } = await import('./fpsRules');

  const defaults = clampAudioMix(undefined);
  assert.deepEqual(defaults, DEFAULT_AUDIO_MIX);

  const clamped = clampAudioMix({
    sfxVolume: 1.8,
    musicVolume: -0.4,
    muted: false,
  });
  assert.equal(clamped.sfxVolume, 1);
  assert.equal(clamped.musicVolume, 0);
  assert.equal(clamped.muted, false);

  const independent = clampAudioMix({ sfxVolume: 0.25, musicVolume: 0.9, muted: false });
  const sfxGain = computeEffectiveBusGain(independent.sfxVolume, independent.muted);
  const musicGain = computeEffectiveBusGain(independent.musicVolume, independent.muted);
  assert.ok(sfxGain > 0 && sfxGain < 0.25);
  assert.ok(musicGain > sfxGain && musicGain < 0.95);

  // Muting zeroes both buses independently of saved slider levels
  assert.equal(computeEffectiveBusGain(independent.sfxVolume, true), 0);
  assert.equal(computeEffectiveBusGain(independent.musicVolume, true), 0);
});

test('wave difficulty scaler increases zombie movement speed and melee damage across waves', async () => {
  const { computeWaveDifficulty, ZOMBIE_SPECS } = await import('./fpsRules');

  // Invalid / low wave numbers normalize cleanly to Wave 1 baseline
  const w0 = computeWaveDifficulty(0);
  const w1 = computeWaveDifficulty(1);
  assert.equal(w0.wave, 1);
  assert.equal(w1.speedMultiplier, 1);
  assert.equal(w1.damageMultiplier, 1);
  assert.equal(w1.hpMultiplier, 1);
  assert.equal(w1.threatLevel, 'Standard');

  const w3 = computeWaveDifficulty(3);
  const w5 = computeWaveDifficulty(5);
  const w9 = computeWaveDifficulty(9);
  const w50 = computeWaveDifficulty(50);

  // Monotonic progression of speed & damage multipliers
  assert.ok(w3.speedMultiplier > w1.speedMultiplier);
  assert.ok(w5.speedMultiplier > w3.speedMultiplier);
  assert.ok(w9.speedMultiplier > w5.speedMultiplier);
  assert.ok(w3.damageMultiplier > w1.damageMultiplier);
  assert.ok(w5.damageMultiplier > w3.damageMultiplier);
  assert.ok(w9.damageMultiplier > w5.damageMultiplier);

  // Threat levels escalate cleanly and extreme waves respect upper caps
  assert.equal(w3.threatLevel, 'Elevated');
  assert.equal(w5.threatLevel, 'Severe');
  assert.equal(w9.threatLevel, 'Extreme');
  assert.equal(w50.threatLevel, 'Nightmare');
  assert.equal(w50.speedMultiplier, 1.65);
  assert.equal(w50.damageMultiplier, 2.5);

  // Verify every archetype gets exact baseline on Wave 1 and strictly higher speed & damage on Wave 5
  for (const archetype of ['walker', 'runner', 'brute', 'monster'] as const) {
    const z1 = createZombieLogic(`z1_${archetype}`, archetype, -14, 10, 1);
    const z5 = createZombieLogic(`z5_${archetype}`, archetype, -14, 10, 5);
    assert.equal(z1.speed, ZOMBIE_SPECS[archetype].speed);
    assert.equal(z1.attackDamage, ZOMBIE_SPECS[archetype].attackDamage);
    assert.ok(z5.speed > z1.speed, `${archetype} Wave 5 speed should exceed Wave 1`);
    assert.ok(z5.attackDamage > z1.attackDamage, `${archetype} Wave 5 damage should exceed Wave 1`);
    assert.ok(z5.attackCooldown < z1.attackCooldown, `${archetype} Wave 5 attack cadence should tighten`);
  }

  // Verify real AI simulation covers more ground and deals more melee damage on Wave 6 vs Wave 1
  const walkerW1 = createZombieLogic('sim1', 'walker', -12, 10, 1);
  const walkerW6 = createZombieLogic('sim6', 'walker', -12, 10, 6);
  for (let i = 0; i < 20; i++) {
    stepZombieAi(walkerW1, 0, 10, [], [walkerW1], 0.05);
    stepZombieAi(walkerW6, 0, 10, [], [walkerW6], 0.05);
  }
  assert.ok(walkerW6.x > walkerW1.x + 0.8, 'Wave 6 zombie should close distance faster than Wave 1 zombie');

  walkerW1.x = -1.0;
  walkerW1.z = 10;
  walkerW1.attackTimer = 0;
  walkerW1.flinchTimer = 0;
  walkerW6.x = -1.0;
  walkerW6.z = 10;
  walkerW6.attackTimer = 0;
  walkerW6.flinchTimer = 0;

  const hitW1 = stepZombieAi(walkerW1, 0, 10, [], [walkerW1], 0.05);
  const hitW6 = stepZombieAi(walkerW6, 0, 10, [], [walkerW6], 0.05);
  assert.equal(hitW1.attackedPlayer, true);
  assert.equal(hitW6.attackedPlayer, true);
  assert.ok(hitW6.damage > hitW1.damage, `Expected Wave 6 damage (${hitW6.damage}) > Wave 1 damage (${hitW1.damage})`);
});

test('tactical minimap projection maps heading-up coordinates, clamps distant hostiles, and filters dead zombies', async () => {
  const { projectToMinimap, buildMinimapState } = await import('./fpsRules');

  // Facing -Z (yaw = 0): zombie 14m ahead (-Z) is at (0, -0.5); zombie 14m right (+X) is at (+0.5, 0)
  const ahead = projectToMinimap(0, 0, 0, 0, -14, 28);
  assert.ok(Math.abs(ahead.x) < 0.001);
  assert.ok(Math.abs(ahead.y - -0.5) < 0.001);
  assert.equal(ahead.clamped, false);

  const right = projectToMinimap(0, 0, 0, 14, 0, 28);
  assert.ok(Math.abs(right.x - 0.5) < 0.001);
  assert.ok(Math.abs(right.y) < 0.001);

  const behind = projectToMinimap(0, 0, 0, 0, 14, 28);
  assert.ok(Math.abs(behind.x) < 0.001);
  assert.ok(Math.abs(behind.y - 0.5) < 0.001);

  // Facing -X (yaw = PI/2, initial spawn orientation): zombie at (-14, 10) when player at (0, 10) is straight ahead!
  const aheadWest = projectToMinimap(0, 10, Math.PI / 2, -14, 10, 28);
  assert.ok(Math.abs(aheadWest.x) < 0.001);
  assert.ok(Math.abs(aheadWest.y - -0.5) < 0.001);

  // Distant zombie beyond radarRange clamps cleanly onto unit circle perimeter
  const far = projectToMinimap(0, 0, 0, 40, -30, 28);
  assert.equal(far.clamped, true);
  assert.ok(Math.abs(Math.hypot(far.x, far.y) - 1) < 0.01);

  // buildMinimapState filters out dead zombies and retains active zombies & supply drops
  const state = buildMinimapState(
    { x: 0, z: 10, yaw: Math.PI / 2 },
    [
      { id: 'z1', archetype: 'walker', x: -10, z: 10, dead: false },
      { id: 'z2', archetype: 'brute', x: -5, z: 14, dead: true },
      { id: 'z3', archetype: 'runner', x: -18, z: 6, dead: false },
    ],
    [{ id: 1, type: 'hp', x: -6, z: 10 }],
    28,
  );
  assert.equal(state.zombies.length, 2);
  assert.equal(state.zombies[0].id, 'z1');
  assert.equal(state.zombies[1].archetype, 'runner');
  assert.equal(state.pickups.length, 1);
  assert.equal(state.pickups[0].type, 'hp');
});

test('Monster_001 archetype spawns from Wave 1 onward and projects cleanly on tactical minimap', async () => {
  const { pickZombieArchetypeForWave, getWaveZombieCount, buildMinimapState } = await import('./fpsRules');

  // Wave 1 spawns at least one Monster_001 right in lane 1
  const w1Types = Array.from({ length: getWaveZombieCount(1) }, (_, i) => pickZombieArchetypeForWave(1, i));
  assert.equal(w1Types[1], 'monster');
  assert.ok(w1Types.filter((t) => t === 'monster').length >= 1);

  // Wave 3 spawns multiple Monster_001 elites alongside walkers, runners, and brutes
  const w3Types = Array.from({ length: getWaveZombieCount(3) }, (_, i) => pickZombieArchetypeForWave(3, i));
  assert.ok(w3Types.filter((t) => t === 'monster').length >= 2);
  assert.ok(w3Types.includes('brute'));
  assert.ok(w3Types.includes('runner'));

  const minimap = buildMinimapState(
    { x: 0, z: 31, yaw: 0 },
    [{ id: 'm1', archetype: 'monster', x: 0, z: 12.5, dead: false }],
    [],
    28,
  );
  assert.equal(minimap.zombies.length, 1);
  assert.equal(minimap.zombies[0].archetype, 'monster');
  assert.ok(minimap.zombies[0].y < -0.5, 'Monster straight ahead should project in upper half of radar');
});

test('FPS TDM map player spawn, zombie lanes, and barrels sit inside perimeter and clear of obstacles', async () => {
  const { ARENA_HALF_X, ARENA_HALF_Z, PLAYER_RADIUS } = await import('./fpsRules');
  const { TDM_MAP_OBSTACLES, TDM_ZOMBIE_SPAWN_LANES, INITIAL_BARREL_SPAWNS } = await import('./worldBuilder');

  const isClear = (x: number, z: number, radius: number): boolean => {
    if (Math.abs(x) > ARENA_HALF_X - radius || Math.abs(z) > ARENA_HALF_Z - radius) return false;
    for (const box of TDM_MAP_OBSTACLES) {
      const cx = Math.max(box.minX, Math.min(x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
      if (Math.hypot(x - cx, z - cz) < radius) return false;
    }
    return true;
  };

  const p = createInitialPlayer();
  assert.equal(isClear(p.x, p.z, PLAYER_RADIUS), true, 'Player spawn must be inside TDM map and obstacle-free');

  for (const [sx, sz] of TDM_ZOMBIE_SPAWN_LANES) {
    assert.equal(isClear(sx, sz, 0.7), true, `Zombie lane (${sx}, ${sz}) must be inside TDM map and obstacle-free`);
  }

  for (const b of INITIAL_BARREL_SPAWNS) {
    assert.equal(isClear(b.x, b.z, 0.55), true, `Barrel ${b.id} (${b.x}, ${b.z}) must be inside TDM map and obstacle-free`);
  }
});

test('tactical compass maps player yaw to clockwise 0-360 bearing and generates centered cardinal ticks', async () => {
  const { computeCompassHeadingDeg, getCompassWindowTicks } = await import('./fpsRules');

  // yaw = 0 faces North (-Z) => 0 deg; turning right (-PI/2) faces East => 90 deg; turning left (+PI/2) faces West => 270 deg
  assert.equal(Math.round(computeCompassHeadingDeg(0)), 0);
  assert.equal(Math.round(computeCompassHeadingDeg(-Math.PI / 2)), 90);
  assert.equal(Math.round(computeCompassHeadingDeg(Math.PI)), 180);
  assert.equal(Math.round(computeCompassHeadingDeg(Math.PI / 2)), 270);

  // Facing North (0 deg) should include N at center (0), NE (+45), and NW (-45) cleanly across 360 wraparound
  const ticksNorth = getCompassWindowTicks(0, 75);
  const centerN = ticksNorth.find((t) => t.label === 'N');
  const nw = ticksNorth.find((t) => t.label === 'NW');
  const ne = ticksNorth.find((t) => t.label === 'NE');
  assert.ok(centerN && centerN.offsetDeg === 0);
  assert.ok(nw && nw.offsetDeg === -45);
  assert.ok(ne && ne.offsetDeg === 45);
});

test('always-on FPS booster lowers pixelRatio under load while never blurring below 1.0 and restores smoothly', async () => {
  const { createFpsBoosterState, stepFpsBooster } = await import('./fpsRules');

  const booster = createFpsBoosterState(2.5, false);
  assert.equal(booster.alwaysOn, true);
  assert.equal(booster.pixelRatio, 1.85, 'Default Ultra preset caps peak DPR cleanly at 1.85');

  let lowered = false;
  for (let i = 0; i < 60; i++) {
    const r = stepFpsBooster(booster, 34, false);
    if (r.pixelRatioChanged) lowered = true;
  }
  assert.equal(lowered, true, 'FPS booster should step down pixelRatio during heavy frames');
  assert.ok(booster.pixelRatio < 1.85);
  assert.ok(booster.pixelRatio >= 1.0, 'Anti-blur floor prevents pixelRatio from ever dropping below native 1.0');
  assert.ok(booster.particleScale <= 1.0);

  const lowPr = booster.pixelRatio;
  for (let i = 0; i < 240; i++) {
    stepFpsBooster(booster, 11, false);
  }
  assert.ok(booster.pixelRatio > lowPr, 'FPS booster should recover sharpness when frame times drop');
});

test('frag grenade follows ballistic arc, bounces off floor/obstacles, detonates on fuse, and computes splash damage', async () => {
  const {
    createThrownGrenade,
    stepGrenadePhysics,
    computeGrenadeSplashDamage,
    GRENADE_BLAST_RADIUS,
    GRENADE_MAX_DAMAGE,
  } = await import('./fpsRules');

  const g = createThrownGrenade('g1', 'local', 0, 1.6, 20, 0, 0.15);
  assert.ok(g.vz < -10, 'Throwing facing North (-Z) launches grenade downrange');

  let bounced = false;
  let exploded = false;
  for (let i = 0; i < 200; i++) {
    const step = stepGrenadePhysics(g, [], 0.03);
    if (step.bounced) bounced = true;
    if (step.explodedNow) {
      exploded = true;
      break;
    }
  }
  assert.equal(bounced, true, 'Grenade should bounce on floor');
  assert.equal(exploded, true, 'Grenade should detonate when fuse reaches 0');
  assert.ok(g.z < 10, 'Grenade traveled forward before exploding');

  assert.equal(computeGrenadeSplashDamage(0), GRENADE_MAX_DAMAGE);
  assert.ok(computeGrenadeSplashDamage(4) > 50);
  assert.equal(computeGrenadeSplashDamage(GRENADE_BLAST_RADIUS + 0.1), 0);
});

test('BGMI medkit heal channel requires injury, ticks smoothly to completion, and supports cancellation', async () => {
  const {
    createInitialMedkitState,
    startMedkitHeal,
    stepMedkitHeal,
    cancelMedkitHeal,
    MEDKIT_HEAL_AMOUNT,
  } = await import('./fpsRules');

  const mk = createInitialMedkitState(2);
  assert.equal(startMedkitHeal(mk, 100, 100), false);
  assert.equal(startMedkitHeal(mk, 35, 100), true);
  assert.equal(mk.active, true);

  stepMedkitHeal(mk, 35, 0.15, 100);
  cancelMedkitHeal(mk);
  assert.equal(mk.active, false);
  assert.equal(mk.count, 2);

  assert.equal(startMedkitHeal(mk, 35, 100), true);
  let finalHp = 35;
  let completed = false;
  for (let i = 0; i < 40; i++) {
    const res = stepMedkitHeal(mk, finalHp, 0.1, 100);
    if (res.completed) {
      completed = true;
      finalHp = res.nextHp;
      assert.equal(res.healed, MEDKIT_HEAL_AMOUNT);
      break;
    }
  }
  assert.equal(completed, true);
  assert.equal(finalHp, 95);
  assert.equal(mk.count, 1);
});

test('multiplayer name/room sanitization and remote player minimap projection work cleanly', async () => {
  const { sanitizePlayerName, sanitizeRoomCode, buildMinimapState } = await import('./fpsRules');

  assert.equal(sanitizePlayerName('  Om<script>Brahman  '), 'OmscriptBrahman');
  assert.equal(sanitizePlayerName('   '), 'Operative');
  assert.equal(sanitizeRoomCode('delhi-99!@#'), 'DELHI-99');
  assert.equal(sanitizeRoomCode('a'), 'GLOBAL-TDM');

  const mm = buildMinimapState(
    { x: 0, z: 31, yaw: 0 },
    [],
    [],
    28,
    [
      { id: 'p_mumbai', team: 'blue', x: 0, z: 15, alive: true },
      { id: 'p_dead', team: 'blue', x: 5, z: 20, alive: false },
    ],
  );
  assert.equal(mm.remotePlayers.length, 1);
  assert.equal(mm.remotePlayers[0].id, 'p_mumbai');
  assert.ok(mm.remotePlayers[0].y < -0.5);
});

test('BGMI career rank tiers, outfits, and match progress recording scale accurately', async () => {
  const {
    DEFAULT_CAREER_PROFILE,
    clampCareerProfile,
    computeRankTier,
    getOutfitPreset,
    recordCareerMatchDelta,
  } = await import('./fpsRules');

  const base = clampCareerProfile(DEFAULT_CAREER_PROFILE);
  const r0 = computeRankTier(base);
  assert.equal(r0.tierName, 'Bronze');
  assert.equal(r0.level, 1);
  assert.equal(r0.xp, 0);

  const afterMatch = recordCareerMatchDelta(base, {
    killsAdded: 40,
    headshotsAdded: 15,
    waveReached: 6,
    matchStarted: true,
  });
  const r1 = computeRankTier(afterMatch);
  assert.equal(afterMatch.totalKills, 40);
  assert.equal(afterMatch.bestWave, 6);
  assert.equal(afterMatch.matchesPlayed, 1);
  assert.equal(r1.tierName, 'Platinum');
  assert.ok(r1.level > 5);

  const conqueror = recordCareerMatchDelta(afterMatch, {
    killsAdded: 450,
    headshotsAdded: 120,
    waveReached: 15,
    matchStarted: true,
  });
  assert.equal(computeRankTier(conqueror).tierName, 'Conqueror');

  assert.equal(getOutfitPreset('crimson_guard').name, 'Crimson Spec-Ops');
  assert.equal(getOutfitPreset('unknown_id').id, 'urban_ops');

  const { LOBBY_CHARACTERS, getLobbyCharacterPreset } = await import('./fpsRules');
  assert.equal(LOBBY_CHARACTERS.length, 2);
  assert.equal(getLobbyCharacterPreset('soldier_glb').format, 'glb');
  assert.equal(getLobbyCharacterPreset('diesel_fbx').format, 'fbx');
  assert.equal(getLobbyCharacterPreset('invalid_char').id, 'soldier_glb');
  assert.equal(clampCareerProfile({ characterId: 'diesel_fbx' }).characterId, 'diesel_fbx');
  assert.equal(clampCareerProfile({ characterId: 'bad' as unknown as 'soldier_glb' }).characterId, 'soldier_glb');
});

test('auto-reload trigger, boosted movement speeds, and camera sensitivity scaling', async () => {
  const {
    WALK_SPEED,
    SPRINT_SPEED,
    CROUCH_SPEED,
    DEFAULT_TOUCH_SENSITIVITY,
    DEFAULT_MOUSE_SENSITIVITY,
    computeMouseSensitivity,
    shouldAutoReload,
  } = await import('./fpsRules');

  // Upgraded movement speeds
  assert.ok(WALK_SPEED >= 9.5, 'Walk speed should be boosted for agile BGMI feel');
  assert.ok(SPRINT_SPEED >= 14.0, 'Sprint speed should be boosted');
  assert.ok(CROUCH_SPEED >= 5.2, 'Crouch speed should be boosted');

  // Upgraded camera look sensitivity + mouse scaling
  assert.ok(DEFAULT_TOUCH_SENSITIVITY >= 0.006);
  assert.ok(DEFAULT_MOUSE_SENSITIVITY >= 0.003);
  assert.equal(computeMouseSensitivity(DEFAULT_TOUCH_SENSITIVITY), DEFAULT_MOUSE_SENSITIVITY);
  assert.ok(computeMouseSensitivity(0.01) > DEFAULT_MOUSE_SENSITIVITY);

  // Auto-reload triggers strictly when magazine is 0, reserve ammo > 0, and not busy
  const arsenal = createInitialArsenal();
  const glock = arsenal.glock_17;
  const cfg = getWeaponConfig('glock_17');
  assert.equal(shouldAutoReload(glock), false);

  for (let i = 0; i < cfg.maxBullets; i++) {
    assert.equal(attemptFire(glock, cfg), 'fired');
    tickWeaponTimers(glock, cfg.shotCooldown + 0.01);
  }
  assert.equal(glock.bullets, 0);
  assert.equal(shouldAutoReload(glock), true);

  // Once reload starts, shouldAutoReload returns false until complete
  assert.equal(attemptReload(glock, cfg), true);
  assert.equal(shouldAutoReload(glock), false);

  // When both mag and reserve are 0, shouldAutoReload stays false
  glock.reloadTimer = 0;
  glock.bullets = 0;
  glock.ammo = 0;
  assert.equal(shouldAutoReload(glock), false);
});

test('multiplayer kill feed transitions expired and overflowed entries into slide-out before removal', async () => {
  const {
    KILL_FEED_VISIBLE_MS,
    KILL_FEED_EXIT_MS,
    reconcileKillFeedItems,
  } = await import('./fpsRules');

  // 5 active items -> newest 4 stay active, 5th transitions to exiting with exitStartedAt
  const fiveItems: Array<{ id: number; timestamp: number; exiting?: boolean; exitStartedAt?: number }> =
    [5, 4, 3, 2, 1].map((id) => ({ id, timestamp: 1000 + id * 100 }));
  const r1 = reconcileKillFeedItems(fiveItems, 2000);
  assert.equal(r1.changed, true);
  assert.equal(r1.items.length, 5);
  assert.equal(r1.items[0].exiting, undefined);
  assert.equal(r1.items[3].exiting, undefined);
  assert.equal(r1.items[4].exiting, true);
  assert.equal(r1.items[4].exitStartedAt, 2000);

  // Mid slide-out -> 5th item stays rendered so CSS exit animation plays
  const r2 = reconcileKillFeedItems(r1.items, 2000 + KILL_FEED_EXIT_MS - 50);
  assert.equal(r2.changed, false);
  assert.equal(r2.items.length, 5);

  // After slide-out completes -> 5th item is pruned cleanly
  const r3 = reconcileKillFeedItems(r1.items, 2000 + KILL_FEED_EXIT_MS + 10);
  assert.equal(r3.changed, true);
  assert.equal(r3.items.length, 4);

  // Time-based expiration marks aged entries as exiting first, then prunes after KILL_FEED_EXIT_MS
  const expireAt = 1500 + KILL_FEED_VISIBLE_MS;
  const r4 = reconcileKillFeedItems(r3.items, expireAt);
  assert.equal(r4.changed, true);
  assert.ok(r4.items.every((it) => it.exiting === true));

  const r5 = reconcileKillFeedItems(r4.items, expireAt + KILL_FEED_EXIT_MS + 5);
  assert.equal(r5.changed, true);
  assert.equal(r5.items.length, 0);
});

test('5-tier anti-blur Graphics Modes (Low/Normal/Max/Ultra/Advanced) maintain >= 1.0 native sharpness', async () => {
  const {
    GRAPHICS_MODES,
    DEFAULT_GRAPHICS_MODE,
    getGraphicsModePreset,
    sanitizeGraphicsMode,
    createFpsBoosterState,
  } = await import('./fpsRules');

  assert.deepEqual(
    GRAPHICS_MODES.map((m) => m.id),
    ['low', 'normal', 'max', 'ultra', 'advanced'],
  );
  assert.equal(DEFAULT_GRAPHICS_MODE, 'ultra');
  assert.equal(sanitizeGraphicsMode('ADVANCED'), 'advanced');
  assert.equal(sanitizeGraphicsMode('invalid_preset'), 'ultra');

  // Every preset guarantees >= 1.0 native anti-blur resolution floor & non-blurry filter
  for (const preset of GRAPHICS_MODES) {
    assert.ok(preset.minPixelRatio >= 1.0, `${preset.id} must never downscale below 1.0 native sharpness`);
    assert.ok(!/blur\(/i.test(preset.canvasFilter), `${preset.id} must never apply CSS blur`);
  }

  // Monotonic quality upgrades from Low -> Normal -> Max -> Ultra -> Advanced
  const low = getGraphicsModePreset('low');
  const normal = getGraphicsModePreset('normal');
  const max = getGraphicsModePreset('max');
  const ultra = getGraphicsModePreset('ultra');
  const advanced = getGraphicsModePreset('advanced');
  assert.equal(low.shadowsEnabled, false);
  assert.equal(normal.shadowsEnabled, true);
  assert.ok(low.anisotropy < normal.anisotropy && normal.anisotropy < max.anisotropy);
  assert.ok(max.anisotropy < ultra.anisotropy && ultra.anisotropy < advanced.anisotropy);
  assert.ok(advanced.shadowMapSize >= 4096);

  // Booster initialized on HiDPI (dpr=2) keeps Advanced locked sharp and Low shadow-free
  const bLow = createFpsBoosterState(2, false, 'low');
  assert.equal(bLow.shadowsEnabled, false);
  assert.equal(bLow.minPixelRatio, 1.0);
  const bAdv = createFpsBoosterState(2, false, 'advanced');
  assert.equal(bAdv.shadowsEnabled, true);
  assert.equal(bAdv.pixelRatio, 2.0);
  assert.ok(bAdv.minPixelRatio >= 1.5);
});

test('V40 Mini grenade 5-second cook timer and out-of-ammo auto-switch to Combat Knife', async () => {
  const {
    GRENADE_FUSE_SECONDS,
    createInitialGrenadeCookState,
    startGrenadeCook,
    stepGrenadeCook,
    createThrownGrenade,
    createInitialArsenal,
    shouldAutoSwitchToKnife,
    areAllFirearmsEmpty,
  } = await import('./fpsRules');

  assert.equal(GRENADE_FUSE_SECONDS, 5.0);
  const cook = createInitialGrenadeCookState();
  assert.equal(cook.cooking, false);
  assert.equal(cook.fuseRemaining, 5.0);

  startGrenadeCook(cook);
  assert.equal(cook.cooking, true);
  let res = stepGrenadeCook(cook, 0.15);
  assert.equal(res.explodedInHand, false);
  assert.ok(cook.fuseRemaining < 5.0 && cook.fuseRemaining > 4.5);

  // Thrown grenade preserves cooked remaining fuse
  const thrown = createThrownGrenade('g_cook', 'local', 0, 1.6, 20, 0, 0, cook.fuseRemaining);
  assert.equal(thrown.fuseRemaining, cook.fuseRemaining);

  // Cooking down to 0 explodes in hand
  for (let i = 0; i < 40; i++) {
    res = stepGrenadeCook(cook, 0.15);
    if (res.explodedInHand) break;
  }
  assert.equal(res.explodedInHand, true);

  // Out-of-ammo auto-knife fallback
  const arsenal = createInitialArsenal();
  assert.equal(areAllFirearmsEmpty(arsenal), false);
  assert.equal(shouldAutoSwitchToKnife(arsenal, 'mk_23', true), false);

  arsenal.mk_23.bullets = 0;
  arsenal.mk_23.ammo = 0;
  assert.equal(shouldAutoSwitchToKnife(arsenal, 'mk_23', false), false);
  assert.equal(shouldAutoSwitchToKnife(arsenal, 'mk_23', true), true, 'Pulling trigger on dry gun switches to Knife');

  arsenal.glock_17.bullets = 0;
  arsenal.glock_17.ammo = 0;
  arsenal.kriss.bullets = 0;
  arsenal.kriss.ammo = 0;
  arsenal.lr9_marksman.bullets = 0;
  arsenal.lr9_marksman.ammo = 0;
  assert.equal(areAllFirearmsEmpty(arsenal), true);
  assert.equal(shouldAutoSwitchToKnife(arsenal, 'mk_23', false), true, 'All guns dry auto-equips Knife immediately');
});

test('interactive combat tutorial progresses through move, aim, kill zombie, reload, grenade, knife and launches Wave 1', async () => {
  const { createCombatTutorialState, stepCombatTutorial, getTutorialStepMeta } = await import('./fpsRules');

  const tut = createCombatTutorialState(true);
  assert.equal(tut.step, 'move');
  assert.equal(getTutorialStepMeta(tut.step).stepNumber, 1);

  assert.equal(stepCombatTutorial(tut, { distanceMoved: 2.1 }).stepAdvanced, true);
  assert.equal(tut.step, 'look');

  assert.equal(stepCombatTutorial(tut, { lookRadiansDelta: 0.3 }).stepAdvanced, true);
  assert.equal(tut.step, 'kill_zombie');

  assert.equal(stepCombatTutorial(tut, { zombieKilledNow: true }).stepAdvanced, true);
  assert.equal(tut.step, 'reload');

  assert.equal(stepCombatTutorial(tut, { reloadedNow: true }).stepAdvanced, true);
  assert.equal(tut.step, 'grenade');

  assert.equal(stepCombatTutorial(tut, { grenadeThrownNow: true }).stepAdvanced, true);
  assert.equal(tut.step, 'knife');

  assert.equal(stepCombatTutorial(tut, { knifeSlashedNow: true }).stepAdvanced, true);
  assert.equal(tut.step, 'complete');

  let launched = false;
  for (let i = 0; i < 15; i++) {
    const r = stepCombatTutorial(tut, { dt: 0.2 });
    if (r.launchWave1Now) {
      launched = true;
      break;
    }
  }
  assert.equal(launched, true, 'Completing tutorial should launch Wave 1 automatically');
  assert.equal(tut.active, false);
});

test('hit marker color sanitization and critical headshot sound preset clamping work cleanly', async () => {
  const {
    DEFAULT_HIT_FEEDBACK,
    HEADSHOT_SOUND_PRESETS,
    HIT_MARKER_COLORS,
    clampHitFeedback,
    getHeadshotSoundPreset,
    sanitizeHexColor,
    sanitizeHeadshotSoundId,
  } = await import('./fpsRules');

  assert.ok(HIT_MARKER_COLORS.length >= 6);
  assert.equal(HEADSHOT_SOUND_PRESETS.length, 6);

  // Hex sanitization normalizes case and rejects malformed strings
  assert.equal(sanitizeHexColor('  #22C55E  ', '#ffffff'), '#22c55e');
  assert.equal(sanitizeHexColor('#fff', '#facc15'), '#facc15');
  assert.equal(sanitizeHexColor('red', '#ef4444'), '#ef4444');
  assert.equal(sanitizeHexColor(null, '#ef4444'), '#ef4444');

  // Sound ID validation
  assert.equal(sanitizeHeadshotSoundId('helmet_dink'), 'helmet_dink');
  assert.equal(sanitizeHeadshotSoundId('silent'), 'silent');
  assert.equal(sanitizeHeadshotSoundId('invalid_sfx'), DEFAULT_HIT_FEEDBACK.headshotSound);

  // Full settings clamp
  const custom = clampHitFeedback({
    bodyHitColor: '#38BDF8',
    headshotColor: '#E879F9',
    headshotSound: 'bell',
  });
  assert.deepEqual(custom, {
    ...DEFAULT_HIT_FEEDBACK,
    bodyHitColor: '#38bdf8',
    headshotColor: '#e879f9',
    headshotSound: 'bell',
  });

  const fallback = clampHitFeedback({
    bodyHitColor: 'not-a-color',
    headshotColor: '123456',
    headshotSound: 'unknown' as unknown as 'classic',
  });
  assert.deepEqual(fallback, DEFAULT_HIT_FEEDBACK);

  assert.equal(getHeadshotSoundPreset('helmet_dink').label, 'Helmet Dink');
  assert.equal(getHeadshotSoundPreset('crunch').label, 'Heavy Crunch');
});

test('1v1 First-to-5 Red Cage clamps players inside cages, continues at 3:1 -> 4:1, ends only at 5 wins, and locks Lobby mid-match', async () => {
  const {
    DUEL_BLUE_SPAWN,
    DUEL_CAGE_HALF_SIZE,
    DUEL_RED_SPAWN,
    DUEL_TOTAL_ROUNDS,
    DUEL_WIN_TARGET,
    clampPlayerInsideRedCage,
    evaluateDuelRoundOutcome,
    isDuelExitLocked,
  } = await import('./fpsRules');

  assert.equal(DUEL_WIN_TARGET, 5);
  assert.equal(DUEL_TOTAL_ROUNDS, 9);

  // Red player trying to sprint outside the Red Cage gets clamped inside the laser perimeter
  const clampedRed = clampPlayerInsideRedCage(15, 0, 'red', 0.45);
  assert.ok(
    Math.abs(clampedRed.x - DUEL_RED_SPAWN.x) <= DUEL_CAGE_HALF_SIZE - 0.45 + 0.001,
    'Red player must remain within Red Cage X bounds while locked',
  );
  assert.ok(
    Math.abs(clampedRed.z - DUEL_RED_SPAWN.z) <= DUEL_CAGE_HALF_SIZE - 0.45 + 0.001,
    'Red player must remain within Red Cage Z bounds while locked',
  );

  // Blue player trying to escape the opposite Red Cage gets clamped cleanly inside Blue spawn cage
  const clampedBlue = clampPlayerInsideRedCage(-10, 5, 'blue', 0.45);
  assert.ok(
    Math.abs(clampedBlue.x - DUEL_BLUE_SPAWN.x) <= DUEL_CAGE_HALF_SIZE - 0.45 + 0.001,
  );
  assert.ok(
    Math.abs(clampedBlue.z - DUEL_BLUE_SPAWN.z) <= DUEL_CAGE_HALF_SIZE - 0.45 + 0.001,
  );

  // Round 1: Red kills Blue -> score 1-0, match continues to Round 2
  const r1 = evaluateDuelRoundOutcome({ redScore: 0, blueScore: 0, winnerTeam: 'red', currentRound: 1 });
  assert.equal(r1.nextRedScore, 1);
  assert.equal(r1.nextBlueScore, 0);
  assert.equal(r1.isMatchOver, false);
  assert.equal(r1.matchWinnerTeam, null);
  assert.equal(r1.nextRound, 2);

  // Round 5: Score is 3-1 and Red wins -> becomes 4-1 and MUST continue directly to Round 6 (no early Lobby/Rematch!)
  const r5 = evaluateDuelRoundOutcome({ redScore: 3, blueScore: 1, winnerTeam: 'red', currentRound: 5 });
  assert.equal(r5.nextRedScore, 4);
  assert.equal(r5.nextBlueScore, 1);
  assert.equal(r5.isMatchOver, false);
  assert.equal(r5.matchWinnerTeam, null);
  assert.equal(r5.nextRound, 6);

  // Round 6: Score is 4-1 and Red wins -> 5-1 Match Complete! Now Rematch & Lobby appear.
  const r6 = evaluateDuelRoundOutcome({ redScore: 4, blueScore: 1, winnerTeam: 'red', currentRound: 6 });
  assert.equal(r6.nextRedScore, 5);
  assert.equal(r6.nextBlueScore, 1);
  assert.equal(r6.isMatchOver, true);
  assert.equal(r6.matchWinnerTeam, 'red');

  // Round 9 decider: 4-4 -> Blue kills Red -> 4-5 Blue Victory!
  const r9 = evaluateDuelRoundOutcome({ redScore: 4, blueScore: 4, winnerTeam: 'blue', currentRound: 9 });
  assert.equal(r9.nextRedScore, 4);
  assert.equal(r9.nextBlueScore, 5);
  assert.equal(r9.isMatchOver, true);
  assert.equal(r9.matchWinnerTeam, 'blue');

  // Lobby exit lock: locked during active 1v1 rounds, unlocked on match_end or waiting or TDM/Solo
  assert.equal(
    isDuelExitLocked({ mode: 'multiplayer', roomType: 'duel_1v1', duelActive: true, duelPhase: 'cage_countdown' }),
    true,
  );
  assert.equal(
    isDuelExitLocked({ mode: 'multiplayer', roomType: 'duel_1v1', duelActive: true, duelPhase: 'fighting' }),
    true,
  );
  assert.equal(
    isDuelExitLocked({ mode: 'multiplayer', roomType: 'duel_1v1', duelActive: true, duelPhase: 'round_end' }),
    true,
  );
  assert.equal(
    isDuelExitLocked({ mode: 'multiplayer', roomType: 'duel_1v1', duelActive: true, duelPhase: 'match_end' }),
    false,
  );
  assert.equal(
    isDuelExitLocked({ mode: 'multiplayer', roomType: 'duel_1v1', duelActive: true, duelPhase: 'waiting' }),
    false,
  );
  assert.equal(
    isDuelExitLocked({ mode: 'multiplayer', roomType: 'tdm', duelActive: false, duelPhase: 'fighting' }),
    false,
  );
});

test('per-button HUD editor customizes individual Fire/Aim position, size & opacity and pauses only offline games', async () => {
  const {
    DEFAULT_HUD_LAYOUT,
    resetSingleHudControl,
    shouldPauseSimulationDuringHudEdit,
    updateSingleHudControl,
  } = await import('./fpsRules');

  // Customize only the Right Fire button without affecting Aim or Joystick
  const withFire = updateSingleHudControl(DEFAULT_HUD_LAYOUT, 'fire_right', {
    x: -140,
    y: -95,
    scale: 1.55,
    opacity: 0.65,
  });
  assert.deepEqual(withFire.controls.fire_right, {
    x: -140,
    y: -95,
    scale: 1.55,
    opacity: 0.65,
  });
  assert.deepEqual(withFire.controls.ads, { x: 0, y: 0, scale: 1, opacity: 1 });

  // Customize Aim button with out-of-range values -> clamps cleanly
  const withAim = updateSingleHudControl(withFire, 'ads', {
    x: 999,
    y: -800,
    scale: 3.0,
    opacity: 0.05,
  });
  assert.deepEqual(withAim.controls.ads, {
    x: 540,
    y: -360,
    scale: 1.85,
    opacity: 0.25,
  });
  // Right Fire stays untouched
  assert.equal(withAim.controls.fire_right.x, -140);

  // Resetting a single button resets ONLY that button
  const afterResetAim = resetSingleHudControl(withAim, 'ads');
  assert.deepEqual(afterResetAim.controls.ads, { x: 0, y: 0, scale: 1, opacity: 1 });
  assert.equal(afterResetAim.controls.fire_right.scale, 1.55);

  // Offline solo game MUST pause while editing HUD; Online multiplayer MUST stay live!
  assert.equal(shouldPauseSimulationDuringHudEdit('solo', true), true);
  assert.equal(shouldPauseSimulationDuringHudEdit('solo', false), false);
  assert.equal(shouldPauseSimulationDuringHudEdit('multiplayer', true), false);
  assert.equal(shouldPauseSimulationDuringHudEdit('multiplayer', false), false);
});

test('TDM victory target, match XP rank badge promotion, and celebratory particle physics work cleanly', async () => {
  const {
    DEFAULT_CAREER_PROFILE,
    TDM_WIN_TARGET,
    computeMatchRankSummary,
    createCelebrationParticles,
    evaluateTdmVictory,
    stepCelebrationParticles,
  } = await import('./fpsRules');

  // TDM victory evaluation
  assert.equal(TDM_WIN_TARGET, 20);
  assert.deepEqual(evaluateTdmVictory({ redScore: 19, blueScore: 18 }), {
    isMatchOver: false,
    winnerTeam: null,
  });
  assert.deepEqual(evaluateTdmVictory({ redScore: 20, blueScore: 14 }), {
    isMatchOver: true,
    winnerTeam: 'red',
  });
  assert.deepEqual(evaluateTdmVictory({ redScore: 15, blueScore: 20 }), {
    isMatchOver: true,
    winnerTeam: 'blue',
  });

  // Rank badge XP bonus & tier promotion (Bronze -> Silver at 350 XP)
  const nearSilver = {
    ...DEFAULT_CAREER_PROFILE,
    totalKills: 10, // 250 XP -> Bronze Lv 2
    totalHeadshots: 0,
    matchesPlayed: 0,
  };
  const duelWin = computeMatchRankSummary(nearSilver, {
    mode: 'duel_1v1',
    won: true,
    kills: 3,
    headshots: 2,
    scoreMargin: 2,
  });
  assert.equal(duelWin.before.tierName, 'Bronze');
  assert.equal(duelWin.after.tierName, 'Silver');
  assert.equal(duelWin.tierPromoted, true);
  assert.equal(duelWin.leveledUp, true);
  assert.equal(duelWin.badge.id, 'silver');
  assert.ok(duelWin.xpEarned >= 300);

  // Victory vs Defeat celebratory particles spawn and step deterministically
  const particles = createCelebrationParticles({
    width: 1280,
    height: 720,
    victory: true,
    accentColors: ['#facc15', '#38bdf8'],
    count: 48,
  });
  assert.equal(particles.length, 48);
  assert.ok(particles.some((p) => p.kind === 'burst'));
  assert.ok(particles.some((p) => p.kind === 'confetti'));
  assert.ok(particles.some((p) => p.kind === 'spark'));

  const initialY = particles[0].y;
  stepCelebrationParticles(particles, 0.032, 1280, 720);
  assert.notEqual(particles[0].y, initialY);
  assert.ok(particles.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.alpha >= 0 && p.alpha <= 1));
});

test('volumetric atmosphere presets, Clap & Hey emotes, typed chat sanitizer, and online Quick Match pairing', async () => {
  const {
    computeAtmosphereConfig,
    EMOTE_PRESETS,
    sanitizeEmoteId,
    getEmotePreset,
    sanitizeChatMessage,
    resolveQuickMatchPairing,
  } = await import('./fpsRules');

  // Dynamic volumetric fog intensifies cleanly for Zombie waves and scales by graphics quality
  const tdmAtmo = computeAtmosphereConfig({ mode: 'tdm', graphicsMode: 'ultra' });
  const zW1 = computeAtmosphereConfig({ mode: 'zombie', wave: 1, graphicsMode: 'ultra' });
  const zW5 = computeAtmosphereConfig({ mode: 'zombie', wave: 5, graphicsMode: 'ultra' });
  const zLow = computeAtmosphereConfig({ mode: 'zombie', wave: 5, graphicsMode: 'low' });
  assert.ok(zW1.baseFogDensity > tdmAtmo.baseFogDensity);
  assert.ok(zW5.baseFogDensity > zW1.baseFogDensity);
  assert.ok(zW5.sunbeamOpacity > zLow.sunbeamOpacity);

  // Emotes include Clap and Hey with safe sanitization
  assert.ok(EMOTE_PRESETS.some((e) => e.id === 'clap' && e.emoji.includes('👏')));
  assert.ok(EMOTE_PRESETS.some((e) => e.id === 'hey' && e.emoji.includes('👋')));
  assert.equal(sanitizeEmoteId('clap'), 'clap');
  assert.equal(sanitizeEmoteId('hey'), 'hey');
  assert.equal(sanitizeEmoteId('unknown_dance'), null);
  assert.equal(getEmotePreset('hey').name, 'Hey');

  // Typed multiplayer chat preserves emojis, strips HTML brackets, trims & caps at 80 chars
  assert.equal(sanitizeChatMessage('  Hey team 👋🏻   <script>go!</script> '), 'Hey team 👋🏻 scriptgo!/script');
  assert.equal(sanitizeChatMessage('   '), '');
  assert.equal(sanitizeChatMessage('a'.repeat(120)).length, 80);

  // Online Quick Match: 1 player waits, 2nd player triggers instant shared-room pairing!
  const waitRes = resolveQuickMatchPairing({
    mode: 'tdm',
    queue: [{ userId: 'u1', name: 'OM', mode: 'tdm', enqueuedAt: 1000 }],
    openRooms: [],
  });
  assert.deepEqual(waitRes, { kind: 'waiting', mode: 'tdm', queueCount: 1 });

  const pairedRes = resolveQuickMatchPairing({
    mode: 'tdm',
    queue: [
      { userId: 'u1', name: 'OM', mode: 'tdm', enqueuedAt: 1000 },
      { userId: 'u2', name: 'RAJ', mode: 'tdm', enqueuedAt: 1200 },
    ],
    openRooms: [],
  });
  assert.deepEqual(pairedRes, {
    kind: 'create_matched_room',
    mode: 'tdm',
    matchedUserIds: ['u1', 'u2'],
  });

  // If a live open Quick Match TDM room already has 1 player, the new searcher joins THAT room directly
  const joinLiveRes = resolveQuickMatchPairing({
    mode: 'tdm',
    queue: [{ userId: 'u3', name: 'VIKRAM', mode: 'tdm', enqueuedAt: 2000 }],
    openRooms: [
      { roomCode: 'QM-4821', mode: 'tdm', playerCount: 1, maxPlayers: 12, isMatchOver: false },
    ],
  });
  assert.deepEqual(joinLiveRes, {
    kind: 'join_existing',
    roomCode: 'QM-4821',
    mode: 'tdm',
    matchedUserIds: ['u3'],
  });
});

test('offline 1v1, 2v2, and 4v4 bot modes build exact squad rosters, obey Red Cage locks, and pause during HUD edit', async () => {
  const {
    BOT_MATCH_CONFIGS,
    createBotSquadRoster,
    getBotMatchConfig,
    isBotLobbyMode,
    shouldPauseSimulationDuringHudEdit,
    stepBotTacticalDecision,
  } = await import('./fpsRules');

  assert.equal(Object.keys(BOT_MATCH_CONFIGS).length, 5);
  assert.equal(isBotLobbyMode('bot_1v1'), true);
  assert.equal(isBotLobbyMode('bot_2v2'), true);
  assert.equal(isBotLobbyMode('bot_4v4'), true);
  assert.equal(isBotLobbyMode('openstrike_foundry'), true);
  assert.equal(isBotLobbyMode('opensf_desert_camp'), true);
  assert.equal(isBotLobbyMode('multiplayer'), false);
  assert.equal(isBotLobbyMode('solo'), false);

  assert.equal(getBotMatchConfig('bot_1v1').roomType, 'duel_1v1');
  assert.equal(getBotMatchConfig('bot_1v1').winTarget, 5);
  assert.equal(getBotMatchConfig('bot_2v2').winTarget, 15);
  assert.equal(getBotMatchConfig('bot_4v4').winTarget, 25);

  // Squad rosters match exact 1v1 (0 allies, 1 enemy), 2v2 (1 ally, 2 enemies), 4v4 (3 allies, 4 enemies)
  const r1 = createBotSquadRoster('bot_1v1');
  assert.equal(r1.filter((b) => b.team === 'red').length, 0);
  assert.equal(r1.filter((b) => b.team === 'blue').length, 1);

  const r2 = createBotSquadRoster('bot_2v2');
  assert.equal(r2.filter((b) => b.team === 'red').length, 1);
  assert.equal(r2.filter((b) => b.team === 'blue').length, 2);

  const r4 = createBotSquadRoster('bot_4v4');
  assert.equal(r4.filter((b) => b.team === 'red').length, 3);
  assert.equal(r4.filter((b) => b.team === 'blue').length, 4);

  // Bot locked inside Red Cage holds movement and fire
  const lockedDecision = stepBotTacticalDecision({
    bot: {
      id: 'b1',
      x: 0,
      z: -26,
      yaw: Math.PI,
      team: 'blue',
      strafeDir: 1,
      aggression: 1.0,
      fireCooldown: 0,
      weaponId: 'kriss',
    },
    targets: [{ id: 'local_player', x: 0, z: 26, team: 'red', alive: true }],
    hasLineOfSight: true,
    lockedInCage: true,
    dt: 0.016,
    randomRoll: 0.05,
  });
  assert.equal(lockedDecision.moveVx, 0);
  assert.equal(lockedDecision.moveVz, 0);
  assert.equal(lockedDecision.shouldFire, false);

  // Unlocked bot with line of sight advances/strafes and fires accurately
  const combatDecision = stepBotTacticalDecision({
    bot: {
      id: 'b1',
      x: 0,
      z: -10,
      yaw: Math.PI,
      team: 'blue',
      strafeDir: 1,
      aggression: 1.0,
      fireCooldown: 0,
      weaponId: 'kriss',
    },
    targets: [{ id: 'local_player', x: 0, z: 4, team: 'red', alive: true }],
    hasLineOfSight: true,
    lockedInCage: false,
    dt: 0.016,
    randomRoll: 0.04,
  });
  assert.equal(combatDecision.targetId, 'local_player');
  assert.equal(combatDecision.shouldFire, true);
  assert.equal(combatDecision.hitConfirmed, true);
  assert.equal(combatDecision.isHeadshot, true);
  assert.ok(combatDecision.damage > 15);
  assert.ok(combatDecision.nextFireCooldown > 0.2);

  // Blocked line of sight holds fire while still maneuvering toward target
  const blockedLosDecision = stepBotTacticalDecision({
    bot: {
      id: 'b1',
      x: 0,
      z: -20,
      yaw: Math.PI,
      team: 'blue',
      strafeDir: -1,
      aggression: 1.0,
      fireCooldown: 0,
      weaponId: 'mk_23',
    },
    targets: [{ id: 'local_player', x: 0, z: 10, team: 'red', alive: true }],
    hasLineOfSight: false,
    lockedInCage: false,
    dt: 0.016,
    randomRoll: 0.05,
  });
  assert.equal(blockedLosDecision.shouldFire, false);
  assert.ok(Math.hypot(blockedLosDecision.moveVx, blockedLosDecision.moveVz) > 0.5);

  // Offline bot match pauses background simulation during HUD editing (whereas Online MP stays live)
  assert.equal(shouldPauseSimulationDuringHudEdit('multiplayer', true, true), true);
  assert.equal(shouldPauseSimulationDuringHudEdit('multiplayer', true, false), false);
});

test('computeSoldierLocomotionPose drives opposite-phase walking strides, non-negative knees, crouch drop, and firing recoil', async () => {
  const { computeSoldierLocomotionPose } = await import('./fpsRules');

  // Idle standing pose: zero leg swing, slight grounded knee bend, zero recoil
  const idle = computeSoldierLocomotionPose({
    moveSpeed: 0,
    walkPhase: 0,
    pitch: 0,
    crouch: false,
    muzzleTimer: 0,
    elapsedSec: 1.0,
  });
  assert.equal(idle.leftLegPitch, 0);
  assert.equal(idle.rightLegPitch, 0);
  assert.ok(idle.leftKneeBend >= 0 && idle.rightKneeBend >= 0);
  assert.equal(idle.gunRecoilZ, 0);
  assert.equal(idle.gunRecoilPitch, 0);

  // Running stride: opposite-phase thighs, knees always >= 0 (never bend forward)
  for (const phase of [0, Math.PI * 0.25, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    const run = computeSoldierLocomotionPose({
      moveSpeed: 9.0,
      walkPhase: phase,
      pitch: 0.12,
      crouch: false,
      muzzleTimer: 0,
      elapsedSec: 2.0,
    });
    assert.ok(
      Math.abs(run.leftLegPitch + run.rightLegPitch) < 1e-6,
      'Left and right thigh pitches must stay in opposite phase while running',
    );
    assert.ok(run.leftKneeBend >= 0 && run.rightKneeBend >= 0, 'Knees must never hyperextend forward');
  }
  const peakStride = computeSoldierLocomotionPose({
    moveSpeed: 9.0,
    walkPhase: Math.PI / 2,
    pitch: 0,
    crouch: false,
    muzzleTimer: 0,
    elapsedSec: 2.0,
  });
  assert.ok(Math.abs(peakStride.leftLegPitch) > 0.4, 'Running stride should swing thighs visibly');

  // Crouching drops body height and deepens base knee bend
  const crouchPose = computeSoldierLocomotionPose({
    moveSpeed: 0,
    walkPhase: 0,
    pitch: 0,
    crouch: true,
    muzzleTimer: 0,
    elapsedSec: 1.0,
  });
  assert.ok(crouchPose.bodyBobY < idle.bodyBobY - 0.15);
  assert.ok(crouchPose.leftKneeBend > idle.leftKneeBend + 0.2);
  assert.ok(crouchPose.rightKneeBend > idle.rightKneeBend + 0.2);

  // Firing adds weapon kickback & recoil pitch
  const firing = computeSoldierLocomotionPose({
    moveSpeed: 2.0,
    walkPhase: 0.5,
    pitch: 0,
    crouch: false,
    muzzleTimer: 0.08,
    elapsedSec: 3.0,
  });
  assert.ok(firing.gunRecoilZ > 0.02);
  assert.ok(firing.gunRecoilPitch > 0.05);
});

test('female voice combat announcer resolves First Blood, Double/Triple Kill, Unstoppable, Headshot & voice picker', async () => {
  const { resolveKillAnnouncerCallout, selectPreferredFemaleVoiceName } = await import('./fpsRules');

  // Very first kill of match always triggers First Blood!
  const fb = resolveKillAnnouncerCallout({ isFirstBlood: true, killStreakCount: 1, headshot: false });
  assert.ok(fb);
  assert.equal(fb.id, 'first_blood');
  assert.equal(fb.spokenText, 'First Blood!');
  assert.equal(fb.bannerText, 'FIRST BLOOD!');

  // Subsequent 2nd rapid kill triggers Double Kill!
  const dk = resolveKillAnnouncerCallout({ isFirstBlood: false, killStreakCount: 2, headshot: false });
  assert.ok(dk);
  assert.equal(dk.id, 'double_kill');
  assert.equal(dk.spokenText, 'Double Kill!');

  // 3rd rapid kill triggers Triple Kill!
  const tk = resolveKillAnnouncerCallout({ isFirstBlood: false, killStreakCount: 3, headshot: false });
  assert.ok(tk);
  assert.equal(tk.id, 'triple_kill');
  assert.equal(tk.spokenText, 'Triple Kill!');

  // 4+ rapid kills trigger Unstoppable!
  const un = resolveKillAnnouncerCallout({ isFirstBlood: false, killStreakCount: 4, headshot: true });
  assert.ok(un);
  assert.equal(un.id, 'unstoppable');
  assert.equal(un.spokenText, 'Unstoppable!');

  // Standalone headshot triggers Headshot!
  const hs = resolveKillAnnouncerCallout({ isFirstBlood: false, killStreakCount: 1, headshot: true });
  assert.ok(hs);
  assert.equal(hs.id, 'headshot');
  assert.equal(hs.spokenText, 'Headshot!');

  // Plain non-streak non-headshot subsequent kill returns null
  const plain = resolveKillAnnouncerCallout({ isFirstBlood: false, killStreakCount: 1, headshot: false });
  assert.equal(plain, null);

  // Female voice selector prefers female English voices over male/system voices
  const picked = selectPreferredFemaleVoiceName([
    { name: 'Microsoft David Desktop', lang: 'en-US' },
    { name: 'Google UK English Male', lang: 'en-GB' },
    { name: 'Google UK English Female', lang: 'en-GB' },
    { name: 'Alex', lang: 'en-US' },
  ]);
  assert.equal(picked, 'Google UK English Female');

  const pickedMac = selectPreferredFemaleVoiceName([
    { name: 'Daniel', lang: 'en-GB' },
    { name: 'Samantha', lang: 'en-US' },
  ]);
  assert.equal(pickedMac, 'Samantha');
});

test('Chat and Emotes buttons are individually moveable, scalable, opacity-editable, and resettable', async () => {
  const {
    DEFAULT_HUD_LAYOUT,
    HUD_CONTROL_META,
    updateSingleHudControl,
    resetSingleHudControl,
  } = await import('./fpsRules');

  assert.ok(HUD_CONTROL_META.some((m) => m.id === 'chat' && !m.touchOnly));
  assert.ok(HUD_CONTROL_META.some((m) => m.id === 'emote' && !m.touchOnly));

  let layout = clampHudLayout(DEFAULT_HUD_LAYOUT);
  layout = updateSingleHudControl(layout, 'chat', { x: 145, y: -90, scale: 1.35, opacity: 0.72 });
  layout = updateSingleHudControl(layout, 'emote', { x: -60, y: -140, scale: 1.2, opacity: 0.85 });

  assert.equal(layout.controls.chat.x, 145);
  assert.equal(layout.controls.chat.y, -90);
  assert.equal(layout.controls.chat.scale, 1.35);
  assert.equal(layout.controls.chat.opacity, 0.72);

  assert.equal(layout.controls.emote.x, -60);
  assert.equal(layout.controls.emote.y, -140);
  assert.equal(layout.controls.emote.scale, 1.2);
  assert.equal(layout.controls.emote.opacity, 0.85);

  // Resetting Chat must not disturb Emotes
  const afterResetChat = resetSingleHudControl(layout, 'chat');
  assert.equal(afterResetChat.controls.chat.x, 0);
  assert.equal(afterResetChat.controls.chat.scale, 1);
  assert.equal(afterResetChat.controls.emote.x, -60);
  assert.equal(afterResetChat.controls.emote.y, -140);
});

test('independent hitmarker sound, critical headshot chime, hit volume & announcer toggles clamp safely', async () => {
  const {
    clampHitFeedback,
    DEFAULT_HIT_FEEDBACK,
    HITMARKER_SOUND_PRESETS,
    getHitmarkerSoundPreset,
  } = await import('./fpsRules');

  assert.equal(HITMARKER_SOUND_PRESETS.length, 5);
  assert.equal(getHitmarkerSoundPreset('tactical_snap').label, 'Free Fire Snap');

  // Legacy saved payload without new fields upgrades cleanly with defaults
  const legacy = clampHitFeedback({
    bodyHitColor: '#ffffff',
    headshotColor: '#ef4444',
    headshotSound: 'helmet_dink',
  });
  assert.equal(legacy.hitmarkerSoundEnabled, true);
  assert.equal(legacy.hitmarkerSound, DEFAULT_HIT_FEEDBACK.hitmarkerSound);
  assert.equal(legacy.headshotChimeEnabled, true);
  assert.equal(legacy.headshotSound, 'helmet_dink');
  assert.equal(legacy.hitAudioVolume, 1.0);
  assert.equal(legacy.announcerVoiceEnabled, true);

  // Independent toggles: body hitmarker OFF while critical headshot chime stays ON
  const custom = clampHitFeedback({
    hitmarkerSoundEnabled: false,
    hitmarkerSound: 'steel_click',
    headshotChimeEnabled: true,
    headshotSound: 'bell',
    hitAudioVolume: 9.9,
    announcerVoiceEnabled: false,
  });
  assert.equal(custom.hitmarkerSoundEnabled, false);
  assert.equal(custom.hitmarkerSound, 'steel_click');
  assert.equal(custom.headshotChimeEnabled, true);
  assert.equal(custom.headshotSound, 'bell');
  assert.equal(custom.hitAudioVolume, 1.5);
  assert.equal(custom.announcerVoiceEnabled, false);

  // Low volume clamping
  assert.equal(clampHitFeedback({ hitAudioVolume: 0.01 }).hitAudioVolume, 0.2);
});

test('Free Fire / BGMI floating damage popups and directional hit arc angle compute accurately', async () => {
  const {
    stepDamagePopups,
    computeDamagePopupMotion,
    computeDirectionalHitAngleDeg,
  } = await import('./fpsRules');

  const initial = [
    { id: 1, amount: 32, headshot: false, xPct: 50, yPct: 48, ageSec: 0, maxAgeSec: 0.72 },
    { id: 2, amount: 88, headshot: true, xPct: 52, yPct: 45, ageSec: 0, maxAgeSec: 0.92 },
  ];
  const mid = stepDamagePopups(initial, 0.35);
  assert.equal(mid.length, 2);
  const bodyMotion = computeDamagePopupMotion(mid[0]);
  const hsMotion = computeDamagePopupMotion(mid[1]);
  assert.ok(bodyMotion.offsetYPx < -10, 'Damage popup should drift upward');
  assert.ok(hsMotion.scale > bodyMotion.scale, 'Headshot damage numbers should scale larger');

  // After 0.8s, body popup expires while headshot popup remains visible briefly
  const late = stepDamagePopups(initial, 0.8);
  assert.equal(late.length, 1);
  assert.equal(late[0].id, 2);

  // Directional damage arc angles with player facing -Z (yaw = 0)
  assert.equal(computeDirectionalHitAngleDeg(0, 0, 0, 0, -10), 0); // straight ahead
  assert.equal(computeDirectionalHitAngleDeg(0, 0, 0, 10, 0), 90); // right
  assert.equal(computeDirectionalHitAngleDeg(0, 0, 0, 0, 10), 180); // behind
  assert.equal(computeDirectionalHitAngleDeg(0, 0, 0, -10, 0), 270); // left
});

test('Free Fire Gloo Wall placement clamps inside arena, blocks AABB, takes damage, and expires cleanly', async () => {
  const {
    ARENA_HALF_X,
    ARENA_HALF_Z,
    GLOO_WALL_HEIGHT,
    computeGlooWallPlacement,
    damageGlooWall,
    stepGlooWallLifetime,
    GLOO_WALL_MAX_HP,
    GLOO_WALL_LIFETIME_SEC,
  } = await import('./fpsRules');

  // Facing -Z (yaw = 0) deploys shield 3.4m ahead at z = -3.4
  const wall = computeGlooWallPlacement({ id: 1, playerX: 0, playerZ: 0, playerYaw: 0 });
  assert.ok(Math.abs(wall.x) < 0.01);
  assert.ok(Math.abs(wall.z + 3.4) < 0.01);
  assert.equal(wall.hp, GLOO_WALL_MAX_HP);
  assert.ok(wall.obstacleBox.maxX - wall.obstacleBox.minX > 2.5, 'Wall AABB width must cover barrier');
  assert.ok(GLOO_WALL_HEIGHT >= 2.0, 'Wall must block standing line of sight');

  // Damage reduces HP smoothly and shatters at 0
  const hit1 = damageGlooWall(wall, 140);
  assert.equal(hit1.destroyed, false);
  assert.equal(hit1.hpRatio, 0.5);
  const hit2 = damageGlooWall(wall, 200);
  assert.equal(hit2.destroyed, true);
  assert.equal(wall.hp, 0);

  // Lifetime expiry check
  const timedWall = computeGlooWallPlacement({ id: 2, playerX: 50, playerZ: -90, playerYaw: Math.PI / 2 });
  assert.ok(
    timedWall.x <= ARENA_HALF_X - 1.5 && timedWall.z >= -(ARENA_HALF_Z - 1.5),
    'Wall must clamp inside playable arena bounds',
  );
  assert.equal(stepGlooWallLifetime(timedWall, GLOO_WALL_LIFETIME_SEC * 0.5), false);
  assert.equal(stepGlooWallLifetime(timedWall, GLOO_WALL_LIFETIME_SEC), true);
});

test('BGMI Tactical Power Slide triggers only while moving forward on ground and applies ease-out speed & FOV', async () => {
  const {
    createInitialSlideState,
    tryTriggerTacticalSlide,
    stepTacticalSlide,
    TACTICAL_SLIDE_DURATION_SEC,
    TACTICAL_SLIDE_COOLDOWN_SEC,
  } = await import('./fpsRules');

  const slide = createInitialSlideState();
  // Standing still or airborne cannot slide
  assert.equal(tryTriggerTacticalSlide(slide, { onGround: true, isMovingForward: false, yaw: 0 }), false);
  assert.equal(tryTriggerTacticalSlide(slide, { onGround: false, isMovingForward: true, yaw: 0 }), false);

  // Moving forward on ground triggers tactical slide
  assert.equal(tryTriggerTacticalSlide(slide, { onGround: true, isMovingForward: true, yaw: 0 }), true);
  assert.equal(slide.active, true);
  assert.ok(Math.abs(slide.dirZ + 1) < 0.001);

  const mid = stepTacticalSlide(slide, TACTICAL_SLIDE_DURATION_SEC * 0.4);
  assert.equal(mid.active, true);
  assert.ok(mid.speed > 7.5, 'Tactical slide must surge faster than base jog speed');
  assert.ok(mid.fovBoostDeg > 2, 'Tactical slide must apply FOV speed widening');
  assert.ok(mid.cameraRollRad < 0, 'Tactical slide must apply subtle tactical roll tilt');

  // Cannot re-trigger while on cooldown
  for (let i = 0; i < 10; i++) {
    stepTacticalSlide(slide, 0.08);
  }
  assert.equal(slide.active, false);
  assert.equal(tryTriggerTacticalSlide(slide, { onGround: true, isMovingForward: true, yaw: 0 }), false);

  // After cooldown elapses, slide is ready again
  for (let i = 0; i < 20; i++) {
    stepTacticalSlide(slide, TACTICAL_SLIDE_COOLDOWN_SEC / 10);
  }
  assert.equal(tryTriggerTacticalSlide(slide, { onGround: true, isMovingForward: true, yaw: 0 }), true);
});

test('Killstreak Scorestreaks unlock UAV at 3 kills, Overdrive Surge at 5 kills, and grant combat buffs', async () => {
  const {
    createInitialScorestreakState,
    awardScorestreakKill,
    activateReadyScorestreak,
    stepScorestreakState,
  } = await import('./fpsRules');

  const streak = createInitialScorestreakState();
  assert.equal(awardScorestreakKill(streak).unlocked, null); // 1
  assert.equal(awardScorestreakKill(streak).unlocked, null); // 2
  assert.equal(awardScorestreakKill(streak).unlocked, 'uav'); // 3 -> UAV ready!
  assert.equal(streak.readyType, 'uav');

  // Activating UAV starts 12s sweep and resets streak meter
  const uavAct = activateReadyScorestreak(streak);
  assert.equal(uavAct.activated, 'uav');
  assert.ok(streak.uavActiveTimer >= 11.5);
  assert.equal(streak.points, 0);

  // Build up to 5 kills for Overdrive Surge
  for (let i = 0; i < 4; i++) awardScorestreakKill(streak);
  assert.equal(awardScorestreakKill(streak).unlocked, 'overdrive');
  const odAct = activateReadyScorestreak(streak);
  assert.equal(odAct.activated, 'overdrive');
  assert.equal(odAct.healAmount, 35);
  assert.equal(odAct.bonusGlooWalls, 1);
  assert.ok(streak.overdriveActiveTimer >= 9.5);

  stepScorestreakState(streak, 0.1);
  assert.ok(streak.overdriveActiveTimer < 10);
});

test('Evo & Mythic Weapon Skins and Gloo Wall / Scorestreak HUD slots persist cleanly', async () => {
  const {
    WEAPON_SKIN_PRESETS,
    getWeaponSkinPreset,
    clampCareerProfile,
    HUD_CONTROL_META,
    DEFAULT_HUD_LAYOUT,
    clampHudLayout,
    updateSingleHudControl,
  } = await import('./fpsRules');

  assert.equal(WEAPON_SKIN_PRESETS.length, 6);
  assert.equal(getWeaponSkinPreset('cobra_evo').tier, 'Evo');
  assert.equal(getWeaponSkinPreset('glacier_frost').tier, 'Mythic');
  assert.equal(getWeaponSkinPreset('invalid_skin').id, 'tactical_matte');

  const career = clampCareerProfile({ weaponSkinId: 'pharaoh_gold' });
  assert.equal(career.weaponSkinId, 'pharaoh_gold');

  assert.ok(HUD_CONTROL_META.some((m) => m.id === 'gloo_wall' && !m.touchOnly));
  assert.ok(HUD_CONTROL_META.some((m) => m.id === 'scorestreak' && !m.touchOnly));
  const customHud = updateSingleHudControl(clampHudLayout(DEFAULT_HUD_LAYOUT), 'gloo_wall', {
    x: 42,
    y: -30,
    scale: 1.25,
    opacity: 0.9,
  });
  assert.equal(customHud.controls.gloo_wall.x, 42);
  assert.equal(customHud.controls.gloo_wall.scale, 1.25);
});

test('OpenStrike Foundry 5v5 mode and LR-9 Marksman 4x Sniper Rifle integrate cleanly into rules and rosters', async () => {
  const {
    WEAPON_CONFIGS,
    getWeaponConfig,
    createInitialArsenal,
    clampCareerProfile,
    getBotMatchConfig,
    createBotSquadRoster,
  } = await import('./fpsRules');

  // LR-9 Marksman is Slot 5 with 4x optic zoom and high damage
  assert.equal(WEAPON_CONFIGS.length, 4);
  const lr9 = getWeaponConfig('lr9_marksman');
  assert.equal(lr9.slot, 5);
  assert.equal(lr9.damage, 88);
  assert.equal(lr9.adsFov, 22);
  assert.equal(lr9.maxBullets, 8);
  assert.equal(lr9.modelUrl, '/assets/models/weapons/lr9_marksman/dmr.glb');

  const arsenal = createInitialArsenal();
  assert.equal(arsenal.lr9_marksman.bullets, 8);
  assert.equal(arsenal.lr9_marksman.ammo, 24);

  const career = clampCareerProfile({ primaryWeapon: 'lr9_marksman' });
  assert.equal(career.primaryWeapon, 'lr9_marksman');

  // OpenStrike Foundry is a 5v5 tactical arena (4 allied bots + 5 enemy bots = 9 bots)
  const cfg = getBotMatchConfig('openstrike_foundry');
  assert.equal(cfg.roomCode, 'OPENSTRIKE');
  assert.equal(cfg.allyBotCount, 4);
  assert.equal(cfg.enemyBotCount, 5);
  assert.equal(cfg.winTarget, 25);

  const roster = createBotSquadRoster('openstrike_foundry');
  assert.equal(roster.length, 9);
  assert.equal(roster.filter((b) => b.team === 'red').length, 4);
  assert.equal(roster.filter((b) => b.team === 'blue').length, 5);
  assert.ok(roster.some((b) => b.weaponId === 'lr9_marksman'));
});

test('OpenSF Desert Camp 5v5 C4 Demolition, Pro Crosshair Designer, and Gamepad Deadzone behave deterministically', async () => {
  const {
    getBotMatchConfig,
    createBotSquadRoster,
    createInitialBombState,
    DESERT_CAMP_SITES,
    BOMB_PLANT_DURATION_SEC,
    BOMB_FUSE_DURATION_SEC,
    BOMB_DEFUSE_DURATION_SEC,
    stepBombObjective,
    clampHitFeedback,
    DEFAULT_HIT_FEEDBACK,
    applyGamepadDeadzone,
  } = await import('./fpsRules');

  // OpenSF Desert Camp mode config & Special Forces 5v5 roster
  const cfg = getBotMatchConfig('opensf_desert_camp');
  assert.equal(cfg.roomCode, 'OPENSF-DC');
  assert.equal(cfg.allyBotCount, 4);
  assert.equal(cfg.enemyBotCount, 5);

  const sfRoster = createBotSquadRoster('opensf_desert_camp');
  assert.equal(sfRoster.length, 9);
  assert.ok(sfRoster.some((b) => b.team === 'red' && b.name === 'DELTA_FORCE'));
  assert.ok(sfRoster.some((b) => b.team === 'blue' && b.name === 'SPETSNAZ_K'));

  // C4 Demolition: walk to Site A -> hold plant -> fuse ticks -> detonation
  const bomb = createInitialBombState(true);
  const siteA = DESERT_CAMP_SITES[0];
  let lastEv = stepBombObjective(bomb, 0.1, {
    playerX: siteA.x,
    playerZ: siteA.z,
    playerAlive: true,
    holdingPlant: true,
    enemyDefusing: false,
  });
  assert.equal(bomb.phase, 'planting');
  assert.equal(bomb.nearbySite, 'A');
  assert.ok(bomb.plantProgress > 0 && bomb.plantProgress < 1);

  const plantSteps = Math.ceil(BOMB_PLANT_DURATION_SEC / 0.1) + 2;
  let plantedSite: string | null = null;
  for (let i = 0; i < plantSteps; i++) {
    lastEv = stepBombObjective(bomb, 0.1, {
      playerX: siteA.x,
      playerZ: siteA.z,
      playerAlive: true,
      holdingPlant: true,
      enemyDefusing: false,
    });
    if (lastEv.justPlanted) {
      plantedSite = lastEv.justPlanted;
      break;
    }
  }
  assert.equal(plantedSite, 'A');
  assert.equal(bomb.phase, 'planted');
  assert.equal(bomb.plantedSite, 'A');

  const fuseSteps = Math.ceil(BOMB_FUSE_DURATION_SEC / 0.1) + 2;
  let detonatedSite: string | null = null;
  for (let i = 0; i < fuseSteps; i++) {
    lastEv = stepBombObjective(bomb, 0.1, {
      playerX: 0,
      playerZ: 20,
      playerAlive: true,
      holdingPlant: false,
      enemyDefusing: false,
    });
    if (lastEv.justDetonated) {
      detonatedSite = lastEv.justDetonated;
      break;
    }
  }
  assert.equal(detonatedSite, 'A');
  assert.equal(bomb.phase, 'detonated');

  // C4 Demolition: enemy defuse path at Site B
  const siteB = DESERT_CAMP_SITES[1];
  const b2 = createInitialBombState(true);
  for (let i = 0; i < plantSteps; i++) {
    stepBombObjective(b2, 0.1, {
      playerX: siteB.x,
      playerZ: siteB.z,
      playerAlive: true,
      holdingPlant: true,
      enemyDefusing: false,
    });
    if (b2.phase === 'planted') break;
  }
  assert.equal(b2.plantedSite, 'B');
  const defuseSteps = Math.ceil(BOMB_DEFUSE_DURATION_SEC / 0.1) + 2;
  let defusedSite: string | null = null;
  for (let i = 0; i < defuseSteps; i++) {
    const ev = stepBombObjective(b2, 0.1, {
      playerX: 0,
      playerZ: 20,
      playerAlive: true,
      holdingPlant: false,
      enemyDefusing: true,
    });
    if (ev.justDefused) {
      defusedSite = ev.justDefused;
      break;
    }
  }
  assert.equal(defusedSite, 'B');
  assert.equal(b2.phase, 'defused');

  // OpenSF Crosshair Designer settings clamping
  const xhair = clampHitFeedback({
    ...DEFAULT_HIT_FEEDBACK,
    crosshairStyle: 'sf_tcross',
    crosshairColor: '#22c55e',
    crosshairDot: false,
  });
  assert.equal(xhair.crosshairStyle, 'sf_tcross');
  assert.equal(xhair.crosshairColor, '#22c55e');
  assert.equal(xhair.crosshairDot, false);

  // Gamepad analog stick deadzone
  assert.equal(applyGamepadDeadzone(0.1, 0.16), 0);
  assert.equal(applyGamepadDeadzone(-0.15, 0.16), 0);
  assert.ok(applyGamepadDeadzone(1.0, 0.16) === 1);
  assert.ok(applyGamepadDeadzone(-0.58, 0.16) < 0);
});







