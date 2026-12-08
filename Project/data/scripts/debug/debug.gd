extends CanvasLayer

# Screen variables
var fullscreen : bool = false

# All debug inputs
var input : Dictionary = {}

func _process(_delta : float) -> void:
	_toggle_fullscreen()
	_display_framerate()
	_reload_scene()

func _toggle_fullscreen() -> void:
	if not has_node("timer_fullscreen"):
		var timer : Timer = Timer.new()
		timer.name = "timer_fullscreen"
		timer.wait_time = 0.2
		timer.one_shot = true
		add_child(timer)
	else:
		var timer : Timer = $"timer_fullscreen" as Timer
		if timer.is_stopped():
			input["enter"] = Input.is_action_pressed("KEY_ENTER")
			input["alt"] = Input.is_action_pressed("KEY_ALT")
			
			if input["alt"] and input["enter"]:
				fullscreen = !fullscreen
				if fullscreen:
					DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
				else:
					DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
				timer.start()

func _display_framerate() -> void:
	if not has_node("framerate_label"):
		var framerate_label : Label = Label.new()
		framerate_label.name = "framerate_label"
		framerate_label.position = Vector2(5.0, 5.0)
		framerate_label.add_theme_color_override("font_color", Color.BLACK)
		add_child(framerate_label)
	else:
		var framerate_label : Label = $"framerate_label" as Label
		framerate_label.text = str(Engine.get_frames_per_second())

func _reload_scene() -> void:
	input["reload"] = Input.is_action_just_pressed("KEY_F6")
	if input["reload"]:
		get_tree().reload_current_scene()
