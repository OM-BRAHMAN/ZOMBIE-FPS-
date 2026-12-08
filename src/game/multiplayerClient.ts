import { sanitizePlayerName, sanitizeRoomCode, type WeaponId } from './fpsRules';

export type TeamId = 'red' | 'blue';

export interface RemotePlayerState {
  id: string;
  name: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouch: boolean;
  weaponId: WeaponId;
  hp: number;
  maxHp: number;
  alive: boolean;
  kills: number;
  deaths: number;
}

export interface KillFeedEntry {
  id: number;
  attackerName: string;
  attackerTeam: TeamId;
  victimName: string;
  victimTeam: TeamId;
  weapon: string;
  headshot: boolean;
  timestamp: number;
  exiting?: boolean;
  exitStartedAt?: number;
}

export interface RoomInitEvent {
  roomCode: string;
  selfId: string;
  redScore: number;
  blueScore: number;
  players: RemotePlayerState[];
}

export interface RemoteShotEvent {
  id: string;
  weaponId: WeaponId;
  tx: number;
  ty: number;
  tz: number;
}

export interface RemoteGrenadeEvent {
  grenadeId: string;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuseRemaining?: number;
}

export interface MultiplayerCallbacks {
  onStatusChange: (status: 'disconnected' | 'connecting' | 'connected', message?: string) => void;
  onRoomInit: (data: RoomInitEvent) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerLeft: (playerId: string, playerName: string) => void;
  onPlayerState: (delta: {
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    crouch: boolean;
    weaponId: WeaponId;
  }) => void;
  onPlayerShoot: (ev: RemoteShotEvent) => void;
  onPlayerGrenade: (ev: RemoteGrenadeEvent) => void;
  onPlayerDamaged: (ev: {
    victimId: string;
    attackerId: string;
    hp: number;
    damage: number;
    headshot: boolean;
  }) => void;
  onPlayerHealed: (ev: { id: string; hp: number }) => void;
  onPlayerKilled: (ev: {
    victimId: string;
    victimName: string;
    victimTeam: TeamId;
    attackerId: string;
    attackerName: string;
    attackerTeam: TeamId;
    weapon: string;
    headshot: boolean;
    redScore: number;
    blueScore: number;
    attackerKills: number;
    victimDeaths: number;
  }) => void;
  onPlayerRespawned: (player: RemotePlayerState) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private roomCode = 'GLOBAL-TDM';
  private playerName = 'Operative';
  private shouldReconnect = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private lastStateSentAt = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(roomCode: string, playerName: string): void {
    this.disconnect();
    this.roomCode = sanitizeRoomCode(roomCode);
    this.playerName = sanitizePlayerName(playerName);
    this.shouldReconnect = true;
    this.reconnectAttempt = 0;
    this.openSocket();
  }

  private openSocket(): void {
    if (typeof window === 'undefined') return;
    this.callbacks.onStatusChange('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws/game`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.reconnectAttempt = 0;
        this.callbacks.onStatusChange('connected');
        this.send({
          type: 'room:join',
          roomCode: this.roomCode,
          name: this.playerName,
        });
      };

      ws.onmessage = (event) => {
        if (this.ws !== ws || typeof event.data !== 'string') return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }
        this.handleMessage(msg);
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.ws = null;
        if (this.shouldReconnect) {
          this.callbacks.onStatusChange('connecting', 'Reconnecting...');
          const delay = Math.min(4000, 500 * Math.pow(1.6, this.reconnectAttempt));
          this.reconnectAttempt += 1;
          this.reconnectTimer = setTimeout(() => this.openSocket(), delay);
        } else {
          this.callbacks.onStatusChange('disconnected');
        }
      };

      ws.onerror = () => {
        // Close event handles reconnect cleanly
      };
    } catch {
      this.callbacks.onStatusChange('disconnected', 'Unable to connect to multiplayer server.');
    }
  }

  private handleMessage(msg: Record<string, unknown>): void {
    switch (msg.type) {
      case 'room:error':
        this.shouldReconnect = false;
        this.callbacks.onStatusChange(
          'disconnected',
          typeof msg.message === 'string' ? msg.message : 'Room error',
        );
        break;
      case 'room:init':
        this.callbacks.onRoomInit(msg as unknown as RoomInitEvent);
        break;
      case 'player:joined':
        this.callbacks.onPlayerJoined(msg.player as RemotePlayerState);
        break;
      case 'player:left':
        this.callbacks.onPlayerLeft(String(msg.playerId ?? ''), String(msg.playerName ?? 'Player'));
        break;
      case 'player:state':
        this.callbacks.onPlayerState(
          msg as unknown as {
            id: string;
            x: number;
            y: number;
            z: number;
            yaw: number;
            pitch: number;
            crouch: boolean;
            weaponId: WeaponId;
          },
        );
        break;
      case 'player:shoot':
        this.callbacks.onPlayerShoot(msg as unknown as RemoteShotEvent);
        break;
      case 'player:grenade':
        this.callbacks.onPlayerGrenade(msg as unknown as RemoteGrenadeEvent);
        break;
      case 'player:damaged':
        this.callbacks.onPlayerDamaged(
          msg as unknown as {
            victimId: string;
            attackerId: string;
            hp: number;
            damage: number;
            headshot: boolean;
          },
        );
        break;
      case 'player:healed':
        this.callbacks.onPlayerHealed(msg as unknown as { id: string; hp: number });
        break;
      case 'player:killed':
        this.callbacks.onPlayerKilled(
          msg as unknown as {
            victimId: string;
            victimName: string;
            victimTeam: TeamId;
            attackerId: string;
            attackerName: string;
            attackerTeam: TeamId;
            weapon: string;
            headshot: boolean;
            redScore: number;
            blueScore: number;
            attackerKills: number;
            victimDeaths: number;
          },
        );
        break;
      case 'player:respawned':
        this.callbacks.onPlayerRespawned(msg.player as RemotePlayerState);
        break;
      default:
        break;
    }
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    crouch: boolean;
    weaponId: WeaponId;
  }): void {
    const now = performance.now();
    // 20 Hz state sync keeps mobile data light & smooth across Delhi-Mumbai latency
    if (now - this.lastStateSentAt < 48) return;
    this.lastStateSentAt = now;
    this.send({ type: 'player:state', ...state });
  }

  public sendShoot(weaponId: WeaponId, tx: number, ty: number, tz: number): void {
    this.send({ type: 'player:shoot', weaponId, tx, ty, tz });
  }

  public sendPlayerHit(targetId: string, weaponId: WeaponId | 'knife', headshot: boolean): void {
    this.send({ type: 'player:hit', targetId, weaponId, headshot });
  }

  public sendGrenadeThrow(ev: {
    grenadeId: string;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    fuseRemaining?: number;
  }): void {
    this.send({ type: 'player:grenade', ...ev });
  }

  public sendGrenadeDetonate(x: number, z: number): void {
    this.send({ type: 'player:grenade_detonate', x, z });
  }

  public sendMedkitHeal(): void {
    this.send({ type: 'player:heal' });
  }

  public disconnect(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // Ignore
      }
    }
    this.callbacks.onStatusChange('disconnected');
  }
}
