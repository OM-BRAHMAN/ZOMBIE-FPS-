extends GPUParticles3D

@export var timer : Timer

func _ready() -> void:
	emitting = true
	if timer == null and has_node("timer"):
		timer = $timer
	if timer != null:
		timer.timeout.connect(queue_free)
