extends RigidBody3D

# V40 Mini Frag Grenade ballistic projectile with live remaining fuse & chain-reaction splash damage
signal exploded_at(world_pos: Vector3)

var fuse_remaining: float = 5.0
var blast_radius: float = 9.0
var max_damage: float = 185.0
var _detonated: bool = false

func _ready() -> void:
	mass = 0.65
	gravity_scale = 1.4
	continuous_cd = true
	var phys_mat: PhysicsMaterial = PhysicsMaterial.new()
	phys_mat.bounce = 0.42
	phys_mat.friction = 0.65
	physics_material_override = phys_mat

	var col: CollisionShape3D = CollisionShape3D.new()
	var sphere: SphereShape3D = SphereShape3D.new()
	sphere.radius = 0.12
	col.shape = sphere
	add_child(col)

	var body_mesh: MeshInstance3D = MeshInstance3D.new()
	var sm: SphereMesh = SphereMesh.new()
	sm.radius = 0.11
	sm.height = 0.22
	body_mesh.mesh = sm
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(0.18, 0.25, 0.18)
	mat.metallic = 0.55
	mat.roughness = 0.42
	body_mesh.material_override = mat
	add_child(body_mesh)

	var blink: OmniLight3D = OmniLight3D.new()
	blink.name = "FuseLight"
	blink.light_color = Color(1.0, 0.25, 0.08)
	blink.light_energy = 1.6
	blink.omni_range = 2.6
	add_child(blink)

func _process(delta: float) -> void:
	if _detonated:
		return
	fuse_remaining -= delta
	var fl: OmniLight3D = get_node_or_null("FuseLight") as OmniLight3D
	if fl:
		fl.light_energy = 2.4 if int(fuse_remaining * 10.0) % 2 == 0 else 0.4
	if fuse_remaining <= 0.0:
		_detonate()

func _detonate() -> void:
	if _detonated:
		return
	_detonated = true
	var center: Vector3 = global_position

	# Explosion audio
	if ResourceLoader.exists("res://data/audios/barrel/explosion.ogg"):
		var sfx: AudioStreamPlayer3D = AudioStreamPlayer3D.new()
		sfx.stream = load("res://data/audios/barrel/explosion.ogg") as AudioStream
		sfx.max_distance = 45.0
		get_tree().current_scene.add_child(sfx)
		sfx.global_position = center
		sfx.play()
		sfx.finished.connect(sfx.queue_free)

	# Visual flash sphere
	var flash: MeshInstance3D = MeshInstance3D.new()
	var fm: SphereMesh = SphereMesh.new()
	fm.radius = 2.4
	fm.height = 4.8
	flash.mesh = fm
	var fmat: StandardMaterial3D = StandardMaterial3D.new()
	fmat.albedo_color = Color(1.0, 0.55, 0.12, 0.85)
	fmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	fmat.emission_enabled = true
	fmat.emission = Color(1.0, 0.48, 0.08)
	fmat.emission_energy_multiplier = 3.5
	flash.material_override = fmat
	get_tree().current_scene.add_child(flash)
	flash.global_position = center
	var tw: Tween = flash.create_tween()
	tw.tween_property(flash, "scale", Vector3.ONE * 2.2, 0.28)
	tw.parallel().tween_property(fmat, "albedo_color:a", 0.0, 0.28)
	tw.tween_callback(flash.queue_free)

	# Damage Zombies in radius
	for z in get_tree().get_nodes_in_group("zombies"):
		if z is Node3D and z.has_method("apply_damage"):
			var dist: float = (z as Node3D).global_position.distance_to(center)
			if dist <= blast_radius:
				var dmg: int = int(max_damage * (1.0 - (dist / blast_radius) * 0.72))
				z.call("apply_damage", dmg, false, "V40 GRENADE")

	# Damage Barrels in radius (chain reaction!)
	for b in get_tree().get_nodes_in_group("barrels"):
		if b is Node3D and b.has_method("apply_barrel_damage"):
			var dist_b: float = (b as Node3D).global_position.distance_to(center)
			if dist_b <= blast_radius:
				b.call("apply_barrel_damage", 100.0)

	# Damage Remote Online Players in radius
	for rp in get_tree().get_nodes_in_group("remote_players"):
		if rp is Node3D and rp.has_method("get_remote_id"):
			var dist_r: float = (rp as Node3D).global_position.distance_to(center)
			if dist_r <= blast_radius:
				var dmg_r: int = int(max_damage * (1.0 - (dist_r / blast_radius) * 0.72))
				NetManager.send_hit_player(str(rp.call("get_remote_id")), dmg_r, "v40_grenade", false)

	exploded_at.emit(center)
	queue_free()
