import React from 'react';
import type { HudSnapshot } from '../game/fpsEngine';
import {
  CROSSHAIR_COLORS,
  CROSSHAIR_STYLE_PRESETS,
  DEFAULT_HIT_FEEDBACK,
  getGraphicsModePreset,
  getHeadshotSoundPreset,
  getHitmarkerSoundPreset,
  GRAPHICS_MODES,
  HEADSHOT_SOUND_PRESETS,
  HIT_MARKER_COLORS,
  HITMARKER_SOUND_PRESETS,
  isDuelExitLocked,
  type AudioMixSettings,
  type GraphicsModeId,
  type HeadshotSoundId,
  type HitFeedbackSettings,
  type HitmarkerSoundId,
  type HudLayoutSettings,
} from '../game/fpsRules';

interface TitleAndPauseModalsProps {
  hud: HudSnapshot;
  touchEnabled: boolean;
  detectedDevice: 'mobile' | 'pc';
  audioMix: AudioMixSettings;
  graphicsMode: GraphicsModeId;
  hitFeedback: HitFeedbackSettings;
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
  onChangeHitFeedback: (next: HitFeedbackSettings) => void;
  onPreviewHitmarkerSound: (sound: HitmarkerSoundId) => void;
  onPreviewHeadshotSound: (sound: HeadshotSoundId) => void;
  onPreviewAnnouncerVoice: () => void;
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
  hitFeedback,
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
  onChangeHitFeedback,
  onPreviewHitmarkerSound,
  onPreviewHeadshotSound,
  onPreviewAnnouncerVoice,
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
  const hitAudioPct = Math.round(hitFeedback.hitAudioVolume * 100);
  const activeGraphics = getGraphicsModePreset(graphicsMode);
  const activeHitmarkerPreset = getHitmarkerSoundPreset(hitFeedback.hitmarkerSound);
  const activeHeadshotPreset = getHeadshotSoundPreset(hitFeedback.headshotSound);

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
          className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden tactical-panel border p-4 sm:p-6 text-stone-100 shadow-2xl"
          style={{
            backgroundColor: 'rgba(15, 19, 26, 0.98)',
            borderColor: 'rgba(245, 158, 11, 0.45)',
          }}
        >
          <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-white/10 shrink-0">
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

          <div
            data-testid="settings-scroll-body"
            className="flex-1 min-h-0 modal-scroll pr-1 space-y-4 pb-2"
          >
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

            {/* Hit Marker Colors & Critical Headshot Damage SFX */}
            <div
              data-testid="settings-hit-feedback-section"
              className="p-3.5 border space-y-3"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                borderColor: 'rgba(245, 158, 11, 0.28)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-display font-bold uppercase tracking-wider text-white">
                    Hit Markers &amp; Headshot SFX
                  </div>
                  <div className="font-hud-mono text-[10px] text-stone-400">
                    Customize body/crit marker colors &amp; critical headshot sound
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="btn-reset-hit-feedback"
                  onClick={() => onChangeHitFeedback({ ...DEFAULT_HIT_FEEDBACK })}
                  className="px-2 py-1 bg-stone-800 hover:bg-stone-700 border border-white/10 font-hud-mono text-[10px] uppercase text-stone-300 shrink-0"
                >
                  Reset
                </button>
              </div>

              {/* Live Side-by-Side Crosshair Preview */}
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-stone-950/90 border border-white/10 py-2.5 px-3 flex items-center justify-between">
                  <div>
                    <div className="font-hud-mono text-[9px] uppercase text-stone-400">Body Hit</div>
                    <div
                      data-testid="preview-body-color-hex"
                      className="font-hud-mono text-[11px] font-bold uppercase"
                      style={{ color: hitFeedback.bodyHitColor }}
                    >
                      {hitFeedback.bodyHitColor}
                    </div>
                  </div>
                  <div className="relative w-10 h-10 flex items-center justify-center">
                    <span className="w-1 h-1 rounded-full bg-white" />
                    <svg
                      viewBox="0 0 32 32"
                      data-testid="preview-body-marker-svg"
                      className="absolute w-7 h-7"
                      style={{ color: hitFeedback.bodyHitColor }}
                    >
                      <path
                        d="M6 6l6 6M26 6l-6 6M6 26l6-6M26 26l-6-6"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>

                <div className="bg-stone-950/90 border border-white/10 py-2.5 px-3 flex items-center justify-between">
                  <div>
                    <div className="font-hud-mono text-[9px] uppercase text-stone-400">Critical Headshot</div>
                    <div
                      data-testid="preview-headshot-color-hex"
                      className="font-hud-mono text-[11px] font-bold uppercase"
                      style={{ color: hitFeedback.headshotColor }}
                    >
                      {hitFeedback.headshotColor}
                    </div>
                  </div>
                  <div className="relative w-10 h-10 flex flex-col items-center justify-center">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: hitFeedback.headshotColor }}
                    />
                    <svg
                      viewBox="0 0 32 32"
                      data-testid="preview-headshot-marker-svg"
                      className="absolute w-8 h-8"
                      style={{ color: hitFeedback.headshotColor }}
                    >
                      <path
                        d="M5 5l7 7M27 5l-7 7M5 27l7-7M27 27l-7-7"
                        stroke="currentColor"
                        strokeWidth="2.9"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Body Hit Color Swatches + Custom Picker */}
              <div>
                <div className="font-hud-mono text-[10px] uppercase text-stone-300 mb-1.5">
                  Body Hit Marker Color
                </div>
                <div className="flex items-center flex-wrap gap-1.5">
                  {HIT_MARKER_COLORS.map((swatch) => {
                    const selected = hitFeedback.bodyHitColor === swatch.hex;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        data-testid={`btn-body-color-${swatch.id}`}
                        aria-label={`Body hit color ${swatch.label}`}
                        aria-pressed={selected}
                        onClick={() =>
                          onChangeHitFeedback({ ...hitFeedback, bodyHitColor: swatch.hex })
                        }
                        className="w-7 h-7 border-2 transition-transform active:scale-95"
                        style={{
                          backgroundColor: swatch.hex,
                          borderColor: selected ? '#ffffff' : 'rgba(255,255,255,0.2)',
                          boxShadow: selected ? `0 0 0 2px #f59e0b` : 'none',
                        }}
                        title={swatch.label}
                      />
                    );
                  })}
                  <label
                    className="h-7 px-2 border border-white/20 bg-stone-900 flex items-center gap-1.5 cursor-pointer font-hud-mono text-[10px] text-stone-200"
                    title="Pick custom hex color"
                  >
                    <input
                      type="color"
                      aria-label="Custom body hit color"
                      data-testid="input-body-color-custom"
                      value={hitFeedback.bodyHitColor}
                      onChange={(e) =>
                        onChangeHitFeedback({ ...hitFeedback, bodyHitColor: e.target.value })
                      }
                      className="w-4 h-4 bg-transparent border-0 p-0 cursor-pointer"
                    />
                    <span>Custom</span>
                  </label>
                </div>
              </div>

              {/* Headshot Color Swatches + Custom Picker */}
              <div>
                <div className="font-hud-mono text-[10px] uppercase text-stone-300 mb-1.5">
                  Critical Headshot Marker Color
                </div>
                <div className="flex items-center flex-wrap gap-1.5">
                  {HIT_MARKER_COLORS.map((swatch) => {
                    const selected = hitFeedback.headshotColor === swatch.hex;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        data-testid={`btn-headshot-color-${swatch.id}`}
                        aria-label={`Headshot color ${swatch.label}`}
                        aria-pressed={selected}
                        onClick={() =>
                          onChangeHitFeedback({ ...hitFeedback, headshotColor: swatch.hex })
                        }
                        className="w-7 h-7 border-2 transition-transform active:scale-95"
                        style={{
                          backgroundColor: swatch.hex,
                          borderColor: selected ? '#ffffff' : 'rgba(255,255,255,0.2)',
                          boxShadow: selected ? `0 0 0 2px #f59e0b` : 'none',
                        }}
                        title={swatch.label}
                      />
                    );
                  })}
                  <label
                    className="h-7 px-2 border border-white/20 bg-stone-900 flex items-center gap-1.5 cursor-pointer font-hud-mono text-[10px] text-stone-200"
                    title="Pick custom hex color"
                  >
                    <input
                      type="color"
                      aria-label="Custom headshot color"
                      data-testid="input-headshot-color-custom"
                      value={hitFeedback.headshotColor}
                      onChange={(e) =>
                        onChangeHitFeedback({ ...hitFeedback, headshotColor: e.target.value })
                      }
                      className="w-4 h-4 bg-transparent border-0 p-0 cursor-pointer"
                    />
                    <span>Custom</span>
                  </label>
                </div>
              </div>

              {/* Independent Body Hitmarker Audio Toggle + Preset Selector */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-hud-mono text-[10px] uppercase text-stone-200">
                    Body Hitmarker Sound ·{' '}
                    <span data-testid="label-hitmarker-sfx" className="text-amber-400 font-bold">
                      {hitFeedback.hitmarkerSoundEnabled ? activeHitmarkerPreset.label : 'OFF'}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-toggle-hitmarker-sfx"
                      aria-pressed={hitFeedback.hitmarkerSoundEnabled}
                      onClick={() =>
                        onChangeHitFeedback({
                          ...hitFeedback,
                          hitmarkerSoundEnabled: !hitFeedback.hitmarkerSoundEnabled,
                        })
                      }
                      className="px-2 py-1 border font-hud-mono text-[10px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: hitFeedback.hitmarkerSoundEnabled
                          ? 'rgba(16, 185, 129, 0.22)'
                          : 'rgba(127, 29, 29, 0.45)',
                        borderColor: hitFeedback.hitmarkerSoundEnabled
                          ? 'rgba(52, 211, 153, 0.7)'
                          : 'rgba(248, 113, 113, 0.65)',
                        color: hitFeedback.hitmarkerSoundEnabled ? '#6ee7b7' : '#fca5a5',
                      }}
                    >
                      {hitFeedback.hitmarkerSoundEnabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      data-testid="btn-test-hitmarker-sfx"
                      onClick={() => onPreviewHitmarkerSound(hitFeedback.hitmarkerSound)}
                      className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 font-display text-[10px] font-bold uppercase tracking-wider text-amber-300"
                    >
                      Test Hit
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {HITMARKER_SOUND_PRESETS.map((preset) => {
                    const selected =
                      hitFeedback.hitmarkerSoundEnabled && hitFeedback.hitmarkerSound === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`btn-hitmarker-sfx-${preset.id}`}
                        aria-pressed={selected}
                        onClick={() => {
                          onChangeHitFeedback({
                            ...hitFeedback,
                            hitmarkerSoundEnabled: true,
                            hitmarkerSound: preset.id,
                          });
                          onPreviewHitmarkerSound(preset.id);
                        }}
                        className="px-2 py-1.5 border text-left transition-colors"
                        style={{
                          backgroundColor: selected
                            ? 'rgba(245, 158, 11, 0.92)'
                            : 'rgba(15, 23, 42, 0.85)',
                          borderColor: selected ? '#fde68a' : 'rgba(255, 255, 255, 0.14)',
                          color: selected ? '#0c0f14' : '#e2e8f0',
                          opacity: hitFeedback.hitmarkerSoundEnabled ? 1 : 0.6,
                        }}
                      >
                        <div className="font-display text-[11px] font-bold uppercase leading-tight">
                          {preset.label}
                        </div>
                        <div
                          className="font-hud-mono text-[9px] truncate mt-0.5"
                          style={{ color: selected ? '#292524' : '#94a3b8' }}
                        >
                          {preset.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Independent Critical Headshot Chime Toggle + Preset Selector */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-hud-mono text-[10px] uppercase text-stone-200">
                    Critical Headshot Chime ·{' '}
                    <span data-testid="label-headshot-sfx" className="text-red-400 font-bold">
                      {hitFeedback.headshotChimeEnabled ? activeHeadshotPreset.label : 'OFF'}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-toggle-headshot-chime"
                      aria-pressed={hitFeedback.headshotChimeEnabled}
                      onClick={() =>
                        onChangeHitFeedback({
                          ...hitFeedback,
                          headshotChimeEnabled: !hitFeedback.headshotChimeEnabled,
                        })
                      }
                      className="px-2 py-1 border font-hud-mono text-[10px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: hitFeedback.headshotChimeEnabled
                          ? 'rgba(16, 185, 129, 0.22)'
                          : 'rgba(127, 29, 29, 0.45)',
                        borderColor: hitFeedback.headshotChimeEnabled
                          ? 'rgba(52, 211, 153, 0.7)'
                          : 'rgba(248, 113, 113, 0.65)',
                        color: hitFeedback.headshotChimeEnabled ? '#6ee7b7' : '#fca5a5',
                      }}
                    >
                      {hitFeedback.headshotChimeEnabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      data-testid="btn-test-headshot-sfx"
                      onClick={() => onPreviewHeadshotSound(hitFeedback.headshotSound)}
                      className="px-2.5 py-1 bg-red-500/20 hover:bg-red-500/35 border border-red-400/60 font-display text-[10px] font-bold uppercase tracking-wider text-red-200"
                    >
                      Test Chime
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {HEADSHOT_SOUND_PRESETS.map((preset) => {
                    const selected =
                      hitFeedback.headshotChimeEnabled && hitFeedback.headshotSound === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`btn-headshot-sfx-${preset.id}`}
                        aria-pressed={selected}
                        onClick={() => {
                          onChangeHitFeedback({
                            ...hitFeedback,
                            headshotChimeEnabled: preset.id !== 'silent',
                            headshotSound: preset.id,
                          });
                          onPreviewHeadshotSound(preset.id);
                        }}
                        className="px-2 py-2 border text-left transition-colors"
                        style={{
                          backgroundColor: selected
                            ? 'rgba(245, 158, 11, 0.92)'
                            : 'rgba(15, 23, 42, 0.85)',
                          borderColor: selected ? '#fde68a' : 'rgba(255, 255, 255, 0.14)',
                          color: selected ? '#0c0f14' : '#e2e8f0',
                          opacity: hitFeedback.headshotChimeEnabled || preset.id === 'silent' ? 1 : 0.6,
                        }}
                      >
                        <div className="font-display text-[11px] font-bold uppercase leading-tight">
                          {preset.label}
                        </div>
                        <div
                          className="font-hud-mono text-[9px] truncate mt-0.5"
                          style={{ color: selected ? '#292524' : '#94a3b8' }}
                        >
                          {preset.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dedicated Hit & Headshot Volume Boost + Female Voice Announcer Toggle */}
              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <label className="block">
                  <div className="flex items-center justify-between font-hud-mono text-[10px] uppercase text-stone-300 mb-1">
                    <span>Hitmarker &amp; Headshot Volume</span>
                    <span data-testid="label-hit-audio-volume" className="text-amber-400 font-bold">
                      {hitAudioPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Hitmarker and Headshot Volume"
                    data-testid="slider-hit-audio-volume"
                    min={0.2}
                    max={1.5}
                    step={0.05}
                    value={hitFeedback.hitAudioVolume}
                    onChange={(e) =>
                      onChangeHitFeedback({
                        ...hitFeedback,
                        hitAudioVolume: Number(e.target.value),
                      })
                    }
                    className="w-full tactical-slider"
                  />
                </label>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-hud-mono text-[10px] font-bold uppercase text-stone-200">
                      Female Voice Kill Announcer
                    </div>
                    <div className="font-hud-mono text-[9px] text-stone-400">
                      First Blood · Double Kill · Triple Kill · Headshot
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid="btn-toggle-announcer-voice"
                      aria-pressed={hitFeedback.announcerVoiceEnabled}
                      onClick={() =>
                        onChangeHitFeedback({
                          ...hitFeedback,
                          announcerVoiceEnabled: !hitFeedback.announcerVoiceEnabled,
                        })
                      }
                      className="px-2 py-1 border font-hud-mono text-[10px] font-bold uppercase"
                      style={{
                        backgroundColor: hitFeedback.announcerVoiceEnabled
                          ? 'rgba(16, 185, 129, 0.22)'
                          : 'rgba(127, 29, 29, 0.45)',
                        borderColor: hitFeedback.announcerVoiceEnabled
                          ? 'rgba(52, 211, 153, 0.7)'
                          : 'rgba(248, 113, 113, 0.65)',
                        color: hitFeedback.announcerVoiceEnabled ? '#6ee7b7' : '#fca5a5',
                      }}
                    >
                      {hitFeedback.announcerVoiceEnabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      data-testid="btn-test-announcer-voice"
                      onClick={onPreviewAnnouncerVoice}
                      className="px-2 py-1 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/55 font-display text-[10px] font-bold uppercase text-sky-200"
                    >
                      Test Voice
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* OpenSF Pro Crosshair Designer (Classic / SF T-Cross / Ring / Dot + Color + Center Dot) */}
            <div
              data-testid="settings-crosshair-section"
              className="p-3.5 border space-y-3"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                borderColor: 'rgba(56, 189, 248, 0.32)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-display font-bold uppercase tracking-wider text-white">
                    OpenSF Pro Crosshair Designer
                  </div>
                  <div className="font-hud-mono text-[10px] text-stone-400">
                    Reticle style, color &amp; center dot · Gamepad &amp; TPP/FPP [Z] ready
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="btn-crosshair-dot"
                  aria-pressed={hitFeedback.crosshairDot}
                  onClick={() =>
                    onChangeHitFeedback({
                      ...hitFeedback,
                      crosshairDot: !hitFeedback.crosshairDot,
                    })
                  }
                  className="px-2 py-1 border font-hud-mono text-[10px] font-bold uppercase shrink-0"
                  style={{
                    backgroundColor: hitFeedback.crosshairDot
                      ? 'rgba(56, 189, 248, 0.24)'
                      : 'rgba(15, 23, 42, 0.85)',
                    borderColor: hitFeedback.crosshairDot
                      ? 'rgba(56, 189, 248, 0.8)'
                      : 'rgba(255, 255, 255, 0.16)',
                    color: hitFeedback.crosshairDot ? '#bae6fd' : '#94a3b8',
                  }}
                >
                  Center Dot: {hitFeedback.crosshairDot ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {CROSSHAIR_STYLE_PRESETS.map((preset) => {
                  const selected = hitFeedback.crosshairStyle === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`btn-crosshair-style-${preset.id}`}
                      aria-pressed={selected}
                      onClick={() =>
                        onChangeHitFeedback({
                          ...hitFeedback,
                          crosshairStyle: preset.id,
                        })
                      }
                      className="px-2 py-2 border text-left transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'rgba(56, 189, 248, 0.92)'
                          : 'rgba(15, 23, 42, 0.85)',
                        borderColor: selected ? '#bae6fd' : 'rgba(255, 255, 255, 0.14)',
                        color: selected ? '#0c0f14' : '#e2e8f0',
                      }}
                    >
                      <div className="font-display text-[11px] font-bold uppercase leading-tight">
                        {preset.label}
                      </div>
                      <div
                        className="font-hud-mono text-[9px] truncate mt-0.5"
                        style={{ color: selected ? '#0f172a' : '#94a3b8' }}
                      >
                        {preset.tagline}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-hud-mono text-[10px] uppercase text-stone-300">
                  Reticle Color
                </span>
                <div className="flex items-center gap-1.5">
                  {CROSSHAIR_COLORS.map((swatch, idx) => {
                    const selected = hitFeedback.crosshairColor === swatch.hex;
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        data-testid={`btn-crosshair-color-${idx}`}
                        aria-label={`Crosshair color ${swatch.label}`}
                        aria-pressed={selected}
                        onClick={() =>
                          onChangeHitFeedback({ ...hitFeedback, crosshairColor: swatch.hex })
                        }
                        className="w-7 h-7 border-2 transition-transform active:scale-95"
                        style={{
                          backgroundColor: swatch.hex,
                          borderColor: selected ? '#ffffff' : 'rgba(255,255,255,0.2)',
                          boxShadow: selected ? '0 0 0 2px #38bdf8' : 'none',
                        }}
                        title={swatch.label}
                      />
                    );
                  })}
                </div>
              </div>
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

          <div className="flex items-center justify-between pt-3 mt-3 border-t border-white/10 shrink-0">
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
          className="w-full max-w-sm max-h-[92dvh] modal-scroll tactical-panel border p-5 sm:p-6 text-stone-100 shadow-2xl"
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
          data-testid="pause-dialog"
          className="w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden tactical-panel border p-3.5 sm:p-5 text-stone-100 shadow-2xl"
          style={{
            backgroundColor: 'rgba(15, 19, 26, 0.98)',
            borderColor: 'rgba(245, 158, 11, 0.35)',
          }}
        >
          <div className="flex items-baseline justify-between pb-2.5 mb-2.5 border-b border-white/10 shrink-0">
            <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wider text-white">
              Paused · Settings
            </h2>
            <span className="font-hud-mono text-[10px] uppercase tracking-[0.2em] text-amber-400">
              DEADLY WORLD
            </span>
          </div>

          <div
            data-testid="pause-scroll-body"
            className="flex-1 min-h-0 modal-scroll pr-1 space-y-3.5 pb-2"
          >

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

          <div className="space-y-3.5">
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

            {/* In-Match Hit Marker Colors, Independent Hitmarker SFX & Headshot Chime Controls */}
            <div
              data-testid="pause-hit-feedback-section"
              className="p-2.5 border border-white/10 bg-stone-900/75 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-hud-mono text-[10px] font-bold uppercase text-stone-200">
                  Hitmarker &amp; Headshot Audio
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="pause-btn-toggle-hitmarker-sfx"
                    aria-pressed={hitFeedback.hitmarkerSoundEnabled}
                    onClick={() =>
                      onChangeHitFeedback({
                        ...hitFeedback,
                        hitmarkerSoundEnabled: !hitFeedback.hitmarkerSoundEnabled,
                      })
                    }
                    className="px-1.5 py-0.5 border font-hud-mono text-[9px] font-bold uppercase"
                    style={{
                      backgroundColor: hitFeedback.hitmarkerSoundEnabled
                        ? 'rgba(16, 185, 129, 0.22)'
                        : 'rgba(127, 29, 29, 0.45)',
                      borderColor: hitFeedback.hitmarkerSoundEnabled
                        ? 'rgba(52, 211, 153, 0.7)'
                        : 'rgba(248, 113, 113, 0.65)',
                      color: hitFeedback.hitmarkerSoundEnabled ? '#6ee7b7' : '#fca5a5',
                    }}
                  >
                    Hit: {hitFeedback.hitmarkerSoundEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    data-testid="pause-btn-toggle-headshot-chime"
                    aria-pressed={hitFeedback.headshotChimeEnabled}
                    onClick={() =>
                      onChangeHitFeedback({
                        ...hitFeedback,
                        headshotChimeEnabled: !hitFeedback.headshotChimeEnabled,
                      })
                    }
                    className="px-1.5 py-0.5 border font-hud-mono text-[9px] font-bold uppercase"
                    style={{
                      backgroundColor: hitFeedback.headshotChimeEnabled
                        ? 'rgba(16, 185, 129, 0.22)'
                        : 'rgba(127, 29, 29, 0.45)',
                      borderColor: hitFeedback.headshotChimeEnabled
                        ? 'rgba(52, 211, 153, 0.7)'
                        : 'rgba(248, 113, 113, 0.65)',
                      color: hitFeedback.headshotChimeEnabled ? '#6ee7b7' : '#fca5a5',
                    }}
                  >
                    Crit: {hitFeedback.headshotChimeEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    data-testid="pause-btn-toggle-announcer-voice"
                    aria-pressed={hitFeedback.announcerVoiceEnabled}
                    onClick={() =>
                      onChangeHitFeedback({
                        ...hitFeedback,
                        announcerVoiceEnabled: !hitFeedback.announcerVoiceEnabled,
                      })
                    }
                    className="px-1.5 py-0.5 border font-hud-mono text-[9px] font-bold uppercase"
                    style={{
                      backgroundColor: hitFeedback.announcerVoiceEnabled
                        ? 'rgba(56, 189, 248, 0.22)'
                        : 'rgba(127, 29, 29, 0.45)',
                      borderColor: hitFeedback.announcerVoiceEnabled
                        ? 'rgba(56, 189, 248, 0.65)'
                        : 'rgba(248, 113, 113, 0.65)',
                      color: hitFeedback.announcerVoiceEnabled ? '#bae6fd' : '#fca5a5',
                    }}
                  >
                    Voice: {hitFeedback.announcerVoiceEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-hud-mono text-[9px] uppercase text-stone-400">Body Color</span>
                <div className="flex items-center gap-1">
                  {HIT_MARKER_COLORS.map((swatch) => (
                    <button
                      key={`pause-body-${swatch.id}`}
                      type="button"
                      aria-label={`Pause body hit color ${swatch.label}`}
                      onClick={() =>
                        onChangeHitFeedback({ ...hitFeedback, bodyHitColor: swatch.hex })
                      }
                      className="w-5 h-5 border"
                      style={{
                        backgroundColor: swatch.hex,
                        borderColor:
                          hitFeedback.bodyHitColor === swatch.hex
                            ? '#ffffff'
                            : 'rgba(255,255,255,0.2)',
                        boxShadow:
                          hitFeedback.bodyHitColor === swatch.hex ? '0 0 0 1.5px #f59e0b' : 'none',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-hud-mono text-[9px] uppercase text-stone-400">Crit Color</span>
                <div className="flex items-center gap-1">
                  {HIT_MARKER_COLORS.map((swatch) => (
                    <button
                      key={`pause-crit-${swatch.id}`}
                      type="button"
                      aria-label={`Pause headshot color ${swatch.label}`}
                      onClick={() =>
                        onChangeHitFeedback({ ...hitFeedback, headshotColor: swatch.hex })
                      }
                      className="w-5 h-5 border"
                      style={{
                        backgroundColor: swatch.hex,
                        borderColor:
                          hitFeedback.headshotColor === swatch.hex
                            ? '#ffffff'
                            : 'rgba(255,255,255,0.2)',
                        boxShadow:
                          hitFeedback.headshotColor === swatch.hex ? '0 0 0 1.5px #f59e0b' : 'none',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Body Hitmarker Preset Row */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-hud-mono text-[9px] uppercase text-stone-400">
                    Body Hitmarker Sound
                  </span>
                  <button
                    type="button"
                    data-testid="pause-btn-test-hitmarker-sfx"
                    onClick={() => onPreviewHitmarkerSound(hitFeedback.hitmarkerSound)}
                    className="px-2 py-0.5 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 font-hud-mono text-[9px] uppercase text-amber-300"
                  >
                    Test Hit
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {HITMARKER_SOUND_PRESETS.map((preset) => {
                    const selected =
                      hitFeedback.hitmarkerSoundEnabled && hitFeedback.hitmarkerSound === preset.id;
                    return (
                      <button
                        key={`pause-hit-${preset.id}`}
                        type="button"
                        data-testid={`pause-hitmarker-sfx-${preset.id}`}
                        aria-pressed={selected}
                        onClick={() => {
                          onChangeHitFeedback({
                            ...hitFeedback,
                            hitmarkerSoundEnabled: true,
                            hitmarkerSound: preset.id,
                          });
                          onPreviewHitmarkerSound(preset.id);
                        }}
                        className="py-1 px-1 text-[9px] font-display font-bold uppercase border truncate"
                        style={{
                          backgroundColor: selected
                            ? 'rgba(245, 158, 11, 0.92)'
                            : 'rgba(15, 23, 42, 0.85)',
                          borderColor: selected ? '#fde68a' : 'rgba(255, 255, 255, 0.14)',
                          color: selected ? '#0c0f14' : '#e2e8f0',
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Critical Headshot Chime Row */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-hud-mono text-[9px] uppercase text-stone-400">
                    Critical Headshot Chime
                  </span>
                  <button
                    type="button"
                    data-testid="pause-btn-test-headshot-sfx"
                    onClick={() => onPreviewHeadshotSound(hitFeedback.headshotSound)}
                    className="px-2 py-0.5 bg-red-500/20 hover:bg-red-500/35 border border-red-400/50 font-hud-mono text-[9px] uppercase text-red-200"
                  >
                    Test Chime
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {HEADSHOT_SOUND_PRESETS.map((preset) => {
                    const selected =
                      hitFeedback.headshotChimeEnabled && hitFeedback.headshotSound === preset.id;
                    return (
                      <button
                        key={`pause-sfx-${preset.id}`}
                        type="button"
                        data-testid={`pause-headshot-sfx-${preset.id}`}
                        aria-pressed={selected}
                        onClick={() => {
                          onChangeHitFeedback({
                            ...hitFeedback,
                            headshotChimeEnabled: preset.id !== 'silent',
                            headshotSound: preset.id,
                          });
                          onPreviewHeadshotSound(preset.id);
                        }}
                        className="py-1 px-1 text-[9px] font-display font-bold uppercase border truncate"
                        style={{
                          backgroundColor: selected
                            ? 'rgba(245, 158, 11, 0.92)'
                            : 'rgba(15, 23, 42, 0.85)',
                          borderColor: selected ? '#fde68a' : 'rgba(255, 255, 255, 0.14)',
                          color: selected ? '#0c0f14' : '#e2e8f0',
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block pt-1">
                <div className="flex items-center justify-between font-hud-mono text-[9px] uppercase text-stone-400 mb-1">
                  <span>Hit &amp; Chime Volume</span>
                  <span className="text-amber-300 font-bold">{hitAudioPct}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Pause Hit and Headshot Volume"
                  min={0.2}
                  max={1.5}
                  step={0.05}
                  value={hitFeedback.hitAudioVolume}
                  onChange={(e) =>
                    onChangeHitFeedback({
                      ...hitFeedback,
                      hitAudioVolume: Number(e.target.value),
                    })
                  }
                  className="w-full tactical-slider"
                />
              </label>

              {/* Compact OpenSF Crosshair Quick Switcher in Pause */}
              <div className="pt-1.5 border-t border-white/10 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-hud-mono text-[9px] uppercase text-sky-300 font-bold">
                    OpenSF Crosshair
                  </span>
                  <div className="flex items-center gap-1">
                    {CROSSHAIR_COLORS.map((swatch) => (
                      <button
                        key={`pause-xhair-${swatch.hex}`}
                        type="button"
                        aria-label={`Pause crosshair color ${swatch.label}`}
                        onClick={() =>
                          onChangeHitFeedback({ ...hitFeedback, crosshairColor: swatch.hex })
                        }
                        className="w-4 h-4 border"
                        style={{
                          backgroundColor: swatch.hex,
                          borderColor:
                            hitFeedback.crosshairColor === swatch.hex ? '#ffffff' : 'rgba(255,255,255,0.2)',
                        }}
                        title={swatch.label}
                      />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {CROSSHAIR_STYLE_PRESETS.map((preset) => {
                    const selected = hitFeedback.crosshairStyle === preset.id;
                    return (
                      <button
                        key={`pause-xhair-style-${preset.id}`}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          onChangeHitFeedback({ ...hitFeedback, crosshairStyle: preset.id })
                        }
                        className="py-1 px-1 text-[9px] font-display font-bold uppercase border truncate"
                        style={{
                          backgroundColor: selected
                            ? 'rgba(56, 189, 248, 0.92)'
                            : 'rgba(15, 23, 42, 0.85)',
                          borderColor: selected ? '#bae6fd' : 'rgba(255, 255, 255, 0.14)',
                          color: selected ? '#0c0f14' : '#e2e8f0',
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          </div>

          {(() => {
            const duelExitLocked = isDuelExitLocked({
              mode: hud.mode,
              roomType: hud.multiplayer.roomType,
              duelActive: hud.multiplayer.duel.active,
              duelPhase: hud.multiplayer.duel.phase,
            });
            if (duelExitLocked) {
              return (
                <div className="pt-2.5 mt-2.5 border-t border-white/10 shrink-0 space-y-1.5">
                  <button
                    type="button"
                    data-testid="btn-pause-resume"
                    onClick={onResume}
                    className="tactical-btn w-full min-h-[40px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold tracking-wider uppercase text-xs transition-colors"
                  >
                    Resume 1v1 Match
                  </button>
                  <div
                    data-testid="duel-lobby-locked-note"
                    className="text-center font-hud-mono text-[10px] uppercase tracking-wider text-amber-300/85"
                  >
                    First to {hud.multiplayer.duel.winTarget} Wins · Rematch &amp; Lobby unlock after match ends
                  </div>
                </div>
              );
            }
            return (
              <div className="grid grid-cols-3 gap-2 pt-2.5 mt-2.5 border-t border-white/10 shrink-0">
                <button
                  type="button"
                  data-testid="btn-pause-resume"
                  onClick={onResume}
                  className="tactical-btn min-h-[40px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold tracking-wider uppercase text-xs transition-colors"
                >
                  Resume
                </button>
                {hud.mode === 'multiplayer' && !hud.multiplayer.isOfflineBotMatch ? (
                  <button
                    type="button"
                    data-testid="btn-pause-leave-room"
                    onClick={onLeaveMultiplayer}
                    className="tactical-btn min-h-[40px] bg-red-900/80 hover:bg-red-800/90 text-red-100 font-display font-bold text-xs uppercase tracking-wider transition-colors"
                  >
                    Leave Room
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="btn-pause-restart"
                    onClick={onResetSession}
                    className="tactical-btn min-h-[40px] bg-stone-800/90 hover:bg-stone-700/90 text-stone-100 font-display font-bold text-xs uppercase tracking-wider transition-colors"
                  >
                    Restart
                  </button>
                )}
                <button
                  type="button"
                  data-testid="btn-pause-lobby"
                  onClick={hud.mode === 'multiplayer' ? onLeaveMultiplayer : onReturnTitle}
                  className="tactical-btn min-h-[40px] bg-stone-800/90 hover:bg-stone-700/90 text-stone-100 font-display font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  Lobby
                </button>
              </div>
            );
          })()}
        </div>
      </div>
    );
  }

  return null;
};
