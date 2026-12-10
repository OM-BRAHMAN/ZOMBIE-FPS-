import React, { useEffect, useRef, useState } from 'react';
import {
  computeCompassHeadingDeg,
  createMultiTouchState,
  DEFAULT_HUD_CONTROL_CONFIG,
  EMOTE_PRESETS,
  getCompassWindowTicks,
  MAX_CHAT_MESSAGE_LENGTH,
  QUICK_CHAT_PRESETS,
  shouldAcceptInstantTap,
  WEAPON_CONFIGS,
  type EmoteId,
  type HitFeedbackSettings,
  type HudControlConfig,
  type HudControlId,
  type HudLayoutSettings,
  type WeaponId,
} from '../game/fpsRules';
import type { HudSnapshot } from '../game/fpsEngine';
import { TacticalMinimap } from './TacticalMinimap';

interface GameHudProps {
  hud: HudSnapshot;
  touchEnabled: boolean;
  muted: boolean;
  hudLayout: HudLayoutSettings;
  hitFeedback: HitFeedbackSettings;
  editingHud: boolean;
  selectedControl: HudControlId | null;
  onSelectControl: (id: HudControlId) => void;
  onUpdateControl: (id: HudControlId, patch: Partial<HudControlConfig>) => void;
  onToggleTouch: () => void;
  onToggleMute: () => void;
  onToggleHudEdit: () => void;
  onRestoreHudVisibility: () => void;
  onPause: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectKnife: () => void;
  onThrowGrenade: () => void;
  onUseMedkit: () => void;
  onSkipTutorial: () => void;
  onSendChat: (text: string) => void;
  onTriggerEmote: (emoteId: EmoteId) => void;
  onReleaseInputForOverlay: () => void;
}

/**
 * Crisp custom white vector silhouettes for the BGMI-style bottom weapon deck.
 */
const WeaponSilhouette: React.FC<{ weaponId: WeaponId; active: boolean }> = ({
  weaponId,
  active,
}) => {
  const opacity = active ? 0.98 : 0.62;
  if (weaponId === 'kriss') {
    // Kriss Vector SMG with signature angled Super-V magwell & reflex optic
    return (
      <svg
        viewBox="0 0 112 36"
        className="w-[64px] lg:w-[88px] h-[20px] lg:h-[26px]"
        fill="currentColor"
        style={{ opacity }}
        aria-hidden="true"
      >
        <rect x="44" y="4" width="14" height="5" rx="1" />
        <path d="M12 10h68l4 3h16v5H84l-3 3H58l-4 11h-8l2-11H38l-5 12h-9l4-13H12V10z" />
        <rect x="6" y="11" width="7" height="7" rx="1" />
      </svg>
    );
  }
  if (weaponId === 'mk_23') {
    // MK 23 heavy suppressed pistol
    return (
      <svg
        viewBox="0 0 112 36"
        className="w-[62px] lg:w-[84px] h-[20px] lg:h-[26px]"
        fill="currentColor"
        style={{ opacity }}
        aria-hidden="true"
      >
        <rect x="66" y="10" width="32" height="6" rx="1.2" />
        <path d="M22 9h44v10H45l-6 14H28l4-14H22V9z" />
        <path d="M44 19h8v5h-6l-2-5z" opacity="0.65" />
      </svg>
    );
  }
  // Glock 17 compact tactical sidearm
  return (
    <svg
      viewBox="0 0 112 36"
      className="w-[56px] lg:w-[76px] h-[20px] lg:h-[26px]"
      fill="currentColor"
      style={{ opacity }}
      aria-hidden="true"
    >
      <path d="M26 9h50v9H52l-6 15H34l4-15H26V9z" />
      <path d="M51 18h8v5h-6l-2-5z" opacity="0.65" />
    </svg>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  touchEnabled,
  muted,
  hudLayout,
  hitFeedback,
  editingHud,
  selectedControl,
  onSelectControl,
  onUpdateControl,
  onToggleTouch,
  onToggleMute,
  onToggleHudEdit,
  onRestoreHudVisibility,
  onPause,
  onSelectWeapon,
  onSelectKnife,
  onThrowGrenade,
  onUseMedkit,
  onSkipTutorial,
  onSendChat,
  onTriggerEmote,
  onReleaseInputForOverlay,
}) => {
  const [chatOpen, setChatOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{
    id: HudControlId;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    scaleDivisor: number;
  } | null>(null);
  const hudTapRef = useRef(createMultiTouchState());

  useEffect(() => {
    if (chatOpen) {
      onReleaseInputForOverlay();
      window.setTimeout(() => chatInputRef.current?.focus(), 20);
    }
  }, [chatOpen, onReleaseInputForOverlay]);

  useEffect(() => {
    if (hud.phase !== 'playing') {
      setChatOpen(false);
      setEmoteOpen(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') {
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setChatOpen(false);
          (document.activeElement as HTMLElement | null)?.blur();
        }
        return;
      }
      if (editingHud) return;
      if (e.code === 'KeyB') {
        e.preventDefault();
        setChatOpen(false);
        setEmoteOpen((v) => !v);
      } else if (e.code === 'KeyT' && hud.mode === 'multiplayer') {
        e.preventDefault();
        setEmoteOpen(false);
        setChatOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase, hud.mode, editingHud]);

  if (hud.phase !== 'playing') return null;

  const getCtrl = (id: HudControlId): HudControlConfig =>
    hudLayout.controls?.[id] ?? DEFAULT_HUD_CONTROL_CONFIG;

  const vitalsCfg = getCtrl('vitals');
  const weaponsCfg = getCtrl('weapons');
  const medkitCfg = getCtrl('medkit');
  const grenadeCfg = getCtrl('grenade');

  const fireHudTap = (
    key: string,
    fn: () => void,
    e: React.SyntheticEvent<HTMLButtonElement>,
    isPointerDown: boolean,
  ) => {
    e.stopPropagation();
    if (isPointerDown) e.preventDefault();
    e.currentTarget.blur();
    if (!shouldAcceptInstantTap(hudTapRef.current, key, performance.now(), 75)) return;
    fn();
  };

  const startControlDrag = (
    id: HudControlId,
    e: React.PointerEvent<HTMLElement>,
    scaleDivisor = 1,
  ) => {
    if (!editingHud) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectControl(id);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    const base = getCtrl(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: base.x,
      originY: base.y,
      scaleDivisor: Math.max(0.5, scaleDivisor),
    };
  };

  const moveControlDrag = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    onUpdateControl(d.id, {
      x: Math.round(d.originX + (e.clientX - d.startX) / d.scaleDivisor),
      y: Math.round(d.originY + (e.clientY - d.startY) / d.scaleDivisor),
    });
  };

  const endControlDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const ammoColor =
    hud.ammoTier === 'critical'
      ? '#ff3b30'
      : hud.ammoTier === 'warning'
        ? '#facc15'
        : '#ffffff';

  const hpRatio = Math.max(0, Math.min(1, hud.playerHp / Math.max(1, hud.playerMaxHp)));
  const hpFillColor = hpRatio > 0.55 ? '#f8fafc' : hpRatio > 0.28 ? '#facc15' : '#ef4444';
  const lowHpPulse = hpRatio <= 0.3 ? (0.3 - hpRatio) * 1.4 : 0;
  const vignetteStrength = Math.min(0.82, hud.damageFlash * 0.65 + lowHpPulse);

  const spreadPx = hud.isAds ? 4 : hud.isSprinting ? 14 : 9;
  const isHeadshotFlash = hud.headshotMarkerTimer > 0;
  const isOutOfAmmo = hud.activeHandMode === 'weapon' && hud.bullets === 0 && hud.ammo === 0;

  // Live BGMI-style top-center compass strip heading
  const headingDeg = computeCompassHeadingDeg(hud.minimap.playerYaw);
  const compassTicks = getCompassWindowTicks(headingDeg, 75);
  const fireModeLabel =
    hud.activeHandMode === 'knife'
      ? 'MELEE SLASH'
      : hud.activeHandMode === 'grenade'
        ? hud.grenadeCooking
          ? `COOKING ${hud.grenadeFuseLeft.toFixed(1)}s`
          : 'HOLD/CLICK FIRE · 5s'
        : hud.isReloading
          ? `RELOADING ${Math.round(hud.reloadProgress * 100)}%`
          : isOutOfAmmo
            ? 'EMPTY'
            : hud.weaponId === 'kriss'
              ? 'AUTO'
              : 'SINGLE';

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none">
      {/* Realistic Damage & Low-HP Crimson Vignette */}
      {vignetteStrength > 0.02 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-75"
          style={{
            opacity: vignetteStrength,
            background:
              'radial-gradient(circle at center, rgba(185, 28, 28, 0) 48%, rgba(153, 27, 27, 0.72) 100%)',
          }}
        />
      )}

      {/* Center Crosshair (exact viewport center, responds to ADS, sprint, body hit & headshot) */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      >
        <div className="relative w-14 h-14 flex items-center justify-center">
          <span
            className="w-1 h-1 rounded-full"
            style={{
              backgroundColor: isHeadshotFlash
                ? hitFeedback.headshotColor
                : hud.isAds
                  ? '#facc15'
                  : '#ffffff',
              boxShadow: '0 0 2px #000',
            }}
          />
          <span
            className="absolute w-[2px] h-[7px] bg-white"
            style={{ transform: `translateY(${-spreadPx - 4}px)`, boxShadow: '0 0 2px #000' }}
          />
          <span
            className="absolute w-[2px] h-[7px] bg-white"
            style={{ transform: `translateY(${spreadPx + 4}px)`, boxShadow: '0 0 2px #000' }}
          />
          <span
            className="absolute h-[2px] w-[7px] bg-white"
            style={{ transform: `translateX(${-spreadPx - 4}px)`, boxShadow: '0 0 2px #000' }}
          />
          <span
            className="absolute h-[2px] w-[7px] bg-white"
            style={{ transform: `translateX(${spreadPx + 4}px)`, boxShadow: '0 0 2px #000' }}
          />

          {(hud.hitMarkerTimer > 0 || isHeadshotFlash) && (
            <svg
              viewBox="0 0 32 32"
              data-testid="hud-hit-marker-svg"
              className="absolute w-8 h-8"
              style={{
                color: isHeadshotFlash ? hitFeedback.headshotColor : hitFeedback.bodyHitColor,
                filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.9))',
              }}
            >
              <path
                d="M6 6l6 6M26 6l-6 6M6 26l6-6M26 26l-6-6"
                stroke="currentColor"
                strokeWidth={isHeadshotFlash ? '2.8' : '2.3'}
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>

        {isHeadshotFlash && (
          <div
            className="absolute top-12 left-1/2 -translate-x-1/2 font-display text-[11px] font-bold tracking-widest uppercase hud-text-shadow whitespace-nowrap"
            style={{ color: hitFeedback.headshotColor }}
          >
            HEADSHOT
          </div>
        )}
      </div>

      {/* Hidden HUD minimal restore button */}
      {!hudLayout.visible && !editingHud && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Show HUD"
          data-testid="btn-restore-hud"
          onClick={onRestoreHudVisibility}
          className="fixed top-3 right-3 pointer-events-auto h-9 px-3.5 rounded-full border text-xs font-display font-bold uppercase tracking-wider text-white"
          style={{
            backgroundColor: 'rgba(14, 18, 24, 0.72)',
            borderColor: 'rgba(255,255,255,0.3)',
          }}
        >
          Show HUD
        </button>
      )}

      {hudLayout.visible && (
        <div style={{ opacity: hudLayout.opacity }}>
          {/* TOP-LEFT CORNER: BGMI-Style Alive / Kills Counter + Wave Difficulty Readout */}
          <div
            data-testid="hud-vitals-cluster"
            data-hud-selected={editingHud && selectedControl === 'vitals' ? 'true' : 'false'}
            onPointerDown={(e) => startControlDrag('vitals', e, 1)}
            onPointerMove={moveControlDrag}
            onPointerUp={endControlDrag}
            onPointerCancel={endControlDrag}
            className={`fixed top-2.5 left-2.5 sm:top-3.5 sm:left-4 flex flex-col gap-1.5 ${
              editingHud
                ? 'pointer-events-auto cursor-grab active:cursor-grabbing p-1.5 bg-black/50'
                : 'pointer-events-none'
            }`}
            style={{
              transform: `translate3d(${hudLayout.offsets.vitals.x + vitalsCfg.x}px, ${hudLayout.offsets.vitals.y + vitalsCfg.y}px, 0) scale(${vitalsCfg.scale})`,
              transformOrigin: 'top left',
              opacity: vitalsCfg.opacity,
              border: editingHud
                ? selectedControl === 'vitals'
                  ? '2px solid #22d3ee'
                  : '2px dashed #f59e0b'
                : undefined,
            }}
          >
            {editingHud && (
              <span
                className="text-[10px] font-hud-mono uppercase tracking-wider"
                style={{ color: selectedControl === 'vitals' ? '#67e8f9' : '#fcd34d' }}
              >
                Match Bar
              </span>
            )}

            {/* BGMI Alive | Kills split cells (Solo) OR TDM Team Red vs Blue Scoreboard (Multiplayer) */}
            {hud.mode === 'multiplayer' ? (
              <div className="flex flex-col gap-1">
                <div
                  data-testid="hud-mp-scoreboard"
                  className="flex items-stretch gap-1 font-hud-mono text-[11px] lg:text-xs leading-none"
                >
                  <div className="flex items-stretch overflow-hidden border border-red-400/50">
                    <span
                      className="px-1.5 py-1 text-[10px] font-bold uppercase text-red-200 flex items-center"
                      style={{ backgroundColor: 'rgba(127, 29, 29, 0.85)' }}
                    >
                      RED
                    </span>
                    <span
                      data-testid="hud-mp-red-score"
                      className="px-2 py-1 font-extrabold text-white flex items-center"
                      style={{ backgroundColor: 'rgba(220, 38, 38, 0.92)' }}
                    >
                      {hud.multiplayer.redScore}
                    </span>
                  </div>

                  <div className="flex items-stretch overflow-hidden border border-sky-400/50">
                    <span
                      className="px-1.5 py-1 text-[10px] font-bold uppercase text-sky-200 flex items-center"
                      style={{ backgroundColor: 'rgba(12, 74, 110, 0.85)' }}
                    >
                      BLU
                    </span>
                    <span
                      data-testid="hud-mp-blue-score"
                      className="px-2 py-1 font-extrabold text-white flex items-center"
                      style={{ backgroundColor: 'rgba(37, 99, 235, 0.92)' }}
                    >
                      {hud.multiplayer.blueScore}
                    </span>
                  </div>

                  <div className="flex items-stretch overflow-hidden border border-white/15">
                    <span
                      className="px-1.5 py-1 text-[10px] font-semibold uppercase text-stone-200 flex items-center"
                      style={{ backgroundColor: 'rgba(16, 20, 26, 0.72)' }}
                    >
                      Kills
                    </span>
                    <span
                      data-testid="hud-kills"
                      className="px-2 py-1 font-bold text-stone-950 flex items-center"
                      style={{ backgroundColor: 'rgba(241, 245, 249, 0.92)' }}
                    >
                      {hud.zombieKills}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 font-hud-mono text-[10px] font-bold uppercase hud-text-shadow">
                  <span
                    data-testid="hud-mp-online"
                    className="px-1.5 py-0.5 border border-emerald-400/45 text-emerald-300"
                    style={{ backgroundColor: 'rgba(10, 18, 22, 0.72)' }}
                  >
                    {hud.multiplayer.roomCode} · {hud.multiplayer.onlineCount} ONLINE
                  </span>
                  <span
                    className="px-1.5 py-0.5 border text-white"
                    style={{
                      backgroundColor:
                        hud.multiplayer.team === 'red'
                          ? 'rgba(185, 28, 28, 0.78)'
                          : 'rgba(29, 78, 216, 0.78)',
                      borderColor:
                        hud.multiplayer.team === 'red'
                          ? 'rgba(248, 113, 113, 0.7)'
                          : 'rgba(96, 165, 250, 0.7)',
                    }}
                  >
                    TEAM {hud.multiplayer.team.toUpperCase()}
                  </span>
                </div>

                {/* Live Multiplayer Kill Feed (fade-in on arrival, slide-out on expiry/overflow) */}
                {hud.multiplayer.killFeed.length > 0 && (
                  <div
                    data-testid="hud-mp-killfeed"
                    aria-live="polite"
                    className="flex flex-col mt-1 w-max max-w-[300px]"
                  >
                    {hud.multiplayer.killFeed.map((entry) => {
                      const isRedAttacker = entry.attackerTeam === 'red';
                      const accentColor = entry.headshot
                        ? '#f59e0b'
                        : isRedAttacker
                          ? '#ef4444'
                          : '#38bdf8';
                      const weaponLabel =
                        entry.weapon === 'grenade'
                          ? 'FRAG'
                          : entry.weapon === 'kriss'
                            ? 'KRISS'
                            : entry.weapon.replace('_', ' ').toUpperCase();

                      return (
                        <div
                          key={entry.id}
                          data-testid="hud-killfeed-item"
                          data-state={entry.exiting ? 'exiting' : 'entering'}
                          className={`mb-1 flex items-center gap-1.5 px-2 py-1 text-[10px] font-hud-mono leading-none border border-white/10 shadow-md ${
                            entry.exiting ? 'killfeed-item-exit' : 'killfeed-item-enter'
                          }`}
                          style={{
                            borderLeftWidth: '3px',
                            borderLeftColor: accentColor,
                            background: entry.headshot
                              ? 'linear-gradient(90deg, rgba(48, 28, 8, 0.88) 0%, rgba(12, 16, 22, 0.78) 100%)'
                              : 'linear-gradient(90deg, rgba(13, 18, 26, 0.88) 0%, rgba(13, 18, 26, 0.66) 100%)',
                          }}
                        >
                          <span
                            className={`truncate max-w-[92px] font-bold tracking-wide ${
                              isRedAttacker ? 'text-red-300' : 'text-sky-300'
                            }`}
                          >
                            {entry.attackerName}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider shrink-0 ${
                              entry.headshot
                                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                                : 'bg-white/10 text-stone-200 border border-white/15'
                            }`}
                          >
                            <span>{weaponLabel}</span>
                            {entry.headshot && (
                              <svg
                                viewBox="0 0 16 16"
                                className="w-2.5 h-2.5 text-amber-300 shrink-0"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-label="Headshot"
                              >
                                <circle cx="8" cy="8" r="4.5" />
                                <path d="M8 1.5v2.5M8 12v2.5M1.5 8H4M12 8h2.5" />
                              </svg>
                            )}
                          </span>

                          <span
                            className={`truncate max-w-[92px] ${
                              entry.victimTeam === 'red' ? 'text-red-200/90' : 'text-sky-200/90'
                            }`}
                          >
                            {entry.victimName}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <>
                <div
                  data-testid="hud-wave-stats"
                  className="flex items-stretch gap-1.5 font-hud-mono text-[11px] sm:text-xs leading-none"
                >
                  <div className="flex items-stretch overflow-hidden border border-white/15">
                    <span
                      className="px-2 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-stone-200 flex items-center"
                      style={{ backgroundColor: 'rgba(16, 20, 26, 0.72)' }}
                    >
                      Alive
                    </span>
                    <span
                      data-testid="hud-zombies"
                      className="px-2 py-1 font-bold text-stone-950 flex items-center"
                      style={{ backgroundColor: 'rgba(241, 245, 249, 0.92)' }}
                    >
                      {hud.zombiesRemaining}
                    </span>
                  </div>

                  <div className="flex items-stretch overflow-hidden border border-white/15">
                    <span
                      className="px-2 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-stone-200 flex items-center"
                      style={{ backgroundColor: 'rgba(16, 20, 26, 0.72)' }}
                    >
                      Kills
                    </span>
                    <span
                      data-testid="hud-kills"
                      className="px-2 py-1 font-bold text-stone-950 flex items-center"
                      style={{ backgroundColor: 'rgba(241, 245, 249, 0.92)' }}
                    >
                      {hud.zombieKills}
                    </span>
                  </div>

                  <div
                    className="px-2 py-1 border border-amber-400/40 font-display font-bold text-[10px] sm:text-xs uppercase tracking-wider text-amber-300 flex items-center"
                    style={{ backgroundColor: 'rgba(16, 20, 26, 0.72)' }}
                  >
                    {hud.tutorial.active ? 'TUTORIAL' : `W${hud.wave}`}
                  </div>
                </div>

                {/* Subtle BGMI-style corner crest + active Wave Difficulty Scaler */}
                {!hudLayout.minimalMode && (
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="px-1.5 py-0.5 border border-white/50 font-display text-[10px] font-bold tracking-[0.16em] uppercase text-white/90 hud-text-shadow"
                        style={{ backgroundColor: 'rgba(16, 20, 26, 0.36)' }}
                      >
                        MOBILE INDIA
                      </div>
                      {(hud.isAds || hud.isCrouching) && (
                        <span className="font-hud-mono text-[10px] font-bold text-amber-300 hud-text-shadow uppercase">
                          {hud.isAds ? 'SCOPE' : ''}
                          {hud.isAds && hud.isCrouching ? ' · ' : ''}
                          {hud.isCrouching ? 'CROUCH' : ''}
                        </span>
                      )}
                    </div>

                    {hud.wave > 1 && (
                      <div
                        data-testid="hud-wave-scaling"
                        className="font-hud-mono text-[10px] font-bold tracking-wider uppercase hud-text-shadow whitespace-nowrap"
                        style={{ color: hud.wave >= 5 ? '#fca5a5' : '#fde047' }}
                      >
                        SPD {hud.waveSpeedMultiplier.toFixed(2)}x · DMG {hud.waveDamageMultiplier.toFixed(2)}x · {hud.waveThreatLevel}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* TOP-CENTER: BGMI Live Scrolling Directional Compass Ruler + Wave/Pickup Banners */}
          {!editingHud && (
            <div className="fixed top-2 lg:top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
              <div
                data-testid="hud-compass"
                aria-label={`Compass heading ${Math.round(headingDeg)} degrees`}
                className="relative w-[240px] lg:w-[320px] h-[28px] lg:h-[32px] overflow-hidden"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(10,14,18,0) 0%, rgba(10,14,18,0.48) 18%, rgba(10,14,18,0.48) 82%, rgba(10,14,18,0) 100%)',
                }}
              >
                {/* Top hairline + center bearing pointer */}
                <div className="absolute inset-x-4 top-0 h-[1px] bg-white/25" />
                <div
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0"
                  style={{
                    borderLeft: '4px solid transparent',
                    borderRight: '4px solid transparent',
                    borderTop: '5px solid #facc15',
                  }}
                />

                {/* Scrolling degree & cardinal labels */}
                {compassTicks.map((tick) => {
                  const pct = 50 + (tick.offsetDeg / 75) * 46;
                  return (
                    <div
                      key={tick.deg}
                      className="absolute top-1 -translate-x-1/2 flex flex-col items-center"
                      style={{ left: `${pct}%` }}
                    >
                      <span
                        className="w-[1px] bg-white/60"
                        style={{ height: tick.isCardinal ? '5px' : '3px' }}
                      />
                      <span
                        className={`font-hud-mono leading-none mt-0.5 hud-text-shadow ${
                          tick.isCardinal
                            ? 'text-[11px] sm:text-xs font-extrabold text-amber-300'
                            : 'text-[9px] sm:text-[10px] font-semibold text-white/90'
                        }`}
                      >
                        {tick.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Wave Start Banner (Solo Zombie Survival only) */}
              {hud.mode === 'solo' && hud.waveBannerTimer > 0 && (
                <div
                  data-testid="hud-wave-banner"
                  className="px-3.5 py-1 border text-center shadow-lg"
                  style={{
                    backgroundColor: 'rgba(12, 16, 22, 0.86)',
                    borderColor:
                      hud.wave >= 5
                        ? 'rgba(239, 68, 68, 0.72)'
                        : 'rgba(250, 204, 21, 0.6)',
                  }}
                >
                  <div
                    className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.18em]"
                    style={{ color: hud.wave >= 5 ? '#fca5a5' : '#fde047' }}
                  >
                    Wave {hud.wave} · {hud.zombiesTotalInWave} Undead
                  </div>
                  <div
                    data-testid="hud-wave-banner-scaling"
                    className="font-hud-mono text-[10px] tracking-[0.12em] uppercase text-stone-200"
                  >
                    SPD {hud.waveSpeedMultiplier.toFixed(2)}x · DMG {hud.waveDamageMultiplier.toFixed(2)}x ·{' '}
                    <span style={{ color: hud.wave >= 5 ? '#f87171' : '#facc15' }}>
                      {hud.waveThreatLevel}
                    </span>
                  </div>
                </div>
              )}

              {/* Interactive Step-by-Step Combat Tutorial Guide Banner */}
              {hud.tutorial.active && (
                <div
                  data-testid="hud-tutorial-banner"
                  data-tutorial-step={hud.tutorial.step}
                  className="pointer-events-auto w-[310px] sm:w-[440px] lg:w-[500px] border px-3.5 py-2.5 shadow-2xl"
                  style={{
                    backgroundColor: 'rgba(10, 14, 21, 0.92)',
                    borderColor:
                      hud.tutorial.step === 'complete'
                        ? 'rgba(52, 211, 153, 0.85)'
                        : 'rgba(250, 204, 21, 0.82)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      data-testid="hud-tutorial-badge"
                      className="font-hud-mono text-[10px] font-extrabold uppercase tracking-[0.16em]"
                      style={{
                        color: hud.tutorial.step === 'complete' ? '#34d399' : '#facc15',
                      }}
                    >
                      {hud.tutorial.badge} ({hud.tutorial.stepNumber}/{hud.tutorial.totalSteps})
                    </span>
                    {hud.tutorial.step !== 'complete' && (
                      <button
                        type="button"
                        data-testid="btn-skip-tutorial"
                        onPointerDown={(e) => fireHudTap('skip_tutorial', onSkipTutorial, e, true)}
                        onClick={(e) => fireHudTap('skip_tutorial', onSkipTutorial, e, false)}
                        className="px-2 py-0.5 border border-white/25 bg-white/10 hover:border-amber-400 text-[9px] font-hud-mono font-bold uppercase tracking-wider text-stone-200 hover:text-amber-300 transition-colors"
                      >
                        Skip -&gt; Wave 1
                      </button>
                    )}
                  </div>

                  <div
                    data-testid="hud-tutorial-title"
                    className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white leading-tight"
                  >
                    {hud.tutorial.title}
                  </div>
                  <p className="text-[11px] sm:text-xs text-stone-200 mt-0.5 leading-snug">
                    {hud.tutorial.instruction}
                  </p>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 bg-amber-400/15 border border-amber-400/45 font-hud-mono text-[10px] font-bold text-amber-200">
                      {touchEnabled
                        ? hud.tutorial.controlHintMobile
                        : hud.tutorial.controlHintDesktop}
                    </span>
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {[1, 2, 3, 4, 5, 6].map((idx) => {
                        const done =
                          hud.tutorial.step === 'complete' || idx < hud.tutorial.stepNumber;
                        const current =
                          hud.tutorial.step !== 'complete' && idx === hud.tutorial.stepNumber;
                        return (
                          <span
                            key={idx}
                            className="h-1.5 w-3.5"
                            style={{
                              backgroundColor: done
                                ? '#34d399'
                                : current
                                  ? '#facc15'
                                  : 'rgba(255,255,255,0.2)',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 1v1 Red Cage Live Round Score Header */}
              {hud.mode === 'multiplayer' && hud.multiplayer.duel.active && (
                <div
                  data-testid="hud-duel-mini-scoreboard"
                  className="flex items-center gap-2 px-3 py-1 border border-red-500/65 bg-stone-950/88 font-hud-mono text-[11px] font-extrabold uppercase tracking-wider shadow-lg"
                >
                  <span className="text-red-400">
                    R{hud.multiplayer.duel.round} · FT{hud.multiplayer.duel.winTarget}
                  </span>
                  <span className="text-white/25">|</span>
                  <span className="text-red-300 truncate max-w-[78px]">
                    {hud.multiplayer.duel.redName}
                  </span>
                  <span className="px-1.5 py-0.5 bg-red-600/90 text-white">
                    {hud.multiplayer.duel.redScore}
                  </span>
                  <span className="text-amber-300">-</span>
                  <span className="px-1.5 py-0.5 bg-blue-600/90 text-white">
                    {hud.multiplayer.duel.blueScore}
                  </span>
                  <span className="text-sky-300 truncate max-w-[78px]">
                    {hud.multiplayer.duel.blueName}
                  </span>
                </div>
              )}

              {/* Animated Kill Streak Banner (Double Kill / Triple Kill / Critical Headshot / Unstoppable) */}
              {hud.killStreakBanner && (
                <div
                  key={hud.killStreakBanner}
                  data-testid="hud-killstreak-banner"
                  className="px-4 py-1 border border-amber-400/80 bg-stone-950/90 text-center shadow-xl duel-pop-in"
                >
                  <div className="font-display text-sm sm:text-base font-black uppercase tracking-[0.2em] text-amber-300">
                    {hud.killStreakBanner}
                  </div>
                </div>
              )}

              {/* Active Emote Celebration Toast (Hey 👋🏻 / Clap 👏 / Salute 🫡 / GG 🔥) */}
              {hud.activeEmote && (
                <div
                  key={hud.activeEmote.seq}
                  data-testid="hud-active-emote"
                  className="px-3.5 py-1.5 border bg-stone-950/90 flex items-center gap-2 shadow-xl duel-pop-in"
                  style={{
                    borderColor: hud.activeEmote.accentColor,
                    borderLeftWidth: '4px',
                  }}
                >
                  <span className="text-lg leading-none" aria-hidden="true">
                    {hud.activeEmote.emoji}
                  </span>
                  <div className="flex items-baseline gap-1.5 font-hud-mono text-[11px] uppercase tracking-wider">
                    <span className="font-bold text-stone-300">
                      {hud.activeEmote.isSelf ? 'YOU' : hud.activeEmote.senderName}
                    </span>
                    <span
                      className="font-extrabold"
                      style={{ color: hud.activeEmote.accentColor }}
                    >
                      {hud.activeEmote.label}!
                    </span>
                  </div>
                </div>
              )}

              {/* Supply Pickup Toast */}
              {hud.pickupToast && (
                <div
                  data-testid="hud-pickup-toast"
                  className="px-3 py-0.5 border font-hud-mono text-[11px] font-bold tracking-wider uppercase shadow-md"
                  style={{
                    backgroundColor:
                      hud.pickupToast.type === 'hp'
                        ? 'rgba(6, 78, 59, 0.9)'
                        : 'rgba(120, 53, 15, 0.9)',
                    borderColor:
                      hud.pickupToast.type === 'hp'
                        ? 'rgba(52, 211, 153, 0.8)'
                        : 'rgba(250, 204, 21, 0.8)',
                    color: hud.pickupToast.type === 'hp' ? '#a7f3d0' : '#fef08a',
                  }}
                >
                  {hud.pickupToast.label}
                </div>
              )}
            </div>
          )}

          {/* LIVE MULTIPLAYER TYPED CHAT + QUICK EMOTES DOCK (Hey 👋🏻, Clap 👏, Salute 🫡, GG 🔥) */}
          {!editingHud && (
            <div className="fixed left-2.5 bottom-24 sm:left-4 sm:bottom-24 z-30 flex flex-col items-start gap-1.5 pointer-events-none max-w-[268px]">
              {hud.mode === 'multiplayer' && hud.multiplayer.chatMessages.length > 0 && (
                <div
                  data-testid="hud-mp-chat-feed"
                  className="flex flex-col gap-1 w-full pointer-events-none"
                >
                  {hud.multiplayer.chatMessages.slice(-5).map((m) => (
                    <div
                      key={m.id}
                      className="px-2 py-1 border border-white/10 bg-stone-950/82 font-hud-mono text-[10px] leading-tight text-stone-100 shadow break-words"
                    >
                      <span
                        className={
                          m.team === 'red'
                            ? 'font-bold text-red-300 mr-1.5'
                            : 'font-bold text-sky-300 mr-1.5'
                        }
                      >
                        {m.name}:
                      </span>
                      <span>{m.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {emoteOpen && (
                <div
                  data-testid="hud-emote-menu"
                  className="pointer-events-auto p-1.5 border border-amber-400/60 bg-stone-950/94 shadow-xl w-[220px]"
                >
                  <div className="font-hud-mono text-[9px] uppercase tracking-wider text-amber-300 px-1 pb-1">
                    Emotes · Express
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {EMOTE_PRESETS.map((em) => (
                      <button
                        key={em.id}
                        type="button"
                        tabIndex={-1}
                        data-testid={`btn-hud-emote-${em.id}`}
                        onPointerDown={(e) =>
                          fireHudTap(
                            `emote_${em.id}`,
                            () => {
                              onTriggerEmote(em.id);
                              setEmoteOpen(false);
                            },
                            e,
                            true,
                          )
                        }
                        onClick={(e) =>
                          fireHudTap(
                            `emote_${em.id}`,
                            () => {
                              onTriggerEmote(em.id);
                              setEmoteOpen(false);
                            },
                            e,
                            false,
                          )
                        }
                        className="flex items-center gap-1.5 px-2 py-1.5 bg-white/5 hover:bg-amber-500/20 border border-white/12 hover:border-amber-400/70 font-hud-mono text-[10px] font-bold text-stone-100 transition-colors"
                      >
                        <span className="text-sm leading-none" aria-hidden="true">
                          {em.emoji}
                        </span>
                        <span className="truncate">{em.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {hud.mode === 'multiplayer' && chatOpen && (
                <div
                  data-testid="hud-quick-chat-menu"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="pointer-events-auto p-2 border border-amber-400/60 bg-stone-950/95 flex flex-col gap-1.5 shadow-2xl w-[252px]"
                >
                  {/* 1-Tap Quick Tactical Chips */}
                  <div className="grid grid-cols-2 gap-1">
                    {QUICK_CHAT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSendChat(preset);
                          setChatOpen(false);
                        }}
                        className="text-left px-1.5 py-1 bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/60 font-hud-mono text-[9px] font-bold text-stone-100 truncate"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  {/* Live Custom Message Composer */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const trimmed = chatDraft.trim();
                      if (!trimmed) return;
                      onSendChat(trimmed);
                      setChatDraft('');
                      setChatOpen(false);
                    }}
                    className="flex items-center gap-1 pt-1 border-t border-white/10"
                  >
                    <input
                      ref={chatInputRef}
                      type="text"
                      data-testid="input-mp-chat"
                      aria-label="Type multiplayer message"
                      maxLength={MAX_CHAT_MESSAGE_LENGTH}
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.code === 'Escape') {
                          e.preventDefault();
                          setChatOpen(false);
                        }
                      }}
                      placeholder="Type message..."
                      className="flex-1 min-w-0 px-2 py-1.5 bg-stone-900 border border-white/20 focus:border-amber-400 focus:outline-none font-hud-mono text-[11px] text-white placeholder:text-stone-400"
                    />
                    <button
                      type="submit"
                      data-testid="btn-mp-chat-send"
                      className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                    >
                      Send
                    </button>
                  </form>
                </div>
              )}

              <div className="flex items-center gap-1.5 pointer-events-auto">
                {hud.mode === 'multiplayer' && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="btn-toggle-quick-chat"
                    onPointerDown={(e) =>
                      fireHudTap(
                        'toggle_chat',
                        () => {
                          setEmoteOpen(false);
                          setChatOpen((v) => !v);
                        },
                        e,
                        true,
                      )
                    }
                    onClick={(e) =>
                      fireHudTap(
                        'toggle_chat',
                        () => {
                          setEmoteOpen(false);
                          setChatOpen((v) => !v);
                        },
                        e,
                        false,
                      )
                    }
                    className="px-2.5 py-1 rounded-full border border-white/30 bg-stone-950/78 hover:border-amber-400 font-hud-mono text-[10px] font-bold uppercase tracking-wider text-stone-100"
                  >
                    {chatOpen ? 'Close Chat' : 'Chat'}
                  </button>
                )}

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-toggle-emotes"
                  onPointerDown={(e) =>
                    fireHudTap(
                      'toggle_emotes',
                      () => {
                        setChatOpen(false);
                        setEmoteOpen((v) => !v);
                      },
                      e,
                      true,
                    )
                  }
                  onClick={(e) =>
                    fireHudTap(
                      'toggle_emotes',
                      () => {
                        setChatOpen(false);
                        setEmoteOpen((v) => !v);
                      },
                      e,
                      false,
                    )
                  }
                  className="px-2.5 py-1 rounded-full border border-amber-400/45 bg-stone-950/78 hover:border-amber-300 font-hud-mono text-[10px] font-bold uppercase tracking-wider text-amber-200"
                >
                  {emoteOpen ? 'Close' : 'Emotes 👋🏻'}
                </button>
              </div>
            </div>
          )}

          {/* BGMI-Style Live 5.0-Second Grenade Countdown Ring (Cooking in Hand or Armed in Flight) */}
          {(hud.grenadeFuseLeft > 0 || hud.activeHandMode === 'grenade') && !editingHud && (
            <div
              data-testid="hud-grenade-timer"
              className="fixed left-1/2 top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 pointer-events-none"
            >
              {hud.grenadeFuseLeft > 0 ? (
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="rgba(12, 16, 22, 0.78)"
                      stroke="rgba(255, 255, 255, 0.2)"
                      strokeWidth="4.5"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke={hud.grenadeFuseLeft <= 1.5 ? '#ef4444' : '#f59e0b'}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={163.36}
                      strokeDashoffset={
                        163.36 *
                        (1 - Math.max(0, Math.min(1, hud.grenadeFuseLeft / Math.max(0.1, hud.grenadeFuseMax))))
                      }
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                    <span
                      data-testid="hud-grenade-seconds"
                      className="font-hud-mono text-base font-black hud-text-shadow"
                      style={{ color: hud.grenadeFuseLeft <= 1.5 ? '#fca5a5' : '#fde047' }}
                    >
                      {hud.grenadeFuseLeft.toFixed(1)}s
                    </span>
                    <span className="font-hud-mono text-[8px] font-bold uppercase tracking-wider text-stone-200 mt-0.5">
                      {hud.grenadeCooking ? 'COOKING' : 'FUSE'}
                    </span>
                  </div>
                </div>
              ) : (
                <div
                  className="px-3 py-1 border border-amber-400/75 font-hud-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-200 shadow-lg"
                  style={{ backgroundColor: 'rgba(12, 16, 22, 0.85)' }}
                >
                  V40 MINI IN HAND · HOLD/CLICK FIRE TO THROW (5.0s)
                </div>
              )}
            </div>
          )}

          {/* TOP-RIGHT CORNER: BGMI Circular Utility Icons + Square Satellite Minimap */}
          <div className="fixed top-2.5 right-2.5 lg:top-3.5 lg:right-4 flex items-start gap-2 pointer-events-none">
            {/* Compact BGMI-style circular utility buttons (2x2 cluster on mobile landscape, row on desktop) */}
            <div className="pointer-events-auto touch-none">
              <div className="grid grid-cols-2 lg:flex lg:items-center gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Customize HUD controls"
                  aria-pressed={editingHud}
                  data-testid="btn-hud-edit"
                  onPointerDown={(e) => fireHudTap('hud_edit', onToggleHudEdit, e, true)}
                  onClick={(e) => fireHudTap('hud_edit', onToggleHudEdit, e, false)}
                  className="w-8 h-8 lg:w-9 lg:h-9 rounded-full border flex items-center justify-center transition-colors touch-none"
                  style={{
                    backgroundColor: editingHud
                      ? '#facc15'
                      : 'rgba(14, 18, 24, 0.56)',
                    borderColor: editingHud
                      ? '#fef08a'
                      : 'rgba(255, 255, 255, 0.36)',
                    color: editingHud ? '#0c0f14' : '#ffffff',
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    aria-hidden="true"
                  >
                    <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
                    <circle cx="9" cy="6" r="2" fill="currentColor" />
                    <circle cx="15" cy="12" r="2" fill="currentColor" />
                    <circle cx="11" cy="18" r="2" fill="currentColor" />
                  </svg>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={touchEnabled ? 'Switch to PC controls' : 'Switch to Mobile controls'}
                  aria-pressed={touchEnabled}
                  data-testid="btn-toggle-touch"
                  onPointerDown={(e) => fireHudTap('toggle_touch', onToggleTouch, e, true)}
                  onClick={(e) => fireHudTap('toggle_touch', onToggleTouch, e, false)}
                  className="w-8 h-8 lg:w-auto lg:h-9 lg:px-2.5 rounded-full border text-[9px] lg:text-[10px] font-hud-mono font-bold uppercase tracking-wider flex items-center justify-center transition-colors touch-none whitespace-nowrap"
                  style={{
                    backgroundColor: touchEnabled
                      ? '#facc15'
                      : 'rgba(14, 18, 24, 0.56)',
                    borderColor: touchEnabled
                      ? '#fef08a'
                      : 'rgba(255, 255, 255, 0.36)',
                    color: touchEnabled ? '#0c0f14' : '#ffffff',
                  }}
                >
                  {touchEnabled ? 'MOB' : 'PC'}
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  data-testid="btn-mute"
                  onPointerDown={(e) => fireHudTap('mute', onToggleMute, e, true)}
                  onClick={(e) => fireHudTap('mute', onToggleMute, e, false)}
                  className="w-8 h-8 lg:w-9 lg:h-9 rounded-full border flex items-center justify-center text-white transition-colors touch-none"
                  style={{
                    backgroundColor: muted ? 'rgba(185, 28, 28, 0.78)' : 'rgba(14, 18, 24, 0.56)',
                    borderColor: muted ? 'rgba(248, 113, 113, 0.8)' : 'rgba(255, 255, 255, 0.36)',
                  }}
                >
                  {muted ? (
                    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                      <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
                      <path d="M22 9l-6 6M16 9l6 6" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                      <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
                      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.5a9 9 0 0 1 0 13" strokeLinecap="round" />
                    </svg>
                  )}
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Pause game"
                  data-testid="btn-pause"
                  onPointerDown={(e) => fireHudTap('pause', onPause, e, true)}
                  onClick={(e) => fireHudTap('pause', onPause, e, false)}
                  className="w-8 h-8 lg:w-9 lg:h-9 rounded-full border flex items-center justify-center text-white transition-colors touch-none"
                  style={{
                    backgroundColor: 'rgba(14, 18, 24, 0.56)',
                    borderColor: 'rgba(255, 255, 255, 0.36)',
                  }}
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* BGMI Square Tactical Minimap pinned in Top-Right corner */}
            {!editingHud && (
              <div className="pointer-events-none">
                <TacticalMinimap
                  minimap={hud.minimap}
                  wave={hud.wave}
                  compact={touchEnabled}
                  minimalMode={hudLayout.minimalMode}
                  mpMode={hud.mode === 'multiplayer'}
                  redScore={hud.multiplayer.redScore}
                  blueScore={hud.multiplayer.blueScore}
                  selfTeam={hud.multiplayer.team}
                />
              </div>
            )}
          </div>

          {/* Multiplayer Respawn Countdown Overlay */}
          {hud.mode === 'multiplayer' && hud.multiplayer.respawning && (
            <div
              data-testid="hud-mp-respawning"
              className="fixed left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 px-5 py-2.5 border border-red-400/75 text-center shadow-xl pointer-events-none"
              style={{ backgroundColor: 'rgba(18, 10, 14, 0.88)' }}
            >
              <div className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.2em] text-red-400">
                Eliminated
              </div>
              <div className="font-hud-mono text-[11px] uppercase tracking-wider text-stone-200 mt-0.5">
                Respawning at Team Base...
              </div>
            </div>
          )}

          {/* BOTTOM-CENTER: Iconic BGMI Horizontal Weapon Cards + Wide Slim Health Bar */}
          <div
            role="tablist"
            aria-label="Weapon selection"
            data-testid="top-corner-weapon-switcher"
            data-hud-selected={editingHud && selectedControl === 'weapons' ? 'true' : 'false'}
            onPointerDown={(e) => startControlDrag('weapons', e, hudLayout.controlScale)}
            onPointerMove={moveControlDrag}
            onPointerUp={endControlDrag}
            onPointerCancel={endControlDrag}
            className={`fixed bottom-2 sm:bottom-3.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-auto touch-none ${
              editingHud
                ? 'cursor-grab active:cursor-grabbing p-1.5 bg-black/55'
                : ''
            }`}
            style={{
              transform: `translate3d(${hudLayout.offsets.weapons.x + weaponsCfg.x}px, ${hudLayout.offsets.weapons.y + weaponsCfg.y}px, 0) scale(${hudLayout.controlScale * weaponsCfg.scale})`,
              transformOrigin: 'bottom center',
              opacity: weaponsCfg.opacity,
              border: editingHud
                ? selectedControl === 'weapons'
                  ? '2px solid #22d3ee'
                  : '2px dashed #f59e0b'
                : undefined,
            }}
          >
            {/* BGMI Medkit Healing Progress Channel Bar (only visible while applying medkit) */}
            {hud.isHealingMedkit && (
              <div
                data-testid="hud-medkit-progress"
                className="flex flex-col items-center gap-0.5 pointer-events-none"
              >
                <span className="font-hud-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300 hud-text-shadow">
                  USING MEDKIT · {hud.medkitTimeLeft.toFixed(1)}s
                </span>
                <div className="w-44 h-1.5 bg-black/75 border border-emerald-400/50 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${Math.round(hud.medkitProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Active fire mode / reload status line above weapon deck (matches BGMI "Burst" / reload strip) */}
            <div className="flex items-center gap-2 pointer-events-none">
              {editingHud && (
                <span
                  className={`px-1.5 py-0.5 text-[9px] font-hud-mono font-bold uppercase tracking-wider border ${
                    selectedControl === 'weapons'
                      ? 'bg-cyan-400 text-stone-950 border-cyan-300'
                      : 'bg-black/80 text-amber-300 border-amber-400/50'
                  }`}
                >
                  WEAPONS
                </span>
              )}
              <span
                data-testid="hud-weapon-name"
                className="font-display text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-white hud-text-shadow"
              >
                {hud.weaponLabel}
              </span>
              <span className="text-white/40 text-[10px]" aria-hidden="true">
                ·
              </span>
              <span
                className="font-hud-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider hud-text-shadow"
                style={{
                  color: isOutOfAmmo
                    ? '#f87171'
                    : hud.isReloading
                      ? '#fde047'
                      : '#e2e8f0',
                }}
              >
                {fireModeLabel}
              </span>
            </div>

            {hud.isReloading && (
              <div className="w-40 h-1 bg-black/60 overflow-hidden pointer-events-none">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            )}

            {/* BGMI Row: Medkit Button (Left) + 3 Weapon Silhouette Cards (Center) + Frag Grenade Button (Right) */}
            <div className="flex items-center gap-2">
              {/* BGMI Circular Medkit Slot (Left of weapon deck — independently editable!) */}
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Use Medkit (${hud.medkitCount} remaining)`}
                data-testid="btn-medkit"
                data-hud-selected={editingHud && selectedControl === 'medkit' ? 'true' : 'false'}
                onPointerDown={(e) => {
                  if (editingHud) {
                    startControlDrag('medkit', e, hudLayout.controlScale * weaponsCfg.scale);
                    return;
                  }
                  fireHudTap('use_medkit', onUseMedkit, e, true);
                }}
                onPointerMove={moveControlDrag}
                onPointerUp={endControlDrag}
                onPointerCancel={endControlDrag}
                onClick={(e) => {
                  if (editingHud) return;
                  fireHudTap('use_medkit', onUseMedkit, e, false);
                }}
                className={`relative w-[42px] h-[42px] lg:w-[52px] lg:h-[52px] rounded-full border flex flex-col items-center justify-center transition-colors touch-none shrink-0 ${
                  editingHud ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
                style={{
                  transform: `translate3d(${medkitCfg.x}px, ${medkitCfg.y}px, 0) scale(${medkitCfg.scale})`,
                  backgroundColor: hud.isHealingMedkit
                    ? 'rgba(16, 185, 129, 0.42)'
                    : 'rgba(14, 18, 24, 0.68)',
                  borderColor:
                    editingHud && selectedControl === 'medkit'
                      ? '#22d3ee'
                      : hud.isHealingMedkit
                        ? '#34d399'
                        : hud.medkitCount > 0 && hud.playerHp < hud.playerMaxHp
                          ? 'rgba(52, 211, 153, 0.72)'
                          : 'rgba(255, 255, 255, 0.28)',
                  boxShadow:
                    editingHud && selectedControl === 'medkit'
                      ? '0 0 14px rgba(34, 211, 238, 0.75)'
                      : undefined,
                  opacity: (hud.medkitCount === 0 && !editingHud ? 0.5 : 1) * medkitCfg.opacity,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 lg:w-6 lg:h-6"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="3.5"
                    y="6"
                    width="17"
                    height="13.5"
                    rx="2"
                    fill="rgba(16, 185, 129, 0.25)"
                    stroke="#6ee7b7"
                    strokeWidth="1.7"
                  />
                  <path d="M9 6V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V6" stroke="#6ee7b7" strokeWidth="1.6" />
                  <path d="M12 9.2v7.2M8.4 12.8h7.2" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
                <span
                  data-testid="hud-medkit-count"
                  className="absolute -bottom-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-stone-950 border border-emerald-400/75 font-hud-mono text-[9px] lg:text-[10px] font-extrabold text-emerald-300 flex items-center justify-center leading-none"
                >
                  {hud.medkitCount}
                </span>
                {!touchEnabled && (
                  <span className="absolute -top-1 -left-0.5 px-1 bg-stone-950/90 border border-white/20 font-hud-mono text-[8px] font-bold text-stone-300 leading-tight">
                    Q
                  </span>
                )}
              </button>

              {/* 3 Firearm Silhouette Cards + Slot 4 Combat Knife Card */}
              <div className="flex items-center gap-1 lg:gap-1.5">
                {WEAPON_CONFIGS.map((w) => {
                  const active = hud.activeHandMode === 'weapon' && hud.weaponId === w.id;
                  const wAmmo = hud.weaponAmmoMap[w.id];
                  const isDry = wAmmo.bullets === 0 && wAmmo.ammo === 0;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      tabIndex={-1}
                      data-testid={`weapon-slot-${w.id}`}
                      onPointerDown={(e) => {
                        if (editingHud) return;
                        fireHudTap(`weapon_${w.id}`, () => onSelectWeapon(w.id), e, true);
                      }}
                      onClick={(e) => {
                        if (editingHud) return;
                        fireHudTap(`weapon_${w.id}`, () => onSelectWeapon(w.id), e, false);
                      }}
                      className="relative w-[92px] lg:w-[122px] h-[46px] lg:h-[56px] px-1.5 lg:px-2 py-1 flex flex-col justify-between transition-colors touch-none overflow-hidden"
                      style={{
                        background: active
                          ? 'linear-gradient(180deg, rgba(250, 204, 21, 0.22) 0%, rgba(14, 18, 24, 0.82) 100%)'
                          : 'rgba(14, 18, 24, 0.56)',
                        border: active
                          ? '1.5px solid #facc15'
                          : '1px solid rgba(255, 255, 255, 0.2)',
                        color: active ? '#ffffff' : isDry ? '#f87171' : '#e2e8f0',
                      }}
                    >
                      {/* Top row: Slot number + compact gun name */}
                      <div className="w-full flex items-center justify-between text-[9px] lg:text-[10px] leading-none">
                        <span
                          className="font-hud-mono font-bold"
                          style={{ color: active ? '#fde047' : 'rgba(255,255,255,0.55)' }}
                        >
                          {w.slot}
                        </span>
                        <span className="font-display font-bold uppercase tracking-wider truncate max-w-[66px] lg:max-w-[90px] opacity-85">
                          {w.label}
                        </span>
                      </div>

                      {/* Center weapon vector silhouette */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none pt-1">
                        <WeaponSilhouette weaponId={w.id} active={active} />
                      </div>

                      {/* Bottom-left live ammo count (BGMI 12 / 36 placement) */}
                      <div className="relative z-10 w-full flex items-baseline justify-between leading-none hud-text-shadow">
                        <div className="flex items-baseline gap-0.5 font-hud-mono">
                          <span
                            data-testid={active ? 'hud-bullets' : undefined}
                            className="text-xs lg:text-sm font-extrabold"
                            style={{ color: active ? ammoColor : isDry ? '#f87171' : '#ffffff' }}
                          >
                            {wAmmo.bullets}
                          </span>
                          <span
                            data-testid={active ? 'hud-ammo-reserve' : undefined}
                            className="text-[9px] lg:text-[11px] font-semibold"
                            style={{ color: wAmmo.ammo === 0 ? '#f87171' : 'rgba(226,232,240,0.82)' }}
                          >
                            /{wAmmo.ammo}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Slot 4: Tactical Combat Knife (Auto-Equips When Gun Ammo Runs Out) */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={hud.activeHandMode === 'knife'}
                  aria-label="Equip Combat Knife (Slot 4)"
                  tabIndex={-1}
                  data-testid="weapon-slot-knife"
                  onPointerDown={(e) => {
                    if (editingHud) return;
                    fireHudTap('weapon_knife', onSelectKnife, e, true);
                  }}
                  onClick={(e) => {
                    if (editingHud) return;
                    fireHudTap('weapon_knife', onSelectKnife, e, false);
                  }}
                  className="relative w-[68px] lg:w-[86px] h-[46px] lg:h-[56px] px-1.5 py-1 flex flex-col justify-between transition-colors touch-none overflow-hidden"
                  style={{
                    background:
                      hud.activeHandMode === 'knife'
                        ? 'linear-gradient(180deg, rgba(250, 204, 21, 0.25) 0%, rgba(14, 18, 24, 0.85) 100%)'
                        : 'rgba(14, 18, 24, 0.62)',
                    border:
                      hud.activeHandMode === 'knife' || hud.tutorial.highlight === 'knife'
                        ? '1.5px solid #facc15'
                        : '1px solid rgba(255, 255, 255, 0.22)',
                    color: hud.activeHandMode === 'knife' ? '#ffffff' : '#e2e8f0',
                  }}
                >
                  <div className="w-full flex items-center justify-between text-[9px] lg:text-[10px] leading-none">
                    <span
                      className="font-hud-mono font-bold"
                      style={{
                        color: hud.activeHandMode === 'knife' ? '#fde047' : 'rgba(255,255,255,0.6)',
                      }}
                    >
                      4
                    </span>
                    <span className="font-display font-bold uppercase tracking-wider opacity-90">
                      KNIFE
                    </span>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none pt-1">
                    <svg
                      viewBox="0 0 64 24"
                      className="w-[46px] lg:w-[58px] h-[16px] lg:h-[20px]"
                      fill="currentColor"
                      style={{ opacity: hud.activeHandMode === 'knife' ? 0.98 : 0.72 }}
                      aria-hidden="true"
                    >
                      <path d="M5 14h15v-4H5c-1.5 0-2.5 1-2.5 2s1 2 2.5 2z" />
                      <rect x="20" y="7" width="3.5" height="10" rx="1" />
                      <path d="M24 9.5h26l10 3.2-6 3.3H24V9.5z" />
                    </svg>
                  </div>
                  <div className="relative z-10 w-full flex items-center justify-between leading-none font-hud-mono text-[9px] font-bold text-amber-300">
                    <span>MELEE</span>
                  </div>
                </button>
              </div>

              {/* BGMI Circular V40 Mini Frag Grenade Slot (Right of weapon deck — independently editable!) */}
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Equip V40 Frag Grenade (${hud.grenadeCount} remaining)`}
                data-testid="btn-grenade"
                data-hud-selected={editingHud && selectedControl === 'grenade' ? 'true' : 'false'}
                onPointerDown={(e) => {
                  if (editingHud) {
                    startControlDrag('grenade', e, hudLayout.controlScale * weaponsCfg.scale);
                    return;
                  }
                  fireHudTap('throw_grenade', onThrowGrenade, e, true);
                }}
                onPointerMove={moveControlDrag}
                onPointerUp={endControlDrag}
                onPointerCancel={endControlDrag}
                onClick={(e) => {
                  if (editingHud) return;
                  fireHudTap('throw_grenade', onThrowGrenade, e, false);
                }}
                className={`relative w-[42px] h-[42px] lg:w-[52px] lg:h-[52px] rounded-full border flex flex-col items-center justify-center transition-colors touch-none shrink-0 ${
                  editingHud ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
                style={{
                  transform: `translate3d(${grenadeCfg.x}px, ${grenadeCfg.y}px, 0) scale(${grenadeCfg.scale})`,
                  backgroundColor:
                    hud.activeHandMode === 'grenade'
                      ? 'rgba(245, 158, 11, 0.36)'
                      : 'rgba(14, 18, 24, 0.68)',
                  borderColor:
                    editingHud && selectedControl === 'grenade'
                      ? '#22d3ee'
                      : hud.activeHandMode === 'grenade' || hud.tutorial.highlight === 'grenade'
                        ? '#facc15'
                        : hud.grenadeCount > 0
                          ? 'rgba(250, 204, 21, 0.72)'
                          : 'rgba(255, 255, 255, 0.25)',
                  boxShadow:
                    editingHud && selectedControl === 'grenade'
                      ? '0 0 14px rgba(34, 211, 238, 0.75)'
                      : undefined,
                  opacity: (hud.grenadeCount === 0 && !editingHud ? 0.5 : 1) * grenadeCfg.opacity,
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 lg:w-6 lg:h-6"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M10 4h4v2.4h-4z" fill="#fde047" />
                  <path d="M14 5h2.5l1.5 2.5" stroke="#fde047" strokeWidth="1.6" strokeLinecap="round" />
                  <circle cx="8.3" cy="5.2" r="1.4" stroke="#fca5a5" strokeWidth="1.3" />
                  <ellipse
                    cx="12"
                    cy="14"
                    rx="5.4"
                    ry="6.4"
                    fill="rgba(132, 165, 92, 0.45)"
                    stroke="#f8fafc"
                    strokeWidth="1.6"
                  />
                  <path d="M7.2 12.2h9.6M7.2 15.8h9.6M12 8v12" stroke="rgba(255,255,255,0.55)" strokeWidth="1.1" />
                </svg>
                <span
                  data-testid="hud-grenade-count"
                  className="absolute -bottom-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-stone-950 border border-amber-400/75 font-hud-mono text-[9px] lg:text-[10px] font-extrabold text-amber-300 flex items-center justify-center leading-none"
                >
                  {hud.grenadeCount}
                </span>
                {!touchEnabled && (
                  <span className="absolute -top-1 -left-0.5 px-1 bg-stone-950/90 border border-white/20 font-hud-mono text-[8px] font-bold text-stone-300 leading-tight">
                    G
                  </span>
                )}
              </button>
            </div>

            {/* BGMI-style Wide Slim Health Bar directly underneath Weapon Cards */}
            <div className="w-[324px] lg:w-[430px] flex items-center gap-2 pointer-events-none">
              <div
                className="relative flex-1 h-2.5 sm:h-3 overflow-hidden border border-white/25"
                style={{ backgroundColor: 'rgba(12, 16, 22, 0.72)' }}
              >
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.round(hpRatio * 100)}%`,
                    backgroundColor: hpFillColor,
                  }}
                />
                {/* Subtle low-HP threshold notch at 75% (classic BGMI health bar styling) */}
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-[75%] w-[1.5px] bg-black/45"
                />
              </div>
              <div className="flex items-center gap-1 font-hud-mono text-[11px] sm:text-xs font-bold leading-none hud-text-shadow">
                <svg
                  viewBox="0 0 24 24"
                  className="w-3 h-3 shrink-0"
                  fill={hpFillColor}
                  aria-hidden="true"
                >
                  <path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4z" />
                </svg>
                <span data-testid="hud-hp" style={{ color: hpFillColor }}>
                  {hud.playerHp}
                </span>
              </div>
            </div>

            {/* Subtle PC hint on desktop when unlocked */}
            {!touchEnabled && !hudLayout.minimalMode && !editingHud && !hud.pointerLocked && (
              <div
                data-testid="pc-control-hint"
                className="font-hud-mono text-[10px] text-stone-200/90 hud-text-shadow whitespace-nowrap pointer-events-none"
              >
                Click Arena to Lock Mouse · WASD Move · LMB Fire · RMB Scope · R Reload · G Grenade (5s) · 4/V Knife · Q Medkit
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
