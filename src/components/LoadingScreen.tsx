import React, { useEffect, useState } from 'react';
import loadingSplashImg from '../assets/images/bgmi_loading_splash_1796661141457.jpg';

interface LoadingScreenProps {
  visible: boolean;
  onComplete: () => void;
}

const LOADING_STAGES = [
  { at: 0, label: 'Checking Arena Resources...' },
  { at: 22, label: 'Loading TDM Warehouse Map & PBR Lighting...' },
  { at: 50, label: 'Equipping Armory, Frag Grenades & Medkits...' },
  { at: 76, label: 'Connecting Multiplayer Matchmaking Server...' },
  { at: 96, label: 'Entering Battleground Lobby...' },
];

const LOADING_TIPS = [
  'Headshots deal 2x damage — aim for the visor in TDM and Zombie Waves.',
  'Bounce Frag Grenades (G) off warehouse walls to flush out cover.',
  'Use Medkit (Q) behind crates to restore +60 HP over a 3-second channel.',
  'Share your Room Code from Online Multiplayer to battle friends from Delhi to Mumbai.',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ visible, onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let rafId = 0;
    const durationMs = 2600;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - start);
      const t = Math.max(0, Math.min(1, elapsed / durationMs));
      // Smooth staged loading feel like BGMI
      const eased = t < 0.72 ? (t / 0.72) * 0.84 : 0.84 + ((t - 0.72) / 0.28) * 0.16;
      const pct = Math.max(0, Math.min(100, Math.round(eased * 100)));
      setProgress(pct);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        window.setTimeout(() => {
          onComplete();
        }, 220);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible, onComplete]);

  if (!visible) return null;

  let stageLabel = LOADING_STAGES[0].label;
  for (const s of LOADING_STAGES) {
    if (progress >= s.at) stageLabel = s.label;
  }

  const tipIdx = Math.max(0, Math.min(LOADING_TIPS.length - 1, Math.floor(progress / 26)));
  const currentTip = LOADING_TIPS[tipIdx];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Deadly World"
      data-testid="loading-screen"
      className="fixed inset-0 z-[70] flex flex-col justify-between select-none overflow-hidden bg-stone-950"
    >
      {/* Full-Bleed BGMI-Style Key Art Backdrop with Graceful Fallback */}
      {!imgFailed ? (
        <img
          src={loadingSplashImg}
          alt="Deadly World tactical combat operative in sunlit warehouse arena"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="fixed inset-0 w-full h-full object-cover object-center pointer-events-none transition-transform duration-1000 ease-out"
          style={{
            transform: `scale(${(1.06 - (progress / 100) * 0.05).toFixed(4)})`,
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 55% 38%, rgba(120, 62, 24, 0.72) 0%, rgba(15, 20, 28, 0.98) 65%, rgba(8, 10, 14, 1) 100%)',
          }}
        />
      )}

      {/* Measured Top & Bottom Contrast Scrims (4.5:1+ legibility) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(8, 10, 14, 0.72) 0%, rgba(8, 10, 14, 0.08) 32%, rgba(8, 10, 14, 0.14) 58%, rgba(8, 10, 14, 0.94) 100%)',
        }}
      />

      {/* TOP BAR: Iconic BGMI-Style Framed Crest + MADE BY OM BRAHMAN */}
      <div className="relative z-10 flex items-start justify-between gap-4 px-5 pt-4 lg:px-10 lg:pt-7">
        <div className="flex flex-col">
          <div className="inline-flex items-center gap-2.5 border-2 border-white/85 px-3 py-1 bg-black/55">
            <svg
              viewBox="0 0 28 28"
              className="w-5 h-5 lg:w-6 lg:h-6 shrink-0"
              fill="none"
              aria-hidden="true"
            >
              <polygon
                points="14,2 25,8.5 25,19.5 14,26 3,19.5 3,8.5"
                stroke="#f59e0b"
                strokeWidth="2.2"
              />
              <circle cx="14" cy="14" r="5" stroke="#ffffff" strokeWidth="1.8" />
              <circle cx="14" cy="14" r="2" fill="#ef4444" />
            </svg>
            <div className="font-display text-lg lg:text-2xl font-bold tracking-[0.16em] leading-none">
              <span className="text-white">DEADLY</span>{' '}
              <span className="text-amber-400">WORLD</span>
            </div>
          </div>
          <span className="mt-1.5 font-hud-mono text-[10px] lg:text-[11px] uppercase tracking-[0.22em] text-stone-200/90 hud-text-shadow">
            Battlegrounds Tactical Edition
          </span>
        </div>

        <div
          data-testid="loading-creator-credit"
          className="text-right font-display text-xs lg:text-sm font-bold uppercase tracking-[0.22em] text-amber-400 hud-text-shadow whitespace-nowrap"
        >
          MADE BY OM BRAHMAN
        </div>
      </div>

      {/* BOTTOM BGMI LOADING DECK: Tip + Full-Width Golden Progress Gauge */}
      <div className="relative z-10 px-5 pb-4 lg:px-10 lg:pb-8">
        <div className="max-w-5xl mx-auto">
          {/* Dynamic Combat Tip */}
          <div className="flex items-center justify-between gap-4 mb-2.5">
            <p className="text-xs lg:text-sm text-stone-100 font-medium hud-text-shadow truncate">
              <span className="font-display font-bold uppercase tracking-wider text-amber-400 mr-2">
                Tactical Tip:
              </span>{' '}
              {currentTip}
            </p>
            <span className="hidden lg:inline font-hud-mono text-[11px] text-stone-300/90 whitespace-nowrap shrink-0">
              Auto FPS Booster Active
            </span>
          </div>

          {/* BGMI Signature Golden Yellow Progress Bar */}
          <div
            className="relative w-full h-2.5 lg:h-3 overflow-hidden border border-white/25"
            style={{ backgroundColor: 'rgba(10, 13, 18, 0.88)' }}
          >
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #d97706 0%, #f59e0b 65%, #fde047 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, transparent, transparent 22px, rgba(8, 10, 14, 0.35) 22px, rgba(8, 10, 14, 0.35) 24px)',
              }}
            />
          </div>

          {/* Stage Label + Percentage */}
          <div className="flex items-center justify-between gap-3 mt-2 font-hud-mono text-[11px] lg:text-xs">
            <span className="text-stone-200 hud-text-shadow truncate">{stageLabel}</span>
            <span
              data-testid="loading-percent"
              className="text-amber-400 font-bold tracking-wider shrink-0 hud-text-shadow"
            >
              {progress}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
