import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

type TeamId = 'red' | 'blue';
type WeaponId = 'mk_23' | 'glock_17' | 'kriss';

interface ServerPlayer {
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
  ws: WebSocket;
  lastShotAt: number;
  lastGrenadeAt: number;
  lastHealAt: number;
  msgCount: number;
  msgWindowStart: number;
  isAlivePing: boolean;
  respawnTimer: ReturnType<typeof setTimeout> | null;
}

interface RoomState {
  code: string;
  players: Map<string, ServerPlayer>;
  redScore: number;
  blueScore: number;
  createdAt: number;
}

const PORT = Number(process.env.PORT) || 3000;
const MAX_ROOMS = 40;
const MAX_PLAYERS_PER_ROOM = 12;
const ARENA_LIMIT_X = 31.4;
const ARENA_LIMIT_Z = 39.4;
const GRENADE_BLAST_RADIUS = 8.5;
const GRENADE_MAX_DAMAGE = 170;
const RESPAWN_DELAY_MS = 3000;

const WEAPON_MAX_DAMAGE: Record<WeaponId, number> = {
  mk_23: 52,
  glock_17: 34,
  kriss: 26,
};

const RED_SPAWNS: ReadonlyArray<readonly [number, number]> = [
  [0, 31],
  [-4.5, 31.5],
  [4.5, 31.5],
  [-9, 32],
  [9, 32],
  [0, 34],
];

const BLUE_SPAWNS: ReadonlyArray<readonly [number, number]> = [
  [0, -31],
  [-4.5, -31.5],
  [4.5, -31.5],
  [-9, -32],
  [9, -32],
  [0, -34],
];

const rooms = new Map<string, RoomState>();

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Operative';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'Operative';
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'GLOBAL-TDM';
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  return cleaned.length >= 3 ? cleaned : 'GLOBAL-TDM';
}

function sanitizeWeaponId(raw: unknown): WeaponId {
  if (raw === 'mk_23' || raw === 'glock_17' || raw === 'kriss') return raw;
  return 'mk_23';
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function serializePlayer(p: ServerPlayer) {
  return {
    id: p.id,
    name: p.name,
    team: p.team,
    x: Number(p.x.toFixed(2)),
    y: Number(p.y.toFixed(2)),
    z: Number(p.z.toFixed(2)),
    yaw: Number(p.yaw.toFixed(3)),
    pitch: Number(p.pitch.toFixed(3)),
    crouch: p.crouch,
    weaponId: p.weaponId,
    hp: p.hp,
    maxHp: p.maxHp,
    alive: p.alive,
    kills: p.kills,
    deaths: p.deaths,
  };
}

function pickSpawnForTeam(team: TeamId, index: number): { x: number; z: number; yaw: number } {
  const list = team === 'red' ? RED_SPAWNS : BLUE_SPAWNS;
  const slot = list[index % list.length];
  return {
    x: slot[0],
    z: slot[1],
    yaw: team === 'red' ? 0 : Math.PI,
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: RoomState, payload: unknown, excludeId?: string): void {
  const text = JSON.stringify(payload);
  for (const [id, p] of room.players) {
    if (excludeId && id === excludeId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(text);
    }
  }
}

function applyAuthoritativeDamage(
  room: RoomState,
  attacker: ServerPlayer,
  victim: ServerPlayer,
  damage: number,
  weaponLabel: string,
  headshot: boolean,
): void {
  if (!victim.alive || damage <= 0) return;

  victim.hp = Math.max(0, Math.round(victim.hp - damage));
  broadcastRoom(room, {
    type: 'player:damaged',
    victimId: victim.id,
    attackerId: attacker.id,
    hp: victim.hp,
    damage: Math.round(damage),
    headshot,
  });

  if (victim.hp <= 0) {
    victim.alive = false;
    victim.deaths += 1;
    if (attacker.id !== victim.id) {
      attacker.kills += 1;
      if (attacker.team === 'red') room.redScore += 1;
      else room.blueScore += 1;
    }

    broadcastRoom(room, {
      type: 'player:killed',
      victimId: victim.id,
      victimName: victim.name,
      victimTeam: victim.team,
      attackerId: attacker.id,
      attackerName: attacker.name,
      attackerTeam: attacker.team,
      weapon: weaponLabel,
      headshot,
      redScore: room.redScore,
      blueScore: room.blueScore,
      attackerKills: attacker.kills,
      victimDeaths: victim.deaths,
    });

    if (victim.respawnTimer) clearTimeout(victim.respawnTimer);
    victim.respawnTimer = setTimeout(() => {
      if (!room.players.has(victim.id)) return;
      const sp = pickSpawnForTeam(victim.team, Math.floor(Math.random() * 6));
      victim.x = sp.x;
      victim.y = 0;
      victim.z = sp.z;
      victim.yaw = sp.yaw;
      victim.pitch = -0.02;
      victim.hp = victim.maxHp;
      victim.alive = true;
      victim.respawnTimer = null;

      broadcastRoom(room, {
        type: 'player:respawned',
        player: serializePlayer(victim),
      });
    }, RESPAWN_DELAY_MS);
  }
}

function removePlayerFromRoom(roomCode: string, playerId: string): void {
  const room = rooms.get(roomCode);
  if (!room) return;
  const player = room.players.get(playerId);
  if (!player) return;
  if (player.respawnTimer) {
    clearTimeout(player.respawnTimer);
    player.respawnTimer = null;
  }
  room.players.delete(playerId);

  broadcastRoom(room, {
    type: 'player:left',
    playerId,
    playerName: player.name,
    playerCount: room.players.size,
  });

  if (room.players.size === 0) {
    rooms.delete(roomCode);
  }
}

function createMultiplayerServer(httpServer: http.Server): WebSocketServer {
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws/game',
    maxPayload: 8192,
  });

  // Heartbeat interval to purge disconnected mobile sockets cleanly
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const player of room.players.values()) {
        if (!player.isAlivePing) {
          player.ws.terminate();
          continue;
        }
        player.isAlivePing = false;
        try {
          player.ws.ping();
        } catch {
          // Ignore closed socket
        }
      }
    }
  }, 20000);

  wss.on('close', () => clearInterval(heartbeat));

  wss.on('connection', (ws) => {
    let joinedRoomCode: string | null = null;
    let joinedPlayerId: string | null = null;

    ws.on('pong', () => {
      if (!joinedRoomCode || !joinedPlayerId) return;
      const p = rooms.get(joinedRoomCode)?.players.get(joinedPlayerId);
      if (p) p.isAlivePing = true;
    });

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        const parsed: unknown = JSON.parse(rawBuf.toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (typeof type !== 'string') return;
      const now = Date.now();

      // Join Room Handshake
      if (type === 'room:join') {
        if (joinedRoomCode && joinedPlayerId) {
          removePlayerFromRoom(joinedRoomCode, joinedPlayerId);
          joinedRoomCode = null;
          joinedPlayerId = null;
        }

        const roomCode = sanitizeRoomCode(msg.roomCode);
        const playerName = sanitizeName(msg.name);

        let room = rooms.get(roomCode);
        if (!room) {
          if (rooms.size >= MAX_ROOMS) {
            sendJson(ws, { type: 'room:error', message: 'Server is full. Try GLOBAL-TDM.' });
            return;
          }
          room = {
            code: roomCode,
            players: new Map(),
            redScore: 0,
            blueScore: 0,
            createdAt: now,
          };
          rooms.set(roomCode, room);
        }

        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          sendJson(ws, { type: 'room:error', message: `Room ${roomCode} is full (12/12).` });
          return;
        }

        let redCount = 0;
        let blueCount = 0;
        for (const p of room.players.values()) {
          if (p.team === 'red') redCount += 1;
          else blueCount += 1;
        }
        const team: TeamId = redCount <= blueCount ? 'red' : 'blue';
        const spawn = pickSpawnForTeam(team, team === 'red' ? redCount : blueCount);
        const playerId = `p_${crypto.randomBytes(5).toString('hex')}`;

        const player: ServerPlayer = {
          id: playerId,
          name: playerName,
          team,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          yaw: spawn.yaw,
          pitch: -0.02,
          crouch: false,
          weaponId: 'mk_23',
          hp: 100,
          maxHp: 100,
          alive: true,
          kills: 0,
          deaths: 0,
          ws,
          lastShotAt: 0,
          lastGrenadeAt: 0,
          lastHealAt: 0,
          msgCount: 0,
          msgWindowStart: now,
          isAlivePing: true,
          respawnTimer: null,
        };

        room.players.set(playerId, player);
        joinedRoomCode = roomCode;
        joinedPlayerId = playerId;

        sendJson(ws, {
          type: 'room:init',
          roomCode: room.code,
          selfId: player.id,
          redScore: room.redScore,
          blueScore: room.blueScore,
          players: Array.from(room.players.values()).map(serializePlayer),
        });

        broadcastRoom(
          room,
          {
            type: 'player:joined',
            player: serializePlayer(player),
            playerCount: room.players.size,
          },
          player.id,
        );
        return;
      }

      if (!joinedRoomCode || !joinedPlayerId) return;
      const room = rooms.get(joinedRoomCode);
      const player = room?.players.get(joinedPlayerId);
      if (!room || !player) return;

      // Per-socket rate limit (max 60 messages/sec)
      if (now - player.msgWindowStart > 1000) {
        player.msgWindowStart = now;
        player.msgCount = 0;
      }
      player.msgCount += 1;
      if (player.msgCount > 65) return;
      player.isAlivePing = true;

      if (type === 'player:state') {
        if (!player.alive) return;
        player.x = clampFinite(msg.x, -ARENA_LIMIT_X, ARENA_LIMIT_X, player.x);
        player.y = clampFinite(msg.y, 0, 5.5, player.y);
        player.z = clampFinite(msg.z, -ARENA_LIMIT_Z, ARENA_LIMIT_Z, player.z);
        player.yaw = clampFinite(msg.yaw, -Math.PI * 100, Math.PI * 100, player.yaw);
        player.pitch = clampFinite(msg.pitch, -1.5, 1.5, player.pitch);
        player.crouch = Boolean(msg.crouch);
        player.weaponId = sanitizeWeaponId(msg.weaponId);

        broadcastRoom(
          room,
          {
            type: 'player:state',
            id: player.id,
            x: Number(player.x.toFixed(2)),
            y: Number(player.y.toFixed(2)),
            z: Number(player.z.toFixed(2)),
            yaw: Number(player.yaw.toFixed(3)),
            pitch: Number(player.pitch.toFixed(3)),
            crouch: player.crouch,
            weaponId: player.weaponId,
          },
          player.id,
        );
        return;
      }

      if (type === 'player:shoot') {
        if (!player.alive || now - player.lastShotAt < 65) return;
        player.lastShotAt = now;
        const weaponId = sanitizeWeaponId(msg.weaponId);
        player.weaponId = weaponId;
        broadcastRoom(
          room,
          {
            type: 'player:shoot',
            id: player.id,
            weaponId,
            tx: clampFinite(msg.tx, -60, 60, player.x),
            ty: clampFinite(msg.ty, -2, 30, 1.4),
            tz: clampFinite(msg.tz, -60, 60, player.z),
          },
          player.id,
        );
        return;
      }

      if (type === 'player:hit') {
        if (!player.alive) return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const target = room.players.get(targetId);
        if (!target || !target.alive || target.id === player.id) return;
        // Friendly fire off (Red vs Blue TDM)
        if (target.team === player.team) return;

        const isKnife = msg.weaponId === 'knife';
        const weaponId = sanitizeWeaponId(msg.weaponId);
        const headshot = Boolean(msg.headshot);
        const baseDmg = isKnife ? 85 : WEAPON_MAX_DAMAGE[weaponId];
        const finalDmg = headshot ? Math.round(baseDmg * (isKnife ? 1.65 : 1.9)) : baseDmg;
        const weaponLabel = isKnife
          ? 'Combat Knife'
          : weaponId === 'kriss'
            ? 'Kriss Vector'
            : weaponId === 'glock_17'
              ? 'Glock 17'
              : 'MK 23';

        applyAuthoritativeDamage(room, player, target, finalDmg, weaponLabel, headshot);
        return;
      }

      if (type === 'player:grenade') {
        if (!player.alive || now - player.lastGrenadeAt < 1200) return;
        player.lastGrenadeAt = now;
        const gId = typeof msg.grenadeId === 'string' ? msg.grenadeId.slice(0, 24) : `g_${now}`;
        broadcastRoom(
          room,
          {
            type: 'player:grenade',
            grenadeId: gId,
            ownerId: player.id,
            x: clampFinite(msg.x, -ARENA_LIMIT_X, ARENA_LIMIT_X, player.x),
            y: clampFinite(msg.y, 0.2, 5.5, 1.5),
            z: clampFinite(msg.z, -ARENA_LIMIT_Z, ARENA_LIMIT_Z, player.z),
            vx: clampFinite(msg.vx, -30, 30, 0),
            vy: clampFinite(msg.vy, -30, 30, 5),
            vz: clampFinite(msg.vz, -30, 30, -10),
            fuseRemaining: clampFinite(msg.fuseRemaining, 0.15, 5.0, 5.0),
          },
          player.id,
        );
        return;
      }

      if (type === 'player:grenade_detonate') {
        const gx = clampFinite(msg.x, -ARENA_LIMIT_X, ARENA_LIMIT_X, player.x);
        const gz = clampFinite(msg.z, -ARENA_LIMIT_Z, ARENA_LIMIT_Z, player.z);
        for (const target of room.players.values()) {
          if (!target.alive) continue;
          // No friendly-fire splash to teammates (self-damage allowed at 50% like BGMI!)
          if (target.team === player.team && target.id !== player.id) continue;
          const dist = Math.hypot(target.x - gx, target.z - gz);
          if (dist < GRENADE_BLAST_RADIUS) {
            const falloff = 1 - dist / GRENADE_BLAST_RADIUS;
            let splash = Math.round(GRENADE_MAX_DAMAGE * (0.28 + 0.72 * falloff * falloff));
            if (target.id === player.id) splash = Math.round(splash * 0.5);
            applyAuthoritativeDamage(room, player, target, splash, 'Frag Grenade', false);
          }
        }
        return;
      }

      if (type === 'player:heal') {
        if (!player.alive || now - player.lastHealAt < 2500) return;
        player.lastHealAt = now;
        player.hp = Math.min(player.maxHp, player.hp + 60);
        broadcastRoom(room, {
          type: 'player:healed',
          id: player.id,
          hp: player.hp,
        });
      }
    });

    ws.on('close', () => {
      if (joinedRoomCode && joinedPlayerId) {
        removePlayerFromRoom(joinedRoomCode, joinedPlayerId);
      }
    });

    ws.on('error', () => {
      if (joinedRoomCode && joinedPlayerId) {
        removePlayerFromRoom(joinedRoomCode, joinedPlayerId);
      }
    });
  });

  return wss;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Public live room summary API (Delhi / Mumbai players can inspect active rooms)
  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values()).map((r) => ({
      roomCode: r.code,
      players: r.players.size,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      redScore: r.redScore,
      blueScore: r.blueScore,
    }));
    res.json({
      onlinePlayers: list.reduce((sum, r) => sum + r.players, 0),
      rooms: list,
    });
  });

  const __dirname = path.dirname(fileURLToPath(import.meta.url));

  // Direct download route for the migrated Godot 4 Android-ready project ZIP
  app.get('/api/download/godot4-zip', (_req, res) => {
    const zipPath = path.resolve(__dirname, 'ZOMBIE-FPS-Godot4-Android.zip');
    res.download(zipPath, 'ZOMBIE-FPS-Godot4-Android.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'ZIP archive not found' });
      }
    });
  });

  // Direct download route for the MOBILE INDIA exact preview game Android APK Builder ZIP
  app.get('/api/download/mobile-india-apk-zip', (_req, res) => {
    const zipPath = path.resolve(__dirname, 'MOBILE-INDIA-Android-APK-Builder.zip');
    res.download(zipPath, 'MOBILE-INDIA-Android-APK-Builder.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'APK Builder ZIP archive not found' });
      }
    });
  });

  const httpServer = http.createServer(app);
  createMultiplayerServer(httpServer);

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DEADLY WORLD full-stack multiplayer server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
