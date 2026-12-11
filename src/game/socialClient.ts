import type { LobbyCharacterId, OutfitId, QuickMatchMode, WeaponId } from './fpsRules';

export type SocialStatus = 'lobby' | 'in_tdm' | 'in_duel';

export interface OnlineSocialUser {
  userId: string;
  name: string;
  characterId: LobbyCharacterId;
  outfitId: OutfitId;
  weaponId: WeaponId;
  status: SocialStatus;
}

export interface SavedFriend {
  userId: string;
  name: string;
  characterId: LobbyCharacterId;
  outfitId: OutfitId;
}

export interface IncomingFriendRequest {
  id: string;
  fromUserId: string;
  fromName: string;
  fromCharacterId: LobbyCharacterId;
  fromOutfitId: OutfitId;
  createdAt: number;
}

export interface IncomingDuelChallenge {
  id: string;
  roomCode: string;
  rounds: number;
  fromUserId: string;
  fromName: string;
  fromCharacterId: LobbyCharacterId;
  fromOutfitId: OutfitId;
  createdAt: number;
}

export interface SocialProfilePayload {
  userId: string;
  name: string;
  characterId: LobbyCharacterId;
  outfitId: OutfitId;
  weaponId: WeaponId;
  status: SocialStatus;
}

export interface QuickMatchStatusEvent {
  searching: boolean;
  mode: QuickMatchMode;
  queueCount: number;
}

export interface QuickMatchFoundEvent {
  roomCode: string;
  roomType: QuickMatchMode;
  matchedNames: string[];
}

export interface SocialClientCallbacks {
  onConnectionChange: (connected: boolean) => void;
  onOnlineList: (users: OnlineSocialUser[]) => void;
  onFriendRequestReceived: (req: IncomingFriendRequest) => void;
  onFriendRequestSent: (toUserId: string, toName: string) => void;
  onFriendAccepted: (friend: SavedFriend) => void;
  onDuelChallengeReceived: (challenge: IncomingDuelChallenge) => void;
  onDuelChallengeSent: (toUserId: string, toName: string, roomCode: string) => void;
  onDuelStart: (roomCode: string, opponentName: string) => void;
  onQuickMatchStatus: (ev: QuickMatchStatusEvent) => void;
  onQuickMatchFound: (ev: QuickMatchFoundEvent) => void;
  onToast: (message: string) => void;
}

export class SocialClient {
  private ws: WebSocket | null = null;
  private callbacks: SocialClientCallbacks;
  private profile: SocialProfilePayload | null = null;
  private closedByUser = false;
  private reconnectTimer: number | null = null;

  constructor(callbacks: SocialClientCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(profile: SocialProfilePayload): void {
    this.profile = { ...profile };
    this.closedByUser = false;
    this.openSocket();
  }

  public updateProfile(partial: Partial<Omit<SocialProfilePayload, 'userId'>>): void {
    if (!this.profile) return;
    this.profile = { ...this.profile, ...partial };
    this.send({
      type: 'social:update_profile',
      name: this.profile.name,
      characterId: this.profile.characterId,
      outfitId: this.profile.outfitId,
      weaponId: this.profile.weaponId,
      status: this.profile.status,
    });
  }

  public sendFriendRequest(toUserId: string): void {
    this.send({
      type: 'social:friend_request',
      toUserId,
    });
  }

  public respondFriendRequest(fromUserId: string, fromName: string, accept: boolean): void {
    this.send({
      type: 'social:friend_respond',
      fromUserId,
      fromName,
      accept,
    });
  }

  public sendDuelChallenge(toUserId: string): void {
    this.send({
      type: 'social:duel_challenge',
      toUserId,
    });
  }

  public respondDuelChallenge(fromUserId: string, roomCode: string, accept: boolean): void {
    this.send({
      type: 'social:duel_respond',
      fromUserId,
      roomCode,
      accept,
    });
  }

  public joinQuickMatch(mode: QuickMatchMode = 'tdm'): void {
    this.send({
      type: 'social:quick_match_join',
      mode,
    });
  }

  public cancelQuickMatch(): void {
    this.send({
      type: 'social:quick_match_cancel',
    });
  }

  public deployQuickMatchNow(mode: QuickMatchMode = 'tdm'): void {
    this.send({
      type: 'social:quick_match_deploy_now',
      mode,
    });
  }

  public disconnect(): void {
    this.closedByUser = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.onmessage = null;
      old.onclose = null;
      old.onerror = null;
      try {
        if (old.readyState === WebSocket.OPEN) {
          old.onopen = null;
          old.close(1000, 'social_disconnect');
        } else if (old.readyState === WebSocket.CONNECTING) {
          old.onopen = () => {
            try {
              old.close(1000, 'social_disconnect');
            } catch {
              // Ignore close errors
            }
          };
        } else {
          old.onopen = null;
        }
      } catch {
        // Ignore close errors
      }
    }
    this.callbacks.onConnectionChange(false);
  }

  private openSocket(): void {
    if (typeof window === 'undefined' || !this.profile) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/social`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws || !this.profile) return;
        this.callbacks.onConnectionChange(true);
        this.send({
          type: 'social:register',
          ...this.profile,
        });
      };

      ws.onmessage = (event) => {
        if (this.ws !== ws) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = msg.type;
        if (type === 'social:online_list' && Array.isArray(msg.users)) {
          this.callbacks.onOnlineList(msg.users as OnlineSocialUser[]);
        } else if (type === 'social:friend_request_received' && msg.request) {
          this.callbacks.onFriendRequestReceived(msg.request as IncomingFriendRequest);
        } else if (type === 'social:friend_request_sent') {
          this.callbacks.onFriendRequestSent(String(msg.toUserId ?? ''), String(msg.toName ?? 'Player'));
        } else if (type === 'social:friend_accepted' && msg.friend) {
          this.callbacks.onFriendAccepted(msg.friend as SavedFriend);
        } else if (type === 'social:duel_challenge_received' && msg.challenge) {
          this.callbacks.onDuelChallengeReceived(msg.challenge as IncomingDuelChallenge);
        } else if (type === 'social:duel_challenge_sent') {
          this.callbacks.onDuelChallengeSent(
            String(msg.toUserId ?? ''),
            String(msg.toName ?? 'Player'),
            String(msg.roomCode ?? ''),
          );
        } else if (type === 'social:duel_start') {
          this.callbacks.onDuelStart(String(msg.roomCode ?? ''), String(msg.opponentName ?? 'Rival'));
        } else if (type === 'social:quick_match_status') {
          this.callbacks.onQuickMatchStatus({
            searching: Boolean(msg.searching),
            mode: msg.mode === 'duel_1v1' ? 'duel_1v1' : 'tdm',
            queueCount: Number(msg.queueCount) || 0,
          });
        } else if (type === 'social:quick_match_found') {
          this.callbacks.onQuickMatchFound({
            roomCode: String(msg.roomCode ?? 'GLOBAL-TDM'),
            roomType: msg.roomType === 'duel_1v1' ? 'duel_1v1' : 'tdm',
            matchedNames: Array.isArray(msg.matchedNames)
              ? msg.matchedNames.map((n) => String(n))
              : [],
          });
        } else if (type === 'social:toast' && typeof msg.message === 'string') {
          this.callbacks.onToast(msg.message);
        }
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
        }
        this.callbacks.onConnectionChange(false);
        if (!this.closedByUser) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.openSocket();
          }, 2500);
        }
      };

      ws.onerror = () => {
        // Handled by onclose auto-reconnect
      };
    } catch {
      this.callbacks.onConnectionChange(false);
    }
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // Ignore transient write failures
      }
    }
  }
}
