import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

type TeamId = 'red' | 'blue';
type WeaponId = 'mk_23' | 'glock_17' | 'kriss' | 'lr9_marksman';
type CharacterId = 'soldier_glb' | 'diesel_fbx';
type OutfitId = 'urban_ops' | 'desert_storm' | 'crimson_guard' | 'cobalt_strike';
type RoomType = 'tdm' | 'duel_1v1';
type DuelPhase = 'waiting' | 'cage_countdown' | 'fighting' | 'round_end' | 'match_end';
type EmoteId = 'hey' | 'clap' | 'salute' | 'gg';

interface QuickMatchQueueEntry {
  userId: string;
  name: string;
  mode: RoomType;
  enqueuedAt: number;
}

interface ServerPlayer {
  id: string;
  name: string;
  team: TeamId;
  characterId: CharacterId;
  outfitId: OutfitId;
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
  lastChatAt: number;
  lastEmoteAt: number;
  msgCount: number;
  msgWindowStart: number;
  isAlivePing: boolean;
  respawnTimer: ReturnType<typeof setTimeout> | null;
}

interface DuelRoomMeta {
  phase: DuelPhase;
  round: number;
  totalRounds: number;
  winTarget: number;
  cageSecondsLeft: number;
  cageOpen: boolean;
  roundHistory: TeamId[];
  matchWinnerTeam: TeamId | null;
  matchWinnerName: string | null;
  countdownInterval: ReturnType<typeof setInterval> | null;
  nextRoundTimer: ReturnType<typeof setTimeout> | null;
}

interface RoomState {
  code: string;
  roomType: RoomType;
  isQuickMatch: boolean;
  players: Map<string, ServerPlayer>;
  redScore: number;
  blueScore: number;
  tdmWinnerTeam: TeamId | null;
  tdmMvpName: string | null;
  tdmMvpKills: number;
  tdmMvpTeam: TeamId | null;
  duel: DuelRoomMeta | null;
  createdAt: number;
}

interface SocialUser {
  userId: string;
  name: string;
  characterId: CharacterId;
  outfitId: OutfitId;
  weaponId: WeaponId;
  status: 'lobby' | 'in_tdm' | 'in_duel';
  ws: WebSocket;
  isAlivePing: boolean;
}

const PORT = Number(process.env.PORT) || 3000;
const MAX_ROOMS = 60;
const MAX_PLAYERS_PER_ROOM = 12;
const ARENA_LIMIT_X = 31.4;
const ARENA_LIMIT_Z = 39.4;
const GRENADE_BLAST_RADIUS = 8.5;
const GRENADE_MAX_DAMAGE = 170;
const RESPAWN_DELAY_MS = 3000;
const DUEL_WIN_TARGET = 5;
const DUEL_TOTAL_ROUNDS = DUEL_WIN_TARGET * 2 - 1; // 9 max rounds (First to 5 Wins)
const DUEL_CAGE_SECONDS = 5;
const DUEL_ROUND_BREAK_MS = 3200;
const TDM_WIN_TARGET = 20;

const WEAPON_MAX_DAMAGE: Record<WeaponId, number> = {
  mk_23: 52,
  glock_17: 34,
  kriss: 26,
  lr9_marksman: 78,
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
const socialUsers = new Map<string, SocialUser>();
const quickMatchQueue = new Map<string, QuickMatchQueueEntry>();

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Operative';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _.-]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'Operative';
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'GLOBAL-TDM';
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
  return cleaned.length >= 3 ? cleaned : 'GLOBAL-TDM';
}

function sanitizeWeaponId(raw: unknown): WeaponId {
  if (raw === 'mk_23' || raw === 'glock_17' || raw === 'kriss' || raw === 'lr9_marksman') return raw;
  return 'mk_23';
}

function sanitizeCharacterId(raw: unknown): CharacterId {
  if (raw === 'soldier_glb' || raw === 'diesel_fbx') return raw;
  return 'soldier_glb';
}

function sanitizeOutfitId(raw: unknown): OutfitId {
  if (
    raw === 'urban_ops' ||
    raw === 'desert_storm' ||
    raw === 'crimson_guard' ||
    raw === 'cobalt_strike'
  ) {
    return raw;
  }
  return 'urban_ops';
}

function sanitizeSocialStatus(raw: unknown): 'lobby' | 'in_tdm' | 'in_duel' {
  if (raw === 'in_tdm' || raw === 'in_duel') return raw;
  return 'lobby';
}

function sanitizeUserId(raw: unknown): string {
  if (typeof raw !== 'string') return `u_${crypto.randomBytes(5).toString('hex')}`;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned.length >= 3 ? cleaned : `u_${crypto.randomBytes(5).toString('hex')}`;
}

function sanitizeEmoteId(raw: unknown): EmoteId | null {
  if (raw === 'hey' || raw === 'clap' || raw === 'salute' || raw === 'gg') return raw;
  return null;
}

function sanitizeQuickMatchMode(raw: unknown): RoomType {
  return raw === 'duel_1v1' ? 'duel_1v1' : 'tdm';
}

function sanitizeChatMessage(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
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
    characterId: p.characterId,
    outfitId: p.outfitId,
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

function getDuelTeamNames(room: RoomState): { redName: string; blueName: string } {
  let redName = 'RED';
  let blueName = 'BLUE';
  for (const p of room.players.values()) {
    if (p.team === 'red') redName = p.name;
    else blueName = p.name;
  }
  return { redName, blueName };
}

function serializeDuelState(room: RoomState) {
  if (!room.duel) return null;
  const { redName, blueName } = getDuelTeamNames(room);
  return {
    phase: room.duel.phase,
    round: room.duel.round,
    totalRounds: room.duel.totalRounds,
    winTarget: room.duel.winTarget,
    cageSecondsLeft: room.duel.cageSecondsLeft,
    cageOpen: room.duel.cageOpen,
    redScore: room.redScore,
    blueScore: room.blueScore,
    redName,
    blueName,
    roundHistory: room.duel.roundHistory,
    matchWinnerTeam: room.duel.matchWinnerTeam,
    matchWinnerName: room.duel.matchWinnerName,
  };
}

function pickSpawnForTeam(
  team: TeamId,
  index: number,
  roomType: RoomType,
): { x: number; z: number; yaw: number } {
  if (roomType === 'duel_1v1') {
    return team === 'red'
      ? { x: 0, z: 20, yaw: 0 }
      : { x: 0, z: -20, yaw: Math.PI };
  }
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

function clearDuelTimers(duel: DuelRoomMeta | null): void {
  if (!duel) return;
  if (duel.countdownInterval) {
    clearInterval(duel.countdownInterval);
    duel.countdownInterval = null;
  }
  if (duel.nextRoundTimer) {
    clearTimeout(duel.nextRoundTimer);
    duel.nextRoundTimer = null;
  }
}

function startDuelRound(room: RoomState, roundNum: number): void {
  if (!room.duel) return;
  clearDuelTimers(room.duel);

  room.duel.phase = 'cage_countdown';
  room.duel.round = roundNum;
  room.duel.cageSecondsLeft = DUEL_CAGE_SECONDS;
  room.duel.cageOpen = false;

  // Teleport both players inside their Red Cages and reset full HP
  for (const p of room.players.values()) {
    if (p.respawnTimer) {
      clearTimeout(p.respawnTimer);
      p.respawnTimer = null;
    }
    const sp = pickSpawnForTeam(p.team, 0, 'duel_1v1');
    p.x = sp.x;
    p.y = 0;
    p.z = sp.z;
    p.yaw = sp.yaw;
    p.pitch = 0;
    p.hp = p.maxHp;
    p.alive = true;
  }

  broadcastRoom(room, {
    type: 'duel:round_start',
    duel: serializeDuelState(room),
    players: Array.from(room.players.values()).map(serializePlayer),
  });

  room.duel.countdownInterval = setInterval(() => {
    if (!rooms.has(room.code) || !room.duel) return;
    if (room.players.size < 2) {
      clearDuelTimers(room.duel);
      room.duel.phase = 'waiting';
      room.duel.cageOpen = false;
      broadcastRoom(room, { type: 'duel:state', duel: serializeDuelState(room) });
      return;
    }
    room.duel.cageSecondsLeft = Math.max(0, room.duel.cageSecondsLeft - 1);
    if (room.duel.cageSecondsLeft <= 0) {
      clearDuelTimers(room.duel);
      room.duel.phase = 'fighting';
      room.duel.cageOpen = true;
      broadcastRoom(room, {
        type: 'duel:cage_open',
        duel: serializeDuelState(room),
      });
    } else {
      broadcastRoom(room, {
        type: 'duel:state',
        duel: serializeDuelState(room),
      });
    }
  }, 1000);
}

function resetDuelMatch(room: RoomState): void {
  if (!room.duel) return;
  clearDuelTimers(room.duel);
  room.redScore = 0;
  room.blueScore = 0;
  room.duel.round = 1;
  room.duel.roundHistory = [];
  room.duel.matchWinnerTeam = null;
  room.duel.matchWinnerName = null;
  for (const p of room.players.values()) {
    p.kills = 0;
    p.deaths = 0;
  }
  if (room.players.size >= 2) {
    startDuelRound(room, 1);
  } else {
    room.duel.phase = 'waiting';
    room.duel.cageOpen = false;
    broadcastRoom(room, { type: 'duel:state', duel: serializeDuelState(room) });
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
  // Strictly lock damage while inside the Red Cage or between rounds!
  if (room.roomType === 'duel_1v1' && room.duel && room.duel.phase !== 'fighting') {
    return;
  }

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

    // 1v1 5-Round Red Cage Round Victory Logic
    if (room.roomType === 'duel_1v1' && room.duel) {
      const winnerTeam: TeamId =
        attacker.id !== victim.id ? attacker.team : victim.team === 'red' ? 'blue' : 'red';
      let winnerPlayer = attacker;
      if (attacker.id === victim.id) {
        for (const p of room.players.values()) {
          if (p.team === winnerTeam) {
            winnerPlayer = p;
            break;
          }
        }
      }
      if (winnerPlayer.id !== victim.id) {
        winnerPlayer.kills += 1;
      }

      if (winnerTeam === 'red') room.redScore += 1;
      else room.blueScore += 1;
      room.duel.roundHistory.push(winnerTeam);

      const isMatchOver =
        room.redScore >= room.duel.winTarget ||
        room.blueScore >= room.duel.winTarget ||
        room.duel.round >= room.duel.totalRounds;

      let matchWinnerTeam: TeamId | null = null;
      let matchWinnerName: string | null = null;
      if (isMatchOver) {
        matchWinnerTeam = room.redScore >= room.blueScore ? 'red' : 'blue';
        const names = getDuelTeamNames(room);
        matchWinnerName = matchWinnerTeam === 'red' ? names.redName : names.blueName;
        room.duel.phase = 'match_end';
        room.duel.matchWinnerTeam = matchWinnerTeam;
        room.duel.matchWinnerName = matchWinnerName;
      } else {
        room.duel.phase = 'round_end';
      }

      broadcastRoom(room, {
        type: 'player:killed',
        victimId: victim.id,
        victimName: victim.name,
        victimTeam: victim.team,
        attackerId: winnerPlayer.id,
        attackerName: winnerPlayer.name,
        attackerTeam: winnerTeam,
        weapon: weaponLabel,
        headshot,
        redScore: room.redScore,
        blueScore: room.blueScore,
        attackerKills: winnerPlayer.kills,
        victimDeaths: victim.deaths,
      });

      broadcastRoom(room, {
        type: 'duel:round_end',
        round: room.duel.round,
        winnerId: winnerPlayer.id,
        winnerName: winnerPlayer.name,
        winnerTeam,
        loserName: victim.name,
        weapon: weaponLabel,
        headshot,
        isMatchOver,
        duel: serializeDuelState(room),
      });

      if (!isMatchOver) {
        const nextRoundNum = room.duel.round + 1;
        clearDuelTimers(room.duel);
        room.duel.nextRoundTimer = setTimeout(() => {
          if (!rooms.has(room.code) || !room.duel) return;
          if (room.players.size >= 2) {
            startDuelRound(room, nextRoundNum);
          } else {
            room.duel.phase = 'waiting';
            room.duel.cageOpen = false;
            broadcastRoom(room, { type: 'duel:state', duel: serializeDuelState(room) });
          }
        }, DUEL_ROUND_BREAK_MS);
      }
      return;
    }

    // Standard TDM Kill & Respawn
    if (room.tdmWinnerTeam !== null) return;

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

    // Check TDM Victory Target (First Team to TDM_WIN_TARGET kills)
    if (room.redScore >= TDM_WIN_TARGET || room.blueScore >= TDM_WIN_TARGET) {
      room.tdmWinnerTeam = room.redScore >= TDM_WIN_TARGET ? 'red' : 'blue';
      let mvp: ServerPlayer = attacker;
      for (const candidate of room.players.values()) {
        if (candidate.kills > mvp.kills) mvp = candidate;
      }
      room.tdmMvpName = mvp.name;
      room.tdmMvpKills = mvp.kills;
      room.tdmMvpTeam = mvp.team;

      broadcastRoom(room, {
        type: 'tdm:match_end',
        tdmVictory: {
          active: true,
          winnerTeam: room.tdmWinnerTeam,
          redScore: room.redScore,
          blueScore: room.blueScore,
          targetScore: TDM_WIN_TARGET,
          mvpName: room.tdmMvpName,
          mvpKills: room.tdmMvpKills,
          mvpTeam: room.tdmMvpTeam,
        },
      });
      return;
    }

    if (victim.respawnTimer) clearTimeout(victim.respawnTimer);
    victim.respawnTimer = setTimeout(() => {
      if (!room.players.has(victim.id) || room.tdmWinnerTeam !== null) return;
      const sp = pickSpawnForTeam(victim.team, Math.floor(Math.random() * 6), 'tdm');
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

function serializeTdmVictory(room: RoomState) {
  return {
    active: room.roomType === 'tdm' && room.tdmWinnerTeam !== null,
    winnerTeam: room.tdmWinnerTeam,
    redScore: room.redScore,
    blueScore: room.blueScore,
    targetScore: TDM_WIN_TARGET,
    mvpName: room.tdmMvpName,
    mvpKills: room.tdmMvpKills,
    mvpTeam: room.tdmMvpTeam,
  };
}

function resetTdmMatch(room: RoomState): void {
  room.redScore = 0;
  room.blueScore = 0;
  room.tdmWinnerTeam = null;
  room.tdmMvpName = null;
  room.tdmMvpKills = 0;
  room.tdmMvpTeam = null;

  let redIdx = 0;
  let blueIdx = 0;
  for (const p of room.players.values()) {
    if (p.respawnTimer) {
      clearTimeout(p.respawnTimer);
      p.respawnTimer = null;
    }
    const idx = p.team === 'red' ? redIdx++ : blueIdx++;
    const sp = pickSpawnForTeam(p.team, idx, 'tdm');
    p.x = sp.x;
    p.y = 0;
    p.z = sp.z;
    p.yaw = sp.yaw;
    p.pitch = 0;
    p.hp = p.maxHp;
    p.alive = true;
    p.kills = 0;
    p.deaths = 0;
  }

  broadcastRoom(room, {
    type: 'tdm:reset',
    redScore: 0,
    blueScore: 0,
    targetScore: TDM_WIN_TARGET,
    players: Array.from(room.players.values()).map(serializePlayer),
  });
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
    clearDuelTimers(room.duel);
    rooms.delete(roomCode);
  } else if (room.roomType === 'duel_1v1' && room.duel && room.players.size < 2) {
    clearDuelTimers(room.duel);
    room.duel.phase = 'waiting';
    room.duel.cageOpen = false;
    broadcastRoom(room, {
      type: 'duel:state',
      duel: serializeDuelState(room),
    });
  }
}

function broadcastSocialOnlineList(): void {
  const users = Array.from(socialUsers.values()).map((u) => ({
    userId: u.userId,
    name: u.name,
    characterId: u.characterId,
    outfitId: u.outfitId,
    weaponId: u.weaponId,
    status: u.status,
  }));
  const payload = JSON.stringify({
    type: 'social:online_list',
    users,
  });
  for (const u of socialUsers.values()) {
    if (u.ws.readyState === WebSocket.OPEN) {
      u.ws.send(payload);
    }
  }
}

function getQueuedEntriesForMode(mode: RoomType): QuickMatchQueueEntry[] {
  const list: QuickMatchQueueEntry[] = [];
  for (const [uid, entry] of quickMatchQueue) {
    const user = socialUsers.get(uid);
    if (!user || user.ws.readyState !== WebSocket.OPEN) {
      quickMatchQueue.delete(uid);
      continue;
    }
    if (entry.mode === mode) {
      list.push(entry);
    }
  }
  list.sort((a, b) => a.enqueuedAt - b.enqueuedAt);
  return list;
}

function broadcastQuickMatchQueueStatus(mode: RoomType): void {
  const entries = getQueuedEntriesForMode(mode);
  const count = entries.length;
  for (const entry of entries) {
    const user = socialUsers.get(entry.userId);
    if (user) {
      sendJson(user.ws, {
        type: 'social:quick_match_status',
        searching: true,
        mode,
        queueCount: count,
      });
    }
  }
}

function findOpenQuickMatchRoom(mode: RoomType): RoomState | null {
  const maxCap = mode === 'duel_1v1' ? 2 : MAX_PLAYERS_PER_ROOM;
  let bestQuickMatchRoom: RoomState | null = null;
  let fallbackPublicTdm: RoomState | null = null;

  for (const room of rooms.values()) {
    if (room.roomType !== mode) continue;
    if (room.players.size <= 0 || room.players.size >= maxCap) continue;
    if (mode === 'tdm' && room.tdmWinnerTeam !== null) continue;
    if (mode === 'duel_1v1' && room.duel && room.duel.phase !== 'waiting') continue;

    if (room.isQuickMatch) {
      if (!bestQuickMatchRoom || room.players.size > bestQuickMatchRoom.players.size) {
        bestQuickMatchRoom = room;
      }
    } else if (mode === 'tdm' && room.code === 'GLOBAL-TDM') {
      fallbackPublicTdm = room;
    }
  }

  return bestQuickMatchRoom ?? fallbackPublicTdm;
}

function tryResolveQuickMatch(mode: RoomType): void {
  let entries = getQueuedEntriesForMode(mode);
  if (entries.length === 0) return;

  // 1) If an active Quick Match (or public GLOBAL-TDM) room already has players and open slots, drop queued players straight into it!
  const openRoom = findOpenQuickMatchRoom(mode);
  if (openRoom) {
    const maxCap = mode === 'duel_1v1' ? 2 : MAX_PLAYERS_PER_ROOM;
    const openSlots = Math.max(0, maxCap - openRoom.players.size);
    if (openSlots > 0) {
      const assigned = entries.slice(0, openSlots);
      const existingNames = Array.from(openRoom.players.values()).map((p) => p.name);
      const matchedNames = [...existingNames, ...assigned.map((e) => e.name)];
      for (const entry of assigned) {
        quickMatchQueue.delete(entry.userId);
        const user = socialUsers.get(entry.userId);
        if (user) {
          sendJson(user.ws, {
            type: 'social:quick_match_found',
            roomCode: openRoom.code,
            roomType: mode,
            matchedNames,
          });
        }
      }
      entries = getQueuedEntriesForMode(mode);
    }
  }

  // 2) Pair waiting online players directly into a shared Quick Match room!
  const maxBatch = mode === 'duel_1v1' ? 2 : MAX_PLAYERS_PER_ROOM;
  while (entries.length >= 2) {
    const batch = entries.slice(0, maxBatch);
    entries = entries.slice(batch.length);
    const prefix = mode === 'duel_1v1' ? 'DUEL' : 'QM';
    const roomCode = `${prefix}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const matchedNames = batch.map((e) => e.name);
    for (const entry of batch) {
      quickMatchQueue.delete(entry.userId);
      const user = socialUsers.get(entry.userId);
      if (user) {
        sendJson(user.ws, {
          type: 'social:quick_match_found',
          roomCode,
          roomType: mode,
          matchedNames,
        });
      }
    }
  }

  broadcastQuickMatchQueueStatus(mode);
}

function createMultiplayerServer(httpServer: http.Server): WebSocketServer {
  const gameWss = new WebSocketServer({
    noServer: true,
    maxPayload: 8192,
  });
  const socialWss = new WebSocketServer({
    noServer: true,
    maxPayload: 8192,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url ?? '/';
    const pathname = reqUrl.split('?')[0];
    if (pathname === '/ws/game') {
      gameWss.handleUpgrade(request, socket, head, (ws) => {
        gameWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/social') {
      socialWss.handleUpgrade(request, socket, head, (ws) => {
        socialWss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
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
    for (const user of socialUsers.values()) {
      if (!user.isAlivePing) {
        user.ws.terminate();
        continue;
      }
      user.isAlivePing = false;
      try {
        user.ws.ping();
      } catch {
        // Ignore closed socket
      }
    }
  }, 20000);

  gameWss.on('close', () => clearInterval(heartbeat));

  // ==================== /ws/social (Online Players, Friend Requests & 1v1 Cage Challenges) ====================
  socialWss.on('connection', (ws) => {
    let registeredId: string | null = null;

    ws.on('pong', () => {
      if (!registeredId) return;
      const u = socialUsers.get(registeredId);
      if (u) u.isAlivePing = true;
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

      if (type === 'social:register') {
        const nextId = sanitizeUserId(msg.userId);
        if (registeredId && registeredId !== nextId) {
          const old = socialUsers.get(registeredId);
          if (old && old.ws === ws) socialUsers.delete(registeredId);
        }
        registeredId = nextId;
        socialUsers.set(nextId, {
          userId: nextId,
          name: sanitizeName(msg.name),
          characterId: sanitizeCharacterId(msg.characterId),
          outfitId: sanitizeOutfitId(msg.outfitId),
          weaponId: sanitizeWeaponId(msg.weaponId),
          status: sanitizeSocialStatus(msg.status),
          ws,
          isAlivePing: true,
        });
        broadcastSocialOnlineList();
        return;
      }

      if (!registeredId) return;
      const me = socialUsers.get(registeredId);
      if (!me) return;
      me.isAlivePing = true;

      if (type === 'social:update_profile') {
        if (msg.name !== undefined) me.name = sanitizeName(msg.name);
        if (msg.characterId !== undefined) me.characterId = sanitizeCharacterId(msg.characterId);
        if (msg.outfitId !== undefined) me.outfitId = sanitizeOutfitId(msg.outfitId);
        if (msg.weaponId !== undefined) me.weaponId = sanitizeWeaponId(msg.weaponId);
        if (msg.status !== undefined) me.status = sanitizeSocialStatus(msg.status);
        broadcastSocialOnlineList();
        return;
      }

      if (type === 'social:friend_request') {
        const toUserId = sanitizeUserId(msg.toUserId);
        if (toUserId === me.userId) return;
        const target = socialUsers.get(toUserId);
        if (!target) {
          sendJson(ws, { type: 'social:toast', message: 'Player is currently offline.' });
          return;
        }
        const requestId = `fr_${crypto.randomBytes(4).toString('hex')}`;
        sendJson(target.ws, {
          type: 'social:friend_request_received',
          request: {
            id: requestId,
            fromUserId: me.userId,
            fromName: me.name,
            fromCharacterId: me.characterId,
            fromOutfitId: me.outfitId,
            createdAt: Date.now(),
          },
        });
        sendJson(ws, {
          type: 'social:friend_request_sent',
          toUserId: target.userId,
          toName: target.name,
        });
        return;
      }

      if (type === 'social:friend_respond') {
        const fromUserId = sanitizeUserId(msg.fromUserId);
        const accept = Boolean(msg.accept);
        const requester = socialUsers.get(fromUserId);
        if (accept) {
          sendJson(ws, {
            type: 'social:friend_accepted',
            friend: {
              userId: fromUserId,
              name: requester ? requester.name : sanitizeName(msg.fromName),
              characterId: requester ? requester.characterId : 'soldier_glb',
              outfitId: requester ? requester.outfitId : 'urban_ops',
            },
          });
          if (requester) {
            sendJson(requester.ws, {
              type: 'social:friend_accepted',
              friend: {
                userId: me.userId,
                name: me.name,
                characterId: me.characterId,
                outfitId: me.outfitId,
              },
            });
          }
        } else if (requester) {
          sendJson(requester.ws, {
            type: 'social:toast',
            message: `${me.name} declined your friend request.`,
          });
        }
        return;
      }

      if (type === 'social:duel_challenge') {
        const toUserId = sanitizeUserId(msg.toUserId);
        if (toUserId === me.userId) return;
        const target = socialUsers.get(toUserId);
        if (!target) {
          sendJson(ws, { type: 'social:toast', message: 'Player is offline right now.' });
          return;
        }
        const challengeId = `duel_${crypto.randomBytes(4).toString('hex')}`;
        const roomCode = `DUEL-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        sendJson(target.ws, {
          type: 'social:duel_challenge_received',
          challenge: {
            id: challengeId,
            roomCode,
            rounds: DUEL_WIN_TARGET,
            fromUserId: me.userId,
            fromName: me.name,
            fromCharacterId: me.characterId,
            fromOutfitId: me.outfitId,
            createdAt: Date.now(),
          },
        });
        sendJson(ws, {
          type: 'social:duel_challenge_sent',
          toUserId: target.userId,
          toName: target.name,
          roomCode,
        });
        return;
      }

      if (type === 'social:duel_respond') {
        const fromUserId = sanitizeUserId(msg.fromUserId);
        const roomCode = sanitizeRoomCode(msg.roomCode);
        const accept = Boolean(msg.accept);
        const challenger = socialUsers.get(fromUserId);
        if (!challenger) {
          sendJson(ws, { type: 'social:toast', message: 'Challenger went offline.' });
          return;
        }
        if (accept) {
          sendJson(challenger.ws, {
            type: 'social:duel_start',
            roomCode,
            opponentName: me.name,
          });
          sendJson(ws, {
            type: 'social:duel_start',
            roomCode,
            opponentName: challenger.name,
          });
        } else {
          sendJson(challenger.ws, {
            type: 'social:toast',
            message: `${me.name} declined your 1v1 Red Cage challenge.`,
          });
        }
        return;
      }

      if (type === 'social:quick_match_join') {
        const mode = sanitizeQuickMatchMode(msg.mode);
        const prev = quickMatchQueue.get(me.userId);
        quickMatchQueue.set(me.userId, {
          userId: me.userId,
          name: me.name,
          mode,
          enqueuedAt: Date.now(),
        });
        if (prev && prev.mode !== mode) {
          broadcastQuickMatchQueueStatus(prev.mode);
        }
        tryResolveQuickMatch(mode);
        return;
      }

      if (type === 'social:quick_match_cancel') {
        const prev = quickMatchQueue.get(me.userId);
        if (prev) {
          quickMatchQueue.delete(me.userId);
          broadcastQuickMatchQueueStatus(prev.mode);
        }
        sendJson(ws, {
          type: 'social:quick_match_status',
          searching: false,
          mode: prev?.mode ?? 'tdm',
          queueCount: 0,
        });
        return;
      }

      if (type === 'social:quick_match_deploy_now') {
        const mode = sanitizeQuickMatchMode(msg.mode);
        quickMatchQueue.delete(me.userId);
        const openRoom = findOpenQuickMatchRoom(mode);
        const prefix = mode === 'duel_1v1' ? 'DUEL' : 'QM';
        const roomCode =
          openRoom?.code ?? `${prefix}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const existingNames = openRoom ? Array.from(openRoom.players.values()).map((p) => p.name) : [];

        // Also pull any other queued players in the same mode right along with this player!
        const companions = getQueuedEntriesForMode(mode).slice(
          0,
          mode === 'duel_1v1' ? 1 : MAX_PLAYERS_PER_ROOM - 1,
        );
        const matchedNames = [...existingNames, me.name, ...companions.map((c) => c.name)];
        sendJson(ws, {
          type: 'social:quick_match_found',
          roomCode,
          roomType: mode,
          matchedNames,
        });
        for (const comp of companions) {
          quickMatchQueue.delete(comp.userId);
          const compUser = socialUsers.get(comp.userId);
          if (compUser) {
            sendJson(compUser.ws, {
              type: 'social:quick_match_found',
              roomCode,
              roomType: mode,
              matchedNames,
            });
          }
        }
        broadcastQuickMatchQueueStatus(mode);
      }
    });

    const cleanupSocial = () => {
      if (registeredId) {
        const queued = quickMatchQueue.get(registeredId);
        if (queued) {
          quickMatchQueue.delete(registeredId);
          broadcastQuickMatchQueueStatus(queued.mode);
        }
        const current = socialUsers.get(registeredId);
        if (current && current.ws === ws) {
          socialUsers.delete(registeredId);
          broadcastSocialOnlineList();
        }
      }
    };

    ws.on('close', cleanupSocial);
    ws.on('error', cleanupSocial);
  });

  // ==================== /ws/game (TDM & 1v1 5-Round Red Cage Duel Rooms) ====================
  gameWss.on('connection', (ws) => {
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

      // Join Room Handshake (supports TDM & 1v1 5-Round Red Cage Duel + Lobby Character/Outfit Sync!)
      if (type === 'room:join') {
        if (joinedRoomCode && joinedPlayerId) {
          removePlayerFromRoom(joinedRoomCode, joinedPlayerId);
          joinedRoomCode = null;
          joinedPlayerId = null;
        }

        const roomCode = sanitizeRoomCode(msg.roomCode);
        const playerName = sanitizeName(msg.name);
        const characterId = sanitizeCharacterId(msg.characterId);
        const outfitId = sanitizeOutfitId(msg.outfitId);
        const requestedType: RoomType =
          msg.roomType === 'duel_1v1' || roomCode.startsWith('DUEL-') ? 'duel_1v1' : 'tdm';

        let room = rooms.get(roomCode);
        if (!room) {
          if (rooms.size >= MAX_ROOMS) {
            sendJson(ws, { type: 'room:error', message: 'Server is full. Try GLOBAL-TDM.' });
            return;
          }
          room = {
            code: roomCode,
            roomType: requestedType,
            isQuickMatch: roomCode.startsWith('QM-') || Boolean(msg.isQuickMatch),
            players: new Map(),
            redScore: 0,
            blueScore: 0,
            tdmWinnerTeam: null,
            tdmMvpName: null,
            tdmMvpKills: 0,
            tdmMvpTeam: null,
            duel:
              requestedType === 'duel_1v1'
                ? {
                    phase: 'waiting',
                    round: 1,
                    totalRounds: DUEL_TOTAL_ROUNDS,
                    winTarget: DUEL_WIN_TARGET,
                    cageSecondsLeft: DUEL_CAGE_SECONDS,
                    cageOpen: false,
                    roundHistory: [],
                    matchWinnerTeam: null,
                    matchWinnerName: null,
                    countdownInterval: null,
                    nextRoundTimer: null,
                  }
                : null,
            createdAt: now,
          };
          rooms.set(roomCode, room);
        }

        const maxCap = room.roomType === 'duel_1v1' ? 2 : MAX_PLAYERS_PER_ROOM;
        if (room.players.size >= maxCap) {
          sendJson(ws, {
            type: 'room:error',
            message:
              room.roomType === 'duel_1v1'
                ? `1v1 Cage ${roomCode} is full (2/2).`
                : `Room ${roomCode} is full (12/12).`,
          });
          return;
        }

        let redCount = 0;
        let blueCount = 0;
        for (const p of room.players.values()) {
          if (p.team === 'red') redCount += 1;
          else blueCount += 1;
        }
        const team: TeamId = redCount <= blueCount ? 'red' : 'blue';
        const spawn = pickSpawnForTeam(team, team === 'red' ? redCount : blueCount, room.roomType);
        const playerId = `p_${crypto.randomBytes(5).toString('hex')}`;

        const player: ServerPlayer = {
          id: playerId,
          name: playerName,
          team,
          characterId,
          outfitId,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          yaw: spawn.yaw,
          pitch: 0,
          crouch: false,
          weaponId: sanitizeWeaponId(msg.weaponId),
          hp: 100,
          maxHp: 100,
          alive: true,
          kills: 0,
          deaths: 0,
          ws,
          lastShotAt: 0,
          lastGrenadeAt: 0,
          lastHealAt: 0,
          lastChatAt: 0,
          lastEmoteAt: 0,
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
          roomType: room.roomType,
          selfId: player.id,
          redScore: room.redScore,
          blueScore: room.blueScore,
          duel: serializeDuelState(room),
          tdmVictory: serializeTdmVictory(room),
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

        // Auto-launch Round 1 5-second Red Cage Countdown once both 1v1 duelists are inside!
        if (room.roomType === 'duel_1v1' && room.duel && room.players.size === 2 && room.duel.phase === 'waiting') {
          startDuelRound(room, 1);
        }

        // If this is an open Quick Match or GLOBAL-TDM room, immediately pull any waiting Quick Match searchers into it!
        if (room.isQuickMatch || room.code === 'GLOBAL-TDM') {
          tryResolveQuickMatch(room.roomType);
        }
        return;
      }

      if (!joinedRoomCode || !joinedPlayerId) return;
      const room = rooms.get(joinedRoomCode);
      const player = room?.players.get(joinedPlayerId);
      if (!room || !player) return;

      // Per-socket rate limit (max 65 messages/sec)
      if (now - player.msgWindowStart > 1000) {
        player.msgWindowStart = now;
        player.msgCount = 0;
      }
      player.msgCount += 1;
      if (player.msgCount > 65) return;
      player.isAlivePing = true;

      if (type === 'duel:rematch') {
        if (room.roomType === 'duel_1v1' && room.duel && room.duel.phase === 'match_end') {
          resetDuelMatch(room);
        }
        return;
      }

      if (type === 'tdm:rematch') {
        if (room.roomType === 'tdm' && room.tdmWinnerTeam !== null) {
          resetTdmMatch(room);
        }
        return;
      }

      if (type === 'player:chat') {
        if (now - player.lastChatAt < 550) return;
        player.lastChatAt = now;
        const text = sanitizeChatMessage(msg.text);
        if (!text) return;
        broadcastRoom(room, {
          type: 'player:chat',
          id: `c_${now}_${crypto.randomBytes(2).toString('hex')}`,
          senderId: player.id,
          name: player.name,
          team: player.team,
          text,
          timestamp: now,
        });
        return;
      }

      if (type === 'player:emote') {
        if (now - player.lastEmoteAt < 1100) return;
        const emoteId = sanitizeEmoteId(msg.emoteId);
        if (!emoteId) return;
        player.lastEmoteAt = now;
        broadcastRoom(room, {
          type: 'player:emote',
          id: player.id,
          name: player.name,
          team: player.team,
          emoteId,
          timestamp: now,
        });
        return;
      }

      if (type === 'player:state') {
        if (!player.alive) return;
        let nextX = clampFinite(msg.x, -ARENA_LIMIT_X, ARENA_LIMIT_X, player.x);
        let nextZ = clampFinite(msg.z, -ARENA_LIMIT_Z, ARENA_LIMIT_Z, player.z);
        // Server-side Red Cage containment during countdown / waiting
        if (room.roomType === 'duel_1v1' && room.duel && !room.duel.cageOpen) {
          const sp = pickSpawnForTeam(player.team, 0, 'duel_1v1');
          nextX = Math.max(sp.x - 2.2, Math.min(sp.x + 2.2, nextX));
          nextZ = Math.max(sp.z - 2.2, Math.min(sp.z + 2.2, nextZ));
        }
        player.x = nextX;
        player.y = clampFinite(msg.y, 0, 5.5, player.y);
        player.z = nextZ;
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
        if (room.roomType === 'duel_1v1' && room.duel && !room.duel.cageOpen) return;
        if (room.roomType === 'tdm' && room.tdmWinnerTeam !== null) return;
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
        if (room.roomType === 'duel_1v1' && room.duel && room.duel.phase !== 'fighting') return;
        if (room.roomType === 'tdm' && room.tdmWinnerTeam !== null) return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const target = room.players.get(targetId);
        if (!target || !target.alive || target.id === player.id) return;
        if (target.team === player.team) return;

        const isKnife = msg.weaponId === 'knife';
        const weaponId = sanitizeWeaponId(msg.weaponId);
        const headshot = Boolean(msg.headshot);
        const baseDmg = isKnife ? 85 : WEAPON_MAX_DAMAGE[weaponId];
        const finalDmg = headshot ? Math.round(baseDmg * (isKnife ? 1.65 : 1.9)) : baseDmg;
        const weaponLabel = isKnife
          ? 'Combat Knife'
          : weaponId === 'lr9_marksman'
            ? 'LR-9 Marksman'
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
        if (room.roomType === 'duel_1v1' && room.duel && room.duel.phase !== 'fighting') return;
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
        if (room.roomType === 'duel_1v1' && room.duel && room.duel.phase !== 'fighting') return;
        const gx = clampFinite(msg.x, -ARENA_LIMIT_X, ARENA_LIMIT_X, player.x);
        const gz = clampFinite(msg.z, -ARENA_LIMIT_Z, ARENA_LIMIT_Z, player.z);
        for (const target of room.players.values()) {
          if (!target.alive) continue;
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

  return gameWss;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Public live room summary API (TDM + 1v1 Red Cage rooms + online count)
  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values()).map((r) => ({
      roomCode: r.code,
      roomType: r.roomType,
      players: r.players.size,
      maxPlayers: r.roomType === 'duel_1v1' ? 2 : MAX_PLAYERS_PER_ROOM,
      redScore: r.redScore,
      blueScore: r.blueScore,
    }));
    res.json({
      onlinePlayers: Math.max(socialUsers.size, list.reduce((sum, r) => sum + r.players, 0)),
      quickMatchQueueCount: quickMatchQueue.size,
      rooms: list,
    });
  });

  const __dirname = path.dirname(fileURLToPath(import.meta.url));

  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      tbl[i] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(buf: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function writeZipArchive(
    targetPath: string,
    entries: Array<{ name: string; data: Buffer }>,
  ): void {
    const precompressedExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ogg', '.mp3', '.woff2', '.zip']);
    const localChunks: Buffer[] = [];
    const centralChunks: Buffer[] = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
      const raw = entry.data;
      const ext = path.extname(entry.name).toLowerCase();
      const shouldCompress = !precompressedExts.has(ext) && raw.length > 64;
      const payload = shouldCompress ? zlib.deflateRawSync(raw, { level: 6 }) : raw;
      const method = shouldCompress ? 8 : 0;
      const checksum = crc32(raw);

      const localHeader = Buffer.alloc(30);
      localHeader.writeUInt32LE(0x04034b50, 0);
      localHeader.writeUInt16LE(20, 4);
      localHeader.writeUInt16LE(0x0800, 6);
      localHeader.writeUInt16LE(method, 8);
      localHeader.writeUInt16LE(0, 10);
      localHeader.writeUInt16LE(0, 12);
      localHeader.writeUInt32LE(checksum, 14);
      localHeader.writeUInt32LE(payload.length, 18);
      localHeader.writeUInt32LE(raw.length, 22);
      localHeader.writeUInt16LE(nameBuf.length, 26);
      localHeader.writeUInt16LE(0, 28);

      localChunks.push(localHeader, nameBuf, payload);

      const centralHeader = Buffer.alloc(46);
      centralHeader.writeUInt32LE(0x02014b50, 0);
      centralHeader.writeUInt16LE(20, 4);
      centralHeader.writeUInt16LE(20, 6);
      centralHeader.writeUInt16LE(0x0800, 8);
      centralHeader.writeUInt16LE(method, 10);
      centralHeader.writeUInt16LE(0, 12);
      centralHeader.writeUInt16LE(0, 14);
      centralHeader.writeUInt32LE(checksum, 16);
      centralHeader.writeUInt32LE(payload.length, 20);
      centralHeader.writeUInt32LE(raw.length, 24);
      centralHeader.writeUInt16LE(nameBuf.length, 28);
      centralHeader.writeUInt16LE(0, 30);
      centralHeader.writeUInt16LE(0, 32);
      centralHeader.writeUInt16LE(0, 34);
      centralHeader.writeUInt16LE(0, 36);
      centralHeader.writeUInt32LE(0, 38);
      centralHeader.writeUInt32LE(offset, 42);

      centralChunks.push(centralHeader, nameBuf);
      offset += localHeader.length + nameBuf.length + payload.length;
    }

    const centralBuf = Buffer.concat(centralChunks);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    const tmpPath = `${targetPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, Buffer.concat([...localChunks, centralBuf, eocd]));
    fs.renameSync(tmpPath, targetPath);
  }

  function collectDirEntries(
    baseDir: string,
    zipPrefix: string,
    skipDirs: Set<string>,
  ): Array<{ name: string; data: Buffer }> {
    const result: Array<{ name: string; data: Buffer }> = [];
    if (!fs.existsSync(baseDir)) return result;

    const walk = (dir: string) => {
      for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        if (item.isDirectory()) {
          if (skipDirs.has(item.name)) continue;
          walk(path.join(dir, item.name));
        } else if (item.isFile()) {
          if (item.name.endsWith('.zip') || item.name.endsWith('.mp4')) continue;
          const full = path.join(dir, item.name);
          const rel = path.relative(baseDir, full).replace(/\\/g, '/');
          result.push({ name: `${zipPrefix}/${rel}`, data: fs.readFileSync(full) });
        }
      }
    };
    walk(baseDir);
    return result;
  }

  // On-demand Godot 4.7 Full Game (Zombie + Online TDM + UI) Android-ready ZIP (built into OS tmpdir, zero workspace bloat)
  app.get('/api/download/godot4-zip', (_req, res) => {
    try {
      const zipPath = path.join(os.tmpdir(), 'MOBILE-INDIA-Godot4.7-Full-Android.zip');
      if (!fs.existsSync(zipPath)) {
        const projectDir = path.resolve(__dirname, 'Project');
        const entries = collectDirEntries(projectDir, 'MOBILE-INDIA-Godot4.7', new Set(['.import', '.godot']));
        if (entries.length === 0) {
          res.status(404).json({ error: 'Godot 4.7 project directory not found' });
          return;
        }
        writeZipArchive(zipPath, entries);
      }
      res.download(zipPath, 'MOBILE-INDIA-Godot4.7-Full-Android.zip');
    } catch {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to prepare Godot 4.7 ZIP archive' });
      }
    }
  });

  // On-demand MOBILE INDIA exact preview game Android APK Builder ZIP (Capacitor + GitHub Actions)
  app.get('/api/download/mobile-india-apk-zip', (_req, res) => {
    try {
      const zipPath = path.join(os.tmpdir(), 'MOBILE-INDIA-Android-APK-Builder.zip');
      if (!fs.existsSync(zipPath)) {
        const distDir = path.resolve(__dirname, 'dist');
        const prefix = 'MOBILE-INDIA-Android-APK';
        const pkgJson = JSON.stringify(
          {
            name: 'mobile-india-android-apk',
            version: '1.0.0',
            private: true,
            description: 'MOBILE INDIA by OM GAMES — Standalone Android APK Wrapper (Capacitor)',
            scripts: {
              'android:init': 'npx cap add android && npx cap sync android',
              'android:sync': 'npx cap sync android',
              'android:open': 'npx cap open android',
            },
            dependencies: {
              '@capacitor/core': '^6.1.2',
              '@capacitor/android': '^6.1.2',
            },
            devDependencies: {
              '@capacitor/cli': '^6.1.2',
            },
          },
          null,
          2,
        );
        const capConfig = JSON.stringify(
          {
            appId: 'com.omgames.mobileindia',
            appName: 'MOBILE INDIA',
            webDir: 'www',
            server: { androidScheme: 'https' },
            android: {
              backgroundColor: '#06080d',
              allowMixedContent: true,
              captureInput: true,
              webContentsDebuggingEnabled: false,
            },
          },
          null,
          2,
        );
        const ghWorkflow = [
          'name: Build MOBILE INDIA Android APK',
          '',
          'on:',
          '  workflow_dispatch:',
          '  push:',
          '    branches: [ main, master ]',
          '',
          'jobs:',
          '  build-apk:',
          '    runs-on: ubuntu-latest',
          '    steps:',
          '      - uses: actions/checkout@v4',
          '      - uses: actions/setup-node@v4',
          '        with:',
          "          node-version: '20'",
          '      - uses: actions/setup-java@v4',
          '        with:',
          "          distribution: 'temurin'",
          "          java-version: '17'",
          '      - run: npm install',
          '      - run: |',
          '          if [ ! -d "android" ]; then npx cap add android; fi',
          '          npx cap sync android',
          '      - name: Enforce Fullscreen Landscape & Hardware WebGL',
          '        run: |',
          '          python3 -c \'import pathlib,re; m=pathlib.Path("android/app/src/main/AndroidManifest.xml"); t=m.read_text(); t=t.replace("<application","<application android:hardwareAccelerated=\\"true\\"",1) if "hardwareAccelerated" not in t else t; t=re.sub(r"android:screenOrientation=\\"[^\\"]*\\"","android:screenOrientation=\\"sensorLandscape\\"",t) if "screenOrientation" in t else t.replace("<activity","<activity android:screenOrientation=\\"sensorLandscape\\"",1); m.write_text(t)\'',
          '      - name: Apply MOBILE INDIA Icons',
          '        run: |',
          '          for dir in mipmap-mdpi mipmap-hdpi mipmap-xhdpi mipmap-xxhdpi mipmap-xxxhdpi; do',
          '            mkdir -p "android/app/src/main/res/$dir"',
          '            cp www/pwa-512x512.png "android/app/src/main/res/$dir/ic_launcher.png"',
          '            cp www/pwa-maskable-512x512.png "android/app/src/main/res/$dir/ic_launcher_round.png"',
          '          done',
          '      - name: Build Debug APK',
          '        working-directory: android',
          '        run: chmod +x gradlew && ./gradlew assembleDebug',
          '      - uses: actions/upload-artifact@v4',
          '        with:',
          '          name: MOBILE-INDIA-APK',
          '          path: android/app/build/outputs/apk/debug/app-debug.apk',
          '',
        ].join('\n');
        const readme = [
          '# MOBILE INDIA (OM GAMES) — Standalone Android APK Builder',
          '',
          '## Option 1: Bina PC ke Free .apk (GitHub Actions)',
          '1. GitHub par New Repository banake is ZIP ki saari files root me upload karo.',
          '2. Actions tab -> Build MOBILE INDIA Android APK -> Run workflow.',
          '3. 2-3 minute baad Artifacts -> MOBILE-INDIA-APK download karke install karo!',
          '',
          '## Option 2: PC par Android Studio',
          'npm install && npx cap add android && npx cap sync android && npx cap open android',
          '',
        ].join('\n');

        const entries: Array<{ name: string; data: Buffer }> = [
          { name: `${prefix}/package.json`, data: Buffer.from(`${pkgJson}\n`, 'utf8') },
          { name: `${prefix}/capacitor.config.json`, data: Buffer.from(`${capConfig}\n`, 'utf8') },
          { name: `${prefix}/.github/workflows/build-apk.yml`, data: Buffer.from(ghWorkflow, 'utf8') },
          { name: `${prefix}/README_HOW_TO_BUILD_APK.md`, data: Buffer.from(readme, 'utf8') },
          ...collectDirEntries(distDir, `${prefix}/www`, new Set(['downloads', 'aistudio'])),
        ];
        if (entries.length <= 4) {
          res.status(404).json({ error: 'Built game files not found — run npm run build first' });
          return;
        }
        writeZipArchive(zipPath, entries);
      }
      res.download(zipPath, 'MOBILE-INDIA-Android-APK-Builder.zip');
    } catch {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to prepare MOBILE INDIA APK Builder ZIP' });
      }
    }
  });

  const httpServer = http.createServer(app);
  createMultiplayerServer(httpServer);

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // HMR is disabled in AI Studio preview; serve a clean /@vite/client stub that keeps
    // Vite's CSS injection (updateStyle/removeStyle) working without opening a doomed WS to :24678.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url) {
  return url;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        res.sendFile(path.join(distDir, 'index.html'));
        return;
      }
      next();
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DEADLY WORLD full-stack multiplayer server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
