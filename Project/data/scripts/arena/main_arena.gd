extends Node3D

# Main TDM Warehouse Combat Arena Controller (Godot 4.7)
# Loads tdm_map.gltf + all 41 exact collision AABBs + 9 Explosive Barrels,
# spawns Player FPS Controller, runs Zombie Survival / 6-Step Tutorial / Online TDM Sync,
# and wires BGMI HUD + Android Multi-Touch Controls!

const TDM_MAP_SCENE := preload("res://data/models/maps/tdm_map/tdm_map.glb")
const BARREL_SCENE := preload("res://data/scenes/barrel.tscn")
const CHARACTER_SCENE := preload("res://data/scenes/character.tscn")
const ZOMBIE_MANAGER_SCRIPT := preload("res://data/scripts/zombie/zombie_manager.gd")
const REMOTE_PLAYER_SCRIPT := preload("res://data/scripts/net/remote_player.gd")

const INITIAL_BARREL_SPAWNS: Array[Dictionary] = [
	{"x": -4.2, "z": 15.5, "rot": 0.75},
	{"x": 4.5, "z": 12.8, "rot": 0.25},
	{"x": 0.0, "z": 19.5, "rot": 1.90},
	{"x": -15.5, "z": 14.2, "rot": 2.60},
	{"x": 15.8, "z": 13.5, "rot": 0.45},
	{"x": -3.5, "z": 1.5, "rot": 1.20},
	{"x": 14.5, "z": -15.5, "rot": 2.10},
	{"x": -14.5, "z": -15.5, "rot": 0.90},
	{"x": 0.0, "z": -12.5, "rot": 1.60},
]

# Exact 41 ground-level collision AABBs matching tdm_map.gltf (minX, maxX, minZ, maxZ)
const TDM_MAP_OBSTACLES: Array[Array] = [
	# Center brick stronghold walls (preserving both 4m doorways at X in [-2, 2], Z = +/-6)
	[-8.0, -2.0, 5.4, 6.0],
	[2.0, 8.0, 5.4, 6.0],
	[-8.0, -2.0, -6.0, -5.4],
	[2.0, 8.0, -6.0, -5.4],
	[-8.0, -7.4, -6.0, 6.0],
	[7.4, 8.0, -6.0, 6.0],
	# Side stairways & raised concrete decks
	[-16.3, -8.3, -2.0, 2.0],
	[8.3, 16.3, -2.0, 2.0],
	[-28.0, -20.0, 1.0, 5.0],
	[20.0, 28.0, -5.0, -1.0],
	[-20.15, -19.55, -6.84, -0.84],
	# Concrete tactical walls, blast baffles, pillars & low cover
	[-30.0, -12.0, 26.6, 27.4],
	[12.0, 30.0, 26.6, 27.4],
	[-30.0, -12.0, -27.4, -26.6],
	[12.0, 30.0, -27.4, -26.6],
	[-10.3, -9.7, 16.5, 23.5],
	[9.7, 10.3, -23.5, -16.5],
	[5.0, 11.0, 15.7, 16.3],
	[-11.0, -5.0, -16.3, -15.7],
	[-14.6, -13.4, 9.4, 10.6],
	[13.4, 14.6, 9.4, 10.6],
	[-14.6, -13.4, -10.6, -9.4],
	[13.4, 14.6, -10.6, -9.4],
	[25.9, 26.5, 8.0, 12.0],
	[21.5, 26.5, 7.7, 8.3],
	[-26.5, -25.9, -12.0, -8.0],
	[-26.5, -21.5, -8.3, -7.7],
	# Wooden supply crates
	[-7.05, -5.55, 21.45, 22.95],
	[-5.0, -3.0, 21.0, 23.0],
	[-26.6, -25.4, 32.4, 33.6],
	[-18.0, -16.8, -19.2, -18.0],
	[-21.2, -18.8, -19.2, -16.8],
	[16.8, 18.0, 18.0, 19.2],
	[18.8, 21.2, 16.8, 19.2],
	[5.55, 7.05, -22.95, -21.45],
	[3.0, 5.0, -23.0, -21.0],
	[25.4, 26.6, -33.6, -32.4],
	# Steel shipping containers
	[-25.0, -19.0, 10.8, 13.2],
	[-28.2, -25.8, -23.0, -17.0],
	[19.0, 25.0, -13.2, -10.8],
	[25.8, 28.2, 17.0, 23.0],
]

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var sun_light: DirectionalLight3D = $SunLight
@onready var map_container: Node3D = $MapContainer
@onready var barrels_container: Node3D = $BarrelsContainer
@onready var remote_players_container: Node3D = $RemotePlayersContainer
@onready var hud: CanvasLayer = $HUD
@onready var mobile_controls: CanvasLayer = $MobileControls

var player: CharacterBody3D = null
var zombie_manager: Node3D = null
var _remote_nodes: Dictionary = {}

func _ready() -> void:
	GameState.apply_graphics_mode(get_viewport(), world_env.environment, sun_light)
	GameState.graphics_changed.connect(_on_graphics_changed)

	_build_tdm_warehouse_map()
	_spawn_explosive_barrels()
	_spawn_local_player()
	_wire_hud_and_controls()
	_setup_game_mode()

func _on_graphics_changed(_mode_id: String) -> void:
	GameState.apply_graphics_mode(get_viewport(), world_env.environment, sun_light)

func _build_tdm_warehouse_map() -> void:
	# 1. Visual TDM Warehouse GLB geometry (standard glTF 2.0 binary with scene=0 & embedded textures)
	if TDM_MAP_SCENE != null:
		var map_inst: Node = TDM_MAP_SCENE.instantiate()
		if map_inst is Node3D:
			map_container.add_child(map_inst)

	# Concrete safety base deck slightly below y=0 so arena floor is always solid
	var floor_mesh: MeshInstance3D = MeshInstance3D.new()
	var fm: PlaneMesh = PlaneMesh.new()
	fm.size = Vector2(68.0, 84.0)
	floor_mesh.mesh = fm
	floor_mesh.position = Vector3(0.0, -0.04, 0.0)
	var fmat: StandardMaterial3D = StandardMaterial3D.new()
	fmat.albedo_color = Color(0.42, 0.43, 0.41, 1.0)
	fmat.roughness = 0.92
	floor_mesh.material_override = fmat
	map_container.add_child(floor_mesh)

	# 2. Exact Floor + 4 Perimeter Walls + 41 Tactical Cover AABB Colliders
	var col_body: StaticBody3D = StaticBody3D.new()
	col_body.name = "TDMColliders"
	col_body.collision_layer = 1
	col_body.collision_mask = 1 | 2
	map_container.add_child(col_body)

	# Ground plane collider covering [-36..36, -44..44]
	_add_box_collider(col_body, Vector3(0.0, -0.5, 0.0), Vector3(72.0, 1.0, 88.0))

	# Outer perimeter walls
	_add_box_collider(col_body, Vector3(0.0, 3.0, -40.5), Vector3(66.0, 6.0, 1.0))
	_add_box_collider(col_body, Vector3(0.0, 3.0, 40.5), Vector3(66.0, 6.0, 1.0))
	_add_box_collider(col_body, Vector3(-32.5, 3.0, 0.0), Vector3(1.0, 6.0, 82.0))
	_add_box_collider(col_body, Vector3(32.5, 3.0, 0.0), Vector3(1.0, 6.0, 82.0))

	# All 41 exact warehouse cover obstacles
	for box in TDM_MAP_OBSTACLES:
		var min_x: float = float(box[0])
		var max_x: float = float(box[1])
		var min_z: float = float(box[2])
		var max_z: float = float(box[3])
		var cx: float = (min_x + max_x) * 0.5
		var cz: float = (min_z + max_z) * 0.5
		var sx: float = maxf(0.2, max_x - min_x)
		var sz: float = maxf(0.2, max_z - min_z)
		_add_box_collider(col_body, Vector3(cx, 1.6, cz), Vector3(sx, 3.2, sz))

func _add_box_collider(parent: StaticBody3D, center: Vector3, size: Vector3) -> void:
	var cs: CollisionShape3D = CollisionShape3D.new()
	var shape: BoxShape3D = BoxShape3D.new()
	shape.size = size
	cs.shape = shape
	cs.position = center
	parent.add_child(cs)

func _spawn_explosive_barrels() -> void:
	if BARREL_SCENE == null:
		return
	for info in INITIAL_BARREL_SPAWNS:
		var b: Node3D = BARREL_SCENE.instantiate() as Node3D
		barrels_container.add_child(b)
		b.global_position = Vector3(float(info["x"]), 1.15, float(info["z"]))
		b.rotation.y = float(info["rot"])

func _spawn_local_player() -> void:
	player = CHARACTER_SCENE.instantiate() as CharacterBody3D
	add_child(player)
	var is_blue: bool = GameState.selected_mode == "tdm" and NetManager.self_team == "blue"
	var spawn_pos: Vector3 = Vector3(0.0, 0.3, -29.5) if is_blue else Vector3(0.0, 0.3, 29.5)
	player.call("respawn_at", spawn_pos, not is_blue)

func _wire_hud_and_controls() -> void:
	if hud and hud.has_method("bind_arena"):
		hud.call("bind_arena", self, player)
	if mobile_controls and mobile_controls.has_method("bind_player"):
		mobile_controls.call("bind_player", player)

func _setup_game_mode() -> void:
	if GameState.selected_mode == "tdm":
		NetManager.remote_players_changed.connect(_on_remote_players_changed)
		NetManager.room_updated.connect(_on_room_updated)
		NetManager.kill_feed_added.connect(_on_kill_feed_added)
		NetManager.local_player_damaged.connect(_on_net_local_damaged)
		NetManager.local_player_respawned.connect(_on_net_local_respawned)
		if not NetManager.is_online_active():
			if GameState.use_lan_mode:
				NetManager.join_lan_tdm(GameState.lan_host_ip, GameState.lan_port)
			else:
				NetManager.connect_cloud_tdm(GameState.server_ws_url, GameState.room_code)
		_on_remote_players_changed(NetManager.remote_players)
		if hud and hud.has_method("set_tdm_mode"):
			hud.call("set_tdm_mode", true, NetManager.room_code)
	else:
		# Zombie Survival OR 6-Step Combat Tutorial
		zombie_manager = ZOMBIE_MANAGER_SCRIPT.new() as Node3D
		zombie_manager.name = "ZombieManager"
		add_child(zombie_manager)
		zombie_manager.connect("wave_changed", _on_wave_changed)
		zombie_manager.connect("tutorial_updated", _on_tutorial_updated)
		zombie_manager.connect("zombie_killed_event", _on_kill_feed_added)
		if player:
			player.connect("tutorial_action", _on_player_tutorial_action)
		if hud and hud.has_method("set_tdm_mode"):
			hud.call("set_tdm_mode", false, "")
		if GameState.selected_mode == "tutorial":
			zombie_manager.call("start_tutorial", player)
		else:
			zombie_manager.call("start_wave", 1, player)

func skip_tutorial() -> void:
	if zombie_manager and zombie_manager.has_method("skip_tutorial"):
		zombie_manager.call("skip_tutorial")

func restart_match() -> void:
	get_tree().paused = false
	get_tree().reload_current_scene()

func return_to_lobby() -> void:
	get_tree().paused = false
	NetManager.disconnect_all()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file("res://data/scenes/lobby.tscn")

func _on_player_tutorial_action(action_name: String) -> void:
	if zombie_manager and zombie_manager.has_method("notify_tutorial_action"):
		zombie_manager.call("notify_tutorial_action", action_name)

func _on_wave_changed(wave: int, alive_count: int, total_count: int, speed_mult: float, dmg_mult: float) -> void:
	if player:
		player.set("current_wave", wave)
	if hud and hud.has_method("update_wave_info"):
		hud.call("update_wave_info", wave, alive_count, total_count, speed_mult, dmg_mult)

func _on_tutorial_updated(active: bool, step_idx: int, title: String, instruction: String) -> void:
	if hud and hud.has_method("update_tutorial_banner"):
		hud.call("update_tutorial_banner", active, step_idx, title, instruction)

func _on_kill_feed_added(killer: String, victim: String, weapon_label: String, headshot: bool) -> void:
	if hud and hud.has_method("push_kill_feed"):
		hud.call("push_kill_feed", killer, victim, weapon_label, headshot)

func _on_room_updated(red_score: int, blue_score: int, online_count: int) -> void:
	if hud and hud.has_method("update_tdm_score"):
		hud.call("update_tdm_score", red_score, blue_score, online_count)

func _on_net_local_damaged(new_hp: int, attacker: String) -> void:
	if player and player.has_method("set_authoritative_hp"):
		player.call("set_authoritative_hp", new_hp, attacker)

func _on_net_local_respawned(spawn_pos: Vector3, team: String) -> void:
	if player and player.has_method("respawn_at"):
		player.call("respawn_at", spawn_pos, team != "blue")

func _on_remote_players_changed(players_dict: Dictionary) -> void:
	for pid in _remote_nodes.keys():
		if not players_dict.has(pid):
			var old_n: Node = _remote_nodes[pid] as Node
			if is_instance_valid(old_n):
				old_n.queue_free()
			_remote_nodes.erase(pid)

	for pid in players_dict.keys():
		var data: Dictionary = players_dict[pid] as Dictionary
		if not _remote_nodes.has(pid):
			var rp: CharacterBody3D = REMOTE_PLAYER_SCRIPT.new() as CharacterBody3D
			rp.call("setup", str(pid), str(data.get("name", "Operative")), str(data.get("team", "blue")))
			remote_players_container.add_child(rp)
			rp.global_position = data.get("pos", Vector3.ZERO)
			_remote_nodes[pid] = rp
		var node_ref: Node = _remote_nodes[pid] as Node
		if is_instance_valid(node_ref):
			node_ref.call("apply_remote_snapshot", data)
