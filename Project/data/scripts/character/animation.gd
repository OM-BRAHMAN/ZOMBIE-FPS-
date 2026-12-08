extends AnimationPlayer

# Get character's node reference
@export var character : CharacterBody3D

func _ready() -> void:
	if character == null:
		character = get_node_or_null("../../..") as CharacterBody3D

func _process(delta : float) -> void:
	if character == null:
		return
	# A dynamic animation function for the neck
	_neck_animation(delta)
	
	# Calls a function with animations
	_animation()

func _animation() -> void:
	# If the player presses the jump button
	if character.input.get("jump", 0):
		if current_animation != "jump" and has_animation("jump"):
			play("jump", 0.3)
	
	# If the character is moving
	if character.direction != Vector3.ZERO:
		if current_animation != "jump":
			if character.input.get("sprint", 0):
				if current_animation != "sprint" and has_animation("sprint"):
					play("sprint", 0.3, 1.5)
			else:
				if current_animation != "walk" and has_animation("walk"):
					play("walk", 0.3)
	else:
		if current_animation != "idle" and current_animation != "jump" and has_animation("idle"):
			play("idle", 0.3, 0.1)

func _neck_animation(delta : float) -> void:
	# Neck rotation speed
	var rotation_speed : float = clampf(character.n_speed * delta, 0.0, 1.0)
	
	# Get the camera node
	var camera : Node3D = get_node_or_null("../camera") as Node3D
	if camera == null:
		return
	
	# Creates the angle based on the character's movement
	var angle : float = 2.0 * (character.input.get("right", 0) - character.input.get("left", 0))
	
	# Apply an interpolation to neck rotation based on angle
	camera.rotation.z = lerpf(camera.rotation.z, -deg_to_rad(angle), rotation_speed)
