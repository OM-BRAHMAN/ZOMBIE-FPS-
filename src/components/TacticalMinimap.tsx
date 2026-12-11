import React from 'react';
import { ARENA_HALF_X, ARENA_HALF_Z, type MinimapSnapshot } from '../game/fpsRules';
import { TDM_MAP_OBSTACLES } from '../game/worldBuilder';

interface TacticalMinimapProps {
  minimap: MinimapSnapshot;
  wave: number;
  compact: boolean;
  minimalMode: boolean;
  mpMode?: boolean;
  redScore?: number;
  blueScore?: number;
  selfTeam?: 'red' | 'blue';
  uavActiveTimer?: number;
}

const SIZE = 120;
const CENTER = SIZE / 2;
const MAP_RADIUS = 54;

export const TacticalMinimap: React.FC<TacticalMinimapProps> = ({
  minimap,
  wave,
  compact,
  minimalMode,
  mpMode = false,
  redScore = 0,
  blueScore = 0,
  selfTeam = 'red',
  uavActiveTimer = 0,
}) => {
  const uavActive = uavActiveTimer > 0;
  const nearestZombieDistance =
    minimap.zombies.length > 0
      ? Math.min(...minimap.zombies.map((z) => z.distance))
      : null;
  const enemyPlayers = minimap.remotePlayers.filter((rp) => rp.team !== selfTeam);
  const nearestEnemyPlayerDistance =
    enemyPlayers.length > 0
      ? Math.min(...enemyPlayers.map((rp) => rp.distance))
      : null;
  const nearestDistance = mpMode ? nearestEnemyPlayerDistance : nearestZombieDistance;
  const hasDangerClose = nearestDistance !== null && nearestDistance <= 7;

  // Map-space to SVG-space scale & heading-up rotation around the player
  const pxPerMeter = MAP_RADIUS / Math.max(1, minimap.radarRange);
  const rotDeg = (minimap.playerYaw * 180) / Math.PI;

  const northPxX = CENTER + minimap.northX * (MAP_RADIUS - 2);
  const northPxY = CENTER + minimap.northY * (MAP_RADIUS - 2);

  return (
    <div
      role="region"
      aria-label="Tactical minimap radar"
      data-testid="tactical-minimap"
      className={`pointer-events-none select-none overflow-hidden border shadow-lg ${
        compact ? 'w-[96px]' : 'w-[138px]'
      }`}
      style={{
        backgroundColor: 'rgba(14, 18, 22, 0.82)',
        borderColor: uavActive
          ? 'rgba(34, 211, 238, 0.9)'
          : hasDangerClose
            ? 'rgba(239, 68, 68, 0.78)'
            : 'rgba(255, 255, 255, 0.28)',
      }}
    >
      {/* BGMI-style square satellite tactical map */}
      <div className="relative w-full aspect-square overflow-hidden">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="w-full h-full block"
          aria-hidden="true"
        >
          <defs>
            <clipPath id="tdm-minimap-clip">
              <rect x="0" y="0" width={SIZE} height={SIZE} />
            </clipPath>
            <pattern id="tdm-outer-grid" width="12" height="12" patternUnits="userSpaceOnUse">
              <path
                d="M 12 0 L 0 0 0 12"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>

          {/* Outer out-of-bounds tactical terrain grid */}
          <rect x="0" y="0" width={SIZE} height={SIZE} fill="#212624" />
          <rect x="0" y="0" width={SIZE} height={SIZE} fill="url(#tdm-outer-grid)" />

          {/* Live heading-up TDM arena floorplan projected around player */}
          <g clipPath="url(#tdm-minimap-clip)">
            <g
              transform={`translate(${CENTER} ${CENTER}) rotate(${rotDeg.toFixed(2)}) scale(${pxPerMeter.toFixed(4)}) translate(${(-minimap.playerX).toFixed(2)} ${(-minimap.playerZ).toFixed(2)})`}
            >
              {/* Main TDM courtyard concrete floor */}
              <rect
                x={-ARENA_HALF_X}
                y={-ARENA_HALF_Z}
                width={ARENA_HALF_X * 2}
                height={ARENA_HALF_Z * 2}
                fill="#52564e"
                stroke="#9a4b3c"
                strokeWidth={1.3}
              />

              {/* Subtle 8m tactical grid lines across TDM floor */}
              {[-24, -16, -8, 0, 8, 16, 24].map((gx) => (
                <line
                  key={`gx-${gx}`}
                  x1={gx}
                  y1={-ARENA_HALF_Z}
                  x2={gx}
                  y2={ARENA_HALF_Z}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={0.28}
                />
              ))}
              {[-32, -24, -16, -8, 0, 8, 16, 24, 32].map((gz) => (
                <line
                  key={`gz-${gz}`}
                  x1={-ARENA_HALF_X}
                  y1={gz}
                  x2={ARENA_HALF_X}
                  y2={gz}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={0.28}
                />
              ))}

              {/* Team Blue (North) & Team Red (South) base zones */}
              <rect
                x={-21.5}
                y={-40}
                width={43}
                height={7.5}
                fill="rgba(59, 130, 246, 0.24)"
              />
              <rect
                x={-21.5}
                y={32.5}
                width={43}
                height={7.5}
                fill="rgba(239, 68, 68, 0.24)"
              />

              {/* Actual TDM walls, central brick stronghold, shipping containers & wooden crates */}
              {TDM_MAP_OBSTACLES.map((box, idx) => {
                const w = box.maxX - box.minX;
                const h = box.maxZ - box.minZ;
                const isCenterBrick = idx < 6;
                const isContainer = idx >= TDM_MAP_OBSTACLES.length - 4;
                const isCrate = idx >= TDM_MAP_OBSTACLES.length - 14 && !isContainer;
                const fill = isCenterBrick
                  ? '#9c4b3c'
                  : isContainer
                    ? '#a33c2e'
                    : isCrate
                      ? '#997a49'
                      : '#7f837d';
                return (
                  <rect
                    key={idx}
                    x={box.minX}
                    y={box.minZ}
                    width={w}
                    height={h}
                    fill={fill}
                    stroke="rgba(12, 14, 18, 0.55)"
                    strokeWidth={0.25}
                  />
                );
              })}
            </g>

            {/* Forward player vision cone (warm golden BGMI FOV wedge) */}
            <path
              d={`M ${CENTER} ${CENTER} L ${CENTER - 26} ${CENTER - 46} L ${CENTER + 26} ${CENTER - 46} Z`}
              fill="rgba(250, 204, 21, 0.16)"
            />

            {/* Supply Pickups (HP Medkits = emerald cross, Ammo Crates = gold square) */}
            {minimap.pickups.map((p) => {
              const px = CENTER + p.x * (MAP_RADIUS - 4);
              const py = CENTER + p.y * (MAP_RADIUS - 4);
              if (p.type === 'hp') {
                return (
                  <g key={`p-${p.id}`} opacity={p.clamped ? 0.7 : 0.98}>
                    <rect x={px - 2.8} y={py - 1} width="5.6" height="2" fill="#34d399" />
                    <rect x={px - 1} y={py - 2.8} width="2" height="5.6" fill="#34d399" />
                  </g>
                );
              }
              return (
                <rect
                  key={`p-${p.id}`}
                  x={px - 2.4}
                  y={py - 2.4}
                  width="4.8"
                  height="4.8"
                  fill="#facc15"
                  stroke="#0c0f14"
                  strokeWidth="0.7"
                  opacity={p.clamped ? 0.7 : 0.98}
                />
              );
            })}

            {/* Living Zombie Blips (Walker/Runner/Brute + Magenta-ringed Monster_001 apex) */}
            {minimap.zombies.map((z) => {
              const zx = CENTER + z.x * (MAP_RADIUS - 3);
              const zy = CENTER + z.y * (MAP_RADIUS - 3);
              const isClose = z.distance <= 7;
              const isMonster = z.archetype === 'monster';
              const isBrute = z.archetype === 'brute';
              const isRunner = z.archetype === 'runner';
              const r = z.clamped ? 2.6 : isMonster ? 4.5 : isBrute ? 4.2 : isRunner ? 3.2 : 3.4;
              const fill = isMonster
                ? '#e879f9'
                : isRunner
                  ? '#fb923c'
                  : isBrute
                    ? '#dc2626'
                    : '#ef4444';

              return (
                <g key={z.id} data-testid="minimap-zombie-blip" opacity={z.clamped ? 0.75 : 1}>
                  {(isClose || isBrute || isMonster) && !z.clamped && (
                    <circle
                      cx={zx}
                      cy={zy}
                      r={r + 2.4}
                      fill="none"
                      stroke={
                        isMonster
                          ? 'rgba(232, 121, 249, 0.9)'
                          : isClose
                            ? 'rgba(248, 113, 113, 0.9)'
                            : 'rgba(220, 38, 38, 0.7)'
                      }
                      strokeWidth="1.1"
                    />
                  )}
                  <circle
                    cx={zx}
                    cy={zy}
                    r={r}
                    fill={fill}
                    stroke="#0b0e14"
                    strokeWidth="0.9"
                  />
                </g>
              );
            })}

            {/* Live Remote Multiplayer Players (Team Red = crimson, Team Blue = sky blue) */}
            {minimap.remotePlayers.map((rp) => {
              const rx = CENTER + rp.x * (MAP_RADIUS - 3);
              const ry = CENTER + rp.y * (MAP_RADIUS - 3);
              const isTeammate = rp.team === selfTeam;
              const fill = rp.team === 'red' ? '#ef4444' : '#3b82f6';
              return (
                <g
                  key={`rp-${rp.id}`}
                  data-testid="minimap-remote-player-blip"
                  opacity={rp.clamped ? 0.78 : 1}
                >
                  {isTeammate && !rp.clamped && (
                    <circle
                      cx={rx}
                      cy={ry}
                      r={5.8}
                      fill="none"
                      stroke="rgba(255, 255, 255, 0.7)"
                      strokeWidth="1"
                    />
                  )}
                  <polygon
                    points={`${rx},${ry - 4.4} ${rx + 4.4},${ry} ${rx},${ry + 4.4} ${rx - 4.4},${ry}`}
                    fill={fill}
                    stroke="#ffffff"
                    strokeWidth="1.1"
                  />
                </g>
              );
            })}

            {/* Rotating North compass badge near edge */}
            <text
              x={Math.max(8, Math.min(SIZE - 8, northPxX))}
              y={Math.max(10, Math.min(SIZE - 4, northPxY + 3))}
              textAnchor="middle"
              fill="#facc15"
              fontSize="8"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
              stroke="#0c0f14"
              strokeWidth="2"
              paintOrder="stroke"
            >
              N
            </text>

            {/* Live UAV Radar Sweep Ring & Rotating Beam when UAV Scorestreak is Active */}
            {uavActive && (
              <g data-testid="minimap-uav-sweep">
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={MAP_RADIUS * 0.52}
                  fill="none"
                  stroke="rgba(34, 211, 238, 0.42)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={MAP_RADIUS * 0.92}
                  fill="none"
                  stroke="rgba(34, 211, 238, 0.65)"
                  strokeWidth="1.2"
                />
                <g transform={`rotate(${((uavActiveTimer * 180) % 360).toFixed(1)} ${CENTER} ${CENTER})`}>
                  <path
                    d={`M ${CENTER} ${CENTER} L ${CENTER} ${CENTER - MAP_RADIUS} A ${MAP_RADIUS} ${MAP_RADIUS} 0 0 1 ${CENTER + MAP_RADIUS * 0.55} ${CENTER - MAP_RADIUS * 0.83} Z`}
                    fill="rgba(34, 211, 238, 0.22)"
                  />
                  <line
                    x1={CENTER}
                    y1={CENTER}
                    x2={CENTER}
                    y2={CENTER - MAP_RADIUS}
                    stroke="#22d3ee"
                    strokeWidth="1.5"
                  />
                </g>
              </g>
            )}

            {/* BGMI-style Player Position & Heading Marker (centered, pointing straight up) */}
            <g data-testid="minimap-player-marker">
              <polygon
                points={`${CENTER},${CENTER - 7} ${CENTER + 5},${CENTER + 5} ${CENTER},${CENTER + 2.2} ${CENTER - 5},${CENTER + 5}`}
                fill="#facc15"
                stroke="#0b0e14"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </svg>
        {uavActive && (
          <div
            data-testid="minimap-uav-badge"
            className="absolute top-1 left-1 px-1 py-0.5 bg-cyan-950/90 border border-cyan-400/75 font-hud-mono text-[8px] font-extrabold text-cyan-200 leading-none"
          >
            UAV {Math.ceil(uavActiveTimer)}s
          </div>
        )}
      </div>

      {/* BGMI-style compact alert / wave / TDM score readout footer directly beneath square minimap */}
      {!minimalMode && (
        <div
          className="flex items-center justify-between px-1.5 py-0.5 border-t border-white/15 font-hud-mono text-[9px] font-bold tracking-wider uppercase"
          style={{
            backgroundColor: hasDangerClose
              ? 'rgba(185, 28, 28, 0.88)'
              : 'rgba(14, 18, 22, 0.9)',
          }}
        >
          {mpMode ? (
            <>
              <span className="flex items-center gap-1">
                <span className="text-red-400">R{redScore}</span>
                <span className="text-stone-400">-</span>
                <span className="text-sky-400">B{blueScore}</span>
              </span>
              <span
                data-testid="minimap-threat-readout"
                className={hasDangerClose ? 'text-white' : 'text-emerald-300'}
              >
                {nearestDistance !== null && nearestDistance <= 14
                  ? `${Math.round(nearestDistance)}m`
                  : `${minimap.remotePlayers.length + 1} ON`}
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1 text-white">
                <span
                  className="inline-flex items-center justify-center w-3 h-3 text-[8px] font-extrabold text-white"
                  style={{ backgroundColor: hasDangerClose ? '#ef4444' : '#dc2626' }}
                >
                  !
                </span>
                <span>W{wave}</span>
              </span>
              <span
                data-testid="minimap-threat-readout"
                className={hasDangerClose ? 'text-white' : 'text-amber-300'}
              >
                {nearestDistance !== null && nearestDistance <= 14
                  ? `${Math.round(nearestDistance)}m`
                  : `${minimap.zombies.length} ${compact ? 'Z' : 'LEFT'}`}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
};
