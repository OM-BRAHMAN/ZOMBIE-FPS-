extends CharacterBody3D

# Complete Godot 4.7 First-Person Combat Controller for MOBILE INDIA
# Supports: MK 23, Glock 17, Kriss Vector (with Auto-Reload), Slot 4 Tactical Combat Knife
# (auto-equips at 0/0 ammo), V40 Mini Frag Grenade with live 5.0s fuse timer, BGMI Medkit heal,
# Tutorial action hooks, Online TDM sync, and Android Multi-Touch controls!

signal hud_state_changed(state: Dictionary)
signal hit_confirmed(is_headshot: bool, is_kill: bool)
signal player_damaged_feedback(hp: int, attacker: String)
signal player_died(kills: int, headshots: int, wave: int)
signal tutorial_action(action_name: String)
signal loot_collected_feedback(message: String)

const GRENADE_SCRIPT := preload("res://data/scripts/weapon/grenade_projectile.gd")
const SPARK_SCENE := preload("res://data/scenes/spark.tscn")

const WEAPON_STATS: Dictionary = {
	"mk_23": {
		"name": "MK 23",
		"slot": 1,
		"damage": 38,
		"rpm": 360.0,
		"auto": false,
		"mag_size": 12,
		"start_reserve": 72,
		"reload_time": 1.65,
		"recoil": 0.032,
		"range": 95.0,
		"ads_fov": 56.0,
	},
	"glock_17": {
		"name": "GLOCK 17",
		"slot": 2,
		"damage": 30,
		"rpm": 460.0,
		"auto": false,
		"mag_size": 17,
		"start_reserve": 102,
		"reload_time": 1.50,
		"recoil": 0.025,
		"range": 90.0,
		"ads_fov": 58.0,
	},
	"kriss": {
		"name": "KRISS VECTOR",
		"slot": 3,
		"damage": 26,
		"rpm": 860.0,
		"auto": true,
		"mag_size": 30,
		"start_reserve": 180,
		"reload_time": 1.85,
		"recoil": 0.020,
		"range": 105.0,
		"ads_fov": 52.0,
	},
	"knife": {
		"name": "COMBAT KNIFE",
		"slot": 4,
		"damage": 75,
		"rpm": 125.0,
		"auto": false,
		"mag_size": 0,
		"start_reserve": 0,
		"reload_time": 0.0,
		"recoil": 0.0,
		"range": 3.1,
		"ads_fov": 68.0,
	},
}

const FOOTSTEP_PATHS: Array[String] = [
	"res://data/audios/character/footsteep/concrete/0.ogg",
	"res://data/audios/character/footsteep/concrete/1.ogg",
	"res://data/audios/character/footsteep/concrete/2.ogg",
	"res://data/audios/character/footsteep/concrete/3.ogg",
	"res://data/audios/character/footsteep/concrete/4.ogg",
	"res://data/audios/character/footsteep/concrete/5.ogg",
	"res://data/audios/character/footsteep/concrete/6.ogg",
]

@onready var head: Node3D = $Head
@onready var camera: Camera3D = $Head/Camera3D
@onready var weapon_rig: Node3D = $Head/Camera3D/WeaponRig
@onready var mk23_node: Node3D = $Head/Camera3D/WeaponRig/Mk23
@onready var glock_node: Node3D = $Head/Camera3D/WeaponRig/Glock17
@onready var kriss_node: Node3D = $Head/Camera3D/WeaponRig/Kriss
@onready var muzzle_light: OmniLight3D = $Head/Camera3D/WeaponRig/MuzzleLight
@onready var shoot_ray: RayCast3D = $Head/Camera3D/ShootRay
@onready var weapon_sfx: AudioStreamPlayer = $Audio/WeaponSfx
@onready var footstep_sfx: AudioStreamPlayer = $Audio/FootstepSfx
@onready var body_collision: CollisionShape3D = $CollisionShape3D

# Health & combat state
var max_hp: int = 100
var hp: int = 100
var is_dead: bool = false
var paused: bool = false
var kills_session: int = 0
var headshots_session: int = 0
var current_wave: int = 1

# Movement
var base_walk_speed: float = 7.4
var base_sprint_speed: float = 11.2
var base_crouch_speed: float = 4.5
var jump_velocity: float = 7.6
var gravity: float = 22.0
var is_crouching: bool = false
var is_sprinting: bool = false
var is_ads: bool = false
var _pitch: float = 0.0
var _step_accum: float = 0.0
var _move_tutorial_sent: bool = false

# Touch inputs (driven by MobileControls on Android)
var touch_move_vec: Vector2 = Vector2.ZERO
var touch_firing: bool = false
var touch_sprinting: bool = false

# Weapons, ammo, reload
var current_weapon: String = "kriss"
var mag_ammo: Dictionary = {"mk_23": 12, "glock_17": 17, "kriss": 30}
var reserve_ammo: Dictionary = {"mk_23": 72, "glock_17": 102, "kriss": 180}
var _fire_cooldown: float = 0.0
var _reloading: bool = false
var _reload_timer: float = 0.0
var _reload_total: float = 1.5
var _recoil_kick: float = 0.0
var _muzzle_flash_timer: float = 0.0
var _knife_slash_timer: float = 0.0
var _knife_rig: Node3D
var _grenade_rig: Node3D

# V40 Mini Grenade (5.0-second live fuse in hand)
var grenades: int = 3
var grenade_cooking: bool = false
var grenade_fuse: float = 5.0
const GRENADE_FUSE_MAX: float = 5.0

# BGMI Medkit (3.0s heal channel)
var medkits: int = 2
var healing: bool = false
var heal_timer: float = 0.0
const HEAL_DURATION: float = 3.0

var _audio_cache: Dictionary = {}
var _footstep_streams: Array[AudioStream] = []
var _weapon_anims: Dictionary = {}
var _hud_emit_accum: float = 0.0
var _base_rig_pos: Vector3 = Vector3(0.14, -0.15, -0.34)
var _ads_rig_pos: Vector3 = Vector3(0.0, -0.10, -0.26)

func _ready() -> void:
	add_to_group("player")
	collision_layer = 1
	collision_mask = 1 | 2
	current_weapon = GameState.primary_weapon if WEAPON_STATS.has(GameState.primary_weapon) else "kriss"
	_load_audio_assets()
	_setup_weapon_gltfs()
	_build_knife_and_grenade_viewmodels()
	_equip_weapon(current_weapon, false)
	if not GameState.touch_controls_enabled:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	_emit_hud_state()

func _setup_weapon_gltfs() -> void:
	var rigs: Dictionary = {
		"mk_23": mk23_node,
		"glock_17": glock_node,
		"kriss": kriss_node,
	}
	for wid in rigs.keys():
		var wnode: Node3D = rigs[wid] as Node3D
		if wnode == null:
			continue
		var model_root: Node3D = wnode.get_node_or_null("Model") as Node3D
		var stack: Array[Node] = [wnode]
		var found_ap: AnimationPlayer = null
		var found_skel: Skeleton3D = null
		while not stack.is_empty():
			var cur: Node = stack.pop_back()
			if cur is MeshInstance3D:
				var mi: MeshInstance3D = cur as MeshInstance3D
				mi.extra_cull_margin = 16.0
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			elif cur is AnimationPlayer and found_ap == null:
				found_ap = cur as AnimationPlayer
			elif cur is Skeleton3D and found_skel == null:
				found_skel = cur as Skeleton3D
			for ch in cur.get_children():
				stack.append(ch)
		if found_ap != null:
			_weapon_anims[wid] = found_ap
			# Pose at Shoot/Idle frame 0 for clean forward-aimed ready stance
			for ready_name in ["Shoot", "Idle", "Draw"]:
				if found_ap.has_animation(ready_name):
					found_ap.play(ready_name)
					found_ap.seek(0.0, true)
					found_ap.pause()
					break
		if found_skel != null and model_root != null:
			# Auto-anchor directly on the weapon receiver bone so gun & gloved hands sit right in FPS view!
			var anchor_idx: int = -1
			for bi in range(found_skel.get_bone_count()):
				var bname: String = found_skel.get_bone_name(bi).to_lower()
				if "mark23" in bname or "glock" in bname or "vector" in bname:
					anchor_idx = bi
					break
			if anchor_idx == -1:
				for bi in range(found_skel.get_bone_count()):
					var bname2: String = found_skel.get_bone_name(bi).to_lower()
					if "righthand" in bname2:
						anchor_idx = bi
						break
			if anchor_idx >= 0:
				var bone_world: Vector3 = found_skel.to_global(found_skel.get_bone_global_pose(anchor_idx).origin)
				var bone_in_rig: Vector3 = wnode.to_local(bone_world)
				var fine_tune: Vector3 = Vector3(0.02, -0.02, -0.06) if wid == "kriss" else Vector3(0.02, 0.0, -0.02)
				model_root.position = model_root.position - bone_in_rig + fine_tune

func _play_weapon_anim(weapon_id: String, anim_name: String) -> void:
	if not _weapon_anims.has(weapon_id):
		return
	var ap: AnimationPlayer = _weapon_anims[weapon_id] as AnimationPlayer
	if ap == null:
		return
	if ap.has_animation(anim_name):
		ap.stop()
		ap.play(anim_name)

func _load_audio_assets() -> void:
	var paths: Dictionary = {
		"mk_23_fire": "res://data/audios/weapons/mk_23/fire.ogg",
		"mk_23_reload": "res://data/audios/weapons/mk_23/reload.ogg",
		"mk_23_draw": "res://data/audios/weapons/mk_23/draw.ogg",
		"mk_23_out": "res://data/audios/weapons/mk_23/out.ogg",
		"glock_17_fire": "res://data/audios/weapons/glock_17/fire.ogg",
		"glock_17_reload": "res://data/audios/weapons/glock_17/reload.ogg",
		"glock_17_draw": "res://data/audios/weapons/glock_17/draw.ogg",
		"glock_17_out": "res://data/audios/weapons/glock_17/out.ogg",
		"kriss_fire": "res://data/audios/weapons/kriss/shoot.ogg",
		"kriss_reload": "res://data/audios/weapons/kriss/reload.ogg",
		"kriss_draw": "res://data/audios/weapons/kriss/draw.ogg",
		"kriss_out": "res://data/audios/weapons/kriss/out.ogg",
		"die": "res://data/audios/character/fall/die.ogg",
	}
	for k in paths.keys():
		var p: String = str(paths[k])
		if ResourceLoader.exists(p):
			_audio_cache[k] = load(p) as AudioStream
	for fp in FOOTSTEP_PATHS:
		if ResourceLoader.exists(fp):
			_footstep_streams.append(load(fp) as AudioStream)

func _build_knife_and_grenade_viewmodels() -> void:
	# Slot 4 Tactical Combat Knife viewmodel
	_knife_rig = Node3D.new()
	_knife_rig.name = "KnifeRig"
	weapon_rig.add_child(_knife_rig)

	var handle: MeshInstance3D = MeshInstance3D.new()
	var hm: BoxMesh = BoxMesh.new()
	hm.size = Vector3(0.036, 0.045, 0.14)
	handle.mesh = hm
	var hmat: StandardMaterial3D = StandardMaterial3D.new()
	hmat.albedo_color = Color(0.10, 0.12, 0.15)
	hmat.roughness = 0.72
	handle.material_override = hmat
	_knife_rig.add_child(handle)

	var guard: MeshInstance3D = MeshInstance3D.new()
	var gm: BoxMesh = BoxMesh.new()
	gm.size = Vector3(0.08, 0.028, 0.022)
	guard.mesh = gm
	guard.position = Vector3(0.0, 0.004, -0.075)
	var gmat: StandardMaterial3D = StandardMaterial3D.new()
	gmat.albedo_color = Color(0.75, 0.56, 0.18)
	gmat.metallic = 0.85
	gmat.roughness = 0.30
	guard.material_override = gmat
	_knife_rig.add_child(guard)

	var blade: MeshInstance3D = MeshInstance3D.new()
	var bm: BoxMesh = BoxMesh.new()
	bm.size = Vector3(0.012, 0.044, 0.25)
	blade.mesh = bm
	blade.position = Vector3(0.0, 0.008, -0.205)
	var bmat: StandardMaterial3D = StandardMaterial3D.new()
	bmat.albedo_color = Color(0.84, 0.89, 0.94)
	bmat.metallic = 0.92
	bmat.roughness = 0.18
	blade.material_override = bmat
	_knife_rig.add_child(blade)
	_knife_rig.visible = false

	# V40 Mini Frag Grenade held-in-hand viewmodel
	_grenade_rig = Node3D.new()
	_grenade_rig.name = "GrenadeRig"
	weapon_rig.add_child(_grenade_rig)

	var gbody: MeshInstance3D = MeshInstance3D.new()
	var sm: SphereMesh = SphereMesh.new()
	sm.radius = 0.068
	sm.height = 0.145
	gbody.mesh = sm
	var gbmat: StandardMaterial3D = StandardMaterial3D.new()
	gbmat.albedo_color = Color(0.18, 0.28, 0.18)
	gbmat.metallic = 0.50
	gbmat.roughness = 0.45
	gbody.material_override = gbmat
	_grenade_rig.add_child(gbody)

	var fuse_cap: MeshInstance3D = MeshInstance3D.new()
	var cm: CylinderMesh = CylinderMesh.new()
	cm.top_radius = 0.022
	cm.bottom_radius = 0.026
	cm.height = 0.048
	fuse_cap.mesh = cm
	fuse_cap.position = Vector3(0.0, 0.082, 0.0)
	var fcmat: StandardMaterial3D = StandardMaterial3D.new()
	fcmat.albedo_color = Color(0.95, 0.72, 0.14)
	fcmat.metallic = 0.85
	fcmat.roughness = 0.28
	fuse_cap.material_override = fcmat
	_grenade_rig.add_child(fuse_cap)
	_grenade_rig.visible = false

func _play_sfx(key: String, pitch_min: float = 0.95, pitch_max: float = 1.05) -> void:
	if _audio_cache.has(key) and weapon_sfx:
		weapon_sfx.stream = _audio_cache[key] as AudioStream
		weapon_sfx.pitch_scale = randf_range(pitch_min, pitch_max)
		weapon_sfx.play()

func _input(event: InputEvent) -> void:
	if is_dead or paused:
		return

	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var mm: InputEventMouseMotion = event as InputEventMouseMotion
		apply_look_delta(mm.relative * 0.0024)

	if event.is_action_pressed("key_weapon_1"):
		_equip_weapon("mk_23")
	elif event.is_action_pressed("key_weapon_2"):
		_equip_weapon("glock_17")
	elif event.is_action_pressed("key_weapon_3"):
		_equip_weapon("kriss")
	elif event.is_action_pressed("key_knife"):
		_equip_weapon("knife")
	elif event.is_action_pressed("key_reload"):
		start_reload()
	elif event.is_action_pressed("key_grenade"):
		trigger_grenade_button()
	elif event.is_action_pressed("key_medkit"):
		start_medkit()
	elif event.is_action_pressed("key_crouch"):
		toggle_crouch()
	elif event.is_action_pressed("key_aim"):
		is_ads = true
	elif event.is_action_released("key_aim"):
		is_ads = false
	elif event.is_action_pressed("key_shoot"):
		if grenade_cooking:
			release_grenade()
		else:
			_try_fire(true)

func apply_look_delta(delta_rad: Vector2) -> void:
	if is_dead or paused:
		return
	var sens: float = GameState.camera_sensitivity * (0.62 if is_ads else 1.0)
	rotate_y(-delta_rad.x * sens)
	_pitch = clampf(_pitch - delta_rad.y * sens, deg_to_rad(-82.0), deg_to_rad(82.0))
	head.rotation.x = _pitch

# --- Public Touch / Mobile Controls API ---
func set_touch_move(vec: Vector2, sprint_active: bool) -> void:
	touch_move_vec = vec
	touch_sprinting = sprint_active

func set_touch_fire(active: bool) -> void:
	if active and not touch_firing:
		if grenade_cooking:
			release_grenade()
			touch_firing = false
			return
		_try_fire(true)
	touch_firing = active

func toggle_ads() -> void:
	is_ads = not is_ads
	_emit_hud_state()

func toggle_crouch() -> void:
	is_crouching = not is_crouching
	_emit_hud_state()

func trigger_jump() -> void:
	if is_on_floor() and not is_dead and not paused:
		velocity.y = jump_velocity
		is_crouching = false

func equip_slot(slot_id: String) -> void:
	_equip_weapon(slot_id)

func trigger_grenade_button() -> void:
	if is_dead or paused:
		return
	if grenade_cooking:
		release_grenade()
		return
	if grenades <= 0:
		loot_collected_feedback.emit("NO GRENADES LEFT!")
		return
	_reloading = false
	healing = false
	is_ads = false
	grenade_cooking = true
	grenade_fuse = GRENADE_FUSE_MAX
	_update_weapon_visibility()
	_emit_hud_state()

func release_grenade() -> void:
	if not grenade_cooking:
		return
	grenade_cooking = false
	grenades = maxi(0, grenades - 1)
	var proj: RigidBody3D = GRENADE_SCRIPT.new() as RigidBody3D
	proj.set("fuse_remaining", maxf(0.15, grenade_fuse))
	var root_scene: Node = get_tree().current_scene
	if root_scene:
		root_scene.add_child(proj)
		var forward: Vector3 = -camera.global_transform.basis.z.normalized()
		var spawn_pos: Vector3 = camera.global_position + forward * 0.75 + Vector3(0.0, -0.08, 0.0)
		var throw_vel: Vector3 = forward * 16.5 + Vector3(0.0, 5.2, 0.0) + velocity * 0.25
		proj.global_position = spawn_pos
		proj.linear_velocity = throw_vel
		NetManager.send_grenade_throw(spawn_pos, throw_vel)
	tutorial_action.emit("grenade")
	_update_weapon_visibility()
	_emit_hud_state()

func start_medkit() -> void:
	if is_dead or paused or healing or hp >= max_hp:
		return
	if medkits <= 0:
		loot_collected_feedback.emit("NO MEDKITS LEFT!")
		return
	_reloading = false
	grenade_cooking = false
	is_ads = false
	healing = true
	heal_timer = HEAL_DURATION
	_update_weapon_visibility()
	_emit_hud_state()

func start_reload() -> void:
	if is_dead or paused or _reloading or grenade_cooking or current_weapon == "knife":
		return
	var stats: Dictionary = WEAPON_STATS[current_weapon]
	var cur_mag: int = int(mag_ammo[current_weapon])
	var cur_res: int = int(reserve_ammo[current_weapon])
	if cur_mag >= int(stats["mag_size"]) or cur_res <= 0:
		return
	healing = false
	_reloading = true
	_reload_total = float(stats["reload_time"])
	_reload_timer = _reload_total
	_play_sfx(current_weapon + "_reload", 0.98, 1.02)
	_play_weapon_anim(current_weapon, "Reload")
	tutorial_action.emit("reload")
	_emit_hud_state()

func _equip_weapon(weapon_id: String, play_audio: bool = true) -> void:
	if not WEAPON_STATS.has(weapon_id):
		return
	if grenade_cooking:
		grenade_cooking = false
	_reloading = false
	healing = false
	current_weapon = weapon_id
	if weapon_id == "knife":
		is_ads = false
	_update_weapon_visibility()
	if weapon_id != "knife":
		_play_weapon_anim(weapon_id, "Draw")
		if play_audio:
			_play_sfx(weapon_id + "_draw", 0.96, 1.04)
	_emit_hud_state()

func _update_weapon_visibility() -> void:
	var show_g: bool = grenade_cooking
	if mk23_node:
		mk23_node.visible = (not show_g) and current_weapon == "mk_23"
	if glock_node:
		glock_node.visible = (not show_g) and current_weapon == "glock_17"
	if kriss_node:
		kriss_node.visible = (not show_g) and current_weapon == "kriss"
	if _knife_rig:
		_knife_rig.visible = (not show_g) and current_weapon == "knife"
	if _grenade_rig:
		_grenade_rig.visible = show_g

func _all_firearms_empty() -> bool:
	for wid in ["mk_23", "glock_17", "kriss"]:
		if int(mag_ammo[wid]) > 0 or int(reserve_ammo[wid]) > 0:
			return false
	return true

func _try_fire(is_just_pressed: bool) -> void:
	if is_dead or paused or _fire_cooldown > 0.0 or _reloading or grenade_cooking:
		return
	var stats: Dictionary = WEAPON_STATS[current_weapon]
	var is_auto: bool = bool(stats["auto"])
	if not is_auto and not is_just_pressed:
		return

	healing = false

	if current_weapon == "knife":
		_perform_knife_slash(stats)
		return

	var cur_mag: int = int(mag_ammo[current_weapon])
	if cur_mag <= 0:
		if int(reserve_ammo[current_weapon]) > 0:
			start_reload()
		elif _all_firearms_empty():
			_equip_weapon("knife")
			loot_collected_feedback.emit("AMMO KHATAM! COMBAT KNIFE EQUIPPED!")
		else:
			_play_sfx(current_weapon + "_out", 0.95, 1.05)
		return

	# Consume round & fire
	mag_ammo[current_weapon] = cur_mag - 1
	_fire_cooldown = 60.0 / float(stats["rpm"])
	_recoil_kick = minf(0.14, _recoil_kick + float(stats["recoil"]) * 2.1)
	_pitch = clampf(_pitch + float(stats["recoil"]) * 0.48, deg_to_rad(-82.0), deg_to_rad(82.0))
	head.rotation.x = _pitch
	_muzzle_flash_timer = 0.055
	if muzzle_light:
		muzzle_light.visible = true
	_play_sfx(current_weapon + "_fire", 0.94, 1.07)
	_play_weapon_anim(current_weapon, "Shoot")

	_fire_raycast(int(stats["damage"]), float(stats["range"]), str(stats["name"]), current_weapon)

	# Auto-reload when magazine hits 0, or auto-equip knife if all 3 guns hit 0/0!
	if int(mag_ammo[current_weapon]) <= 0:
		if int(reserve_ammo[current_weapon]) > 0:
			start_reload()
		elif _all_firearms_empty():
			_equip_weapon("knife")
			loot_collected_feedback.emit("0/0 AMMO — COMBAT KNIFE AUTO-EQUIPPED!")
	_emit_hud_state()

func _perform_knife_slash(stats: Dictionary) -> void:
	_fire_cooldown = 60.0 / float(stats["rpm"])
	_knife_slash_timer = 0.24
	_play_sfx("mk_23_draw", 1.35, 1.55)
	tutorial_action.emit("knife")
	_fire_raycast(int(stats["damage"]), float(stats["range"]), "COMBAT KNIFE", "knife")
	_emit_hud_state()

func _fire_raycast(damage: int, max_range: float, weapon_label: String, weapon_id: String) -> void:
	if not shoot_ray:
		return
	shoot_ray.target_position = Vector3(0.0, 0.0, -max_range)
	shoot_ray.force_raycast_update()
	if not shoot_ray.is_colliding():
		return

	var col: Object = shoot_ray.get_collider()
	var hit_pos: Vector3 = shoot_ray.get_collision_point()
	var hit_norm: Vector3 = shoot_ray.get_collision_normal()

	if col is Node:
		var node: Node = col as Node
		# 1. Zombie hit
		if node.is_in_group("zombies") and node.has_method("apply_damage"):
			var is_hs: bool = bool(node.call("is_hit_headshot", hit_pos)) if node.has_method("is_hit_headshot") else false
			var hp_before: int = int(node.get("hp"))
			node.call("apply_damage", damage, is_hs, weapon_label)
			var will_kill: bool = hp_before - (damage * 2 if is_hs else damage) <= 0
			if will_kill:
				kills_session += 1
				if is_hs:
					headshots_session += 1
			hit_confirmed.emit(is_hs, will_kill)
			return

		# 2. Online TDM Remote Player hit
		if node.is_in_group("remote_players") and node.has_method("get_remote_id"):
			var is_hs_r: bool = bool(node.call("is_hit_headshot", hit_pos)) if node.has_method("is_hit_headshot") else false
			var dmg_r: int = damage * 2 if is_hs_r else damage
			NetManager.send_hit_player(str(node.call("get_remote_id")), dmg_r, weapon_id, is_hs_r)
			hit_confirmed.emit(is_hs_r, false)
			return

		# 3. Explosive Barrel hit
		if node.is_in_group("barrels") and node.has_method("apply_barrel_damage"):
			node.call("apply_barrel_damage", float(damage))
			hit_confirmed.emit(false, false)
			_spawn_impact_spark(hit_pos, hit_norm)
			return

	_spawn_impact_spark(hit_pos, hit_norm)

func _spawn_impact_spark(pos: Vector3, normal: Vector3) -> void:
	if SPARK_SCENE == null:
		return
	var root_scene: Node = get_tree().current_scene
	if not root_scene:
		return
	var spark: Node3D = SPARK_SCENE.instantiate() as Node3D
	root_scene.add_child(spark)
	spark.global_position = pos + normal * 0.03

func collect_loot(loot_type: String) -> void:
	match loot_type:
		"hp":
			if hp < max_hp:
				hp = mini(max_hp, hp + 40)
				loot_collected_feedback.emit("+40 HP RESTORED")
			else:
				medkits = mini(5, medkits + 1)
				loot_collected_feedback.emit("+1 MEDKIT")
		"grenade":
			grenades = mini(6, grenades + 1)
			loot_collected_feedback.emit("+1 V40 GRENADE")
		_:
			reserve_ammo["mk_23"] = int(reserve_ammo["mk_23"]) + 24
			reserve_ammo["glock_17"] = int(reserve_ammo["glock_17"]) + 34
			reserve_ammo["kriss"] = int(reserve_ammo["kriss"]) + 60
			if current_weapon == "knife":
				_equip_weapon("kriss")
			loot_collected_feedback.emit("+AMMO RESUPPLY")
	_emit_hud_state()

func apply_player_damage(amount: int, attacker: String = "Zombie") -> void:
	if is_dead:
		return
	hp = maxi(0, hp - amount)
	player_damaged_feedback.emit(hp, attacker)
	if hp <= 0:
		_die()
	_emit_hud_state()

func set_authoritative_hp(new_hp: int, attacker: String = "Enemy") -> void:
	if is_dead:
		return
	if new_hp < 0:
		# ENet delta damage
		apply_player_damage(-new_hp, attacker)
		return
	hp = clampi(new_hp, 0, max_hp)
	player_damaged_feedback.emit(hp, attacker)
	if hp <= 0:
		_die()
	_emit_hud_state()

func respawn_at(pos: Vector3, face_north: bool = true) -> void:
	is_dead = false
	hp = max_hp
	global_position = pos
	velocity = Vector3.ZERO
	rotation.y = 0.0 if face_north else PI
	_pitch = 0.0
	head.rotation.x = 0.0
	_emit_hud_state()

func _die() -> void:
	if is_dead:
		return
	is_dead = true
	grenade_cooking = false
	_reloading = false
	healing = false
	_play_sfx("die", 0.95, 1.05)
	GameState.record_match_result(kills_session, headshots_session, current_wave)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	player_died.emit(kills_session, headshots_session, current_wave)

func _physics_process(delta: float) -> void:
	if is_dead or paused:
		return

	# Timers
	if _fire_cooldown > 0.0:
		_fire_cooldown -= delta
	if _muzzle_flash_timer > 0.0:
		_muzzle_flash_timer -= delta
		if _muzzle_flash_timer <= 0.0 and muzzle_light:
			muzzle_light.visible = false
	if _knife_slash_timer > 0.0:
		_knife_slash_timer = maxf(0.0, _knife_slash_timer - delta)

	# Continuous fire (Kriss Vector auto)
	if Input.is_action_pressed("key_shoot") or touch_firing:
		_try_fire(false)

	# Reload progress
	if _reloading:
		_reload_timer -= delta
		if _reload_timer <= 0.0:
			_reloading = false
			var stats: Dictionary = WEAPON_STATS[current_weapon]
			var need: int = int(stats["mag_size"]) - int(mag_ammo[current_weapon])
			var take: int = mini(need, int(reserve_ammo[current_weapon]))
			mag_ammo[current_weapon] = int(mag_ammo[current_weapon]) + take
			reserve_ammo[current_weapon] = int(reserve_ammo[current_weapon]) - take
			_emit_hud_state()

	# Grenade live 5.0-second cook fuse
	if grenade_cooking:
		grenade_fuse -= delta
		if grenade_fuse <= 0.0:
			# Cooked to 0.0s in hand -> detonates right in front!
			grenade_fuse = 0.05
			release_grenade()

	# BGMI Medkit 3.0-second heal channel
	if healing:
		heal_timer -= delta
		if heal_timer <= 0.0:
			healing = false
			medkits = maxi(0, medkits - 1)
			hp = max_hp
			loot_collected_feedback.emit("MEDKIT COMPLETE — 100 HP!")
			_emit_hud_state()

	# Movement input (Keyboard + Android Touch Joystick combined)
	var kb_x: float = Input.get_axis("key_move_left", "key_move_right")
	var kb_y: float = Input.get_axis("key_move_forward", "key_move_back")
	var input_vec: Vector2 = Vector2(kb_x, kb_y)
	if touch_move_vec.length() > 0.05:
		input_vec = touch_move_vec
	if input_vec.length() > 1.0:
		input_vec = input_vec.normalized()

	is_sprinting = (Input.is_action_pressed("key_sprint") or touch_sprinting) and input_vec.y < -0.2 and not is_crouching and not is_ads
	var speed_mult: float = GameState.move_speed_multiplier
	var move_speed: float = base_walk_speed * speed_mult
	if is_crouching:
		move_speed = base_crouch_speed * speed_mult
	elif is_sprinting:
		move_speed = base_sprint_speed * speed_mult
	if healing:
		move_speed *= 0.45

	var dir: Vector3 = (transform.basis * Vector3(input_vec.x, 0.0, input_vec.y))
	dir.y = 0.0
	if dir.length() > 0.001:
		dir = dir.normalized()
		velocity.x = lerpf(velocity.x, dir.x * move_speed, clampf(delta * 14.0, 0.0, 1.0))
		velocity.z = lerpf(velocity.z, dir.z * move_speed, clampf(delta * 14.0, 0.0, 1.0))
		if not _move_tutorial_sent:
			_move_tutorial_sent = true
			tutorial_action.emit("move")
	else:
		velocity.x = lerpf(velocity.x, 0.0, clampf(delta * 12.0, 0.0, 1.0))
		velocity.z = lerpf(velocity.z, 0.0, clampf(delta * 12.0, 0.0, 1.0))

	if not is_on_floor():
		velocity.y -= gravity * delta
	elif Input.is_action_just_pressed("key_jump"):
		velocity.y = jump_velocity
		is_crouching = false

	move_and_slide()

	# Keep inside TDM arena perimeter safety clamp
	global_position.x = clampf(global_position.x, -31.2, 31.2)
	global_position.z = clampf(global_position.z, -39.2, 39.2)

	# Crouch eye height smooth
	var target_head_y: float = 1.08 if is_crouching else 1.62
	head.position.y = lerpf(head.position.y, target_head_y, clampf(delta * 12.0, 0.0, 1.0))

	# Footstep audio
	var horiz_speed: float = Vector2(velocity.x, velocity.z).length()
	if is_on_floor() and horiz_speed > 1.8:
		_step_accum += delta * (horiz_speed * 0.38)
		if _step_accum >= 1.0:
			_step_accum = 0.0
			if not _footstep_streams.is_empty() and footstep_sfx:
				footstep_sfx.stream = _footstep_streams[randi() % _footstep_streams.size()]
				footstep_sfx.pitch_scale = randf_range(0.90, 1.10)
				footstep_sfx.play()

	# Weapon sway, ADS FOV, Recoil recovery, and Knife slash animation
	_recoil_kick = lerpf(_recoil_kick, 0.0, clampf(delta * 14.0, 0.0, 1.0))
	var stats_now: Dictionary = WEAPON_STATS[current_weapon]
	var target_fov: float = float(stats_now["ads_fov"]) if (is_ads and current_weapon != "knife" and not grenade_cooking) else (80.0 if is_sprinting else 74.0)
	camera.fov = lerpf(camera.fov, target_fov, clampf(delta * 12.0, 0.0, 1.0))

	var target_rig: Vector3 = _ads_rig_pos if (is_ads and current_weapon != "knife" and not grenade_cooking) else _base_rig_pos
	var bob: float = sin(Time.get_ticks_msec() * 0.011) * (0.012 if horiz_speed > 1.5 else 0.002)
	target_rig.y += bob
	target_rig.z += _recoil_kick
	weapon_rig.position = weapon_rig.position.lerp(target_rig, clampf(delta * 16.0, 0.0, 1.0))

	if _knife_rig and _knife_rig.visible:
		if _knife_slash_timer > 0.0:
			var t: float = 1.0 - (_knife_slash_timer / 0.24)
			var swing: float = sin(t * PI)
			_knife_rig.rotation = Vector3(-0.35 * swing, 1.15 * swing, -0.55 * swing)
			_knife_rig.position = Vector3(-0.18 * swing, 0.02, -0.20 * swing)
		else:
			_knife_rig.rotation = _knife_rig.rotation.lerp(Vector3(0.08, -0.25, 0.08), clampf(delta * 14.0, 0.0, 1.0))
			_knife_rig.position = _knife_rig.position.lerp(Vector3.ZERO, clampf(delta * 14.0, 0.0, 1.0))

	# Online TDM network state sync
	NetManager.send_local_state(global_position, rotation.y, _pitch, is_crouching, current_weapon, hp, delta)

	# Throttled HUD updates (compass, timers, weapon state)
	_hud_emit_accum += delta
	if _hud_emit_accum >= 0.05:
		_hud_emit_accum = 0.0
		_emit_hud_state()

func get_hud_snapshot() -> Dictionary:
	var stats: Dictionary = WEAPON_STATS[current_weapon]
	return {
		"hp": hp,
		"max_hp": max_hp,
		"weapon_id": current_weapon,
		"weapon_name": str(stats["name"]),
		"mag": int(mag_ammo.get(current_weapon, 0)),
		"reserve": int(reserve_ammo.get(current_weapon, 0)),
		"reloading": _reloading,
		"reload_progress": 1.0 - (_reload_timer / maxf(0.01, _reload_total)) if _reloading else 0.0,
		"grenades": grenades,
		"grenade_cooking": grenade_cooking,
		"grenade_fuse": maxf(0.0, grenade_fuse),
		"grenade_fuse_max": GRENADE_FUSE_MAX,
		"medkits": medkits,
		"healing": healing,
		"heal_progress": 1.0 - (heal_timer / HEAL_DURATION) if healing else 0.0,
		"is_ads": is_ads,
		"is_crouching": is_crouching,
		"yaw_deg": fposmod(rad_to_deg(-rotation.y), 360.0),
		"kills": kills_session,
		"headshots": headshots_session,
		"mag_mk23": int(mag_ammo["mk_23"]),
		"res_mk23": int(reserve_ammo["mk_23"]),
		"mag_glock": int(mag_ammo["glock_17"]),
		"res_glock": int(reserve_ammo["glock_17"]),
		"mag_kriss": int(mag_ammo["kriss"]),
		"res_kriss": int(reserve_ammo["kriss"]),
	}

func _emit_hud_state() -> void:
	hud_state_changed.emit(get_hud_snapshot())
