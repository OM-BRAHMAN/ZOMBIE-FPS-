extends Node3D

# Manages 6-Step Interactive Hinglish Combat Tutorial (Practice Zombie -> Wave 1)
# AND Endless Scaling Zombie Survival Waves with Monster_001 Boss & Loot Drops!

signal wave_changed(wave: int, alive_count: int, total_count: int, speed_mult: float, dmg_mult: float)
signal tutorial_updated(active: bool, step_idx: int, title: String, instruction: String)
signal zombie_killed_event(killer_name: String, victim_name: String, weapon_label: String, headshot: bool)

const ZOMBIE_SCRIPT := preload("res://data/scripts/zombie/zombie.gd")
const LOOT_SCRIPT := preload("res://data/scripts/zombie/loot_pickup.gd")

const SPAWN_LANES: Array[Vector3] = [
	Vector3(-8.5, 0.2, 11.5),
	Vector3(0.0, 0.2, 12.5),
	Vector3(8.5, 0.2, 11.5),
	Vector3(-16.5, 0.2, 19.5),
	Vector3(13.5, 0.2, 19.5),
	Vector3(0.0, 0.2, 0.0),
	Vector3(-18.0, 0.2, -8.0),
	Vector3(18.0, 0.2, -8.0),
	Vector3(0.0, 0.2, -18.0),
	Vector3(-12.0, 0.2, -23.0),
	Vector3(12.0, 0.2, -23.0),
	Vector3(0.0, 0.2, -32.0),
]

const TUTORIAL_STEPS: Array[Dictionary] = [
	{"title": "STEP 1/5 · AAGE BADHO", "desc": "Left Joystick ya W/A/S/D dabakar aage badho!"},
	{"title": "STEP 2/5 · ZOMBIE KO MAARO", "desc": "Samne khade golden ring wale Zombie par aim karo aur FIRE dabao!"},
	{"title": "STEP 3/5 · GUN RELOAD KARO", "desc": "R ya RELOAD button dabakar gun reload karo (ammo khatam hone par auto-reload bhi hota hai)."},
	{"title": "STEP 4/5 · 5-SEC GRENADE FEKO", "desc": "G ya GRENADE button dabao — 5 sec timer chalega, phir feko!"},
	{"title": "STEP 5/5 · COMBAT KNIFE CHALAO", "desc": "4 / V ya KNIFE button dabakar tactical knife slash karo!"},
]

var player_ref: Node3D = null
var wave: int = 1
var total_in_wave: int = 0
var alive_in_wave: int = 0
var session_kills: int = 0
var session_headshots: int = 0

var tutorial_active: bool = false
var tutorial_step: int = 0
var _wave_delay_timer: float = -1.0

func start_tutorial(player: Node3D) -> void:
	player_ref = player
	_clear_zombies()
	tutorial_active = true
	tutorial_step = 0
	wave = 0
	_spawn_practice_zombie()
	_emit_tutorial()

func skip_tutorial() -> void:
	if not tutorial_active:
		return
	tutorial_active = false
	GameState.tutorial_completed = true
	GameState.save_profile()
	tutorial_updated.emit(false, 5, "", "")
	start_wave(1, player_ref)

func notify_tutorial_action(action: String) -> void:
	if not tutorial_active:
		return
	if tutorial_step == 0 and action == "move":
		tutorial_step = 1
		_emit_tutorial()
	elif tutorial_step == 1 and action == "kill_practice":
		tutorial_step = 2
		_emit_tutorial()
	elif tutorial_step == 2 and action == "reload":
		tutorial_step = 3
		_emit_tutorial()
	elif tutorial_step == 3 and action == "grenade":
		tutorial_step = 4
		_emit_tutorial()
	elif tutorial_step == 4 and action == "knife":
		tutorial_active = false
		GameState.tutorial_completed = true
		GameState.save_profile()
		tutorial_updated.emit(false, 5, "TUTORIAL COMPLETE!", "WAVE 1 SHURU HO RAHI HAI!")
		start_wave(1, player_ref)

func _emit_tutorial() -> void:
	if tutorial_step < TUTORIAL_STEPS.size():
		var st: Dictionary = TUTORIAL_STEPS[tutorial_step]
		tutorial_updated.emit(true, tutorial_step, str(st["title"]), str(st["desc"]))

func _spawn_practice_zombie() -> void:
	var z: CharacterBody3D = ZOMBIE_SCRIPT.new() as CharacterBody3D
	z.call("configure", "practice", 1.0, 1.0, player_ref)
	add_child(z)
	# Straight ahead of Red spawn (0, 0, 29.5), unobstructed!
	z.global_position = Vector3(0.0, 0.2, 22.0)
	z.connect("died", _on_zombie_died)

func start_wave(wave_num: int, player: Node3D) -> void:
	player_ref = player
	_clear_zombies()
	tutorial_active = false
	wave = maxi(1, wave_num)
	var speed_mult: float = 1.0 + float(wave - 1) * 0.10
	var dmg_mult: float = 1.0 + float(wave - 1) * 0.14
	total_in_wave = mini(20, 5 + wave * 2)
	alive_in_wave = total_in_wave

	for i in range(total_in_wave):
		var z: CharacterBody3D = ZOMBIE_SCRIPT.new() as CharacterBody3D
		var kind: String = "walker"
		if i == 0 or (wave >= 3 and i == 4):
			kind = "boss"
		elif i % 3 == 2:
			kind = "runner"
		z.call("configure", kind, speed_mult, dmg_mult, player_ref)
		add_child(z)
		var lane: Vector3 = SPAWN_LANES[i % SPAWN_LANES.size()]
		var jitter: Vector3 = Vector3(randf_range(-1.4, 1.4), 0.0, randf_range(-1.4, 1.4))
		# Keep Boss cleanly visible straight ahead on Wave 1!
		if i == 0:
			z.global_position = Vector3(0.0, 0.2, 12.5)
		else:
			z.global_position = lane + jitter
		z.connect("died", _on_zombie_died)

	wave_changed.emit(wave, alive_in_wave, total_in_wave, speed_mult, dmg_mult)

func _on_zombie_died(zombie_ref: Node3D, was_headshot: bool, weapon_label: String, is_practice: bool) -> void:
	var drop_pos: Vector3 = zombie_ref.global_position
	var victim_name: String = "Practice Zombie" if is_practice else ("Monster_001" if str(zombie_ref.get("archetype")) == "boss" else "Zombie")
	zombie_killed_event.emit(GameState.callsign, victim_name, weapon_label, was_headshot)

	if is_practice:
		notify_tutorial_action("kill_practice")
		return

	session_kills += 1
	if was_headshot:
		session_headshots += 1
	alive_in_wave = maxi(0, alive_in_wave - 1)
	_spawn_loot_drop(drop_pos)

	var speed_mult: float = 1.0 + float(wave - 1) * 0.10
	var dmg_mult: float = 1.0 + float(wave - 1) * 0.14
	wave_changed.emit(wave, alive_in_wave, total_in_wave, speed_mult, dmg_mult)

	if alive_in_wave <= 0:
		GameState.record_match_result(session_kills, session_headshots, wave)
		session_kills = 0
		session_headshots = 0
		_wave_delay_timer = 2.6

func _spawn_loot_drop(pos: Vector3) -> void:
	if randf() > 0.65:
		return
	var pickup: Area3D = LOOT_SCRIPT.new() as Area3D
	var r: float = randf()
	if r < 0.55:
		pickup.set("loot_type", "ammo")
	elif r < 0.82:
		pickup.set("loot_type", "hp")
	else:
		pickup.set("loot_type", "grenade")
	add_child(pickup)
	pickup.global_position = Vector3(pos.x, 0.2, pos.z)

func _process(delta: float) -> void:
	if _wave_delay_timer > 0.0:
		_wave_delay_timer -= delta
		if _wave_delay_timer <= 0.0:
			start_wave(wave + 1, player_ref)

func _clear_zombies() -> void:
	for child in get_children():
		child.queue_free()
