extends ColorRect

@export var fade_time : float = 1.0
@onready var timer : Timer = $timer

func _ready() -> void:
	timer.wait_time = maxf(fade_time, 0.01)
	timer.one_shot = true
	timer.timeout.connect(queue_free)
	timer.start()

func _process(_delta : float) -> void:
	_fade()

func _fade() -> void:
	size = get_viewport().get_visible_rect().size
	modulate.a = clampf(timer.time_left / maxf(fade_time, 0.01), 0.0, 1.0)
