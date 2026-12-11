import React, { useEffect, useRef, useState } from 'react';
import {
  BOT_MATCH_CONFIGS,
  computeRankTier,
  EMOTE_PRESETS,
  getBotMatchConfig,
  isBotLobbyMode,
  LOBBY_CHARACTERS,
  OUTFIT_PRESETS,
  sanitizePlayerName,
  WEAPON_CONFIGS,
  WEAPON_SKIN_PRESETS,
  type BotMatchMode,
  type CareerProfile,
  type EmoteId,
  type LobbyCharacterId,
  type LobbyModeId,
  type OutfitId,
  type QuickMatchMode,
  type WeaponId,
  type WeaponSkinId,
} from '../game/fpsRules';
import type { ActiveEmoteHud } from '../game/fpsEngine';
import modeThumbTdm from '../assets/images/mode_thumb_tdm_1796661143894.jpg';
import modeThumbZombie from '../assets/images/mode_thumb_zombie_1796661146119.jpg';

interface BgmiLobbyProps {
  career: CareerProfile;
  selectedMode: LobbyModeId;
  activeRoomCode: string;
  touchEnabled: boolean;
  isGoogleSignedIn: boolean;
  accountEmail: string | null;
  socialOnlineCount: number;
  pendingSocialCount: number;
  activeEmote: ActiveEmoteHud | null;
  quickMatch: {
    searching: boolean;
    mode: QuickMatchMode;
    queueCount: number;
    startedAt: number | null;
  };
  onSelectMode: (mode: LobbyModeId) => void;
  onStartSelectedMode: () => void;
  onStartOfflineBotMatch: (mode: BotMatchMode) => void;
  onStartQuickMatch: (mode: QuickMatchMode) => void;
  onCancelQuickMatch: () => void;
  onDeployQuickMatchNow: (mode: QuickMatchMode) => void;
  onTriggerEmote: (emoteId: EmoteId) => void;
  onStartQuickDuel1v1: () => void;
  onStartTutorial: () => void;
  onOpenMultiplayerRooms: () => void;
  onOpenSocialHub: () => void;
  onOpenSettings: () => void;
  onSelectCharacter: (characterId: LobbyCharacterId) => void;
  onSelectOutfit: (outfitId: OutfitId) => void;
  onSelectPrimaryWeapon: (weaponId: WeaponId) => void;
  onSelectWeaponSkin: (skinId: WeaponSkinId) => void;
  onUpdateCallsign: (nextName: string) => void;
  onRotateHero: (deltaRad: number) => void;
  onLinkGoogleAccount: () => void;
  onSignOutAccount: () => void;
}

type LobbyDrawer = 'none' | 'mode' | 'inventory' | 'career';

export const BgmiLobby: React.FC<BgmiLobbyProps> = ({
  career,
  selectedMode,
  activeRoomCode,
  touchEnabled,
  isGoogleSignedIn,
  accountEmail,
  socialOnlineCount,
  pendingSocialCount,
  activeEmote,
  quickMatch,
  onSelectMode,
  onStartSelectedMode,
  onStartOfflineBotMatch,
  onStartQuickMatch,
  onCancelQuickMatch,
  onDeployQuickMatchNow,
  onTriggerEmote,
  onStartQuickDuel1v1,
  onStartTutorial,
  onOpenMultiplayerRooms,
  onOpenSocialHub,
  onOpenSettings,
  onSelectCharacter,
  onSelectOutfit,
  onSelectPrimaryWeapon,
  onSelectWeaponSkin,
  onUpdateCallsign,
  onRotateHero,
  onLinkGoogleAccount,
  onSignOutAccount,
}) => {
  const [drawer, setDrawer] = useState<LobbyDrawer>('none');
  const [inventoryTab, setInventoryTab] = useState<'characters' | 'weapons' | 'outfits'>('characters');
  const [callsignDraft, setCallsignDraft] = useState(career.callsign);
  const [onlinePlayers, setOnlinePlayers] = useState<number>(0);
  const [qmElapsedSec, setQmElapsedSec] = useState<number>(0);
  const [thumbFailed, setThumbFailed] = useState<{ tdm: boolean; zombie: boolean }>({
    tdm: false,
    zombie: false,
  });

  useEffect(() => {
    if (!quickMatch.searching || !quickMatch.startedAt) {
      setQmElapsedSec(0);
      return;
    }
    const update = () => {
      setQmElapsedSec(Math.max(0, Math.floor((Date.now() - (quickMatch.startedAt ?? Date.now())) / 1000)));
    };
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [quickMatch.searching, quickMatch.startedAt]);

  const dragRef = useRef<{ pointerId: number; lastX: number } | null>(null);
  const rank = computeRankTier(career);

  useEffect(() => {
    setCallsignDraft(career.callsign);
  }, [career.callsign]);

  // Fetch live online player count from Express server for the Squad/Lobby strip
  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch('/api/rooms', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { onlinePlayers?: number };
        if (active && typeof data.onlinePlayers === 'number') {
          setOnlinePlayers(data.onlinePlayers);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 7000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Close open lobby drawer with Escape
  useEffect(() => {
    if (drawer === 'none') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setDrawer('none');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawer !== 'none' && drawer !== 'inventory') return;
    dragRef.current = { pointerId: e.pointerId, lastX: e.clientX };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.lastX;
    d.lastX = e.clientX;
    onRotateHero(dx * 0.011);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleSaveCallsign = () => {
    const clean = sanitizePlayerName(callsignDraft);
    setCallsignDraft(clean);
    onUpdateCallsign(clean);
  };

  const isMpMode = selectedMode === 'multiplayer';
  const isSoloMode = selectedMode === 'solo';
  const activeBotCfg = isBotLobbyMode(selectedMode) ? getBotMatchConfig(selectedMode) : null;
  const usesTdmThumb = isMpMode || activeBotCfg !== null;
  const currentThumb = usesTdmThumb ? modeThumbTdm : modeThumbZombie;
  const currentThumbFailed = usesTdmThumb ? thumbFailed.tdm : thumbFailed.zombie;

  return (
    <div
      data-testid="bgmi-lobby"
      className="fixed inset-0 z-40 select-none overflow-hidden pointer-events-none"
    >
      {/* Interactive 360° Drag Surface behind perimeter UI (leaves center 3D soldier completely unobstructed) */}
      <div
        aria-label="Drag to rotate 3D soldier character"
        data-testid="lobby-3d-drag-stage"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="fixed inset-0 pointer-events-auto cursor-grab active:cursor-grabbing"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(10, 14, 20, 0) 28%, rgba(8, 11, 16, 0.42) 76%, rgba(8, 11, 16, 0.74) 100%)',
        }}
      />

      {/* TOP BAR: BGMI Player Profile Banner (Left) + Career Stats & Utility Actions (Right) */}
      <div className="relative z-10 flex items-start justify-between gap-3 px-3 pt-2.5 lg:px-6 lg:pt-4 pointer-events-none">
        {/* TOP-LEFT: Player Profile Card */}
        <button
          type="button"
          data-testid="btn-lobby-profile"
          onClick={() => setDrawer(drawer === 'career' ? 'none' : 'career')}
          className="pointer-events-auto flex items-center gap-2.5 px-2.5 py-1.5 lg:px-3.5 lg:py-2 border border-white/25 hover:border-amber-400/70 transition-colors text-left"
          style={{ backgroundColor: 'rgba(13, 17, 24, 0.82)' }}
        >
          {/* Spetsnaz Helmet Avatar Emblem */}
          <div
            className="w-9 h-9 lg:w-11 lg:h-11 shrink-0 border flex items-center justify-center relative"
            style={{
              backgroundColor: 'rgba(26, 33, 44, 0.95)',
              borderColor: rank.tierColor,
            }}
          >
            <svg viewBox="0 0 32 32" className="w-6 h-6 lg:w-7 lg:h-7" fill="none" aria-hidden="true">
              <path
                d="M7 18c0-6 4-11 9-11s9 5 9 11v4H7v-4z"
                fill="#2a323d"
                stroke="#e2e8f0"
                strokeWidth="1.6"
              />
              <rect x="9.5" y="13" width="13" height="5.5" rx="1" fill="#0f172a" stroke="#facc15" strokeWidth="1.4" />
              <line x1="12" y1="15.8" x2="20" y2="15.8" stroke="#38bdf8" strokeWidth="1.8" />
            </svg>
            <span
              className="absolute -bottom-1 -right-1 px-1 text-[8px] font-hud-mono font-extrabold bg-stone-950 text-amber-300 border border-amber-400/60 leading-tight"
            >
              {rank.level}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                data-testid="lobby-callsign"
                className="font-display text-xs lg:text-sm font-bold uppercase tracking-wider text-white truncate max-w-[115px] lg:max-w-[160px]"
              >
                {career.callsign}
              </span>
              <span
                className="font-hud-mono text-[9px] lg:text-[10px] font-bold uppercase tracking-wider whitespace-nowrap"
                style={{ color: rank.tierColor }}
              >
                {rank.tierName}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-20 lg:w-28 h-1.5 bg-black/70 border border-white/15 overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.max(8, Math.round(rank.levelProgress * 100))}%`,
                    backgroundColor: rank.tierColor,
                  }}
                />
              </div>
              <span className="font-hud-mono text-[9px] text-stone-300 whitespace-nowrap">
                Lv.{rank.level}
              </span>
            </div>
          </div>
        </button>

        {/* TOP-RIGHT: Quiet Career Metrics + Online Rooms + Settings */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className="hidden lg:flex items-center gap-3 px-3.5 py-2 border border-white/15 font-hud-mono text-xs text-stone-200"
            style={{ backgroundColor: 'rgba(13, 17, 24, 0.78)' }}
          >
            <span>
              <strong className="text-amber-400">{career.totalKills}</strong> Kills
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span>
              Best <strong className="text-white">W{career.bestWave}</strong>
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-stone-300">
              {touchEnabled ? 'Mobile Touch' : 'PC Mode'}
            </span>
          </div>

          <button
            type="button"
            data-testid="btn-open-social"
            onClick={() => {
              setDrawer('none');
              onOpenSocialHub();
            }}
            className="relative min-h-[38px] lg:min-h-[42px] px-3 lg:px-4 border border-red-400/65 hover:border-red-300 flex items-center gap-2 font-display text-xs font-extrabold uppercase tracking-wider text-red-200 transition-colors whitespace-nowrap"
            style={{ backgroundColor: 'rgba(38, 12, 16, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-red-400" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span>Friends &amp; 1v1 ({Math.max(onlinePlayers, socialOnlineCount)})</span>
            {pendingSocialCount > 0 && (
              <span
                data-testid="badge-social-pending"
                className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 border border-white text-white font-hud-mono text-[10px] font-black flex items-center justify-center leading-none"
              >
                {pendingSocialCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="btn-open-multiplayer"
            onClick={() => {
              setDrawer('none');
              onOpenMultiplayerRooms();
            }}
            className="min-h-[38px] lg:min-h-[42px] px-3 lg:px-4 border border-emerald-400/55 hover:border-emerald-300 flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-emerald-300 transition-colors whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 24, 22, 0.86)' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
            </svg>
            <span>Rooms ({onlinePlayers})</span>
          </button>

          <button
            type="button"
            aria-label="Open settings"
            data-testid="btn-open-settings"
            onClick={() => {
              setDrawer('none');
              onOpenSettings();
            }}
            className="w-[38px] h-[38px] lg:w-[42px] lg:h-[42px] border border-white/25 hover:border-amber-400/70 flex items-center justify-center text-white transition-colors shrink-0"
            style={{ backgroundColor: 'rgba(13, 17, 24, 0.84)' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 lg:w-5 lg:h-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
      </div>

      {/* BOTTOM-LEFT: Iconic BGMI Mode Selector Card + Giant Golden START Button */}
      <div className="fixed left-3 bottom-3 lg:left-6 lg:bottom-6 z-10 w-[206px] lg:w-[276px] flex flex-col gap-2 pointer-events-auto">
        {/* Compact Squad / Room Invite Bar */}
        <div
          className="flex items-center justify-between gap-2 px-2.5 py-1.5 border border-white/20 text-[10px] lg:text-[11px] font-hud-mono"
          style={{ backgroundColor: 'rgba(13, 17, 24, 0.84)' }}
        >
          <span className="text-stone-200 truncate">
            {activeBotCfg
              ? `${activeBotCfg.title} · Offline`
              : isMpMode
                ? `Room: ${activeRoomCode}`
                : 'Solo Squad · Ready'}
          </span>
          <button
            type="button"
            data-testid="btn-lobby-invite"
            onClick={() => {
              setDrawer('none');
              onOpenMultiplayerRooms();
            }}
            className="text-amber-400 hover:text-amber-300 font-bold uppercase tracking-wider whitespace-nowrap shrink-0"
          >
            + Invite
          </button>
        </div>

        {/* BGMI Mode & Map Thumbnail Selector Card */}
        <button
          type="button"
          data-testid="btn-lobby-mode-select"
          onClick={() => setDrawer(drawer === 'mode' ? 'none' : 'mode')}
          className="group relative w-full h-[66px] lg:h-[94px] overflow-hidden border border-white/35 hover:border-amber-400 transition-colors text-left"
          style={{ backgroundColor: '#11161f' }}
        >
          {!currentThumbFailed && (
            <img
              src={currentThumb}
              alt={
                activeBotCfg
                  ? `${activeBotCfg.title} Offline Arena`
                  : isMpMode
                    ? 'Online TDM Warehouse Arena'
                    : 'Zombie Survival Sector'
              }
              referrerPolicy="no-referrer"
              onError={() =>
                setThumbFailed((prev) => ({
                  ...prev,
                  [usesTdmThumb ? 'tdm' : 'zombie']: true,
                }))
              }
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(8, 11, 16, 0.88) 0%, rgba(8, 11, 16, 0.45) 65%, rgba(8, 11, 16, 0.72) 100%)',
            }}
          />
          <div className="relative z-10 h-full px-3 py-2 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="font-hud-mono text-[9px] lg:text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {activeBotCfg
                  ? activeBotCfg.badgeText
                  : isMpMode
                    ? 'ONLINE · CROSS-CITY'
                    : 'SOLO · UNDEAD WAVES'}
              </span>
              <span className="font-hud-mono text-[9px] uppercase text-white/85">
                Change ▾
              </span>
            </div>
            <div>
              <div
                data-testid="lobby-selected-mode-title"
                className="font-display text-sm lg:text-lg font-bold uppercase tracking-wider text-white leading-tight hud-text-shadow"
              >
                {activeBotCfg ? activeBotCfg.title : isMpMode ? 'TDM Warehouse' : 'Zombie Survival'}
              </div>
              <div className="font-hud-mono text-[9px] lg:text-[11px] text-stone-200/90 truncate">
                {activeBotCfg
                  ? activeBotCfg.roomType === 'duel_1v1'
                    ? 'Red Cage · First to 5 Wins'
                    : `${activeBotCfg.teamSize}v${activeBotCfg.teamSize} Squad TDM · First to ${activeBotCfg.winTarget}`
                  : isMpMode
                    ? 'Team Red vs Blue · Live PvP'
                    : 'Monster_001 Boss · Loot Drops'}
              </div>
            </div>
          </div>
        </button>

        {/* ONLINE QUICK MATCH + TRAINING TUTORIAL ROW */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="btn-lobby-quick-match"
            onClick={(e) => {
              e.currentTarget.blur();
              setDrawer('none');
              onStartQuickMatch('tdm');
            }}
            className="tactical-btn h-[34px] lg:h-[38px] px-2 border border-cyan-400/70 bg-cyan-950/85 hover:bg-cyan-900/90 text-cyan-200 font-display text-[11px] lg:text-xs font-extrabold uppercase tracking-[0.1em] transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <span>Quick Match</span>
          </button>

          <button
            type="button"
            data-testid="btn-start-tutorial"
            onClick={(e) => {
              e.currentTarget.blur();
              setDrawer('none');
              onStartTutorial();
            }}
            className="tactical-btn h-[34px] lg:h-[38px] px-2 border border-emerald-400/55 bg-emerald-950/75 hover:bg-emerald-900/85 text-emerald-200 font-display text-[11px] lg:text-xs font-bold uppercase tracking-[0.1em] transition-colors flex items-center justify-center whitespace-nowrap"
          >
            <span>Tutorial</span>
          </button>
        </div>

        {/* ICONIC BGMI GOLDEN YELLOW START BUTTON */}
        <button
          type="button"
          data-start="true"
          data-testid="btn-start-play"
          onClick={(e) => {
            e.currentTarget.blur();
            setDrawer('none');
            onStartSelectedMode();
          }}
          className="tactical-btn w-full h-[46px] lg:h-[58px] bg-amber-500 hover:bg-amber-400 active:scale-[0.985] text-stone-950 font-display font-extrabold text-lg lg:text-2xl tracking-[0.22em] uppercase shadow-2xl transition-all flex flex-col items-center justify-center leading-none"
        >
          <span>START</span>
          <span className="font-hud-mono text-[9px] lg:text-[10px] font-bold tracking-[0.16em] text-stone-900/85 mt-0.5">
            {activeBotCfg
              ? `PLAY OFFLINE · ${activeBotCfg.roomCode}`
              : isMpMode
                ? `DEPLOY ${activeRoomCode}`
                : 'MAIN MAP · ZOMBIE MODE'}
          </span>
        </button>
      </div>

      {/* RIGHT VERTICAL RAIL: BGMI Inventory / Armory & Career Side Menu */}
      <div className="fixed right-3 top-1/2 -translate-y-1/2 lg:right-6 z-10 flex flex-col gap-2 w-[124px] lg:w-[164px] pointer-events-auto">
        <button
          type="button"
          data-testid="btn-lobby-inventory"
          onClick={() => setDrawer(drawer === 'inventory' ? 'none' : 'inventory')}
          className="tactical-btn px-3 py-2.5 lg:px-4 lg:py-3 border flex items-center justify-between gap-2 transition-colors text-left"
          style={{
            backgroundColor:
              drawer === 'inventory' ? 'rgba(245, 158, 11, 0.94)' : 'rgba(13, 17, 24, 0.84)',
            borderColor:
              drawer === 'inventory' ? '#fef08a' : 'rgba(255, 255, 255, 0.25)',
            color: drawer === 'inventory' ? '#0c0f14' : '#f8fafc',
          }}
        >
          <div>
            <div className="font-display text-xs lg:text-sm font-bold uppercase tracking-wider leading-none">
              Armory
            </div>
            <div
              className="font-hud-mono text-[9px] mt-0.5 truncate"
              style={{ color: drawer === 'inventory' ? '#1c1917' : '#fbbf24' }}
            >
              Guns &amp; Outfits
            </div>
          </div>
          <svg viewBox="0 0 24 24" className="w-4 h-4 lg:w-5 lg:h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M4 11h12l4 2v3h-5l-2 4h-3l1-4H4v-5z" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          data-testid="btn-lobby-career"
          onClick={() => setDrawer(drawer === 'career' ? 'none' : 'career')}
          className="tactical-btn px-3 py-2.5 lg:px-4 lg:py-3 border flex items-center justify-between gap-2 transition-colors text-left"
          style={{
            backgroundColor:
              drawer === 'career' ? 'rgba(245, 158, 11, 0.94)' : 'rgba(13, 17, 24, 0.84)',
            borderColor:
              drawer === 'career' ? '#fef08a' : 'rgba(255, 255, 255, 0.25)',
            color: drawer === 'career' ? '#0c0f14' : '#f8fafc',
          }}
        >
          <div>
            <div className="font-display text-xs lg:text-sm font-bold uppercase tracking-wider leading-none">
              Career
            </div>
            <div
              className="font-hud-mono text-[9px] mt-0.5 truncate"
              style={{ color: drawer === 'career' ? '#1c1917' : rank.tierColor }}
            >
              {rank.tierName} Tier
            </div>
          </div>
          <svg viewBox="0 0 24 24" className="w-4 h-4 lg:w-5 lg:h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 3l2.6 5.3 5.9.9-4.3 4.2 1 5.9L12 16.5 6.8 19.3l1-5.9-4.3-4.2 5.9-.9L12 3z" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          data-testid="btn-lobby-loadout-mode"
          onClick={() => setDrawer(drawer === 'mode' ? 'none' : 'mode')}
          className="tactical-btn px-3 py-2.5 lg:px-4 lg:py-3 border flex items-center justify-between gap-2 transition-colors text-left"
          style={{
            backgroundColor:
              drawer === 'mode' ? 'rgba(245, 158, 11, 0.94)' : 'rgba(13, 17, 24, 0.84)',
            borderColor:
              drawer === 'mode' ? '#fef08a' : 'rgba(255, 255, 255, 0.25)',
            color: drawer === 'mode' ? '#0c0f14' : '#f8fafc',
          }}
        >
          <div>
            <div className="font-display text-xs lg:text-sm font-bold uppercase tracking-wider leading-none">
              Modes
            </div>
            <div
              className="font-hud-mono text-[9px] mt-0.5 truncate"
              style={{ color: drawer === 'mode' ? '#1c1917' : '#cbd5e1' }}
            >
              TDM / Bots / Zombies
            </div>
          </div>
          <svg viewBox="0 0 24 24" className="w-4 h-4 lg:w-5 lg:h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="1.5" />
            <path d="M9 4v16M15 4v16M3 10h18" />
          </svg>
        </button>
      </div>

      {/* BOTTOM-CENTER: 3D LOBBY EMOTE BAR (Hey 👋🏻, Clap 👏, Salute 🫡, GG 🔥) */}
      {drawer === 'none' && !quickMatch.searching && (
        <div className="fixed bottom-3 lg:bottom-5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 pointer-events-none">
          {activeEmote && (
            <div
              key={activeEmote.seq}
              data-testid="lobby-active-emote"
              className="px-3 py-1 border bg-stone-950/90 flex items-center gap-1.5 shadow-lg duel-pop-in"
              style={{ borderColor: activeEmote.accentColor }}
            >
              <span className="text-base leading-none" aria-hidden="true">
                {activeEmote.emoji}
              </span>
              <span
                className="font-hud-mono text-[10px] font-extrabold uppercase tracking-wider"
                style={{ color: activeEmote.accentColor }}
              >
                {activeEmote.label}!
              </span>
            </div>
          )}

          <div
            data-testid="lobby-emote-bar"
            className="pointer-events-auto flex items-center gap-1 px-1.5 py-1 border border-white/20 shadow-lg"
            style={{ backgroundColor: 'rgba(12, 16, 23, 0.86)' }}
          >
            {EMOTE_PRESETS.map((em) => (
              <button
                key={em.id}
                type="button"
                data-testid={`btn-lobby-emote-${em.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onTriggerEmote(em.id);
                }}
                className="px-2 py-1 lg:px-2.5 lg:py-1.5 border border-white/12 hover:border-amber-400/75 bg-white/5 hover:bg-amber-500/20 flex items-center gap-1 font-hud-mono text-[10px] lg:text-[11px] font-bold text-stone-100 transition-colors whitespace-nowrap"
              >
                <span className="text-sm leading-none" aria-hidden="true">
                  {em.emoji}
                </span>
                <span className="hidden sm:inline">{em.name}</span>
              </button>
            ))}
          </div>

          <span className="font-hud-mono text-[9px] uppercase tracking-[0.16em] text-stone-200/80 hud-text-shadow whitespace-nowrap hidden lg:block">
            Drag operative to spin · Tap Emotes to wave or clap
          </span>
        </div>
      )}

      {/* LIVE ONLINE QUICK MATCH MATCHMAKING OVERLAY */}
      {quickMatch.searching && (
        <div
          data-testid="quick-match-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto"
          style={{ backgroundColor: 'rgba(6, 10, 16, 0.84)' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick Match Matchmaking"
            className="w-full max-w-md tactical-panel border p-5 lg:p-6 text-stone-100 shadow-2xl"
            style={{
              backgroundColor: 'rgba(13, 18, 27, 0.98)',
              borderColor: 'rgba(34, 211, 238, 0.6)',
            }}
          >
            <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-white/10">
              <div>
                <div className="font-hud-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                  LIVE ONLINE MATCHMAKING
                </div>
                <h2 className="font-display text-xl font-extrabold uppercase tracking-wider text-white mt-0.5">
                  Searching Quick Match
                </h2>
              </div>
              <div
                data-testid="quick-match-timer"
                className="px-2.5 py-1 border border-cyan-400/50 bg-cyan-950/60 font-hud-mono text-sm font-black text-cyan-200"
              >
                {String(Math.floor(qmElapsedSec / 60)).padStart(2, '0')}:
                {String(qmElapsedSec % 60).padStart(2, '0')}
              </div>
            </div>

            {/* Mode Switcher inside Quick Match Queue */}
            <div className="grid grid-cols-2 gap-1.5 mb-4">
              <button
                type="button"
                data-testid="btn-qm-mode-tdm"
                onClick={() => onStartQuickMatch('tdm')}
                className="py-2 px-2 border font-display text-xs font-extrabold uppercase tracking-wider transition-colors"
                style={{
                  backgroundColor:
                    quickMatch.mode === 'tdm' ? 'rgba(34, 211, 238, 0.2)' : 'rgba(255,255,255,0.03)',
                  borderColor:
                    quickMatch.mode === 'tdm' ? '#22d3ee' : 'rgba(255,255,255,0.14)',
                  color: quickMatch.mode === 'tdm' ? '#a5f3fc' : '#cbd5e1',
                }}
              >
                TDM Warehouse
              </button>
              <button
                type="button"
                data-testid="btn-qm-mode-duel"
                onClick={() => onStartQuickMatch('duel_1v1')}
                className="py-2 px-2 border font-display text-xs font-extrabold uppercase tracking-wider transition-colors"
                style={{
                  backgroundColor:
                    quickMatch.mode === 'duel_1v1' ? 'rgba(248, 113, 113, 0.22)' : 'rgba(255,255,255,0.03)',
                  borderColor:
                    quickMatch.mode === 'duel_1v1' ? '#f87171' : 'rgba(255,255,255,0.14)',
                  color: quickMatch.mode === 'duel_1v1' ? '#fecaca' : '#cbd5e1',
                }}
              >
                1v1 Red Cage
              </button>
            </div>

            <div className="p-3.5 border border-white/10 bg-stone-950/75 mb-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full border-2 border-cyan-400/70 border-t-amber-400 animate-spin shrink-0" />
              <div className="min-w-0">
                <div
                  data-testid="quick-match-queue-count"
                  className="font-hud-mono text-xs font-bold text-white"
                >
                  Players in Queue: {Math.max(1, quickMatch.queueCount)} · Online: {Math.max(1, onlinePlayers, socialOnlineCount)}
                </div>
                <p className="font-hud-mono text-[10px] text-stone-400 mt-0.5 leading-snug">
                  When another online player taps Quick Match, both of you deploy straight into the same live arena together.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="btn-quick-match-deploy-now"
                onClick={() => onDeployQuickMatchNow(quickMatch.mode)}
                className="tactical-btn min-h-[42px] px-3 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xs font-extrabold uppercase tracking-wider"
              >
                Enter Arena Now
              </button>
              <button
                type="button"
                data-testid="btn-quick-match-cancel"
                onClick={onCancelQuickMatch}
                className="tactical-btn min-h-[42px] px-3 bg-stone-800 hover:bg-stone-700 border border-white/15 text-stone-100 font-display text-xs font-bold uppercase tracking-wider"
              >
                Cancel Search
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed right-3 bottom-2.5 lg:right-6 lg:bottom-5 z-10 text-right pointer-events-none">
        <div className="font-display text-xs lg:text-base font-bold uppercase tracking-[0.18em] text-white hud-text-shadow leading-none">
          MOBILE <span className="text-amber-400">INDIA</span>
        </div>
        <div
          data-testid="creator-credit"
          className="font-display text-[10px] lg:text-xs font-bold uppercase tracking-[0.2em] text-amber-400 hud-text-shadow mt-0.5 whitespace-nowrap"
        >
          OM GAMES · MADE BY OM BRAHMAN
        </div>
      </div>

      {/* ==================== BGMI MODE & MAP SELECTOR MODAL ==================== */}
      {drawer === 'mode' && (
        <div
          data-testid="bgmi-modal-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto"
          style={{ backgroundColor: 'rgba(8, 11, 16, 0.84)' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select game mode"
            data-testid="bgmi-mode-dialog"
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto tactical-panel border p-5 lg:p-6 text-stone-100 shadow-2xl"
            style={{
              backgroundColor: 'rgba(14, 19, 27, 0.98)',
              borderColor: 'rgba(245, 158, 11, 0.5)',
            }}
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-white/10">
              <div>
                <h2 className="font-display text-xl lg:text-2xl font-bold uppercase tracking-wider text-white">
                  Select Battle Mode
                </h2>
                <p className="font-hud-mono text-[11px] text-stone-400">
                  Choose Online TDM (Delhi ↔ Mumbai) or Solo Zombie Outbreak
                </p>
              </div>
              <button
                type="button"
                data-testid="btn-mode-close"
                onClick={() => setDrawer('none')}
                className="tactical-btn min-h-[36px] px-4 bg-stone-800 hover:bg-stone-700 text-stone-100 font-display text-xs font-bold uppercase tracking-wider"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-5">
              {/* Online TDM Card */}
              <button
                type="button"
                data-testid="mode-card-multiplayer"
                onClick={() => {
                  onSelectMode('multiplayer');
                  setDrawer('none');
                }}
                className="group relative overflow-hidden border-2 text-left transition-all"
                style={{
                  borderColor: isMpMode ? '#f59e0b' : 'rgba(255, 255, 255, 0.16)',
                  backgroundColor: '#10151e',
                }}
              >
                <div className="relative h-32 lg:h-40 w-full overflow-hidden">
                  {!thumbFailed.tdm && (
                    <img
                      src={modeThumbTdm}
                      alt="Online TDM Warehouse Arena"
                      referrerPolicy="no-referrer"
                      onError={() => setThumbFailed((p) => ({ ...p, tdm: true }))}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(8,11,16,0.1) 0%, rgba(8,11,16,0.92) 100%)',
                    }}
                  />
                  {isMpMode && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 bg-amber-500 text-stone-950 font-hud-mono text-[10px] font-extrabold uppercase">
                      Selected
                    </span>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="font-hud-mono text-[10px] uppercase tracking-wider text-emerald-400">
                    Live Internet PvP · {onlinePlayers} Online
                  </div>
                  <div className="font-display text-lg font-bold uppercase tracking-wide text-white mt-0.5">
                    TDM Warehouse
                  </div>
                  <p className="text-xs text-stone-300 mt-1">
                    Team Red vs Team Blue · Frag Grenades, Medkits, 3s Respawn &amp; Private Room Codes.
                  </p>
                </div>
              </button>

              {/* Solo Zombie Survival Card */}
              <button
                type="button"
                data-testid="mode-card-solo"
                onClick={() => {
                  onSelectMode('solo');
                  setDrawer('none');
                }}
                className="group relative overflow-hidden border-2 text-left transition-all"
                style={{
                  borderColor: isSoloMode ? '#f59e0b' : 'rgba(255, 255, 255, 0.16)',
                  backgroundColor: '#10151e',
                }}
              >
                <div className="relative h-32 lg:h-40 w-full overflow-hidden">
                  {!thumbFailed.zombie && (
                    <img
                      src={modeThumbZombie}
                      alt="Zombie Survival Outbreak Arena"
                      referrerPolicy="no-referrer"
                      onError={() => setThumbFailed((p) => ({ ...p, zombie: true }))}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(8,11,16,0.1) 0%, rgba(8,11,16,0.92) 100%)',
                    }}
                  />
                  {isSoloMode && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 bg-amber-500 text-stone-950 font-hud-mono text-[10px] font-extrabold uppercase">
                      Selected
                    </span>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="font-hud-mono text-[10px] uppercase tracking-wider text-amber-400">
                    Solo Tactical Waves · Dynamic Scaling
                  </div>
                  <div className="font-display text-lg font-bold uppercase tracking-wide text-white mt-0.5">
                    Zombie Survival
                  </div>
                  <p className="text-xs text-stone-300 mt-1">
                    Battle Monster_001 &amp; escalating undead waves with limited ammo, explosive barrels &amp; drops.
                  </p>
                </div>
              </button>
            </div>

            {/* OFFLINE BOT MODES (1v1 Red Cage 5-Win · 2v2 Squad · 4v4 Warehouse TDM — Zero Internet Needed) */}
            <div className="mb-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="font-hud-mono text-[10px] font-extrabold uppercase tracking-[0.2em] text-cyan-300">
                  OFFLINE BOT ARENAS · NO INTERNET REQUIRED
                </div>
                <span className="font-hud-mono text-[10px] text-stone-400 uppercase">
                  1v1 · 2v2 · 4v4 · OpenStrike · OpenSF
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.values(BOT_MATCH_CONFIGS).map((cfg) => {
                  const isSelected = selectedMode === cfg.id;
                  const slug = cfg.id.replace(/_/g, '-');
                  const accent =
                    cfg.id === 'bot_1v1'
                      ? '#ef4444'
                      : cfg.id === 'bot_2v2'
                        ? '#38bdf8'
                        : cfg.id === 'openstrike_foundry'
                          ? '#f59e0b'
                          : cfg.id === 'opensf_desert_camp'
                            ? '#eab308'
                            : '#22c55e';
                  return (
                    <div
                      key={cfg.id}
                      data-testid={`mode-card-${slug}`}
                      className="border-2 p-3 flex flex-col justify-between gap-2.5 transition-all"
                      style={{
                        borderColor: isSelected ? '#f59e0b' : 'rgba(255, 255, 255, 0.16)',
                        background:
                          cfg.id === 'bot_1v1'
                            ? 'linear-gradient(150deg, rgba(69, 10, 10, 0.72) 0%, rgba(16, 21, 30, 0.96) 100%)'
                            : cfg.id === 'bot_2v2'
                              ? 'linear-gradient(150deg, rgba(8, 47, 73, 0.72) 0%, rgba(16, 21, 30, 0.96) 100%)'
                              : cfg.id === 'openstrike_foundry'
                                ? 'linear-gradient(150deg, rgba(120, 53, 15, 0.78) 0%, rgba(16, 21, 30, 0.96) 100%)'
                                : cfg.id === 'opensf_desert_camp'
                                  ? 'linear-gradient(150deg, rgba(161, 98, 7, 0.76) 0%, rgba(28, 22, 16, 0.96) 100%)'
                                  : 'linear-gradient(150deg, rgba(6, 78, 59, 0.68) 0%, rgba(16, 21, 30, 0.96) 100%)',
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className="font-hud-mono text-[9px] font-extrabold uppercase tracking-wider"
                            style={{ color: accent }}
                          >
                            {cfg.badgeText}
                          </span>
                          {isSelected && (
                            <span className="px-1.5 py-0.5 bg-amber-500 text-stone-950 font-hud-mono text-[9px] font-extrabold uppercase">
                              Selected
                            </span>
                          )}
                        </div>
                        <div className="font-display text-base font-extrabold uppercase tracking-wide text-white mt-1">
                          {cfg.title}
                        </div>
                        <p className="text-[11px] text-stone-300 mt-1 leading-snug">
                          {cfg.description}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <button
                          type="button"
                          data-testid={`btn-select-${slug}`}
                          onClick={() => {
                            onSelectMode(cfg.id);
                          }}
                          className="tactical-btn py-1.5 px-2 bg-stone-800/90 hover:bg-stone-700 border border-white/20 text-stone-100 font-display text-[10px] font-bold uppercase tracking-wider"
                        >
                          {isSelected ? 'Selected' : 'Select'}
                        </button>
                        <button
                          type="button"
                          data-testid={`btn-play-${slug}`}
                          onClick={() => {
                            setDrawer('none');
                            onStartOfflineBotMatch(cfg.id);
                          }}
                          className="tactical-btn py-1.5 px-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-[10px] font-extrabold uppercase tracking-wider"
                        >
                          Play Now
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 1v1 RED CAGE (5 ROUNDS) FEATURED BANNER CARD */}
            <button
              type="button"
              data-testid="mode-card-duel1v1"
              onClick={() => {
                setDrawer('none');
                onStartQuickDuel1v1();
              }}
              className="w-full mb-4 p-3.5 border-2 border-red-500/75 hover:border-red-400 text-left flex flex-wrap items-center justify-between gap-3 transition-colors"
              style={{
                background:
                  'linear-gradient(90deg, rgba(69, 10, 10, 0.85) 0%, rgba(18, 16, 24, 0.96) 100%)',
              }}
            >
              <div>
                <div className="font-hud-mono text-[10px] font-extrabold uppercase tracking-[0.2em] text-red-400">
                  ONLINE · 1v1 CHALLENGE · FIRST TO 5 WINS · LOBBY OUTFITS SYNCED
                </div>
                <div className="font-display text-lg font-extrabold uppercase tracking-wider text-white mt-0.5">
                  Online 1v1 Red Cage Duel Arena
                </div>
                <p className="text-xs text-stone-300 mt-0.5">
                  Locked inside glowing Red Cages for 5s, cages drop, kill wins the round (1-0) with animated score &amp; victory celebration!
                </p>
              </div>
              <span className="tactical-btn px-4 py-2 bg-red-600 text-white font-display text-xs font-extrabold uppercase tracking-wider shrink-0">
                Online 1v1 Cage
              </span>
            </button>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setDrawer('none');
                  onOpenMultiplayerRooms();
                }}
                className="tactical-btn min-h-[40px] px-4 bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-300 font-display text-xs font-bold uppercase tracking-wider"
              >
                Custom Room / Invite Friend
              </button>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                className="tactical-btn min-h-[40px] px-6 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xs font-bold uppercase tracking-wider"
              >
                Confirm Mode
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== BGMI ARMORY & OUTFIT DRAWER (Docked Right — 3D Soldier Stays Live!) ==================== */}
      {drawer === 'inventory' && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Armory and Outfit Loadout"
          data-testid="bgmi-modal-overlay"
          className="fixed right-2.5 top-14 bottom-12 lg:right-6 lg:top-20 lg:bottom-16 z-50 w-[290px] lg:w-[360px] tactical-panel border p-4 lg:p-5 text-stone-100 shadow-2xl flex flex-col pointer-events-auto overflow-hidden"
          style={{
            backgroundColor: 'rgba(13, 18, 26, 0.96)',
            borderColor: 'rgba(245, 158, 11, 0.5)',
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
            <div>
              <h2 className="font-display text-lg lg:text-xl font-bold uppercase tracking-wider text-white">
                Armory &amp; Loadout
              </h2>
              <p className="font-hud-mono text-[10px] text-stone-400">
                Changes preview live on your 3D operative
              </p>
            </div>
            <button
              type="button"
              data-testid="btn-inventory-close"
              onClick={() => setDrawer('none')}
              className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-xs font-display font-bold uppercase text-stone-100"
            >
              Done
            </button>
          </div>

          {/* Segmented Armory Tabs (Characters · Weapons · Outfits) */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-stone-950/90 border border-white/10 mb-3.5">
            <button
              type="button"
              data-testid="tab-armory-characters"
              onClick={() => setInventoryTab('characters')}
              className="py-1.5 font-display text-[11px] font-bold uppercase tracking-wider transition-colors"
              style={{
                backgroundColor: inventoryTab === 'characters' ? '#f59e0b' : 'transparent',
                color: inventoryTab === 'characters' ? '#0c0f14' : '#cbd5e1',
              }}
            >
              Characters
            </button>
            <button
              type="button"
              data-testid="tab-armory-weapons"
              onClick={() => setInventoryTab('weapons')}
              className="py-1.5 font-display text-[11px] font-bold uppercase tracking-wider transition-colors"
              style={{
                backgroundColor: inventoryTab === 'weapons' ? '#f59e0b' : 'transparent',
                color: inventoryTab === 'weapons' ? '#0c0f14' : '#cbd5e1',
              }}
            >
              Weapons
            </button>
            <button
              type="button"
              data-testid="tab-armory-outfits"
              onClick={() => setInventoryTab('outfits')}
              className="py-1.5 font-display text-[11px] font-bold uppercase tracking-wider transition-colors"
              style={{
                backgroundColor: inventoryTab === 'outfits' ? '#f59e0b' : 'transparent',
                color: inventoryTab === 'outfits' ? '#0c0f14' : '#cbd5e1',
              }}
            >
              Outfits
            </button>
          </div>

          {/* Scrollable Armory Content */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {inventoryTab === 'characters' ? (
              LOBBY_CHARACTERS.map((char) => {
                const active = career.characterId === char.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    data-testid={`armory-character-${char.id}`}
                    onClick={() => onSelectCharacter(char.id)}
                    className="w-full p-3 border flex items-center justify-between gap-3 text-left transition-colors"
                    style={{
                      backgroundColor: active
                        ? 'rgba(245, 158, 11, 0.14)'
                        : 'rgba(255, 255, 255, 0.03)',
                      borderColor: active ? '#f59e0b' : 'rgba(255, 255, 255, 0.14)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold uppercase tracking-wider text-white">
                          {char.name}
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-400/40 font-hud-mono text-[9px] font-bold text-amber-300">
                          {char.badge}
                        </span>
                      </div>
                      <div className="font-hud-mono text-[10px] text-stone-400 mt-0.5 truncate">
                        {char.subtitle}
                      </div>
                    </div>
                    <span
                      className="font-hud-mono text-[10px] font-bold uppercase shrink-0"
                      style={{ color: active ? '#fbbf24' : '#94a3b8' }}
                    >
                      {active ? 'Active' : 'Select'}
                    </span>
                  </button>
                );
              })
            ) : inventoryTab === 'weapons' ? (
              <div className="space-y-3">
                <div className="space-y-2">
                  {WEAPON_CONFIGS.map((w) => {
                    const equipped = career.primaryWeapon === w.id;
                    const dmgPct = Math.min(100, Math.round((w.damage / 90) * 100));
                    const rpmPct = Math.min(100, Math.round(((1 / w.shotCooldown) / 11) * 100));
                    const capPct = Math.min(100, Math.round((w.maxBullets / 36) * 100));
                    return (
                      <button
                        key={w.id}
                        type="button"
                        data-testid={`armory-weapon-${w.id}`}
                        onClick={() => onSelectPrimaryWeapon(w.id)}
                        className="w-full p-3 border text-left transition-colors"
                        style={{
                          backgroundColor: equipped
                            ? 'rgba(245, 158, 11, 0.14)'
                            : 'rgba(255, 255, 255, 0.03)',
                          borderColor: equipped ? '#f59e0b' : 'rgba(255, 255, 255, 0.12)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div>
                            <span className="font-display text-sm font-bold uppercase tracking-wider text-white">
                              {w.label}
                            </span>
                            <span className="ml-2 font-hud-mono text-[10px] text-stone-400">
                              {w.role}
                            </span>
                          </div>
                          <span
                            className="font-hud-mono text-[10px] font-bold uppercase"
                            style={{ color: equipped ? '#fbbf24' : '#94a3b8' }}
                          >
                            {equipped ? 'Equipped' : 'Equip'}
                          </span>
                        </div>

                        <div className="space-y-1.5 font-hud-mono text-[10px] text-stone-300">
                          <div className="flex items-center gap-2">
                            <span className="w-12 text-stone-400">DMG</span>
                            <div className="flex-1 h-1.5 bg-stone-900 overflow-hidden">
                              <div className="h-full bg-amber-400" style={{ width: `${dmgPct}%` }} />
                            </div>
                            <span className="w-7 text-right">{w.damage}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-12 text-stone-400">FIRE</span>
                            <div className="flex-1 h-1.5 bg-stone-900 overflow-hidden">
                              <div className="h-full bg-emerald-400" style={{ width: `${rpmPct}%` }} />
                            </div>
                            <span className="w-7 text-right">{Math.round(1 / w.shotCooldown)}/s</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-12 text-stone-400">MAG</span>
                            <div className="flex-1 h-1.5 bg-stone-900 overflow-hidden">
                              <div className="h-full bg-sky-400" style={{ width: `${capPct}%` }} />
                            </div>
                            <span className="w-7 text-right">{w.maxBullets}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Evo & Mythic 3D Weapon Skins */}
                <div
                  data-testid="armory-weapon-skins-section"
                  className="pt-2.5 border-t border-white/12 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                      Evo &amp; Mythic Weapon Finishes
                    </span>
                    <span className="font-hud-mono text-[10px] text-stone-400">
                      Live 3D Finish
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {WEAPON_SKIN_PRESETS.map((skin) => {
                      const active = career.weaponSkinId === skin.id;
                      const tierColor =
                        skin.tier === 'Mythic'
                          ? '#facc15'
                          : skin.tier === 'Evo'
                            ? '#f87171'
                            : skin.tier === 'Epic'
                              ? '#4ade80'
                              : '#94a3b8';
                      return (
                        <button
                          key={skin.id}
                          type="button"
                          data-testid={`armory-skin-${skin.id}`}
                          aria-pressed={active}
                          onClick={() => onSelectWeaponSkin(skin.id)}
                          className="p-2 border text-left transition-colors flex items-center gap-2"
                          style={{
                            backgroundColor: active
                              ? 'rgba(245, 158, 11, 0.16)'
                              : 'rgba(255, 255, 255, 0.03)',
                            borderColor: active ? '#f59e0b' : 'rgba(255, 255, 255, 0.14)',
                          }}
                        >
                          <span
                            className="w-6 h-6 shrink-0 border border-white/30"
                            style={{
                              background: `linear-gradient(135deg, ${skin.primaryHex} 0%, ${skin.accentHex} 100%)`,
                            }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-[11px] font-bold uppercase tracking-wide text-white truncate">
                              {skin.label}
                            </div>
                            <div
                              className="font-hud-mono text-[9px] font-bold uppercase"
                              style={{ color: active ? '#fde047' : tierColor }}
                            >
                              {active ? 'Equipped' : skin.tier}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              OUTFIT_PRESETS.map((outfit) => {
                const equipped = career.outfitId === outfit.id;
                return (
                  <button
                    key={outfit.id}
                    type="button"
                    data-testid={`armory-outfit-${outfit.id}`}
                    onClick={() => onSelectOutfit(outfit.id)}
                    className="w-full p-3 border flex items-center justify-between gap-3 text-left transition-colors"
                    style={{
                      backgroundColor: equipped
                        ? 'rgba(245, 158, 11, 0.14)'
                        : 'rgba(255, 255, 255, 0.03)',
                      borderColor: equipped ? '#f59e0b' : 'rgba(255, 255, 255, 0.12)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-7 h-7 shrink-0 border border-white/40"
                        style={{ backgroundColor: outfit.swatchColor }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold uppercase tracking-wide text-white truncate">
                          {outfit.name}
                        </div>
                        <div className="font-hud-mono text-[10px] text-stone-400 truncate">
                          {outfit.subtitle}
                        </div>
                      </div>
                    </div>
                    <span
                      className="font-hud-mono text-[10px] font-bold uppercase shrink-0"
                      style={{ color: equipped ? '#fbbf24' : '#94a3b8' }}
                    >
                      {equipped ? 'Equipped' : 'Wear'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== BGMI PROFILE & CAREER STATS MODAL ==================== */}
      {drawer === 'career' && (
        <div
          data-testid="bgmi-modal-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto"
          style={{ backgroundColor: 'rgba(8, 11, 16, 0.84)' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Operative Profile and Career Rank"
            data-testid="bgmi-career-dialog"
            className="w-full max-w-md max-h-[90vh] overflow-y-auto tactical-panel border p-5 lg:p-6 text-stone-100 shadow-2xl"
            style={{
              backgroundColor: 'rgba(14, 19, 27, 0.98)',
              borderColor: 'rgba(245, 158, 11, 0.5)',
            }}
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-white/10">
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-wider text-white">
                  Operative Career
                </h2>
                <p className="font-hud-mono text-[11px] text-stone-400">
                  {rank.tierName} Tier · Level {rank.level} ({rank.xp} XP)
                </p>
              </div>
              <button
                type="button"
                data-testid="btn-career-close"
                onClick={() => setDrawer('none')}
                className="tactical-btn min-h-[36px] px-4 bg-stone-800 hover:bg-stone-700 text-stone-100 font-display text-xs font-bold uppercase"
              >
                Close
              </button>
            </div>

            {/* Editable Callsign */}
            <div className="mb-4">
              <label
                htmlFor="lobby-callsign-input"
                className="block font-hud-mono text-[10px] uppercase tracking-wider text-stone-400 mb-1"
              >
                Operative Callsign
              </label>
              <div className="flex gap-2">
                <input
                  id="lobby-callsign-input"
                  type="text"
                  maxLength={16}
                  value={callsignDraft}
                  onChange={(e) => setCallsignDraft(e.target.value)}
                  className="flex-1 px-3 py-2 bg-stone-900 border border-white/15 focus:border-amber-400 focus:outline-none font-hud-mono text-sm text-white"
                />
                <button
                  type="button"
                  onClick={handleSaveCallsign}
                  className="tactical-btn px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xs font-bold uppercase"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Career Stat Tiles */}
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              <div className="bg-stone-900/90 border border-white/10 p-3">
                <div className="font-hud-mono text-[10px] uppercase text-stone-400">Career Kills</div>
                <div className="font-hud-mono text-2xl font-bold text-white mt-0.5">
                  {career.totalKills}
                </div>
              </div>
              <div className="bg-stone-900/90 border border-white/10 p-3">
                <div className="font-hud-mono text-[10px] uppercase text-stone-400">Headshots</div>
                <div className="font-hud-mono text-2xl font-bold text-red-400 mt-0.5">
                  {career.totalHeadshots}
                </div>
              </div>
              <div className="bg-stone-900/90 border border-white/10 p-3">
                <div className="font-hud-mono text-[10px] uppercase text-stone-400">Highest Wave</div>
                <div className="font-hud-mono text-2xl font-bold text-amber-400 mt-0.5">
                  W{career.bestWave}
                </div>
              </div>
              <div className="bg-stone-900/90 border border-white/10 p-3">
                <div className="font-hud-mono text-[10px] uppercase text-stone-400">Matches Played</div>
                <div className="font-hud-mono text-2xl font-bold text-emerald-400 mt-0.5">
                  {career.matchesPlayed}
                </div>
              </div>
            </div>

            {/* Rank Progress Bar */}
            <div className="p-3 bg-stone-900/80 border border-white/10">
              <div className="flex items-center justify-between font-hud-mono text-[11px] mb-1.5">
                <span style={{ color: rank.tierColor }} className="font-bold uppercase">
                  {rank.tierName} · Lv.{rank.level}
                </span>
                <span className="text-stone-300">
                  {rank.xp} / {rank.nextLevelXp} XP
                </span>
              </div>
              <div className="w-full h-2 bg-black/75 overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.max(4, Math.round(rank.levelProgress * 100))}%`,
                    backgroundColor: rank.tierColor,
                  }}
                />
              </div>
            </div>

            {/* Account Cloud Sync / Sign Out Strip */}
            <div className="mt-4 pt-3.5 border-t border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-hud-mono text-[10px] uppercase tracking-wider text-stone-400">
                  {isGoogleSignedIn ? 'Google Account Synced' : 'Guest Account (Local)'}
                </div>
                <div className="font-hud-mono text-[11px] text-stone-200 truncate">
                  {isGoogleSignedIn ? accountEmail ?? 'Verified Operative' : 'Sync stats to Google'}
                </div>
              </div>
              {isGoogleSignedIn ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="btn-career-switch-google"
                    onClick={() => {
                      setDrawer('none');
                      onLinkGoogleAccount();
                    }}
                    className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 border border-white/20 font-display text-[11px] font-bold uppercase text-stone-100"
                  >
                    Switch
                  </button>
                  <button
                    type="button"
                    data-testid="btn-career-signout"
                    onClick={() => {
                      setDrawer('none');
                      onSignOutAccount();
                    }}
                    className="px-3 py-1.5 bg-red-950/80 hover:bg-red-900 border border-red-500/40 font-display text-[11px] font-bold uppercase text-red-200"
                  >
                    Log Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="btn-career-link-google"
                    onClick={() => {
                      setDrawer('none');
                      onLinkGoogleAccount();
                    }}
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 font-display text-[11px] font-bold uppercase text-stone-950"
                  >
                    Quick Google Login
                  </button>
                  <button
                    type="button"
                    data-testid="btn-career-signout"
                    onClick={() => {
                      setDrawer('none');
                      onSignOutAccount();
                    }}
                    className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 font-display text-[11px] font-bold uppercase text-stone-200"
                  >
                    Exit
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
