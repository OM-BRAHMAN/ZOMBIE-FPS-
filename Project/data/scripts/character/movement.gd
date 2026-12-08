extends CharacterBody3D

# All speed variables
var n_speed : float = 4.0  # Normal
var s_speed : float = 12.0 # Sprint
var w_speed : float = 8.0  # Walking
var c_speed : float = 10.0 # Crouch

# Physics variables
var gravity : float = 50.0     # Gravity force
var jump_height : float = 15.0 # Jump height
var friction : float = 25.0    # Friction

# Movement vectors (velocity is built-in on CharacterBody3D in Godot 4)
var direction : Vector3 = Vector3.ZERO
var acceleration : Vector3 = Vector3.ZERO

# All character inputs
var input : Dictionary = {
	"left": 0,
	"right": 0,
	"foward": 0,
	"back": 0,
	"crouch": 0,
	"jump": 0,
	"sprint": 0,
}
var mobile_controls : Node = null

func _ready() -> void:
	up_direction = Vector3.UP
	floor_max_angle = PI / 4.0
	max_slides = 4
	var nodes : Array[Node] = get_tree().get_nodes_in_group("mobile_controls")
	mobile_controls = nodes[0] if nodes.size() > 0 else null

func _get_mobile() -> Node:
	if mobile_controls == null or not is_instance_valid(mobile_controls):
		var nodes : Array[Node] = get_tree().get_nodes_in_group("mobile_controls")
		if nodes.size() > 0:
			mobile_controls = nodes[0]
	return mobile_controls

func _physics_process(delta : float) -> void:
	_movement(delta)
	_crouch(delta)
	_jump(delta)
	_sprint(delta)

func _movement(delta : float) -> void:
	# Inputs
	input["left"] = int(Input.is_action_pressed("KEY_A"))
	input["right"] = int(Input.is_action_pressed("KEY_D"))
	input["foward"] = int(Input.is_action_pressed("KEY_W"))
	input["back"] = int(Input.is_action_pressed("KEY_S"))
	
	var mc : Node = _get_mobile()
	var joy : Vector2 = mc.move_vector if mc != null else Vector2.ZERO
	
	# Check is on floor
	if is_on_floor():
		direction = Vector3.ZERO
	else:
		direction = direction.lerp(Vector3.ZERO, clampf(friction * delta, 0.0, 1.0))
		# Applies gravity
		velocity.y += -gravity * delta
	
	var head_basis : Basis = $"head".global_transform.basis
	var move_x : float = clampf((-input["left"] + input["right"]) + joy.x, -1.0, 1.0)
	var move_z : float = clampf((-input["foward"] + input["back"]) + joy.y, -1.0, 1.0)
	direction += move_x * head_basis.x
	direction += move_z * head_basis.z
	
	direction.y = 0.0
	if direction.length() > 1.0:
		direction = direction.normalized()
	
	# Interpolates between current velocity and target velocity
	var target : Vector3 = direction * n_speed
	direction.y = 0.0
	var temp_velocity : Vector3 = velocity.lerp(target, clampf(n_speed * delta, 0.0, 1.0))
	
	velocity.x = temp_velocity.x
	velocity.z = temp_velocity.z
	
	# Godot 4 CharacterBody3D uses built-in velocity & floor settings
	move_and_slide()

func _crouch(delta : float) -> void:
	var mc : Node = _get_mobile()
	input["crouch"] = int(Input.is_action_pressed("KEY_CTRL") or (mc != null and mc.action_crouch))
	
	var head_node : Node = $"head"
	var ceiling_blocked : bool = head_node.has_method("is_colliding") and head_node.is_colliding()
	
	if not ceiling_blocked:
		var collision : CollisionShape3D = $"collision" as CollisionShape3D
		if collision != null and collision.shape is CapsuleShape3D:
			var capsule : CapsuleShape3D = collision.shape as CapsuleShape3D
			var min_height : float = maxf(1.1, capsule.radius * 2.0 + 0.05)
			var target_height : float = min_height if input["crouch"] else 2.0
			capsule.height = lerpf(capsule.height, target_height, clampf(c_speed * delta, 0.0, 1.0))

func _jump(_delta : float) -> void:
	var mc : Node = _get_mobile()
	input["jump"] = int(Input.is_action_pressed("KEY_SPACE") or (mc != null and mc.action_jump))
	
	if input["jump"] and is_on_floor():
		velocity.y = jump_height

func _sprint(delta : float) -> void:
	var mc : Node = _get_mobile()
	var auto_sprint : bool = mc != null and mc.move_vector.y < -mc.auto_sprint_threshold
	input["sprint"] = int(Input.is_action_pressed("KEY_SHIFT") or (mc != null and mc.action_sprint) or auto_sprint)
	
	if not input["crouch"]:
		var toggle_speed : float = w_speed + ((s_speed - w_speed) * input["sprint"])
		n_speed = lerpf(n_speed, toggle_speed, clampf(3.0 * delta, 0.0, 1.0))
	else:
		n_speed = lerpf(n_speed, w_speed * 0.65, clampf(delta, 0.0, 1.0))
