extends Node3D

var speed : float = 200.0
@export var timer : Timer

func _ready() -> void:
	var mesh_node : MeshInstance3D = $mesh as MeshInstance3D
	if mesh_node != null and mesh_node.mesh is CapsuleMesh:
		var capsule : CapsuleMesh = mesh_node.mesh as CapsuleMesh
		mesh_node.position.z = -capsule.height * 0.5
	if timer == null and has_node("timer"):
		timer = $timer
	if timer != null:
		timer.timeout.connect(queue_free)

func _process(delta : float) -> void:
	position -= (global_transform.basis.z * speed) * delta
