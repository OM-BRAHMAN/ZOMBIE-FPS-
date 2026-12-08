extends Node3D

@export var ray : RayCast3D

var ground : bool = false

func _ready() -> void:
	if ray == null and has_node("ray"):
		ray = $ray

func _process(_delta : float) -> void:
	if not ground and ray != null:
		if ray.is_colliding():
			$mesh.global_position = ray.get_collision_point() + Vector3(0.0, 0.1, 0.0)
			ground = true
