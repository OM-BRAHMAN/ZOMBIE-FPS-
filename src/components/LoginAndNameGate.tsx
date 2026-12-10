import React, { useEffect, useState } from 'react';
import {
  LOBBY_CHARACTERS,
  sanitizePlayerName,
  type LobbyCharacterId,
} from '../game/fpsRules';
import loadingSplashImg from '../assets/images/bgmi_loading_splash_1796661141457.jpg';

export type AuthGateStage = 'checking' | 'login' | 'name' | 'ready';

interface LoginAndNameGateProps {
  stage: AuthGateStage;
  initialName: string;
  selectedCharacter: LobbyCharacterId;
  authEmail: string | null;
  authDisplayName: string | null;
  authPhotoUrl: string | null;
  isGoogleUser: boolean;
  authBusy: boolean;
  authError: string | null;
  onGoogleLogin: () => void;
  onGuestLogin: () => void;
  onSelectCharacter: (id: LobbyCharacterId) => void;
  onConfirmName: (confirmedName: string) => void;
  onSwitchAccount: () => void;
}

const GoogleColorLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5 shrink-0' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const LoginAndNameGate: React.FC<LoginAndNameGateProps> = ({
  stage,
  initialName,
  selectedCharacter,
  authEmail,
  authDisplayName,
  authPhotoUrl,
  isGoogleUser,
  authBusy,
  authError,
  onGoogleLogin,
  onGuestLogin,
  onSelectCharacter,
  onConfirmName,
  onSwitchAccount,
}) => {
  const suggestedName =
    initialName && initialName !== 'Operative'
      ? initialName
      : authDisplayName
        ? sanitizePlayerName(authDisplayName)
        : '';

  const [nameInput, setNameInput] = useState<string>(suggestedName);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingConfirmName, setPendingConfirmName] = useState<string | null>(null);

  // Sync suggested callsign whenever Google account changes
  useEffect(() => {
    if (stage === 'name') {
      setPendingConfirmName(null);
      setValidationError(null);
      if (initialName && initialName !== 'Operative') {
        setNameInput(initialName);
      } else if (authDisplayName) {
        const cleaned = sanitizePlayerName(authDisplayName);
        setNameInput(cleaned !== 'Operative' ? cleaned : '');
      }
    }
  }, [stage, authEmail, authDisplayName, initialName]);

  if (stage === 'ready') return null;

  if (stage === 'checking') {
    return (
      <div
        data-testid="auth-checking-screen"
        className="fixed inset-0 z-[65] flex flex-col items-center justify-center bg-stone-950 text-stone-100 select-none"
      >
        <div className="font-display text-xl font-bold uppercase tracking-[0.2em] text-amber-400">
          MOBILE INDIA
        </div>
        <p className="mt-2 font-hud-mono text-xs text-stone-300">
          Syncing Google Operative Account...
        </p>
      </div>
    );
  }

  // ==================== STAGE 1: QUICK GOOGLE ACCOUNT PICKER LOGIN ====================
  if (stage === 'login') {
    return (
      <div
        data-testid="bgmi-login-screen"
        className="fixed inset-0 z-[65] flex flex-col justify-between select-none overflow-hidden bg-stone-950"
      >
        <img
          src={loadingSplashImg}
          alt="MOBILE INDIA tactical login backdrop"
          referrerPolicy="no-referrer"
          className="fixed inset-0 w-full h-full object-cover object-center pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,10,14,0.72) 0%, rgba(8,10,14,0.22) 38%, rgba(8,10,14,0.88) 78%, rgba(6,8,12,0.97) 100%)',
          }}
        />

        {/* Top Crest + Creator Credit */}
        <div className="relative z-10 flex items-start justify-between gap-4 px-5 pt-4 lg:px-10 lg:pt-7">
          <div className="flex flex-col">
            <div className="inline-flex items-center gap-2.5 border-2 border-white/85 px-3 py-1 bg-black/55">
              <svg viewBox="0 0 28 28" className="w-5 h-5 lg:w-6 lg:h-6 shrink-0" fill="none" aria-hidden="true">
                <polygon points="14,2 25,8.5 25,19.5 14,26 3,19.5 3,8.5" stroke="#f59e0b" strokeWidth="2.2" />
                <circle cx="14" cy="14" r="5" stroke="#ffffff" strokeWidth="1.8" />
                <circle cx="14" cy="14" r="2" fill="#ef4444" />
              </svg>
              <div className="font-display text-lg lg:text-2xl font-bold tracking-[0.16em] leading-none">
                <span className="text-white">MOBILE</span>{' '}
                <span className="text-amber-400">INDIA</span>
              </div>
            </div>
            <span className="mt-1.5 font-hud-mono text-[10px] lg:text-[11px] uppercase tracking-[0.2em] text-stone-200/90 hud-text-shadow">
              OM GAMES · Quick Battlegrounds Login
            </span>
          </div>

          <div
            data-testid="login-creator-credit"
            className="text-right font-display text-xs lg:text-sm font-bold uppercase tracking-[0.22em] text-amber-400 hud-text-shadow whitespace-nowrap"
          >
            OM GAMES · MADE BY OM BRAHMAN
          </div>
        </div>

        {/* Bottom Center Quick Google Login Deck */}
        <div className="relative z-10 px-4 pb-5 lg:px-10 lg:pb-10">
          <div className="max-w-md mx-auto">
            <div
              className="tactical-panel border p-4 lg:p-6 shadow-2xl"
              style={{
                backgroundColor: 'rgba(11, 15, 22, 0.93)',
                borderColor: 'rgba(245, 158, 11, 0.5)',
              }}
            >
              <div className="text-center mb-3.5">
                <div className="font-hud-mono text-[10px] uppercase tracking-[0.22em] text-amber-400">
                  Quick Account Login
                </div>
                <h1 className="font-display text-xl lg:text-2xl font-bold uppercase tracking-wider text-white mt-0.5">
                  Choose Google Account
                </h1>
                <p className="text-xs text-stone-300 mt-1 leading-snug">
                  Tap Quick Login to view all Google accounts on your device, pick one to continue, and set your Battleground Name.
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  data-testid="login-error-banner"
                  className="mb-3 px-3 py-2 border border-red-500/60 bg-red-950/75 text-xs font-hud-mono text-red-200"
                >
                  {authError}
                </div>
              )}

              <div className="space-y-2.5">
                {/* Primary 1-Tap Google Account Chooser Quick Login */}
                <button
                  type="button"
                  data-testid="btn-google-login"
                  disabled={authBusy}
                  onClick={onGoogleLogin}
                  className="w-full min-h-[50px] px-4 py-3 flex items-center justify-center gap-3 bg-white hover:bg-stone-100 text-stone-950 font-display text-sm lg:text-base font-extrabold uppercase tracking-[0.12em] transition-transform active:scale-[0.99] disabled:opacity-60 shadow-xl border border-amber-300"
                >
                  <GoogleColorLogo className="w-5 h-5 shrink-0" />
                  <span>{authBusy ? 'Opening Google Accounts...' : 'Quick Login with Google'}</span>
                </button>

                <div className="flex items-center justify-center gap-2 font-hud-mono text-[10px] text-amber-300/90 uppercase tracking-wider">
                  <span>1. Select Account</span>
                  <span className="text-white/30">→</span>
                  <span>2. Continue</span>
                  <span className="text-white/30">→</span>
                  <span>3. Enter Name</span>
                </div>

                {/* Guest Operative Login */}
                <button
                  type="button"
                  data-testid="btn-guest-login"
                  disabled={authBusy}
                  onClick={onGuestLogin}
                  className="w-full min-h-[42px] px-4 py-2.5 border font-display text-xs lg:text-sm font-bold uppercase tracking-[0.14em] text-stone-100 hover:bg-white/10 transition-colors disabled:opacity-60"
                  style={{
                    backgroundColor: 'rgba(20, 26, 36, 0.92)',
                    borderColor: 'rgba(255, 255, 255, 0.24)',
                  }}
                >
                  Continue as Guest Operative
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== STAGE 2: SELECTED GOOGLE ACCOUNT + ENTER NAME & CONFIRM ====================
  const validateDraft = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (trimmed.length < 2) return 'Enter at least 2 characters for your operative name.';
    if (trimmed.length > 16) return 'Name must be 16 characters or fewer.';
    if (!/^[a-zA-Z0-9 _.-]+$/.test(trimmed)) {
      return 'Use only letters, numbers, spaces, underscore (_) or dash (-).';
    }
    return null;
  };

  const handleRequestConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateDraft(nameInput);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    setPendingConfirmName(sanitizePlayerName(nameInput));
  };

  return (
    <div
      data-testid="bgmi-name-gate"
      className="fixed inset-0 z-[65] pointer-events-none flex items-center justify-end p-3 lg:p-10 select-none"
    >
      {/* Left/Top subtle brand crest while live 3D character stands unobstructed on the left/center */}
      <div className="fixed left-3 top-3 lg:left-6 lg:top-6 pointer-events-none">
        <div className="font-display text-base lg:text-xl font-bold uppercase tracking-[0.18em] text-white hud-text-shadow">
          MOBILE <span className="text-amber-400">INDIA</span>
        </div>
        <div className="font-hud-mono text-[10px] uppercase tracking-[0.18em] text-amber-300 hud-text-shadow">
          Create Operative Profile
        </div>
      </div>

      {/* Right-Docked Character & Name Creation Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create and confirm operative name"
        data-testid="bgmi-name-dialog"
        className="pointer-events-auto w-full max-w-[345px] lg:max-w-[400px] max-h-[92vh] overflow-y-auto tactical-panel border p-4 lg:p-6 text-stone-100 shadow-2xl"
        style={{
          backgroundColor: 'rgba(11, 15, 22, 0.95)',
          borderColor: 'rgba(245, 158, 11, 0.55)',
        }}
      >
        {/* Selected Google Account Strip with 1-Tap Change Account */}
        <div className="flex items-center justify-between gap-2.5 pb-3 mb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            {isGoogleUser && authPhotoUrl ? (
              <img
                src={authPhotoUrl}
                alt={authDisplayName ?? 'Google profile'}
                referrerPolicy="no-referrer"
                className="w-9 h-9 border border-emerald-400/70 object-cover shrink-0"
              />
            ) : isGoogleUser ? (
              <div className="w-9 h-9 border border-emerald-400/60 bg-stone-900 flex items-center justify-center shrink-0">
                <GoogleColorLogo className="w-4 h-4" />
              </div>
            ) : (
              <div className="w-9 h-9 border border-amber-400/60 bg-stone-900 flex items-center justify-center shrink-0 text-amber-400">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 20c1.6-3.5 4.5-5 8-5s6.4 1.5 8 5" />
                </svg>
              </div>
            )}
            <div className="min-w-0">
              <div className="font-hud-mono text-[10px] uppercase tracking-[0.14em] text-emerald-400 truncate">
                {isGoogleUser ? (authDisplayName ?? 'Google Account Selected') : 'Guest Session'}
              </div>
              <div className="font-hud-mono text-[11px] text-stone-200 truncate">
                {isGoogleUser ? (authEmail ?? 'Verified Google Account') : 'Local Operative'}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="btn-name-switch-account"
            disabled={authBusy}
            onClick={isGoogleUser ? onGoogleLogin : onSwitchAccount}
            className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 border border-white/15 font-hud-mono text-[10px] uppercase text-amber-300 shrink-0"
            title={isGoogleUser ? 'Choose a different Google account' : 'Return to login'}
          >
            {isGoogleUser ? 'Switch Google' : 'Back'}
          </button>
        </div>

        <h2 className="font-display text-lg lg:text-xl font-bold uppercase tracking-wider text-white mb-2.5">
          Enter Your Game Name
        </h2>

        {/* Choose Starting 3D Operative */}
        <div className="mb-3.5">
          <div className="font-hud-mono text-[10px] uppercase tracking-wider text-stone-400 mb-1.5">
            Select 3D Lobby Character
          </div>
          <div className="grid grid-cols-2 gap-2">
            {LOBBY_CHARACTERS.map((char) => {
              const active = selectedCharacter === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  data-testid={`name-gate-char-${char.id}`}
                  onClick={() => onSelectCharacter(char.id)}
                  className="p-2 border text-left transition-colors"
                  style={{
                    backgroundColor: active
                      ? 'rgba(245, 158, 11, 0.18)'
                      : 'rgba(255, 255, 255, 0.04)',
                    borderColor: active ? '#f59e0b' : 'rgba(255, 255, 255, 0.14)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-xs font-bold uppercase text-white truncate">
                      {char.name}
                    </span>
                    <span className="font-hud-mono text-[9px] text-amber-400 font-bold">
                      {char.badge}
                    </span>
                  </div>
                  <div className="font-hud-mono text-[9px] text-stone-400 mt-0.5 truncate">
                    {active ? 'Previewing 3D' : 'Tap to preview'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {!pendingConfirmName ? (
          <form onSubmit={handleRequestConfirm} className="space-y-3">
            <div>
              <label
                htmlFor="operative-name-entry"
                className="block font-hud-mono text-[10px] uppercase tracking-wider text-stone-300 mb-1"
              >
                Enter In-Game Name (Used in Lobby &amp; Online TDM)
              </label>
              <input
                id="operative-name-entry"
                type="text"
                data-testid="input-login-callsign"
                maxLength={16}
                autoFocus
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="e.g. OM_BRAHMAN"
                className="w-full px-3 py-2.5 bg-stone-900 border border-white/20 focus:border-amber-400 focus:outline-none font-hud-mono text-sm text-white"
              />
              {validationError && (
                <p
                  role="alert"
                  data-testid="name-validation-error"
                  className="mt-1.5 text-[11px] font-hud-mono text-red-400"
                >
                  {validationError}
                </p>
              )}
            </div>

            <button
              type="submit"
              data-testid="btn-name-continue"
              disabled={authBusy}
              className="w-full min-h-[44px] font-display text-sm font-bold uppercase tracking-[0.16em] transition-transform active:scale-[0.99] disabled:opacity-60"
              style={{
                background: 'linear-gradient(180deg, #fbbf24 0%, #f59e0b 55%, #d97706 100%)',
                color: '#0c0f14',
                border: '1px solid #fde68a',
              }}
            >
              Continue &amp; Confirm Name
            </button>
          </form>
        ) : (
          <div data-testid="name-confirm-box" className="space-y-3">
            <div className="p-3 border border-amber-500/50 bg-amber-500/10">
              <div className="font-hud-mono text-[10px] uppercase tracking-wider text-amber-300">
                Confirm Your Battleground Name
              </div>
              <div
                data-testid="name-confirm-preview"
                className="font-display text-2xl font-bold uppercase tracking-wider text-white mt-1"
              >
                {pendingConfirmName}
              </div>
              <p className="font-hud-mono text-[10px] text-stone-300 mt-1">
                This exact callsign will appear on your Lobby profile, Online TDM rooms, and Kill Feed.
              </p>
            </div>

            {authError && (
              <div role="alert" className="px-3 py-2 border border-red-500/60 bg-red-950/75 text-xs font-hud-mono text-red-200">
                {authError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="btn-name-edit"
                disabled={authBusy}
                onClick={() => setPendingConfirmName(null)}
                className="min-h-[42px] bg-stone-800 hover:bg-stone-700 font-display text-xs font-bold uppercase tracking-wider text-stone-100"
              >
                Edit Name
              </button>
              <button
                type="button"
                data-testid="btn-name-confirm-final"
                disabled={authBusy}
                onClick={() => onConfirmName(pendingConfirmName)}
                className="min-h-[42px] font-display text-xs font-bold uppercase tracking-[0.14em]"
                style={{
                  background: 'linear-gradient(180deg, #fbbf24 0%, #f59e0b 55%, #d97706 100%)',
                  color: '#0c0f14',
                  border: '1px solid #fde68a',
                }}
              >
                {authBusy ? 'Saving...' : 'Confirm & Enter'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
