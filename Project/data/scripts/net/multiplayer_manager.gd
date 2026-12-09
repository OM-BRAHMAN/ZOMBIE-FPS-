extends Node

# Dual-Mode Godot 4.7 Online Multiplayer Manager:
# 1) Cloud WebSocket TDM (connects natively to live /ws/game server with exact JSON protocol)
# 2) Direct LAN / Wi-Fi ENetMultiplayerPeer Host & Join fallback

signal connection_status_changed(status: String, detail: String)
signal room_updated(red_score: int, blue_score: int, online_count: int)
signal remote_players_changed(players: Dictionary)
signal kill_feed_added(killer: String, victim: String, weapon: String, headshot: bool)
signal local_player_damaged(new_hp: int, attacker_name: String)
signal local_player_respawned(spawn_pos: Vector3, team: String)

var mode: String = "offline" # "offline" | "ws" | "enet"
var status: String = "disconnected" # "disconnected" | "connecting" | "connected" | "error"
var self_id: String = ""
var self_team: String = "red"
var room_code: String = "GLOBAL-TDM"
var red_score: int = 0
var blue_score: int = 0

# Map of remote player id -> Dictionary {id, name, team, pos: Vector3, yaw, pitch, weapon, hp, alive, crouch}
var remote_players: Dictionary = {}

var _ws: WebSocketPeer = null
var _ws_joined: bool = false
var _state_send_accum: float = 0.0
var _enet_peer: ENetMultiplayerPeer = null

func _ready() -> void:
	set_process(true)
	multiplayer.peer_connected.connect(_on_enet_peer_connected)
	multiplayer.peer_disconnected.connect(_on_enet_peer_disconnected)
	multiplayer.connected_to_server.connect(_on_enet_connected)
	multiplayer.connection_failed.connect(_on_enet_failed)
	multiplayer.server_disconnected.connect(_on_enet_server_disconnected)

func connect_cloud_tdm(ws_url: String, code: String) -> void:
	disconnect_all()
	mode = "ws"
	room_code = GameState.sanitize_room_code(code)
	status = "connecting"
	connection_status_changed.emit(status, "Connecting to " + room_code + "...")
	_ws = WebSocketPeer.new()
	_ws_joined = false
	var err: Error = _ws.connect_to_url(ws_url)
	if err != OK:
		status = "error"
		connection_status_changed.emit(status, "WebSocket failed (code " + str(err) + ")")
		_ws = null

func host_lan_tdm(port: int = 7777) -> bool:
	disconnect_all()
	_enet_peer = ENetMultiplayerPeer.new()
	var err: Error = _enet_peer.create_server(port, 12)
	if err != OK:
		status = "error"
		connection_status_changed.emit(status, "Could not host LAN on port " + str(port))
		_enet_peer = null
		return false
	multiplayer.multiplayer_peer = _enet_peer
	mode = "enet"
	self_id = str(multiplayer.get_unique_id())
	self_team = "red"
	room_code = "LAN-HOST"
	status = "connected"
	connection_status_changed.emit(status, "Hosting LAN TDM on port " + str(port))
	room_updated.emit(red_score, blue_score, 1)
	return true

func join_lan_tdm(ip: String, port: int = 7777) -> bool:
	disconnect_all()
	_enet_peer = ENetMultiplayerPeer.new()
	var err: Error = _enet_peer.create_client(ip, port)
	if err != OK:
		status = "error"
		connection_status_changed.emit(status, "Failed to join LAN " + ip)
		_enet_peer = null
		return false
	multiplayer.multiplayer_peer = _enet_peer
	mode = "enet"
	room_code = "LAN-" + ip
	status = "connecting"
	connection_status_changed.emit(status, "Joining LAN " + ip + ":" + str(port) + "...")
	return true

func disconnect_all() -> void:
	if _ws != null:
		_ws.close()
		_ws = null
	_ws_joined = false
	if _enet_peer != null:
		_enet_peer.close()
		_enet_peer = null
		multiplayer.multiplayer_peer = null
	mode = "offline"
	status = "disconnected"
	self_id = ""
	remote_players.clear()
	red_score = 0
	blue_score = 0
	remote_players_changed.emit(remote_players)

func is_online_active() -> bool:
	return mode != "offline" and status == "connected"

func send_local_state(pos: Vector3, yaw: float, pitch: float, crouch: bool, weapon_id: String, hp: int, delta: float) -> void:
	if not is_online_active():
		return
	_state_send_accum += delta
	if _state_send_accum < 0.05:
		return
	_state_send_accum = 0.0

	if mode == "ws" and _ws != null and _ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_send_ws_json({
			"type": "state",
			"x": snappedf(pos.x, 0.01),
			"y": snappedf(pos.y, 0.01),
			"z": snappedf(pos.z, 0.01),
			"yaw": snappedf(yaw, 0.001),
			"pitch": snappedf(pitch, 0.001),
			"crouch": crouch,
			"weaponId": weapon_id,
		})
	elif mode == "enet" and multiplayer.has_multiplayer_peer():
		_rpc_sync_player_state.rpc(GameState.callsign, self_team, pos, yaw, pitch, crouch, weapon_id, hp)

func send_hit_player(target_id: String, damage: int, weapon_id: String, headshot: bool) -> void:
	if not is_online_active():
		return
	if mode == "ws" and _ws != null and _ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_send_ws_json({
			"type": "hit",
			"targetId": target_id,
			"damage": damage,
			"weaponId": weapon_id,
			"headshot": headshot,
		})
	elif mode == "enet" and multiplayer.has_multiplayer_peer():
		var peer_int: int = int(target_id)
		if peer_int > 0:
			_rpc_apply_damage.rpc_id(peer_int, damage, GameState.callsign, weapon_id, headshot)

func send_grenade_throw(pos: Vector3, vel: Vector3) -> void:
	if mode == "ws" and _ws != null and _ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_send_ws_json({
			"type": "grenade",
			"x": snappedf(pos.x, 0.01),
			"y": snappedf(pos.y, 0.01),
			"z": snappedf(pos.z, 0.01),
			"vx": snappedf(vel.x, 0.01),
			"vy": snappedf(vel.y, 0.01),
			"vz": snappedf(vel.z, 0.01),
		})

func _process(_delta: float) -> void:
	if mode != "ws" or _ws == null:
		return
	_ws.poll()
	var st: WebSocketPeer.State = _ws.get_ready_state()
	if st == WebSocketPeer.STATE_OPEN:
		if not _ws_joined:
			_ws_joined = true
			_send_ws_json({
				"type": "join",
				"roomCode": room_code,
				"name": GameState.callsign,
				"weaponId": GameState.primary_weapon,
			})
		while _ws.get_available_packet_count() > 0:
			var raw: String = _ws.get_packet().get_string_from_utf8()
			_handle_ws_message(raw)
	elif st == WebSocketPeer.STATE_CLOSED:
		if status != "disconnected":
			status = "error"
			connection_status_changed.emit(status, "Disconnected from server")
		_ws = null

func _send_ws_json(payload: Dictionary) -> void:
	if _ws != null and _ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_ws.send_text(JSON.stringify(payload))

func _handle_ws_message(raw: String) -> void:
	var parsed: Variant = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	var msg: Dictionary = parsed as Dictionary
	var mtype: String = str(msg.get("type", ""))
	match mtype:
		"welcome", "joined":
			self_id = str(msg.get("selfId", msg.get("id", "")))
			self_team = str(msg.get("team", "red"))
			status = "connected"
			connection_status_changed.emit(status, "Connected: " + room_code + " (" + self_team.to_upper() + ")")
			var sx: float = float(msg.get("x", 0.0))
			var sz: float = float(msg.get("z", 31.0 if self_team == "red" else -31.0))
			local_player_respawned.emit(Vector3(sx, 1.0, sz), self_team)
		"room:state", "snapshot":
			red_score = int(msg.get("redScore", red_score))
			blue_score = int(msg.get("blueScore", blue_score))
			var plist: Variant = msg.get("players", [])
			if typeof(plist) == TYPE_ARRAY:
				var seen: Dictionary = {}
				for entry_v in plist:
					if typeof(entry_v) != TYPE_DICTIONARY:
						continue
					var entry: Dictionary = entry_v as Dictionary
					var pid: String = str(entry.get("id", ""))
					if pid == "" or pid == self_id:
						continue
					seen[pid] = true
					remote_players[pid] = {
						"id": pid,
						"name": str(entry.get("name", "Operative")),
						"team": str(entry.get("team", "blue")),
						"pos": Vector3(float(entry.get("x", 0.0)), float(entry.get("y", 0.0)), float(entry.get("z", 0.0))),
						"yaw": float(entry.get("yaw", 0.0)),
						"pitch": float(entry.get("pitch", 0.0)),
						"crouch": bool(entry.get("crouch", false)),
						"weapon": str(entry.get("weaponId", "kriss")),
						"hp": int(entry.get("hp", 100)),
						"alive": bool(entry.get("alive", true)),
					}
				for existing_id in remote_players.keys():
					if not seen.has(existing_id):
						remote_players.erase(existing_id)
				remote_players_changed.emit(remote_players)
				room_updated.emit(red_score, blue_score, remote_players.size() + 1)
		"player:left":
			var lid: String = str(msg.get("playerId", ""))
			if remote_players.has(lid):
				remote_players.erase(lid)
				remote_players_changed.emit(remote_players)
				room_updated.emit(red_score, blue_score, remote_players.size() + 1)
		"damage", "player:damaged":
			var tid: String = str(msg.get("targetId", ""))
			if tid == self_id:
				local_player_damaged.emit(int(msg.get("hp", 100)), str(msg.get("attackerName", "Enemy")))
		"kill", "player:killed":
			red_score = int(msg.get("redScore", red_score))
			blue_score = int(msg.get("blueScore", blue_score))
			kill_feed_added.emit(
				str(msg.get("killerName", "Operative")),
				str(msg.get("victimName", "Enemy")),
				str(msg.get("weaponId", "kriss")).to_upper(),
				bool(msg.get("headshot", false))
			)
			room_updated.emit(red_score, blue_score, remote_players.size() + 1)
		"respawn":
			var r_team: String = str(msg.get("team", self_team))
			var rx: float = float(msg.get("x", 0.0))
			var rz: float = float(msg.get("z", 31.0 if r_team == "red" else -31.0))
			local_player_respawned.emit(Vector3(rx, 1.0, rz), r_team)

# --- ENet LAN RPCs ---
func _on_enet_peer_connected(peer_id: int) -> void:
	if multiplayer.is_server():
		var assigned_team: String = "blue" if (remote_players.size() % 2 == 0) else "red"
		_rpc_assign_team.rpc_id(peer_id, assigned_team)
	room_updated.emit(red_score, blue_score, remote_players.size() + 1)

func _on_enet_peer_disconnected(peer_id: int) -> void:
	var pid: String = str(peer_id)
	if remote_players.has(pid):
		remote_players.erase(pid)
		remote_players_changed.emit(remote_players)
	room_updated.emit(red_score, blue_score, remote_players.size() + 1)

func _on_enet_connected() -> void:
	self_id = str(multiplayer.get_unique_id())
	status = "connected"
	connection_status_changed.emit(status, "Connected to LAN Host!")

func _on_enet_failed() -> void:
	status = "error"
	connection_status_changed.emit(status, "LAN connection failed")

func _on_enet_server_disconnected() -> void:
	status = "error"
	connection_status_changed.emit(status, "LAN host disconnected")

@rpc("authority", "reliable")
func _rpc_assign_team(team: String) -> void:
	self_team = team
	var spawn_z: float = 31.0 if team == "red" else -31.0
	local_player_respawned.emit(Vector3(0.0, 1.0, spawn_z), team)

@rpc("any_peer", "unreliable_ordered")
func _rpc_sync_player_state(p_name: String, team: String, pos: Vector3, yaw: float, pitch: float, crouch: bool, weapon_id: String, hp: int) -> void:
	var pid: String = str(multiplayer.get_remote_sender_id())
	if pid == self_id or pid == "0":
		return
	remote_players[pid] = {
		"id": pid,
		"name": p_name,
		"team": team,
		"pos": pos,
		"yaw": yaw,
		"pitch": pitch,
		"crouch": crouch,
		"weapon": weapon_id,
		"hp": hp,
		"alive": hp > 0,
	}
	remote_players_changed.emit(remote_players)

@rpc("any_peer", "reliable")
func _rpc_apply_damage(damage: int, attacker_name: String, weapon_id: String, headshot: bool) -> void:
	local_player_damaged.emit(-damage, attacker_name)
	if damage >= 100:
		_rpc_broadcast_kill.rpc(attacker_name, GameState.callsign, weapon_id.to_upper(), headshot)

@rpc("any_peer", "call_local", "reliable")
func _rpc_broadcast_kill(killer: String, victim: String, weapon_label: String, headshot: bool) -> void:
	kill_feed_added.emit(killer, victim, weapon_label, headshot)
