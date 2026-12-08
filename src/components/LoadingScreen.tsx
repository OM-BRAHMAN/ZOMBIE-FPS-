import React, { useEffect, useRef, useState } from 'react';
import loadingSplashImg from '../assets/images/bgmi_loading_splash_1796661141457.jpg';

interface LoadingScreenProps {
  visible: boolean;
  onComplete: () => void;
}

type BootStage = 'studio' | 'disclaimer' | 'splash';

const SPLASH_STAGES = [
  { at: 0, label: 'Checking for updates...' },
  { at: 32, label: 'Loading TDM Main Map & Zombie AI...' },
  { at: 64, label: 'Equipping V40 Mini Grenades & Combat Knife...' },
  { at: 88, label: 'Preparing Interactive Combat Tutorial...' },
];

const LOADING_TIPS = [
  'Hold G / Grenade to cook V40 Mini with a live 5-second fuse timer before throwing.',
  'Out of gun ammo? Your Tactical Combat Knife (Slot 4) equips automatically!',
  'Headshots deal 2x damage — aim for the head on Zombies and TDM rivals.',
  'Share your Room Code from Online Multiplayer to battle friends from Delhi to Mumbai.',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ visible, onComplete }) => {
  const [stage, setStage] = useState<BootStage>('studio');
  const [splashProgress, setSplashProgress] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const completedRef = useRef(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    if (!visible) return;
    completedRef.current = false;
    setStage('studio');
    setSplashProgress(0);

    let rafId = 0;
    const STUDIO_SEC = 1.8;
    const DISCLAIMER_SEC = 1.5;
    const SPLASH_SEC = 2.5;
    const TOTAL_SEC = STUDIO_SEC + DISCLAIMER_SEC + SPLASH_SEC;
    let lastNow = 0;
    let elapsedSec = 0;

    const tick = (now: number) => {
      if (completedRef.current) return;
      if (lastNow === 0) {
        lastNow = now;
      } else {
        const dt = Math.max(0, Math.min(0.25, (now - lastNow) / 1000));
        lastNow = now;
        elapsedSec += dt;
      }

      if (elapsedSec < STUDIO_SEC) {
        setStage('studio');
        setSplashProgress(0);
      } else if (elapsedSec < STUDIO_SEC + DISCLAIMER_SEC) {
        setStage('disclaimer');
        setSplashProgress(0);
      } else {
        setStage('splash');
        const splashElapsed = elapsedSec - STUDIO_SEC - DISCLAIMER_SEC;
        const t = Math.max(0, Math.min(1, splashElapsed / SPLASH_SEC));
        const eased = t < 0.72 ? (t / 0.72) * 0.85 : 0.85 + ((t - 0.72) / 0.28) * 0.15;
        setSplashProgress(Math.max(0, Math.min(100, Math.round(eased * 100))));
      }

      if (elapsedSec < TOTAL_SEC) {
        rafId = requestAnimationFrame(tick);
      } else {
        window.setTimeout(() => {
          finishIntro();
        }, 180);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  if (!visible) return null;

  // STAGE 1: Pure Black "OM GAMES" Studio Splash (matches video 00:00-00:09)
  if (stage === 'studio') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="OM GAMES Starting"
        data-testid="loading-screen"
        data-boot-stage="studio"
        className="fixed inset-0 z-[70] flex flex-col items-center justify-between bg-black text-white select-none px-6 py-8"
      >
        <div className="w-full flex justify-end">
          <button
            type="button"
            data-testid="btn-skip-intro"
            onClick={finishIntro}
            className="px-3 py-1 border border-white/20 bg-white/5 text-[11px] font-hud-mono uppercase tracking-[0.2em] text-stone-300 hover:text-white hover:border-amber-400/60 transition-colors"
          >
            &gt; Skip &lt;
          </button>
        </div>

        <div className="flex flex-col items-center text-center">
          <h1
            data-testid="boot-studio-title"
            className="font-display text-5xl sm:text-7xl lg:text-8xl font-black uppercase tracking-[0.26em] text-white"
            style={{ textShadow: '0 0 36px rgba(255, 255, 255, 0.14)' }}
          >
            OM GAMES
          </h1>
          <p className="mt-5 font-hud-mono text-[11px] sm:text-xs tracking-[0.16em] text-stone-400">
            © 2026 OM GAMES. All rights reserved.
          </p>
        </div>

        <div className="w-full max-w-3xl flex flex-col items-center gap-1.5 text-center pb-2">
          <span className="font-display text-sm sm:text-base font-bold tracking-[0.22em] uppercase text-stone-200">
            Starting...
          </span>
          <p className="font-hud-mono text-[10px] sm:text-[11px] text-stone-500">
            MOBILE INDIA Tactical Engine · Created &amp; Directed by OM BRAHMAN
          </p>
        </div>
      </div>
    );
  }

  // STAGE 2: Letterboxed Virtual World Disclaimer (matches video 00:10-00:12)
  if (stage === 'disclaimer') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Virtual World Simulation Notice"
        data-testid="loading-screen"
        data-boot-stage="disclaimer"
        className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#131a22] select-none px-4 sm:px-10 py-6"
      >
        <button
          type="button"
          data-testid="btn-skip-intro"
          onClick={finishIntro}
          className="fixed top-5 right-6 z-20 px-3 py-1 border border-white/25 bg-black/50 text-[11px] font-hud-mono uppercase tracking-[0.2em] text-stone-200 hover:text-white hover:border-amber-400/70 transition-colors"
        >
          &gt; Skip &lt;
        </button>

        <div
          data-testid="boot-disclaimer-box"
          className="w-full max-w-4xl min-h-[58vh] flex items-center justify-center px-6 sm:px-14 py-12 border-y-[18px] border-[#1f2c38] shadow-2xl"
          style={{
            background: 'linear-gradient(135deg, #c6dde3 0%, #d4e6eb 50%, #bdd6de 100%)',
          }}
        >
          <p className="font-display text-lg sm:text-2xl lg:text-3xl font-bold text-[#141a21] leading-snug text-center tracking-wide max-w-2xl">
            <span className="font-black">OM GAMES — MOBILE INDIA</span> is not a real-world based
            game. Yet a survival simulation game in a virtual world.
          </p>
        </div>
      </div>
    );
  }

  // STAGE 3: Explosive Key Art + MOBILE INDIA Logo + Update Bar (matches video 00:13-00:27)
  let stageLabel = SPLASH_STAGES[0].label;
  for (const s of SPLASH_STAGES) {
    if (splashProgress >= s.at) stageLabel = s.label;
  }
  const tipIdx = Math.max(0, Math.min(LOADING_TIPS.length - 1, Math.floor(splashProgress / 26)));
  const currentTip = LOADING_TIPS[tipIdx];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Mobile India"
      data-testid="loading-screen"
      data-boot-stage="splash"
      className="fixed inset-0 z-[70] flex flex-col justify-between select-none overflow-hidden bg-stone-950"
    >
      {/* Full-Bleed Action Key Art Backdrop */}
      {!imgFailed ? (
        <img
          src={loadingSplashImg}
          alt="Mobile India tactical operative on explosive battleground"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="fixed inset-0 w-full h-full object-cover object-center pointer-events-none transition-transform duration-1000 ease-out"
          style={{
            transform: `scale(${(1.07 - (splashProgress / 100) * 0.05).toFixed(4)})`,
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 55% 38%, rgba(165, 76, 20, 0.8) 0%, rgba(15, 20, 28, 0.98) 65%, rgba(8, 10, 14, 1) 100%)',
          }}
        />
      )}

      {/* Cinematic Top & Bottom Contrast Scrims */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(8, 10, 14, 0.62) 0%, rgba(8, 10, 14, 0.08) 32%, rgba(8, 10, 14, 0.18) 58%, rgba(8, 10, 14, 0.92) 100%)',
        }}
      />

      {/* TOP BAR: Version (left) + OM GAMES + Skip (right) */}
      <div className="relative z-10 flex items-start justify-between gap-4 px-5 pt-4 lg:px-10 lg:pt-6">
        <div className="flex flex-col">
          <span className="font-hud-mono text-[11px] lg:text-xs font-semibold text-stone-200 hud-text-shadow">
            Version 4.0.1 (OM GAMES)
          </span>
          <span className="font-hud-mono text-[10px] uppercase tracking-[0.2em] text-amber-300/90 hud-text-shadow mt-0.5">
            MADE BY OM BRAHMAN
          </span>
        </div>

        <button
          type="button"
          data-testid="btn-skip-intro"
          onClick={finishIntro}
          className="px-3.5 py-1.5 border border-white/30 bg-black/55 text-[11px] font-hud-mono font-bold uppercase tracking-[0.18em] text-stone-100 hover:border-amber-400 hover:text-amber-300 transition-colors"
        >
          &gt; Skip &lt;
        </button>
      </div>

      {/* CENTER-LOWER: Iconic BGMI-Inspired MOBILE INDIA Title Emblem */}
      <div className="relative z-10 flex flex-col items-center justify-center px-4 text-center mt-auto mb-6 lg:mb-10">
        <div
          data-testid="boot-game-title"
          className="inline-flex flex-col items-center px-6 py-3 bg-black/45 border-y-2 border-amber-400/75"
        >
          <span className="font-hud-mono text-[10px] sm:text-xs font-bold uppercase tracking-[0.42em] text-amber-300 mb-1">
            OM GAMES PRESENTS
          </span>
          <div className="flex items-baseline gap-2 sm:gap-3 font-display font-black uppercase leading-none tracking-[0.12em]">
            <span
              className="text-4xl sm:text-6xl lg:text-7xl text-white"
              style={{ textShadow: '0 4px 18px rgba(0,0,0,0.85)' }}
            >
              MOBILE
            </span>
            <span
              className="text-4xl sm:text-6xl lg:text-7xl"
              style={{
                background: 'linear-gradient(180deg, #ff9933 0%, #ffffff 52%, #138808 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 3px 10px rgba(0,0,0,0.8))',
              }}
            >
              INDIA
            </span>
          </div>
          {/* Indian Tricolour Tactical Accent Bar */}
          <div className="mt-2.5 flex w-48 sm:w-64 h-1 overflow-hidden">
            <div className="flex-1 bg-[#FF9933]" />
            <div className="flex-1 bg-white" />
            <div className="flex-1 bg-[#138808]" />
          </div>
        </div>
      </div>

      {/* BOTTOM BAR: Checking for updates... + Golden Progress Bar + Tip */}
      <div className="relative z-10 px-5 pb-4 lg:px-10 lg:pb-7">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between gap-4 mb-2">
            <p className="text-xs lg:text-sm text-stone-100 font-medium hud-text-shadow truncate">
              <span className="font-display font-bold uppercase tracking-wider text-amber-400 mr-2">
                Tip:
              </span>
              {currentTip}
            </p>
            <span
              data-testid="loading-percent"
              className="font-hud-mono text-xs lg:text-sm font-bold text-amber-400 shrink-0 hud-text-shadow"
            >
              {splashProgress}%
            </span>
          </div>

          <div
            className="relative w-full h-2.5 lg:h-3 overflow-hidden border border-white/25"
            style={{ backgroundColor: 'rgba(10, 13, 18, 0.88)' }}
          >
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${splashProgress}%`,
                background: 'linear-gradient(90deg, #d97706 0%, #f59e0b 65%, #fde047 100%)',
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-3 mt-1.5 font-hud-mono text-[11px] lg:text-xs">
            <span className="text-stone-200 hud-text-shadow truncate">{stageLabel}</span>
            <span className="text-stone-400 hidden sm:inline">Auto FPS Booster · Zero Blur</span>
          </div>
        </div>
      </div>
    </div>
  );
};
