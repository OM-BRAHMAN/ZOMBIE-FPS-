extends Camera3D

@export var shake_time : float = 0.0
@export var shake_force : float = 0.0

func _process(delta : float) -> void:
	_shake(delta)

func _shake(delta : float) -> void:
	if shake_time > 0.0:
		h_offset = randf_range(-shake_force, shake_force)
		v_offset = randf_range(-shake_force, shake_force)
		shake_time -= delta
	else:
		h_offset = 0.0
		v_offset = 0.0
