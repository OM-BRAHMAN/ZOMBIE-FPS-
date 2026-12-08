extends Node3D

@export var character : CharacterBody3D
@export var sensibility : float = 0.2 # Mouse sensitivity
@export var captured : bool = true # Does not let the mouse leave the screen

func _ready() -> void:
	if character == null:
		character = get_parent() as CharacterBody3D
	if DisplayServer.is_touchscreen_available():
		captured = false

func is_colliding() -> bool:
	var ceiling_ray : RayCast3D = get_node_or_null("ceiling_ray") as RayCast3D
	if ceiling_ray != null:
		return ceiling_ray.is_colliding()
	return false

func _physics_process(_delta : float) -> void:
	# Switch between locked and unlocked mouse on desktop
	if not DisplayServer.is_touchscreen_available():
		_mouse_toggle()
	
	# Apply mobile touch-drag look rotation
	var nodes : Array[Node] = get_tree().get_nodes_in_group("mobile_controls")
	if nodes.size() > 0 and nodes[0].has_method("consume_look_delta"):
		var look : Vector2 = nodes[0].consume_look_delta()
		if look != Vector2.ZERO:
			var max_angle : float = 85.0
			rotation.x += -deg_to_rad(look.y)
			rotation.y += -deg_to_rad(look.x)
			rotation.x = clampf(rotation.x, -deg_to_rad(max_angle), deg_to_rad(max_angle))

func _mouse_toggle() -> void:
	if Input.is_action_just_pressed("KEY_ESCAPE"):
		captured = !captured
	
	if captured:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	else:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _camera_rotation(event : InputEvent) -> void:
	if captured and event is InputEventMouseMotion:
		var motion : InputEventMouseMotion = event as InputEventMouseMotion
		rotation.x += -deg_to_rad(motion.relative.y * sensibility)
		rotation.y += -deg_to_rad(motion.relative.x * sensibility)
		
		var max_angle : float = 85.0
		rotation.x = clampf(rotation.x, -deg_to_rad(max_angle), deg_to_rad(max_angle))

func _input(event : InputEvent) -> void:
	_camera_rotation(event)
