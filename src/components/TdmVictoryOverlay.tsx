import React, { useMemo } from 'react';
import {
  computeMatchRankSummary,
  type CareerProfile,
  type TdmVictorySnapshot,
} from '../game/fpsRules';
import { AnimatedRankBadge, CelebrationParticlesCanvas } from './VictoryCelebrationFX';

interface TdmVictoryOverlayProps {
  visible: boolean;
  roomCode: string;
  selfTeam: 'red' | 'blue';
  playerKills: number;
  playerHeadshots: number;
  career: CareerProfile;
  tdmVictory: TdmVictorySnapshot;
  onRematch: () => void;
  onLeaveToLobby: () => void;
}

export const TdmVictoryOverlay: React.FC<TdmVictoryOverlayProps> = ({
  visible,
  roomCode,
  selfTeam,
  playerKills,
  playerHeadshots,
  career,
  tdmVictory,
  onRematch,
  onLeaveToLobby,
}) => {
  const iWonMatch = tdmVictory.winnerTeam === selfTeam;
  const myTeamScore = selfTeam === 'red' ? tdmVictory.redScore : tdmVictory.blueScore;
  const enemyTeamScore = selfTeam === 'red' ? tdmVictory.blueScore : tdmVictory.redScore;

  const rankSummary = useMemo(
    () =>
      computeMatchRankSummary(career, {
        mode: 'tdm',
        won: iWonMatch,
        kills: playerKills,
        headshots: playerHeadshots,
        scoreMargin: Math.max(0, myTeamScore - enemyTeamScore),
      }),
    [career, iWonMatch, playerKills, playerHeadshots, myTeamScore, enemyTeamScore],
  );

  if (!visible || !tdmVictory.active) return null;

  const winnerTeamLabel = tdmVictory.winnerTeam === 'red' ? 'Team Red' : 'Team Blue';
  const winnerAccent = tdmVictory.winnerTeam === 'red' ? '#ef4444' : '#38bdf8';
  const particlePalette = iWonMatch
    ? ['#facc15', '#f59e0b', rankSummary.badge.primaryColor, winnerAccent, '#ffffff']
    : ['#ef4444', '#f87171', '#94a3b8'];

  return (
    <div
      data-testid="tdm-match-end"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 pointer-events-auto select-none"
      style={{
        background: iWonMatch
          ? 'radial-gradient(circle at center, rgba(245, 158, 11, 0.28) 0%, rgba(8, 11, 16, 0.92) 72%)'
          : 'radial-gradient(circle at center, rgba(220, 38, 38, 0.26) 0%, rgba(8, 11, 16, 0.94) 72%)',
      }}
    >
      {/* Celebratory Confetti, Starbursts & Rising Sparks */}
      <CelebrationParticlesCanvas
        active={visible && tdmVictory.active}
        victory={iWonMatch}
        accentColors={particlePalette}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Team Deathmatch result"
        className={`relative z-10 w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden tactical-panel border-2 p-4 sm:p-6 text-center shadow-2xl duel-pop-in ${
          iWonMatch ? 'duel-victory-glow' : ''
        }`}
        style={{
          backgroundColor: 'rgba(11, 15, 22, 0.97)',
          borderColor: iWonMatch ? '#facc15' : '#ef4444',
        }}
      >
        <div className="flex-1 min-h-0 modal-scroll pr-0.5">
          <div className="font-hud-mono text-[11px] font-bold tracking-[0.22em] text-amber-300/95">
            Team Deathmatch · First to {tdmVictory.targetScore} · {roomCode}
          </div>

          <h2
            data-testid="tdm-match-verdict"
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
            {winnerTeamLabel} Wins
            {tdmVictory.mvpName ? (
              <>
                {' · '}MVP:{' '}
                <strong className="text-amber-300">{tdmVictory.mvpName}</strong> ({tdmVictory.mvpKills}{' '}
                Kills)
              </>
            ) : null}
          </div>

          {/* Animated Rank Badge + XP Progression */}
          <div className="mt-3.5">
            <AnimatedRankBadge
              summary={rankSummary}
              victory={iWonMatch}
              testId="tdm-rank-badge"
            />
          </div>

          {/* Final Team Scoreboard */}
          <div className="my-3.5 py-3 px-5 bg-stone-950/85 border border-white/15 flex items-center justify-center gap-6 sm:gap-10">
            <div className="min-w-[92px]">
              <div className="font-hud-mono text-[10px] uppercase tracking-wider text-red-400">
                Red Team {selfTeam === 'red' ? '(You)' : ''}
              </div>
              <div
                data-testid="tdm-final-red-score"
                className="font-display text-4xl sm:text-5xl font-black text-white tabular-nums mt-0.5 duel-score-slam"
              >
                {tdmVictory.redScore}
              </div>
            </div>

            <span className="font-display text-3xl font-black text-amber-400">—</span>

            <div className="min-w-[92px]">
              <div className="font-hud-mono text-[10px] uppercase tracking-wider text-sky-400">
                Blue Team {selfTeam === 'blue' ? '(You)' : ''}
              </div>
              <div
                data-testid="tdm-final-blue-score"
                className="font-display text-4xl sm:text-5xl font-black text-stone-200 tabular-nums mt-0.5 duel-score-slam"
              >
                {tdmVictory.blueScore}
              </div>
            </div>
          </div>

          {/* Clean Unboxed Personal Match Stats */}
          <div className="flex items-center justify-center flex-wrap gap-x-4 gap-y-1 text-xs font-hud-mono text-stone-300 tabular-nums pb-1">
            <span>
              Eliminations: <strong className="text-white">{playerKills}</strong>
            </span>
            <span aria-hidden="true" className="text-stone-600">
              ·
            </span>
            <span>
              Headshots: <strong className="text-amber-300">{playerHeadshots}</strong>
            </span>
            <span aria-hidden="true" className="text-stone-600">
              ·
            </span>
            <span>
              Match Bonus: <strong className="text-emerald-300">+{rankSummary.xpEarned} XP</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 pt-3 mt-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            data-testid="btn-tdm-rematch"
            onClick={onRematch}
            className="tactical-btn flex-1 sm:flex-none min-h-[42px] px-6 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] whitespace-nowrap transition-colors"
          >
            Play Again
          </button>
          <button
            type="button"
            data-testid="btn-tdm-lobby"
            onClick={onLeaveToLobby}
            className="tactical-btn flex-1 sm:flex-none min-h-[42px] px-5 py-2 bg-stone-800 hover:bg-stone-700 border border-white/15 text-stone-100 font-display text-xs sm:text-sm font-bold uppercase tracking-wider whitespace-nowrap transition-colors"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
};
