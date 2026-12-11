import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FpsEngine, type HudSnapshot } from './game/fpsEngine';
import {
  clampAudioMix,
  clampCareerProfile,
  clampHitFeedback,
  clampHudLayout,
  createInitialBombState,
  DEFAULT_AUDIO_MIX,
  DEFAULT_CAREER_PROFILE,
  DEFAULT_GRAPHICS_MODE,
  DEFAULT_HIT_FEEDBACK,
  DEFAULT_HUD_LAYOUT,
  DEFAULT_TOUCH_SENSITIVITY,
  detectIsTouchDevice,
  GLOO_WALL_MAX_CHARGES,
  GLOO_WALL_START_CHARGES,
  INITIAL_DUEL_HUD,
  INITIAL_GRENADES,
  INITIAL_MEDKITS,
  INITIAL_MINIMAP_SNAPSHOT,
  INITIAL_TDM_VICTORY,
  isBotLobbyMode,
  PLAYER_MAX_HP,
  recordCareerMatchDelta,
  resetSingleHudControl,
  sanitizeGraphicsMode,
  sanitizePlayerName,
  sanitizeRoomCode,
  shouldShowRotateOverlay,
  updateSingleHudControl,
  type AudioMixSettings,
  type BotMatchMode,
  type CareerProfile,
  type EmoteId,
  type GraphicsModeId,
  type HeadshotSoundId,
  type HitFeedbackSettings,
  type HitmarkerSoundId,
  type HudControlConfig,
  type HudControlId,
  type HudLayoutSettings,
  type LobbyCharacterId,
  type LobbyModeId,
  type OutfitId,
  type QuickMatchMode,
  type WeaponId,
  type WeaponSkinId,
} from './game/fpsRules';
import {
  SocialClient,
  type IncomingDuelChallenge,
  type IncomingFriendRequest,
  type OnlineSocialUser,
  type SavedFriend,
  type SocialStatus,
} from './game/socialClient';
import type { User } from 'firebase/auth';
import {
  createCloudPlayerProfile,
  loadCloudPlayerProfile,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuthState,
  updateCloudPlayerLoadout,
  updateCloudPlayerStats,
} from './firebase';
import { GameHud } from './components/GameHud';
import { MobileControlsOverlay } from './components/MobileControlsOverlay';
import { TitleAndPauseModals } from './components/TitleAndPauseModals';
import { RotateDeviceOverlay } from './components/RotateDeviceOverlay';
import { HudCustomizeModal } from './components/HudCustomizeModal';
import { LoadingScreen } from './components/LoadingScreen';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { BgmiLobby } from './components/BgmiLobby';
import { LoginAndNameGate, type AuthGateStage } from './components/LoginAndNameGate';
import { OfflineIndicator } from './components/AndroidAppModal';
import { SocialFriendsModal, SocialInviteToast } from './components/SocialFriendsModal';
import { DuelOverlay } from './components/DuelOverlay';
import { TdmVictoryOverlay } from './components/TdmVictoryOverlay';

const HUD_STORAGE_KEY = 'fps_hud_layout_v1';
const AUDIO_STORAGE_KEY = 'fps_audio_mix_v1';
const HIT_FEEDBACK_STORAGE_KEY = 'fps_hit_feedback_v1';
const GRAPHICS_STORAGE_KEY = 'deadly_world_graphics_mode_v1';
const CAREER_STORAGE_KEY = 'dw_career_profile_v1';
const GUEST_SESSION_KEY = 'dw_guest_session_v1';
const TUTORIAL_DONE_KEY = 'mobile_india_tutorial_done_v1';
const SOCIAL_FRIENDS_STORAGE_KEY = 'mobile_india_friends_v1';
const SOCIAL_UID_STORAGE_KEY = 'mobile_india_social_uid_v1';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'solo',
  activeHandMode: 'weapon',
  weaponId: 'mk_23',
  weaponLabel: 'MK 23',
  weaponRole: 'Heavy Pistol',
  bullets: 12,
  ammo: 36,
  maxBullets: 12,
  ammoTier: 'normal',
  weaponAmmoMap: {
    mk_23: { bullets: 12, ammo: 36 },
    glock_17: { bullets: 12, ammo: 48 },
    kriss: { bullets: 32, ammo: 64 },
    lr9_marksman: { bullets: 8, ammo: 24 },
  },
  isReloading: false,
  reloadProgress: 0,
  isAds: false,
  isCrouching: false,
  isSprinting: false,
  isSliding: false,
  slideCooldownLeft: 0,
  glooWallCharges: GLOO_WALL_START_CHARGES,
  glooWallMaxCharges: GLOO_WALL_MAX_CHARGES,
  glooWallCooldownLeft: 0,
  scorestreakPoints: 0,
  scorestreakReady: 'none',
  uavActiveTimer: 0,
  overdriveActiveTimer: 0,
  weaponSkinId: 'tactical_matte',
  playerHp: PLAYER_MAX_HP,
  playerMaxHp: PLAYER_MAX_HP,
  damageFlash: 0,
  grenadeCount: INITIAL_GRENADES,
  grenadeCooking: false,
  grenadeFuseLeft: 0,
  grenadeFuseMax: 5.0,
  medkitCount: INITIAL_MEDKITS,
  isHealingMedkit: false,
  medkitProgress: 0,
  medkitTimeLeft: 0,
  wave: 1,
  waveBannerTimer: 0,
  waveSpeedMultiplier: 1,
  waveDamageMultiplier: 1,
  waveThreatLevel: 'Standard',
  zombiesRemaining: 6,
  zombiesTotalInWave: 6,
  zombieKills: 0,
  headshots: 0,
  barrelsRemaining: 9,
  barrelsTotal: 9,
  destroyedCount: 0,
  hitMarkerTimer: 0,
  headshotMarkerTimer: 0,
  killConfirmTimer: 0,
  killConfirmHeadshot: false,
  damagePopups: [],
  directionalHitAngleDeg: null,
  directionalHitTimer: 0,
  pickupToast: null,
  killStreakBanner: null,
  activeEmote: null,
  minimap: INITIAL_MINIMAP_SNAPSHOT,
  multiplayer: {
    status: 'disconnected',
    errorMessage: null,
    roomCode: 'GLOBAL-TDM',
    roomType: 'tdm',
    playerName: 'Operative',
    selfId: null,
    team: 'red',
    redScore: 0,
    blueScore: 0,
    onlineCount: 0,
    respawning: false,
    respawnSecondsLeft: 0,
    killedByName: null,
    killFeed: [],
    chatMessages: [],
    duel: { ...INITIAL_DUEL_HUD },
    tdmVictory: { ...INITIAL_TDM_VICTORY },
    isOfflineBotMatch: false,
    botMode: null,
  },
  tutorial: {
    active: false,
    step: 'move',
    stepNumber: 1,
    totalSteps: 6,
    badge: 'STEP 1 · MOVEMENT',
    title: 'AAGE BADHO (MOVE FORWARD)',
    instruction: 'Aage badhne ke liye W key ya Left Joystick ko aage push karo.',
    controlHintDesktop: 'Press W / A / S / D to Walk',
    controlHintMobile: 'Push Left Joystick Forward',
    highlight: 'move',
  },
  cameraView: 'fpp',
  bomb: createInitialBombState(false),
  pointerLocked: false,
};

function probeDeviceIsMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return detectIsTouchDevice({
    hasTouchPoints: (navigator.maxTouchPoints ?? 0) > 0,
    coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    userAgent: navigator.userAgent ?? '',
  });
}

function loadSavedHudLayout(): HudLayoutSettings {
  try {
    const raw = window.localStorage.getItem(HUD_STORAGE_KEY);
    if (!raw) return DEFAULT_HUD_LAYOUT;
    return clampHudLayout(JSON.parse(raw) as Partial<HudLayoutSettings>);
  } catch {
    return DEFAULT_HUD_LAYOUT;
  }
}

function loadSavedAudioMix(): AudioMixSettings {
  try {
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return DEFAULT_AUDIO_MIX;
    return clampAudioMix(JSON.parse(raw) as Partial<AudioMixSettings>);
  } catch {
    return DEFAULT_AUDIO_MIX;
  }
}

function loadSavedCareerProfile(): CareerProfile {
  try {
    const raw = window.localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAREER_PROFILE };
    return clampCareerProfile(JSON.parse(raw) as Partial<CareerProfile>);
  } catch {
    return { ...DEFAULT_CAREER_PROFILE };
  }
}

function loadSavedGraphicsMode(): GraphicsModeId {
  try {
    const raw = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (!raw) return DEFAULT_GRAPHICS_MODE;
    return sanitizeGraphicsMode(raw);
  } catch {
    return DEFAULT_GRAPHICS_MODE;
  }
}

function loadSavedHitFeedback(): HitFeedbackSettings {
  try {
    const raw = window.localStorage.getItem(HIT_FEEDBACK_STORAGE_KEY);
    if (!raw) return DEFAULT_HIT_FEEDBACK;
    return clampHitFeedback(JSON.parse(raw) as Partial<HitFeedbackSettings>);
  } catch {
    return DEFAULT_HIT_FEEDBACK;
  }
}

function loadSavedFriends(): SavedFriend[] {
  try {
    const raw = window.localStorage.getItem(SOCIAL_FRIENDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedFriend[]) : [];
  } catch {
    return [];
  }
}

function getOrCreateLocalSocialUid(): string {
  try {
    const existing = window.localStorage.getItem(SOCIAL_UID_STORAGE_KEY);
    if (existing && existing.length >= 4) return existing;
    const generated = `op_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(SOCIAL_UID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `op_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FpsEngine | null>(null);
  const userOverrodeTouchRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [detectedIsMobile, setDetectedIsMobile] = useState<boolean>(() => probeDeviceIsMobile());
  // Auto-select Mobile Controls on phones/tablets and PC Controls on desktop!
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => probeDeviceIsMobile());
  const [isPortraitBlocked, setIsPortraitBlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return shouldShowRotateOverlay({
      width: window.innerWidth,
      height: window.innerHeight,
      isTouchDevice: probeDeviceIsMobile(),
    });
  });

  const [audioMix, setAudioMix] = useState<AudioMixSettings>(() => loadSavedAudioMix());
  const [hitFeedback, setHitFeedback] = useState<HitFeedbackSettings>(() => loadSavedHitFeedback());
  const [graphicsMode, setGraphicsMode] = useState<GraphicsModeId>(() => loadSavedGraphicsMode());
  const [career, setCareer] = useState<CareerProfile>(() => loadSavedCareerProfile());
  const [selectedLobbyMode, setSelectedLobbyMode] = useState<LobbyModeId>(() => {
    if (typeof window === 'undefined') return 'solo';
    const params = new URLSearchParams(window.location.search);
    return params.get('room') ? 'multiplayer' : 'solo';
  });
  const [activeRoomCode, setActiveRoomCode] = useState<string>(() => {
    if (typeof window === 'undefined') return 'GLOBAL-TDM';
    const raw = new URLSearchParams(window.location.search).get('room');
    return raw ? sanitizeRoomCode(raw) : 'GLOBAL-TDM';
  });
  const lastTrackedStatsRef = useRef<{ kills: number; headshots: number }>({
    kills: 0,
    headshots: 0,
  });
  const [touchSensitivity, setTouchSensitivity] = useState<number>(DEFAULT_TOUCH_SENSITIVITY);
  const [hudLayout, setHudLayout] = useState<HudLayoutSettings>(() => loadSavedHudLayout());
  const [editingHud, setEditingHud] = useState<boolean>(false);
  const [selectedHudControl, setSelectedHudControl] = useState<HudControlId | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('room')) && params.get('autostart') !== '1';
  });
  const [socialOpen, setSocialOpen] = useState<boolean>(false);
  const [localSocialUid] = useState<string>(() => getOrCreateLocalSocialUid());
  const [socialConnected, setSocialConnected] = useState<boolean>(false);
  const [onlineSocialUsers, setOnlineSocialUsers] = useState<OnlineSocialUser[]>([]);
  const [friends, setFriends] = useState<SavedFriend[]>(() => loadSavedFriends());
  const [friendRequests, setFriendRequests] = useState<IncomingFriendRequest[]>([]);
  const [duelChallenges, setDuelChallenges] = useState<IncomingDuelChallenge[]>([]);
  const [sentFriendIds, setSentFriendIds] = useState<string[]>([]);
  const [sentChallengeIds, setSentChallengeIds] = useState<string[]>([]);
  const [socialToast, setSocialToast] = useState<string | null>(null);
  const [quickMatch, setQuickMatch] = useState<{
    searching: boolean;
    mode: QuickMatchMode;
    queueCount: number;
    startedAt: number | null;
  }>({
    searching: false,
    mode: 'tdm',
    queueCount: 0,
    startedAt: null,
  });
  const socialClientRef = useRef<SocialClient | null>(null);
  const pendingQuickMatchModeRef = useRef<QuickMatchMode | null>(null);
  const socialToastTimerRef = useRef<number | null>(null);
  const careerRef = useRef<CareerProfile>(career);
  careerRef.current = career;
  const [inviteRoomCode] = useState<string | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    const raw = new URLSearchParams(window.location.search).get('room');
    return raw ? sanitizeRoomCode(raw) : undefined;
  });
  const [loadingDone, setLoadingDone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  });
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authStage, setAuthStage] = useState<AuthGateStage>(() => {
    if (typeof window === 'undefined') return 'ready';
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'ready' : 'checking';
  });
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const cloudDocExistsRef = useRef<boolean>(false);
  const justSignedInViaGoogleRef = useRef<boolean>(false);
  const statsSyncTimerRef = useRef<number | null>(null);
  const [, setHudTick] = useState(0);

  const activeSocialUid = firebaseUser?.uid ?? localSocialUid;

  const pushSocialToast = useCallback((message: string) => {
    setSocialToast(message);
    if (socialToastTimerRef.current !== null) {
      window.clearTimeout(socialToastTimerRef.current);
    }
    socialToastTimerRef.current = window.setTimeout(() => {
      setSocialToast(null);
      socialToastTimerRef.current = null;
    }, 3400);
  }, []);

  // Subscribe to real Firebase Auth state & load Firestore player profile
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        setAuthStage('ready');
        return;
      }
    }
    const unsub = subscribeAuthState((user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (user) {
        setAuthStage('checking');
        const forceNameStep = justSignedInViaGoogleRef.current;
        justSignedInViaGoogleRef.current = false;
        void loadCloudPlayerProfile(user.uid)
          .then((cloud) => {
            if (cloud) {
              cloudDocExistsRef.current = true;
              setCareer(cloud);
              engineRef.current?.setLobbyCharacter(cloud.characterId);
              engineRef.current?.setLobbyOutfit(cloud.outfitId);
              engineRef.current?.setLobbyWeapon(cloud.primaryWeapon);
              setAuthStage(cloud.nameConfirmed && !forceNameStep ? 'ready' : 'name');
            } else {
              cloudDocExistsRef.current = false;
              setAuthStage('name');
            }
          })
          .catch(() => {
            cloudDocExistsRef.current = false;
            setAuthStage('name');
          });
      } else {
        cloudDocExistsRef.current = false;
        let guestConfirmed = false;
        try {
          const raw = window.localStorage.getItem(GUEST_SESSION_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as { active?: boolean; nameConfirmed?: boolean };
            guestConfirmed = parsed.active === true && parsed.nameConfirmed === true;
          }
        } catch {
          guestConfirmed = false;
        }
        setAuthStage(guestConfirmed ? 'ready' : 'login');
      }
    });
    return () => unsub();
  }, []);

  // Persist HUD layout settings cleanly
  useEffect(() => {
    try {
      window.localStorage.setItem(HUD_STORAGE_KEY, JSON.stringify(hudLayout));
    } catch {
      // Ignore storage quota errors
    }
  }, [hudLayout]);

  // Smart HUD Edit Pause: pause background simulation in Offline Solo, keep live in Online Multiplayer
  useEffect(() => {
    const activeEdit = editingHud && hud.phase === 'playing';
    engineRef.current?.setHudEditing(activeEdit);
    if (!activeEdit) {
      setSelectedHudControl(null);
    }
  }, [editingHud, hud.phase, hud.mode]);

  // Persist Career Profile & sync 3D Lobby Hero appearance (plus debounced Firestore stats sync)
  useEffect(() => {
    engineRef.current?.setLobbyOutfit(career.outfitId);
    try {
      window.localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(career));
    } catch {
      // Ignore storage quota errors
    }

    if (firebaseUser && cloudDocExistsRef.current && authStage === 'ready') {
      if (statsSyncTimerRef.current !== null) {
        window.clearTimeout(statsSyncTimerRef.current);
      }
      statsSyncTimerRef.current = window.setTimeout(() => {
        void updateCloudPlayerStats(firebaseUser.uid, {
          totalKills: career.totalKills,
          totalHeadshots: career.totalHeadshots,
          bestWave: career.bestWave,
          matchesPlayed: career.matchesPlayed,
        }).catch(() => {});
      }, 2200);
    }
    return () => {
      if (statsSyncTimerRef.current !== null) {
        window.clearTimeout(statsSyncTimerRef.current);
        statsSyncTimerRef.current = null;
      }
    };
  }, [career, firebaseUser, authStage]);

  // Track real live kills, headshots, and waves into persistent Career Profile
  useEffect(() => {
    if (hud.phase !== 'playing' && hud.phase !== 'gameover') {
      lastTrackedStatsRef.current = { kills: 0, headshots: 0 };
      return;
    }
    const prev = lastTrackedStatsRef.current;
    const killsDelta = hud.zombieKills > prev.kills ? hud.zombieKills - prev.kills : 0;
    const hsDelta = hud.headshots > prev.headshots ? hud.headshots - prev.headshots : 0;
    if (killsDelta > 0 || hsDelta > 0 || hud.wave > career.bestWave) {
      lastTrackedStatsRef.current = {
        kills: Math.max(prev.kills, hud.zombieKills),
        headshots: Math.max(prev.headshots, hud.headshots),
      };
      setCareer((c) =>
        recordCareerMatchDelta(c, {
          killsAdded: killsDelta,
          headshotsAdded: hsDelta,
          waveReached: hud.mode === 'solo' ? hud.wave : 1,
        }),
      );
    }
  }, [hud.phase, hud.mode, hud.zombieKills, hud.headshots, hud.wave, career.bestWave]);

  // Persist & apply independent SFX + Background Music audio mix
  useEffect(() => {
    engineRef.current?.setAudioMix(audioMix);
    try {
      window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(audioMix));
    } catch {
      // Ignore storage quota errors
    }
  }, [audioMix]);

  // Persist & apply custom Hit Marker colors, Hitmarker SFX, Headshot Chime & Announcer Audio
  useEffect(() => {
    engineRef.current?.setHitFeedback(hitFeedback);
    try {
      window.localStorage.setItem(HIT_FEEDBACK_STORAGE_KEY, JSON.stringify(hitFeedback));
    } catch {
      // Ignore storage quota errors
    }
  }, [hitFeedback]);

  // Persist accepted Friends list locally
  useEffect(() => {
    try {
      window.localStorage.setItem(SOCIAL_FRIENDS_STORAGE_KEY, JSON.stringify(friends));
    } catch {
      // Ignore storage quota errors
    }
  }, [friends]);

  // Persist & apply 5-tier anti-blur Graphics Mode (Low / Normal / Max / Ultra / Advanced)
  useEffect(() => {
    engineRef.current?.setGraphicsMode(graphicsMode);
    try {
      window.localStorage.setItem(GRAPHICS_STORAGE_KEY, graphicsMode);
    } catch {
      // Ignore storage quota errors
    }
  }, [graphicsMode]);

  // Monitor viewport orientation & pointer capabilities for landscape enforcement + device auto-detection
  useEffect(() => {
    const updateViewportAndDevice = () => {
      const mobile = probeDeviceIsMobile();
      setDetectedIsMobile(mobile);
      if (!userOverrodeTouchRef.current) {
        setTouchEnabled(mobile);
      }
      const portrait = shouldShowRotateOverlay({
        width: window.innerWidth,
        height: window.innerHeight,
        isTouchDevice: mobile,
      });
      setIsPortraitBlocked(portrait);
      if (portrait && engineRef.current && document.body.dataset.state === 'playing') {
        engineRef.current.setPhase('paused');
      }
    };

    updateViewportAndDevice();
    window.addEventListener('resize', updateViewportAndDevice);
    window.addEventListener('orientationchange', updateViewportAndDevice);
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', updateViewportAndDevice);

    return () => {
      window.removeEventListener('resize', updateViewportAndDevice);
      window.removeEventListener('orientationchange', updateViewportAndDevice);
      mq?.removeEventListener?.('change', updateViewportAndDevice);
    };
  }, []);

  // Mount Three.js engine once cleanly (never re-created on React state updates)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new FpsEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engine.setAudioMix(loadSavedAudioMix());
    engine.setHitFeedback(loadSavedHitFeedback());
    engine.setGraphicsMode(loadSavedGraphicsMode());
    const initialCareer = loadSavedCareerProfile();
    engine.setLobbyCharacter(initialCareer.characterId);
    engine.setLobbyOutfit(initialCareer.outfitId);
    engine.setLobbyWeapon(initialCareer.primaryWeapon);
    engine.setWeaponSkin(initialCareer.weaponSkinId);
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    const waveParam = Number(params.get('wave'));
    const modeParam = params.get('mode');
    const roomParam = params.get('room');
    const nameParam = params.get('name');
    const previewVictory = params.get('previewVictory');
    const previewRespawn = params.get('previewRespawn');

    if (params.get('autostart') === '1' && previewRespawn === '1') {
      engine.previewEliminationRespawn(
        sanitizePlayerName(nameParam ?? initialCareer.callsign),
        'KABIR_BOT',
      );
    } else if (params.get('autostart') === '1' && (previewVictory === 'duel' || previewVictory === 'tdm')) {
      engine.previewVictoryScreen(
        previewVictory,
        sanitizePlayerName(nameParam ?? initialCareer.callsign),
      );
    } else if (
      params.get('autostart') === '1' &&
      (modeParam === 'bot_1v1' ||
        modeParam === 'bot_2v2' ||
        modeParam === 'bot_4v4' ||
        modeParam === 'openstrike_foundry' ||
        modeParam === 'opensf_desert_camp')
    ) {
      engine.startOfflineBotMatch(
        modeParam,
        sanitizePlayerName(nameParam ?? initialCareer.callsign),
        {
          characterId: initialCareer.characterId,
          outfitId: initialCareer.outfitId,
          weaponId: modeParam === 'openstrike_foundry' ? 'lr9_marksman' : initialCareer.primaryWeapon,
        },
      );
    } else if (params.get('autostart') === '1' && (modeParam === 'mp' || modeParam === 'duel')) {
      const code = sanitizeRoomCode(
        roomParam ?? (modeParam === 'duel' ? 'DUEL-ARENA' : 'GLOBAL-TDM'),
      );
      engine.joinMultiplayerRoom(code, sanitizePlayerName(nameParam ?? initialCareer.callsign), {
        roomType: modeParam === 'duel' || code.startsWith('DUEL-') ? 'duel_1v1' : 'tdm',
        characterId: initialCareer.characterId,
        outfitId: initialCareer.outfitId,
        weaponId: initialCareer.primaryWeapon,
      });
    } else {
      if (Number.isFinite(waveParam) && waveParam >= 1) {
        engine.startAtWave(waveParam);
      }
      if (params.get('autostart') === '1') {
        engine.setPhase('playing');
      }
    }
    if (params.get('controls') === 'mobile') {
      userOverrodeTouchRef.current = true;
      setTouchEnabled(true);
    } else if (params.get('controls') === 'pc') {
      userOverrodeTouchRef.current = true;
      setTouchEnabled(false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard shortcuts: M = mute, H = HUD Controls Editor, Escape = close modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.code === 'Escape') {
          setMultiplayerOpen(false);
          setSettingsOpen(false);
        }
        return;
      }
      if (e.code === 'Escape') {
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (socialOpen) {
          setSocialOpen(false);
          return;
        }
        if (multiplayerOpen) {
          setMultiplayerOpen(false);
          return;
        }
      }
      if (e.code === 'KeyM') {
        setAudioMix((prev) => ({ ...prev, muted: !prev.muted }));
      } else if (e.code === 'KeyH' && document.body.dataset.state === 'playing') {
        setEditingHud((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen, multiplayerOpen, socialOpen]);

  const handleLoadingComplete = useCallback(() => {
    setLoadingDone(true);
  }, []);

  const handleStartTutorial = useCallback(() => {
    setEditingHud(false);
    setSettingsOpen(false);
    setMultiplayerOpen(false);
    lastTrackedStatsRef.current = { kills: 0, headshots: 0 };
    engineRef.current?.selectWeapon(career.primaryWeapon);
    engineRef.current?.startTutorialMode();
    if (probeDeviceIsMobile()) {
      const orientation = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      orientation?.lock?.('landscape')?.catch?.(() => {});
    }
  }, [career.primaryWeapon]);

  const handleStart = useCallback(() => {
    setEditingHud(false);
    setSettingsOpen(false);
    setMultiplayerOpen(false);
    lastTrackedStatsRef.current = { kills: 0, headshots: 0 };
    setCareer((c) => recordCareerMatchDelta(c, { killsAdded: 0, headshotsAdded: 0, waveReached: 1, matchStarted: true }));
    engineRef.current?.selectWeapon(career.primaryWeapon);
    // First-time play launches direct Main Map + Interactive Zombie Tutorial (flows automatically into Wave 1!)
    let tutorialAlreadyDone = false;
    try {
      tutorialAlreadyDone = window.localStorage.getItem(TUTORIAL_DONE_KEY) === '1';
    } catch {
      tutorialAlreadyDone = false;
    }
    if (!tutorialAlreadyDone) {
      try {
        window.localStorage.setItem(TUTORIAL_DONE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      engineRef.current?.startTutorialMode();
    } else {
      engineRef.current?.startSoloMode();
    }
    // Best-effort landscape orientation lock on mobile touch devices
    if (probeDeviceIsMobile()) {
      const orientation = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      orientation?.lock?.('landscape')?.catch?.(() => {});
    }
  }, [career.primaryWeapon]);

  const handleJoinMultiplayer = useCallback(
    (roomCode: string, playerName: string, forcedRoomType?: 'tdm' | 'duel_1v1') => {
      setEditingHud(false);
      setSettingsOpen(false);
      setMultiplayerOpen(false);
      setSocialOpen(false);
      const cleanRoom = sanitizeRoomCode(roomCode);
      const cleanName = sanitizePlayerName(playerName);
      const roomType: 'tdm' | 'duel_1v1' =
        forcedRoomType ?? (cleanRoom.startsWith('DUEL-') ? 'duel_1v1' : 'tdm');
      setActiveRoomCode(cleanRoom);
      setSelectedLobbyMode('multiplayer');
      lastTrackedStatsRef.current = { kills: 0, headshots: 0 };
      const snap = careerRef.current;
      setCareer((c) =>
        recordCareerMatchDelta(
          { ...c, callsign: cleanName },
          { killsAdded: 0, headshotsAdded: 0, waveReached: 1, matchStarted: true },
        ),
      );
      engineRef.current?.selectWeapon(snap.primaryWeapon);
      engineRef.current?.joinMultiplayerRoom(cleanRoom, cleanName, {
        roomType,
        characterId: snap.characterId,
        outfitId: snap.outfitId,
        weaponId: snap.primaryWeapon,
      });
      if (probeDeviceIsMobile()) {
        const orientation = screen.orientation as unknown as {
          lock?: (mode: string) => Promise<void>;
        };
        orientation?.lock?.('landscape')?.catch?.(() => {});
      }
    },
    [],
  );

  const handleStartOfflineBotMatch = useCallback((botMode: BotMatchMode) => {
    setEditingHud(false);
    setSettingsOpen(false);
    setMultiplayerOpen(false);
    setSocialOpen(false);
    setSelectedLobbyMode(botMode);
    lastTrackedStatsRef.current = { kills: 0, headshots: 0 };
    const snap = careerRef.current;
    const cleanName = sanitizePlayerName(snap.callsign);
    setCareer((c) =>
      recordCareerMatchDelta(
        { ...c, callsign: cleanName },
        { killsAdded: 0, headshotsAdded: 0, waveReached: 1, matchStarted: true },
      ),
    );
    engineRef.current?.selectWeapon(snap.primaryWeapon);
    engineRef.current?.startOfflineBotMatch(botMode, cleanName, {
      characterId: snap.characterId,
      outfitId: snap.outfitId,
      weaponId: snap.primaryWeapon,
    });
    if (probeDeviceIsMobile()) {
      const orientation = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      orientation?.lock?.('landscape')?.catch?.(() => {});
    }
  }, []);

  const handleStartQuickDuel1v1 = useCallback(() => {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    handleJoinMultiplayer(`DUEL-${suffix}`, careerRef.current.callsign, 'duel_1v1');
  }, [handleJoinMultiplayer]);

  const handleStartSelectedMode = useCallback(() => {
    if (isBotLobbyMode(selectedLobbyMode)) {
      handleStartOfflineBotMatch(selectedLobbyMode);
    } else if (selectedLobbyMode === 'multiplayer') {
      handleJoinMultiplayer(activeRoomCode, career.callsign);
    } else {
      handleStart();
    }
  }, [
    selectedLobbyMode,
    activeRoomCode,
    career.callsign,
    handleStartOfflineBotMatch,
    handleJoinMultiplayer,
    handleStart,
  ]);

  // Connect real-time /ws/social once player enters the Lobby (tracks online players, friend requests & 1v1 Red Cage challenges)
  useEffect(() => {
    if (!loadingDone || authStage !== 'ready') return;
    const client = new SocialClient({
      onConnectionChange: (connected) => {
        setSocialConnected(connected);
        if (connected && pendingQuickMatchModeRef.current) {
          const queuedMode = pendingQuickMatchModeRef.current;
          pendingQuickMatchModeRef.current = null;
          socialClientRef.current?.joinQuickMatch(queuedMode);
        }
      },
      onOnlineList: (users) => setOnlineSocialUsers(users),
      onFriendRequestReceived: (req) => {
        setFriendRequests((prev) =>
          prev.some((r) => r.fromUserId === req.fromUserId) ? prev : [req, ...prev],
        );
      },
      onFriendRequestSent: (toUserId, toName) => {
        setSentFriendIds((prev) => (prev.includes(toUserId) ? prev : [...prev, toUserId]));
        pushSocialToast(`Friend request sent to ${toName}`);
      },
      onFriendAccepted: (friend) => {
        setFriends((prev) => {
          const rest = prev.filter((f) => f.userId !== friend.userId);
          return [friend, ...rest];
        });
        setFriendRequests((prev) => prev.filter((r) => r.fromUserId !== friend.userId));
        setSentFriendIds((prev) => prev.filter((id) => id !== friend.userId));
        pushSocialToast(`${friend.name} is now your Squad Friend!`);
      },
      onDuelChallengeReceived: (challenge) => {
        setDuelChallenges((prev) =>
          prev.some((c) => c.fromUserId === challenge.fromUserId) ? prev : [challenge, ...prev],
        );
      },
      onDuelChallengeSent: (toUserId, toName) => {
        setSentChallengeIds((prev) => (prev.includes(toUserId) ? prev : [...prev, toUserId]));
        pushSocialToast(`1v1 Red Cage challenge sent to ${toName}!`);
      },
      onDuelStart: (roomCode, opponentName) => {
        setDuelChallenges([]);
        setSentChallengeIds([]);
        setQuickMatch({ searching: false, mode: 'tdm', queueCount: 0, startedAt: null });
        pendingQuickMatchModeRef.current = null;
        pushSocialToast(`1v1 Red Cage vs ${opponentName} — Entering Cage!`);
        handleJoinMultiplayer(roomCode, careerRef.current.callsign, 'duel_1v1');
      },
      onQuickMatchStatus: (ev) => {
        setQuickMatch((prev) => ({
          searching: ev.searching,
          mode: ev.mode,
          queueCount: ev.queueCount,
          startedAt: ev.searching ? (prev.startedAt ?? Date.now()) : null,
        }));
      },
      onQuickMatchFound: (ev) => {
        pendingQuickMatchModeRef.current = null;
        setQuickMatch({ searching: false, mode: ev.roomType, queueCount: 0, startedAt: null });
        const mates = ev.matchedNames.filter((n) => n !== careerRef.current.callsign);
        const label =
          mates.length > 0
            ? `Quick Match Found with ${mates.slice(0, 2).join(', ')} (${ev.roomCode})!`
            : `Quick Match Ready — Entering ${ev.roomCode}!`;
        pushSocialToast(label);
        handleJoinMultiplayer(ev.roomCode, careerRef.current.callsign, ev.roomType);
      },
      onToast: (message) => pushSocialToast(message),
    });
    socialClientRef.current = client;
    client.connect({
      userId: activeSocialUid,
      name: careerRef.current.callsign,
      characterId: careerRef.current.characterId,
      outfitId: careerRef.current.outfitId,
      weaponId: careerRef.current.primaryWeapon,
      status: 'lobby',
    });

    return () => {
      client.disconnect();
      if (socialClientRef.current === client) {
        socialClientRef.current = null;
      }
    };
  }, [loadingDone, authStage, activeSocialUid, handleJoinMultiplayer, pushSocialToast]);

  // Keep live social presence synced with Lobby clothes, callsign, weapon & in-match status
  useEffect(() => {
    const status: SocialStatus =
      hud.phase === 'playing' && hud.mode === 'multiplayer'
        ? hud.multiplayer.roomType === 'duel_1v1'
          ? 'in_duel'
          : 'in_tdm'
        : 'lobby';
    socialClientRef.current?.updateProfile({
      name: career.callsign,
      characterId: career.characterId,
      outfitId: career.outfitId,
      weaponId: career.primaryWeapon,
      status,
    });
  }, [
    career.callsign,
    career.characterId,
    career.outfitId,
    career.primaryWeapon,
    hud.phase,
    hud.mode,
    hud.multiplayer.roomType,
  ]);

  const handleSelectCharacter = useCallback(
    (characterId: LobbyCharacterId) => {
      setCareer((c) => ({ ...c, characterId }));
      engineRef.current?.setLobbyCharacter(characterId);
      if (firebaseUser && cloudDocExistsRef.current) {
        void updateCloudPlayerLoadout(firebaseUser.uid, { characterId }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const handleSelectOutfit = useCallback(
    (outfitId: OutfitId) => {
      setCareer((c) => ({ ...c, outfitId }));
      engineRef.current?.setLobbyOutfit(outfitId);
      if (firebaseUser && cloudDocExistsRef.current) {
        void updateCloudPlayerLoadout(firebaseUser.uid, { outfitId }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const handleSelectPrimaryWeapon = useCallback(
    (weaponId: WeaponId) => {
      setCareer((c) => ({ ...c, primaryWeapon: weaponId }));
      engineRef.current?.setLobbyWeapon(weaponId);
      if (firebaseUser && cloudDocExistsRef.current) {
        void updateCloudPlayerLoadout(firebaseUser.uid, { primaryWeapon: weaponId }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const handleSelectWeaponSkin = useCallback((weaponSkinId: WeaponSkinId) => {
    setCareer((c) => ({ ...c, weaponSkinId }));
    engineRef.current?.setWeaponSkin(weaponSkinId);
  }, []);

  const handleDeployGlooWall = useCallback(() => {
    engineRef.current?.deployGlooWall();
  }, []);

  const handleActivateScorestreak = useCallback(() => {
    engineRef.current?.activateScorestreak();
  }, []);

  const handleUpdateCallsign = useCallback(
    (nextName: string) => {
      const clean = sanitizePlayerName(nextName);
      setCareer((c) => ({ ...c, callsign: clean }));
      if (firebaseUser && cloudDocExistsRef.current) {
        void updateCloudPlayerLoadout(firebaseUser.uid, {
          callsign: clean,
          nameConfirmed: true,
        }).catch(() => {});
      }
    },
    [firebaseUser],
  );

  const handleGoogleLogin = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    justSignedInViaGoogleRef.current = true;
    try {
      const user = await signInWithGoogleAccount();
      setFirebaseUser(user);
      // Ensure even re-selecting the same Google account advances smoothly to Name Confirmation
      setAuthStage('name');
    } catch (err) {
      justSignedInViaGoogleRef.current = false;
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setAuthError('Google account picker was closed. Tap Quick Login again to select an account.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('Browser blocked the Google account picker popup. Allow popups or use Guest Operative.');
      } else {
        setAuthError('Unable to complete Google Sign-In right now. Try again or continue as Guest.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleGuestLogin = useCallback(() => {
    setAuthError(null);
    setAuthStage('name');
  }, []);

  const handleConfirmLoginName = useCallback(
    async (confirmedName: string) => {
      const cleanName = sanitizePlayerName(confirmedName);
      setAuthBusy(true);
      setAuthError(null);
      const nextProfile: CareerProfile = {
        ...career,
        callsign: cleanName,
      };
      setCareer(nextProfile);
      try {
        if (firebaseUser) {
          if (cloudDocExistsRef.current) {
            await updateCloudPlayerLoadout(firebaseUser.uid, {
              callsign: cleanName,
              nameConfirmed: true,
              characterId: nextProfile.characterId,
              outfitId: nextProfile.outfitId,
              primaryWeapon: nextProfile.primaryWeapon,
            });
          } else {
            await createCloudPlayerProfile(firebaseUser.uid, {
              ...nextProfile,
              nameConfirmed: true,
            });
            cloudDocExistsRef.current = true;
          }
        } else {
          try {
            window.localStorage.setItem(
              GUEST_SESSION_KEY,
              JSON.stringify({ active: true, nameConfirmed: true }),
            );
          } catch {
            // Ignore storage errors
          }
        }
        setAuthStage('ready');
      } catch {
        // Keep local progress and still allow entering lobby if cloud write fails
        setAuthStage('ready');
      } finally {
        setAuthBusy(false);
      }
    },
    [career, firebaseUser],
  );

  const handleSignOutAccount = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      window.localStorage.removeItem(GUEST_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    try {
      if (firebaseUser) {
        await signOutAccount();
      }
    } catch {
      // Ignore signout error
    } finally {
      cloudDocExistsRef.current = false;
      setAuthBusy(false);
      setAuthStage('login');
    }
  }, [firebaseUser]);

  const handleRotateHero = useCallback((deltaRad: number) => {
    engineRef.current?.rotateLobbyHero(deltaRad);
  }, []);

  const handleLeaveMultiplayer = useCallback(() => {
    setEditingHud(false);
    engineRef.current?.leaveMultiplayer();
  }, []);

  const handlePause = useCallback(() => {
    setEditingHud(false);
    engineRef.current?.setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    setEditingHud(false);
    engineRef.current?.setPhase('playing');
  }, []);

  const handleReturnTitle = useCallback(() => {
    setEditingHud(false);
    engineRef.current?.setPhase('title');
  }, []);

  const handleResetSession = useCallback(() => {
    setEditingHud(false);
    if (hud.multiplayer.isOfflineBotMatch && hud.multiplayer.botMode) {
      handleStartOfflineBotMatch(hud.multiplayer.botMode);
      return;
    }
    engineRef.current?.resetSession();
    engineRef.current?.setPhase('playing');
  }, [hud.multiplayer.isOfflineBotMatch, hud.multiplayer.botMode, handleStartOfflineBotMatch]);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.selectWeapon(id);
  }, []);

  const handleSelectKnife = useCallback(() => {
    engineRef.current?.selectKnife();
  }, []);

  const handleThrowGrenade = useCallback(() => {
    engineRef.current?.throwGrenade();
  }, []);

  const handleUseMedkit = useCallback(() => {
    engineRef.current?.useMedkit();
  }, []);

  const handleSkipTutorial = useCallback(() => {
    try {
      window.localStorage.setItem(TUTORIAL_DONE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    engineRef.current?.skipTutorial();
  }, []);

  const handleToggleMute = useCallback(() => {
    setAudioMix((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleChangeSfxVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setAudioMix((prev) => ({ ...prev, sfxVolume: clamped, muted: clamped > 0 ? false : prev.muted }));
    if (clamped > 0) {
      engineRef.current?.previewSfxVolume();
    }
  }, []);

  const handleChangeMusicVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setAudioMix((prev) => ({ ...prev, musicVolume: clamped, muted: clamped > 0 ? false : prev.muted }));
    if (clamped > 0) {
      engineRef.current?.previewMusicVolume();
    }
  }, []);

  const handleToggleTouch = useCallback(() => {
    userOverrodeTouchRef.current = true;
    setTouchEnabled((prev) => !prev);
  }, []);

  const handleToggleHudEdit = useCallback(() => {
    setEditingHud((prev) => {
      const next = !prev;
      if (next && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      return next;
    });
  }, []);

  const handleOpenHudEditorFromPause = useCallback(() => {
    engineRef.current?.setPhase('playing');
    setEditingHud(true);
  }, []);

  const handleChangeHudLayout = useCallback((next: HudLayoutSettings) => {
    setHudLayout(clampHudLayout(next));
  }, []);

  const handleResetHudLayout = useCallback(() => {
    setHudLayout(DEFAULT_HUD_LAYOUT);
    setSelectedHudControl(null);
  }, []);

  const handleUpdateHudControl = useCallback(
    (id: HudControlId, patch: Partial<HudControlConfig>) => {
      setHudLayout((prev) => updateSingleHudControl(prev, id, patch));
    },
    [],
  );

  const handleResetSingleHudControl = useCallback((id: HudControlId) => {
    setHudLayout((prev) => resetSingleHudControl(prev, id));
  }, []);

  const handleRestoreHudVisibility = useCallback(() => {
    setHudLayout((prev) => ({ ...prev, visible: true }));
  }, []);

  const handleChangeSensitivity = useCallback((val: number) => {
    setTouchSensitivity(val);
    if (engineRef.current) {
      engineRef.current.touchBridge.touchSensitivity = val;
    }
  }, []);

  const handleCanvasClick = useCallback(() => {
    if (hud.phase === 'playing' && !touchEnabled && !editingHud && !isPortraitBlocked) {
      engineRef.current?.requestDesktopPointerLock();
    }
  }, [hud.phase, touchEnabled, editingHud, isPortraitBlocked]);

  const handleChangeHitFeedback = useCallback((next: HitFeedbackSettings) => {
    const clamped = clampHitFeedback(next);
    setHitFeedback(clamped);
    engineRef.current?.setHitFeedback(clamped);
  }, []);

  const handlePreviewHitmarkerSound = useCallback((sound: HitmarkerSoundId) => {
    engineRef.current?.previewHitmarkerSound(sound);
  }, []);

  const handlePreviewHeadshotSound = useCallback((sound: HeadshotSoundId) => {
    engineRef.current?.previewHeadshotSound(sound);
  }, []);

  const handlePreviewAnnouncerVoice = useCallback(() => {
    engineRef.current?.previewAnnouncerVoice();
  }, []);

  const handleSendRoomChat = useCallback((text: string) => {
    engineRef.current?.sendRoomChat(text);
  }, []);

  const handleTriggerEmote = useCallback((emoteId: EmoteId) => {
    engineRef.current?.triggerEmote(emoteId);
  }, []);

  const handleReleaseInputForOverlay = useCallback(() => {
    engineRef.current?.releaseInputForOverlay();
  }, []);

  const handleStartQuickMatch = useCallback((mode: QuickMatchMode) => {
    setMultiplayerOpen(false);
    setSocialOpen(false);
    setSettingsOpen(false);
    setQuickMatch((prev) => ({
      searching: true,
      mode,
      queueCount: Math.max(1, prev.queueCount),
      startedAt: prev.searching ? prev.startedAt ?? Date.now() : Date.now(),
    }));
    if (socialClientRef.current && socialConnected) {
      pendingQuickMatchModeRef.current = null;
      socialClientRef.current.joinQuickMatch(mode);
    } else {
      pendingQuickMatchModeRef.current = mode;
      socialClientRef.current?.joinQuickMatch(mode);
    }
  }, [socialConnected]);

  const handleCancelQuickMatch = useCallback(() => {
    pendingQuickMatchModeRef.current = null;
    setQuickMatch({ searching: false, mode: 'tdm', queueCount: 0, startedAt: null });
    socialClientRef.current?.cancelQuickMatch();
  }, []);

  const handleDeployQuickMatchNow = useCallback((mode: QuickMatchMode) => {
    pendingQuickMatchModeRef.current = null;
    if (socialClientRef.current && socialConnected) {
      socialClientRef.current.deployQuickMatchNow(mode);
    } else {
      const prefix = mode === 'duel_1v1' ? 'DUEL' : 'QM';
      const fallbackCode = `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      setQuickMatch({ searching: false, mode, queueCount: 0, startedAt: null });
      handleJoinMultiplayer(fallbackCode, careerRef.current.callsign, mode);
    }
  }, [socialConnected, handleJoinMultiplayer]);

  const handleDuelRematch = useCallback(() => {
    engineRef.current?.requestDuelRematch();
  }, []);

  const handleTdmRematch = useCallback(() => {
    engineRef.current?.requestTdmRematch();
  }, []);

  const handleSendFriendRequest = useCallback((toUserId: string) => {
    socialClientRef.current?.sendFriendRequest(toUserId);
  }, []);

  const handleRespondFriendRequest = useCallback(
    (req: IncomingFriendRequest, accept: boolean) => {
      socialClientRef.current?.respondFriendRequest(req.fromUserId, req.fromName, accept);
      setFriendRequests((prev) => prev.filter((r) => r.fromUserId !== req.fromUserId));
    },
    [],
  );

  const handleSendDuelChallenge = useCallback((toUserId: string) => {
    socialClientRef.current?.sendDuelChallenge(toUserId);
  }, []);

  const handleRespondDuelChallenge = useCallback(
    (challenge: IncomingDuelChallenge, accept: boolean) => {
      socialClientRef.current?.respondDuelChallenge(
        challenge.fromUserId,
        challenge.roomCode,
        accept,
      );
      setDuelChallenges((prev) => prev.filter((c) => c.id !== challenge.id));
    },
    [],
  );

  const handleRemoveFriend = useCallback((friendUserId: string) => {
    setFriends((prev) => prev.filter((f) => f.userId !== friendUserId));
  }, []);

  const handleSyncHud = useCallback(() => {
    setHudTick((n) => n + 1);
  }, []);

  const touchBridge = engineRef.current?.touchBridge;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-stone-950">
      {/* Isolated WebGL canvas container */}
      <div
        ref={mountRef}
        data-testid="fps-canvas-mount"
        onClick={handleCanvasClick}
        className="fixed inset-0 w-full h-full touch-none"
      />

      {/* Gameplay HUD (BGMI Compass, Minimap, Weapon Deck, Medkit & Frag Grenade, TDM & 1v1 Scoreboard, Quick Chat) */}
      <GameHud
        hud={hud}
        touchEnabled={touchEnabled}
        muted={audioMix.muted}
        hudLayout={hudLayout}
        hitFeedback={hitFeedback}
        editingHud={editingHud}
        selectedControl={selectedHudControl}
        onSelectControl={setSelectedHudControl}
        onUpdateControl={handleUpdateHudControl}
        onToggleTouch={handleToggleTouch}
        onToggleMute={handleToggleMute}
        onToggleHudEdit={handleToggleHudEdit}
        onRestoreHudVisibility={handleRestoreHudVisibility}
        onPause={handlePause}
        onSelectWeapon={handleSelectWeapon}
        onSelectKnife={handleSelectKnife}
        onThrowGrenade={handleThrowGrenade}
        onUseMedkit={handleUseMedkit}
        onDeployGlooWall={handleDeployGlooWall}
        onActivateScorestreak={handleActivateScorestreak}
        onSkipTutorial={handleSkipTutorial}
        onSendChat={handleSendRoomChat}
        onTriggerEmote={handleTriggerEmote}
        onToggleCameraView={() => engineRef.current?.toggleCameraView()}
        onSetInteractHeld={(held) => engineRef.current?.setInteractHeld(held)}
        onReleaseInputForOverlay={handleReleaseInputForOverlay}
      />

      {/* 1v1 5-Round Red Cage Animated Overlays (5s Cage Countdown, FIGHT!, 1-0 Score Pop, Victory Particles & Rank Badge) */}
      <DuelOverlay
        visible={hud.phase === 'playing' && hud.mode === 'multiplayer' && hud.multiplayer.roomType === 'duel_1v1'}
        roomCode={hud.multiplayer.roomCode}
        selfTeam={hud.multiplayer.team}
        playerKills={hud.zombieKills}
        playerHeadshots={hud.headshots}
        career={career}
        duel={hud.multiplayer.duel}
        onRematch={handleDuelRematch}
        onLeaveToLobby={handleLeaveMultiplayer}
      />

      {/* Team Deathmatch Victory / Defeat Celebration (Particles, Animated Rank Badge, MVP & Rematch) */}
      <TdmVictoryOverlay
        visible={
          hud.phase === 'playing' &&
          hud.mode === 'multiplayer' &&
          hud.multiplayer.roomType === 'tdm' &&
          hud.multiplayer.tdmVictory.active
        }
        roomCode={hud.multiplayer.roomCode}
        selfTeam={hud.multiplayer.team}
        playerKills={hud.zombieKills}
        playerHeadshots={hud.headshots}
        career={career}
        tdmVictory={hud.multiplayer.tdmVictory}
        onRematch={handleTdmRematch}
        onLeaveToLobby={handleLeaveMultiplayer}
      />

      {/* Multi-Touch Mobile Controls Overlay (auto-enabled on phones, hidden on PC unless toggled) */}
      {touchBridge && (
        <MobileControlsOverlay
          visible={hud.phase === 'playing' && touchEnabled && !isPortraitBlocked}
          touchBridge={touchBridge}
          isAds={hud.isAds || touchBridge.adsActive}
          isCrouching={hud.isCrouching || touchBridge.crouch}
          isSprinting={hud.isSprinting || touchBridge.sprint}
          isReloading={hud.isReloading}
          hudLayout={hudLayout}
          editingHud={editingHud}
          selectedControl={selectedHudControl}
          onSelectControl={setSelectedHudControl}
          onUpdateControl={handleUpdateHudControl}
          onSyncHud={handleSyncHud}
        />
      )}

      {/* Interactive Single-Button & Global HUD Controls Editor */}
      <HudCustomizeModal
        open={hud.phase === 'playing' && editingHud && !isPortraitBlocked}
        mode={hud.mode}
        isOfflineBotMatch={hud.multiplayer.isOfflineBotMatch}
        layout={hudLayout}
        touchEnabled={touchEnabled}
        selectedControl={selectedHudControl}
        onSelectControl={setSelectedHudControl}
        onUpdateControl={handleUpdateHudControl}
        onResetSingleControl={handleResetSingleHudControl}
        onChangeLayout={handleChangeHudLayout}
        onResetLayout={handleResetHudLayout}
        onToggleTouch={handleToggleTouch}
        onClose={() => setEditingHud(false)}
      />

      {/* BGMI 3D Character Lobby (Title Phase — visible once Loading + Login + Name Confirmation complete) */}
      {loadingDone &&
        authStage === 'ready' &&
        hud.phase === 'title' &&
        !settingsOpen &&
        !multiplayerOpen &&
        !socialOpen && (
          <BgmiLobby
            career={career}
            selectedMode={selectedLobbyMode}
            activeRoomCode={activeRoomCode}
            touchEnabled={touchEnabled}
            isGoogleSignedIn={Boolean(firebaseUser)}
            accountEmail={firebaseUser?.email ?? null}
            socialOnlineCount={onlineSocialUsers.length}
            pendingSocialCount={friendRequests.length + duelChallenges.length}
            activeEmote={hud.activeEmote}
            quickMatch={quickMatch}
            onSelectMode={setSelectedLobbyMode}
            onStartSelectedMode={handleStartSelectedMode}
            onStartOfflineBotMatch={handleStartOfflineBotMatch}
            onStartQuickMatch={handleStartQuickMatch}
            onCancelQuickMatch={handleCancelQuickMatch}
            onDeployQuickMatchNow={handleDeployQuickMatchNow}
            onTriggerEmote={handleTriggerEmote}
            onStartQuickDuel1v1={handleStartQuickDuel1v1}
            onStartTutorial={handleStartTutorial}
            onOpenMultiplayerRooms={() => {
              setSettingsOpen(false);
              setSocialOpen(false);
              setMultiplayerOpen(true);
            }}
            onOpenSocialHub={() => {
              setSettingsOpen(false);
              setMultiplayerOpen(false);
              setSocialOpen(true);
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onSelectCharacter={handleSelectCharacter}
            onSelectOutfit={handleSelectOutfit}
            onSelectPrimaryWeapon={handleSelectPrimaryWeapon}
            onSelectWeaponSkin={handleSelectWeaponSkin}
            onUpdateCallsign={handleUpdateCallsign}
            onRotateHero={handleRotateHero}
            onLinkGoogleAccount={() => void handleGoogleLogin()}
            onSignOutAccount={() => void handleSignOutAccount()}
          />
        )}

      {/* Settings Modal, Pause Menu & Game Over Modal */}
      {loadingDone && authStage === 'ready' && !multiplayerOpen && !socialOpen && (
        <TitleAndPauseModals
          hud={hud}
          touchEnabled={touchEnabled}
          detectedDevice={detectedIsMobile ? 'mobile' : 'pc'}
          audioMix={audioMix}
          graphicsMode={graphicsMode}
          hitFeedback={hitFeedback}
          touchSensitivity={touchSensitivity}
          hudLayout={hudLayout}
          settingsOpen={settingsOpen}
          onStart={handleStart}
          onOpenMultiplayer={() => {
            setSettingsOpen(false);
            setMultiplayerOpen(true);
          }}
          onLeaveMultiplayer={handleLeaveMultiplayer}
          onOpenSettings={() => setSettingsOpen(true)}
          onCloseSettings={() => {
            setSettingsOpen(false);
            engineRef.current?.stopMusicIfNotPlaying();
          }}
          onResume={handleResume}
          onResetSession={handleResetSession}
          onReturnTitle={handleReturnTitle}
          onToggleTouch={handleToggleTouch}
          onToggleMute={handleToggleMute}
          onChangeGraphicsMode={setGraphicsMode}
          onChangeHitFeedback={handleChangeHitFeedback}
          onPreviewHitmarkerSound={handlePreviewHitmarkerSound}
          onPreviewHeadshotSound={handlePreviewHeadshotSound}
          onPreviewAnnouncerVoice={handlePreviewAnnouncerVoice}
          onChangeSfxVolume={handleChangeSfxVolume}
          onChangeMusicVolume={handleChangeMusicVolume}
          onOpenHudEditor={handleOpenHudEditorFromPause}
          onChangeSensitivity={handleChangeSensitivity}
          onChangeHudLayout={handleChangeHudLayout}
          onResetHudLayout={handleResetHudLayout}
        />
      )}

      {/* Online Multiplayer Lobby Modal (Delhi ↔ Mumbai Cross-City TDM Rooms — Locked to Confirmed Login Name!) */}
      {loadingDone && authStage === 'ready' && hud.phase === 'title' && (
        <MultiplayerLobbyModal
          open={multiplayerOpen}
          confirmedPlayerName={career.callsign}
          initialRoomCode={inviteRoomCode}
          connectionError={hud.multiplayer.errorMessage}
          onJoinRoom={(code, name) => handleJoinMultiplayer(code, name)}
          onStartQuickMatch={handleStartQuickMatch}
          onClose={() => setMultiplayerOpen(false)}
        />
      )}

      {/* Real-Time Friends & 1v1 Red Cage Hub Modal */}
      {loadingDone && authStage === 'ready' && hud.phase === 'title' && (
        <SocialFriendsModal
          open={socialOpen}
          selfUserId={activeSocialUid}
          selfName={career.callsign}
          connected={socialConnected}
          onlineUsers={onlineSocialUsers}
          friends={friends}
          friendRequests={friendRequests}
          duelChallenges={duelChallenges}
          sentFriendIds={sentFriendIds}
          sentChallengeIds={sentChallengeIds}
          onClose={() => setSocialOpen(false)}
          onSendFriendRequest={handleSendFriendRequest}
          onRespondFriendRequest={handleRespondFriendRequest}
          onSendDuelChallenge={handleSendDuelChallenge}
          onRespondDuelChallenge={handleRespondDuelChallenge}
          onRemoveFriend={handleRemoveFriend}
          onQuickCreateDuelRoom={handleStartQuickDuel1v1}
        />
      )}

      {/* Global Incoming Friend Request & 1v1 Red Cage Challenge Notification Banner */}
      {loadingDone && authStage === 'ready' && hud.phase === 'title' && !socialOpen && (
        <SocialInviteToast
          challenge={duelChallenges[0] ?? null}
          friendRequest={friendRequests[0] ?? null}
          toastText={socialToast}
          onAcceptDuel={(c) => handleRespondDuelChallenge(c, true)}
          onDeclineDuel={(c) => handleRespondDuelChallenge(c, false)}
          onAcceptFriend={(req) => handleRespondFriendRequest(req, true)}
          onDeclineFriend={(req) => handleRespondFriendRequest(req, false)}
        />
      )}

      {/* Real-Life Google Login + Operative Name Creation & Confirmation Gate */}
      {loadingDone && authStage !== 'ready' && (
        <LoginAndNameGate
          stage={authStage}
          initialName={career.callsign}
          selectedCharacter={career.characterId}
          authEmail={firebaseUser?.email ?? null}
          authDisplayName={firebaseUser?.displayName ?? null}
          authPhotoUrl={firebaseUser?.photoURL ?? null}
          isGoogleUser={Boolean(firebaseUser)}
          authBusy={authBusy}
          authError={authError}
          onGoogleLogin={() => void handleGoogleLogin()}
          onGuestLogin={handleGuestLogin}
          onSelectCharacter={handleSelectCharacter}
          onConfirmName={(name) => void handleConfirmLoginName(name)}
          onSwitchAccount={() => void handleSignOutAccount()}
        />
      )}

      {/* Initial DEADLY WORLD Loading Screen */}
      <LoadingScreen visible={!loadingDone} onComplete={handleLoadingComplete} />

      {/* Landscape-Only Enforcement Gate (blocks Portrait on phones/compact screens) */}
      <RotateDeviceOverlay visible={isPortraitBlocked} />

      {/* PWA Offline Status Indicator (only visible when network disconnects) */}
      <OfflineIndicator />
    </main>
  );
}

export default App;
