extends KinematicBody

# All speed variables
var n_speed : float = 04; # Normal
var s_speed : float = 12; # Sprint
var w_speed : float = 08; # Walking
var c_speed : float = 10; # Crouch

# Physics variables
var gravity      : float = 50; # Gravity force
var jump_height  : float = 15; # Jump height
var friction     : float = 25; # friction

# All vectors
var velocity     : = Vector3(); # Velocity vector
var direction    : = Vector3(); # Direction Vector
var acceleration : = Vector3(); # Acceleration Vector

# All character inputs
var input : Dictionary = {};
var mobile_controls : Node = null;

func _ready() -> void:
	mobile_controls = get_tree().get_nodes_in_group("mobile_controls")[0] if get_tree().get_nodes_in_group("mobile_controls").size() > 0 else null;

func _get_mobile() -> Node:
	if mobile_controls == null:
		var nodes = get_tree().get_nodes_in_group("mobile_controls");
		if nodes.size() > 0:
			mobile_controls = nodes[0];
	return mobile_controls;

func _physics_process(_delta) -> void:
	# Function for movement
	_movement(_delta);
	
	# Function for crouch
	_crouch(_delta);
	
	# Function for jump
	_jump(_delta);
	
	# Function for sprint
	_sprint(_delta)

func _movement(_delta) -> void:
	# Inputs
	input["left"]   = int(Input.is_action_pressed("KEY_A"));
	input["right"]  = int(Input.is_action_pressed("KEY_D"));
	input["foward"] = int(Input.is_action_pressed("KEY_W"));
	input["back"]   = int(Input.is_action_pressed("KEY_S"));
	
	var mc = _get_mobile();
	var joy = mc.move_vector if mc else Vector2.ZERO;
	
	# Check is on floor
	if is_on_floor():
		direction = Vector3();
	else:
		direction = direction.linear_interpolate(Vector3(), friction * _delta);
		
		# Applies gravity
		velocity.y += -gravity * _delta;
	
	var basis = $"head".global_transform.basis;
	var move_x = clamp((-input["left"] + input["right"]) + joy.x, -1.0, 1.0);
	var move_z = clamp((-input["foward"] + input["back"]) + joy.y, -1.0, 1.0);
	direction += move_x * basis.x;
	direction += move_z * basis.z;
	
	direction.y = 0;
	if direction.length() > 1.0:
		direction = direction.normalized();
	
	# Interpolates between the current position and the future position of the character
	var target = direction * n_speed; direction.y = 0;
	var temp_velocity = velocity.linear_interpolate(target, n_speed * _delta);
	
	# Applies interpolation to the velocity vector
	velocity.x = temp_velocity.x;
	velocity.z = temp_velocity.z;
	
	# Calls the motion function by passing the velocity vector
	velocity = move_and_slide(velocity, Vector3(0, 1, 0), false, 4, PI/4, false);

func _crouch(_delta) -> void:
	# Inputs
	var mc = _get_mobile();
	input["crouch"] = int(Input.is_action_pressed("KEY_CTRL") or (mc != null and mc.action_crouch));
	
	# Get the character's head node
	var head = $"head";
	
	# If the head node is not touching the ceiling
	if not head.is_colliding():
		# Takes the character collision node
		var collision = $"collision";
		
		# Get the character's collision shape
		var shape = collision.shape.height;
		
		# Changes the shape of the character's collision
		shape = lerp(shape, 2 - (input["crouch"] * 1.5), c_speed  * _delta);
		
		# Apply the new character collision shape
		collision.shape.height = shape;

func _jump(_delta) -> void:
	# Inputs
	var mc = _get_mobile();
	input["jump"] = int(Input.is_action_pressed("KEY_SPACE") or (mc != null and mc.action_jump));
	
	# Makes the player jump if he is on the ground
	if input["jump"]:
		if is_on_floor():
			velocity.y = jump_height;

func _sprint(_delta) -> void:
	# Inputs
	var mc = _get_mobile();
	var auto_sprint = mc != null and mc.move_vector.y < -mc.auto_sprint_threshold;
	input["sprint"] = int(Input.is_action_pressed("KEY_SHIFT") or (mc != null and mc.action_sprint) or auto_sprint);
	
	# Make the character sprint
	if not input["crouch"]: # If you are not crouching
		# switch between sprint and walking
		var toggle_speed : float = w_speed + ((s_speed - w_speed) * input["sprint"])
		
		# Create a character speed interpolation
		n_speed = lerp(n_speed, toggle_speed, 3 * _delta);
	else:
		# Create a character speed interpolation
		n_speed = lerp(n_speed, w_speed, _delta);
