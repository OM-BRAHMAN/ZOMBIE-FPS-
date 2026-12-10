import React, { useEffect, useRef } from 'react';
import {
  createCelebrationParticles,
  stepCelebrationParticles,
  type CelebrationParticle,
  type MatchRankSummary,
  type RankTierId,
} from '../game/fpsRules';

interface CelebrationParticlesCanvasProps {
  active: boolean;
  victory: boolean;
  accentColors: readonly string[];
}

/**
 * Fullscreen 60fps celebratory particle canvas for 1v1 Red Cage and TDM victory screens.
 * Combines radial starbursts, tumbling metallic foil confetti ribbons, and rising embers.
 */
export const CelebrationParticlesCanvas: React.FC<CelebrationParticlesCanvasProps> = ({
  active,
  victory,
  accentColors,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const accentKey = accentColors.join(',');

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = accentKey ? accentKey.split(',').filter(Boolean) : [];
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(320, window.innerWidth);
    let height = Math.max(240, window.innerHeight);
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      width = Math.max(320, window.innerWidth);
      height = Math.max(240, window.innerHeight);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const particles: CelebrationParticle[] = createCelebrationParticles({
      width,
      height,
      victory,
      accentColors: palette,
      count: victory ? 112 : 36,
    });

    // Advance slightly so frame 1 already shows an open celebratory cascade
    for (let k = 0; k < 8; k++) {
      stepCelebrationParticles(particles, 0.032, width, height);
    }

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.alpha <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = p.alpha;

        if (p.kind === 'confetti') {
          const flipScale = 0.22 + Math.abs(Math.cos(p.flipPhase)) * 0.78;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(flipScale, 1);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.75, -p.size * 0.36, p.size * 1.5, p.size * 0.72);
          // Metallic foil sheen line
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.fillRect(-p.size * 0.75, -p.size * 0.36, p.size * 1.5, p.size * 0.2);
        } else if (p.kind === 'burst') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          // Tapered celebratory starburst diamond shard
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 1.55);
          ctx.lineTo(p.size * 0.58, 0);
          ctx.lineTo(0, p.size * 1.55);
          ctx.lineTo(-p.size * 0.58, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          // Rising luminous ember / champagne spark
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.68, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    };

    drawFrame();

    if (reducedMotion) {
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
      lastTs = now;
      stepCelebrationParticles(particles, dt, width, height);
      drawFrame();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, victory, accentKey]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="victory-particles-canvas"
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-20"
    />
  );
};

interface RankCrestSvgProps {
  tierId: RankTierId;
  primaryColor: string;
  secondaryColor: string;
  level: number;
}

const RankCrestSvg: React.FC<RankCrestSvgProps> = ({
  tierId,
  primaryColor,
  secondaryColor,
  level,
}) => {
  const gradId = `rank-grad-${tierId}-${level}`;
  const clipId = `rank-clip-${tierId}-${level}`;
  const showCrownTop = tierId === 'crown' || tierId === 'ace' || tierId === 'conqueror';
  const showOuterWings =
    tierId === 'gold' ||
    tierId === 'platinum' ||
    tierId === 'diamond' ||
    tierId === 'crown' ||
    tierId === 'ace' ||
    tierId === 'conqueror';

  return (
    <svg
      viewBox="0 0 120 120"
      className="w-20 h-20 sm:w-24 sm:h-24 relative z-10 drop-shadow-[0_6px_18px_rgba(0,0,0,0.75)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="28%" stopColor={primaryColor} />
          <stop offset="78%" stopColor={secondaryColor} />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <clipPath id={clipId}>
          <polygon points="60,12 96,28 92,76 60,108 28,76 24,28" />
        </clipPath>
      </defs>

      {/* Sculpted Tactical Wings for Gold+ tiers */}
      {showOuterWings && (
        <g opacity="0.92">
          <polygon points="22,42 4,32 10,50 23,54" fill={primaryColor} />
          <polygon points="24,58 8,54 15,69 27,69" fill={secondaryColor} />
          <polygon points="98,42 116,32 110,50 97,54" fill={primaryColor} />
          <polygon points="96,58 112,54 105,69 93,69" fill={secondaryColor} />
        </g>
      )}

      {/* Crown / Conqueror Peak Emblem */}
      {showCrownTop && (
        <polygon
          points="44,18 49,6 60,13 71,6 76,18"
          fill={primaryColor}
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
      )}

      {/* Outer Metallic Shield Frame */}
      <polygon
        points="60,10 99,27 94,77 60,111 26,77 21,27"
        fill={`url(#${gradId})`}
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="1.6"
      />

      {/* Inner Dark Obsidian Crest Plate */}
      <polygon
        points="60,18 90,32 86,73 60,101 34,73 30,32"
        fill="#0b1018"
        stroke={primaryColor}
        strokeOpacity="0.72"
        strokeWidth="1.5"
      />

      {/* Tier-Specific Inner Chevrons & Core Geometry */}
      <path
        d="M42 48 L60 36 L78 48"
        fill="none"
        stroke={primaryColor}
        strokeWidth="3.2"
        strokeLinecap="square"
      />
      <path
        d="M46 57 L60 47 L74 57"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.75"
        strokeWidth="2.2"
        strokeLinecap="square"
      />

      {/* Central Level Emblem */}
      <polygon
        points="60,61 73,71 60,88 47,71"
        fill={secondaryColor}
        stroke={primaryColor}
        strokeWidth="1.6"
      />
      <text
        x="60"
        y="76"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="13"
        fontWeight="800"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        {level}
      </text>

      {/* Animated Specular Metallic Sheen Sweeping Across Shield */}
      <g clipPath={`url(#${clipId})`}>
        <rect
          x="10"
          y="6"
          width="24"
          height="112"
          fill="#ffffff"
          fillOpacity="0.42"
          className="rank-sheen-sweep"
        />
      </g>
    </svg>
  );
};

interface AnimatedRankBadgeProps {
  summary: MatchRankSummary;
  victory: boolean;
  testId?: string;
}

/**
 * Animated metallic Rank Tier crest with orbital reticle rings, specular sheen,
 * staggered star illumination, and animated post-match XP gain bar.
 */
export const AnimatedRankBadge: React.FC<AnimatedRankBadgeProps> = ({
  summary,
  victory,
  testId = 'animated-rank-badge',
}) => {
  const { after, badge, xpEarned, leveledUp, tierPromoted, previousTierName } = summary;
  const pct = Math.max(8, Math.min(100, Math.round(after.levelProgress * 100)));

  return (
    <div
      data-testid={testId}
      data-rank-tier={badge.id}
      className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5 py-3 px-4 border border-white/10 bg-stone-950/75"
    >
      {/* Orbital Halo + Animated Metallic Crest */}
      <div className="relative flex items-center justify-center shrink-0">
        {/* Breathing Tier Aura */}
        <div
          aria-hidden="true"
          className="absolute w-24 h-24 sm:w-28 sm:h-28 rounded-full blur-xl rank-aura-breathe"
          style={{ backgroundColor: badge.glowColor }}
        />

        {/* Rotating Outer Precision Ring */}
        <svg
          viewBox="0 0 120 120"
          aria-hidden="true"
          className="absolute w-24 h-24 sm:w-28 sm:h-28 rank-halo-spin"
        >
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke={badge.primaryColor}
            strokeOpacity="0.5"
            strokeWidth="1.4"
            strokeDasharray="16 8 4 8"
          />
        </svg>

        {/* Counter-Rotating Inner Reticle Ring */}
        <svg
          viewBox="0 0 120 120"
          aria-hidden="true"
          className="absolute w-20 h-20 sm:w-24 sm:h-24 rank-halo-spin-reverse"
        >
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.22"
            strokeWidth="1.2"
            strokeDasharray="6 10"
          />
        </svg>

        <div className="rank-badge-enter">
          <RankCrestSvg
            tierId={badge.id}
            primaryColor={badge.primaryColor}
            secondaryColor={badge.secondaryColor}
            level={after.level}
          />
        </div>
      </div>

      {/* Rank Tier Title, Stars, Promotion Callout & Animated XP Progress */}
      <div className="flex-1 min-w-[200px] w-full text-center sm:text-left">
        <div className="flex items-center justify-center sm:justify-between gap-2 flex-wrap">
          <div className="flex items-baseline gap-2">
            <span
              data-testid="rank-badge-tier-name"
              className="font-display text-lg sm:text-xl font-black uppercase tracking-wider"
              style={{ color: badge.primaryColor }}
            >
              {after.tierName}
            </span>
            <span className="font-hud-mono text-xs font-bold text-stone-300 tabular-nums">
              Lv.{after.level}
            </span>
          </div>

          <span
            data-testid="rank-badge-xp-earned"
            className="font-hud-mono text-xs font-extrabold tabular-nums"
            style={{ color: victory ? '#34d399' : '#fbbf24' }}
          >
            +{xpEarned} XP
          </span>
        </div>

        {/* Staggered Rank Stars + Optional Rank Up / Level Up Text */}
        <div className="flex items-center justify-center sm:justify-between gap-2 mt-1">
          <div className="flex items-center gap-1" aria-label={`${badge.stars} rank stars`}>
            {Array.from({ length: 5 }, (_, idx) => {
              const filled = idx < badge.stars;
              return (
                <svg
                  key={idx}
                  viewBox="0 0 20 20"
                  className={`w-3.5 h-3.5 ${filled ? 'rank-star-pop' : ''}`}
                  style={{
                    color: filled ? badge.primaryColor : 'rgba(255,255,255,0.16)',
                    animationDelay: `${180 + idx * 75}ms`,
                  }}
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M10 1.5l2.55 5.16 5.7.83-4.12 4.02.97 5.68L10 14.5l-5.1 2.69.97-5.68-4.12-4.02 5.7-.83L10 1.5z" />
                </svg>
              );
            })}
          </div>

          {tierPromoted ? (
            <span
              data-testid="rank-badge-promotion"
              className="font-hud-mono text-[10px] font-extrabold uppercase tracking-wider text-amber-300"
            >
              Rank Up · {previousTierName} → {after.tierName}
            </span>
          ) : leveledUp ? (
            <span
              data-testid="rank-badge-promotion"
              className="font-hud-mono text-[10px] font-extrabold uppercase tracking-wider text-emerald-300"
            >
              Level Up · Lv.{after.level}
            </span>
          ) : (
            <span className="font-hud-mono text-[10px] text-stone-400 tabular-nums">
              {after.xp} / {after.nextLevelXp} XP
            </span>
          )}
        </div>

        {/* Animated XP Progress Track */}
        <div className="mt-2 h-2 w-full bg-stone-900 border border-white/10 overflow-hidden">
          <div
            className="h-full rank-xp-fill"
            style={{
              width: `${pct}%`,
              background: `linear-gradient(90deg, ${badge.secondaryColor} 0%, ${badge.primaryColor} 100%)`,
              boxShadow: `0 0 12px ${badge.glowColor}`,
            }}
          />
        </div>
      </div>
    </div>
  );
};
