extends CharacterBody3D

# Synced Online TDM Remote Player Avatar with Confirmed Callsign Nameplate & Team Colors
var remote_id: String = ""
var player_name: String = "Operative"
var team: String = "blue"
var hp: int = 100
var target_pos: Vector3 = Vector3.ZERO
var target_yaw: float = 0.0

var _name_label: Label3D
var _body_mesh: MeshInstance3D

func setup(id: String, p_name: String, p_team: String) -> void:
	remote_id = id
	player_name = p_name
	team = p_team

func get_remote_id() -> String:
	return remote_id

func _ready() -> void:
	add_to_group("remote_players")
	collision_layer = 2
	collision_mask = 0

	var col: CollisionShape3D = CollisionShape3D.new()
	var cap: CapsuleShape3D = CapsuleShape3D.new()
	cap.radius = 0.42
	cap.height = 1.85
	col.shape = cap
	col.position.y = 0.92
	add_child(col)

	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(0.88, 0.22, 0.22) if team == "red" else Color(0.18, 0.54, 0.96)
	mat.roughness = 0.55

	_body_mesh = MeshInstance3D.new()
	var cm: CapsuleMesh = CapsuleMesh.new()
	cm.radius = 0.34
	cm.height = 1.65
	_body_mesh.mesh = cm
	_body_mesh.position.y = 0.88
	_body_mesh.material_override = mat
	add_child(_body_mesh)

	var visor: MeshInstance3D = MeshInstance3D.new()
	var vm: BoxMesh = BoxMesh.new()
	vm.size = Vector3(0.32, 0.14, 0.18)
	visor.mesh = vm
	visor.position = Vector3(0.0, 1.56, -0.26)
	var vmat: StandardMaterial3D = StandardMaterial3D.new()
	vmat.albedo_color = Color(0.1, 0.9, 1.0)
	vmat.emission_enabled = true
	vmat.emission = Color(0.1, 0.85, 1.0)
	visor.material_override = vmat
	add_child(visor)

	_name_label = Label3D.new()
	_name_label.position.y = 2.15
	_name_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_name_label.font_size = 40
	_name_label.modulate = Color(1.0, 0.45, 0.45) if team == "red" else Color(0.42, 0.78, 1.0)
	_name_label.text = player_name + "  [" + str(hp) + "]"
	add_child(_name_label)

func apply_remote_snapshot(data: Dictionary) -> void:
	player_name = str(data.get("name", player_name))
	team = str(data.get("team", team))
	hp = int(data.get("hp", 100))
	target_pos = data.get("pos", target_pos)
	target_yaw = float(data.get("yaw", target_yaw))
	visible = bool(data.get("alive", true))
	if _name_label:
		_name_label.text = player_name + "  [" + str(hp) + "]"

func is_hit_headshot(hit_world_pos: Vector3) -> bool:
	return hit_world_pos.y >= global_position.y + 1.48

func _process(delta: float) -> void:
	global_position = global_position.lerp(target_pos, clampf(delta * 14.0, 0.0, 1.0))
	rotation.y = lerp_angle(rotation.y, target_yaw, clampf(delta * 14.0, 0.0, 1.0))
