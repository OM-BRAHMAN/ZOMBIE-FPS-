import React, { useState } from 'react';
import { getLobbyCharacterPreset, getOutfitPreset } from '../game/fpsRules';
import type {
  IncomingDuelChallenge,
  IncomingFriendRequest,
  OnlineSocialUser,
  SavedFriend,
} from '../game/socialClient';

interface SocialFriendsModalProps {
  open: boolean;
  selfUserId: string;
  selfName: string;
  connected: boolean;
  onlineUsers: OnlineSocialUser[];
  friends: SavedFriend[];
  friendRequests: IncomingFriendRequest[];
  duelChallenges: IncomingDuelChallenge[];
  sentFriendIds: string[];
  sentChallengeIds: string[];
  onClose: () => void;
  onSendFriendRequest: (toUserId: string) => void;
  onRespondFriendRequest: (req: IncomingFriendRequest, accept: boolean) => void;
  onSendDuelChallenge: (toUserId: string) => void;
  onRespondDuelChallenge: (challenge: IncomingDuelChallenge, accept: boolean) => void;
  onRemoveFriend: (friendUserId: string) => void;
  onQuickCreateDuelRoom: () => void;
}

type SocialTab = 'online' | 'friends' | 'requests';

export const SocialFriendsModal: React.FC<SocialFriendsModalProps> = ({
  open,
  selfUserId,
  selfName,
  connected,
  onlineUsers,
  friends,
  friendRequests,
  duelChallenges,
  sentFriendIds,
  sentChallengeIds,
  onClose,
  onSendFriendRequest,
  onRespondFriendRequest,
  onSendDuelChallenge,
  onRespondDuelChallenge,
  onRemoveFriend,
  onQuickCreateDuelRoom,
}) => {
  const [tab, setTab] = useState<SocialTab>('online');
  const [search, setSearch] = useState('');

  if (!open) return null;

  const friendIdSet = new Set(friends.map((f) => f.userId));
  const onlineById = new Map(onlineUsers.map((u) => [u.userId, u]));
  const otherOnlineUsers = onlineUsers.filter((u) => u.userId !== selfUserId);
  const query = search.trim().toLowerCase();

  const filteredOnline = query
    ? otherOnlineUsers.filter((u) => u.name.toLowerCase().includes(query))
    : otherOnlineUsers;

  const filteredFriends = query
    ? friends.filter((f) => f.name.toLowerCase().includes(query))
    : friends;

  const totalPending = friendRequests.length + duelChallenges.length;

  const statusLabel = (status: OnlineSocialUser['status']) => {
    if (status === 'in_duel') return 'In 1v1 Cage';
    if (status === 'in_tdm') return 'In TDM Match';
    return 'In Lobby';
  };

  return (
    <div
      data-testid="social-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(8, 11, 16, 0.86)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Friends and 1v1 Red Cage Hub"
        data-testid="social-friends-dialog"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col tactical-panel border text-stone-100 shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'rgba(13, 18, 26, 0.98)',
          borderColor: 'rgba(239, 68, 68, 0.55)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wider text-white">
                Squad Friends &amp; 1v1 Red Cage
              </h2>
              <span
                className="px-2 py-0.5 font-hud-mono text-[9px] font-bold uppercase tracking-wider border"
                style={{
                  backgroundColor: connected ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                  borderColor: connected ? 'rgba(52, 211, 153, 0.6)' : 'rgba(251, 191, 36, 0.6)',
                  color: connected ? '#6ee7b7' : '#fde047',
                }}
              >
                {connected ? `${onlineUsers.length} LIVE` : 'CONNECTING'}
              </span>
            </div>
            <p className="font-hud-mono text-[10px] sm:text-[11px] text-stone-400 mt-0.5">
              You: <strong className="text-amber-300">{selfName}</strong> · Send Friend Requests &amp; 5-Round 1v1 Red Cage Challenges
            </p>
          </div>

          <button
            type="button"
            data-testid="btn-social-close"
            onClick={onClose}
            className="tactical-btn min-h-[36px] px-4 bg-stone-800 hover:bg-stone-700 text-stone-100 font-display text-xs font-bold uppercase tracking-wider shrink-0"
          >
            Close
          </button>
        </div>

        {/* Navigation Tabs + Quick 1v1 Room Create */}
        <div className="px-4 pt-3 sm:px-6 flex flex-wrap items-center justify-between gap-2">
          <div className="grid grid-cols-3 gap-1 p-1 bg-stone-950/90 border border-white/10 flex-1 min-w-[240px]">
            <button
              type="button"
              data-testid="tab-social-online"
              onClick={() => setTab('online')}
              className="py-1.5 px-2 font-display text-[11px] font-bold uppercase tracking-wider transition-colors"
              style={{
                backgroundColor: tab === 'online' ? '#f59e0b' : 'transparent',
                color: tab === 'online' ? '#0c0f14' : '#cbd5e1',
              }}
            >
              Online ({otherOnlineUsers.length})
            </button>
            <button
              type="button"
              data-testid="tab-social-friends"
              onClick={() => setTab('friends')}
              className="py-1.5 px-2 font-display text-[11px] font-bold uppercase tracking-wider transition-colors"
              style={{
                backgroundColor: tab === 'friends' ? '#f59e0b' : 'transparent',
                color: tab === 'friends' ? '#0c0f14' : '#cbd5e1',
              }}
            >
              Friends ({friends.length})
            </button>
            <button
              type="button"
              data-testid="tab-social-requests"
              onClick={() => setTab('requests')}
              className="py-1.5 px-2 font-display text-[11px] font-bold uppercase tracking-wider transition-colors relative"
              style={{
                backgroundColor: tab === 'requests' ? '#ef4444' : 'transparent',
                color: tab === 'requests' ? '#ffffff' : totalPending > 0 ? '#fca5a5' : '#cbd5e1',
              }}
            >
              Requests {totalPending > 0 ? `(${totalPending})` : ''}
            </button>
          </div>

          <button
            type="button"
            data-testid="btn-create-1v1-room"
            onClick={onQuickCreateDuelRoom}
            className="tactical-btn min-h-[36px] px-3.5 bg-red-600 hover:bg-red-500 text-white font-display text-[11px] font-extrabold uppercase tracking-wider shrink-0"
          >
            + Host 1v1 Red Cage
          </button>
        </div>

        {/* Search bar (Online & Friends tabs) */}
        {tab !== 'requests' && (
          <div className="px-4 pt-2.5 sm:px-6">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'online' ? 'Search online players...' : 'Search friends...'}
              className="w-full px-3 py-2 bg-stone-900/90 border border-white/15 focus:border-amber-400 focus:outline-none font-hud-mono text-xs text-white placeholder:text-stone-500"
            />
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 modal-scroll px-4 py-3 sm:px-6 space-y-2.5">
          {tab === 'online' && (
            <>
              {filteredOnline.length === 0 ? (
                <div className="p-6 border border-white/10 bg-stone-900/60 text-center">
                  <div className="font-display text-sm font-bold uppercase tracking-wider text-stone-200">
                    No other operatives online right now
                  </div>
                  <p className="font-hud-mono text-[11px] text-stone-400 mt-1">
                    Open the game on another phone or browser tab, or click &ldquo;+ Host 1v1 Red Cage&rdquo; to create a private 5-round duel room code!
                  </p>
                </div>
              ) : (
                filteredOnline.map((u) => {
                  const outfit = getOutfitPreset(u.outfitId);
                  const char = getLobbyCharacterPreset(u.characterId);
                  const isFriend = friendIdSet.has(u.userId);
                  const friendSent = sentFriendIds.includes(u.userId);
                  const duelSent = sentChallengeIds.includes(u.userId);

                  return (
                    <div
                      key={u.userId}
                      data-testid={`social-online-user-${u.userId}`}
                      className="p-3 border border-white/15 bg-stone-900/80 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 border border-white/35 shrink-0 flex items-center justify-center font-display text-xs font-extrabold text-white"
                          style={{ backgroundColor: outfit.swatchColor }}
                        >
                          {u.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold uppercase tracking-wide text-white truncate">
                              {u.name}
                            </span>
                            {isFriend && (
                              <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/45 font-hud-mono text-[9px] font-bold text-emerald-300 uppercase">
                                Friend
                              </span>
                            )}
                          </div>
                          <div className="font-hud-mono text-[10px] text-stone-400 truncate">
                            {char.name} · {outfit.name} ·{' '}
                            <span className={u.status === 'lobby' ? 'text-emerald-300' : 'text-amber-300'}>
                              {statusLabel(u.status)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isFriend && (
                          <button
                            type="button"
                            disabled={friendSent}
                            data-testid={`btn-add-friend-${u.userId}`}
                            onClick={() => onSendFriendRequest(u.userId)}
                            className="tactical-btn px-3 py-1.5 border font-display text-[11px] font-bold uppercase tracking-wider transition-colors"
                            style={{
                              backgroundColor: friendSent
                                ? 'rgba(255, 255, 255, 0.06)'
                                : 'rgba(16, 185, 129, 0.18)',
                              borderColor: friendSent
                                ? 'rgba(255, 255, 255, 0.15)'
                                : 'rgba(52, 211, 153, 0.65)',
                              color: friendSent ? '#94a3b8' : '#6ee7b7',
                            }}
                          >
                            {friendSent ? 'Requested' : '+ Add Friend'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={duelSent}
                          data-testid={`btn-challenge-1v1-${u.userId}`}
                          onClick={() => onSendDuelChallenge(u.userId)}
                          className="tactical-btn px-3 py-1.5 border font-display text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                          style={{
                            backgroundColor: duelSent
                              ? 'rgba(239, 68, 68, 0.2)'
                              : 'rgba(220, 38, 38, 0.92)',
                            borderColor: duelSent ? 'rgba(248, 113, 113, 0.45)' : '#fca5a5',
                            color: '#ffffff',
                          }}
                        >
                          {duelSent ? 'Sent 1v1...' : '1v1 Cage (5R)'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'friends' && (
            <>
              {filteredFriends.length === 0 ? (
                <div className="p-6 border border-white/10 bg-stone-900/60 text-center">
                  <div className="font-display text-sm font-bold uppercase tracking-wider text-stone-200">
                    No squad friends added yet
                  </div>
                  <p className="font-hud-mono text-[11px] text-stone-400 mt-1">
                    Open the Online tab to send a Friend Request to any live player!
                  </p>
                </div>
              ) : (
                filteredFriends.map((f) => {
                  const live = onlineById.get(f.userId);
                  const outfit = getOutfitPreset(live?.outfitId ?? f.outfitId);
                  const duelSent = sentChallengeIds.includes(f.userId);
                  return (
                    <div
                      key={f.userId}
                      data-testid={`social-friend-row-${f.userId}`}
                      className="p-3 border border-white/15 bg-stone-900/80 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 border border-white/35 shrink-0 flex items-center justify-center font-display text-xs font-extrabold text-white relative"
                          style={{ backgroundColor: outfit.swatchColor }}
                        >
                          {(live?.name ?? f.name).slice(0, 2).toUpperCase()}
                          <span
                            className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-stone-950"
                            style={{ backgroundColor: live ? '#34d399' : '#64748b' }}
                          />
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold uppercase tracking-wide text-white truncate">
                            {live?.name ?? f.name}
                          </div>
                          <div className="font-hud-mono text-[10px] text-stone-400">
                            {outfit.name} ·{' '}
                            <span className={live ? 'text-emerald-300' : 'text-stone-500'}>
                              {live ? statusLabel(live.status) : 'Offline'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={!live || duelSent}
                          data-testid={`btn-friend-challenge-${f.userId}`}
                          onClick={() => onSendDuelChallenge(f.userId)}
                          className="tactical-btn px-3 py-1.5 border font-display text-[11px] font-extrabold uppercase tracking-wider transition-colors disabled:opacity-45"
                          style={{
                            backgroundColor: live ? 'rgba(220, 38, 38, 0.92)' : 'rgba(30, 41, 59, 0.7)',
                            borderColor: live ? '#fca5a5' : 'rgba(255,255,255,0.15)',
                            color: '#ffffff',
                          }}
                        >
                          {duelSent ? 'Sent...' : '1v1 Cage (5R)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(f.userId)}
                          className="px-2.5 py-1.5 border border-white/15 hover:border-red-400/60 bg-stone-950/70 font-hud-mono text-[10px] text-stone-400 hover:text-red-300 uppercase"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'requests' && (
            <div className="space-y-3">
              {duelChallenges.length > 0 && (
                <div className="space-y-2">
                  <div className="font-hud-mono text-[10px] font-bold uppercase tracking-widest text-red-400">
                    Incoming 1v1 Red Cage Challenges (5 Rounds)
                  </div>
                  {duelChallenges.map((c) => {
                    const outfit = getOutfitPreset(c.fromOutfitId);
                    return (
                      <div
                        key={c.id}
                        data-testid={`incoming-duel-${c.fromUserId}`}
                        className="p-3 border border-red-400/65 bg-red-950/35 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
                            {c.fromName} challenged you to 1v1 Red Cage!
                          </div>
                          <div className="font-hud-mono text-[10px] text-red-200/90 mt-0.5">
                            {c.rounds} Rounds · 5s Red Cage Lock · Outfit: {outfit.name} · Room {c.roomCode}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid={`btn-accept-duel-${c.fromUserId}`}
                            onClick={() => onRespondDuelChallenge(c, true)}
                            className="tactical-btn px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white font-display text-xs font-extrabold uppercase tracking-wider"
                          >
                            Accept 1v1
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondDuelChallenge(c, false)}
                            className="tactical-btn px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 font-display text-xs font-bold uppercase"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {friendRequests.length > 0 && (
                <div className="space-y-2">
                  <div className="font-hud-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    Incoming Friend Requests
                  </div>
                  {friendRequests.map((req) => {
                    const outfit = getOutfitPreset(req.fromOutfitId);
                    return (
                      <div
                        key={req.id}
                        data-testid={`incoming-friend-${req.fromUserId}`}
                        className="p-3 border border-amber-400/50 bg-amber-950/25 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-display text-sm font-bold uppercase tracking-wider text-white">
                            {req.fromName} wants to be your Friend
                          </div>
                          <div className="font-hud-mono text-[10px] text-stone-300 mt-0.5">
                            Wearing: {outfit.name}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid={`btn-accept-friend-${req.fromUserId}`}
                            onClick={() => onRespondFriendRequest(req, true)}
                            className="tactical-btn px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-display text-xs font-extrabold uppercase tracking-wider"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(req, false)}
                            className="tactical-btn px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 font-display text-xs font-bold uppercase"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {duelChallenges.length === 0 && friendRequests.length === 0 && (
                <div className="p-6 border border-white/10 bg-stone-900/60 text-center font-hud-mono text-xs text-stone-400">
                  No pending friend requests or 1v1 challenges right now.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface SocialInviteToastProps {
  challenge: IncomingDuelChallenge | null;
  friendRequest: IncomingFriendRequest | null;
  toastText: string | null;
  onAcceptDuel: (c: IncomingDuelChallenge) => void;
  onDeclineDuel: (c: IncomingDuelChallenge) => void;
  onAcceptFriend: (req: IncomingFriendRequest) => void;
  onDeclineFriend: (req: IncomingFriendRequest) => void;
}

export const SocialInviteToast: React.FC<SocialInviteToastProps> = ({
  challenge,
  friendRequest,
  toastText,
  onAcceptDuel,
  onDeclineDuel,
  onAcceptFriend,
  onDeclineFriend,
}) => {
  if (!challenge && !friendRequest && !toastText) return null;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 w-[92vw] max-w-md pointer-events-none">
      {challenge && (
        <div
          data-testid="toast-duel-challenge"
          className="pointer-events-auto w-full p-3.5 border-2 border-red-500 bg-stone-950/95 shadow-2xl duel-pop-in"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-hud-mono text-[10px] font-extrabold uppercase tracking-[0.18em] text-red-400">
              1v1 RED CAGE CHALLENGE · 5 ROUNDS
            </span>
            <span className="font-hud-mono text-[10px] text-amber-300">{challenge.roomCode}</span>
          </div>
          <div className="font-display text-base font-extrabold uppercase tracking-wide text-white mt-1">
            {challenge.fromName} challenges you!
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              data-testid="btn-toast-accept-duel"
              onClick={() => onAcceptDuel(challenge)}
              className="tactical-btn flex-1 py-2 bg-red-600 hover:bg-red-500 text-white font-display text-xs font-extrabold uppercase tracking-wider"
            >
              Accept &amp; Enter Cage
            </button>
            <button
              type="button"
              data-testid="btn-toast-decline-duel"
              onClick={() => onDeclineDuel(challenge)}
              className="tactical-btn px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 font-display text-xs font-bold uppercase"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {!challenge && friendRequest && (
        <div
          data-testid="toast-friend-request"
          className="pointer-events-auto w-full p-3.5 border border-amber-400/80 bg-stone-950/95 shadow-2xl duel-pop-in"
        >
          <div className="font-hud-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-300">
            NEW FRIEND REQUEST
          </div>
          <div className="font-display text-sm font-bold uppercase tracking-wide text-white mt-0.5">
            {friendRequest.fromName} added you as a friend
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              data-testid="btn-toast-accept-friend"
              onClick={() => onAcceptFriend(friendRequest)}
              className="tactical-btn flex-1 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-display text-xs font-extrabold uppercase tracking-wider"
            >
              Accept Friend
            </button>
            <button
              type="button"
              onClick={() => onDeclineFriend(friendRequest)}
              className="tactical-btn px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 font-display text-xs font-bold uppercase"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {toastText && (
        <div
          data-testid="social-status-toast"
          className="px-4 py-2 border border-amber-400/60 bg-stone-950/95 font-hud-mono text-xs font-bold text-amber-200 shadow-xl duel-pop-in"
        >
          {toastText}
        </div>
      )}
    </div>
  );
};
