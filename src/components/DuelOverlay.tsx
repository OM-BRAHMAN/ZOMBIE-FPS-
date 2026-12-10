import React, { useMemo, useState } from 'react';
import {
  computeMatchRankSummary,
  type CareerProfile,
  type DuelHudSnapshot,
} from '../game/fpsRules';
import { AnimatedRankBadge, CelebrationParticlesCanvas } from './VictoryCelebrationFX';

interface DuelOverlayProps {
  visible: boolean;
  roomCode: string;
  selfTeam: 'red' | 'blue';
  playerKills: number;
  playerHeadshots: number;
  career: CareerProfile;
  duel: DuelHudSnapshot;
  onRematch: () => void;
  onLeaveToLobby: () => void;
}

export const DuelOverlay: React.FC<DuelOverlayProps> = ({
  visible,
  roomCode,
  selfTeam,
  playerKills,
  playerHeadshots,
  career,
  duel,
  onRematch,
  onLeaveToLobby,
}) => {
  const [copied, setCopied] = useState(false);

  const myScore = selfTeam === 'red' ? duel.redScore : duel.blueScore;
  const oppScore = selfTeam === 'red' ? duel.blueScore : duel.redScore;
  const myName = selfTeam === 'red' ? duel.redName : duel.blueName;
  const oppName = selfTeam === 'red' ? duel.blueName : duel.redName;
  const iWonLastRound = duel.lastRoundWinnerTeam === selfTeam;
  const iWonMatch = duel.matchWinnerTeam === selfTeam;

  const rankSummary = useMemo(
    () =>
      computeMatchRankSummary(career, {
        mode: 'duel_1v1',
        won: iWonMatch,
        kills: Math.max(myScore, playerKills),
        headshots: playerHeadshots,
        scoreMargin: Math.max(0, myScore - oppScore),
      }),
    [career, iWonMatch, myScore, oppScore, playerKills, playerHeadshots],
  );

  if (!visible || !duel.active) return null;

  const handleCopyCode = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      });
    } else {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none">
      {/* WAITING FOR OPPONENT IN 1v1 RED CAGE */}
      {duel.phase === 'waiting' && (
        <div
          data-testid="duel-waiting-banner"
          className="fixed top-20 left-1/2 -translate-x-1/2 pointer-events-auto w-[92vw] max-w-md tactical-panel border-2 border-red-500/80 bg-stone-950/92 p-4 text-center shadow-2xl duel-pop-in"
        >
          <div className="font-hud-mono text-[10px] font-extrabold uppercase tracking-[0.22em] text-red-400">
            1v1 RED CAGE ARENA · FIRST TO {duel.winTarget} WINS
          </div>
          <div className="font-display text-lg font-extrabold uppercase tracking-wider text-white mt-1">
            Waiting for Opponent to Enter Cage...
          </div>
          <div className="mt-2.5 flex items-center justify-center gap-2">
            <span className="px-3 py-1 bg-stone-900 border border-amber-400/50 font-hud-mono text-sm font-extrabold tracking-widest text-amber-300">
              {roomCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="tactical-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xs font-extrabold uppercase tracking-wider"
            >
              {copied ? 'Link Copied!' : 'Copy Invite'}
            </button>
          </div>
          <p className="font-hud-mono text-[10px] text-stone-400 mt-2">
            Match starts automatically with a 5-second Red Cage lock once your rival joins.
          </p>
        </div>
      )}

      {/* 5-SECOND RED CAGE COUNTDOWN */}
      {duel.phase === 'cage_countdown' && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at center, rgba(220, 38, 38, 0) 46%, rgba(185, 28, 28, 0.36) 100%)',
            }}
          />
          <div
            data-testid="duel-cage-countdown"
            className="fixed left-1/2 top-[36%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-center pointer-events-none"
          >
            <div className="px-4 py-1 border border-red-400/80 bg-red-950/85 font-hud-mono text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.24em] text-red-200 shadow-lg">
              ROUND {duel.round} · FIRST TO {duel.winTarget} · RED CAGE LOCKED
            </div>
            <div
              key={duel.cageSecondsLeft}
              data-testid="duel-cage-seconds"
              className="font-display text-7xl sm:text-8xl font-black text-red-400 leading-none mt-2 duel-cage-pulse"
            >
              {Math.max(1, duel.cageSecondsLeft)}
            </div>
            <div className="mt-2 px-3.5 py-1 bg-stone-950/85 border border-white/15 font-hud-mono text-[11px] font-bold uppercase tracking-wider text-stone-100">
              {myName} <span className="text-amber-300 mx-1">{myScore} — {oppScore}</span> {oppName}
            </div>
            <div className="font-hud-mono text-[10px] uppercase tracking-[0.18em] text-red-200/90 mt-1.5 hud-text-shadow">
              Cage Opens in {duel.cageSecondsLeft}s · Get Ready!
            </div>
          </div>
        </>
      )}

      {/* FIGHT! FLASH WHEN CAGE OPENS */}
      {duel.phase === 'fighting' && duel.fightBannerTimer > 0 && (
        <div
          data-testid="duel-fight-banner"
          className="fixed left-1/2 top-[30%] -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none duel-fight-flash"
        >
          <div className="font-hud-mono text-xs font-extrabold uppercase tracking-[0.28em] text-emerald-300 hud-text-shadow">
            RED CAGE OPENED
          </div>
          <div
            className="font-display text-5xl sm:text-7xl font-black uppercase text-amber-400 leading-none mt-1"
            style={{
              textShadow: '0 0 28px rgba(245, 158, 11, 0.9), 0 4px 12px rgba(0, 0, 0, 0.95)',
            }}
          >
            FIGHT!
          </div>
        </div>
      )}

      {/* ANIMATED ROUND RESULT SCOREBOARD (e.g. 1 — 0) */}
      {duel.phase === 'round_end' && (
        <div
          data-testid="duel-round-result"
          className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none"
          style={{
            background: iWonLastRound
              ? 'radial-gradient(circle at center, rgba(16, 185, 129, 0.16) 0%, rgba(8, 11, 16, 0.72) 100%)'
              : 'radial-gradient(circle at center, rgba(220, 38, 38, 0.2) 0%, rgba(8, 11, 16, 0.76) 100%)',
          }}
        >
          <div
            className="w-full max-w-lg tactical-panel border-2 p-6 text-center shadow-2xl duel-pop-in"
            style={{
              backgroundColor: 'rgba(11, 15, 22, 0.96)',
              borderColor: iWonLastRound ? '#34d399' : '#ef4444',
            }}
          >
            <div
              className="font-hud-mono text-xs font-extrabold uppercase tracking-[0.26em]"
              style={{ color: iWonLastRound ? '#6ee7b7' : '#fca5a5' }}
            >
              ROUND {duel.round} COMPLETE · FIRST TO {duel.winTarget} WINS
            </div>

            <div
              className="font-display text-3xl sm:text-4xl font-black uppercase tracking-wider mt-1"
              style={{ color: iWonLastRound ? '#34d399' : '#f87171' }}
            >
              {iWonLastRound ? 'ROUND WON!' : 'ROUND LOST'}
            </div>

            {duel.lastRoundWinnerName && (
              <div className="font-hud-mono text-xs text-stone-200 mt-1">
                <strong className="text-amber-300">{duel.lastRoundWinnerName}</strong> eliminated{' '}
                {duel.lastRoundLoserName ?? 'Opponent'}
                {duel.lastRoundWeapon ? ` · ${duel.lastRoundWeapon.toUpperCase()}` : ''}
                {duel.lastRoundHeadshot ? ' · HEADSHOT!' : ''}
              </div>
            )}

            {/* GIANT ANIMATED SCORE DISPLAY (e.g. 1 — 0) */}
            <div className="my-5 flex items-center justify-center gap-5 sm:gap-7">
              <div className="flex flex-col items-center min-w-[96px]">
                <span className="font-hud-mono text-[10px] uppercase tracking-wider text-stone-400 truncate max-w-[110px]">
                  {myName}
                </span>
                <span
                  data-testid="duel-score-self"
                  className="font-display text-6xl sm:text-7xl font-black text-white leading-none mt-1 duel-score-slam"
                >
                  {myScore}
                </span>
              </div>

              <span className="font-display text-4xl font-black text-amber-400">—</span>

              <div className="flex flex-col items-center min-w-[96px]">
                <span className="font-hud-mono text-[10px] uppercase tracking-wider text-stone-400 truncate max-w-[110px]">
                  {oppName}
                </span>
                <span
                  data-testid="duel-score-opponent"
                  className="font-display text-6xl sm:text-7xl font-black text-stone-300 leading-none mt-1 duel-score-slam"
                >
                  {oppScore}
                </span>
              </div>
            </div>

            {/* First-to-5 Win Progress Pips (My Score vs Opponent Score) */}
            <div className="flex items-center justify-center gap-4 mb-4">
              <div className="flex items-center gap-1.5" aria-label={`Your wins ${myScore} of ${duel.winTarget}`}>
                {Array.from({ length: duel.winTarget }, (_, idx) => (
                  <span
                    key={`self-${idx}`}
                    className="h-2.5 w-5 border border-white/25"
                    style={{
                      backgroundColor: idx < myScore ? '#34d399' : 'rgba(255, 255, 255, 0.12)',
                    }}
                  />
                ))}
              </div>
              <span className="font-hud-mono text-[10px] font-bold uppercase text-amber-300/80">
                FT{duel.winTarget}
              </span>
              <div className="flex items-center gap-1.5" aria-label={`Opponent wins ${oppScore} of ${duel.winTarget}`}>
                {Array.from({ length: duel.winTarget }, (_, idx) => (
                  <span
                    key={`opp-${idx}`}
                    className="h-2.5 w-5 border border-white/25"
                    style={{
                      backgroundColor: idx < oppScore ? '#ef4444' : 'rgba(255, 255, 255, 0.12)',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Next Round Progress Bar */}
            <div className="font-hud-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300 mb-1.5">
              NEXT ROUND STARTING INSIDE RED CAGES...
            </div>
            <div className="w-full h-1.5 bg-stone-900 overflow-hidden">
              <div key={duel.round} className="h-full bg-amber-400 duel-next-round-bar" />
            </div>
          </div>
        </div>
      )}

      {/* ANIMATED MATCH VICTORY / DEFEAT CELEBRATION WITH PARTICLES & RANK BADGE */}
      {duel.phase === 'match_end' && (
        <div
          data-testid="duel-match-end"
          className="fixed inset-0 flex items-center justify-center p-3 sm:p-5 pointer-events-auto"
          style={{
            background: iWonMatch
              ? 'radial-gradient(circle at center, rgba(245, 158, 11, 0.28) 0%, rgba(8, 11, 16, 0.92) 72%)'
              : 'radial-gradient(circle at center, rgba(220, 38, 38, 0.28) 0%, rgba(8, 11, 16, 0.94) 72%)',
          }}
        >
          {/* Fullscreen Celebratory Confetti, Starbursts & Embers */}
          <CelebrationParticlesCanvas
            active={visible && duel.phase === 'match_end'}
            victory={iWonMatch}
            accentColors={
              iWonMatch
                ? ['#facc15', '#f59e0b', rankSummary.badge.primaryColor, '#34d399', '#ffffff']
                : ['#ef4444', '#f87171', '#94a3b8']
            }
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="1v1 Red Cage match result"
            className={`relative z-10 w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden tactical-panel border-2 p-4 sm:p-6 text-center shadow-2xl duel-pop-in ${
              iWonMatch ? 'duel-victory-glow' : ''
            }`}
            style={{
              backgroundColor: 'rgba(11, 15, 22, 0.97)',
              borderColor: iWonMatch ? '#facc15' : '#ef4444',
            }}
          >
            <div className="flex-1 min-h-0 modal-scroll pr-0.5">
              <div className="font-hud-mono text-[11px] font-bold tracking-[0.24em] text-amber-300/95">
                1v1 Red Cage · First to {duel.winTarget} Series Complete
              </div>

              <h2
                data-testid="duel-match-verdict"
                className="font-display text-3xl sm:text-5xl font-black uppercase tracking-[0.14em] mt-1 duel-score-slam"
                style={{
                  color: iWonMatch ? '#facc15' : '#f87171',
                  textShadow: iWonMatch
                    ? '0 0 28px rgba(250, 204, 21, 0.65)'
                    : '0 0 24px rgba(239, 68, 68, 0.6)',
                }}
              >
                {iWonMatch ? 'VICTORY!' : 'DEFEAT'}
              </h2>

              <div className="font-hud-mono text-xs text-stone-300 mt-1">
                Champion: <strong className="text-white">{duel.matchWinnerName ?? 'Champion'}</strong>
              </div>

              {/* Centerpiece Animated Rank Badge + XP Progression */}
              <div className="mt-3.5">
                <AnimatedRankBadge
                  summary={rankSummary}
                  victory={iWonMatch}
                  testId="duel-rank-badge"
                />
              </div>

              {/* Final Score Banner */}
              <div className="my-3.5 py-3 px-5 bg-stone-950/85 border border-white/15 flex items-center justify-center gap-6 sm:gap-10">
                <div className="min-w-[92px]">
                  <div className="font-hud-mono text-[10px] uppercase text-stone-400 truncate max-w-[120px]">
                    {myName}
                  </div>
                  <div className="font-display text-4xl sm:text-5xl font-black text-white tabular-nums mt-0.5 duel-score-slam">
                    {myScore}
                  </div>
                </div>
                <span className="font-display text-3xl font-black text-amber-400">—</span>
                <div className="min-w-[92px]">
                  <div className="font-hud-mono text-[10px] uppercase text-stone-400 truncate max-w-[120px]">
                    {oppName}
                  </div>
                  <div className="font-display text-4xl sm:text-5xl font-black text-stone-300 tabular-nums mt-0.5 duel-score-slam">
                    {oppScore}
                  </div>
                </div>
              </div>

              {/* Played Round-by-Round Breakdown */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 pb-1">
                {duel.roundHistory.map((winner, idx) => {
                  const won = winner === selfTeam;
                  return (
                    <div
                      key={idx}
                      className="px-2.5 py-1 border font-hud-mono text-[10px] font-bold uppercase tabular-nums"
                      style={{
                        backgroundColor: won
                          ? 'rgba(16, 185, 129, 0.2)'
                          : 'rgba(239, 68, 68, 0.2)',
                        borderColor: won ? '#34d399' : '#ef4444',
                        color: won ? '#6ee7b7' : '#fca5a5',
                      }}
                    >
                      R{idx + 1}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-3 mt-3 border-t border-white/10 shrink-0">
              <button
                type="button"
                data-testid="btn-duel-rematch"
                onClick={onRematch}
                className="tactical-btn flex-1 sm:flex-none min-h-[42px] px-6 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] whitespace-nowrap transition-colors"
              >
                Rematch (First to {duel.winTarget})
              </button>
              <button
                type="button"
                data-testid="btn-duel-lobby"
                onClick={onLeaveToLobby}
                className="tactical-btn flex-1 sm:flex-none min-h-[42px] px-5 py-2 bg-stone-800 hover:bg-stone-700 border border-white/15 text-stone-100 font-display text-xs sm:text-sm font-bold uppercase tracking-wider whitespace-nowrap transition-colors"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
