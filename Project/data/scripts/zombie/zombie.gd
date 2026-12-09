extends CharacterBody3D

# Tactical Zombie AI (Monster_001.fbx Boss, Undead Walker/Runner, and Practice Tutorial Target)
signal died(zombie_ref: Node3D, was_headshot: bool, weapon_label: String, is_practice: bool)

var archetype: String = "walker" # "boss" | "walker" | "runner" | "practice"
var max_hp: int = 100
var hp: int = 100
var move_speed: float = 3.2
var melee_damage: int = 12
var attack_range: float = 2.05
var attack_cooldown: float = 1.05
var _attack_timer: float = 0.0
var _hit_flash_timer: float = 0.0
var _dead: bool = false
var target_player: Node3D = null

var _visual_root: Node3D
var _hp_label: Label3D
var _walk_phase: float = 0.0

func configure(kind: String, speed_mult: float, dmg_mult: float, player_ref: Node3D) -> void:
	archetype = kind
	target_player = player_ref
	match kind:
		"boss":
			max_hp = int(280.0 * dmg_mult)
			move_speed = 2.85 * speed_mult
			melee_damage = int(22.0 * dmg_mult)
			attack_range = 2.55
		"runner":
			max_hp = int(85.0 * dmg_mult)
			move_speed = 4.65 * speed_mult
			melee_damage = int(12.0 * dmg_mult)
		"practice":
			max_hp = 90
			move_speed = 0.0
			melee_damage = 0
		_:
			max_hp = int(115.0 * dmg_mult)
			move_speed = 3.35 * speed_mult
			melee_damage = int(14.0 * dmg_mult)
	hp = max_hp

func _ready() -> void:
	add_to_group("zombies")
	collision_layer = 2
	collision_mask = 1 | 2

	# Main body collider
	var col: CollisionShape3D = CollisionShape3D.new()
	var cap: CapsuleShape3D = CapsuleShape3D.new()
	cap.radius = 0.52 if archetype == "boss" else 0.42
	cap.height = 2.25 if archetype == "boss" else 1.85
	col.shape = cap
	col.position.y = cap.height * 0.5
	add_child(col)

	_visual_root = Node3D.new()
	add_child(_visual_root)

	if archetype == "boss" and ResourceLoader.exists("res://data/models/zombies/monster_001/Monster_001.fbx"):
		var packed: PackedScene = load("res://data/models/zombies/monster_001/Monster_001.fbx") as PackedScene
		if packed != null:
			var inst: Node = packed.instantiate()
			if inst is Node3D:
				var m: Node3D = inst as Node3D
				_visual_root.add_child(m)
				_normalize_monster_scale(m, 2.25)
				_play_first_anim(m)

	if _visual_root.get_child_count() == 0:
		_build_procedural_zombie_mesh()

	if archetype == "practice":
		_add_practice_ring()

	_hp_label = Label3D.new()
	_hp_label.position.y = 2.55 if archetype == "boss" else 2.18
	_hp_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_hp_label.font_size = 38
	_update_hp_label()
	add_child(_hp_label)

func _build_procedural_zombie_mesh() -> void:
	var skin: StandardMaterial3D = StandardMaterial3D.new()
	skin.albedo_color = Color(0.42, 0.52, 0.38) if archetype != "runner" else Color(0.54, 0.36, 0.34)
	skin.roughness = 0.85

	var cloth: StandardMaterial3D = StandardMaterial3D.new()
	cloth.albedo_color = Color(0.22, 0.28, 0.24) if archetype != "practice" else Color(0.85, 0.30, 0.16)
	cloth.roughness = 0.90

	var eye_mat: StandardMaterial3D = StandardMaterial3D.new()
	eye_mat.albedo_color = Color(1.0, 0.18, 0.12)
	eye_mat.emission_enabled = true
	eye_mat.emission = Color(1.0, 0.16, 0.10)
	eye_mat.emission_energy_multiplier = 2.2

	var torso: MeshInstance3D = MeshInstance3D.new()
	var tm: BoxMesh = BoxMesh.new()
	tm.size = Vector3(0.58, 0.72, 0.32)
	torso.mesh = tm
	torso.position.y = 1.18
	torso.material_override = cloth
	_visual_root.add_child(torso)

	var head: MeshInstance3D = MeshInstance3D.new()
	var hm: BoxMesh = BoxMesh.new()
	hm.size = Vector3(0.38, 0.40, 0.38)
	head.mesh = hm
	head.position.y = 1.76
	head.material_override = skin
	_visual_root.add_child(head)

	for sx in [-0.09, 0.09]:
		var eye: MeshInstance3D = MeshInstance3D.new()
		var em: BoxMesh = BoxMesh.new()
		em.size = Vector3(0.06, 0.04, 0.04)
		eye.mesh = em
		eye.position = Vector3(sx, 1.78, 0.19)
		eye.material_override = eye_mat
		_visual_root.add_child(eye)

	for sx in [-0.38, 0.38]:
		var arm: MeshInstance3D = MeshInstance3D.new()
		var am: BoxMesh = BoxMesh.new()
		am.size = Vector3(0.16, 0.16, 0.68)
		arm.mesh = am
		arm.position = Vector3(sx, 1.38, 0.32)
		arm.material_override = skin
		_visual_root.add_child(arm)

	for sx in [-0.16, 0.16]:
		var leg: MeshInstance3D = MeshInstance3D.new()
		var lm: BoxMesh = BoxMesh.new()
		lm.size = Vector3(0.20, 0.80, 0.22)
		leg.mesh = lm
		leg.position = Vector3(sx, 0.40, 0.0)
		leg.material_override = cloth
		_visual_root.add_child(leg)

func _add_practice_ring() -> void:
	var ring: MeshInstance3D = MeshInstance3D.new()
	var tm: TorusMesh = TorusMesh.new()
	tm.inner_radius = 0.85
	tm.outer_radius = 1.05
	ring.mesh = tm
	ring.position.y = 0.05
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(0.98, 0.80, 0.12)
	mat.emission_enabled = true
	mat.emission = Color(0.98, 0.78, 0.10)
	mat.emission_energy_multiplier = 2.0
	ring.material_override = mat
	add_child(ring)

func _normalize_monster_scale(model: Node3D, target_h: float) -> void:
	var stack: Array[Node] = [model]
	var has_box: bool = false
	var combined: AABB = AABB()
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		if cur is VisualInstance3D:
			var a: AABB = (cur as VisualInstance3D).get_aabb()
			if a.size.length() > 0.001:
				combined = a if not has_box else combined.merge(a)
				has_box = true
		for ch in cur.get_children():
			stack.append(ch)
	if has_box and combined.size.y > 0.01:
		var sf: float = clampf(target_h / combined.size.y, 0.005, 50.0)
		model.scale = Vector3.ONE * sf
		model.position.y = -combined.position.y * sf

func _play_first_anim(node: Node) -> void:
	var stack: Array[Node] = [node]
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		if cur is AnimationPlayer:
			var ap: AnimationPlayer = cur as AnimationPlayer
			var list: PackedStringArray = ap.get_animation_list()
			if list.size() > 0:
				ap.play(list[0])
				return
		for ch in cur.get_children():
			stack.append(ch)

func is_hit_headshot(hit_world_pos: Vector3) -> bool:
	var head_y_threshold: float = global_position.y + (1.72 if archetype == "boss" else 1.48)
	return hit_world_pos.y >= head_y_threshold

func apply_damage(amount: int, headshot: bool = false, weapon_label: String = "GUN") -> void:
	if _dead:
		return
	var final_dmg: int = amount * 2 if headshot else amount
	hp = maxi(0, hp - final_dmg)
	_hit_flash_timer = 0.12
	_update_hp_label()
	if hp <= 0:
		_dead = true
		died.emit(self, headshot, weapon_label, archetype == "practice")
		queue_free()

func _update_hp_label() -> void:
	if not _hp_label:
		return
	if archetype == "practice":
		_hp_label.text = "TARGET ZOMBIE (" + str(hp) + " HP)"
		_hp_label.modulate = Color(0.99, 0.84, 0.22)
	elif archetype == "boss":
		_hp_label.text = "MONSTER_001 BOSS  " + str(hp) + "/" + str(max_hp)
		_hp_label.modulate = Color(1.0, 0.28, 0.24)
	else:
		_hp_label.text = str(hp) + " HP"
		_hp_label.modulate = Color(0.98, 0.45, 0.35)

func _physics_process(delta: float) -> void:
	if _dead:
		return

	if _hit_flash_timer > 0.0:
		_hit_flash_timer -= delta
		_visual_root.scale = Vector3(1.08, 0.94, 1.08)
	else:
		_visual_root.scale = Vector3.ONE

	if not is_on_floor():
		velocity.y -= 28.0 * delta
	else:
		velocity.y = 0.0

	if target_player != null and is_instance_valid(target_player):
		var to_player: Vector3 = target_player.global_position - global_position
		var flat: Vector3 = Vector3(to_player.x, 0.0, to_player.z)
		var dist: float = flat.length()
		if dist > 0.05:
			var yaw: float = atan2(flat.x, flat.z)
			rotation.y = lerp_angle(rotation.y, yaw, clampf(delta * 8.0, 0.0, 1.0))

		if archetype != "practice":
			if dist > attack_range * 0.85:
				var dir: Vector3 = flat.normalized()
				velocity.x = dir.x * move_speed
				velocity.z = dir.z * move_speed
				_walk_phase += delta * move_speed * 2.6
				_visual_root.rotation.z = sin(_walk_phase) * 0.07
			else:
				velocity.x = 0.0
				velocity.z = 0.0
				_attack_timer -= delta
				if _attack_timer <= 0.0:
					_attack_timer = attack_cooldown
					if target_player.has_method("apply_player_damage"):
						target_player.call("apply_player_damage", melee_damage, "Monster_001" if archetype == "boss" else "Zombie")
		else:
			velocity.x = 0.0
			velocity.z = 0.0

	move_and_slide()
