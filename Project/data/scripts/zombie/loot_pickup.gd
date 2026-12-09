extends Area3D

# Dropped Tactical Loot Crate (Ammo / Medkit / Grenade) from killed zombies
var loot_type: String = "ammo" # "ammo" | "hp" | "grenade"
var _spin_node: Node3D
var _lifetime: float = 28.0

func _ready() -> void:
	collision_layer = 0
	collision_mask = 1
	monitoring = true

	var col: CollisionShape3D = CollisionShape3D.new()
	var sh: SphereShape3D = SphereShape3D.new()
	sh.radius = 1.15
	col.shape = sh
	add_child(col)

	_spin_node = Node3D.new()
	_spin_node.position.y = 0.45
	add_child(_spin_node)

	var mi: MeshInstance3D = MeshInstance3D.new()
	var bm: BoxMesh = BoxMesh.new()
	bm.size = Vector3(0.46, 0.34, 0.36)
	mi.mesh = bm
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	match loot_type:
		"hp":
			mat.albedo_color = Color(0.16, 0.85, 0.46)
			mat.emission = Color(0.16, 0.85, 0.46)
		"grenade":
			mat.albedo_color = Color(0.98, 0.52, 0.14)
			mat.emission = Color(0.98, 0.48, 0.12)
		_:
			mat.albedo_color = Color(0.98, 0.78, 0.16)
			mat.emission = Color(0.96, 0.74, 0.14)
	mat.emission_enabled = true
	mat.emission_energy_multiplier = 0.85
	mi.material_override = mat
	_spin_node.add_child(mi)

	var lbl: Label3D = Label3D.new()
	lbl.text = "+MEDKIT" if loot_type == "hp" else ("+GRENADE" if loot_type == "grenade" else "+AMMO")
	lbl.position.y = 0.55
	lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lbl.font_size = 36
	lbl.modulate = mat.albedo_color
	_spin_node.add_child(lbl)

	body_entered.connect(_on_body_entered)

func _process(delta: float) -> void:
	_lifetime -= delta
	if _lifetime <= 0.0:
		queue_free()
		return
	if _spin_node:
		_spin_node.rotate_y(delta * 2.2)
		_spin_node.position.y = 0.45 + sin(Time.get_ticks_msec() * 0.004) * 0.1

func _on_body_entered(body: Node3D) -> void:
	if body.has_method("collect_loot"):
		body.call("collect_loot", loot_type)
		queue_free()
