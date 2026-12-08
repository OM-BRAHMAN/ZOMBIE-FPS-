extends Spatial

export(NodePath) var character;

export var sensibility : float = 0.2;  # Mouse sensitivity
export var captured : bool = true; # Does not let the mouse leave the screen

func _ready():
	character = get_node(character);
	if OS.has_touchscreen_ui_hint():
		captured = false;

func _physics_process(_delta) -> void:
	# Calls function to switch between locked and unlocked mouse
	if not OS.has_touchscreen_ui_hint():
		_mouse_toggle();
	
	# Apply mobile touch-drag look rotation
	var nodes = get_tree().get_nodes_in_group("mobile_controls");
	if nodes.size() > 0:
		var look = nodes[0].consume_look_delta();
		if look != Vector2.ZERO:
			var max_angle : int = 85;
			rotation.x += -deg2rad(look.y);
			rotation.y += -deg2rad(look.x);
			rotation.x = clamp(rotation.x, -deg2rad(max_angle), deg2rad(max_angle));

func _mouse_toggle() -> void:
	# Function to lock or unlock the mouse in the center of the screen
	if Input.is_action_just_pressed("KEY_ESCAPE"):
		# Captured will receive the opposite of the value itself
		captured = !captured;
	
	if captured:
		# Locks the mouse in the center of the screen
		Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED);
	else:
		# Unlocks the mouse from the center of the screen
		Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE);

func _camera_rotation(_event) -> void:
	# If the mouse is locked
	if captured:
		var camera : Dictionary = {0: $".", 1: $"."};
		
		if _event is InputEventMouseMotion:
			# Rotates the camera on the x axis
			camera[0].rotation.x += -deg2rad(_event.relative.y * sensibility);
			
			# Rotates the camera on the y axis
			camera[1].rotation.y += -deg2rad(_event.relative.x * sensibility);
		
		# Creates a limit for the camera on the x axis
		var max_angle: int = 85; # Maximum camera angle
		camera[0].rotation.x = min(camera[0].rotation.x,  deg2rad(max_angle))
		camera[0].rotation.x = max(camera[0].rotation.x, -deg2rad(max_angle))

func _input(_event) -> void:
	# Calls the function to rotate the camera
	_camera_rotation(_event);
