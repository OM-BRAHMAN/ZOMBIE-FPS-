import React from 'react';
import type { HudLayoutSettings } from '../game/fpsRules';

interface HudCustomizeModalProps {
  open: boolean;
  layout: HudLayoutSettings;
  touchEnabled: boolean;
  onChangeLayout: (next: HudLayoutSettings) => void;
  onResetLayout: () => void;
  onToggleTouch: () => void;
  onClose: () => void;
}

export const HudCustomizeModal: React.FC<HudCustomizeModalProps> = ({
  open,
  layout,
  touchEnabled,
  onChangeLayout,
  onResetLayout,
  onToggleTouch,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="HUD Controls Editor"
      data-testid="hud-editor-bar"
      className="tactical-panel fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 mt-2 z-[60] w-[min(86vw,344px)] border p-3 text-stone-100 shadow-2xl pointer-events-auto"
      style={{
        backgroundColor: 'rgba(12, 15, 21, 0.96)',
        borderColor: 'rgba(245, 158, 11, 0.5)',
      }}
    >
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-500/80 via-red-500/60 to-transparent" />

      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="min-w-0">
          <div className="font-hud-mono text-[9px] uppercase tracking-[0.2em] text-stone-400">
            DEADLY WORLD
          </div>
          <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-400">
            HUD Controls Editor
          </h2>
          <p className="text-[10px] text-stone-300 leading-tight">
            Drag highlighted blocks to reposition
          </p>
        </div>
        <button
          type="button"
          data-testid="btn-hud-done"
          onClick={onClose}
          className="tactical-btn min-h-[34px] px-3.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold text-[11px] uppercase tracking-wider shrink-0 transition-colors"
        >
          Done
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 mb-2.5">
        <label className="block">
          <div className="flex items-center justify-between text-[11px] text-stone-300 mb-1">
            <span>Opacity</span>
            <span className="font-hud-mono text-amber-300">{Math.round(layout.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            aria-label="HUD Opacity"
            data-testid="slider-hud-opacity"
            min={0.35}
            max={1}
            step={0.05}
            value={layout.opacity}
            onChange={(e) =>
              onChangeLayout({ ...layout, opacity: Number(e.target.value) })
            }
            className="tactical-slider w-full"
          />
        </label>

        <label className="block">
          <div className="flex items-center justify-between text-[11px] text-stone-300 mb-1">
            <span>Size</span>
            <span className="font-hud-mono text-amber-300">{Math.round(layout.controlScale * 100)}%</span>
          </div>
          <input
            type="range"
            aria-label="Control Size"
            data-testid="slider-hud-scale"
            min={0.78}
            max={1.25}
            step={0.02}
            value={layout.controlScale}
            onChange={(e) =>
              onChangeLayout({ ...layout, controlScale: Number(e.target.value) })
            }
            className="tactical-slider w-full"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="btn-hud-minimal"
          aria-pressed={layout.minimalMode}
          onClick={() =>
            onChangeLayout({ ...layout, minimalMode: !layout.minimalMode })
          }
          className="tactical-btn min-h-[34px] px-2 border text-[11px] font-display font-bold uppercase tracking-wide transition-colors"
          style={{
            backgroundColor: layout.minimalMode ? '#f59e0b' : 'rgba(255,255,255,0.06)',
            borderColor: layout.minimalMode ? '#fde68a' : 'rgba(255,255,255,0.18)',
            color: layout.minimalMode ? '#0c0f14' : '#f4f4f5',
          }}
        >
          Minimal: {layout.minimalMode ? 'On' : 'Off'}
        </button>

        <button
          type="button"
          data-testid="btn-hud-visibility"
          aria-pressed={layout.visible}
          onClick={() => onChangeLayout({ ...layout, visible: !layout.visible })}
          className="tactical-btn min-h-[34px] px-2 border text-[11px] font-display font-bold uppercase tracking-wide transition-colors"
          style={{
            backgroundColor: layout.visible ? 'rgba(255,255,255,0.08)' : 'rgba(185,28,28,0.45)',
            borderColor: layout.visible ? 'rgba(255,255,255,0.18)' : 'rgba(248,113,113,0.6)',
            color: '#f4f4f5',
          }}
        >
          HUD: {layout.visible ? 'Visible' : 'Hidden'}
        </button>

        <button
          type="button"
          onClick={onToggleTouch}
          className="tactical-btn min-h-[34px] px-2 border text-[11px] font-display font-bold uppercase tracking-wide transition-colors"
          style={{
            backgroundColor: touchEnabled ? 'rgba(245,158,11,0.22)' : 'rgba(255,255,255,0.06)',
            borderColor: touchEnabled ? 'rgba(245,158,11,0.65)' : 'rgba(255,255,255,0.18)',
            color: '#f4f4f5',
          }}
        >
          Mode: {touchEnabled ? 'Mobile' : 'PC'}
        </button>

        <button
          type="button"
          data-testid="btn-hud-reset"
          onClick={onResetLayout}
          className="tactical-btn min-h-[34px] px-2 border border-white/18 bg-white/5 hover:bg-white/12 text-stone-100 text-[11px] font-display font-bold uppercase tracking-wide transition-colors"
        >
          Reset Layout
        </button>
      </div>
    </div>
  );
};
