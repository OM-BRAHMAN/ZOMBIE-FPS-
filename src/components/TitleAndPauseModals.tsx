import React from 'react';
import type { HudSnapshot } from '../game/fpsEngine';
import {
  getGraphicsModePreset,
  GRAPHICS_MODES,
  type AudioMixSettings,
  type GraphicsModeId,
  type HudLayoutSettings,
} from '../game/fpsRules';

interface TitleAndPauseModalsProps {
  hud: HudSnapshot;
  touchEnabled: boolean;
  detectedDevice: 'mobile' | 'pc';
  audioMix: AudioMixSettings;
  graphicsMode: GraphicsModeId;
  touchSensitivity: number;
  hudLayout: HudLayoutSettings;
  settingsOpen: boolean;
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onLeaveMultiplayer: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onResume: () => void;
  onResetSession: () => void;
  onReturnTitle: () => void;
  onToggleTouch: () => void;
  onToggleMute: () => void;
  onChangeGraphicsMode: (mode: GraphicsModeId) => void;
  onChangeSfxVolume: (val: number) => void;
  onChangeMusicVolume: (val: number) => void;
  onOpenHudEditor: () => void;
  onChangeSensitivity: (val: number) => void;
  onChangeHudLayout: (next: HudLayoutSettings) => void;
  onResetHudLayout: () => void;
}

export const TitleAndPauseModals: React.FC<TitleAndPauseModalsProps> = ({
  hud,
  touchEnabled,
  detectedDevice,
  audioMix,
  graphicsMode,
  touchSensitivity,
  hudLayout,
  settingsOpen,
  onStart,
  onOpenMultiplayer,
  onLeaveMultiplayer,
  onOpenSettings,
  onCloseSettings,
  onResume,
  onResetSession,
  onReturnTitle,
  onToggleTouch,
  onToggleMute,
  onChangeGraphicsMode,
  onChangeSfxVolume,
  onChangeMusicVolume,
  onOpenHudEditor,
  onChangeSensitivity,
  onChangeHudLayout,
  onResetHudLayout,
}) => {
  const [copiedRoomLink, setCopiedRoomLink] = React.useState(false);
  const sfxPct = Math.round(audioMix.sfxVolume * 100);
  const musicPct = Math.round(audioMix.musicVolume * 100);
  const activeGraphics = getGraphicsModePreset(graphicsMode);

  // Start-Screen Settings Modal (DEADLY WORLD tactical styling)
  if (hud.phase === 'title' && settingsOpen) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(8, 10, 15, 0.84)' }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game settings"
          data-testid="settings-dialog"
          className="w-full max-w-lg max-h-[92vh] overflow-y-auto tactical-panel border p-5 sm:p-6 text-stone-100 shadow-2xl"
          style={{
            backgroundColor: 'rgba(15, 19, 26, 0.98)',
            borderColor: 'rgba(245, 158, 11, 0.45)',
          }}
        >
          <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-white/10">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wider text-white">
                Settings
              </h2>
              <p className="text-[11px] font-hud-mono text-stone-400">
                DEADLY WORLD · {detectedDevice === 'mobile' ? 'Phone / Touch Detected' : 'PC / Desktop Detected'}
              </p>
            </div>
            <button
              type="button"
              data-testid="btn-settings-close"
              onClick={onCloseSettings}
              className="tactical-btn min-h-[38px] px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold text-xs uppercase tracking-wider shrink-0"
            >
              Done
            </button>
          </div>

          <div className="space-y-4 mb-5">
            {/* Controls & Master Audio */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                className="flex items-center justify-between gap-2 px-3 py-2.5 border"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.03)',
                  borderColor: 'rgba(255, 255, 255, 0.1)',
                }}
              >
                <span className="text-xs text-stone-300 font-medium">Controls</span>
                <button
                  type="button"
                  data-testid="settings-control-mode"
                  onClick={onToggleTouch}
                  className="tactical-btn min-h-[34px] px-3 text-xs font-display font-bold tracking-wide transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: touchEnabled ? '#f59e0b' : 'rgba(255,255,255,0.1)',
                    color: touchEnabled ? '#0c0f14' : '#f4f4f5',
                  }}
                >
                  {touchEnabled ? 'Mobile Touch' : 'PC Mouse + KB'}
                </button>
              </div>

              <div
                className="flex items-center justify-between gap-2 px-3 py-2.5 border"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.03)',
                  borderColor: 'rgba(255, 255, 255, 0.1)',
                }}
              >
                <span className="text-xs text-stone-300 font-medium">Master Audio</span>
                <button
                  type="button"
                  data-testid="settings-mute-toggle"
                  onClick={onToggleMute}
                  className="tactical-btn min-h-[34px] px-3 text-xs font-display font-bold tracking-wide transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: !audioMix.muted
                      ? 'rgba(16, 185, 129, 0.24)'
                      : 'rgba(239, 68, 68, 0.28)',
                    color: !audioMix.muted ? '#6ee7b7' : '#fca5a5',
                  }}
                >
                  {audioMix.muted ? 'Muted' : 'Audio On'}
                </button>
              </div>
            </div>

            {/* 5-Tier Anti-Blur Graphics Quality Selector */}
            <div
              data-testid="settings-graphics-section"
              className="p-3 border"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                borderColor: 'rgba(245, 158, 11, 0.28)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-display font-bold uppercase tracking-wider text-white">
                  Graphics Mode
                </span>
                <span
                  data-testid="label-graphics-mode"
                  className="font-hud-mono text-[10px] font-bold uppercase text-amber-400"
                >
                  {activeGraphics.label} · {activeGraphics.tagline}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {GRAPHICS_MODES.map((mode) => {
                  const selected = graphicsMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      data-testid={`btn-graphics-${mode.id}`}
                      aria-pressed={selected}
                      onClick={() => onChangeGraphicsMode(mode.id)}
                      className="min-h-[36px] px-1 text-[11px] font-display font-bold uppercase tracking-wide border transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'rgba(245, 158, 11, 0.92)'
                          : 'rgba(15, 23, 42, 0.85)',
                        borderColor: selected ? '#fde68a' : 'rgba(255, 255, 255, 0.14)',
                        color: selected ? '#0c0f14' : '#e2e8f0',
                      }}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Independent Audio Mix Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <label className="block">
                <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
                  <span>Sound Effects Volume</span>
                  <span data-testid="label-sfx-volume" className="font-hud-mono text-amber-400 font-bold">
                    {sfxPct}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Sound Effects Volume"
                  data-testid="slider-sfx-volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioMix.sfxVolume}
                  onChange={(e) => onChangeSfxVolume(Number(e.target.value))}
                  className="w-full tactical-slider"
                />
              </label>

              <label className="block">
                <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
                  <span>Background Music Volume</span>
                  <span data-testid="label-music-volume" className="font-hud-mono text-amber-400 font-bold">
                    {musicPct}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Background Music Volume"
                  data-testid="slider-music-volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioMix.musicVolume}
                  onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                  className="w-full tactical-slider"
                />
              </label>
            </div>

            {/* Camera Look Sensitivity (Touch & Mouse) */}
            <label className="block">
              <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
                <span>Camera Look Sensitivity</span>
                <span className="font-hud-mono text-stone-200 font-bold">
                  {Math.round(touchSensitivity * 1000)}
                </span>
              </div>
              <input
                type="range"
                aria-label="Camera Look Sensitivity"
                min={0.0025}
                max={0.012}
                step={0.0005}
                value={touchSensitivity}
                onChange={(e) => onChangeSensitivity(Number(e.target.value))}
                className="w-full tactical-slider"
              />
            </label>

            {/* HUD Opacity & Control Size */}
            <div className="grid grid-cols-2 gap-3.5">
              <label className="block">
                <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
                  <span>HUD Opacity</span>
                  <span className="font-hud-mono text-stone-200 font-bold">
                    {Math.round(hudLayout.opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="HUD Opacity"
                  min={0.35}
                  max={1}
                  step={0.05}
                  value={hudLayout.opacity}
                  onChange={(e) =>
                    onChangeHudLayout({ ...hudLayout, opacity: Number(e.target.value) })
                  }
                  className="w-full tactical-slider"
                />
              </label>

              <label className="block">
                <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
                  <span>Button Size</span>
                  <span className="font-hud-mono text-stone-200 font-bold">
                    {Math.round(hudLayout.controlScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Button Size"
                  min={0.78}
                  max={1.25}
                  step={0.02}
                  value={hudLayout.controlScale}
                  onChange={(e) =>
                    onChangeHudLayout({ ...hudLayout, controlScale: Number(e.target.value) })
                  }
                  className="w-full tactical-slider"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  onChangeHudLayout({ ...hudLayout, minimalMode: !hudLayout.minimalMode })
                }
                className="tactical-btn min-h-[38px] px-3 text-xs font-display font-bold tracking-wide transition-colors"
                style={{
                  backgroundColor: hudLayout.minimalMode
                    ? '#f59e0b'
                    : 'rgba(255, 255, 255, 0.08)',
                  color: hudLayout.minimalMode ? '#0c0f14' : '#f4f4f5',
                }}
              >
                Minimal HUD: {hudLayout.minimalMode ? 'On' : 'Off'}
              </button>

              <button
                type="button"
                onClick={onResetHudLayout}
                className="tactical-btn min-h-[38px] px-3 bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs font-display font-bold tracking-wide transition-colors"
              >
                Reset HUD Layout
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <span className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400">
              MADE BY OM BRAHMAN
            </span>
            <button
              type="button"
              onClick={onCloseSettings}
              className="tactical-btn min-h-[38px] px-5 bg-stone-800 hover:bg-stone-700 text-stone-100 font-display font-bold text-xs uppercase tracking-wider"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Title screen is now rendered by the 3D BGMI Character Lobby (BgmiLobby.tsx)
  if (hud.phase === 'title') {
    return null;
  }

  // Game Over Modal
  if (hud.phase === 'gameover') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(18, 7, 9, 0.85)' }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game over"
          data-testid="gameover-dialog"
          className="w-full max-w-sm tactical-panel border p-6 text-stone-100 shadow-2xl"
          style={{
            backgroundColor: 'rgba(20, 14, 17, 0.98)',
            borderColor: 'rgba(239, 68, 68, 0.5)',
          }}
        >
          <div className="font-hud-mono text-[10px] uppercase tracking-[0.22em] text-red-400/90 mb-1">
            DEADLY WORLD · MISSION FAILED
          </div>
          <h2 className="font-display text-3xl font-bold tracking-wider uppercase text-white mb-1">
            Eliminated
          </h2>
          <p className="text-xs text-stone-300 mb-5">
            The undead horde overran Sector 04.
          </p>

          <div className="grid grid-cols-3 gap-2 mb-6">
            <div className="bg-stone-900/95 p-2.5 border border-white/10">
              <div className="text-[10px] font-hud-mono text-stone-400 uppercase">Wave</div>
              <div className="font-hud-mono text-xl font-bold text-amber-400">{hud.wave}</div>
            </div>
            <div className="bg-stone-900/95 p-2.5 border border-white/10">
              <div className="text-[10px] font-hud-mono text-stone-400 uppercase">Kills</div>
              <div className="font-hud-mono text-xl font-bold text-white">{hud.zombieKills}</div>
            </div>
            <div className="bg-stone-900/95 p-2.5 border border-white/10">
              <div className="text-[10px] font-hud-mono text-stone-400 uppercase">Headshots</div>
              <div className="font-hud-mono text-xl font-bold text-red-400">{hud.headshots}</div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              data-testid="btn-play-again"
              onClick={onResetSession}
              className="tactical-btn w-full min-h-[46px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold tracking-wider uppercase text-sm transition-colors"
            >
              Play Again
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="tactical-btn w-full min-h-[44px] bg-stone-800/90 hover:bg-stone-700/90 text-stone-100 font-display font-bold text-xs uppercase tracking-wider transition-colors"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Pause Modal
  if (hud.phase === 'paused') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(8, 10, 15, 0.78)' }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game paused"
          className="w-full max-w-sm tactical-panel border p-5 sm:p-6 text-stone-100 shadow-2xl"
          style={{
            backgroundColor: 'rgba(15, 19, 26, 0.98)',
            borderColor: 'rgba(245, 158, 11, 0.35)',
          }}
        >
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-white">
              Paused
            </h2>
            <span className="font-hud-mono text-[10px] uppercase tracking-[0.2em] text-amber-400">
              DEADLY WORLD
            </span>
          </div>

          {hud.mode === 'multiplayer' ? (
            <div className="mb-4 p-2.5 border border-emerald-400/35 bg-stone-900/90">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div>
                  <div className="text-[10px] font-hud-mono text-emerald-400 uppercase">
                    Online Room · {hud.multiplayer.onlineCount} Players
                  </div>
                  <div className="font-hud-mono text-sm font-bold text-white">
                    {hud.multiplayer.roomCode} · TEAM {hud.multiplayer.team.toUpperCase()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/?room=${encodeURIComponent(hud.multiplayer.roomCode)}`;
                    navigator.clipboard?.writeText(url).then(() => {
                      setCopiedRoomLink(true);
                      window.setTimeout(() => setCopiedRoomLink(false), 2000);
                    }).catch(() => {});
                  }}
                  className="px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-300 font-display text-[11px] font-bold uppercase"
                >
                  {copiedRoomLink ? 'Copied!' : 'Copy Invite'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-stone-950/80 py-1.5 border border-red-400/30">
                  <div className="text-[9px] font-hud-mono text-red-300 uppercase">Red</div>
                  <div className="font-hud-mono text-base font-bold text-white">{hud.multiplayer.redScore}</div>
                </div>
                <div className="bg-stone-950/80 py-1.5 border border-sky-400/30">
                  <div className="text-[9px] font-hud-mono text-sky-300 uppercase">Blue</div>
                  <div className="font-hud-mono text-base font-bold text-white">{hud.multiplayer.blueScore}</div>
                </div>
                <div className="bg-stone-950/80 py-1.5 border border-white/10">
                  <div className="text-[9px] font-hud-mono text-stone-400 uppercase">Kills</div>
                  <div className="font-hud-mono text-base font-bold text-amber-300">{hud.zombieKills}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 mb-5">
              <div className="bg-stone-900/95 p-2.5 border border-white/10">
                <div className="text-[10px] font-hud-mono text-stone-400 uppercase">Wave</div>
                <div className="font-hud-mono text-lg font-bold text-amber-400">{hud.wave}</div>
              </div>
              <div className="bg-stone-900/95 p-2.5 border border-white/10">
                <div className="text-[10px] font-hud-mono text-stone-400 uppercase">Kills</div>
                <div className="font-hud-mono text-lg font-bold text-white">{hud.zombieKills}</div>
              </div>
              <div className="bg-stone-900/95 p-2.5 border border-white/10">
                <div className="text-[10px] font-hud-mono text-stone-400 uppercase">HP</div>
                <div className="font-hud-mono text-lg font-bold text-emerald-400">
                  {hud.playerHp}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3.5 mb-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-stone-200 font-medium">Control Mode</span>
              <button
                type="button"
                onClick={onToggleTouch}
                className="tactical-btn min-h-[36px] px-3 text-xs font-display font-bold tracking-wide transition-colors"
                style={{
                  backgroundColor: touchEnabled ? '#f59e0b' : 'rgba(255,255,255,0.1)',
                  color: touchEnabled ? '#0c0f14' : '#f4f4f5',
                }}
              >
                {touchEnabled ? 'Mobile Touch' : 'PC Controls'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-stone-200 font-medium">HUD Layout &amp; Opacity</span>
              <button
                type="button"
                onClick={onOpenHudEditor}
                className="tactical-btn min-h-[36px] px-3 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-display font-bold tracking-wide transition-colors"
              >
                Customize HUD
              </button>
            </div>

            {/* Live In-Game Graphics Mode Switcher (Low / Normal / Max / Ultra / Advanced) */}
            <div data-testid="pause-graphics-section" className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-200 font-medium">Graphics Mode</span>
                <span
                  data-testid="pause-graphics-label"
                  className="font-hud-mono text-[10px] font-bold uppercase text-amber-400"
                >
                  {activeGraphics.label} · Anti-Blur
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {GRAPHICS_MODES.map((mode) => {
                  const selected = graphicsMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      data-testid={`pause-graphics-${mode.id}`}
                      aria-pressed={selected}
                      onClick={() => onChangeGraphicsMode(mode.id)}
                      className="min-h-[32px] px-1 text-[10px] font-display font-bold uppercase tracking-wide border transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'rgba(245, 158, 11, 0.92)'
                          : 'rgba(15, 23, 42, 0.85)',
                        borderColor: selected ? '#fde68a' : 'rgba(255, 255, 255, 0.14)',
                        color: selected ? '#0c0f14' : '#e2e8f0',
                      }}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
                  <span>SFX Volume</span>
                  <span data-testid="pause-sfx-volume" className="font-hud-mono text-amber-400 font-bold">
                    {sfxPct}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Sound Effects Volume"
                  data-testid="pause-slider-sfx-volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioMix.sfxVolume}
                  onChange={(e) => onChangeSfxVolume(Number(e.target.value))}
                  className="w-full tactical-slider"
                />
              </label>

              <label className="block">
                <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
                  <span>Music Volume</span>
                  <span data-testid="pause-music-volume" className="font-hud-mono text-amber-400 font-bold">
                    {musicPct}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Background Music Volume"
                  data-testid="pause-slider-music-volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioMix.musicVolume}
                  onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                  className="w-full tactical-slider"
                />
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
                <span>Camera Look Sensitivity</span>
                <span className="font-hud-mono font-bold">{Math.round(touchSensitivity * 1000)}</span>
              </div>
              <input
                type="range"
                aria-label="Camera Look Sensitivity"
                min={0.0025}
                max={0.012}
                step={0.0005}
                value={touchSensitivity}
                onChange={(e) => onChangeSensitivity(Number(e.target.value))}
                className="w-full tactical-slider"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onResume}
              className="tactical-btn w-full min-h-[46px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold tracking-wider uppercase text-sm transition-colors"
            >
              Resume
            </button>
            <div className="grid grid-cols-2 gap-2">
              {hud.mode === 'multiplayer' ? (
                <button
                  type="button"
                  onClick={onLeaveMultiplayer}
                  className="tactical-btn min-h-[44px] bg-red-900/80 hover:bg-red-800/90 text-red-100 font-display font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  Leave Room
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResetSession}
                  className="tactical-btn min-h-[44px] bg-stone-800/90 hover:bg-stone-700/90 text-stone-100 font-display font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  Restart
                </button>
              )}
              <button
                type="button"
                onClick={hud.mode === 'multiplayer' ? onLeaveMultiplayer : onReturnTitle}
                className="tactical-btn min-h-[44px] bg-stone-800/90 hover:bg-stone-700/90 text-stone-100 font-display font-bold text-xs uppercase tracking-wider transition-colors"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
