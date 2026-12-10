import React, { useCallback, useEffect, useState } from 'react';
import { sanitizePlayerName, sanitizeRoomCode, type QuickMatchMode } from '../game/fpsRules';

interface LiveRoomSummary {
  roomCode: string;
  players: number;
  maxPlayers: number;
  redScore: number;
  blueScore: number;
}

interface MultiplayerLobbyModalProps {
  open: boolean;
  confirmedPlayerName: string;
  initialRoomCode?: string;
  connectionError: string | null;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onStartQuickMatch: (mode: QuickMatchMode) => void;
  onClose: () => void;
}

function generatePrivateRoomCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `DW-${num}`;
}

export const MultiplayerLobbyModal: React.FC<MultiplayerLobbyModalProps> = ({
  open,
  confirmedPlayerName,
  initialRoomCode,
  connectionError,
  onJoinRoom,
  onStartQuickMatch,
  onClose,
}) => {
  const [roomCode, setRoomCode] = useState<string>(() =>
    initialRoomCode ? sanitizeRoomCode(initialRoomCode) : 'GLOBAL-TDM',
  );
  const [rooms, setRooms] = useState<LiveRoomSummary[]>([]);
  const [totalOnline, setTotalOnline] = useState<number>(0);
  const [loadingRooms, setLoadingRooms] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(sanitizeRoomCode(initialRoomCode));
    }
  }, [initialRoomCode]);

  const fetchRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        onlinePlayers?: number;
        rooms?: LiveRoomSummary[];
      };
      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
      setTotalOnline(typeof data.onlinePlayers === 'number' ? data.onlinePlayers : 0);
    } catch {
      // Server may be restarting; silent fallback
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void fetchRooms();
    const timer = window.setInterval(() => {
      void fetchRooms();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [open, fetchRooms]);

  if (!open) return null;

  const cleanName = sanitizePlayerName(confirmedPlayerName);
  const cleanRoom = sanitizeRoomCode(roomCode);

  const handleDeploy = (targetRoom?: string) => {
    const finalName = sanitizePlayerName(confirmedPlayerName);
    const finalRoom = sanitizeRoomCode(targetRoom ?? roomCode);
    onJoinRoom(finalRoom, finalName);
  };

  const handleCopyInvite = async () => {
    const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(cleanRoom)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Fallback for restricted clipboard environments
      setCopiedLink(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 11, 16, 0.86)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Online Multiplayer Lobby"
        data-testid="multiplayer-lobby-dialog"
        className="w-full max-w-lg max-h-[90dvh] modal-scroll tactical-panel border p-5 sm:p-6 text-stone-100 shadow-2xl"
        style={{
          backgroundColor: 'rgba(14, 19, 27, 0.98)',
          borderColor: 'rgba(16, 185, 129, 0.45)',
        }}
      >
        <div className="flex items-start justify-between gap-3 pb-3.5 mb-4 border-b border-white/10">
          <div>
            <div className="font-hud-mono text-[10px] uppercase tracking-[0.2em] text-emerald-400">
              DEADLY WORLD · LIVE ONLINE TDM
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wider text-white">
              Online Multiplayer
            </h2>
            <p className="text-[11px] font-hud-mono text-stone-400 mt-0.5">
              Play across Delhi, Mumbai &amp; anywhere · Team Red vs Team Blue
            </p>
          </div>
          <button
            type="button"
            data-testid="btn-mp-close"
            onClick={onClose}
            className="tactical-btn min-h-[36px] px-3.5 bg-stone-800 hover:bg-stone-700 text-stone-200 font-display font-bold text-xs uppercase tracking-wider shrink-0"
          >
            Back
          </button>
        </div>

        {connectionError && (
          <div
            role="alert"
            className="mb-4 px-3 py-2 border border-red-500/60 bg-red-950/60 text-xs font-hud-mono text-red-200"
          >
            {connectionError}
          </div>
        )}

        {/* Confirmed Operative Callsign (Synced from Login) & Room Code */}
        <div className="space-y-3.5 mb-4">
          <div className="px-3 py-2.5 bg-stone-900/95 border border-emerald-500/35 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-hud-mono uppercase tracking-wider text-stone-400">
                Verified Online Callsign
              </div>
              <div
                data-testid="mp-confirmed-name"
                className="font-display text-base font-bold uppercase tracking-wider text-white mt-0.5"
              >
                {cleanName}
              </div>
            </div>
            <span className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-400/50 font-hud-mono text-[10px] font-bold uppercase text-emerald-300">
              Synced from Login
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="mp-room-code-input"
                className="text-[11px] font-hud-mono uppercase tracking-wider text-stone-300"
              >
                Room Code (Same Code = Same Match)
              </label>
              <button
                type="button"
                data-testid="btn-mp-generate-room"
                onClick={() => setRoomCode(generatePrivateRoomCode())}
                className="text-[10px] font-hud-mono uppercase tracking-wider text-amber-400 hover:text-amber-300"
              >
                + Private Code
              </button>
            </div>
            <div className="flex gap-2">
              <input
                id="mp-room-code-input"
                type="text"
                data-testid="input-mp-room"
                maxLength={12}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="GLOBAL-TDM"
                className="flex-1 px-3 py-2.5 bg-stone-900 border border-white/15 focus:border-emerald-400 focus:outline-none font-hud-mono text-sm uppercase tracking-wider text-white"
              />
              <button
                type="button"
                data-testid="btn-mp-copy-invite"
                onClick={handleCopyInvite}
                className="tactical-btn px-3.5 bg-stone-800 hover:bg-stone-700 border border-white/15 text-[11px] font-display font-bold uppercase tracking-wider text-amber-300 whitespace-nowrap"
              >
                {copiedLink ? 'Link Copied!' : 'Copy Invite'}
              </button>
            </div>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
          <button
            type="button"
            data-testid="btn-mp-deploy"
            onClick={() => handleDeploy(cleanRoom)}
            className="tactical-btn min-h-[46px] px-4 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-display font-bold text-sm uppercase tracking-[0.14em] shadow-lg transition-colors"
          >
            Join Room {cleanRoom}
          </button>
          <button
            type="button"
            data-testid="btn-mp-quick-match"
            onClick={() => {
              onClose();
              onStartQuickMatch('tdm');
            }}
            className="tactical-btn min-h-[46px] px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold text-sm uppercase tracking-[0.14em] shadow-lg transition-colors"
          >
            Quick Match (Auto-Pair)
          </button>
        </div>

        {/* Active Live Rooms List */}
        <div className="border border-white/10 bg-stone-950/70 p-3 mb-3">
          <div className="flex items-center justify-between mb-2">
            <span className="font-hud-mono text-[10px] uppercase tracking-wider text-stone-300">
              Active Rooms · {totalOnline} Online
            </span>
            <button
              type="button"
              onClick={() => void fetchRooms()}
              className="font-hud-mono text-[10px] uppercase tracking-wider text-emerald-400 hover:text-emerald-300"
            >
              {loadingRooms ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {rooms.length === 0 ? (
            <p className="text-[11px] font-hud-mono text-stone-400 py-2">
              No active rooms yet — click Quick Match or Join Room to host the first match as{' '}
              <span className="text-white">{cleanName}</span>.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {rooms.map((r) => (
                <div
                  key={r.roomCode}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-stone-900/90 border border-white/10 text-xs font-hud-mono"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-white truncate">{r.roomCode}</span>
                    <span className="text-[10px] text-emerald-400">
                      {r.players}/{r.maxPlayers}
                    </span>
                    <span className="text-[10px] text-stone-400">
                      R {r.redScore} - {r.blueScore} B
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeploy(r.roomCode)}
                    className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-300 text-[10px] font-bold uppercase"
                  >
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-[11px] text-stone-400 leading-relaxed">
          Share the app link using <span className="text-amber-300 font-semibold">Copy Invite</span>{' '}
          with your friend in Delhi or Mumbai. Both players join the exact same 3D TDM arena with live guns, frag grenades, and medkits.
        </p>
      </div>
    </div>
  );
};
