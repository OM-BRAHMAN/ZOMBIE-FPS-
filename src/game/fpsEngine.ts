import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  applyAmmoPickup,
  applyBarrelDamage,
  applyLookDelta,
  applyPlayerDamage,
  applyPlayerHeal,
  applyZombieDamage,
  attemptFire,
  attemptReload,
  BARREL_BLAST_RADIUS,
  buildMinimapState,
  cancelGrenadeCook,
  cancelMedkitHeal,
  computeArsenalAmmoRatio,
  computeBarrelSplashDamage,
  computeDirectionalHitAngleDeg,
  computeGrenadeSplashDamage,
  computeMouseSensitivity,
  computeWaveDifficulty,
  createCombatTutorialState,
  createFpsBoosterState,
  createInitialArsenal,
  createInitialGrenadeCookState,
  createInitialMedkitState,
  createInitialPlayer,
  createThrownGrenade,
  createZombieLogic,
  DEFAULT_GRAPHICS_MODE,
  DEFAULT_TOUCH_SENSITIVITY,
  determineZombieDrop,
  getAmmoColorTier,
  getEmotePreset,
  getGraphicsModePreset,
  getTutorialStepMeta,
  getWaveZombieCount,
  getWeaponConfig,
  GRENADE_BLAST_RADIUS,
  GRENADE_FUSE_SECONDS,
  HP_PICKUP_AMOUNT,
  INITIAL_GRENADES,
  KNIFE_DAMAGE,
  KNIFE_HEADSHOT_DAMAGE,
  KNIFE_RANGE,
  KNIFE_SLASH_COOLDOWN,
  KNIFE_SLASH_DURATION,
  MAX_GRENADES,
  MAX_MEDKITS,
  pickZombieArchetypeForWave,
  PLAYER_MAX_HP,
  reconcileKillFeedItems,
  resolveKillAnnouncerCallout,
  sanitizeChatMessage,
  sanitizeEmoteId,
  shouldAutoReload,
  shouldAutoSwitchToKnife,
  shouldPauseSimulationDuringHudEdit,
  startGrenadeCook,
  startMedkitHeal,
  stepCombatTutorial,
  stepDamagePopups,
  stepFpsBooster,
  stepGrenadeCook,
  stepGrenadePhysics,
  stepMedkitHeal,
  stepPlayerMovement,
  stepZombieAi,
  tickWeaponTimers,
  WEAPON_CONFIGS,
  type ActiveHandMode,
  type AmmoColorTier,
  type AtmosphereSceneMode,
  type AudioMixSettings,
  type BarrelLogicState,
  type BoxObstacle,
  type CombatTutorialState,
  type DamageNumberPopup,
  type DropType,
  type EmoteId,
  type FpsBoosterState,
  type HitFeedbackSettings,
  type HitmarkerSoundId,
  clampPlayerInsideRedCage,
  createBotSquadRoster,
  DUEL_BLUE_SPAWN,
  DUEL_CAGE_SECONDS,
  DUEL_RED_SPAWN,
  DUEL_TOTAL_ROUNDS,
  DUEL_WIN_TARGET,
  evaluateDuelRoundOutcome,
  getBotMatchConfig,
  getOfflineBotSpawn,
  INITIAL_DUEL_HUD,
  INITIAL_TDM_VICTORY,
  stepBotTacticalDecision,
  TDM_WIN_TARGET,
  type BotCombatantSnapshot,
  type BotMatchMode,
  type DuelHudSnapshot,
  type GraphicsModeId,
  type GrenadeCookState,
  type GrenadeLogicState,
  activateReadyScorestreak,
  awardScorestreakKill,
  computeGlooWallPlacement,
  createInitialScorestreakState,
  createInitialSlideState,
  damageGlooWall,
  getWeaponSkinPreset,
  GLOO_WALL_COOLDOWN_SEC,
  GLOO_WALL_MAX_CHARGES,
  GLOO_WALL_START_CHARGES,
  stepGlooWallLifetime,
  stepScorestreakState,
  stepTacticalSlide,
  tryTriggerTacticalSlide,
  type GlooWallLogicState,
  type HeadshotSoundId,
  type MedkitState,
  type MinimapSnapshot,
  type PlayerKinematics,
  type ScorestreakState,
  type ScorestreakType,
  type TacticalSlideState,
  type TdmVictorySnapshot,
  type TutorialHighlightTarget,
  type TutorialStepId,
  type WaveThreatLevel,
  type WeaponId,
  type WeaponRuntimeState,
  type WeaponSkinId,
  applyGamepadDeadzone,
  BOMB_DETONATION_BONUS_SCORE,
  createInitialBombState,
  DESERT_CAMP_SITES,
  stepBombObjective,
  type BombObjectiveState,
  type CameraViewMode,
  type ZombieLogicState,
} from './fpsRules';
import {
  attachCustomGlooWallToRig,
  buildGlooWallRig,
  disposeGlooWallRig,
  preloadGlooWallTemplate,
  updateGlooWallRig,
  type GlooWallRig,
} from './glooWallBuilder';
import { buildDesertCampArena, type DesertCampArenaData } from './desertCampBuilder';
import { buildFoundryArena, type FoundryArenaData } from './foundryBuilder';
import {
  buildTdmArena,
  createFallbackBarrelMesh,
  createFallbackWeaponMesh,
  createGrenadeHandViewModel,
  createGrenadeMesh,
  createKnifeHandViewModel,
  INITIAL_BARREL_SPAWNS,
  loadBarrelGltfTemplate,
  TDM_ZOMBIE_SPAWN_LANES,
  type ArenaLightingRefs,
  type GrenadeHandRig,
  type KnifeHandRig,
} from './worldBuilder';
import {
  animateZombieRig,
  attachMonster001ToRig,
  createMuzzleFlashMesh,
  createPickupVisual,
  createZombieRig,
  loadMonster001Template,
  type Monster001Template,
  type ZombieVisualRig,
} from './zombieBuilder';
import {
  MultiplayerClient,
  type KillFeedEntry,
  type RemotePlayerState,
  type RoomChatEntry,
  type RoomType,
  type ServerDuelState,
  type TeamId,
} from './multiplayerClient';
import {
  createRemoteSoldierRig,
  disposeRemoteSoldierRig,
  triggerRemoteSoldierEmote,
  updateRemoteSoldierRig,
  type RemoteSoldierRig,
} from './remotePlayerBuilder';
import {
  createDuelRedCagesRig,
  updateDuelRedCagesRig,
  type DuelRedCagesRig,
} from './redCageBuilder';
import {
  animateLobbyHeroRig,
  applyLobbyHeroOutfit,
  applyLobbyHeroWeapon,
  applyLobbyHeroWeaponSkin,
  createLobbyHeroRig,
  selectLobbyHeroCharacter,
  triggerLobbyHeroEmote,
  type LobbyHeroRig,
} from './lobbyHeroBuilder';
import {
  createArenaAtmosphere,
  updateArenaAtmosphere,
  type ArenaAtmosphereRig,
} from './atmosphereSystem';
import type { LobbyCharacterId, OutfitId } from './fpsRules';
import { FpsAudioEngine } from './audio';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface PickupToast {
  id: number;
  type: DropType;
  label: string;
}

export type GameMode = 'solo' | 'multiplayer';

export interface MultiplayerHudState {
  status: 'disconnected' | 'connecting' | 'connected';
  errorMessage: string | null;
  roomCode: string;
  roomType: RoomType;
  isOfflineBotMatch: boolean;
  botMode: BotMatchMode | null;
  playerName: string;
  selfId: string | null;
  team: TeamId;
  redScore: number;
  blueScore: number;
  onlineCount: number;
  respawning: boolean;
  respawnSecondsLeft: number;
  killedByName: string | null;
  killFeed: KillFeedEntry[];
  chatMessages: RoomChatEntry[];
  duel: DuelHudSnapshot;
  tdmVictory: TdmVictorySnapshot;
}

export interface TutorialHudState {
  active: boolean;
  step: TutorialStepId;
  stepNumber: number;
  totalSteps: number;
  badge: string;
  title: string;
  instruction: string;
  controlHintDesktop: string;
  controlHintMobile: string;
  highlight: TutorialHighlightTarget;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  activeHandMode: ActiveHandMode;
  weaponId: WeaponId;
  weaponLabel: string;
  weaponRole: string;
  bullets: number;
  ammo: number;
  maxBullets: number;
  ammoTier: AmmoColorTier;
  weaponAmmoMap: Record<WeaponId, { bullets: number; ammo: number }>;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  isSliding: boolean;
  slideCooldownLeft: number;
  glooWallCharges: number;
  glooWallMaxCharges: number;
  glooWallCooldownLeft: number;
  scorestreakPoints: number;
  scorestreakReady: ScorestreakType;
  uavActiveTimer: number;
  overdriveActiveTimer: number;
  weaponSkinId: WeaponSkinId;
  playerHp: number;
  playerMaxHp: number;
  damageFlash: number;
  grenadeCount: number;
  grenadeCooking: boolean;
  grenadeFuseLeft: number;
  grenadeFuseMax: number;
  medkitCount: number;
  isHealingMedkit: boolean;
  medkitProgress: number;
  medkitTimeLeft: number;
  wave: number;
  waveBannerTimer: number;
  waveSpeedMultiplier: number;
  waveDamageMultiplier: number;
  waveThreatLevel: WaveThreatLevel;
  zombiesRemaining: number;
  zombiesTotalInWave: number;
  zombieKills: number;
  headshots: number;
  barrelsRemaining: number;
  barrelsTotal: number;
  destroyedCount: number;
  hitMarkerTimer: number;
  headshotMarkerTimer: number;
  killConfirmTimer: number;
  killConfirmHeadshot: boolean;
  damagePopups: DamageNumberPopup[];
  directionalHitAngleDeg: number | null;
  directionalHitTimer: number;
  killStreakBanner: string | null;
  pickupToast: PickupToast | null;
  activeEmote: ActiveEmoteHud | null;
  minimap: MinimapSnapshot;
  multiplayer: MultiplayerHudState;
  tutorial: TutorialHudState;
  cameraView: CameraViewMode;
  bomb: BombObjectiveState;
  pointerLocked: boolean;
}

export interface ActiveEmoteHud {
  id: EmoteId;
  label: string;
  emoji: string;
  accentColor: string;
  senderName: string;
  isSelf: boolean;
  seq: number;
}

export interface TouchInputBridge {
  moveX: number;
  moveY: number; // -1 forward, +1 backward
  autoSprint: boolean;
  sprint: boolean;
  crouch: boolean;
  jumpHeld: boolean;
  jumpQueued: boolean;
  fireHeld: boolean;
  fireQueued: boolean;
  adsActive: boolean;
  reloadQueued: boolean;
  grenadeQueued: boolean;
  medkitQueued: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  touchSensitivity: number;
}

interface BarrelInstance {
  logic: BarrelLogicState;
  group: THREE.Group;
  hitCollider: THREE.Mesh;
  visualRoot: THREE.Group;
  shakeTimer: number;
  pendingChainTimer: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

interface TracerSlot {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ShellSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  life: number;
}

interface ZombieInstance {
  logic: ZombieLogicState;
  rig: ZombieVisualRig;
}

interface PickupInstance {
  id: number;
  type: DropType;
  x: number;
  z: number;
  age: number;
  group: THREE.Group;
  cratePivot: THREE.Group;
  ring: THREE.Mesh;
}

interface WeaponVisualEntry {
  root: THREE.Group;
  fallback: THREE.Group;
  gltfGroup: THREE.Group | null;
  mixer: THREE.AnimationMixer | null;
  clips: Map<string, THREE.AnimationClip>;
}

const MAX_PARTICLES = 180;
const MAX_SHELLS = 28;
const MAX_DECALS = 48;

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _rayCenter = new THREE.Vector2(0, 0);
const _up = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class FpsEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private audio = new FpsAudioEngine();

  private phase: GamePhase = 'title';
  private mode: GameMode = 'solo';
  private hudEditing = false;
  private graphicsMode: GraphicsModeId = DEFAULT_GRAPHICS_MODE;
  private fpsBooster: FpsBoosterState;
  private arenaLighting!: ArenaLightingRefs;
  private arenaAtmosphere!: ArenaAtmosphereRig;
  private activeEmote: ActiveEmoteHud | null = null;
  private activeEmoteTimer = 0;
  private emoteSeq = 0;
  private player: PlayerKinematics = createInitialPlayer();
  private arsenal: Record<WeaponId, WeaponRuntimeState> = createInitialArsenal();
  private currentWeapon: WeaponId = 'mk_23';
  private activeHandMode: ActiveHandMode = 'weapon';
  private grenadeCookState: GrenadeCookState = createInitialGrenadeCookState();
  private wasCookingFireHeld = false;
  private knifeCooldownTimer = 0;
  private knifeSlashTimer = 0;
  private knifeSlashParity = 1;
  private tutorialState: CombatTutorialState = createCombatTutorialState(false);
  private tutorialTargetRing: THREE.Mesh | null = null;

  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private pointerLocked = false;
  private desktopJumpQueued = false;
  private desktopFireQueued = false;
  private desktopSlideQueued = false;

  public touchBridge: TouchInputBridge = {
    moveX: 0,
    moveY: 0,
    autoSprint: false,
    sprint: false,
    crouch: false,
    jumpHeld: false,
    jumpQueued: false,
    fireHeld: false,
    fireQueued: false,
    adsActive: false,
    reloadQueued: false,
    grenadeQueued: false,
    medkitQueued: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    touchSensitivity: DEFAULT_TOUCH_SENSITIVITY,
  };

  private obstacles: BoxObstacle[] = [];
  private arenaShootables: THREE.Object3D[] = [];
  private tdmArenaRoot!: THREE.Group;
  private tdmStaticObstacles: BoxObstacle[] = [];
  private tdmShootables: THREE.Object3D[] = [];
  private foundryArena!: FoundryArenaData;
  private desertCampArena!: DesertCampArenaData;
  private activeArena: 'tdm' | 'foundry' | 'desert_camp' = 'tdm';
  private cameraView: CameraViewMode = 'fpp';
  private localTppRig: RemoteSoldierRig | null = null;
  private localTppCharacterKey = '';
  private bombState: BombObjectiveState = createInitialBombState(false);
  private bombBeepAccum = 0;
  private hudHoldInteract = false;
  private gpPrevButtons: boolean[] = [];
  private tppRayOrigin = new THREE.Vector3();
  private tppRayDir = new THREE.Vector3();
  private barrelInstances: BarrelInstance[] = [];
  private barrelGltfTemplate: THREE.Group | null = null;
  private shadowTexture: THREE.Texture;

  private weaponRig = new THREE.Group();
  private weaponVisuals = new Map<WeaponId, WeaponVisualEntry>();
  private grenadeHandRig!: GrenadeHandRig;
  private knifeHandRig!: KnifeHandRig;
  private muzzleLight: THREE.PointLight;
  private muzzleFlashMesh: THREE.Mesh;
  private muzzleFlashTimer = 0;
  private explosionLight: THREE.PointLight;

  private raycaster = new THREE.Raycaster();
  private decals: THREE.Mesh[] = [];
  private decalGeo: THREE.PlaneGeometry;
  private decalMat: THREE.MeshBasicMaterial;
  private burntMat: THREE.MeshBasicMaterial;
  private burntDecals: THREE.Mesh[] = [];

  // Zero-GC pooled particles (InstancedMesh)
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private particleMesh: THREE.InstancedMesh;

  // Zero-GC pooled brass shell casings
  private shells: ShellSlot[] = [];
  private shellCursor = 0;
  private shellMesh: THREE.InstancedMesh;

  // Zombies, waves & HP/Ammo pickups
  private zombies: ZombieInstance[] = [];
  private monster001Template: Monster001Template | null = null;
  private zombieIdCounter = 0;
  private wave = 1;
  private waveBannerTimer = 0;
  private nextWaveDelay = 0;
  private zombieKills = 0;
  private headshots = 0;
  private zombiesTotalInWave = 0;
  private groanTimer = 3.2;

  private pickups: PickupInstance[] = [];
  private pickupIdCounter = 0;
  private pickupToast: PickupToast | null = null;
  private pickupToastTimer = 0;

  // Player health, Frag Grenades, Medkits, Gloo Walls, Tactical Slide, Scorestreaks & Weapon Skins
  private playerHp = PLAYER_MAX_HP;
  private damageFlash = 0;
  private grenadeCount = INITIAL_GRENADES;
  private grenadeIdCounter = 0;
  private activeGrenades: Array<{
    logic: GrenadeLogicState;
    mesh: THREE.Group;
    fuseLed: THREE.Mesh;
  }> = [];
  private medkitState: MedkitState = createInitialMedkitState();
  private staticObstacles: BoxObstacle[] = [];
  private glooWalls: Array<{ logic: GlooWallLogicState; rig: GlooWallRig }> = [];
  private glooWallIdCounter = 0;
  private glooWallCharges = GLOO_WALL_START_CHARGES;
  private glooWallCooldown = 0;
  private slideState: TacticalSlideState = createInitialSlideState();
  private wasCrouchHeld = false;
  private scorestreak: ScorestreakState = createInitialScorestreakState();
  private weaponSkinId: WeaponSkinId = 'tactical_matte';

  // Live WebSocket Multiplayer state & 3D remote soldier rigs
  private mpClient: MultiplayerClient;
  private mpStatus: 'disconnected' | 'connecting' | 'connected' = 'disconnected';
  private mpError: string | null = null;
  private mpRoomCode = 'GLOBAL-TDM';
  private mpRoomType: RoomType = 'tdm';
  private mpPlayerName = 'Operative';
  private mpCharacterId: LobbyCharacterId = 'soldier_glb';
  private mpOutfitId: OutfitId = 'urban_ops';
  private mpSelfId: string | null = null;
  private mpTeam: TeamId = 'red';
  private mpRedScore = 0;
  private mpBlueScore = 0;
  private mpRespawning = false;
  private mpRespawnTimer = 0;
  private mpKilledByName: string | null = null;
  private mpKillFeed: KillFeedEntry[] = [];
  private mpChatMessages: RoomChatEntry[] = [];
  private mpKillFeedIdCounter = 0;
  private duelHud: DuelHudSnapshot = { ...INITIAL_DUEL_HUD };
  private tdmVictoryHud: TdmVictorySnapshot = { ...INITIAL_TDM_VICTORY };
  private duelRedCagesRig!: DuelRedCagesRig;
  private firstBloodClaimed = false;
  private killStreakCount = 0;
  private killStreakTimer = 0;
  private killStreakBanner: string | null = null;
  private killStreakBannerTimer = 0;
  private remotePlayers = new Map<string, { state: RemotePlayerState; rig: RemoteSoldierRig }>();

  // Offline Bot Match Engine (1v1 Red Cage First-to-5, 2v2 Bots, 4v4 Bots — 100% offline!)
  private offlineBotMode: BotMatchMode | null = null;
  private offlineBotMeta = new Map<
    string,
    {
      spawnIndex: number;
      aggression: number;
      strafeDir: number;
      strafeTimer: number;
      fireCooldown: number;
      respawnTimer: number;
      kills: number;
    }
  >();
  private offlineDuelCageTimer = 0;
  private offlineDuelBreakTimer = 0;
  private offlinePlayerRespawnTimer = 0;
  private botLosRaycaster = new THREE.Raycaster();

  // 3D BGMI Lobby Hero Showcase
  private lobbyHeroRig: LobbyHeroRig;
  private lobbyHeroLight: THREE.PointLight;
  private lobbyRimLight: THREE.PointLight;

  // Bullet tracers
  private tracers: TracerSlot[] = [];
  private tracerGeo: THREE.CylinderGeometry;
  private tracerMat: THREE.MeshBasicMaterial;

  // Camera & weapon realism state
  private recoilPitch = 0;
  private recoilYaw = 0;
  private weaponKickZ = 0;
  private weaponKickRotX = 0;
  private weaponKickRotZ = 0;
  private swayLagX = 0;
  private swayLagY = 0;
  private landingDip = 0;
  private breathPhase = 0;
  private walkBobPhase = 0;
  private footstepTimer = 0;
  private cameraTrauma = 0;
  private hitMarkerTimer = 0;
  private headshotMarkerTimer = 0;
  private killConfirmTimer = 0;
  private killConfirmHeadshot = false;
  private damagePopups: DamageNumberPopup[] = [];
  private damagePopupSeq = 0;
  private directionalHitAngleDeg: number | null = null;
  private directionalHitTimer = 0;
  private titleOrbitAngle = 0.25;
  private destroyedCount = 0;

  private frameId = 0;
  private lastTimeMs = 0;
  private disposed = false;
  private lastHudPushMs = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private resizeObserver: ResizeObserver | null = null;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(70, width / height, 0.04, 280);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.fpsBooster = createFpsBoosterState(
      window.devicePixelRatio || 1,
      this.isSoftwareGl,
      this.graphicsMode,
    );
    const initialGfx = getGraphicsModePreset(this.graphicsMode);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = initialGfx.exposure;
    this.renderer.setPixelRatio(this.fpsBooster.pixelRatio);
    this.renderer.shadowMap.enabled = this.fpsBooster.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.filter = initialGfx.canvasFilter;
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    // Real-time WebSocket Multiplayer client (Delhi <-> Mumbai cross-city rooms)
    this.mpClient = new MultiplayerClient({
      onStatusChange: (status, message) => {
        this.mpStatus = status;
        this.mpError = message ?? null;
        this.pushHud(true);
      },
      onRoomInit: (data) => {
        this.clearRemotePlayers();
        this.mpRoomCode = data.roomCode;
        this.mpRoomType = data.roomType ?? 'tdm';
        this.mpSelfId = data.selfId;
        this.mpRedScore = data.redScore;
        this.mpBlueScore = data.blueScore;
        this.mpRespawning = false;
        this.applyServerDuelState(data.duel);
        this.tdmVictoryHud = data.tdmVictory
          ? { ...data.tdmVictory }
          : { ...INITIAL_TDM_VICTORY };

        for (const p of data.players) {
          if (p.id === data.selfId) {
            this.mpTeam = p.team;
            this.player.x = p.x;
            this.player.y = p.y;
            this.player.z = p.z;
            this.player.yaw = p.yaw;
            this.player.pitch = p.pitch;
            this.playerHp = p.hp;
            this.mpRespawning = !p.alive;
          } else {
            this.upsertRemotePlayer(p);
          }
        }
        this.pushHud(true);
      },
      onPlayerJoined: (player) => {
        if (player.id === this.mpSelfId) return;
        this.upsertRemotePlayer(player);
        this.pickupToast = {
          id: ++this.pickupIdCounter,
          type: 'hp',
          label: `${player.name.toUpperCase()} JOINED (${player.team.toUpperCase()})`,
        };
        this.pickupToastTimer = 2.4;
        this.pushHud(true);
      },
      onPlayerLeft: (playerId, playerName) => {
        this.removeRemotePlayer(playerId);
        this.pickupToast = {
          id: ++this.pickupIdCounter,
          type: 'ammo',
          label: `${playerName.toUpperCase()} LEFT ROOM`,
        };
        this.pickupToastTimer = 2.0;
        this.pushHud(true);
      },
      onPlayerState: (delta) => {
        const entry = this.remotePlayers.get(delta.id);
        if (!entry) return;
        entry.state.x = delta.x;
        entry.state.y = delta.y;
        entry.state.z = delta.z;
        entry.state.yaw = delta.yaw;
        entry.state.pitch = delta.pitch;
        entry.state.crouch = delta.crouch;
        entry.state.weaponId = delta.weaponId;
      },
      onPlayerShoot: (ev) => {
        const entry = this.remotePlayers.get(ev.id);
        if (!entry || !entry.state.alive) return;
        entry.rig.muzzleTimer = 0.065;
        entry.rig.muzzleFlash.visible = true;
        _vec3A.set(entry.state.x, entry.state.y + 1.25, entry.state.z);
        _vec3B.set(ev.tx, ev.ty, ev.tz);
        this.spawnTracer(_vec3A, _vec3B);
      },
      onPlayerGrenade: (ev) => {
        if (ev.ownerId === this.mpSelfId) return;
        this.spawnGrenadeEntity({
          id: ev.grenadeId,
          ownerId: ev.ownerId,
          x: ev.x,
          y: ev.y,
          z: ev.z,
          vx: ev.vx,
          vy: ev.vy,
          vz: ev.vz,
          fuseRemaining:
            typeof ev.fuseRemaining === 'number' && Number.isFinite(ev.fuseRemaining)
              ? ev.fuseRemaining
              : GRENADE_FUSE_SECONDS,
          exploded: false,
        });
      },
      onPlayerDamaged: (ev) => {
        if (ev.victimId === this.mpSelfId) {
          this.playerHp = ev.hp;
          this.damageFlash = 1.0;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.5);
          const attackerEntry = ev.attackerId ? this.remotePlayers.get(ev.attackerId) : undefined;
          if (attackerEntry) {
            this.triggerDirectionalHit(attackerEntry.state.x, attackerEntry.state.z);
          }
          this.audio.playPlayerHurt();
          this.pushHud(true);
        } else {
          const entry = this.remotePlayers.get(ev.victimId);
          if (entry) entry.state.hp = ev.hp;
        }
      },
      onPlayerHealed: (ev) => {
        if (ev.id === this.mpSelfId) {
          this.playerHp = ev.hp;
          this.pushHud(true);
        } else {
          const entry = this.remotePlayers.get(ev.id);
          if (entry) entry.state.hp = ev.hp;
        }
      },
      onPlayerKilled: (ev) => {
        this.mpRedScore = ev.redScore;
        this.mpBlueScore = ev.blueScore;
        const nowMs = performance.now();
        const combined: KillFeedEntry[] = [
          {
            id: ++this.mpKillFeedIdCounter,
            attackerName: ev.attackerName,
            attackerTeam: ev.attackerTeam,
            victimName: ev.victimName,
            victimTeam: ev.victimTeam,
            weapon: ev.weapon,
            headshot: ev.headshot,
            timestamp: nowMs,
          },
          ...this.mpKillFeed,
        ];
        this.mpKillFeed = reconcileKillFeedItems(combined, nowMs).items;

        if (ev.attackerId === this.mpSelfId && ev.victimId !== this.mpSelfId) {
          this.zombieKills = ev.attackerKills;
          if (ev.headshot) this.headshots += 1;
          this.audio.playZombieDeath();
          this.recordKillStreak(ev.headshot);
        }
        if (ev.victimId === this.mpSelfId) {
          this.playerHp = 0;
          this.mpRespawning = true;
          this.mpRespawnTimer = this.mpRoomType === 'duel_1v1' ? 2.5 : 3.0;
          this.mpKilledByName = ev.attackerName;
          this.killStreakCount = 0;
          cancelMedkitHeal(this.medkitState);
          this.damageFlash = 1.0;
          this.audio.playPlayerHurt();
        } else {
          const entry = this.remotePlayers.get(ev.victimId);
          if (entry) {
            entry.state.alive = false;
            entry.state.hp = 0;
          }
        }
        this.pushHud(true);
      },
      onPlayerRespawned: (player) => {
        if (player.id === this.mpSelfId) {
          this.player.x = player.x;
          this.player.y = player.y;
          this.player.z = player.z;
          this.player.yaw = player.yaw;
          this.player.pitch = player.pitch;
          this.playerHp = player.hp;
          this.arsenal = createInitialArsenal();
          this.grenadeCount = INITIAL_GRENADES;
          this.medkitState = createInitialMedkitState();
          this.mpRespawning = false;
          this.mpRespawnTimer = 0;
          this.mpKilledByName = null;
        } else {
          this.upsertRemotePlayer(player);
        }
        this.pushHud(true);
      },
      onDuelRoundStart: (duel, players) => {
        this.applyServerDuelState(duel);
        if (duel.round <= 1) {
          this.firstBloodClaimed = false;
        }
        this.duelHud.fightBannerTimer = 0;
        this.clearGrenades();
        this.arsenal = createInitialArsenal();
        this.grenadeCount = INITIAL_GRENADES;
        this.medkitState = createInitialMedkitState();
        this.activeHandMode = 'weapon';
        this.syncHandRigVisibility();
        for (const p of players) {
          if (p.id === this.mpSelfId) {
            this.mpTeam = p.team;
            this.player.x = p.x;
            this.player.y = p.y;
            this.player.z = p.z;
            this.player.yaw = p.yaw;
            this.player.pitch = p.pitch;
            this.playerHp = p.hp;
            this.mpRespawning = false;
            this.mpRespawnTimer = 0;
            this.mpKilledByName = null;
          } else {
            this.upsertRemotePlayer(p);
          }
        }
        this.audio.playCageTick(duel.cageSecondsLeft);
        this.pushHud(true);
      },
      onDuelState: (duel) => {
        const prevSecs = this.duelHud.cageSecondsLeft;
        this.applyServerDuelState(duel);
        if (duel.phase === 'cage_countdown' && duel.cageSecondsLeft !== prevSecs && duel.cageSecondsLeft > 0) {
          this.audio.playCageTick(duel.cageSecondsLeft);
        }
        this.pushHud(true);
      },
      onDuelCageOpen: (duel) => {
        this.applyServerDuelState(duel);
        this.duelHud.fightBannerTimer = 1.65;
        const nowSec = performance.now() * 0.001;
        this.duelRedCagesRig.lastCageOpen = true;
        this.duelRedCagesRig.transitionStartSec = nowSec;
        updateDuelRedCagesRig(
          this.duelRedCagesRig,
          true,
          true,
          nowSec + (this.isSoftwareGl ? 0.35 : 0),
          0.016,
        );
        if (this.isSoftwareGl && !this.disposed) {
          this.renderer.render(this.scene, this.camera);
        }
        this.audio.playCageOpen();
        this.pushHud(true);
      },
      onDuelRoundEnd: (ev) => {
        this.applyServerDuelState(ev.duel);
        this.mpRedScore = ev.duel.redScore;
        this.mpBlueScore = ev.duel.blueScore;
        this.duelHud.lastRoundWinnerName = ev.winnerName;
        this.duelHud.lastRoundWinnerTeam = ev.winnerTeam;
        this.duelHud.lastRoundLoserName = ev.loserName;
        this.duelHud.lastRoundWeapon = ev.weapon;
        this.duelHud.lastRoundHeadshot = ev.headshot;
        const iWonRound = ev.winnerTeam === this.mpTeam;
        if (ev.isMatchOver) {
          const iWonMatch = ev.duel.matchWinnerTeam === this.mpTeam;
          this.audio.playMatchVictory(iWonMatch);
          if (document.pointerLockElement) {
            document.exitPointerLock?.();
          }
        } else {
          this.audio.playRoundBanner(iWonRound);
        }
        this.pushHud(true);
      },
      onTdmMatchEnd: (tdmVictory) => {
        this.mpRedScore = tdmVictory.redScore;
        this.mpBlueScore = tdmVictory.blueScore;
        this.tdmVictoryHud = { ...tdmVictory, active: true };
        const iWon = tdmVictory.winnerTeam === this.mpTeam;
        this.audio.playMatchVictory(iWon);
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        this.pushHud(true);
      },
      onTdmReset: (players, targetScore) => {
        this.mpRedScore = 0;
        this.mpBlueScore = 0;
        this.zombieKills = 0;
        this.headshots = 0;
        this.tdmVictoryHud = { ...INITIAL_TDM_VICTORY, targetScore };
        this.arsenal = createInitialArsenal();
        this.grenadeCount = INITIAL_GRENADES;
        this.medkitState = createInitialMedkitState();
        this.playerHp = PLAYER_MAX_HP;
        this.mpRespawning = false;
        this.mpRespawnTimer = 0;
        this.mpKilledByName = null;
        this.firstBloodClaimed = false;
        this.clearGrenades();
        for (const p of players) {
          if (p.id === this.mpSelfId) {
            this.mpTeam = p.team;
            this.player.x = p.x;
            this.player.y = p.y;
            this.player.z = p.z;
            this.player.yaw = p.yaw;
            this.player.pitch = p.pitch;
          } else {
            this.upsertRemotePlayer(p);
          }
        }
        this.pushHud(true);
      },
      onChat: (ev) => {
        this.mpChatMessages = [...this.mpChatMessages, ev].slice(-6);
        this.pushHud(true);
      },
      onEmote: (ev) => {
        const preset = getEmotePreset(ev.emoteId);
        const isSelf = ev.id === this.mpSelfId;
        if (!isSelf) {
          const entry = this.remotePlayers.get(ev.id);
          if (entry) {
            triggerRemoteSoldierEmote(entry.rig, ev.emoteId);
          }
          this.audio.playEmoteSfx(ev.emoteId);
        }
        this.activeEmote = {
          id: preset.id,
          label: preset.name,
          emoji: preset.emoji,
          accentColor: preset.accentColor,
          senderName: ev.name,
          isSelf,
          seq: ++this.emoteSeq,
        };
        this.activeEmoteTimer = preset.durationSec;
        this.mpChatMessages = [
          ...this.mpChatMessages,
          {
            id: `em_${ev.timestamp}_${this.emoteSeq}`,
            senderId: ev.id,
            name: ev.name,
            team: ev.team,
            text: `${preset.emoji} ${preset.name}!`,
            timestamp: ev.timestamp,
          },
        ].slice(-6);
        this.pushHud(true);
      },
    });

    // Mandatory studio PMREM environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    // Build FPS TDM Map arena (replaces old proving ground completely)
    const { result, shadowTexture } = buildTdmArena(
      this.scene,
      this.renderer,
      this.isSoftwareGl,
    );
    this.tdmArenaRoot = result.root;
    this.tdmStaticObstacles = result.obstacles;
    this.tdmShootables = result.shootableMeshes;
    this.staticObstacles = result.obstacles;
    this.obstacles = [...this.staticObstacles];
    this.arenaShootables = result.shootableMeshes;
    this.arenaLighting = result.lighting;
    this.disposables.push(...result.disposables);
    this.shadowTexture = shadowTexture;

    // Pre-build OpenStrike Foundry & OpenSF Desert Camp 3D arenas (hidden until selected)
    const foundryAniso = Math.min(8, Math.max(1, this.renderer.capabilities.getMaxAnisotropy()));
    this.foundryArena = buildFoundryArena(!this.isSoftwareGl, foundryAniso);
    this.foundryArena.group.visible = false;
    this.scene.add(this.foundryArena.group);

    this.desertCampArena = buildDesertCampArena(!this.isSoftwareGl, foundryAniso);
    this.desertCampArena.group.visible = false;
    this.scene.add(this.desertCampArena.group);
    document.body.dataset.cameraView = this.cameraView;

    // Volumetric fog sheets, angled sunbeam god-rays, and GPU atmospheric lighting particles
    this.arenaAtmosphere = createArenaAtmosphere(this.graphicsMode);
    this.scene.add(this.arenaAtmosphere.root);
    this.disposables.push(...this.arenaAtmosphere.disposables);
    this.setGraphicsMode(this.graphicsMode);

    // 3D BGMI Hero Soldier Lobby Showcase staged in the sunlit TDM courtyard
    this.lobbyHeroRig = createLobbyHeroRig(this.shadowTexture, 'urban_ops', 'kriss', 'soldier_glb');
    this.lobbyHeroRig.root.position.set(0, 0, 24.5);
    this.scene.add(this.lobbyHeroRig.root);
    this.duelRedCagesRig = createDuelRedCagesRig();
    this.scene.add(this.duelRedCagesRig.root);
    selectLobbyHeroCharacter(this.lobbyHeroRig, 'soldier_glb', this.isSoftwareGl, () => {
      if (this.phase === 'title' && !this.disposed) {
        this.renderer.render(this.scene, this.camera);
      }
    });

    this.lobbyHeroLight = new THREE.PointLight(0xffe1b0, 2.0, 11);
    this.lobbyHeroLight.position.set(1.5, 2.35, 26.8);
    this.scene.add(this.lobbyHeroLight);

    this.lobbyRimLight = new THREE.PointLight(0x8ec5ff, 1.5, 9);
    this.lobbyRimLight.position.set(-1.35, 2.15, 23.1);
    this.scene.add(this.lobbyRimLight);

    // Weapon rig attached to FPS camera
    this.weaponRig.position.set(0.14, -0.15, -0.34);
    this.camera.add(this.weaponRig);

    this.muzzleLight = new THREE.PointLight(0xffb454, 0, 8);
    this.muzzleLight.position.set(0.08, -0.05, -0.75);
    this.camera.add(this.muzzleLight);

    this.muzzleFlashMesh = createMuzzleFlashMesh();
    this.muzzleFlashMesh.position.set(0.02, 0.04, -0.32);
    this.weaponRig.add(this.muzzleFlashMesh);
    this.disposables.push(
      this.muzzleFlashMesh.geometry,
      this.muzzleFlashMesh.material as THREE.Material,
    );

    this.explosionLight = new THREE.PointLight(0xff7722, 0, 26);
    this.explosionLight.position.set(0, -100, 0);
    this.scene.add(this.explosionLight);

    // Decal & burnt ground materials using Godot's real textures
    const texLoader = new THREE.TextureLoader();
    this.decalGeo = new THREE.PlaneGeometry(0.18, 0.18);
    this.decalMat = new THREE.MeshBasicMaterial({
      color: 0x1a1a1a,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    texLoader.load(
      '/assets/textures/decal.png',
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        this.decalMat.map = t;
        this.decalMat.color.setHex(0xffffff);
        this.decalMat.needsUpdate = true;
        this.disposables.push(t);
      },
      undefined,
      () => {},
    );

    this.burntMat = new THREE.MeshBasicMaterial({
      color: 0x1a1715,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    texLoader.load(
      '/assets/textures/burnt_ground.png',
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        this.burntMat.map = t;
        this.burntMat.color.setHex(0xffffff);
        this.burntMat.needsUpdate = true;
        this.disposables.push(t);
      },
      undefined,
      () => {},
    );
    this.disposables.push(this.decalGeo, this.decalMat, this.burntMat);

    // Pooled particles (InstancedMesh)
    const pGeo = new THREE.IcosahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.particleMesh);
    this.disposables.push(pGeo, pMat);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0.001,
        gravity: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setRGB(1, 0.8, 0.4));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // Pooled brass shell casings (InstancedMesh)
    const sGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.024, 6);
    const sMat = new THREE.MeshStandardMaterial({
      color: 0xd9a841,
      roughness: 0.25,
      metalness: 0.88,
    });
    this.shellMesh = new THREE.InstancedMesh(sGeo, sMat, MAX_SHELLS);
    this.shellMesh.frustumCulled = false;
    this.shellMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.shellMesh);
    this.disposables.push(sGeo, sMat);
    for (let i = 0; i < MAX_SHELLS; i++) {
      this.shells.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        life: 0,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.shellMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.shellMesh.instanceMatrix.needsUpdate = true;

    // Tracer geometry/material
    this.tracerGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
    this.tracerGeo.rotateX(Math.PI / 2);
    this.tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.9,
    });
    this.disposables.push(this.tracerGeo, this.tracerMat);

    // Spawn weapons (instant composite fallback + async GLTF upgrade)
    this.initWeapons();

    // Spawn barrels immediately with fallback meshes, then swap in real GLTF barrel model
    this.spawnBarrels();
    void loadBarrelGltfTemplate().then((tpl) => {
      if (this.disposed || !tpl) return;
      this.barrelGltfTemplate = tpl;
      for (const b of this.barrelInstances) {
        if (!b.logic.exploded) {
          this.applyBarrelVisual(b);
        }
      }
    });

    // Spawn initial undead wave so zombies are immediately stalking the proving ground
    this.spawnZombieWave(1);

    // Asynchronously load the real Monster_001.fbx skeletal zombie and upgrade active monster rigs
    void loadMonster001Template().then((tpl) => {
      if (this.disposed || !tpl) return;
      this.monster001Template = tpl;
      for (const z of this.zombies) {
        if (z.logic.archetype === 'monster' && !z.rig.monster) {
          attachMonster001ToRig(z.rig, tpl, this.isSoftwareGl);
          animateZombieRig(z.rig, z.logic, this.camera.position);
        }
      }
    });

    // Preload the user's custom Gloowall.fbx + GlooShield_D/N textures and upgrade any active walls
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    void preloadGlooWallTemplate(maxAniso).then((tpl) => {
      if (this.disposed || !tpl) return;
      for (const gw of this.glooWalls) {
        if (!gw.rig.usingCustomModel) {
          attachCustomGlooWallToRig(gw.rig, tpl, !this.isSoftwareGl);
        }
      }
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.pushHud(true);

    this.lastTimeMs = performance.now();
    this.tick();
  }

  private initWeapons(): void {
    const loader = new GLTFLoader();

    for (const cfg of WEAPON_CONFIGS) {
      const root = new THREE.Group();
      root.visible = cfg.id === this.currentWeapon;
      const fallback = createFallbackWeaponMesh(cfg.id);
      root.add(fallback);
      this.weaponRig.add(root);

      const entry: WeaponVisualEntry = {
        root,
        fallback,
        gltfGroup: null,
        mixer: null,
        clips: new Map(),
      };
      this.weaponVisuals.set(cfg.id, entry);

      // Load real Godot weapon GLTF (gloved hands + MK23 / Glock 17 / Kriss Vector + animations)
      loader.load(
        cfg.modelUrl,
        (gltf) => {
          if (this.disposed) return;
          const model = gltf.scene;
          const mixer = new THREE.AnimationMixer(model);
          const clips = new Map<string, THREE.AnimationClip>();
          for (const clip of gltf.animations) {
            clips.set(clip.name, clip);
          }

          // OpenStrike LR-9 Marksman DMR GLB uses standard meters (no Godot cm-scale skeleton)
          if (cfg.id === 'lr9_marksman') {
            model.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const m = obj as THREE.Mesh;
                m.frustumCulled = false;
                m.castShadow = false;
                m.receiveShadow = false;
              }
            });

            model.updateMatrixWorld(true);
            const rawBox = new THREE.Box3().setFromObject(model);
            const rawSize = new THREE.Vector3();
            rawBox.getSize(rawSize);
            const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);

            // Orient barrel along -Z (forward downrange away from camera)
            if (rawSize.x > rawSize.z * 1.15) {
              model.rotation.y = -Math.PI / 2;
            } else {
              model.rotation.y = 0;
            }
            const targetLen = 0.88;
            model.scale.setScalar(targetLen / maxDim);
            model.updateMatrixWorld(true);

            const fittedBox = new THREE.Box3().setFromObject(model);
            const fittedCenter = new THREE.Vector3();
            fittedBox.getCenter(fittedCenter);

            const wrapper = new THREE.Group();
            wrapper.add(model);
            model.position.set(-fittedCenter.x, -fittedCenter.y, -fittedCenter.z);
            wrapper.position.set(0.07, -0.055, -0.22);

            entry.gltfGroup = wrapper;
            entry.mixer = mixer;
            entry.clips = clips;
            entry.fallback.visible = false;
            entry.root.add(wrapper);
            this.applySkinToWeaponEntry(entry, this.weaponSkinId);
            return;
          }

          // Pose skeleton at Shoot frame 0 (exact forward-aimed ready stance in all 3 GLTFs)
          const readyClip = clips.get('Shoot') || clips.get('Idle') || clips.get('Draw');
          if (readyClip) {
            const act = mixer.clipAction(readyClip);
            act.play();
            mixer.setTime(0);
          }

          model.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.frustumCulled = false;
              m.castShadow = false;
              m.receiveShadow = false;
            }
          });

          // Normalize cm -> m scale and orient weapon downrange (-Z)
          model.scale.setScalar(0.01);
          model.rotation.y = Math.PI;
          model.updateMatrixWorld(true);

          // Anchor directly on the weapon receiver/gun bone or mesh (never the spine!)
          const gunPos = new THREE.Vector3();
          let foundAnchor = false;
          model.traverse((obj) => {
            if (foundAnchor) return;
            if (
              /Mark23_D|Glock17_D|Vector_D|Glock17_Root|Vector_Root|Mark23_Root|main_Mark23|main_Glock|main_Vector/i.test(
                obj.name,
              )
            ) {
              if ((obj as THREE.Mesh).isMesh) {
                const mesh = obj as THREE.Mesh;
                mesh.geometry.computeBoundingBox();
                if (mesh.geometry.boundingBox) {
                  mesh.geometry.boundingBox.getCenter(gunPos);
                  mesh.localToWorld(gunPos);
                  foundAnchor = true;
                }
              } else {
                obj.getWorldPosition(gunPos);
                if (gunPos.lengthSq() > 0.0001) {
                  foundAnchor = true;
                }
              }
            }
          });

          const wrapper = new THREE.Group();
          wrapper.add(model);
          if (foundAnchor) {
            model.position.set(-gunPos.x, -gunPos.y, -gunPos.z);
          } else {
            model.position.set(-0.11, -1.46, 0.06);
          }
          // Subtle per-weapon tuning so barrel & gloved grip sit crisply in frame
          if (cfg.id === 'kriss') {
            wrapper.position.set(0.01, -0.02, -0.05);
          } else if (cfg.id === 'mk_23') {
            wrapper.position.set(0.01, 0.01, -0.02);
          } else {
            wrapper.position.set(0.01, 0.0, -0.02);
          }

          entry.gltfGroup = wrapper;
          entry.mixer = mixer;
          entry.clips = clips;
          entry.fallback.visible = false;
          entry.root.add(wrapper);
          this.applySkinToWeaponEntry(entry, this.weaponSkinId);

          // Hold clean ready pose immediately
          if (readyClip) {
            mixer.stopAllAction();
            const act = mixer.clipAction(readyClip);
            act.reset();
            act.paused = true;
            act.play();
            mixer.setTime(0);
          }
        },
        undefined,
        () => {
          // Keep high-detail composite fallback weapon silently
        },
      );
    }

    // Mount composite 3D V40 Mini Grenade-in-Hand & Animated Tactical Combat Knife viewmodels
    this.grenadeHandRig = createGrenadeHandViewModel();
    this.grenadeHandRig.root.visible = false;
    this.weaponRig.add(this.grenadeHandRig.root);

    this.knifeHandRig = createKnifeHandViewModel();
    this.knifeHandRig.root.visible = false;
    this.weaponRig.add(this.knifeHandRig.root);
  }

  private playWeaponAnim(id: WeaponId, clipName: string, timeScale = 1): void {
    const entry = this.weaponVisuals.get(id);
    if (!entry || !entry.mixer) return;
    const clip = entry.clips.get(clipName);
    if (!clip) return;
    entry.mixer.stopAllAction();
    const action = entry.mixer.clipAction(clip);
    action.reset();
    action.paused = false;
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.timeScale = timeScale;
    action.play();
  }

  private settleWeaponReadyPose(id: WeaponId): void {
    const entry = this.weaponVisuals.get(id);
    if (!entry || !entry.mixer) return;
    const readyClip = entry.clips.get('Shoot');
    if (!readyClip) return;
    entry.mixer.stopAllAction();
    const action = entry.mixer.clipAction(readyClip);
    action.reset();
    action.paused = true;
    action.play();
    entry.mixer.setTime(0);
  }

  private applyBarrelVisual(b: BarrelInstance): void {
    while (b.visualRoot.children.length > 0) {
      b.visualRoot.remove(b.visualRoot.children[0]);
    }
    if (this.barrelGltfTemplate) {
      const clone = this.barrelGltfTemplate.clone(true);
      b.visualRoot.add(clone);
      // Contact shadow disc
      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.62, 16),
        new THREE.MeshBasicMaterial({
          map: this.shadowTexture,
          transparent: true,
          depthWrite: false,
          opacity: 0.52,
        }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.015;
      b.visualRoot.add(shadow);
    } else {
      b.visualRoot.add(createFallbackBarrelMesh(this.shadowTexture));
    }
  }

  public spawnBarrels(): void {
    // Clear existing barrels and burnt marks
    for (const b of this.barrelInstances) {
      this.scene.remove(b.group);
    }
    this.barrelInstances = [];
    for (const m of this.burntDecals) {
      this.scene.remove(m);
    }
    this.burntDecals = [];
    this.destroyedCount = 0;

    const colliderGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.35, 10);
    const colliderMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposables.push(colliderGeo, colliderMat);

    for (const sp of INITIAL_BARREL_SPAWNS) {
      const group = new THREE.Group();
      group.position.set(sp.x, 0, sp.z);
      group.rotation.y = sp.rotY;

      const visualRoot = new THREE.Group();
      group.add(visualRoot);

      const hitCollider = new THREE.Mesh(colliderGeo, colliderMat);
      hitCollider.position.y = 0.675;
      hitCollider.userData = { barrelId: sp.id, surface: 'metal' };
      group.add(hitCollider);

      const inst: BarrelInstance = {
        logic: { id: sp.id, x: sp.x, z: sp.z, durability: 100, exploded: false },
        group,
        hitCollider,
        visualRoot,
        shakeTimer: 0,
        pendingChainTimer: 0,
      };
      this.applyBarrelVisual(inst);
      this.scene.add(group);
      this.barrelInstances.push(inst);
    }
    this.pushHud(true);
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    if (next === 'playing') {
      this.lobbyHeroRig.root.visible = false;
      this.lobbyHeroLight.visible = false;
      this.lobbyRimLight.visible = false;
      this.weaponRig.visible = true;
      this.camera.position.set(this.player.x, this.player.eyeHeight, this.player.z);
      this.camera.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ');
      for (const z of this.zombies) {
        z.rig.root.visible = !z.logic.dead;
      }
      if (this.camera.fov !== 70) {
        this.camera.fov = 70;
        this.camera.updateProjectionMatrix();
      }
      this.audio.setMusicActive(true);
      this.audio.unlockAndPreload();
      this.clearHeldInputs();
    } else {
      if (next === 'title') {
        this.setActiveArena('tdm');
        if (this.localTppRig) {
          this.localTppRig.root.visible = false;
        }
        this.lobbyHeroRig.root.visible = true;
        this.lobbyHeroLight.visible = true;
        this.lobbyRimLight.visible = true;
        if (this.camera.fov !== 48) {
          this.camera.fov = 48;
          this.camera.updateProjectionMatrix();
        }
      } else if (this.localTppRig) {
        this.localTppRig.root.visible = false;
      }
      this.audio.setMusicActive(false);
      this.clearHeldInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    const pausedByEdit =
      next === 'playing' &&
      shouldPauseSimulationDuringHudEdit(this.mode, this.hudEditing, this.offlineBotMode !== null);
    document.body.dataset.hudEditPaused = pausedByEdit ? 'true' : 'false';
    this.pushHud(true);
  }

  public setHudEditing(editing: boolean): void {
    this.hudEditing = editing;
    const pausedByEdit =
      this.phase === 'playing' &&
      shouldPauseSimulationDuringHudEdit(this.mode, this.hudEditing, this.offlineBotMode !== null);
    document.body.dataset.hudEditPaused = pausedByEdit ? 'true' : 'false';
    if (pausedByEdit) {
      this.clearHeldInputs();
    }
  }

  public setLobbyCharacter(characterId: LobbyCharacterId): void {
    this.mpCharacterId = characterId;
    selectLobbyHeroCharacter(this.lobbyHeroRig, characterId, this.isSoftwareGl, () => {
      if (this.phase === 'title' && !this.disposed) {
        this.renderer.render(this.scene, this.camera);
      }
    });
  }

  public setLobbyOutfit(outfitId: OutfitId): void {
    this.mpOutfitId = outfitId;
    applyLobbyHeroOutfit(this.lobbyHeroRig, outfitId);
    if (this.phase === 'title' && !this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public setLobbyWeapon(weaponId: WeaponId): void {
    applyLobbyHeroWeapon(this.lobbyHeroRig, weaponId);
    applyLobbyHeroWeaponSkin(this.lobbyHeroRig, this.weaponSkinId);
    this.selectWeapon(weaponId);
    if (this.phase === 'title' && !this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public setWeaponSkin(skinId: WeaponSkinId): void {
    this.weaponSkinId = getWeaponSkinPreset(skinId).id;
    applyLobbyHeroWeaponSkin(this.lobbyHeroRig, this.weaponSkinId);
    for (const entry of this.weaponVisuals.values()) {
      this.applySkinToWeaponEntry(entry, this.weaponSkinId);
    }
    if (this.phase === 'title' && !this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
    this.pushHud(true);
  }

  private applySkinToWeaponEntry(entry: WeaponVisualEntry, skinId: WeaponSkinId): void {
    const skin = getWeaponSkinPreset(skinId);
    const primary = new THREE.Color(skin.primaryHex);
    const accent = new THREE.Color(skin.accentHex);
    const emissive = new THREE.Color(skin.emissiveHex);

    const tintGroup = (group: THREE.Object3D | null) => {
      if (!group) return;
      let meshIdx = 0;
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        // Preserve player arms/hands/gloves so only the gun body receives the Evo/Mythic skin finish
        if (/hand|arm|glove|sleeve|skin|finger|body/i.test(mesh.name)) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std || !('color' in std)) continue;
          if (std.userData._origColorHex === undefined) {
            std.userData._origColorHex = std.color.getHex();
            std.userData._origMetalness = std.metalness ?? 0.4;
            std.userData._origRoughness = std.roughness ?? 0.5;
          }
          if (skin.tintStrength <= 0) {
            std.color.setHex(std.userData._origColorHex as number);
            std.metalness = std.userData._origMetalness as number;
            std.roughness = std.userData._origRoughness as number;
            if (std.emissive) {
              std.emissive.setHex(0x000000);
              std.emissiveIntensity = 0;
            }
          } else {
            const baseOrig = new THREE.Color(std.userData._origColorHex as number);
            const targetColor = meshIdx % 3 === 0 ? accent : primary;
            std.color.copy(baseOrig).lerp(targetColor, skin.tintStrength);
            std.metalness = skin.metalness;
            std.roughness = skin.roughness;
            if (std.emissive) {
              std.emissive.copy(emissive);
              std.emissiveIntensity =
                meshIdx % 3 === 0 ? skin.emissiveIntensity * 1.15 : skin.emissiveIntensity * 0.4;
            }
          }
          std.needsUpdate = true;
          meshIdx++;
        }
      });
    };

    tintGroup(entry.fallback);
    tintGroup(entry.gltfGroup);
  }

  private syncCombinedObstacles(): void {
    this.obstacles = [
      ...this.staticObstacles,
      ...this.glooWalls.map((g) => g.logic.obstacleBox),
    ];
  }

  private clearGlooWalls(): void {
    for (const gw of this.glooWalls) {
      this.scene.remove(gw.rig.group);
      disposeGlooWallRig(gw.rig);
    }
    this.glooWalls = [];
    this.syncCombinedObstacles();
  }

  private shatterGlooWall(index: number): void {
    const gw = this.glooWalls[index];
    if (!gw) return;
    // Burst frost-titanium crystal shards
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.2;
      this.spawnParticle(
        gw.logic.x + (Math.random() - 0.5) * 2.2,
        0.5 + Math.random() * 1.5,
        gw.logic.z + (Math.random() - 0.5) * 0.8,
        Math.cos(ang) * spd,
        2.2 + Math.random() * 3.4,
        Math.sin(ang) * spd,
        0.35 + Math.random() * 0.35,
        0.16 + Math.random() * 0.14,
        12,
        0.55,
        0.88,
        1.0,
      );
    }
    this.audio.playGlooWallShatter();
    this.scene.remove(gw.rig.group);
    disposeGlooWallRig(gw.rig);
    this.glooWalls.splice(index, 1);
    this.syncCombinedObstacles();
  }

  public deployGlooWall(): void {
    if (this.phase !== 'playing' || this.hudEditing) return;
    if (this.mode === 'multiplayer' && this.mpRespawning) return;
    if (this.glooWallCharges <= 0 || this.glooWallCooldown > 0) return;

    this.audio.unlockAndPreload();
    const wallLogic = computeGlooWallPlacement({
      id: ++this.glooWallIdCounter,
      playerX: this.player.x,
      playerZ: this.player.z,
      playerYaw: this.player.yaw,
    });
    const rig = buildGlooWallRig(wallLogic, !this.isSoftwareGl);
    this.scene.add(rig.group);
    this.glooWalls.push({ logic: wallLogic, rig });
    // Cap max simultaneous active Gloo Walls at 4 (recycle oldest cleanly)
    if (this.glooWalls.length > 4) {
      this.shatterGlooWall(0);
    }
    this.syncCombinedObstacles();

    this.glooWallCharges = Math.max(0, this.glooWallCharges - 1);
    this.glooWallCooldown = GLOO_WALL_COOLDOWN_SEC;
    this.weaponKickZ = 0.04;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);
    this.audio.playGlooWallDeploy();

    // Ice-mist deployment sparks at ground base
    for (let i = 0; i < 10; i++) {
      this.spawnParticle(
        wallLogic.x + (Math.random() - 0.5) * 2.6,
        0.18,
        wallLogic.z + (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 3.5,
        1.4 + Math.random() * 2.2,
        (Math.random() - 0.5) * 3.5,
        0.28 + Math.random() * 0.25,
        0.14,
        6,
        0.58,
        0.92,
        1.0,
      );
    }
    this.pickupToast = {
      id: ++this.pickupIdCounter,
      type: 'ammo',
      label: `GLOO WALL DEPLOYED (${this.glooWallCharges} LEFT)`,
    };
    this.pickupToastTimer = 1.4;
    this.pushHud(true);
  }

  public activateScorestreak(): void {
    if (this.phase !== 'playing' || this.hudEditing) return;
    if (this.mode === 'multiplayer' && this.mpRespawning) return;
    const res = activateReadyScorestreak(this.scorestreak);
    if (res.activated === 'none') return;

    this.audio.unlockAndPreload();
    this.audio.playScorestreakActivate(res.activated);
    if (res.healAmount > 0) {
      const healRes = applyPlayerHeal(this.playerHp, res.healAmount);
      this.playerHp = healRes.hp;
    }
    if (res.bonusGlooWalls > 0) {
      this.glooWallCharges = Math.min(
        GLOO_WALL_MAX_CHARGES,
        this.glooWallCharges + res.bonusGlooWalls,
      );
    }
    this.killStreakBanner =
      res.activated === 'overdrive'
        ? 'OVERDRIVE SURGE · +35 HP & FAST RELOAD!'
        : 'UAV RADAR SWEEP ONLINE!';
    this.killStreakBannerTimer = 2.6;
    this.pushHud(true);
  }

  public rotateLobbyHero(deltaRadians: number): void {
    this.lobbyHeroRig.targetYaw += deltaRadians;
    if (this.isSoftwareGl && this.phase === 'title' && !this.disposed) {
      this.lobbyHeroRig.currentYaw = this.lobbyHeroRig.targetYaw;
      this.lobbyHeroRig.turntable.rotation.y = this.lobbyHeroRig.currentYaw;
      this.renderer.render(this.scene, this.camera);
    }
  }

  public triggerEmote(rawEmoteId: EmoteId): void {
    const emoteId = sanitizeEmoteId(rawEmoteId);
    if (!emoteId) return;
    const preset = getEmotePreset(emoteId);
    this.audio.unlockAndPreload();
    this.audio.playEmoteSfx(emoteId);

    if (this.phase === 'title') {
      triggerLobbyHeroEmote(this.lobbyHeroRig, emoteId);
      if (this.isSoftwareGl && !this.disposed) {
        animateLobbyHeroRig(this.lobbyHeroRig, this.titleOrbitAngle, 0.14);
        this.renderer.render(this.scene, this.camera);
      }
    } else if (this.phase === 'playing') {
      // Expressive first-person celebration tilt so solo & MP players feel the emote physically
      this.weaponKickRotX = -0.18;
      this.weaponKickRotZ = emoteId === 'hey' ? 0.28 : emoteId === 'clap' ? -0.24 : 0.18;
      if (this.mode === 'multiplayer' && this.mpStatus === 'connected') {
        if (this.offlineBotMode) {
          // Friendly/rival bots wave or clap back in offline bot matches!
          for (const entry of this.remotePlayers.values()) {
            if (entry.state.alive && Math.random() < 0.55) {
              triggerRemoteSoldierEmote(entry.rig, emoteId);
            }
          }
        } else {
          this.mpClient.sendEmote(emoteId);
        }
      }
    }

    this.activeEmote = {
      id: preset.id,
      label: preset.name,
      emoji: preset.emoji,
      accentColor: preset.accentColor,
      senderName: this.mpPlayerName || 'YOU',
      isSelf: true,
      seq: ++this.emoteSeq,
    };
    this.activeEmoteTimer = preset.durationSec;
    this.pushHud(true);
  }

  public releaseInputForOverlay(): void {
    this.clearHeldInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  private getAtmosphereMode(): AtmosphereSceneMode {
    if (this.phase === 'title') return 'title';
    if (this.mode === 'multiplayer') {
      return 'tdm';
    }
    return 'zombie';
  }

  public setMuted(muted: boolean): void {
    this.audio.muted = muted;
  }

  public setAudioMix(mix: Partial<AudioMixSettings>): void {
    this.audio.setMix(mix);
  }

  public setHitFeedback(settings: Partial<HitFeedbackSettings>): void {
    this.audio.setHitFeedback(settings);
  }

  public setHeadshotSound(id: HeadshotSoundId): void {
    this.audio.setHeadshotSound(id);
  }

  public previewHitmarkerSound(id?: HitmarkerSoundId): void {
    this.audio.unlockAndPreload();
    this.audio.playHitmarkerPreview(id);
  }

  public previewHeadshotSound(id?: HeadshotSoundId): void {
    this.audio.unlockAndPreload();
    this.audio.playHeadshotPreview(id);
  }

  public previewAnnouncerVoice(): void {
    this.audio.unlockAndPreload();
    this.audio.playAnnouncerPreview();
  }

  public previewSfxVolume(): void {
    this.audio.unlockAndPreload();
    this.audio.playSfxPreview();
  }

  public previewMusicVolume(): void {
    this.audio.setMusicActive(true);
    this.audio.unlockAndPreload();
  }

  public stopMusicIfNotPlaying(): void {
    if (this.phase !== 'playing') {
      this.audio.setMusicActive(false);
    }
  }

  public getGraphicsMode(): GraphicsModeId {
    return this.graphicsMode;
  }

  /**
   * Switches between Low, Normal, Max, Ultra, and Advanced graphics presets in real time,
   * tuning native anti-blur pixel ratio, shadow map resolution, texture anisotropy, PBR
   * reflections, directional sun/rim lighting, and atmospheric clarity.
   */
  public setGraphicsMode(mode: GraphicsModeId): void {
    const preset = getGraphicsModePreset(mode);
    this.graphicsMode = preset.id;
    this.fpsBooster = createFpsBoosterState(
      window.devicePixelRatio || 1,
      this.isSoftwareGl,
      preset.id,
    );

    this.renderer.setPixelRatio(this.fpsBooster.pixelRatio);
    this.renderer.toneMappingExposure = preset.exposure;
    this.renderer.domElement.style.filter = preset.canvasFilter;

    const enableShadows = !this.isSoftwareGl && preset.shadowsEnabled;
    this.renderer.shadowMap.enabled = enableShadows;

    if (this.arenaLighting) {
      const { sun, hemi, fillLight, fog } = this.arenaLighting;
      sun.intensity = preset.sunIntensity;
      hemi.intensity = preset.hemiIntensity;
      fillLight.intensity = preset.fillIntensity;
      fog.density = preset.fogDensity;

      sun.castShadow = enableShadows;
      const maxTexSize = this.renderer.capabilities.maxTextureSize || 2048;
      const desiredShadowSize = Math.min(preset.shadowMapSize, maxTexSize);
      if (sun.shadow.mapSize.x !== desiredShadowSize || sun.shadow.mapSize.y !== desiredShadowSize) {
        sun.shadow.mapSize.set(desiredShadowSize, desiredShadowSize);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    const maxGpuAniso = Math.max(1, this.renderer.capabilities.getMaxAnisotropy());
    const targetAniso = Math.min(preset.anisotropy, maxGpuAniso);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          const std = m as THREE.MeshStandardMaterial;
          if (std.isMeshStandardMaterial) {
            if (typeof std.userData.baseEnvMapIntensity !== 'number') {
              std.userData.baseEnvMapIntensity =
                typeof std.envMapIntensity === 'number' ? std.envMapIntensity : 1.0;
            }
            std.envMapIntensity = std.userData.baseEnvMapIntensity * preset.envMapMultiplier;
            if (std.map) {
              std.map.anisotropy = targetAniso;
              std.map.minFilter = THREE.LinearMipmapLinearFilter;
              std.map.magFilter = THREE.LinearFilter;
              std.map.needsUpdate = true;
            }
            std.needsUpdate = true;
          }
        }
      }
    });

    if (this.arenaAtmosphere && this.arenaLighting) {
      updateArenaAtmosphere(
        this.arenaAtmosphere,
        this.arenaLighting.fog,
        0.04,
        this.getAtmosphereMode(),
        this.wave,
        this.graphicsMode,
      );
    }

    if (!this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public requestDesktopPointerLock(): void {
    if (this.phase !== 'playing') return;
    try {
      const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown;
      if (maybePromise && typeof (maybePromise as Promise<unknown>).catch === 'function') {
        void (maybePromise as Promise<unknown>).catch(() => {});
      }
    } catch {
      // Ignored on touch devices or restricted iframes
    }
  }

  private syncHandRigVisibility(): void {
    for (const [wid, entry] of this.weaponVisuals.entries()) {
      entry.root.visible = this.activeHandMode === 'weapon' && wid === this.currentWeapon;
    }
    if (this.grenadeHandRig) {
      this.grenadeHandRig.root.visible = this.activeHandMode === 'grenade';
    }
    if (this.knifeHandRig) {
      this.knifeHandRig.root.visible = this.activeHandMode === 'knife';
    }
  }

  public selectWeapon(id: WeaponId): void {
    if (this.activeHandMode === 'weapon' && this.currentWeapon === id) return;
    cancelGrenadeCook(this.grenadeCookState);
    this.wasCookingFireHeld = false;
    this.activeHandMode = 'weapon';
    this.currentWeapon = id;

    const state = this.arsenal[id];
    state.drawTimer = 0.12;
    state.reloadTimer = 0;

    this.syncHandRigVisibility();

    this.weaponKickRotX = -0.22;
    this.settleWeaponReadyPose(id);
    this.audio.playDraw(id);
    this.pushHud(true);
  }

  public selectKnife(toastLabel?: string): void {
    if (this.activeHandMode === 'knife' && !toastLabel) return;
    cancelGrenadeCook(this.grenadeCookState);
    this.wasCookingFireHeld = false;
    this.activeHandMode = 'knife';
    this.knifeCooldownTimer = 0.14;
    this.knifeSlashTimer = 0;
    this.syncHandRigVisibility();
    this.weaponKickRotX = -0.28;
    this.weaponKickRotZ = 0.24;
    this.audio.playKnifeDraw();
    if (toastLabel) {
      this.pickupToast = {
        id: ++this.pickupIdCounter,
        type: 'ammo',
        label: toastLabel,
      };
      this.pickupToastTimer = 2.4;
    }
    this.pushHud(true);
  }

  public equipGrenadeInHand(): void {
    if (this.phase !== 'playing' || this.mpRespawning) return;
    if (this.grenadeCount <= 0) {
      this.audio.playEmpty(this.currentWeapon);
      this.pickupToast = {
        id: ++this.pickupIdCounter,
        type: 'ammo',
        label: 'NO GRENADES LEFT',
      };
      this.pickupToastTimer = 1.6;
      this.pushHud(true);
      return;
    }
    // If already holding V40 Mini in hand, pressing G again pulls pin & throws with 5.0s timer!
    if (this.activeHandMode === 'grenade') {
      if (this.grenadeCookState.cooking) {
        this.releaseCookedGrenade();
      } else {
        this.audio.playGrenadePinPull();
        this.releaseCookedGrenade(GRENADE_FUSE_SECONDS);
      }
      return;
    }
    cancelMedkitHeal(this.medkitState);
    cancelGrenadeCook(this.grenadeCookState);
    this.wasCookingFireHeld = false;
    this.activeHandMode = 'grenade';
    this.syncHandRigVisibility();
    if (this.grenadeHandRig) {
      this.grenadeHandRig.pinRing.visible = true;
      this.grenadeHandRig.lever.rotation.z = -0.34;
    }
    this.weaponKickRotX = -0.2;
    this.audio.playDraw(this.currentWeapon);
    this.pickupToast = {
      id: ++this.pickupIdCounter,
      type: 'ammo',
      label: 'V40 MINI IN HAND · HOLD/CLICK FIRE (5s TIMER)',
    };
    this.pickupToastTimer = 2.2;
    this.pushHud(true);
  }

  public triggerReload(): void {
    if (this.activeHandMode !== 'weapon') {
      this.selectWeapon(this.currentWeapon);
    }
    const state = this.arsenal[this.currentWeapon];
    const cfg = getWeaponConfig(this.currentWeapon);
    if (attemptReload(state, cfg)) {
      this.playWeaponAnim(this.currentWeapon, 'Reload', cfg.reloadDuration > 0 ? 1.15 : 1);
      this.audio.playReload(this.currentWeapon);
      this.advanceTutorial({ reloadedNow: true });
      this.pushHud(true);
    }
  }

  private clearZombies(): void {
    for (const z of this.zombies) {
      this.scene.remove(z.rig.root);
    }
    this.zombies = [];
  }

  private clearPickups(): void {
    for (const p of this.pickups) {
      this.scene.remove(p.group);
    }
    this.pickups = [];
  }

  public startAtWave(waveNum: number): void {
    const safeWave = Number.isFinite(waveNum) ? Math.max(1, Math.floor(waveNum)) : 1;
    this.spawnZombieWave(safeWave);
  }

  private spawnZombieWave(waveNum: number): void {
    this.clearZombies();
    this.wave = waveNum;
    const count = getWaveZombieCount(waveNum);
    this.zombiesTotalInWave = count;
    this.waveBannerTimer = 3.2;
    this.nextWaveDelay = 0;

    for (let i = 0; i < count; i++) {
      const lane = TDM_ZOMBIE_SPAWN_LANES[i % TDM_ZOMBIE_SPAWN_LANES.length];
      const jitterX = (Math.random() - 0.5) * 1.8;
      const jitterZ = (Math.random() - 0.5) * 1.8;
      let sx = lane[0] + jitterX;
      let sz = lane[1] + jitterZ;

      // Ensure jittered spawn stays clear of any TDM crate/wall/container obstacle
      const clearRadius = 0.8;
      for (const box of this.obstacles) {
        const cx = Math.max(box.minX, Math.min(sx, box.maxX));
        const cz = Math.max(box.minZ, Math.min(sz, box.maxZ));
        const ox = sx - cx;
        const oz = sz - cz;
        const dSq = ox * ox + oz * oz;
        if (dSq < clearRadius * clearRadius) {
          sx = lane[0];
          sz = lane[1];
          break;
        }
      }

      const id = `zombie_${++this.zombieIdCounter}`;
      const archetype = pickZombieArchetypeForWave(waveNum, i);
      const logic = createZombieLogic(id, archetype, sx, sz, waveNum);
      logic.yaw = Math.atan2(this.player.x - sx, this.player.z - sz);
      const rig = createZombieRig(id, archetype, this.shadowTexture);
      if (archetype === 'monster' && this.monster001Template) {
        attachMonster001ToRig(rig, this.monster001Template, this.isSoftwareGl);
      }
      animateZombieRig(rig, logic, this.camera.position);
      this.scene.add(rig.root);
      this.zombies.push({ logic, rig });
    }

    if (this.phase === 'playing') {
      this.audio.playWaveStart();
    }
    this.pushHud(true);
  }

  private spawnPickup(type: DropType, x: number, z: number): void {
    const id = ++this.pickupIdCounter;
    const { group, cratePivot, ring } = createPickupVisual(type);
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.pickups.push({ id, type, x, z, age: 0, group, cratePivot, ring });
  }

  private onZombieKilled(z: ZombieInstance): void {
    this.zombieKills += 1;
    this.audio.playZombieDeath();
    this.recordKillStreak(this.headshotMarkerTimer > 0);

    if (this.tutorialState.active) {
      if (this.tutorialTargetRing) {
        this.scene.remove(this.tutorialTargetRing);
        this.tutorialTargetRing = null;
      }
      // Guarantee at least 1 round can be reloaded for Step 4 even if player used knife/grenade
      const wState = this.arsenal[this.currentWeapon];
      if (wState.bullets >= wState.maxBullets && wState.ammo > 0) {
        wState.bullets = Math.max(1, wState.maxBullets - 2);
      }
      this.advanceTutorial({ zombieKilledNow: true });
      this.pushHud(true);
      return;
    }

    // Determine whether this zombie drops an HP Medkit or Ammo Crate
    const ammoRatio = computeArsenalAmmoRatio(this.arsenal);
    const drop = determineZombieDrop(this.playerHp, PLAYER_MAX_HP, ammoRatio, Math.random());
    if (drop) {
      this.spawnPickup(drop, z.logic.x, z.logic.z);
    }

    // Check if all zombies in current wave are eliminated
    const living = this.zombies.filter((item) => !item.logic.dead).length;
    if (living === 0) {
      this.nextWaveDelay = 2.6;
    }
    this.pushHud(true);
  }

  private clearTutorialTargetRing(): void {
    if (this.tutorialTargetRing) {
      this.scene.remove(this.tutorialTargetRing);
      this.tutorialTargetRing = null;
    }
  }

  private spawnTutorialTargetZombie(): void {
    this.clearZombies();
    this.clearTutorialTargetRing();
    this.wave = 0;
    this.zombiesTotalInWave = 1;
    this.waveBannerTimer = 0;
    this.nextWaveDelay = 0;

    // Stand a live target Zombie clearly visible straight ahead (~7.5m in front of player, clear of center barrel)
    const sx = 0;
    const sz = 22.0;
    const id = `zombie_tutorial_${++this.zombieIdCounter}`;
    const logic = createZombieLogic(id, 'walker', sx, sz, 1);
    logic.hp = 90;
    logic.maxHp = 90;
    logic.yaw = Math.atan2(this.player.x - sx, this.player.z - sz);
    const rig = createZombieRig(id, 'walker', this.shadowTexture);
    animateZombieRig(rig, logic, this.camera.position);
    this.scene.add(rig.root);
    this.zombies.push({ logic, rig });

    // Glowing golden tactical target marker ring on floor beneath the practice zombie
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.02, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sx, 0.03, sz);
    this.scene.add(ring);
    this.tutorialTargetRing = ring;
  }

  private advanceTutorial(events: {
    distanceMoved?: number;
    lookRadiansDelta?: number;
    zombieKilledNow?: boolean;
    reloadedNow?: boolean;
    grenadeThrownNow?: boolean;
    knifeSlashedNow?: boolean;
    dt?: number;
  }): void {
    if (!this.tutorialState.active) return;
    const res = stepCombatTutorial(this.tutorialState, events);
    if (res.stepAdvanced) {
      this.audio.playTutorialStepComplete();
      this.pushHud(true);
    }
    if (res.launchWave1Now) {
      this.finishTutorialAndStartWave1();
    }
  }

  private finishTutorialAndStartWave1(): void {
    this.tutorialState.active = false;
    this.clearTutorialTargetRing();
    this.playerHp = PLAYER_MAX_HP;
    this.arsenal = createInitialArsenal();
    this.grenadeCount = INITIAL_GRENADES;
    this.medkitState = createInitialMedkitState();
    this.selectWeapon('mk_23');
    this.spawnBarrels();
    this.spawnZombieWave(1);
    this.pickupToast = {
      id: ++this.pickupIdCounter,
      type: 'hp',
      label: 'WAVE 1 STARTED · GOOD LUCK!',
    };
    this.pickupToastTimer = 2.6;
    this.pushHud(true);
  }

  public startTutorialMode(): void {
    this.mpClient.disconnect();
    this.clearRemotePlayers();
    this.mode = 'solo';
    this.mpSelfId = null;
    this.mpRespawning = false;
    this.mpKillFeed = [];
    this.player = createInitialPlayer();
    this.player.yaw = 0;
    this.player.pitch = 0;
    this.arsenal = createInitialArsenal();
    this.playerHp = PLAYER_MAX_HP;
    this.damageFlash = 0;
    this.grenadeCount = INITIAL_GRENADES;
    this.medkitState = createInitialMedkitState();
    this.zombieKills = 0;
    this.headshots = 0;
    this.pickupToast = null;
    this.pickupToastTimer = 0;
    this.clearPickups();
    this.clearGrenades();
    this.tutorialState = createCombatTutorialState(true);
    this.activeHandMode = 'weapon';
    this.currentWeapon = 'mk_23';
    this.syncHandRigVisibility();
    this.spawnBarrels();
    this.spawnTutorialTargetZombie();
    this.setPhase('playing');
    this.pushHud(true);
  }

  public skipTutorial(): void {
    if (!this.tutorialState.active) return;
    this.finishTutorialAndStartWave1();
  }

  private clearGrenades(): void {
    for (const g of this.activeGrenades) {
      this.scene.remove(g.mesh);
    }
    this.activeGrenades = [];
  }

  private clearRemotePlayers(): void {
    for (const entry of this.remotePlayers.values()) {
      this.scene.remove(entry.rig.root);
      disposeRemoteSoldierRig(entry.rig);
    }
    this.remotePlayers.clear();
  }

  private applyServerDuelState(duel: ServerDuelState | null): void {
    if (!duel) {
      this.duelHud = { ...INITIAL_DUEL_HUD };
      return;
    }
    this.duelHud = {
      ...this.duelHud,
      active: true,
      phase: duel.phase,
      round: duel.round,
      totalRounds: duel.totalRounds,
      winTarget: duel.winTarget,
      cageSecondsLeft: duel.cageSecondsLeft,
      cageOpen: duel.cageOpen,
      redName: duel.redName,
      blueName: duel.blueName,
      redScore: duel.redScore,
      blueScore: duel.blueScore,
      roundHistory: [...duel.roundHistory],
      matchWinnerTeam: duel.matchWinnerTeam,
      matchWinnerName: duel.matchWinnerName,
    };
  }

  private recordKillStreak(headshot: boolean): void {
    const isFirstBlood = !this.firstBloodClaimed;
    this.firstBloodClaimed = true;

    if (this.killStreakTimer > 0) {
      this.killStreakCount += 1;
    } else {
      this.killStreakCount = 1;
    }
    this.killStreakTimer = 5.5;

    const callout = resolveKillAnnouncerCallout({
      isFirstBlood,
      killStreakCount: this.killStreakCount,
      headshot,
    });
    this.killConfirmTimer = 0.85;
    this.killConfirmHeadshot = headshot;
    const streakRes = awardScorestreakKill(this.scorestreak);
    if (this.killStreakCount % 2 === 0 && this.glooWallCharges < GLOO_WALL_MAX_CHARGES) {
      this.glooWallCharges = Math.min(GLOO_WALL_MAX_CHARGES, this.glooWallCharges + 1);
    }
    if (streakRes.unlocked) {
      this.pickupToast = {
        id: ++this.pickupIdCounter,
        type: 'hp',
        label:
          streakRes.unlocked === 'overdrive'
            ? 'OVERDRIVE SURGE READY! [X]'
            : 'UAV RADAR READY! [X]',
      };
      this.pickupToastTimer = 2.6;
    }
    if (callout) {
      this.killStreakBanner = callout.bannerText;
      this.killStreakBannerTimer = callout.durationSec;
      this.audio.playKillAnnouncer(callout.id, callout.spokenText);
    }
  }

  private spawnDamagePopup(worldPoint: THREE.Vector3, amount: number, headshot: boolean): void {
    const projected = worldPoint.clone().project(this.camera);
    if (projected.z > 1) return;
    const rawX = (projected.x * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 3.4;
    const rawY = (-projected.y * 0.5 + 0.5) * 100 - (headshot ? 3.2 : 1.4);
    const xPct = Math.max(10, Math.min(90, Number(rawX.toFixed(1))));
    const yPct = Math.max(12, Math.min(86, Number(rawY.toFixed(1))));
    this.damagePopups = [
      ...this.damagePopups.slice(-11),
      {
        id: ++this.damagePopupSeq,
        amount: Math.max(1, Math.round(amount)),
        headshot,
        xPct,
        yPct,
        ageSec: 0,
        maxAgeSec: headshot ? 0.92 : 0.72,
      },
    ];
  }

  private triggerDirectionalHit(attackerX: number, attackerZ: number): void {
    this.directionalHitAngleDeg = computeDirectionalHitAngleDeg(
      this.player.x,
      this.player.z,
      this.player.yaw,
      attackerX,
      attackerZ,
    );
    this.directionalHitTimer = 1.1;
  }

  private upsertRemotePlayer(player: RemotePlayerState): void {
    const existing = this.remotePlayers.get(player.id);
    if (
      existing &&
      existing.rig.outfitId === player.outfitId &&
      existing.rig.characterId === player.characterId
    ) {
      existing.state = { ...player };
      existing.rig.root.visible = player.alive;
      return;
    }
    if (existing) {
      this.scene.remove(existing.rig.root);
      disposeRemoteSoldierRig(existing.rig);
    }
    const rig = createRemoteSoldierRig(player, this.shadowTexture, this.isSoftwareGl);
    rig.root.visible = player.alive;
    this.scene.add(rig.root);
    this.remotePlayers.set(player.id, { state: { ...player }, rig });
  }

  private removeRemotePlayer(playerId: string): void {
    const existing = this.remotePlayers.get(playerId);
    if (!existing) return;
    this.scene.remove(existing.rig.root);
    disposeRemoteSoldierRig(existing.rig);
    this.remotePlayers.delete(playerId);
  }

  private spawnGrenadeEntity(logic: GrenadeLogicState): void {
    if (this.activeGrenades.some((g) => g.logic.id === logic.id)) return;
    const { group, fuseLed } = createGrenadeMesh();
    group.position.set(logic.x, logic.y, logic.z);
    this.scene.add(group);
    this.activeGrenades.push({ logic, mesh: group, fuseLed });
  }

  public throwGrenade(): void {
    // Equip V40 Mini in hand first; tapping Grenade again while holding throws immediately with 5.0s timer!
    this.equipGrenadeInHand();
  }

  private releaseCookedGrenade(fuseOverride?: number): void {
    if (this.phase !== 'playing' || this.mpRespawning) return;
    if (this.grenadeCount <= 0) {
      cancelGrenadeCook(this.grenadeCookState);
      this.selectWeapon(this.currentWeapon);
      return;
    }

    const fuseLeft =
      typeof fuseOverride === 'number'
        ? fuseOverride
        : this.grenadeCookState.cooking
          ? this.grenadeCookState.fuseRemaining
          : GRENADE_FUSE_SECONDS;

    cancelMedkitHeal(this.medkitState);
    cancelGrenadeCook(this.grenadeCookState);
    this.grenadeCookState.throwAnimTimer = 0.28;
    this.wasCookingFireHeld = false;

    this.grenadeCount = Math.max(0, this.grenadeCount - 1);
    const id = `g_${Date.now()}_${++this.grenadeIdCounter}`;
    const ownerId = this.mode === 'multiplayer' && this.mpSelfId ? this.mpSelfId : 'local';
    const logic = createThrownGrenade(
      id,
      ownerId,
      this.player.x,
      this.player.y + this.player.eyeHeight - 0.12,
      this.player.z,
      this.player.yaw,
      this.player.pitch,
      fuseLeft,
    );
    this.spawnGrenadeEntity(logic);
    this.weaponKickRotX = -0.34;
    this.audio.playDraw(this.currentWeapon);

    if (this.mode === 'multiplayer' && this.mpStatus === 'connected' && !this.offlineBotMode) {
      this.mpClient.sendGrenadeThrow({
        grenadeId: logic.id,
        x: logic.x,
        y: logic.y,
        z: logic.z,
        vx: logic.vx,
        vy: logic.vy,
        vz: logic.vz,
        fuseRemaining: logic.fuseRemaining,
      });
    }

    this.advanceTutorial({ grenadeThrownNow: true });

    // Restore pin visual if another grenade remains; otherwise return cleanly to firearm or knife
    if (this.grenadeCount <= 0) {
      if (shouldAutoSwitchToKnife(this.arsenal, this.currentWeapon, false)) {
        this.selectKnife();
      } else {
        this.selectWeapon(this.currentWeapon);
      }
    } else if (this.grenadeHandRig) {
      this.grenadeHandRig.pinRing.visible = true;
      this.grenadeHandRig.lever.rotation.z = -0.34;
    }

    this.pushHud(true);
  }

  private detonateCookedInHand(): void {
    if (this.grenadeCount <= 0) return;
    this.grenadeCount = Math.max(0, this.grenadeCount - 1);
    const id = `g_self_${Date.now()}_${++this.grenadeIdCounter}`;
    const ownerId = this.mode === 'multiplayer' && this.mpSelfId ? this.mpSelfId : 'local';
    const dummy = createGrenadeMesh();
    const logic: GrenadeLogicState = {
      id,
      ownerId,
      x: this.player.x,
      y: this.player.y + 1.2,
      z: this.player.z,
      vx: 0,
      vy: 0,
      vz: 0,
      fuseRemaining: 0,
      exploded: true,
    };
    this.detonateGrenade({ logic, mesh: dummy.group, fuseLed: dummy.fuseLed });
    // Self-blast damage when holding past 5.0s
    const dmgRes = applyPlayerDamage(this.playerHp, 55);
    this.playerHp = dmgRes.hp;
    this.damageFlash = 1.0;
    this.cameraTrauma = 1.0;
    this.audio.playPlayerHurt();
    if (dmgRes.dead && this.mode === 'solo' && !this.tutorialState.active) {
      this.setPhase('gameover');
      return;
    }
    if (this.grenadeCount <= 0) {
      this.selectWeapon(this.currentWeapon);
    }
    this.pushHud(true);
  }

  public useMedkit(): void {
    if (this.phase !== 'playing' || this.mpRespawning) return;
    if (startMedkitHeal(this.medkitState, this.playerHp, PLAYER_MAX_HP)) {
      this.audio.playPickup('hp');
      this.pushHud(true);
    } else if (this.medkitState.count > 0 && this.playerHp >= PLAYER_MAX_HP) {
      this.pickupToast = {
        id: ++this.pickupIdCounter,
        type: 'hp',
        label: 'HP ALREADY FULL',
      };
      this.pickupToastTimer = 1.4;
      this.pushHud(true);
    }
  }

  public toggleCameraView(): void {
    this.setCameraView(this.cameraView === 'fpp' ? 'tpp' : 'fpp');
  }

  public setCameraView(view: CameraViewMode): void {
    this.cameraView = view;
    document.body.dataset.cameraView = view;
    if (view === 'tpp' && this.phase === 'playing') {
      this.ensureLocalTppRig();
    } else if (this.localTppRig) {
      this.localTppRig.root.visible = false;
    }
    this.pushHud(true);
  }

  public setInteractHeld(held: boolean): void {
    this.hudHoldInteract = held;
  }

  private ensureLocalTppRig(): RemoteSoldierRig {
    const key = `${this.mpCharacterId}:${this.mpOutfitId}`;
    if (this.localTppRig && this.localTppCharacterKey === key) {
      return this.localTppRig;
    }
    if (this.localTppRig) {
      this.scene.remove(this.localTppRig.root);
      disposeRemoteSoldierRig(this.localTppRig);
    }
    const selfState: RemotePlayerState = {
      id: 'local_tpp_self',
      name: this.mpPlayerName || 'OPERATIVE',
      team: this.mpTeam,
      characterId: this.mpCharacterId,
      outfitId: this.mpOutfitId,
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yaw: this.player.yaw,
      pitch: this.player.pitch,
      crouch: false,
      weaponId: this.currentWeapon,
      hp: this.playerHp,
      maxHp: PLAYER_MAX_HP,
      alive: true,
      kills: this.zombieKills,
      deaths: 0,
    };
    const rig = createRemoteSoldierRig(selfState, this.shadowTexture, this.isSoftwareGl);
    rig.nameSprite.visible = false;
    rig.emoteSprite.visible = false;
    this.scene.add(rig.root);
    this.localTppRig = rig;
    this.localTppCharacterKey = key;
    return rig;
  }

  private setActiveArena(arena: 'tdm' | 'foundry' | 'desert_camp'): void {
    if (this.activeArena === arena) return;
    this.activeArena = arena;
    const isFoundry = arena === 'foundry';
    const isDesert = arena === 'desert_camp';
    this.tdmArenaRoot.visible = arena === 'tdm';
    this.foundryArena.group.visible = isFoundry;
    this.desertCampArena.group.visible = isDesert;
    this.staticObstacles = isDesert
      ? this.desertCampArena.obstacles
      : isFoundry
        ? this.foundryArena.obstacles
        : this.tdmStaticObstacles;
    this.arenaShootables = isDesert
      ? this.desertCampArena.collidableMeshes
      : isFoundry
        ? this.foundryArena.collidableMeshes
        : this.tdmShootables;
    this.syncCombinedObstacles();

    // Arena-specific daylight/industrial/desert atmosphere lighting
    if (this.arenaLighting) {
      if (isDesert) {
        this.arenaLighting.hemi.intensity = 1.22;
        this.arenaLighting.sun.intensity = 2.95;
        this.arenaLighting.fog.color.setHex(0xe8d5b8);
      } else if (isFoundry) {
        this.arenaLighting.hemi.intensity = 1.24;
        this.arenaLighting.sun.intensity = 2.4;
        this.arenaLighting.fog.color.setHex(0xc8d4e0);
      } else {
        this.arenaLighting.hemi.intensity = 1.12;
        this.arenaLighting.sun.intensity = 2.75;
        this.arenaLighting.fog.color.setHex(0xd8e2ec);
      }
    }
  }

  public startSoloMode(): void {
    this.setActiveArena('tdm');
    this.bombState = createInitialBombState(false);
    this.mpClient.disconnect();
    this.clearRemotePlayers();
    this.mode = 'solo';
    this.mpSelfId = null;
    this.mpRespawning = false;
    this.mpKillFeed = [];
    this.resetSession();
    this.setPhase('playing');
  }

  public joinMultiplayerRoom(
    roomCode: string,
    playerName: string,
    options?: {
      roomType?: RoomType;
      characterId?: LobbyCharacterId;
      outfitId?: OutfitId;
      weaponId?: WeaponId;
    },
  ): void {
    this.setActiveArena('tdm');
    this.bombState = createInitialBombState(false);
    const resolvedType: RoomType =
      options?.roomType ?? (roomCode.toUpperCase().startsWith('DUEL-') ? 'duel_1v1' : 'tdm');
    this.offlineBotMode = null;
    this.offlineBotMeta.clear();
    this.offlineDuelCageTimer = 0;
    this.offlineDuelBreakTimer = 0;
    this.offlinePlayerRespawnTimer = 0;
    this.mode = 'multiplayer';
    this.mpRoomCode = roomCode;
    this.mpRoomType = resolvedType;
    this.mpPlayerName = playerName;
    if (options?.characterId) this.mpCharacterId = options.characterId;
    if (options?.outfitId) this.mpOutfitId = options.outfitId;
    this.mpRedScore = 0;
    this.mpBlueScore = 0;
    this.mpRespawning = false;
    this.mpRespawnTimer = 0;
    this.mpKilledByName = null;
    this.mpKillFeed = [];
    this.mpChatMessages = [];
    this.duelHud =
      resolvedType === 'duel_1v1'
        ? { ...INITIAL_DUEL_HUD, active: true, phase: 'waiting', cageOpen: false }
        : { ...INITIAL_DUEL_HUD };
    this.tdmVictoryHud = { ...INITIAL_TDM_VICTORY };
    this.zombieKills = 0;
    this.headshots = 0;
    this.firstBloodClaimed = false;
    this.killStreakCount = 0;
    this.killStreakBanner = null;
    this.killStreakBannerTimer = 0;
    this.clearZombies();
    this.clearPickups();
    this.clearGrenades();
    this.clearRemotePlayers();
    this.player = createInitialPlayer();
    this.arsenal = createInitialArsenal();
    this.playerHp = PLAYER_MAX_HP;
    this.grenadeCount = INITIAL_GRENADES;
    this.medkitState = createInitialMedkitState();
    this.spawnBarrels();
    this.mpClient.connect(roomCode, playerName, {
      roomType: resolvedType,
      characterId: this.mpCharacterId,
      outfitId: this.mpOutfitId,
      weaponId: options?.weaponId ?? this.currentWeapon,
    });
    this.setPhase('playing');
  }

  /**
   * Launches a 100% OFFLINE Bot match (1v1 Red Cage First-to-5, 2v2 Squad Bots, or 4v4 Warehouse Bots).
   * Zero server or internet connection required!
   */
  public startOfflineBotMatch(
    botMode: BotMatchMode,
    playerName: string,
    options?: {
      characterId?: LobbyCharacterId;
      outfitId?: OutfitId;
      weaponId?: WeaponId;
    },
  ): void {
    const cfg = getBotMatchConfig(botMode);
    this.setActiveArena(
      botMode === 'openstrike_foundry'
        ? 'foundry'
        : botMode === 'opensf_desert_camp'
          ? 'desert_camp'
          : 'tdm',
    );
    this.bombState = createInitialBombState(botMode === 'opensf_desert_camp');
    this.bombBeepAccum = 0;
    this.mpClient.disconnect();
    this.clearZombies();
    this.clearPickups();
    this.clearGrenades();
    this.clearRemotePlayers();
    this.offlineBotMeta.clear();
    this.offlineDuelCageTimer = 0;
    this.offlineDuelBreakTimer = 0;
    this.offlinePlayerRespawnTimer = 0;

    this.offlineBotMode = botMode;
    this.mode = 'multiplayer';
    this.mpStatus = 'connected';
    this.mpError = null;
    this.mpSelfId = 'local_player';
    this.mpTeam = 'red';
    this.mpRoomCode = cfg.roomCode;
    this.mpRoomType = cfg.roomType;
    this.mpPlayerName = playerName || 'Operative';
    if (options?.characterId) this.mpCharacterId = options.characterId;
    if (options?.outfitId) this.mpOutfitId = options.outfitId;

    this.mpRedScore = 0;
    this.mpBlueScore = 0;
    this.mpRespawning = false;
    this.mpRespawnTimer = 0;
    this.mpKilledByName = null;
    this.mpKillFeed = [];
    this.mpChatMessages = [];
    this.tdmVictoryHud = { ...INITIAL_TDM_VICTORY, targetScore: cfg.winTarget };
    this.zombieKills = 0;
    this.headshots = 0;
    this.firstBloodClaimed = false;
    this.killStreakCount = 0;
    this.killStreakBanner = null;
    this.killStreakBannerTimer = 0;

    this.player = createInitialPlayer();
    this.arsenal = createInitialArsenal();
    this.playerHp = PLAYER_MAX_HP;
    this.damageFlash = 0;
    this.grenadeCount = INITIAL_GRENADES;
    this.medkitState = createInitialMedkitState();
    this.activeHandMode = 'weapon';
    if (botMode === 'openstrike_foundry') {
      this.currentWeapon = 'lr9_marksman';
    } else if (options?.weaponId) {
      this.currentWeapon = options.weaponId;
    }
    this.syncHandRigVisibility();
    this.spawnBarrels();

    // Spawn all allied & enemy 3D bot soldiers using the exact Lobby Character/Outfit rigs
    const roster = createBotSquadRoster(botMode);
    for (const bot of roster) {
      const state: RemotePlayerState = {
        id: bot.id,
        name: bot.name,
        team: bot.team,
        characterId: bot.characterId,
        outfitId: bot.outfitId,
        x: bot.spawnX,
        y: 0,
        z: bot.spawnZ,
        yaw: bot.spawnYaw,
        pitch: 0,
        crouch: false,
        weaponId: bot.weaponId,
        hp: PLAYER_MAX_HP,
        maxHp: PLAYER_MAX_HP,
        alive: true,
        kills: 0,
        deaths: 0,
      };
      this.upsertRemotePlayer(state);
      this.offlineBotMeta.set(bot.id, {
        spawnIndex: bot.spawnIndex,
        aggression: bot.aggression,
        strafeDir: Math.random() < 0.5 ? -1 : 1,
        strafeTimer: 1.2 + Math.random() * 1.4,
        fireCooldown: 0.65 + Math.random() * 0.6,
        respawnTimer: 0,
        kills: 0,
      });
    }

    if (botMode === 'bot_1v1') {
      const rivalName = roster[0]?.name ?? 'VIKRAM_BOT';
      this.duelHud = {
        ...INITIAL_DUEL_HUD,
        active: true,
        phase: 'cage_countdown',
        round: 1,
        totalRounds: DUEL_TOTAL_ROUNDS,
        winTarget: DUEL_WIN_TARGET,
        cageSecondsLeft: DUEL_CAGE_SECONDS,
        cageOpen: false,
        redName: this.mpPlayerName,
        blueName: rivalName,
        redScore: 0,
        blueScore: 0,
        roundHistory: [],
      };
      this.startOfflineDuelRound(1);
    } else {
      this.duelHud = { ...INITIAL_DUEL_HUD };
      const playerSpawn = getOfflineBotSpawn('red', 0, false);
      this.player.x = playerSpawn.x;
      this.player.y = 0;
      this.player.z = playerSpawn.z;
      this.player.yaw = playerSpawn.yaw;
      this.player.pitch = 0;
      this.player.vx = 0;
      this.player.vz = 0;
    }

    this.setPhase('playing');
    this.pushHud(true);
  }

  private startOfflineDuelRound(roundNum: number): void {
    this.offlineDuelCageTimer = DUEL_CAGE_SECONDS;
    this.offlineDuelBreakTimer = 0;
    this.mpRespawning = false;
    this.mpRespawnTimer = 0;
    this.mpKilledByName = null;
    this.clearGrenades();
    cancelGrenadeCook(this.grenadeCookState);
    cancelMedkitHeal(this.medkitState);

    // Teleport player inside Red Cage & restore full combat readiness
    this.player.x = DUEL_RED_SPAWN.x;
    this.player.y = 0;
    this.player.z = DUEL_RED_SPAWN.z;
    this.player.yaw = DUEL_RED_SPAWN.yaw;
    this.player.pitch = 0;
    this.player.vx = 0;
    this.player.vz = 0;
    this.playerHp = PLAYER_MAX_HP;
    this.damageFlash = 0;
    this.arsenal = createInitialArsenal();
    this.grenadeCount = INITIAL_GRENADES;
    this.medkitState = createInitialMedkitState();
    this.activeHandMode = 'weapon';
    this.syncHandRigVisibility();

    // Teleport enemy bot inside Blue Red Cage & restore full HP
    for (const [botId, entry] of this.remotePlayers.entries()) {
      entry.state.x = DUEL_BLUE_SPAWN.x;
      entry.state.y = 0;
      entry.state.z = DUEL_BLUE_SPAWN.z;
      entry.state.yaw = DUEL_BLUE_SPAWN.yaw;
      entry.state.hp = PLAYER_MAX_HP;
      entry.state.alive = true;
      entry.rig.root.visible = true;
      entry.rig.root.position.set(DUEL_BLUE_SPAWN.x, 0, DUEL_BLUE_SPAWN.z);
      const meta = this.offlineBotMeta.get(botId);
      if (meta) {
        meta.fireCooldown = 0.7;
        meta.respawnTimer = 0;
      }
    }

    this.duelHud = {
      ...this.duelHud,
      active: true,
      phase: 'cage_countdown',
      round: roundNum,
      cageSecondsLeft: DUEL_CAGE_SECONDS,
      cageOpen: false,
      redScore: this.mpRedScore,
      blueScore: this.mpBlueScore,
      fightBannerTimer: 0,
    };
    this.pushHud(true);
  }

  private resolveOfflineDuelRound(
    winnerTeam: TeamId,
    winnerName: string,
    loserName: string,
    weaponLabel: string,
    headshot: boolean,
  ): void {
    const outcome = evaluateDuelRoundOutcome({
      redScore: this.mpRedScore,
      blueScore: this.mpBlueScore,
      winnerTeam,
      currentRound: this.duelHud.round,
      totalRounds: DUEL_TOTAL_ROUNDS,
      winTarget: DUEL_WIN_TARGET,
    });

    this.mpRedScore = outcome.nextRedScore;
    this.mpBlueScore = outcome.nextBlueScore;
    const nextHistory = [...this.duelHud.roundHistory, winnerTeam];
    const matchWinnerName =
      outcome.matchWinnerTeam === 'red'
        ? this.duelHud.redName
        : outcome.matchWinnerTeam === 'blue'
          ? this.duelHud.blueName
          : null;

    this.duelHud = {
      ...this.duelHud,
      phase: outcome.isMatchOver ? 'match_end' : 'round_end',
      redScore: this.mpRedScore,
      blueScore: this.mpBlueScore,
      roundHistory: nextHistory,
      lastRoundWinnerName: winnerName,
      lastRoundWinnerTeam: winnerTeam,
      lastRoundLoserName: loserName,
      lastRoundWeapon: weaponLabel,
      lastRoundHeadshot: headshot,
      matchWinnerTeam: outcome.matchWinnerTeam,
      matchWinnerName,
      fightBannerTimer: 0,
    };

    if (outcome.isMatchOver) {
      this.offlineDuelBreakTimer = 0;
      this.releaseInputForOverlay();
      this.audio.playMatchVictory(outcome.matchWinnerTeam === 'red');
    } else {
      // Show animated 1-0 / 4-1 scoreboard briefly, then auto-start the next round inside Red Cages!
      this.audio.playRoundBanner(winnerTeam === 'red');
      this.offlineDuelBreakTimer = 3.1;
    }

    this.pushHud(true);
  }

  private finishOfflineTdmMatch(winnerTeam: TeamId): void {
    if (!this.offlineBotMode) return;
    const cfg = getBotMatchConfig(this.offlineBotMode);
    let mvpName = this.mpPlayerName;
    let mvpKills = this.zombieKills;
    let mvpTeam: TeamId = 'red';

    for (const [botId, entry] of this.remotePlayers.entries()) {
      const k = this.offlineBotMeta.get(botId)?.kills ?? 0;
      if (k > mvpKills) {
        mvpKills = k;
        mvpName = entry.state.name;
        mvpTeam = entry.state.team;
      }
    }

    this.tdmVictoryHud = {
      active: true,
      winnerTeam,
      redScore: this.mpRedScore,
      blueScore: this.mpBlueScore,
      targetScore: cfg.winTarget,
      mvpName,
      mvpKills,
      mvpTeam,
    };
    this.releaseInputForOverlay();
    this.audio.playMatchVictory(winnerTeam === 'red');
    this.pushHud(true);
  }

  private pushOfflineKillFeed(
    attackerName: string,
    attackerTeam: TeamId,
    victimName: string,
    victimTeam: TeamId,
    weapon: string,
    headshot: boolean,
  ): void {
    const now = performance.now();
    const combined: KillFeedEntry[] = [
      {
        id: ++this.mpKillFeedIdCounter,
        attackerName,
        attackerTeam,
        victimName,
        victimTeam,
        weapon,
        headshot,
        timestamp: now,
      },
      ...this.mpKillFeed,
    ];
    this.mpKillFeed = reconcileKillFeedItems(combined, now).items;
  }

  private applyOfflineDamage(
    attackerId: string,
    victimId: string,
    damage: number,
    weaponLabel: string,
    headshot: boolean,
  ): void {
    if (!this.offlineBotMode || damage <= 0) return;
    if (this.offlineBotMode === 'bot_1v1' && this.duelHud.phase !== 'fighting') return;
    if (this.offlineBotMode !== 'bot_1v1' && this.tdmVictoryHud.active) return;

    const attackerIsPlayer = attackerId === 'local_player';
    const attackerBot = attackerIsPlayer ? null : this.remotePlayers.get(attackerId);
    const attackerName = attackerIsPlayer
      ? this.mpPlayerName
      : attackerBot?.state.name ?? 'BOT';
    const attackerTeam: TeamId = attackerIsPlayer
      ? 'red'
      : attackerBot?.state.team ?? 'blue';

    // Victim = Local Player
    if (victimId === 'local_player') {
      if (this.mpRespawning || this.playerHp <= 0) return;
      const dmgRes = applyPlayerDamage(this.playerHp, damage);
      this.playerHp = dmgRes.hp;
      this.damageFlash = Math.min(1, this.damageFlash + 0.45);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.28);
      if (attackerBot) {
        this.triggerDirectionalHit(attackerBot.state.x, attackerBot.state.z);
      }
      this.audio.playPlayerHurt();

      if (dmgRes.dead) {
        this.pushOfflineKillFeed(attackerName, attackerTeam, this.mpPlayerName, 'red', weaponLabel, headshot);
        this.mpKilledByName = attackerName;
        this.killStreakCount = 0;
        cancelMedkitHeal(this.medkitState);
        if (attackerBot) {
          const meta = this.offlineBotMeta.get(attackerId);
          if (meta) meta.kills += 1;
        }
        if (this.offlineBotMode === 'bot_1v1') {
          this.mpRespawning = true;
          this.resolveOfflineDuelRound('blue', attackerName, this.mpPlayerName, weaponLabel, headshot);
        } else {
          const cfg = getBotMatchConfig(this.offlineBotMode);
          this.mpBlueScore += 1;
          this.mpRespawning = true;
          this.offlinePlayerRespawnTimer = cfg.respawnDelaySec;
          if (this.mpBlueScore >= cfg.winTarget) {
            this.finishOfflineTdmMatch('blue');
          }
        }
      }
      this.pushHud(true);
      return;
    }

    // Victim = Offline Bot
    const victimEntry = this.remotePlayers.get(victimId);
    if (!victimEntry || !victimEntry.state.alive) return;
    if (victimEntry.state.team === attackerTeam && attackerId !== victimId) return;

    victimEntry.state.hp = Math.max(0, Math.round(victimEntry.state.hp - damage));
    if (victimEntry.state.hp <= 0) {
      victimEntry.state.alive = false;
      victimEntry.rig.root.visible = false;
      const winnerTeam: TeamId =
        attackerId !== victimId
          ? attackerTeam
          : victimEntry.state.team === 'red'
            ? 'blue'
            : 'red';
      const killerName = attackerId !== victimId ? attackerName : this.mpPlayerName;

      if (attackerIsPlayer && victimEntry.state.team !== 'red') {
        this.zombieKills += 1;
        if (headshot) this.headshots += 1;
        this.audio.playZombieDeath();
        this.recordKillStreak(headshot);
      } else if (attackerBot && attackerId !== victimId) {
        const meta = this.offlineBotMeta.get(attackerId);
        if (meta) meta.kills += 1;
      }

      this.pushOfflineKillFeed(
        killerName,
        winnerTeam,
        victimEntry.state.name,
        victimEntry.state.team,
        weaponLabel,
        headshot,
      );

      if (this.offlineBotMode === 'bot_1v1') {
        this.resolveOfflineDuelRound(
          winnerTeam,
          killerName,
          victimEntry.state.name,
          weaponLabel,
          headshot,
        );
      } else {
        const cfg = getBotMatchConfig(this.offlineBotMode);
        if (winnerTeam === 'red') this.mpRedScore += 1;
        else this.mpBlueScore += 1;
        const victimMeta = this.offlineBotMeta.get(victimId);
        if (victimMeta) {
          victimMeta.respawnTimer = cfg.respawnDelaySec;
        }
        if (this.mpRedScore >= cfg.winTarget) {
          this.finishOfflineTdmMatch('red');
        } else if (this.mpBlueScore >= cfg.winTarget) {
          this.finishOfflineTdmMatch('blue');
        }
      }
      this.pushHud(true);
    }
  }

  private hasOfflineBotLineOfSight(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): boolean {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    if (Math.hypot(dx, dz) < 1.2) return true;
    // Fast 2D slab segment-vs-AABB intersection against every tall solid warehouse obstacle
    for (const box of this.obstacles) {
      let tmin = 0;
      let tmax = 1;
      if (Math.abs(dx) < 1e-6) {
        if (fromX < box.minX || fromX > box.maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (box.minX - fromX) * inv;
        let t2 = (box.maxX - fromX) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(dz) < 1e-6) {
        if (fromZ < box.minZ || fromZ > box.maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (box.minZ - fromZ) * inv;
        let t2 = (box.maxZ - fromZ) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (tmax > 0.02 && tmin < 0.98) {
        return false;
      }
    }
    return true;
  }

  private resolveOfflineBotPosition(x: number, z: number): { x: number; z: number } {
    const limitX = 22.8;
    const limitZ = 22.8;
    let rx = Math.max(-limitX, Math.min(limitX, x));
    let rz = Math.max(-limitZ, Math.min(limitZ, z));
    const radius = 0.58;
    for (const box of this.obstacles) {
      const minX = box.minX - radius;
      const maxX = box.maxX + radius;
      const minZ = box.minZ - radius;
      const maxZ = box.maxZ + radius;
      if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
        const pushLeft = rx - minX;
        const pushRight = maxX - rx;
        const pushBack = rz - minZ;
        const pushFront = maxZ - rz;
        const minPush = Math.min(pushLeft, pushRight, pushBack, pushFront);
        if (minPush === pushLeft) rx = minX;
        else if (minPush === pushRight) rx = maxX;
        else if (minPush === pushBack) rz = minZ;
        else rz = maxZ;
      }
    }
    return { x: rx, z: rz };
  }

  private stepOfflineBots(dt: number, timerDt = dt): void {
    if (!this.offlineBotMode) return;
    const cfg = getBotMatchConfig(this.offlineBotMode);

    // 1. Offline 1v1 Red Cage Round Timers (5s cage lock -> FIGHT! -> 3.1s score banner -> auto next round!)
    if (this.offlineBotMode === 'bot_1v1') {
      if (this.duelHud.phase === 'cage_countdown') {
        this.offlineDuelCageTimer = Math.max(0, this.offlineDuelCageTimer - timerDt);
        const nextSec = Math.ceil(this.offlineDuelCageTimer);
        if (nextSec !== this.duelHud.cageSecondsLeft && nextSec > 0) {
          this.duelHud = { ...this.duelHud, cageSecondsLeft: nextSec };
          this.audio.playCageTick(nextSec);
          this.pushHud(true);
        }
        if (this.offlineDuelCageTimer <= 0) {
          this.duelHud = {
            ...this.duelHud,
            phase: 'fighting',
            cageSecondsLeft: 0,
            cageOpen: true,
            fightBannerTimer: 1.6,
          };
          this.audio.playCageOpen();
          this.pushHud(true);
        }
      } else if (this.duelHud.phase === 'round_end' && this.offlineDuelBreakTimer > 0) {
        this.offlineDuelBreakTimer = Math.max(0, this.offlineDuelBreakTimer - timerDt);
        if (this.offlineDuelBreakTimer <= 0) {
          this.startOfflineDuelRound(this.duelHud.round + 1);
          return;
        }
      }
    } else {
      // 2. Offline 2v2 / 4v4 Player & Bot Respawn Timers
      if (this.tdmVictoryHud.active) return;

      if (this.mpRespawning) {
        this.offlinePlayerRespawnTimer = Math.max(0, this.offlinePlayerRespawnTimer - timerDt);
        if (this.offlinePlayerRespawnTimer <= 0) {
          const sp = getOfflineBotSpawn('red', 0, false);
          this.player.x = sp.x;
          this.player.y = 0;
          this.player.z = sp.z;
          this.player.yaw = sp.yaw;
          this.player.pitch = 0;
          this.player.vx = 0;
          this.player.vz = 0;
          this.playerHp = PLAYER_MAX_HP;
          this.arsenal = createInitialArsenal();
          this.grenadeCount = INITIAL_GRENADES;
          this.mpRespawning = false;
          this.mpRespawnTimer = 0;
          this.mpKilledByName = null;
          this.pushHud(true);
        }
      }

      for (const [botId, entry] of this.remotePlayers.entries()) {
        const meta = this.offlineBotMeta.get(botId);
        if (!entry.state.alive && meta) {
          meta.respawnTimer = Math.max(0, meta.respawnTimer - timerDt);
          if (meta.respawnTimer <= 0) {
            const sp = getOfflineBotSpawn(entry.state.team, meta.spawnIndex, false);
            entry.state.x = sp.x;
            entry.state.y = 0;
            entry.state.z = sp.z;
            entry.state.yaw = sp.yaw;
            entry.state.hp = PLAYER_MAX_HP;
            entry.state.alive = true;
            entry.rig.root.visible = true;
            entry.rig.root.position.set(sp.x, 0, sp.z);
            meta.fireCooldown = 0.65;
          }
        }
      }
    }

    if (this.offlineBotMode === 'bot_1v1' && (this.duelHud.phase === 'round_end' || this.duelHud.phase === 'match_end')) {
      return;
    }

    const lockedInCage = this.offlineBotMode === 'bot_1v1' && !this.duelHud.cageOpen;

    // 3. Build combatant list (local player + all bots)
    const targets: BotCombatantSnapshot[] = [
      {
        id: 'local_player',
        team: 'red',
        x: this.player.x,
        z: this.player.z,
        alive: !this.mpRespawning && this.playerHp > 0,
      },
    ];
    for (const [botId, entry] of this.remotePlayers.entries()) {
      targets.push({
        id: botId,
        team: entry.state.team,
        x: entry.state.x,
        z: entry.state.z,
        alive: entry.state.alive,
      });
    }

    // 4. Tick every living Bot's tactical AI movement, separation & combat!
    for (const [botId, entry] of this.remotePlayers.entries()) {
      if (!entry.state.alive) continue;
      const meta = this.offlineBotMeta.get(botId);
      if (!meta) continue;

      meta.strafeTimer -= dt;
      if (meta.strafeTimer <= 0) {
        meta.strafeDir *= -1;
        meta.strafeTimer = 1.1 + Math.random() * 1.5;
      }

      // Preview nearest enemy to evaluate real obstacle LOS before firing
      let previewTarget: BotCombatantSnapshot | null = null;
      let previewDist = Number.POSITIVE_INFINITY;
      for (const t of targets) {
        if (!t.alive || t.id === botId || t.team === entry.state.team) continue;
        const d = Math.hypot(t.x - entry.state.x, t.z - entry.state.z);
        if (d < previewDist) {
          previewDist = d;
          previewTarget = t;
        }
      }

      const hasLos =
        previewTarget !== null &&
        this.hasOfflineBotLineOfSight(entry.state.x, entry.state.z, previewTarget.x, previewTarget.z);

      const decision = stepBotTacticalDecision({
        bot: {
          id: botId,
          team: entry.state.team,
          x: entry.state.x,
          z: entry.state.z,
          yaw: entry.state.yaw,
          strafeDir: meta.strafeDir,
          aggression: meta.aggression,
          fireCooldown: meta.fireCooldown,
          weaponId: entry.state.weaponId,
        },
        targets,
        lockedInCage,
        dt,
        hasLineOfSight: hasLos,
        randomRoll: Math.random(),
      });

      meta.fireCooldown = decision.nextFireCooldown;
      entry.state.crouch = decision.crouch;

      // Smooth yaw tracking toward target
      let dyaw = decision.desiredYaw - entry.state.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      entry.state.yaw += dyaw * Math.min(1, dt * 8.5);

      // Move bot + keep peer bots separated so squads fan out naturally
      if (!lockedInCage) {
        let sepX = 0;
        let sepZ = 0;
        for (const [otherId, other] of this.remotePlayers.entries()) {
          if (otherId === botId || !other.state.alive) continue;
          const dx = entry.state.x - other.state.x;
          const dz = entry.state.z - other.state.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.001 && d < 2.2) {
            const push = (2.2 - d) * 2.5;
            sepX += (dx / d) * push;
            sepZ += (dz / d) * push;
          }
        }
        const nextX = entry.state.x + (decision.moveVx + sepX) * dt;
        const nextZ = entry.state.z + (decision.moveVz + sepZ) * dt;
        const resolved = this.resolveOfflineBotPosition(nextX, nextZ);
        entry.state.x = resolved.x;
        entry.state.z = resolved.z;
      } else {
        const clamped = clampPlayerInsideRedCage(entry.state.x, entry.state.z, entry.state.team);
        entry.state.x = clamped.x;
        entry.state.z = clamped.z;
      }

      // Execute tactical gunfire (tracer + muzzle flash + authoritative local damage)
      if (decision.shouldFire && decision.targetId && previewTarget) {
        entry.rig.muzzleTimer = 0.085;
        const jitterX = decision.hitConfirmed ? 0 : (Math.random() - 0.5) * 1.4;
        const jitterY = decision.hitConfirmed ? (decision.isHeadshot ? 1.55 : 1.15) : 1.0 + Math.random() * 0.9;
        const jitterZ = decision.hitConfirmed ? 0 : (Math.random() - 0.5) * 1.4;
        this.spawnTracer(
          new THREE.Vector3(entry.state.x, 1.35, entry.state.z),
          new THREE.Vector3(previewTarget.x + jitterX, jitterY, previewTarget.z + jitterZ),
        );
        const distToPlayer = Math.hypot(entry.state.x - this.player.x, entry.state.z - this.player.z);
        if (distToPlayer < 26) {
          this.audio.playShoot(entry.state.weaponId);
        }
        if (decision.hitConfirmed && decision.damage > 0) {
          const weaponLabel = getWeaponConfig(entry.state.weaponId).label;
          this.applyOfflineDamage(
            botId,
            decision.targetId,
            decision.damage,
            weaponLabel,
            decision.isHeadshot,
          );
          // Stop loop early if this kill just ended the round or match!
          if (
            (cfg.roomType === 'duel_1v1' && this.duelHud.phase !== 'fighting') ||
            (cfg.roomType === 'tdm' && this.tdmVictoryHud.active)
          ) {
            return;
          }
        }
      }
    }
  }

  public requestDuelRematch(): void {
    if (this.offlineBotMode === 'bot_1v1') {
      this.startOfflineBotMatch('bot_1v1', this.mpPlayerName, {
        characterId: this.mpCharacterId,
        outfitId: this.mpOutfitId,
        weaponId: this.currentWeapon,
      });
      return;
    }
    if (this.mode === 'multiplayer' && this.mpRoomType === 'duel_1v1') {
      this.mpClient.sendDuelRematch();
    }
  }

  public requestTdmRematch(): void {
    if (
      this.offlineBotMode === 'bot_2v2' ||
      this.offlineBotMode === 'bot_4v4' ||
      this.offlineBotMode === 'openstrike_foundry' ||
      this.offlineBotMode === 'opensf_desert_camp'
    ) {
      this.startOfflineBotMatch(this.offlineBotMode, this.mpPlayerName, {
        characterId: this.mpCharacterId,
        outfitId: this.mpOutfitId,
        weaponId: this.currentWeapon,
      });
      return;
    }
    if (this.mode === 'multiplayer' && this.mpRoomType === 'tdm') {
      this.mpClient.sendTdmRematch();
    }
  }

  public previewVictoryScreen(kind: 'duel' | 'tdm', playerName = 'OM_PRO'): void {
    this.mode = 'multiplayer';
    this.mpTeam = 'red';
    this.mpPlayerName = playerName;
    this.zombieKills = kind === 'duel' ? 5 : 14;
    this.headshots = kind === 'duel' ? 3 : 6;
    if (kind === 'duel') {
      this.mpRoomType = 'duel_1v1';
      this.mpRoomCode = 'DUEL-CAGE';
      this.mpRedScore = 5;
      this.mpBlueScore = 1;
      this.tdmVictoryHud = { ...INITIAL_TDM_VICTORY };
      this.duelHud = {
        ...INITIAL_DUEL_HUD,
        active: true,
        phase: 'match_end',
        round: 6,
        totalRounds: 9,
        winTarget: 5,
        cageOpen: true,
        redName: playerName,
        blueName: 'RAJ_KING',
        redScore: 5,
        blueScore: 1,
        roundHistory: ['red', 'blue', 'red', 'red', 'red', 'red'],
        lastRoundWinnerName: playerName,
        lastRoundWinnerTeam: 'red',
        lastRoundLoserName: 'RAJ_KING',
        lastRoundWeapon: 'kriss',
        lastRoundHeadshot: true,
        matchWinnerName: playerName,
        matchWinnerTeam: 'red',
        fightBannerTimer: 0,
      };
    } else {
      this.mpRoomType = 'tdm';
      this.mpRoomCode = 'GLOBAL-TDM';
      this.mpRedScore = TDM_WIN_TARGET;
      this.mpBlueScore = 14;
      this.duelHud = { ...INITIAL_DUEL_HUD };
      this.tdmVictoryHud = {
        active: true,
        winnerTeam: 'red',
        redScore: TDM_WIN_TARGET,
        blueScore: 14,
        targetScore: TDM_WIN_TARGET,
        mvpName: playerName,
        mvpKills: 14,
        mvpTeam: 'red',
      };
    }
    this.setPhase('playing');
    this.pushHud(true);
  }

  /**
   * Preview helper to inspect the Full-Screen Red Elimination + "RESPAWNING..." screen cleanly.
   */
  public previewEliminationRespawn(playerName = 'OM_PRO', killerName = 'KABIR_BOT'): void {
    this.startOfflineBotMatch('bot_4v4', playerName);
    this.playerHp = 0;
    this.mpRespawning = true;
    this.offlinePlayerRespawnTimer = 8.0;
    this.mpKilledByName = killerName;
    this.damageFlash = 1.0;
    this.pushHud(true);
  }

  public sendRoomChat(text: string): void {
    const cleaned = sanitizeChatMessage(text);
    if (!cleaned) return;
    if (this.mode === 'multiplayer' && this.mpStatus === 'connected') {
      this.mpClient.sendChat(cleaned);
    }
  }

  public leaveMultiplayer(): void {
    this.mpClient.disconnect();
    this.clearRemotePlayers();
    this.clearGrenades();
    this.offlineBotMode = null;
    this.offlineBotMeta.clear();
    this.offlineDuelCageTimer = 0;
    this.offlineDuelBreakTimer = 0;
    this.offlinePlayerRespawnTimer = 0;
    this.mode = 'solo';
    this.mpRoomType = 'tdm';
    this.duelHud = { ...INITIAL_DUEL_HUD };
    this.tdmVictoryHud = { ...INITIAL_TDM_VICTORY };
    this.mpSelfId = null;
    this.mpRespawning = false;
    this.mpRespawnTimer = 0;
    this.mpKilledByName = null;
    this.mpKillFeed = [];
    this.mpChatMessages = [];
    this.bombState = createInitialBombState(false);
    this.setActiveArena('tdm');
    this.resetSession();
    this.setPhase('title');
  }

  public resetSession(): void {
    this.tutorialState = createCombatTutorialState(false);
    this.clearTutorialTargetRing();
    cancelGrenadeCook(this.grenadeCookState);
    this.wasCookingFireHeld = false;
    this.player = createInitialPlayer();
    this.arsenal = createInitialArsenal();
    this.playerHp = PLAYER_MAX_HP;
    this.damageFlash = 0;
    this.grenadeCount = INITIAL_GRENADES;
    this.medkitState = createInitialMedkitState();
    this.glooWallCharges = GLOO_WALL_START_CHARGES;
    this.glooWallCooldown = 0;
    this.slideState = createInitialSlideState();
    this.wasCrouchHeld = false;
    this.scorestreak = createInitialScorestreakState();
    this.clearGlooWalls();
    this.zombieKills = 0;
    this.headshots = 0;
    this.firstBloodClaimed = false;
    this.killStreakCount = 0;
    this.killStreakTimer = 0;
    this.killStreakBanner = null;
    this.killStreakBannerTimer = 0;
    this.killConfirmTimer = 0;
    this.killConfirmHeadshot = false;
    this.damagePopups = [];
    this.directionalHitAngleDeg = null;
    this.directionalHitTimer = 0;
    this.mpRespawnTimer = 0;
    this.mpKilledByName = null;
    this.pickupToast = null;
    this.pickupToastTimer = 0;
    this.clearPickups();
    this.clearGrenades();
    this.activeHandMode = 'weapon';
    this.currentWeapon = 'mk_23';
    this.syncHandRigVisibility();
    this.touchBridge.adsActive = false;
    this.touchBridge.crouch = false;
    this.touchBridge.sprint = false;
    this.spawnBarrels();
    if (this.mode === 'solo') {
      this.spawnZombieWave(1);
    } else {
      this.clearZombies();
    }
    for (const d of this.decals) {
      this.scene.remove(d);
    }
    this.decals = [];
    this.pushHud(true);
  }

  private clearHeldInputs(): void {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.desktopJumpQueued = false;
    this.desktopFireQueued = false;
    this.desktopSlideQueued = false;
    this.touchBridge.fireHeld = false;
    this.touchBridge.fireQueued = false;
    this.touchBridge.jumpHeld = false;
    this.touchBridge.jumpQueued = false;
    this.touchBridge.grenadeQueued = false;
    this.touchBridge.medkitQueued = false;
    this.touchBridge.moveX = 0;
    this.touchBridge.moveY = 0;
    this.touchBridge.autoSprint = false;
    this.touchBridge.lookDeltaX = 0;
    this.touchBridge.lookDeltaY = 0;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    // Never hijack typing inside Multiplayer Room Code / Player Name inputs
    const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
    if (activeTag === 'input' || activeTag === 'textarea') return;

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (
          document.querySelector(
            '[data-testid="loading-screen"], [data-testid="settings-dialog"], [data-testid="multiplayer-lobby-dialog"], [data-testid="bgmi-modal-overlay"]',
          )
        ) {
          return;
        }
        e.preventDefault();
        const startBtn = document.querySelector<HTMLButtonElement>('[data-start="true"]');
        if (startBtn) {
          startBtn.click();
        } else {
          this.setPhase('playing');
        }
      }
      return;
    }

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.desktopJumpQueued = true;
    } else if (e.code === 'Digit1') {
      this.selectWeapon('mk_23');
    } else if (e.code === 'Digit2') {
      this.selectWeapon('glock_17');
    } else if (e.code === 'Digit3') {
      this.selectWeapon('kriss');
    } else if (e.code === 'Digit4' || e.code === 'KeyV') {
      this.selectKnife();
    } else if (e.code === 'Digit5') {
      this.selectWeapon('lr9_marksman');
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyG') {
      this.equipGrenadeInHand();
    } else if (e.code === 'KeyQ') {
      this.useMedkit();
    } else if (e.code === 'KeyF') {
      this.deployGlooWall();
    } else if (e.code === 'KeyX') {
      this.activateScorestreak();
    } else if (e.code === 'KeyZ' || e.code === 'F5') {
      if (e.code === 'F5') e.preventDefault();
      this.toggleCameraView();
    } else if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
      if (!e.repeat) {
        this.desktopSlideQueued = true;
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || !this.pointerLocked) return;
    const prevYaw = this.player.yaw;
    const prevPitch = this.player.pitch;
    const isSniperScoped =
      this.activeHandMode === 'weapon' &&
      this.currentWeapon === 'lr9_marksman' &&
      (this.mouseDownRight || this.touchBridge.adsActive);
    const mouseSens =
      computeMouseSensitivity(this.touchBridge.touchSensitivity) * (isSniperScoped ? 0.42 : 1);
    const res = applyLookDelta(this.player.yaw, this.player.pitch, e.movementX, e.movementY, mouseSens);
    this.player.yaw = res.yaw;
    this.player.pitch = res.pitch;
    const lookDelta = Math.abs(res.yaw - prevYaw) + Math.abs(res.pitch - prevPitch);
    if (lookDelta > 0) {
      this.advanceTutorial({ lookRadiansDelta: lookDelta });
    }
    this.swayLagX = Math.max(-0.045, Math.min(0.045, this.swayLagX - e.movementX * 0.00018));
    this.swayLagY = Math.max(-0.035, Math.min(0.035, this.swayLagY + e.movementY * 0.00016));
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.desktopFireQueued = true;
      this.audio.unlockAndPreload();
    } else if (e.button === 2) {
      this.mouseDownRight = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDownLeft = false;
    if (e.button === 2) this.mouseDownRight = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (e.target === this.renderer.domElement) {
      e.preventDefault();
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  };

  private onWindowBlur = () => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private onResize = () => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (!this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.onResize);
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    gravity: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = life;
    slot.maxLife = life;
    slot.size = size;
    slot.gravity = gravity;
    slot.r = r;
    slot.g = g;
    slot.b = b;
  }

  private spawnExplosionEffect(x: number, y: number, z: number): void {
    this.explosionLight.position.set(x, y + 1.4, z);
    this.explosionLight.intensity = 18;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.65);

    // Fireball burst
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.5,
        y + 0.6 + Math.random() * 0.6,
        z + (Math.random() - 0.5) * 0.5,
        Math.cos(ang) * spd,
        3.5 + Math.random() * 6.5,
        Math.sin(ang) * spd,
        0.45 + Math.random() * 0.35,
        0.45 + Math.random() * 0.45,
        9.5,
        1.0,
        0.48 + Math.random() * 0.32,
        0.1,
      );
    }
    // Dark billowing smoke
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.5;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.7,
        y + 0.8 + Math.random() * 0.7,
        z + (Math.random() - 0.5) * 0.7,
        Math.cos(ang) * spd,
        2.4 + Math.random() * 3.8,
        Math.sin(ang) * spd,
        0.85 + Math.random() * 0.55,
        0.65 + Math.random() * 0.6,
        -1.2,
        0.22,
        0.2,
        0.19,
      );
    }

    // Burnt ground decal (matching burnt_ground.tscn)
    const burntGeo = new THREE.PlaneGeometry(3.4, 3.4);
    const burnt = new THREE.Mesh(burntGeo, this.burntMat);
    burnt.rotation.x = -Math.PI / 2;
    burnt.rotation.z = Math.random() * Math.PI * 2;
    burnt.position.set(x, 0.025, z);
    this.scene.add(burnt);
    this.burntDecals.push(burnt);
    this.disposables.push(burntGeo);
  }

  private spawnSparks(point: THREE.Vector3, normal: THREE.Vector3): void {
    for (let i = 0; i < 7; i++) {
      this.spawnParticle(
        point.x,
        point.y,
        point.z,
        normal.x * 3 + (Math.random() - 0.5) * 4.5,
        normal.y * 3 + 1.5 + Math.random() * 3.5,
        normal.z * 3 + (Math.random() - 0.5) * 4.5,
        0.24 + Math.random() * 0.16,
        0.09,
        16,
        1.0,
        0.82,
        0.35,
      );
    }
  }

  private spawnBulletDecal(point: THREE.Vector3, normal: THREE.Vector3): void {
    const decal = new THREE.Mesh(this.decalGeo, this.decalMat);
    decal.position.copy(point).addScaledVector(normal, 0.015);
    _vec3B.copy(decal.position).add(normal);
    decal.lookAt(_vec3B);
    decal.rotateZ(Math.random() * Math.PI * 2);
    this.scene.add(decal);
    this.decals.push(decal);
    if (this.decals.length > MAX_DECALS) {
      const oldest = this.decals.shift();
      if (oldest) this.scene.remove(oldest);
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3): void {
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;
    const mesh = new THREE.Mesh(this.tracerGeo, this.tracerMat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.scale.set(1, 1, Math.min(dist, 55));
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.055, maxLife: 0.055 });
  }

  private spawnBloodBurst(point: THREE.Vector3, normal: THREE.Vector3, headshot: boolean): void {
    const count = headshot ? 16 : 9;
    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        point.x,
        point.y,
        point.z,
        normal.x * 2.2 + (Math.random() - 0.5) * 3.8,
        normal.y * 1.8 + 0.8 + Math.random() * 2.8,
        normal.z * 2.2 + (Math.random() - 0.5) * 3.8,
        0.3 + Math.random() * 0.25,
        headshot ? 0.13 : 0.09,
        14,
        0.72 + Math.random() * 0.2,
        0.04,
        0.05,
      );
    }
  }

  private ejectShellCasing(): void {
    const slot = this.shells[this.shellCursor];
    this.shellCursor = (this.shellCursor + 1) % MAX_SHELLS;

    // Right side of active weapon receiver in world space
    _vec3A.set(0.18, -0.07, -0.34).applyMatrix4(this.camera.matrixWorld);
    const sinY = Math.sin(this.player.yaw);
    const cosY = Math.cos(this.player.yaw);

    slot.active = true;
    slot.x = _vec3A.x;
    slot.y = _vec3A.y;
    slot.z = _vec3A.z;
    const sideSpd = 1.6 + Math.random() * 0.8;
    const backSpd = 0.5 + Math.random() * 0.5;
    slot.vx = cosY * sideSpd + sinY * backSpd + this.player.vx * 0.35;
    slot.vy = 1.5 + Math.random() * 0.85;
    slot.vz = -sinY * sideSpd + cosY * backSpd + this.player.vz * 0.35;
    slot.rx = Math.random() * Math.PI;
    slot.ry = Math.random() * Math.PI;
    slot.rz = Math.random() * Math.PI;
    slot.vrx = 12 + Math.random() * 14;
    slot.vry = 9 + Math.random() * 12;
    slot.life = 1.8;
  }

  private detonateGrenade(g: {
    logic: GrenadeLogicState;
    mesh: THREE.Group;
    fuseLed: THREE.Mesh;
  }): void {
    this.scene.remove(g.mesh);
    this.audio.playExplosion();
    this.spawnExplosionEffect(g.logic.x, Math.max(0, g.logic.y), g.logic.z);

    // Solo & Multiplayer barrel chain reactions
    for (const b of this.barrelInstances) {
      if (b.logic.exploded) continue;
      const dist = Math.hypot(b.logic.x - g.logic.x, b.logic.z - g.logic.z);
      if (dist <= GRENADE_BLAST_RADIUS) {
        const dmg = computeGrenadeSplashDamage(dist);
        if (dmg > 0) {
          const res = applyBarrelDamage(b.logic, dmg);
          if (res.justExploded) this.detonateBarrel(b);
        }
      }
    }

    // Solo zombie splash decimation
    if (this.mode === 'solo') {
      for (const z of this.zombies) {
        if (z.logic.dead) continue;
        const dist = Math.hypot(z.logic.x - g.logic.x, z.logic.z - g.logic.z);
        if (dist <= GRENADE_BLAST_RADIUS) {
          const blastDmg = computeGrenadeSplashDamage(dist);
          if (blastDmg > 0) {
            const res = applyZombieDamage(
              z.logic,
              blastDmg,
              false,
              z.logic.x - g.logic.x,
              z.logic.z - g.logic.z,
            );
            this.hitMarkerTimer = 0.24;
            if (res.justDied) {
              this.onZombieKilled(z);
            }
          }
        }
      }
    } else if (this.offlineBotMode) {
      // Offline Bot Mode: apply authoritative local splash damage to enemies (and self if too close)
      for (const [botId, entry] of this.remotePlayers.entries()) {
        if (!entry.state.alive || entry.state.team === 'red') continue;
        const dist = Math.hypot(entry.state.x - g.logic.x, entry.state.z - g.logic.z);
        if (dist <= GRENADE_BLAST_RADIUS) {
          const blastDmg = computeGrenadeSplashDamage(dist);
          if (blastDmg > 0) {
            this.hitMarkerTimer = 0.24;
            this.applyOfflineDamage('local_player', botId, blastDmg, 'Frag Grenade', false);
          }
        }
      }
      const selfDist = Math.hypot(this.player.x - g.logic.x, this.player.z - g.logic.z);
      if (selfDist <= GRENADE_BLAST_RADIUS * 0.72) {
        const selfDmg = Math.round(computeGrenadeSplashDamage(selfDist) * 0.55);
        if (selfDmg > 0) {
          this.applyOfflineDamage('local_player', 'local_player', selfDmg, 'Frag Grenade', false);
        }
      }
    } else if (g.logic.ownerId === this.mpSelfId && this.mpStatus === 'connected') {
      // Server authoritatively computes multiplayer PvP grenade splash damage
      this.mpClient.sendGrenadeDetonate(g.logic.x, g.logic.z);
    }

    this.pushHud(true);
  }

  private detonateBarrel(b: BarrelInstance): void {
    b.visualRoot.visible = false;
    b.hitCollider.visible = false;
    b.pendingChainTimer = 0.15;
    this.destroyedCount += 1;
    this.audio.playExplosion();
    this.spawnExplosionEffect(b.logic.x, 0, b.logic.z);

    // Blast damage also decimates nearby zombies!
    for (const z of this.zombies) {
      if (z.logic.dead) continue;
      const dist = Math.hypot(z.logic.x - b.logic.x, z.logic.z - b.logic.z);
      if (dist <= BARREL_BLAST_RADIUS) {
        const blastDmg = computeBarrelSplashDamage(dist);
        if (blastDmg > 0) {
          const res = applyZombieDamage(
            z.logic,
            blastDmg,
            false,
            z.logic.x - b.logic.x,
            z.logic.z - b.logic.z,
          );
          if (res.justDied) {
            this.onZombieKilled(z);
          }
        }
      }
    }

    this.pushHud(true);
  }

  private handleKnifeSlash(): void {
    if (this.mpRespawning || this.knifeCooldownTimer > 0) return;
    if (this.mode === 'multiplayer' && this.duelHud.active && this.duelHud.phase !== 'fighting') {
      return;
    }
    cancelMedkitHeal(this.medkitState);
    this.knifeCooldownTimer = KNIFE_SLASH_COOLDOWN;
    this.knifeSlashTimer = KNIFE_SLASH_DURATION;
    this.knifeSlashParity *= -1;
    this.weaponKickZ = -0.09;
    this.weaponKickRotX = -0.22;
    this.weaponKickRotZ = this.knifeSlashParity * 0.34;
    this.audio.playKnifeSlash();
    this.advanceTutorial({ knifeSlashedNow: true });

    // Close-range forward melee raycast + arc sweep against multiplayer rivals, zombies, and barrels
    this.raycaster.setFromCamera(_rayCenter, this.camera);
    this.raycaster.far = KNIFE_RANGE;

    const remoteColliders: THREE.Object3D[] = [];
    if (this.mode === 'multiplayer') {
      for (const entry of this.remotePlayers.values()) {
        if (entry.state.alive && entry.state.team !== this.mpTeam) {
          remoteColliders.push(entry.rig.headCollider, entry.rig.bodyCollider);
        }
      }
    }
    const zombieColliders: THREE.Object3D[] = [];
    for (const z of this.zombies) {
      if (!z.logic.dead) {
        zombieColliders.push(z.rig.headCollider, z.rig.bodyCollider);
      }
    }
    const activeBarrelColliders = this.barrelInstances
      .filter((b) => !b.logic.exploded)
      .map((b) => b.hitCollider);
    const hits = this.raycaster.intersectObjects(
      [...remoteColliders, ...zombieColliders, ...activeBarrelColliders],
      false,
    );

    if (hits.length > 0) {
      const hit = hits[0];
      const normal = hit.face
        ? _vec3C.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize()
        : _up;
      const remotePlayerId = hit.object.userData?.remotePlayerId as string | undefined;
      const zombieId = hit.object.userData?.zombieId as string | undefined;
      const barrelId = hit.object.userData?.barrelId as string | undefined;

      if (remotePlayerId && this.mode === 'multiplayer') {
        const isHeadshot = hit.object.userData?.hitZone === 'head';
        this.hitMarkerTimer = 0.24;
        if (isHeadshot) this.headshotMarkerTimer = 0.36;
        this.audio.playZombieHit(isHeadshot);
        this.spawnBloodBurst(hit.point, normal, isHeadshot);
        if (this.offlineBotMode) {
          const dmg = isHeadshot ? KNIFE_HEADSHOT_DAMAGE : KNIFE_DAMAGE;
          this.applyOfflineDamage('local_player', remotePlayerId, dmg, 'Combat Knife', isHeadshot);
        } else {
          this.mpClient.sendPlayerHit(remotePlayerId, 'knife', isHeadshot);
        }
      } else if (zombieId) {
        const z = this.zombies.find((item) => item.logic.id === zombieId);
        if (z && !z.logic.dead) {
          const isHeadshot = hit.object.userData?.hitZone === 'head';
          const dmg = isHeadshot ? KNIFE_HEADSHOT_DAMAGE : KNIFE_DAMAGE;
          const res = applyZombieDamage(
            z.logic,
            dmg,
            isHeadshot,
            this.raycaster.ray.direction.x,
            this.raycaster.ray.direction.z,
          );
          this.hitMarkerTimer = 0.24;
          if (isHeadshot) this.headshotMarkerTimer = 0.36;
          this.audio.playZombieHit(isHeadshot);
          this.spawnBloodBurst(hit.point, normal, isHeadshot);
          if (res.justDied) {
            if (isHeadshot) this.headshots += 1;
            this.onZombieKilled(z);
          }
        }
      } else if (barrelId) {
        const barrel = this.barrelInstances.find((b) => b.logic.id === barrelId);
        if (barrel && !barrel.logic.exploded) {
          this.hitMarkerTimer = 0.18;
          this.audio.playBarrelImpact();
          this.spawnSparks(hit.point, normal);
          barrel.shakeTimer = 0.12;
          const res = applyBarrelDamage(barrel.logic, 65);
          if (res.justExploded) this.detonateBarrel(barrel);
        }
      }
    } else if (this.mode === 'solo') {
      // Generous close-quarters horizontal slash cone if zombie is right in front of blade
      const fwdX = -Math.sin(this.player.yaw);
      const fwdZ = -Math.cos(this.player.yaw);
      for (const z of this.zombies) {
        if (z.logic.dead) continue;
        const dx = z.logic.x - this.player.x;
        const dz = z.logic.z - this.player.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= KNIFE_RANGE && dist > 0.01) {
          const dot = (dx * fwdX + dz * fwdZ) / dist;
          if (dot >= 0.68) {
            const res = applyZombieDamage(z.logic, KNIFE_DAMAGE, false, fwdX, fwdZ);
            this.hitMarkerTimer = 0.22;
            this.audio.playZombieHit(false);
            _vec3A.set(z.logic.x, 1.15, z.logic.z);
            this.spawnBloodBurst(_vec3A, _up, false);
            if (res.justDied) this.onZombieKilled(z);
            break;
          }
        }
      }
    }

    this.pushHud(true);
  }

  private handleShot(): void {
    if (this.mpRespawning) return;
    if (this.mode === 'multiplayer' && this.duelHud.active && this.duelHud.phase !== 'fighting') {
      return;
    }
    if (this.activeHandMode === 'knife') {
      this.handleKnifeSlash();
      return;
    }
    if (this.activeHandMode === 'grenade') {
      return;
    }
    const state = this.arsenal[this.currentWeapon];
    const cfg = getWeaponConfig(this.currentWeapon);
    const outcome = attemptFire(state, cfg);

    if (outcome === 'busy') return;
    if (outcome === 'empty') {
      if (shouldAutoReload(state)) {
        this.triggerReload();
        return;
      }
      if (shouldAutoSwitchToKnife(this.arsenal, this.currentWeapon, true)) {
        this.selectKnife('OUT OF AMMO · KNIFE EQUIPPED');
        return;
      }
      this.audio.playEmpty(this.currentWeapon);
      return;
    }

    // Firing cancels any active Medkit heal channel (just like BGMI)
    cancelMedkitHeal(this.medkitState);

    // Fired!
    this.audio.playShoot(this.currentWeapon);
    this.playWeaponAnim(this.currentWeapon, 'Shoot', cfg.firerate * 0.8);
    this.muzzleLight.intensity = 7.5;
    this.muzzleFlashTimer = 0.05;
    this.muzzleFlashMesh.visible = true;
    this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI * 2;
    const flashScale = this.currentWeapon === 'kriss' ? 0.92 : 1.12;
    this.muzzleFlashMesh.scale.setScalar(flashScale + Math.random() * 0.25);

    this.ejectShellCasing();

    this.recoilPitch += cfg.recoilPitch;
    this.recoilYaw += (Math.random() - 0.5) * 2 * cfg.recoilYaw;
    this.weaponKickZ = Math.min(0.095, this.weaponKickZ + 0.058);
    this.weaponKickRotX = Math.min(0.26, this.weaponKickRotX + 0.15);
    this.weaponKickRotZ = (Math.random() - 0.5) * 0.14;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.18);

    // Raycast from center crosshair against remote players, zombies, barrels, and arena geometry
    this.raycaster.setFromCamera(_rayCenter, this.camera);
    this.raycaster.far = 140;

    const remoteColliders: THREE.Object3D[] = [];
    if (this.mode === 'multiplayer') {
      for (const entry of this.remotePlayers.values()) {
        if (entry.state.alive && entry.state.team !== this.mpTeam) {
          remoteColliders.push(entry.rig.headCollider, entry.rig.bodyCollider);
        }
      }
    }

    const zombieColliders: THREE.Object3D[] = [];
    for (const z of this.zombies) {
      if (!z.logic.dead) {
        zombieColliders.push(z.rig.headCollider, z.rig.bodyCollider);
      }
    }
    const activeBarrelColliders = this.barrelInstances
      .filter((b) => !b.logic.exploded)
      .map((b) => b.hitCollider);
    const glooWallColliders = this.glooWalls.map((gw) => gw.rig.hitCollider);
    const targets: THREE.Object3D[] = [
      ...remoteColliders,
      ...zombieColliders,
      ...activeBarrelColliders,
      ...glooWallColliders,
      ...this.arenaShootables,
    ];
    const hits = this.raycaster.intersectObjects(targets, false);

    // Muzzle start point in world coordinates
    _vec3A.set(0.11, -0.09, -0.65).applyMatrix4(this.camera.matrixWorld);
    let tracerEnd = _vec3B;

    if (hits.length > 0) {
      const hit = hits[0];
      tracerEnd = hit.point;
      const normal = hit.face
        ? _vec3C.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize()
        : _up;

      this.spawnTracer(_vec3A, hit.point);

      const remotePlayerId = hit.object.userData?.remotePlayerId as string | undefined;
      const zombieId = hit.object.userData?.zombieId as string | undefined;
      const barrelId = hit.object.userData?.barrelId as string | undefined;
      const glooWallId = hit.object.userData?.glooWallId as number | undefined;

      if (remotePlayerId && this.mode === 'multiplayer') {
        const isHeadshot = hit.object.userData?.hitZone === 'head';
        this.hitMarkerTimer = 0.2;
        if (isHeadshot) this.headshotMarkerTimer = 0.34;
        this.audio.playZombieHit(isHeadshot);
        this.spawnBloodBurst(hit.point, normal, isHeadshot);
        const dmg = isHeadshot ? Math.round(cfg.damage * 1.9) : cfg.damage;
        this.spawnDamagePopup(hit.point, dmg, isHeadshot);
        if (this.offlineBotMode) {
          this.applyOfflineDamage('local_player', remotePlayerId, dmg, cfg.label, isHeadshot);
        } else {
          this.mpClient.sendPlayerHit(remotePlayerId, this.currentWeapon, isHeadshot);
        }
      } else if (zombieId) {
        const z = this.zombies.find((item) => item.logic.id === zombieId);
        if (z && !z.logic.dead) {
          const isHeadshot = hit.object.userData?.hitZone === 'head';
          const res = applyZombieDamage(
            z.logic,
            cfg.damage,
            isHeadshot,
            this.raycaster.ray.direction.x,
            this.raycaster.ray.direction.z,
          );
          this.hitMarkerTimer = 0.18;
          if (isHeadshot) {
            this.headshotMarkerTimer = 0.34;
          }
          this.audio.playZombieHit(isHeadshot);
          this.spawnBloodBurst(hit.point, normal, isHeadshot);
          this.spawnDamagePopup(hit.point, res.dealtDamage, isHeadshot);
          if (res.justDied) {
            if (isHeadshot) this.headshots += 1;
            this.onZombieKilled(z);
          }
        }
      } else if (barrelId) {
        const barrel = this.barrelInstances.find((b) => b.logic.id === barrelId);
        if (barrel && !barrel.logic.exploded) {
          const localDamage = Math.round(
            cfg.damage / 1.5 + Math.random() * (cfg.damage - cfg.damage / 1.5),
          );
          this.hitMarkerTimer = 0.16;
          this.audio.playBarrelImpact();
          this.spawnSparks(hit.point, normal);
          barrel.shakeTimer = 0.12;
          const res = applyBarrelDamage(barrel.logic, localDamage);
          if (res.justExploded) {
            this.detonateBarrel(barrel);
          }
        }
      } else if (glooWallId !== undefined) {
        const gwIdx = this.glooWalls.findIndex((item) => item.logic.id === glooWallId);
        if (gwIdx >= 0) {
          const gw = this.glooWalls[gwIdx];
          gw.rig.hitFlashTimer = 0.08;
          this.hitMarkerTimer = 0.12;
          this.spawnSparks(hit.point, normal);
          const dmgRes = damageGlooWall(gw.logic, cfg.damage);
          if (dmgRes.destroyed) {
            this.shatterGlooWall(gwIdx);
          }
        }
      } else {
        if (hit.object.userData?.surface === 'metal') {
          this.spawnSparks(hit.point, normal);
          this.hitMarkerTimer = 0.12;
          this.audio.playBarrelImpact();
        }
        this.spawnBulletDecal(hit.point, normal);
      }
    } else {
      _vec3B
        .copy(this.raycaster.ray.origin)
        .addScaledVector(this.raycaster.ray.direction, 55);
      this.spawnTracer(_vec3A, _vec3B);
    }

    if (this.mode === 'multiplayer' && this.mpStatus === 'connected' && !this.offlineBotMode) {
      this.mpClient.sendShoot(this.currentWeapon, tracerEnd.x, tracerEnd.y, tracerEnd.z);
    }

    // Auto-reload immediately when the final round of the magazine is fired and reserve ammo remains
    if (shouldAutoReload(state)) {
      this.triggerReload();
      return;
    }

    // Automatically draw Combat Knife when all firearms run completely out of ammo!
    if (shouldAutoSwitchToKnife(this.arsenal, this.currentWeapon, false)) {
      this.selectKnife('OUT OF AMMO · KNIFE EQUIPPED');
      return;
    }

    this.pushHud(true);
  }

  private stepSimulation(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);

    if (this.phase === 'title') {
      // BGMI 3D Character Showcase Lobby centered inside the sunlit TDM arena
      this.titleOrbitAngle += clampedDt;
      this.lobbyHeroRig.root.visible = true;
      this.lobbyHeroLight.visible = true;
      this.lobbyRimLight.visible = true;
      if (this.camera.fov !== 48) {
        this.camera.fov = 48;
        this.camera.updateProjectionMatrix();
      }
      const camX = Math.sin(this.titleOrbitAngle * 0.45) * 0.18;
      const camY = 1.38 + Math.sin(this.titleOrbitAngle * 0.6) * 0.03;
      const camZ = 27.95;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(0, 1.05, 24.5);
      this.weaponRig.visible = false;

      // Keep combat zombies hidden while showcasing the hero soldier in the BGMI lobby
      for (const z of this.zombies) {
        z.rig.root.visible = false;
      }
      animateLobbyHeroRig(this.lobbyHeroRig, this.titleOrbitAngle, clampedDt);
      if (this.activeEmoteTimer > 0) {
        this.activeEmoteTimer = Math.max(0, this.activeEmoteTimer - clampedDt);
        if (this.activeEmoteTimer <= 0) {
          this.activeEmote = null;
          this.pushHud(true);
        }
      }
      if (this.arenaAtmosphere && this.arenaLighting) {
        updateArenaAtmosphere(
          this.arenaAtmosphere,
          this.arenaLighting.fog,
          clampedDt,
          'title',
          this.wave,
          this.graphicsMode,
        );
      }
      return;
    }

    this.lobbyHeroRig.root.visible = false;
    this.lobbyHeroLight.visible = false;
    this.lobbyRimLight.visible = false;
    this.weaponRig.visible = this.phase === 'playing';

    if (this.phase === 'paused' || this.phase === 'gameover') {
      return;
    }

    // Offline Solo pauses cleanly while customizing HUD buttons; Online Multiplayer keeps running live!
    if (shouldPauseSimulationDuringHudEdit(this.mode, this.hudEditing, this.offlineBotMode !== null)) {
      return;
    }

    // Consume queued touch look delta (also feeds realistic weapon turn lag)
    if (this.touchBridge.lookDeltaX !== 0 || this.touchBridge.lookDeltaY !== 0) {
      const prevYaw = this.player.yaw;
      const prevPitch = this.player.pitch;
      const res = applyLookDelta(
        this.player.yaw,
        this.player.pitch,
        this.touchBridge.lookDeltaX,
        this.touchBridge.lookDeltaY,
        this.touchBridge.touchSensitivity,
      );
      this.player.yaw = res.yaw;
      this.player.pitch = res.pitch;
      const lookDelta = Math.abs(res.yaw - prevYaw) + Math.abs(res.pitch - prevPitch);
      if (lookDelta > 0) {
        this.advanceTutorial({ lookRadiansDelta: lookDelta });
      }
      this.swayLagX = Math.max(
        -0.048,
        Math.min(0.048, this.swayLagX - this.touchBridge.lookDeltaX * 0.00022),
      );
      this.swayLagY = Math.max(
        -0.036,
        Math.min(0.036, this.swayLagY + this.touchBridge.lookDeltaY * 0.0002),
      );
      this.touchBridge.lookDeltaX = 0;
      this.touchBridge.lookDeltaY = 0;
    }

    // Poll OpenSF-style Xbox / DualShock 4 / DualSense controller via native Web Gamepad API
    let gpMoveX = 0;
    let gpMoveZ = 0;
    let gpFire = false;
    let gpAds = false;
    let gpSprint = false;
    let gpCrouch = false;
    let gpInteract = false;
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      const pad = pads ? Array.from(pads).find((p) => p && p.connected) : null;
      if (pad) {
        gpMoveX = applyGamepadDeadzone(pad.axes[0] ?? 0);
        gpMoveZ = applyGamepadDeadzone(pad.axes[1] ?? 0);
        const lookX = applyGamepadDeadzone(pad.axes[2] ?? 0);
        const lookY = applyGamepadDeadzone(pad.axes[3] ?? 0);
        if (lookX !== 0 || lookY !== 0) {
          const isScoped =
            this.activeHandMode === 'weapon' &&
            this.currentWeapon === 'lr9_marksman' &&
            (this.mouseDownRight || this.touchBridge.adsActive || (pad.buttons[6]?.value ?? 0) > 0.35);
          const turnRate = (isScoped ? 1.1 : 2.6) * clampedDt;
          this.player.yaw -= lookX * turnRate;
          this.player.pitch = Math.max(-1.42, Math.min(1.42, this.player.pitch - lookY * turnRate * 0.78));
        }
        gpAds = (pad.buttons[6]?.value ?? 0) > 0.35; // LT / L2
        gpFire = (pad.buttons[7]?.value ?? 0) > 0.35; // RT / R2
        gpSprint = Boolean(pad.buttons[10]?.pressed); // L3 click
        gpCrouch = Boolean(pad.buttons[1]?.pressed); // B / Circle
        gpInteract = Boolean(pad.buttons[2]?.pressed); // X / Square

        const curBtns = pad.buttons.map((b) => Boolean(b?.pressed));
        const justPressed = (idx: number) => Boolean(curBtns[idx] && !this.gpPrevButtons[idx]);
        if (justPressed(0)) this.desktopJumpQueued = true; // A / Cross
        if (justPressed(1)) this.desktopSlideQueued = true; // B / Circle slide tap
        if (justPressed(2) && !this.bombState.nearbySite) this.triggerReload(); // X / Square reload
        if (justPressed(3)) this.toggleCameraView(); // Y / Triangle FPP/TPP toggle
        if (justPressed(4) || justPressed(5)) {
          // LB / RB cycle weapon
          const order: WeaponId[] = ['mk_23', 'glock_17', 'kriss', 'lr9_marksman'];
          const idx = order.indexOf(this.currentWeapon);
          const step = justPressed(5) ? 1 : -1;
          this.selectWeapon(order[(idx + step + order.length) % order.length]);
        }
        this.gpPrevButtons = curBtns;
      }
    }

    // Merge desktop + mobile + controller inputs
    const keyX =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const keyZ =
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);

    const moveX = Math.max(-1, Math.min(1, keyX + this.touchBridge.moveX + gpMoveX));
    const moveZ = Math.max(-1, Math.min(1, keyZ + this.touchBridge.moveY + gpMoveZ));
    const sprintHeld =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchBridge.sprint ||
      this.touchBridge.autoSprint ||
      gpSprint;
    const crouchHeld =
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight') ||
      this.keys.has('KeyC') ||
      this.touchBridge.crouch ||
      gpCrouch;
    const crouchJustPressed = (crouchHeld && !this.wasCrouchHeld) || this.desktopSlideQueued;
    this.wasCrouchHeld = crouchHeld;
    this.desktopSlideQueued = false;

    // BGMI Tactical Power Slide: tapping Crouch while moving forward surges low & fast!
    if (
      crouchJustPressed &&
      tryTriggerTacticalSlide(this.slideState, {
        onGround: this.player.onGround,
        isMovingForward: moveZ < -0.25,
        yaw: this.player.yaw,
      })
    ) {
      this.audio.playTacticalSlide();
      for (let i = 0; i < 6; i++) {
        this.spawnParticle(
          this.player.x + (Math.random() - 0.5) * 0.5,
          0.12,
          this.player.z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 2.2,
          0.8 + Math.random() * 1.4,
          (Math.random() - 0.5) * 2.2,
          0.25,
          0.11,
          5,
          0.76,
          0.74,
          0.68,
        );
      }
      this.pushHud(true);
    }

    const slideStep = stepTacticalSlide(this.slideState, clampedDt);
    const jumpPressed =
      this.desktopJumpQueued || this.touchBridge.jumpQueued || this.touchBridge.jumpHeld;
    this.desktopJumpQueued = false;
    this.touchBridge.jumpQueued = false;

    const moveResult = stepPlayerMovement(
      this.player,
      {
        moveX: slideStep.active ? 0 : moveX,
        moveZ: slideStep.active ? -1 : moveZ,
        sprint: slideStep.active ? true : sprintHeld,
        crouch: slideStep.active ? true : crouchHeld,
        jumpPressed,
      },
      this.obstacles,
      clampedDt,
    );

    // Apply extra forward tactical slide surge boost smoothly clamped against arena obstacles
    if (slideStep.active) {
      const extraDist = Math.max(0, slideStep.speed - 6.0) * clampedDt;
      const nextX = Math.max(-23.2, Math.min(23.2, this.player.x + this.slideState.dirX * extraDist));
      const nextZ = Math.max(-38.6, Math.min(38.6, this.player.z + this.slideState.dirZ * extraDist));
      let blocked = false;
      for (const box of this.obstacles) {
        if (
          nextX > box.minX - 0.45 &&
          nextX < box.maxX + 0.45 &&
          nextZ > box.minZ - 0.45 &&
          nextZ < box.maxZ + 0.45
        ) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        this.player.x = nextX;
        this.player.z = nextZ;
      } else {
        this.slideState.active = false;
        this.slideState.timer = 0;
      }
    }

    // Step active Free Fire Gloo Walls (pop-up, fracture emissive pulse, and lifetime shatter)
    if (this.glooWallCooldown > 0) {
      this.glooWallCooldown = Math.max(0, this.glooWallCooldown - clampedDt);
    }
    const nowSec = performance.now() * 0.001;
    for (let i = this.glooWalls.length - 1; i >= 0; i--) {
      const gw = this.glooWalls[i];
      const expired = stepGlooWallLifetime(gw.logic, clampedDt);
      if (expired) {
        this.shatterGlooWall(i);
      } else {
        updateGlooWallRig(gw.rig, gw.logic, clampedDt, nowSec);
      }
    }

    // Step Killstreak UAV Radar Sweep & Combat Overdrive timers
    stepScorestreakState(this.scorestreak, clampedDt);

    // Step OpenSF Desert Camp C4 Bomb Demolition Objective
    if (this.bombState.active) {
      let enemyDefusing = false;
      if (this.bombState.phase === 'planted' && this.bombState.plantedSite) {
        const site = DESERT_CAMP_SITES.find((s) => s.id === this.bombState.plantedSite);
        if (site) {
          for (const entry of this.remotePlayers.values()) {
            if (!entry.state.alive || entry.state.team !== 'blue') continue;
            const dx = entry.state.x - site.x;
            const dz = entry.state.z - site.z;
            if (dx * dx + dz * dz <= 3.6 * 3.6) {
              enemyDefusing = true;
              break;
            }
          }
        }
      }

      const bombEv = stepBombObjective(this.bombState, clampedDt, {
        playerX: this.player.x,
        playerZ: this.player.z,
        playerAlive: !this.mpRespawning && this.playerHp > 0,
        holdingPlant: this.keys.has('KeyE') || this.hudHoldInteract || gpInteract,
        enemyDefusing,
      });

      if (this.bombState.phase === 'planted') {
        const beepInterval =
          this.bombState.fuseLeft < 6 ? 0.28 : this.bombState.fuseLeft < 12 ? 0.55 : 1.0;
        this.bombBeepAccum += clampedDt;
        if (this.bombBeepAccum >= beepInterval) {
          this.bombBeepAccum = 0;
          this.audio.playBombBeep(this.bombState.fuseLeft < 6);
        }
      } else {
        this.bombBeepAccum = 0;
      }

      if (bombEv.justPlanted) {
        this.audio.playBombAnnouncement('planted');
        this.pickupToast = {
          id: ++this.pickupIdCounter,
          type: 'ammo',
          label: `C4 PLANTED AT SITE ${bombEv.justPlanted} · DEFEND!`,
        };
        this.pickupToastTimer = 2.6;
        this.pushHud(true);
      }
      if (bombEv.justDetonated) {
        const site = DESERT_CAMP_SITES.find((s) => s.id === bombEv.justDetonated);
        if (site) {
          this.audio.playExplosion();
          this.cameraTrauma = 1.0;
          for (let i = 0; i < 28; i++) {
            this.spawnParticle(
              site.x + (Math.random() - 0.5) * 2.4,
              0.8 + Math.random() * 1.4,
              site.z + (Math.random() - 0.5) * 2.4,
              (Math.random() - 0.5) * 14,
              3 + Math.random() * 11,
              (Math.random() - 0.5) * 14,
              0.85,
              0.38,
              9.5,
              1.0,
              0.48,
              0.12,
            );
          }
        }
        this.audio.playBombAnnouncement('detonated');
        this.mpRedScore += BOMB_DETONATION_BONUS_SCORE;
        this.pickupToast = {
          id: ++this.pickupIdCounter,
          type: 'ammo',
          label: `SITE ${bombEv.justDetonated} DESTROYED! +${BOMB_DETONATION_BONUS_SCORE} TEAM SCORE`,
        };
        this.pickupToastTimer = 3.2;
        if (this.offlineBotMode) {
          const cfg = getBotMatchConfig(this.offlineBotMode);
          if (this.mpRedScore >= cfg.winTarget && !this.tdmVictoryHud.active) {
            this.tdmVictoryHud = {
              active: true,
              winnerTeam: 'red',
              redScore: this.mpRedScore,
              blueScore: this.mpBlueScore,
              targetScore: cfg.winTarget,
              mvpName: this.mpPlayerName,
              mvpTeam: 'red',
              mvpKills: this.zombieKills,
            };
            this.audio.playMatchVictory(true);
          }
        }
        this.pushHud(true);
      }
      if (bombEv.justDefused) {
        this.audio.playBombAnnouncement('defused');
        this.mpBlueScore += 3;
        this.pickupToast = {
          id: ++this.pickupIdCounter,
          type: 'hp',
          label: `ENEMY DEFUSED SITE ${bombEv.justDefused} C4!`,
        };
        this.pickupToastTimer = 2.8;
        this.pushHud(true);
      }
      this.desertCampArena.update(nowSec, this.bombState);
    }

    // 1v1 Red Cage Containment while cage countdown/waiting is active
    if (this.mode === 'multiplayer' && this.duelHud.active && !this.duelHud.cageOpen) {
      const clamped = clampPlayerInsideRedCage(this.player.x, this.player.z, this.mpTeam);
      this.player.x = clamped.x;
      this.player.z = clamped.z;
    }

    // Update 3D glowing Red Cages (open/close animation + laser pulse)
    updateDuelRedCagesRig(
      this.duelRedCagesRig,
      this.mode === 'multiplayer' && this.duelHud.active,
      this.duelHud.cageOpen,
      performance.now() * 0.001,
      clampedDt,
    );

    // Dynamic volumetric fog sheets, god-ray sunbeams, and drifting lighting particles
    if (this.arenaAtmosphere && this.arenaLighting) {
      updateArenaAtmosphere(
        this.arenaAtmosphere,
        this.arenaLighting.fog,
        clampedDt,
        this.getAtmosphereMode(),
        this.wave,
        this.graphicsMode,
      );
    }

    // Decay fight banner, active emote banner & kill streak timers
    if (this.duelHud.fightBannerTimer > 0) {
      this.duelHud.fightBannerTimer = Math.max(0, this.duelHud.fightBannerTimer - clampedDt);
    }
    if (this.activeEmoteTimer > 0) {
      this.activeEmoteTimer = Math.max(0, this.activeEmoteTimer - clampedDt);
      if (this.activeEmoteTimer <= 0) {
        this.activeEmote = null;
        this.pushHud(true);
      }
    }
    if (this.killStreakTimer > 0) {
      this.killStreakTimer = Math.max(0, this.killStreakTimer - clampedDt);
    }
    if (this.killStreakBannerTimer > 0) {
      this.killStreakBannerTimer = Math.max(0, this.killStreakBannerTimer - clampedDt);
      if (this.killStreakBannerTimer <= 0) this.killStreakBanner = null;
    }
    if (this.mpRespawning && !this.offlineBotMode && this.mpRespawnTimer > 0) {
      this.mpRespawnTimer = Math.max(0, this.mpRespawnTimer - clampedDt);
    }

    if (moveResult.jumped) {
      this.audio.playJump();
    }
    if (moveResult.landed) {
      this.landingDip = -0.048;
      this.audio.playFootstep();
    }

    // Footstep cadence (matching footsteep.gd)
    if (this.player.onGround && moveResult.horizontalSpeed > 1.2) {
      this.walkBobPhase += clampedDt * moveResult.horizontalSpeed * 1.15;
      this.footstepTimer -= clampedDt;
      if (this.footstepTimer <= 0) {
        this.audio.playFootstep();
        this.footstepTimer = Math.max(0.24, 0.72 - 0.036 * this.player.speed);
      }
    } else {
      this.footstepTimer = 0.08;
    }

    if (moveResult.horizontalSpeed > 0.25 && this.tutorialState.active) {
      this.advanceTutorial({ distanceMoved: moveResult.horizontalSpeed * clampedDt });
    }
    if (this.tutorialState.active && this.tutorialState.step === 'complete') {
      this.advanceTutorial({ dt: clampedDt });
    }

    // Reload, Grenade & Medkit triggers from touch bridge
    if (this.touchBridge.reloadQueued) {
      this.touchBridge.reloadQueued = false;
      this.triggerReload();
    }
    if (this.touchBridge.grenadeQueued) {
      this.touchBridge.grenadeQueued = false;
      this.equipGrenadeInHand();
    }
    if (this.touchBridge.medkitQueued) {
      this.touchBridge.medkitQueued = false;
      this.useMedkit();
    }

    // BGMI Medkit channel heal progression (sprinting interrupts heal cleanly)
    if (this.medkitState.active) {
      if (sprintHeld && moveResult.horizontalSpeed > 4.5) {
        cancelMedkitHeal(this.medkitState);
      } else {
        const healStep = stepMedkitHeal(this.medkitState, this.playerHp, Math.min(dt, 0.15), PLAYER_MAX_HP);
        if (healStep.completed) {
          this.playerHp = healStep.nextHp;
          this.pickupToast = {
            id: ++this.pickupIdCounter,
            type: 'hp',
            label: `+${healStep.healed} HP MEDKIT USED`,
          };
          this.pickupToastTimer = 2.0;
          this.audio.playPickup('hp');
          if (this.mode === 'multiplayer' && this.mpStatus === 'connected' && !this.offlineBotMode) {
            this.mpClient.sendMedkitHeal();
          }
          this.pushHud(true);
        }
      }
    }

    // Weapon, Knife & V40 Mini Grenade Cook Timers (Overdrive Surge boosts reload & recovery by +35%!)
    const wState = this.arsenal[this.currentWeapon];
    const wCfg = getWeaponConfig(this.currentWeapon);
    const overdriveScale = this.scorestreak.overdriveActiveTimer > 0 ? 1.35 : 1.0;
    const weaponDt = Math.min(dt, 0.15) * overdriveScale;
    const timerRes = tickWeaponTimers(wState, weaponDt);
    if (timerRes.reloadCompleted) {
      this.pushHud(true);
    }

    if (this.knifeCooldownTimer > 0) {
      this.knifeCooldownTimer = Math.max(0, this.knifeCooldownTimer - weaponDt);
    }
    if (this.knifeSlashTimer > 0) {
      this.knifeSlashTimer = Math.max(0, this.knifeSlashTimer - weaponDt);
    }

    // Auto-reload if holding an empty gun after draw/ammo-pickup while reserve ammo is available
    if (this.activeHandMode === 'weapon' && shouldAutoReload(wState)) {
      this.triggerReload();
    }

    const fireContinuousHeld = this.mouseDownLeft || this.touchBridge.fireHeld;
    const fireTapQueued = this.desktopFireQueued || this.touchBridge.fireQueued;
    const fireHeld = fireContinuousHeld || fireTapQueued;
    this.desktopFireQueued = false;
    this.touchBridge.fireQueued = false;

    // V40 Mini Grenade-in-Hand 5.0-second cook & release-to-throw workflow
    if (this.activeHandMode === 'grenade') {
      const cookRes = stepGrenadeCook(this.grenadeCookState, weaponDt);
      if (cookRes.explodedInHand) {
        this.wasCookingFireHeld = false;
        this.detonateCookedInHand();
      } else if (fireContinuousHeld && !this.grenadeCookState.cooking && this.grenadeCount > 0) {
        startGrenadeCook(this.grenadeCookState);
        this.wasCookingFireHeld = true;
        this.audio.playGrenadePinPull();
        if (this.grenadeHandRig) {
          this.grenadeHandRig.pinRing.visible = false;
          this.grenadeHandRig.lever.rotation.z = -0.78;
        }
        this.pushHud(true);
      } else if (fireTapQueued && !fireContinuousHeld && !this.grenadeCookState.cooking && this.grenadeCount > 0) {
        // Quick click / tap throws V40 Mini immediately with full 5.0-second live countdown!
        this.audio.playGrenadePinPull();
        this.releaseCookedGrenade(GRENADE_FUSE_SECONDS);
      } else if (!fireContinuousHeld && this.wasCookingFireHeld && this.grenadeCookState.cooking) {
        this.releaseCookedGrenade();
      }
    }

    const adsActive =
      this.activeHandMode === 'weapon' &&
      (this.mouseDownRight || this.touchBridge.adsActive || gpAds) &&
      wState.reloadTimer <= 0 &&
      wState.drawTimer <= 0;

    if ((fireHeld || gpFire) && this.activeHandMode !== 'grenade') {
      this.handleShot();
    }

    // Exponential damping for recoil, camera shake, FOV ADS zoom, muzzle flash, and realistic weapon inertia
    this.breathPhase += clampedDt * 1.85;
    const recoilDamp = 1 - Math.exp(-12 * clampedDt);
    this.recoilPitch += (0 - this.recoilPitch) * recoilDamp;
    this.recoilYaw += (0 - this.recoilYaw) * recoilDamp;
    this.weaponKickZ += (0 - this.weaponKickZ) * (1 - Math.exp(-16 * clampedDt));
    this.weaponKickRotX += (0 - this.weaponKickRotX) * (1 - Math.exp(-14 * clampedDt));
    this.weaponKickRotZ += (0 - this.weaponKickRotZ) * (1 - Math.exp(-14 * clampedDt));
    this.swayLagX += (0 - this.swayLagX) * (1 - Math.exp(-10 * clampedDt));
    this.swayLagY += (0 - this.swayLagY) * (1 - Math.exp(-10 * clampedDt));
    this.landingDip += (0 - this.landingDip) * (1 - Math.exp(-11 * clampedDt));
    this.muzzleLight.intensity += (0 - this.muzzleLight.intensity) * (1 - Math.exp(-22 * clampedDt));
    this.explosionLight.intensity +=
      (0 - this.explosionLight.intensity) * (1 - Math.exp(-6 * clampedDt));

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - clampedDt);
      if (this.muzzleFlashTimer === 0) {
        this.muzzleFlashMesh.visible = false;
      }
    }

    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - clampedDt * 2.1);
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - clampedDt);
    }
    if (this.headshotMarkerTimer > 0) {
      this.headshotMarkerTimer = Math.max(0, this.headshotMarkerTimer - clampedDt);
    }
    if (this.killConfirmTimer > 0) {
      this.killConfirmTimer = Math.max(0, this.killConfirmTimer - clampedDt);
    }
    if (this.damagePopups.length > 0) {
      this.damagePopups = stepDamagePopups(this.damagePopups, clampedDt);
    }
    if (this.directionalHitTimer > 0) {
      this.directionalHitTimer = Math.max(0, this.directionalHitTimer - clampedDt);
      if (this.directionalHitTimer <= 0) {
        this.directionalHitAngleDeg = null;
      }
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - clampedDt * 2.2);
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - clampedDt);
    }
    if (this.pickupToastTimer > 0) {
      this.pickupToastTimer = Math.max(0, this.pickupToastTimer - clampedDt);
      if (this.pickupToastTimer === 0) {
        this.pickupToast = null;
      }
    }

    // Camera position + head bob + strafe tilt (matching animation.gd)
    const bobAmp = this.player.onGround && moveResult.horizontalSpeed > 1.0 ? (adsActive ? 0.01 : 0.044) : 0;
    const bobY = Math.sin(this.walkBobPhase) * bobAmp;
    const bobX = Math.cos(this.walkBobPhase * 0.5) * bobAmp * 0.55;

    const shake = this.cameraTrauma * this.cameraTrauma;
    const shakeX = (Math.random() - 0.5) * 0.05 * shake;
    const shakeY = (Math.random() - 0.5) * 0.05 * shake;

    // Hide first-person rifle rig while full-screen 4x Sniper Scope OR OpenSF Third-Person (TPP) is active
    const isSniperScoped =
      this.activeHandMode === 'weapon' && this.currentWeapon === 'lr9_marksman' && adsActive;
    const useTpp = this.cameraView === 'tpp' && !isSniperScoped && !this.mpRespawning;
    this.weaponRig.visible = !isSniperScoped && !useTpp;

    if (useTpp) {
      const rig = this.ensureLocalTppRig();
      rig.root.visible = true;
      updateRemoteSoldierRig(
        rig,
        {
          id: 'local_tpp_self',
          name: this.mpPlayerName || 'OPERATIVE',
          team: this.mpTeam,
          characterId: this.mpCharacterId,
          outfitId: this.mpOutfitId,
          x: this.player.x,
          y: this.player.y,
          z: this.player.z,
          yaw: this.player.yaw,
          pitch: this.player.pitch,
          crouch: crouchHeld || slideStep.active,
          weaponId: this.currentWeapon,
          hp: this.playerHp,
          maxHp: PLAYER_MAX_HP,
          alive: true,
          kills: this.zombieKills,
          deaths: 0,
        },
        clampedDt,
      );

      // Over-the-shoulder OpenSF / BGMI Third-Person camera with obstacle collision pullback
      const backDist = adsActive ? 1.85 : 3.25;
      const rightOffset = 0.56;
      const pivotY = this.player.y + this.player.eyeHeight + 0.14;
      const sinY = Math.sin(this.player.yaw);
      const cosY = Math.cos(this.player.yaw);
      const cosP = Math.cos(this.player.pitch * 0.65);
      const sinP = Math.sin(this.player.pitch * 0.65);

      const desiredX = this.player.x + sinY * backDist * cosP + cosY * rightOffset;
      const desiredY = Math.max(0.55, pivotY - sinP * backDist + 0.32);
      const desiredZ = this.player.z + cosY * backDist * cosP - sinY * rightOffset;

      this.tppRayOrigin.set(this.player.x, pivotY, this.player.z);
      this.tppRayDir.set(desiredX - this.player.x, desiredY - pivotY, desiredZ - this.player.z);
      const fullDist = this.tppRayDir.length();
      let safeDist = fullDist;
      if (fullDist > 0.05) {
        this.tppRayDir.divideScalar(fullDist);
        this.raycaster.set(this.tppRayOrigin, this.tppRayDir);
        this.raycaster.far = fullDist;
        const hits = this.raycaster.intersectObjects(this.arenaShootables, false);
        if (hits.length > 0) {
          safeDist = Math.max(0.75, hits[0].distance - 0.3);
        }
        this.raycaster.far = Infinity;
      }

      this.camera.position.set(
        this.tppRayOrigin.x + this.tppRayDir.x * safeDist + shakeX,
        this.tppRayOrigin.y + this.tppRayDir.y * safeDist + shakeY,
        this.tppRayOrigin.z + this.tppRayDir.z * safeDist,
      );
    } else {
      if (this.localTppRig) {
        this.localTppRig.root.visible = false;
      }
      this.camera.position.set(
        this.player.x + bobX * Math.cos(this.player.yaw) + shakeX,
        this.player.y + this.player.eyeHeight + bobY + shakeY,
        this.player.z - bobX * Math.sin(this.player.yaw),
      );
    }

    const targetRoll = -moveX * 0.032 + slideStep.cameraRollRad; // Strafe + tactical slide tilt
    this.camera.rotation.y = this.player.yaw + this.recoilYaw;
    this.camera.rotation.x = Math.max(
      -1.48,
      Math.min(1.48, this.player.pitch + this.recoilPitch),
    );
    this.camera.rotation.z += (targetRoll - this.camera.rotation.z) * (1 - Math.exp(-10 * clampedDt));

    // Smooth ADS FOV zoom + tactical slide / Overdrive dynamic FOV widening
    const overdriveFov = this.scorestreak.overdriveActiveTimer > 0 ? 4 : 0;
    const targetFov = adsActive
      ? wCfg.adsFov
      : (sprintHeld && moveZ < -0.2 ? 75 : 70) + slideStep.fovBoostDeg + overdriveFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-18 * clampedDt));
      this.camera.updateProjectionMatrix();
    }

    // Viewmodel positioning with realistic breathing sway, turn inertia lag, sprint tilt, and landing dip
    const isPortrait = this.camera.aspect < 0.75;
    const isSprintingForward = sprintHeld && !crouchHeld && moveZ < -0.2 && !fireHeld && !adsActive;
    const breathAmp = adsActive ? 0.0018 : 0.0055;
    const breathX = Math.cos(this.breathPhase * 0.65) * breathAmp;
    const breathY = Math.sin(this.breathPhase * 1.3) * breathAmp;

    const baseHipX = isPortrait ? 0.08 : 0.14;
    const baseHipY = isPortrait ? -0.15 : -0.14;
    const baseHipZ = isPortrait ? -0.36 : -0.34;
    const targetRigX = (adsActive ? 0.0 : baseHipX) + breathX + this.swayLagX * (adsActive ? 0.28 : 1);
    const targetRigY =
      (adsActive ? -0.095 : isSprintingForward ? -0.19 : baseHipY) +
      breathY +
      this.swayLagY * (adsActive ? 0.28 : 1) +
      this.landingDip;
    const targetRigZ = adsActive ? -0.26 : baseHipZ;
    const targetRigPitch = (isSprintingForward ? -0.28 : 0) + this.weaponKickRotX;
    const targetRigYaw = (isSprintingForward ? 0.24 : 0) + this.swayLagX * 1.4;
    const targetRigRoll = -moveX * 0.055 + this.weaponKickRotZ;
    const rigBlend = 1 - Math.exp(-18 * clampedDt);

    this.weaponRig.position.x += (targetRigX + bobX * 0.48 - this.weaponRig.position.x) * rigBlend;
    this.weaponRig.position.y += (targetRigY + bobY * 0.52 - this.weaponRig.position.y) * rigBlend;
    this.weaponRig.position.z += (targetRigZ + this.weaponKickZ - this.weaponRig.position.z) * rigBlend;
    this.weaponRig.rotation.x += (targetRigPitch - this.weaponRig.rotation.x) * rigBlend;
    this.weaponRig.rotation.y += (targetRigYaw - this.weaponRig.rotation.y) * rigBlend;
    this.weaponRig.rotation.z += (targetRigRoll - this.weaponRig.rotation.z) * rigBlend;

    // Animate V40 Mini Grenade in-hand (cock back while cooking + blinking armed LED + throw whip)
    if (this.activeHandMode === 'grenade' && this.grenadeHandRig) {
      const cooking = this.grenadeCookState.cooking;
      const throwT = this.grenadeCookState.throwAnimTimer / 0.28;
      const targetGx = cooking ? 0.06 : 0.02;
      const targetGy = cooking ? 0.045 : throwT > 0 ? -0.09 : -0.02;
      const targetGz = cooking ? 0.05 : throwT > 0 ? -0.22 : -0.06;
      const gp = this.grenadeHandRig.grenadePivot;
      gp.position.x += (targetGx - gp.position.x) * (1 - Math.exp(-16 * clampedDt));
      gp.position.y += (targetGy - gp.position.y) * (1 - Math.exp(-16 * clampedDt));
      gp.position.z += (targetGz - gp.position.z) * (1 - Math.exp(-18 * clampedDt));
      gp.rotation.x += ((cooking ? 0.42 : throwT > 0 ? -0.95 : 0) - gp.rotation.x) * (1 - Math.exp(-16 * clampedDt));
      if (cooking) {
        const blinkRate = this.grenadeCookState.fuseRemaining < 1.5 ? 20 : 8;
        this.grenadeHandRig.fuseLed.visible =
          Math.sin(this.grenadeCookState.fuseRemaining * blinkRate * Math.PI) > 0;
      } else {
        this.grenadeHandRig.fuseLed.visible = false;
      }
    }

    // Animate Combat Knife diagonal slash & thrust arc smoothly
    if (this.activeHandMode === 'knife' && this.knifeHandRig) {
      const kp = this.knifeHandRig.knifePivot;
      if (this.knifeSlashTimer > 0) {
        const progress = 1 - this.knifeSlashTimer / KNIFE_SLASH_DURATION;
        const arc = Math.sin(progress * Math.PI);
        kp.position.set(
          0.03 - arc * 0.22 * this.knifeSlashParity,
          -0.04 + arc * 0.055,
          -0.05 - arc * 0.16,
        );
        kp.rotation.set(
          -arc * 0.55,
          arc * 0.85 * this.knifeSlashParity,
          arc * 0.92 * this.knifeSlashParity,
        );
      } else {
        kp.position.x += (0.03 - kp.position.x) * (1 - Math.exp(-14 * clampedDt));
        kp.position.y += (-0.04 - kp.position.y) * (1 - Math.exp(-14 * clampedDt));
        kp.position.z += (-0.05 - kp.position.z) * (1 - Math.exp(-14 * clampedDt));
        kp.rotation.x += (0 - kp.rotation.x) * (1 - Math.exp(-14 * clampedDt));
        kp.rotation.y += (0 - kp.rotation.y) * (1 - Math.exp(-14 * clampedDt));
        kp.rotation.z += (0 - kp.rotation.z) * (1 - Math.exp(-14 * clampedDt));
      }
    }

    // Update active weapon GLTF animation mixer (settle back to ready pose when reload finishes)
    if (timerRes.reloadCompleted) {
      this.settleWeaponReadyPose(this.currentWeapon);
    }
    const activeVis = this.weaponVisuals.get(this.currentWeapon);
    if (activeVis?.mixer) {
      activeVis.mixer.update(clampedDt);
    }

    // Update Zombies AI, Animations, Melee Attacks, and Wave Progression
    const zombieLogics = this.zombies.map((z) => z.logic);
    let livingZombies = 0;
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (this.tutorialState.active) {
        // Tutorial Practice Zombie stands ready in place facing the player so they can aim & kill cleanly
        if (!z.logic.dead) {
          z.logic.yaw = Math.atan2(this.player.x - z.logic.x, this.player.z - z.logic.z);
          z.logic.walkPhase += clampedDt * 1.4;
          if (z.logic.hitFlashTimer > 0) z.logic.hitFlashTimer = Math.max(0, z.logic.hitFlashTimer - clampedDt);
        } else {
          z.logic.deathTimer += clampedDt;
        }
        animateZombieRig(z.rig, z.logic, this.camera.position);
        if (this.tutorialTargetRing && !z.logic.dead) {
          this.tutorialTargetRing.rotation.z += clampedDt * 1.6;
        }
      } else {
        const aiRes = stepZombieAi(
          z.logic,
          this.player.x,
          this.player.z,
          this.obstacles,
          zombieLogics,
          clampedDt,
        );
        animateZombieRig(z.rig, z.logic, this.camera.position);

        if (aiRes.attackedPlayer) {
          const dmgRes = applyPlayerDamage(this.playerHp, aiRes.damage);
          this.playerHp = dmgRes.hp;
          this.damageFlash = 1.0;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
          this.triggerDirectionalHit(z.logic.x, z.logic.z);
          this.audio.playPlayerHurt();
          if (dmgRes.dead) {
            this.setPhase('gameover');
            return;
          }
          this.pushHud(true);
        }
      }

      if (!z.logic.dead) {
        livingZombies += 1;
      } else if (z.logic.deathTimer > 5.5) {
        // Sink corpse cleanly into floor and remove
        this.scene.remove(z.rig.root);
        this.zombies.splice(i, 1);
      }
    }

    if (livingZombies > 0) {
      this.groanTimer -= clampedDt;
      if (this.groanTimer <= 0) {
        this.groanTimer = 4.2 + Math.random() * 4.5;
        this.audio.playZombieGroan();
      }
    } else if (this.nextWaveDelay > 0) {
      this.nextWaveDelay -= clampedDt;
      if (this.nextWaveDelay <= 0) {
        const nextWave = this.wave + 1;
        if (nextWave % 2 === 1) {
          this.spawnBarrels();
        }
        this.spawnZombieWave(nextWave);
      }
    }

    // Step active 3D Frag Grenades (ballistic arc, wall/floor bounce, blinking fuse & explosion)
    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      const step = stepGrenadePhysics(g.logic, this.obstacles, clampedDt);
      g.mesh.position.set(g.logic.x, g.logic.y, g.logic.z);
      g.mesh.rotation.x += clampedDt * 8.5;
      g.mesh.rotation.z += clampedDt * 6.2;
      const blinkRate = g.logic.fuseRemaining < 0.8 ? 22 : 9;
      g.fuseLed.visible = Math.sin(g.logic.fuseRemaining * blinkRate * Math.PI) > 0;

      if (step.bounced) {
        this.audio.playBarrelImpact();
      }
      if (step.explodedNow) {
        this.activeGrenades.splice(i, 1);
        this.detonateGrenade(g);
      }
    }

    // Sync local player state OR run local Offline Bot AI simulation, then animate 3D soldiers
    if (this.mode === 'multiplayer') {
      if (this.offlineBotMode) {
        const wallTimerDt = Math.min(Math.max(dt, 0), 0.25);
        this.stepOfflineBots(clampedDt, wallTimerDt);
      } else if (this.mpStatus === 'connected' && !this.mpRespawning) {
        this.mpClient.sendPlayerState({
          x: this.player.x,
          y: this.player.y,
          z: this.player.z,
          yaw: this.player.yaw,
          pitch: this.player.pitch,
          crouch: crouchHeld,
          weaponId: this.currentWeapon,
        });
      }
      for (const entry of this.remotePlayers.values()) {
        updateRemoteSoldierRig(entry.rig, entry.state, clampedDt);
      }
      // Smoothly transition expired kill feed entries into slide-out state, then prune
      if (this.mpKillFeed.length > 0) {
        const reconciled = reconcileKillFeedItems(this.mpKillFeed, performance.now());
        if (reconciled.changed) {
          this.mpKillFeed = reconciled.items;
          this.pushHud(true);
        }
      }
    }

    // Update Pickups (hover, spin, magnet-collect HP Medkits, Pouch Medkits, Ammo Crates & Grenades)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += clampedDt;
      p.cratePivot.rotation.y += clampedDt * 2.1;
      p.cratePivot.position.y = 0.42 + Math.sin(p.age * 3.4) * 0.09;
      p.ring.scale.setScalar(0.92 + Math.sin(p.age * 4.2) * 0.1);

      const distToPlayer = Math.hypot(this.player.x - p.x, this.player.z - p.z);
      if (distToPlayer < 2.35) {
        let collected = false;
        if (p.type === 'hp') {
          if (this.playerHp < PLAYER_MAX_HP - 5) {
            const healRes = applyPlayerHeal(this.playerHp, HP_PICKUP_AMOUNT, PLAYER_MAX_HP);
            this.playerHp = healRes.hp;
            this.pickupToast = {
              id: p.id,
              type: 'hp',
              label: `+${healRes.healed} HP MEDKIT`,
            };
            this.pickupToastTimer = 2.0;
            this.audio.playPickup('hp');
            collected = true;
          } else if (this.medkitState.count < MAX_MEDKITS) {
            this.medkitState.count += 1;
            this.pickupToast = {
              id: p.id,
              type: 'hp',
              label: '+1 MEDKIT PACK',
            };
            this.pickupToastTimer = 2.0;
            this.audio.playPickup('hp');
            collected = true;
          }
        } else {
          const ammoRes = applyAmmoPickup(this.arsenal, this.currentWeapon);
          let addedGrenade = false;
          if (this.grenadeCount < MAX_GRENADES) {
            this.grenadeCount += 1;
            addedGrenade = true;
          }
          if (ammoRes.totalAdded > 0 || addedGrenade) {
            const ammoLabel =
              ammoRes.activeAdded > 0
                ? `+${ammoRes.activeAdded} AMMO`
                : ammoRes.totalAdded > 0
                  ? `+${ammoRes.totalAdded} AMMO`
                  : '';
            this.pickupToast = {
              id: p.id,
              type: 'ammo',
              label: addedGrenade
                ? ammoLabel
                  ? `${ammoLabel} · +1 GRENADE`
                  : '+1 FRAG GRENADE'
                : ammoLabel,
            };
            this.pickupToastTimer = 2.0;
            this.audio.playPickup('ammo');
            collected = true;
          }
        }

        if (collected) {
          this.scene.remove(p.group);
          this.pickups.splice(i, 1);
          this.pushHud(true);
          continue;
        }
      }

      if (p.age > 34) {
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
      }
    }

    // Update barrels (hit jiggle + chain-reaction explosion timer)
    for (const b of this.barrelInstances) {
      if (b.shakeTimer > 0) {
        b.shakeTimer = Math.max(0, b.shakeTimer - clampedDt);
        const s = b.shakeTimer * 0.35;
        b.visualRoot.position.set((Math.random() - 0.5) * s, 0, (Math.random() - 0.5) * s);
      } else if (b.visualRoot.position.x !== 0 || b.visualRoot.position.z !== 0) {
        b.visualRoot.position.set(0, 0, 0);
      }

      if (b.pendingChainTimer > 0) {
        b.pendingChainTimer -= clampedDt;
        if (b.pendingChainTimer <= 0) {
          b.pendingChainTimer = 0;
          // Chain-reaction splash damage to nearby unexploded barrels
          for (const other of this.barrelInstances) {
            if (other === b || other.logic.exploded) continue;
            const dist = Math.hypot(other.logic.x - b.logic.x, other.logic.z - b.logic.z);
            if (dist <= BARREL_BLAST_RADIUS) {
              const dmg = computeBarrelSplashDamage(dist);
              if (dmg > 0) {
                const res = applyBarrelDamage(other.logic, dmg);
                if (res.justExploded) {
                  this.detonateBarrel(other);
                }
              }
            }
          }
        }
      }
    }

    // Update pooled particles
    let particlesDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      particlesDirty = true;
      p.life -= clampedDt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * clampedDt;
      p.x += p.vx * clampedDt;
      p.y = Math.max(0.05, p.y + p.vy * clampedDt);
      p.z += p.vz * clampedDt;
      const t = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(Math.max(0.01, p.size * t));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setRGB(p.r, p.g, p.b));
    }
    if (particlesDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Update ejected brass shell casings
    let shellsDirty = false;
    for (let i = 0; i < MAX_SHELLS; i++) {
      const s = this.shells[i];
      if (!s.active) continue;
      shellsDirty = true;
      s.life -= clampedDt;
      if (s.life <= 0) {
        s.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.shellMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      s.vy -= 18 * clampedDt;
      s.x += s.vx * clampedDt;
      s.y += s.vy * clampedDt;
      s.z += s.vz * clampedDt;
      if (s.y < 0.015) {
        s.y = 0.015;
        s.vy = -s.vy * 0.35;
        s.vx *= 0.65;
        s.vz *= 0.65;
        s.vrx *= 0.5;
        s.vry *= 0.5;
      }
      s.rx += s.vrx * clampedDt;
      s.ry += s.vry * clampedDt;
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.rx, s.ry, s.rz);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.shellMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (shellsDirty) {
      this.shellMesh.instanceMatrix.needsUpdate = true;
    }

    // Update tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= clampedDt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        this.tracers.splice(i, 1);
      }
    }
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushMs < 110) return;
    this.lastHudPushMs = now;

    const wState = this.arsenal[this.currentWeapon];
    const wCfg = getWeaponConfig(this.currentWeapon);
    const remainingBarrels = this.barrelInstances.filter((b) => !b.logic.exploded).length;
    const remainingZombies = this.zombies.filter((z) => !z.logic.dead).length;

    const adsActive =
      (this.mouseDownRight || this.touchBridge.adsActive) &&
      wState.reloadTimer <= 0 &&
      wState.drawTimer <= 0;
    const isCrouching =
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight') ||
      this.keys.has('KeyC') ||
      this.touchBridge.crouch;
    const isSprinting =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchBridge.sprint ||
      this.touchBridge.autoSprint;

    const weaponAmmoMap: Record<WeaponId, { bullets: number; ammo: number }> = {
      mk_23: { bullets: this.arsenal.mk_23.bullets, ammo: this.arsenal.mk_23.ammo },
      glock_17: { bullets: this.arsenal.glock_17.bullets, ammo: this.arsenal.glock_17.ammo },
      kriss: { bullets: this.arsenal.kriss.bullets, ammo: this.arsenal.kriss.ammo },
      lr9_marksman: { bullets: this.arsenal.lr9_marksman.bullets, ammo: this.arsenal.lr9_marksman.ammo },
    };

    const waveDiff = computeWaveDifficulty(this.wave);
    const remoteList = Array.from(this.remotePlayers.values()).map((e) => e.state);
    const minimap = buildMinimapState(
      this.player,
      this.zombies.map((z) => z.logic),
      this.pickups,
      this.scorestreak.uavActiveTimer > 0 ? 52 : undefined,
      remoteList,
    );

    const medkitProgress = this.medkitState.active
      ? Math.max(0, Math.min(1, 1 - this.medkitState.timer / Math.max(0.01, this.medkitState.duration)))
      : 0;

    // Live 5.0-second grenade timer: active while cooking in hand OR while local thrown grenade is armed
    let grenadeFuseLeft = 0;
    if (this.activeHandMode === 'grenade' && this.grenadeCookState.cooking) {
      grenadeFuseLeft = Number(this.grenadeCookState.fuseRemaining.toFixed(1));
    } else if (this.activeGrenades.length > 0) {
      const localOwner = this.mode === 'multiplayer' && this.mpSelfId ? this.mpSelfId : 'local';
      let minFuse = Infinity;
      for (const ag of this.activeGrenades) {
        if (ag.logic.ownerId === localOwner && !ag.logic.exploded && ag.logic.fuseRemaining > 0) {
          minFuse = Math.min(minFuse, ag.logic.fuseRemaining);
        }
      }
      if (Number.isFinite(minFuse)) {
        grenadeFuseLeft = Number(minFuse.toFixed(1));
      }
    }

    const tutMeta = getTutorialStepMeta(this.tutorialState.step);
    const displayLabel =
      this.activeHandMode === 'knife'
        ? 'COMBAT KNIFE'
        : this.activeHandMode === 'grenade'
          ? 'V40 MINI FRAG'
          : wCfg.label;
    const displayRole =
      this.activeHandMode === 'knife'
        ? 'MELEE BLADE'
        : this.activeHandMode === 'grenade'
          ? '5s FRAG GRENADE'
          : wCfg.role;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      activeHandMode: this.activeHandMode,
      weaponId: this.currentWeapon,
      weaponLabel: displayLabel,
      weaponRole: displayRole,
      bullets: wState.bullets,
      ammo: wState.ammo,
      maxBullets: wState.maxBullets,
      ammoTier: getAmmoColorTier(wState.bullets, wState.maxBullets),
      weaponAmmoMap,
      isReloading: this.activeHandMode === 'weapon' && wState.reloadTimer > 0,
      reloadProgress:
        this.activeHandMode === 'weapon' && wState.reloadTimer > 0
          ? 1 - wState.reloadTimer / Math.max(0.01, wCfg.reloadDuration)
          : 0,
      isAds: this.activeHandMode === 'weapon' && adsActive,
      isCrouching,
      isSprinting,
      isSliding: this.slideState.active,
      slideCooldownLeft: Number(this.slideState.cooldown.toFixed(1)),
      glooWallCharges: this.glooWallCharges,
      glooWallMaxCharges: GLOO_WALL_MAX_CHARGES,
      glooWallCooldownLeft: Number(this.glooWallCooldown.toFixed(1)),
      scorestreakPoints: this.scorestreak.points,
      scorestreakReady: this.scorestreak.readyType,
      uavActiveTimer: Number(this.scorestreak.uavActiveTimer.toFixed(1)),
      overdriveActiveTimer: Number(this.scorestreak.overdriveActiveTimer.toFixed(1)),
      weaponSkinId: this.weaponSkinId,
      playerHp: this.playerHp,
      playerMaxHp: PLAYER_MAX_HP,
      damageFlash: this.damageFlash,
      grenadeCount: this.grenadeCount,
      grenadeCooking: this.activeHandMode === 'grenade' && this.grenadeCookState.cooking,
      grenadeFuseLeft,
      grenadeFuseMax: GRENADE_FUSE_SECONDS,
      medkitCount: this.medkitState.count,
      isHealingMedkit: this.medkitState.active,
      medkitProgress,
      medkitTimeLeft: this.medkitState.active ? Number(this.medkitState.timer.toFixed(1)) : 0,
      wave: this.wave,
      waveBannerTimer: this.waveBannerTimer,
      waveSpeedMultiplier: waveDiff.speedMultiplier,
      waveDamageMultiplier: waveDiff.damageMultiplier,
      waveThreatLevel: waveDiff.threatLevel,
      zombiesRemaining: remainingZombies,
      zombiesTotalInWave: this.zombiesTotalInWave,
      zombieKills: this.zombieKills,
      headshots: this.headshots,
      barrelsRemaining: remainingBarrels,
      barrelsTotal: this.barrelInstances.length,
      destroyedCount: this.destroyedCount,
      hitMarkerTimer: this.hitMarkerTimer,
      headshotMarkerTimer: this.headshotMarkerTimer,
      killConfirmTimer: this.killConfirmTimer,
      killConfirmHeadshot: this.killConfirmHeadshot,
      damagePopups: this.damagePopups,
      directionalHitAngleDeg: this.directionalHitAngleDeg,
      directionalHitTimer: this.directionalHitTimer,
      killStreakBanner: this.killStreakBanner,
      pickupToast: this.pickupToast,
      activeEmote: this.activeEmote,
      minimap,
      multiplayer: {
        status: this.mpStatus,
        errorMessage: this.mpError,
        roomCode: this.mpRoomCode,
        roomType: this.mpRoomType,
        isOfflineBotMatch: this.offlineBotMode !== null,
        botMode: this.offlineBotMode,
        playerName: this.mpPlayerName,
        selfId: this.mpSelfId,
        team: this.mpTeam,
        redScore: this.mpRedScore,
        blueScore: this.mpBlueScore,
        onlineCount: this.mpStatus === 'connected' ? this.remotePlayers.size + 1 : 0,
        respawning: this.mpRespawning,
        respawnSecondsLeft: this.mpRespawning
          ? Math.max(
              0,
              Math.ceil(
                this.offlineBotMode
                  ? this.offlineBotMode === 'bot_1v1'
                    ? this.offlineDuelBreakTimer
                    : this.offlinePlayerRespawnTimer
                  : this.mpRespawnTimer,
              ),
            )
          : 0,
        killedByName: this.mpRespawning ? this.mpKilledByName : null,
        killFeed: this.mpKillFeed,
        chatMessages: this.mpChatMessages,
        duel: { ...this.duelHud },
        tdmVictory: { ...this.tdmVictoryHud },
      },
      tutorial: {
        active: this.tutorialState.active,
        step: this.tutorialState.step,
        stepNumber: tutMeta.stepNumber,
        totalSteps: tutMeta.totalSteps,
        badge: tutMeta.badge,
        title: tutMeta.title,
        instruction: tutMeta.instruction,
        controlHintDesktop: tutMeta.controlHintDesktop,
        controlHintMobile: tutMeta.controlHintMobile,
        highlight: tutMeta.highlight,
      },
      cameraView: this.cameraView,
      bomb: { ...this.bombState },
      pointerLocked: this.pointerLocked,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const frameMs = now - this.lastTimeMs;
    const dt = frameMs / 1000;
    this.lastTimeMs = now;

    // Always-On Adaptive FPS Booster keeps frame rate smooth on mobile & PC automatically
    const boostRes = stepFpsBooster(this.fpsBooster, frameMs, this.isSoftwareGl);
    if (boostRes.pixelRatioChanged) {
      this.renderer.setPixelRatio(this.fpsBooster.pixelRatio);
    }
    if (boostRes.shadowsChanged) {
      this.renderer.shadowMap.enabled = this.fpsBooster.shadowsEnabled;
    }

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.pushHud(false);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.mpClient.disconnect();
    this.clearRemotePlayers();
    this.clearGrenades();
    this.clearGlooWalls();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    } else {
      window.removeEventListener('resize', this.onResize);
    }

    for (const d of this.disposables) {
      d.dispose();
    }
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
