import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-indicator"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[80] flex items-center gap-2 px-3.5 py-1.5 border border-amber-400/70 bg-stone-950/95 text-amber-300 font-hud-mono text-xs uppercase tracking-wider shadow-lg"
    >
      <span className="w-2 h-2 bg-amber-400 animate-pulse" aria-hidden="true" />
      <span>Offline Mode — Solo Zombie Survival Ready</span>
    </div>
  );
};

export const AndroidAppModalTrigger: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installMessage, setInstallMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleDirectInstall = async () => {
    const accepted = await install();
    if (accepted) {
      setInstallMessage('MOBILE INDIA installed! Launch it from your home screen.');
    }
  };

  const handleCopyUrl = async () => {
    const url = window.location.origin;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      setCopiedUrl(false);
    }
  };

  const modalNode = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MOBILE INDIA Android App and APK Download"
      data-testid="android-apk-modal"
      className="fixed inset-0 z-[90] flex items-center justify-center p-2.5 sm:p-5 bg-black/82 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="w-full max-w-2xl max-h-[94vh] overflow-y-auto border border-amber-400/55 bg-[#0d1118] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3 border-b border-white/15 bg-[#121824]">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="MOBILE INDIA icon"
              className="w-9 h-9 sm:w-10 sm:h-10 border border-amber-400/50 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-hud-mono text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-amber-400">
                OM GAMES · ANDROID EDITION
              </div>
              <h2 className="font-display text-sm sm:text-lg font-extrabold uppercase tracking-wider text-white truncate">
                MOBILE INDIA — Install &amp; APK Pack
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Android APK modal"
            data-testid="btn-close-android-apk"
            onClick={() => setOpen(false)}
            className="w-8 h-8 sm:w-9 sm:h-9 border border-white/25 hover:border-amber-400 text-stone-200 hover:text-white flex items-center justify-center shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-3 sm:p-5 space-y-3">
          {installMessage && (
            <div className="px-3 py-1.5 border border-emerald-400/60 bg-emerald-950/60 text-emerald-200 font-hud-mono text-xs">
              {installMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Card 1: Instant Fullscreen Android Install (PWA) */}
            <div className="border border-white/15 bg-[#111722] p-3 sm:p-3.5 flex flex-col justify-between gap-2.5">
              <div>
                <div className="font-hud-mono text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                  Method 1 · Instant (No PC Needed)
                </div>
                <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white mt-0.5">
                  Install Fullscreen Android App
                </h3>
                <p className="text-[11px] sm:text-xs text-stone-300 mt-1 leading-snug">
                  Exact preview game (<strong className="text-amber-300">MOBILE INDIA</strong>, OM GAMES intro, Zombies, Grenade, Knife, TDM) installs on your phone home screen in fullscreen landscape.
                </p>
                {isIOS ? (
                  <p className="mt-1.5 text-[11px] text-stone-200 font-hud-mono">
                    Safari: Tap <strong>Share → Add to Home Screen</strong>.
                  </p>
                ) : !isInstallable && !isInstalled ? (
                  <p className="mt-1.5 text-[11px] text-stone-200 font-hud-mono">
                    Android Chrome: <strong>⋮ Menu → Install app</strong> (or use <strong>pwabuilder.com</strong> for 1-click APK).
                  </p>
                ) : null}
              </div>

              <div className="pt-0.5">
                {!isInstalled && isInstallable ? (
                  <button
                    type="button"
                    data-testid="btn-modal-pwa-install"
                    onClick={() => void handleDirectInstall()}
                    className="w-full py-2 px-3 bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-display text-xs font-extrabold uppercase tracking-wider transition-colors"
                  >
                    Install MOBILE INDIA App Now
                  </button>
                ) : isInstalled ? (
                  <div className="w-full py-2 px-3 border border-emerald-400/50 bg-emerald-950/50 text-emerald-300 font-hud-mono text-xs text-center uppercase">
                    Installed as Standalone App
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="btn-copy-game-url"
                    onClick={() => void handleCopyUrl()}
                    className="w-full py-2 px-3 border border-emerald-400/60 bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-200 font-display text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    {copiedUrl ? 'Game URL Copied!' : 'Copy Live Game URL'}
                  </button>
                )}
              </div>
            </div>

            {/* Card 2: Standalone Capacitor Android APK Builder ZIP (Exact Preview Game) */}
            <div className="border border-amber-400/45 bg-[#141923] p-3 sm:p-3.5 flex flex-col justify-between gap-2.5">
              <div>
                <div className="font-hud-mono text-[10px] font-bold uppercase tracking-widest text-amber-400">
                  Method 2 · Real .APK File (Capacitor)
                </div>
                <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white mt-0.5">
                  MOBILE INDIA Android APK Pack
                </h3>
                <p className="text-[11px] sm:text-xs text-stone-300 mt-1 leading-snug">
                  Exact pre-built preview game wrapped as Android Capacitor (<code className="text-amber-300">com.omgames.mobileindia</code>) + <strong>1-click GitHub Actions Cloud APK Builder</strong> (free cloud <code className="text-amber-300">.apk</code>, no PC needed).
                </p>
              </div>

              <div className="pt-0.5">
                <a
                  href="/api/download/mobile-india-apk-zip"
                  download="MOBILE-INDIA-Android-APK-Builder.zip"
                  data-testid="btn-download-mobile-india-apk-zip"
                  className="w-full py-2 px-3 bg-amber-400 hover:bg-amber-300 text-stone-950 font-display text-xs font-extrabold uppercase tracking-wider text-center transition-colors flex items-center justify-center gap-2"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
                    <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>Download MOBILE INDIA APK ZIP</span>
                </a>
              </div>
            </div>
          </div>

          {/* Complete Godot 4.7 Full Game (Zombie + Online TDM + TDM Map + UI) Project ZIP */}
          <div className="border border-sky-400/45 bg-[#0e1624] p-3 flex flex-wrap items-center justify-between gap-2.5 text-[11px] sm:text-xs">
            <div className="min-w-0">
              <div className="font-hud-mono text-[10px] font-bold uppercase tracking-widest text-sky-400">
                Method 3 · Godot 4.7 Full Project (APK Export Ready)
              </div>
              <div className="text-stone-200 mt-0.5">
                Complete Zombie Survival + Online TDM + TDM Map + 3 Guns + Knife + 5s Grenade + BGMI UI for <strong className="text-white">Godot 4.7</strong>.
              </div>
            </div>
            <a
              href="/api/download/godot4-zip"
              download="MOBILE-INDIA-Godot4.7-Full-Android.zip"
              data-testid="btn-download-godot4-zip"
              className="py-2 px-3.5 bg-sky-400 hover:bg-sky-300 text-stone-950 font-display text-xs font-extrabold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
            >
              Download Godot 4.7 Full ZIP
            </a>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <div className="flex items-center gap-1.5">
        {!isInstalled && isInstallable && (
          <button
            type="button"
            data-testid="btn-pwa-install-direct"
            onClick={() => void handleDirectInstall()}
            className="min-h-[38px] lg:min-h-[42px] px-3 lg:px-3.5 border border-amber-300 bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors whitespace-nowrap"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Install App</span>
          </button>
        )}

        <button
          type="button"
          data-testid="btn-open-android-apk"
          onClick={() => setOpen(true)}
          className="min-h-[38px] lg:min-h-[42px] px-3 lg:px-3.5 border border-amber-400/60 hover:border-amber-300 text-amber-300 hover:text-amber-200 flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap"
          style={{ backgroundColor: 'rgba(13, 17, 24, 0.86)' }}
          title="Install MOBILE INDIA on Android or Download APK Builder ZIP"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
            <rect x="6" y="2.5" width="12" height="19" rx="2" />
            <line x1="10" y1="18.5" x2="14" y2="18.5" strokeLinecap="round" />
          </svg>
          <span>{isInstalled ? 'APK ZIP' : 'Android APK'}</span>
        </button>
      </div>

      {modalNode && typeof document !== 'undefined' ? createPortal(modalNode, document.body) : null}
    </>
  );
};
