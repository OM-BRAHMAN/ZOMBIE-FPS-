import React, { useEffect, useRef, useState } from 'react';
import {
  claimJoystickPointer,
  claimLookPointer,
  computeJoystickInput,
  createMultiTouchState,
  DEFAULT_HUD_CONTROL_CONFIG,
  moveFirePointer,
  pressFirePointer,
  pressJumpPointer,
  releaseFirePointer,
  releaseJoystickPointer,
  releaseJumpPointer,
  releaseLookPointer,
  resetMultiTouchState,
  shouldAcceptInstantTap,
  type HudControlConfig,
  type HudControlId,
  type HudLayoutSettings,
} from '../game/fpsRules';
import type { TouchInputBridge } from '../game/fpsEngine';

interface MobileControlsOverlayProps {
  visible: boolean;
  touchBridge: TouchInputBridge;
  isAds: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  isReloading: boolean;
  hudLayout: HudLayoutSettings;
  editingHud: boolean;
  selectedControl: HudControlId | null;
  onSelectControl: (id: HudControlId) => void;
  onUpdateControl: (id: HudControlId, patch: Partial<HudControlConfig>) => void;
  onSyncHud: () => void;
}

const JOY_RADIUS = 48;

/**
 * Iconic BGMI-style angled cartridge bullet silhouette for left & right Fire buttons.
 */
const BulletFireIcon: React.FC<{ className?: string; accented?: boolean }> = ({
  className = 'w-8 h-8',
  accented = false,
}) => (
  <svg
    viewBox="0 0 36 36"
    className={className}
    fill="none"
    aria-hidden="true"
  >
    <g transform="rotate(-45 18 18)">
      <path
        d="M15 4.5 C15 2.5, 21 2.5, 21 4.5 L21.5 11.5 L14.5 11.5 Z"
        fill={accented ? '#facc15' : '#e2e8f0'}
      />
      <rect
        x="14"
        y="12.5"
        width="8"
        height="15.5"
        rx="0.8"
        fill={accented ? '#ffffff' : 'rgba(255,255,255,0.92)'}
      />
      <rect x="13.2" y="29" width="9.6" height="2.6" rx="0.8" fill={accented ? '#facc15' : '#cbd5e1'} />
    </g>
  </svg>
);

export const MobileControlsOverlay: React.FC<MobileControlsOverlayProps> = ({
  visible,
  touchBridge,
  isAds,
  isCrouching,
  isSprinting,
  isReloading,
  hudLayout,
  editingHud,
  selectedControl,
  onSelectControl,
  onUpdateControl,
  onSyncHud,
}) => {
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const mtRef = useRef(createMultiTouchState());
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragControlRef = useRef<{
    id: HudControlId;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [autoSprintLit, setAutoSprintLit] = useState(false);
  const [firePressed, setFirePressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);

  // Reset transient inputs when controls hide or enter HUD edit mode
  useEffect(() => {
    if (!visible || editingHud) {
      resetMultiTouchState(mtRef.current);
      touchBridge.moveX = 0;
      touchBridge.moveY = 0;
      touchBridge.autoSprint = false;
      touchBridge.fireHeld = false;
      touchBridge.fireQueued = false;
      touchBridge.jumpHeld = false;
      setKnobOffset({ x: 0, y: 0 });
      setJoyActive(false);
      setAutoSprintLit(false);
      setFirePressed(false);
      setJumpPressed(false);
    }
  }, [visible, editingHud, touchBridge]);

  if (!visible) return null;

  const getControlCfg = (id: HudControlId): HudControlConfig =>
    hudLayout.controls?.[id] ?? DEFAULT_HUD_CONTROL_CONFIG;

  const safeCapture = (el: HTMLElement, pointerId: number) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Synthetic pointer events or unsupported environments
    }
  };

  // Individual single-button drag & selection handlers during HUD Edit Mode
  const startSingleDrag = (id: HudControlId, e: React.PointerEvent<HTMLDivElement>) => {
    if (!editingHud) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectControl(id);
    safeCapture(e.currentTarget, e.pointerId);
    const cfg = getControlCfg(id);
    dragControlRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: cfg.x,
      originY: cfg.y,
    };
  };

  const moveSingleDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragControlRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const invScale = 1 / Math.max(0.5, hudLayout.controlScale);
    onUpdateControl(d.id, {
      x: Math.round(d.originX + (e.clientX - d.startX) * invScale),
      y: Math.round(d.originY + (e.clientY - d.startY) * invScale),
    });
  };

  const endSingleDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragControlRef.current?.pointerId === e.pointerId) {
      dragControlRef.current = null;
    }
  };

  const renderEditableSlot = (
    id: HudControlId,
    shortLabel: string,
    children: React.ReactNode,
  ) => {
    const cfg = getControlCfg(id);
    const isSelected = editingHud && selectedControl === id;
    return (
      <div
        data-testid={`hud-ctrl-${id}`}
        data-hud-selected={isSelected ? 'true' : 'false'}
        onPointerDown={(e) => startSingleDrag(id, e)}
        onPointerMove={moveSingleDrag}
        onPointerUp={endSingleDrag}
        onPointerCancel={endSingleDrag}
        className={`relative inline-flex items-center justify-center ${
          editingHud
            ? 'pointer-events-auto cursor-grab active:cursor-grabbing rounded-full'
            : 'pointer-events-none'
        }`}
        style={{
          transform: `translate3d(${cfg.x}px, ${cfg.y}px, 0) scale(${cfg.scale})`,
          opacity: cfg.opacity,
          zIndex: isSelected ? 40 : editingHud ? 30 : undefined,
        }}
      >
        {children}
        {editingHud && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 rounded-full transition-colors"
              style={{
                border: isSelected
                  ? '2.5px solid #22d3ee'
                  : '1.5px dashed rgba(250, 204, 21, 0.85)',
                boxShadow: isSelected
                  ? '0 0 18px rgba(34, 211, 238, 0.72), inset 0 0 10px rgba(34, 211, 238, 0.25)'
                  : 'none',
                backgroundColor: isSelected ? 'rgba(34, 211, 238, 0.12)' : 'rgba(0, 0, 0, 0.18)',
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 px-1.5 py-0.5 font-hud-mono text-[8px] font-extrabold uppercase tracking-wider whitespace-nowrap border shadow"
              style={{
                backgroundColor: isSelected ? '#06b6d4' : 'rgba(12, 16, 22, 0.9)',
                borderColor: isSelected ? '#cffafe' : 'rgba(250, 204, 21, 0.7)',
                color: isSelected ? '#041217' : '#fde047',
              }}
            >
              {shortLabel}
            </span>
          </>
        )}
      </div>
    );
  };

  const joyCombinedScale = hudLayout.controlScale * getControlCfg('joystick').scale;

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const dx = clientX - joyCenter.current.x;
    const dy = clientY - joyCenter.current.y;
    const out = computeJoystickInput(dx, dy, JOY_RADIUS * joyCombinedScale, 0.14, 0.85);
    touchBridge.moveX = out.x;
    touchBridge.moveY = out.y;
    touchBridge.autoSprint = out.autoSprint;
    setKnobOffset({ x: out.knobX / joyCombinedScale, y: out.knobY / joyCombinedScale });
    setAutoSprintLit(out.autoSprint);
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editingHud) return;
    e.stopPropagation();
    e.preventDefault();
    if (!claimJoystickPointer(mtRef.current, e.pointerId)) return;
    safeCapture(e.currentTarget, e.pointerId);
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (rect) {
      joyCenter.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    } else {
      joyCenter.current = { x: e.clientX, y: e.clientY };
    }
    setJoyActive(true);
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editingHud || e.pointerId !== mtRef.current.joyPointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!releaseJoystickPointer(mtRef.current, e.pointerId)) return;
    e.stopPropagation();
    touchBridge.moveX = 0;
    touchBridge.moveY = 0;
    touchBridge.autoSprint = false;
    setKnobOffset({ x: 0, y: 0 });
    setJoyActive(false);
    setAutoSprintLit(false);
  };

  const handleLookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editingHud) return;
    e.preventDefault();
    if (!claimLookPointer(mtRef.current, e.pointerId)) return;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    safeCapture(e.currentTarget, e.pointerId);
  };

  const handleLookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editingHud || e.pointerId !== mtRef.current.lookPointerId) return;
    e.preventDefault();
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    touchBridge.lookDeltaX += dx;
    touchBridge.lookDeltaY += dy;
  };

  const handleLookPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    releaseLookPointer(mtRef.current, e.pointerId);
  };

  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (editingHud) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.blur();
    safeCapture(e.currentTarget, e.pointerId);
    pressFirePointer(mtRef.current, e.pointerId, e.clientX, e.clientY);
    touchBridge.fireHeld = true;
    touchBridge.fireQueued = true;
    setFirePressed(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (editingHud) return;
    const delta = moveFirePointer(mtRef.current, e.pointerId, e.clientX, e.clientY);
    if (!delta) return;
    e.stopPropagation();
    e.preventDefault();
    touchBridge.lookDeltaX += delta.dx;
    touchBridge.lookDeltaY += delta.dy;
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const stillHeld = releaseFirePointer(mtRef.current, e.pointerId);
    touchBridge.fireHeld = stillHeld;
    setFirePressed(stillHeld);
  };

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (editingHud) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.blur();
    safeCapture(e.currentTarget, e.pointerId);
    pressJumpPointer(mtRef.current, e.pointerId);
    touchBridge.jumpHeld = true;
    touchBridge.jumpQueued = true;
    setJumpPressed(true);
  };

  const handleJumpUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const stillHeld = releaseJumpPointer(mtRef.current, e.pointerId);
    touchBridge.jumpHeld = stillHeld;
    setJumpPressed(stillHeld);
  };

  const runInstantAction = (
    actionKey: string,
    fn: () => void,
    e: React.SyntheticEvent<HTMLButtonElement>,
    isPointerDown: boolean,
  ) => {
    if (editingHud) return;
    e.stopPropagation();
    if (isPointerDown) {
      e.preventDefault();
    }
    e.currentTarget.blur();
    if (!shouldAcceptInstantTap(mtRef.current, actionKey, performance.now(), 60)) {
      return;
    }
    fn();
    onSyncHud();
  };

  const toggleAds = (e: React.SyntheticEvent<HTMLButtonElement>, isPointerDown: boolean) =>
    runInstantAction(
      'ads',
      () => {
        touchBridge.adsActive = !touchBridge.adsActive;
      },
      e,
      isPointerDown,
    );

  const toggleCrouch = (e: React.SyntheticEvent<HTMLButtonElement>, isPointerDown: boolean) =>
    runInstantAction(
      'crouch',
      () => {
        touchBridge.crouch = !touchBridge.crouch;
      },
      e,
      isPointerDown,
    );

  const toggleSprint = (e: React.SyntheticEvent<HTMLButtonElement>, isPointerDown: boolean) =>
    runInstantAction(
      'sprint',
      () => {
        touchBridge.sprint = !touchBridge.sprint;
      },
      e,
      isPointerDown,
    );

  const triggerReload = (e: React.SyntheticEvent<HTMLButtonElement>, isPointerDown: boolean) =>
    runInstantAction(
      'reload',
      () => {
        touchBridge.reloadQueued = true;
      },
      e,
      isPointerDown,
    );

  return (
    <div
      className={`fixed inset-0 pointer-events-none select-none touch-none ${
        editingHud ? 'z-40' : 'z-20'
      }`}
      data-testid="mobile-controls-overlay"
      style={{ opacity: hudLayout.opacity }}
    >
      {/* Right-half touch-drag look pad (disabled during HUD Edit Mode) */}
      {!editingHud && (
        <div
          aria-label="Look touch pad"
          data-testid="touch-look-pad"
          onPointerDown={handleLookPointerDown}
          onPointerMove={handleLookPointerMove}
          onPointerUp={handleLookPointerUp}
          onPointerCancel={handleLookPointerUp}
          onLostPointerCapture={handleLookPointerUp}
          className="fixed top-20 right-0 bottom-0 left-[36%] pointer-events-auto touch-none"
        />
      )}

      {/* LEFT THUMB ZONE: Independently Editable Left Fire + Joystick + Sprint Lock */}
      <div
        className="fixed left-3.5 bottom-3 lg:left-7 lg:bottom-5 flex flex-col items-start gap-2.5 pointer-events-none"
        style={{
          transform: `translate3d(${hudLayout.offsets.joystick.x}px, ${hudLayout.offsets.joystick.y}px, 0) scale(${hudLayout.controlScale})`,
          transformOrigin: 'bottom left',
        }}
      >
        {renderEditableSlot(
          'fire_left',
          'L-FIRE',
          <button
            type="button"
            tabIndex={-1}
            aria-label="Left fire button"
            data-testid="btn-fire-left"
            onPointerDown={handleFireDown}
            onPointerMove={handleFireMove}
            onPointerUp={handleFireUp}
            onPointerCancel={handleFireUp}
            onLostPointerCapture={handleFireUp}
            className={`${
              editingHud ? 'pointer-events-none' : 'pointer-events-auto'
            } touch-none w-[54px] h-[54px] lg:w-[60px] lg:h-[60px] rounded-full flex items-center justify-center transition-transform duration-75`}
            style={{
              transform: firePressed ? 'scale(0.92)' : 'scale(1)',
              backgroundColor: firePressed ? 'rgba(250, 204, 21, 0.32)' : 'rgba(14, 18, 24, 0.36)',
              border: firePressed
                ? '2px solid rgba(250, 204, 21, 0.95)'
                : '1.5px solid rgba(255, 255, 255, 0.56)',
              boxShadow: 'inset 0 0 0 2px rgba(255, 255, 255, 0.1)',
            }}
          >
            <BulletFireIcon className="w-7 h-7 lg:w-8 lg:h-8" accented={firePressed} />
          </button>,
        )}

        <div className="flex items-end gap-2 pointer-events-none">
          {renderEditableSlot(
            'joystick',
            'JOY',
            <div
              ref={joyBaseRef}
              role="application"
              aria-label="Movement joystick"
              data-testid="virtual-joystick"
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerUp}
              onPointerCancel={handleJoyPointerUp}
              onLostPointerCapture={handleJoyPointerUp}
              className={`relative w-[112px] h-[112px] lg:w-[126px] lg:h-[126px] rounded-full ${
                editingHud ? 'pointer-events-none' : 'pointer-events-auto'
              } touch-none flex items-center justify-center transition-colors`}
              style={{
                backgroundColor: joyActive ? 'rgba(14, 18, 24, 0.44)' : 'rgba(14, 18, 24, 0.28)',
                border: autoSprintLit
                  ? '1.5px solid rgba(250, 204, 21, 0.9)'
                  : joyActive
                    ? '1.5px solid rgba(255, 255, 255, 0.52)'
                    : '1.5px solid rgba(255, 255, 255, 0.28)',
              }}
            >
              <svg
                viewBox="0 0 100 100"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="26"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="1"
                />
                <polygon points="50,11 47,17 53,17" fill={autoSprintLit ? '#facc15' : 'rgba(255,255,255,0.45)'} />
                <polygon points="50,89 47,83 53,83" fill="rgba(255,255,255,0.35)" />
                <polygon points="11,50 17,47 17,53" fill="rgba(255,255,255,0.35)" />
                <polygon points="89,50 83,47 83,53" fill="rgba(255,255,255,0.35)" />
              </svg>

              <div
                data-testid="joystick-knob"
                className="w-11 h-11 rounded-full pointer-events-none"
                style={{
                  transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
                  backgroundColor: autoSprintLit
                    ? 'rgba(250, 204, 21, 0.85)'
                    : 'rgba(255, 255, 255, 0.32)',
                  border: autoSprintLit
                    ? '2px solid #fef08a'
                    : '1.5px solid rgba(255, 255, 255, 0.72)',
                }}
              />
            </div>,
          )}

          {renderEditableSlot(
            'sprint',
            'SPRINT',
            <button
              type="button"
              tabIndex={-1}
              aria-label="Toggle sprint"
              aria-pressed={isSprinting}
              data-testid="btn-sprint"
              onPointerDown={(e) => toggleSprint(e, true)}
              onClick={(e) => toggleSprint(e, false)}
              className={`${
                editingHud ? 'pointer-events-none' : 'pointer-events-auto'
              } touch-none w-[44px] h-[44px] rounded-full flex items-center justify-center transition-transform duration-75 active:scale-95`}
              style={{
                backgroundColor: isSprinting ? 'rgba(250, 204, 21, 0.85)' : 'rgba(14, 18, 24, 0.4)',
                border: isSprinting
                  ? '1.5px solid #fef08a'
                  : '1.5px solid rgba(255, 255, 255, 0.42)',
                color: isSprinting ? '#0c0f14' : '#ffffff',
              }}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M13 5l7 7-7 7M5 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>,
          )}
        </div>
      </div>

      {/* RIGHT THUMB ZONE: Independently Editable Aim, Right Fire, Jump, Reload & Crouch */}
      <div
        className="fixed right-3.5 bottom-3 lg:right-6 lg:bottom-5 flex flex-col items-end gap-2 pointer-events-none"
        style={{
          transform: `translate3d(${hudLayout.offsets.actions.x}px, ${hudLayout.offsets.actions.y}px, 0) scale(${hudLayout.controlScale})`,
          transformOrigin: 'bottom right',
        }}
      >
        {renderEditableSlot(
          'ads',
          'AIM',
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle aim down sights"
            aria-pressed={isAds}
            data-testid="btn-ads"
            onPointerDown={(e) => toggleAds(e, true)}
            onClick={(e) => toggleAds(e, false)}
            className={`${
              editingHud ? 'pointer-events-none' : 'pointer-events-auto'
            } touch-none w-[48px] h-[48px] lg:w-[54px] lg:h-[54px] rounded-full flex items-center justify-center transition-transform duration-75 active:scale-95`}
            style={{
              backgroundColor: isAds ? 'rgba(250, 204, 21, 0.88)' : 'rgba(14, 18, 24, 0.42)',
              border: isAds
                ? '1.5px solid #fef08a'
                : '1.5px solid rgba(255, 255, 255, 0.48)',
              color: isAds ? '#0c0f14' : '#ffffff',
            }}
          >
            <svg
              viewBox="0 0 28 28"
              className="w-6 h-6 lg:w-7 lg:h-7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <circle cx="14" cy="14" r="8.5" />
              <circle cx="14" cy="14" r="2.2" fill="currentColor" />
              <path d="M14 2.5v4.5M14 21v4.5M2.5 14H7M21 14h4.5" strokeLinecap="round" />
            </svg>
          </button>,
        )}

        <div className="flex items-center gap-2.5 lg:gap-3 pointer-events-none">
          {renderEditableSlot(
            'fire_right',
            'R-FIRE',
            <button
              type="button"
              tabIndex={-1}
              aria-label="Fire weapon"
              data-testid="btn-fire"
              onPointerDown={handleFireDown}
              onPointerMove={handleFireMove}
              onPointerUp={handleFireUp}
              onPointerCancel={handleFireUp}
              onLostPointerCapture={handleFireUp}
              className={`${
                editingHud ? 'pointer-events-none' : 'pointer-events-auto'
              } touch-none w-[68px] h-[68px] lg:w-[76px] lg:h-[76px] rounded-full flex items-center justify-center shadow-xl transition-transform duration-75`}
              style={{
                transform: firePressed ? 'scale(0.92)' : 'scale(1)',
                backgroundColor: firePressed
                  ? 'rgba(250, 204, 21, 0.36)'
                  : 'rgba(14, 18, 24, 0.48)',
                border: firePressed
                  ? '2px solid #facc15'
                  : '2px solid rgba(255, 255, 255, 0.72)',
                boxShadow:
                  'inset 0 0 0 3px rgba(255, 255, 255, 0.12), 0 6px 18px rgba(0, 0, 0, 0.42)',
              }}
            >
              <BulletFireIcon className="w-9 h-9 lg:w-10 lg:h-10" accented />
            </button>,
          )}

          {renderEditableSlot(
            'jump',
            'JUMP',
            <button
              type="button"
              tabIndex={-1}
              aria-label="Jump"
              data-testid="btn-jump"
              onPointerDown={handleJumpDown}
              onPointerUp={handleJumpUp}
              onPointerCancel={handleJumpUp}
              onLostPointerCapture={handleJumpUp}
              className={`${
                editingHud ? 'pointer-events-none' : 'pointer-events-auto'
              } touch-none w-[48px] h-[48px] lg:w-[54px] lg:h-[54px] rounded-full flex items-center justify-center transition-transform duration-75 active:scale-95`}
              style={{
                backgroundColor: jumpPressed
                  ? 'rgba(255, 255, 255, 0.88)'
                  : 'rgba(14, 18, 24, 0.42)',
                border: '1.5px solid rgba(255, 255, 255, 0.48)',
                color: jumpPressed ? '#0c0f14' : '#ffffff',
              }}
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
                <path d="M5 6.5L8 3.5l3 3H9v2H7v-2H5z" opacity="0.85" />
                <circle cx="15" cy="6" r="2" />
                <path d="M13.2 9l-3.4 2.5-2.6-.5-.4 1.8 3.7.7 1.8-1.2 1.2 1.7-3 4.3 1.6 1.1 3.7-5.3-1-2.2 2.2-1.1 2.2 1.6 1-1.5-3.1-2.3-2.5 1-1.4-1.6z" />
              </svg>
            </button>,
          )}
        </div>

        <div className="flex items-center gap-2.5 pointer-events-none">
          {renderEditableSlot(
            'reload',
            'RELOAD',
            <button
              type="button"
              tabIndex={-1}
              aria-label="Reload weapon"
              data-testid="btn-reload"
              onPointerDown={(e) => triggerReload(e, true)}
              onClick={(e) => triggerReload(e, false)}
              className={`${
                editingHud ? 'pointer-events-none' : 'pointer-events-auto'
              } touch-none w-[46px] h-[46px] lg:w-[50px] lg:h-[50px] rounded-full flex items-center justify-center transition-transform duration-75 active:scale-95`}
              style={{
                backgroundColor: isReloading
                  ? 'rgba(250, 204, 21, 0.88)'
                  : 'rgba(14, 18, 24, 0.42)',
                border: isReloading
                  ? '1.5px solid #fef08a'
                  : '1.5px solid rgba(255, 255, 255, 0.48)',
                color: isReloading ? '#0c0f14' : '#ffffff',
              }}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" strokeLinecap="round" />
                <path d="M19.5 4.5v4.2h-4.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M10 9.5l4 5M12.5 8.5l3 3.8" strokeWidth="2.1" strokeLinecap="round" />
              </svg>
            </button>,
          )}

          {renderEditableSlot(
            'crouch',
            'CROUCH',
            <button
              type="button"
              tabIndex={-1}
              aria-label="Toggle crouch"
              aria-pressed={isCrouching}
              data-testid="btn-crouch"
              onPointerDown={(e) => toggleCrouch(e, true)}
              onClick={(e) => toggleCrouch(e, false)}
              className={`${
                editingHud ? 'pointer-events-none' : 'pointer-events-auto'
              } touch-none w-[46px] h-[46px] lg:w-[50px] lg:h-[50px] rounded-full flex items-center justify-center transition-transform duration-75 active:scale-95`}
              style={{
                backgroundColor: isCrouching
                  ? 'rgba(250, 204, 21, 0.88)'
                  : 'rgba(14, 18, 24, 0.42)',
                border: isCrouching
                  ? '1.5px solid #fef08a'
                  : '1.5px solid rgba(255, 255, 255, 0.48)',
                color: isCrouching ? '#0c0f14' : '#ffffff',
              }}
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
                <circle cx="13" cy="6.8" r="2.1" />
                <rect x="4" y="10.4" width="8.5" height="1.7" rx="0.6" />
                <path d="M11 10.2h4.2l1.6 4.4 2.9 1.6-.9 1.7-3.7-2-1.1-2.2-1.9 2.2 1.8 2.9h-2.5l-2.3-3.5 2.4-2.8-.5-2.3z" />
                <rect x="5" y="19.2" width="14" height="1.3" rx="0.6" opacity="0.55" />
              </svg>
            </button>,
          )}
        </div>
      </div>
    </div>
  );
};
