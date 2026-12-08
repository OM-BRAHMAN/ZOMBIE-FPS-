import React from 'react';

interface RotateDeviceOverlayProps {
  visible: boolean;
}

export const RotateDeviceOverlay: React.FC<RotateDeviceOverlayProps> = ({ visible }) => {
  if (!visible) return null;

  const handleRequestLandscape = async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      const orientation = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Some mobile browsers require physical rotation without programmatic lock
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape"
      data-testid="rotate-device-overlay"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 text-center select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 38%, rgba(56, 18, 18, 0.94) 0%, rgba(11, 14, 20, 0.99) 70%)',
      }}
    >
      <div className="fixed inset-0 tactical-grid-bg pointer-events-none opacity-55" aria-hidden="true" />

      <div className="relative z-10 flex flex-col items-center">
        <div className="font-display text-xs font-bold uppercase tracking-[0.28em] text-amber-400 mb-5">
          DEADLY WORLD
        </div>

        <div
          className="w-24 h-24 tactical-panel border flex items-center justify-center mb-6"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            borderColor: 'rgba(245, 158, 11, 0.45)',
          }}
        >
          <svg
            viewBox="0 0 64 64"
            className="w-14 h-14 text-amber-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            aria-hidden="true"
          >
            <rect x="10" y="20" width="44" height="24" rx="4" />
            <circle cx="48" cy="32" r="1.8" fill="currentColor" stroke="none" />
            <path d="M22 12c6-4 14-4 20 0" strokeLinecap="round" />
            <path d="M39 8l4 4-5 2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <h1 className="font-display text-2xl font-bold tracking-wider uppercase text-white mb-2">
          Rotate To Landscape
        </h1>
        <p className="max-w-xs text-sm text-stone-300 leading-relaxed mb-6">
          Portrait mode is disabled. Turn your phone sideways into landscape mode for full tactical combat controls.
        </p>

        <button
          type="button"
          onClick={() => void handleRequestLandscape()}
          className="tactical-btn min-h-[46px] px-7 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold text-sm uppercase tracking-wider transition-colors"
        >
          Enter Landscape Fullscreen
        </button>
      </div>
    </div>
  );
};
