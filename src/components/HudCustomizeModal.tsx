import React, { useRef, useState } from 'react';
import {
  DEFAULT_HUD_CONTROL_CONFIG,
  HUD_CONTROL_META,
  type HudControlConfig,
  type HudControlId,
  type HudLayoutSettings,
} from '../game/fpsRules';

interface HudCustomizeModalProps {
  open: boolean;
  mode: 'solo' | 'multiplayer';
  isOfflineBotMatch?: boolean;
  layout: HudLayoutSettings;
  touchEnabled: boolean;
  selectedControl: HudControlId | null;
  onSelectControl: (id: HudControlId | null) => void;
  onUpdateControl: (id: HudControlId, patch: Partial<HudControlConfig>) => void;
  onResetSingleControl: (id: HudControlId) => void;
  onChangeLayout: (next: HudLayoutSettings) => void;
  onResetLayout: () => void;
  onToggleTouch: () => void;
  onClose: () => void;
}

export const HudCustomizeModal: React.FC<HudCustomizeModalProps> = ({
  open,
  mode,
  isOfflineBotMatch = false,
  layout,
  touchEnabled,
  selectedControl,
  onSelectControl,
  onUpdateControl,
  onResetSingleControl,
  onChangeLayout,
  onResetLayout,
  onToggleTouch,
  onClose,
}) => {
  const [panelOffset, setPanelOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragPanelRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  if (!open) return null;

  const isOfflinePaused = mode === 'solo' || isOfflineBotMatch;
  const availableControls = HUD_CONTROL_META.filter((m) => touchEnabled || !m.touchOnly);
  const activeMeta = selectedControl
    ? HUD_CONTROL_META.find((m) => m.id === selectedControl) ?? null
    : null;
  const activeCfg: HudControlConfig =
    selectedControl && layout.controls?.[selectedControl]
      ? layout.controls[selectedControl]
      : DEFAULT_HUD_CONTROL_CONFIG;

  const nudgeSelected = (dx: number, dy: number) => {
    if (!selectedControl) return;
    onUpdateControl(selectedControl, {
      x: activeCfg.x + dx,
      y: activeCfg.y + dy,
    });
  };

  const handlePanelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    dragPanelRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: panelOffset.x,
      originY: panelOffset.y,
    };
  };

  const handlePanelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragPanelRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    setPanelOffset({
      x: Math.max(-260, Math.min(260, Math.round(d.originX + (e.clientX - d.startX)))),
      y: Math.max(-180, Math.min(180, Math.round(d.originY + (e.clientY - d.startY)))),
    });
  };

  const handlePanelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPanelRef.current?.pointerId === e.pointerId) {
      dragPanelRef.current = null;
    }
  };

  return (
    <div
      role="dialog"
      aria-label="HUD Controls Editor"
      data-testid="hud-editor-bar"
      className="tactical-panel fixed top-1/2 left-1/2 z-[60] w-[min(90vw,390px)] max-h-[90dvh] modal-scroll border p-3 text-stone-100 shadow-2xl pointer-events-auto"
      style={{
        backgroundColor: 'rgba(11, 15, 22, 0.96)',
        borderColor: selectedControl ? 'rgba(34, 211, 238, 0.72)' : 'rgba(245, 158, 11, 0.55)',
        transform: `translate(calc(-50% + ${panelOffset.x}px), calc(-50% + ${panelOffset.y}px))`,
      }}
    >
      <div
        className="absolute inset-x-0 top-0 h-[2px]"
        style={{
          background: selectedControl
            ? 'linear-gradient(90deg, #22d3ee 0%, #38bdf8 60%, transparent 100%)'
            : 'linear-gradient(90deg, #f59e0b 0%, #ef4444 60%, transparent 100%)',
        }}
      />

      {/* Draggable Header Bar + Offline Paused / Online Live Status Pill */}
      <div
        onPointerDown={handlePanelPointerDown}
        onPointerMove={handlePanelPointerMove}
        onPointerUp={handlePanelPointerUp}
        onPointerCancel={handlePanelPointerUp}
        className="flex items-start justify-between gap-2 mb-2.5 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h2 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-400">
              Custom HUD Editor
            </h2>
            <span
              data-testid="hud-edit-status-badge"
              className="px-1.5 py-0.5 font-hud-mono text-[9px] font-extrabold uppercase tracking-wider border"
              style={{
                backgroundColor: isOfflinePaused
                  ? 'rgba(245, 158, 11, 0.18)'
                  : 'rgba(16, 185, 129, 0.18)',
                borderColor: isOfflinePaused
                  ? 'rgba(251, 191, 36, 0.65)'
                  : 'rgba(52, 211, 153, 0.65)',
                color: isOfflinePaused ? '#fde047' : '#6ee7b7',
              }}
            >
              {isOfflinePaused ? 'Offline · Paused' : 'Online · Live'}
            </span>
          </div>
          <p className="text-[10px] text-stone-300 leading-tight mt-0.5">
            Tap or drag any single button (Fire, Aim, Jump...) to edit position, size &amp; opacity
          </p>
        </div>
        <button
          type="button"
          data-testid="btn-hud-done"
          onClick={onClose}
          className="tactical-btn min-h-[34px] px-3.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-extrabold text-[11px] uppercase tracking-wider shrink-0 transition-colors"
        >
          Save
        </button>
      </div>

      {/* Quick Button Selector Strip (All HUD or any Single Button) */}
      <div className="flex flex-wrap items-center gap-1 pb-2 mb-2.5 border-b border-white/10">
        <button
          type="button"
          data-testid="btn-select-ctrl-global"
          onClick={() => onSelectControl(null)}
          className="px-2 py-1 font-hud-mono text-[9px] font-extrabold uppercase tracking-wider border shrink-0 transition-colors"
          style={{
            backgroundColor: selectedControl === null ? '#f59e0b' : 'rgba(255,255,255,0.05)',
            borderColor: selectedControl === null ? '#fef08a' : 'rgba(255,255,255,0.16)',
            color: selectedControl === null ? '#0c0f14' : '#cbd5e1',
          }}
        >
          All HUD
        </button>
        {availableControls.map((ctrl) => {
          const active = selectedControl === ctrl.id;
          return (
            <button
              key={ctrl.id}
              type="button"
              data-testid={`btn-select-ctrl-${ctrl.id}`}
              onClick={() => onSelectControl(ctrl.id)}
              className="px-2 py-1 font-hud-mono text-[9px] font-extrabold uppercase tracking-wider border shrink-0 transition-colors"
              style={{
                backgroundColor: active ? '#06b6d4' : 'rgba(255,255,255,0.05)',
                borderColor: active ? '#cffafe' : 'rgba(255,255,255,0.16)',
                color: active ? '#041217' : '#e2e8f0',
              }}
            >
              {ctrl.shortLabel}
            </button>
          );
        })}
      </div>

      {/* SINGLE-BUTTON INSPECTOR (when Fire, Aim, Joystick, Medkit, etc. is selected) */}
      {selectedControl && activeMeta ? (
        <div data-testid="hud-single-button-panel" className="space-y-2.5 mb-2.5">
          <div className="flex items-center justify-between gap-2 px-2 py-1 bg-cyan-950/45 border border-cyan-400/45">
            <span
              data-testid="hud-selected-button-label"
              className="font-display text-xs font-extrabold uppercase tracking-wider text-cyan-200"
            >
              Editing: {activeMeta.label}
            </span>
            <span
              data-testid="hud-selected-button-coords"
              className="font-hud-mono text-[10px] text-cyan-300"
            >
              X:{activeCfg.x} · Y:{activeCfg.y}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <div className="flex items-center justify-between text-[11px] text-stone-200 mb-1">
                <span>Button Size</span>
                <span data-testid="val-single-scale" className="font-hud-mono text-cyan-300 font-bold">
                  {Math.round(activeCfg.scale * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label={`${activeMeta.label} Size`}
                data-testid="slider-single-scale"
                min={0.55}
                max={1.85}
                step={0.05}
                value={activeCfg.scale}
                onChange={(e) =>
                  onUpdateControl(selectedControl, { scale: Number(e.target.value) })
                }
                className="tactical-slider w-full"
              />
            </label>

            <label className="block">
              <div className="flex items-center justify-between text-[11px] text-stone-200 mb-1">
                <span>Opacity</span>
                <span data-testid="val-single-opacity" className="font-hud-mono text-cyan-300 font-bold">
                  {Math.round(activeCfg.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label={`${activeMeta.label} Opacity`}
                data-testid="slider-single-opacity"
                min={0.25}
                max={1}
                step={0.05}
                value={activeCfg.opacity}
                onChange={(e) =>
                  onUpdateControl(selectedControl, { opacity: Number(e.target.value) })
                }
                className="tactical-slider w-full"
              />
            </label>
          </div>

          {/* Precision Position Nudge Controls + Reset Single Button */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Move button left"
                data-testid="btn-nudge-left"
                onClick={() => nudgeSelected(-10, 0)}
                className="w-8 h-7 border border-white/20 bg-white/5 hover:border-cyan-400 font-hud-mono text-xs font-bold text-white"
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Move button up"
                data-testid="btn-nudge-up"
                onClick={() => nudgeSelected(0, -10)}
                className="w-8 h-7 border border-white/20 bg-white/5 hover:border-cyan-400 font-hud-mono text-xs font-bold text-white"
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="Move button down"
                data-testid="btn-nudge-down"
                onClick={() => nudgeSelected(0, 10)}
                className="w-8 h-7 border border-white/20 bg-white/5 hover:border-cyan-400 font-hud-mono text-xs font-bold text-white"
              >
                ↓
              </button>
              <button
                type="button"
                aria-label="Move button right"
                data-testid="btn-nudge-right"
                onClick={() => nudgeSelected(10, 0)}
                className="w-8 h-7 border border-white/20 bg-white/5 hover:border-cyan-400 font-hud-mono text-xs font-bold text-white"
              >
                →
              </button>
            </div>

            <button
              type="button"
              data-testid="btn-reset-single-control"
              onClick={() => onResetSingleControl(selectedControl)}
              className="px-2.5 py-1 border border-cyan-400/50 bg-cyan-950/40 hover:bg-cyan-900/50 font-hud-mono text-[10px] font-bold uppercase text-cyan-200"
            >
              Reset {activeMeta.shortLabel}
            </button>
          </div>
        </div>
      ) : (
        /* GLOBAL HUD SLIDERS */
        <div className="grid grid-cols-2 gap-2.5 mb-2.5">
          <label className="block">
            <div className="flex items-center justify-between text-[11px] text-stone-300 mb-1">
              <span>Global Opacity</span>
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
              <span>Global Size</span>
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
      )}

      {/* Bottom Action Toggles */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="btn-hud-minimal"
          aria-pressed={layout.minimalMode}
          onClick={() =>
            onChangeLayout({ ...layout, minimalMode: !layout.minimalMode })
          }
          className="tactical-btn min-h-[32px] px-2 border text-[10px] font-display font-bold uppercase tracking-wide transition-colors"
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
          className="tactical-btn min-h-[32px] px-2 border text-[10px] font-display font-bold uppercase tracking-wide transition-colors"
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
          className="tactical-btn min-h-[32px] px-2 border text-[10px] font-display font-bold uppercase tracking-wide transition-colors"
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
          className="tactical-btn min-h-[32px] px-2 border border-white/18 bg-white/5 hover:bg-white/12 text-stone-100 text-[10px] font-display font-bold uppercase tracking-wide transition-colors"
        >
          Reset All
        </button>
      </div>
    </div>
  );
};
