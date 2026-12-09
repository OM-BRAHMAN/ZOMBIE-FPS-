extends Control

# 3-Stage BGMI-Style Boot Sequence:
# Stage 0: OM GAMES (MADE BY OM BRAHMAN) black cinematic splash
# Stage 1: Virtual World Simulation Disclaimer
# Stage 2: MOBILE INDIA Splash + Loading Progress Bar -> Login Gate / Lobby

var _elapsed: float = 0.0
var _stage: int = 0
var _transitioning: bool = false

var _bg_rect: ColorRect
var _splash_tex: TextureRect
var _stage0_box: VBoxContainer
var _stage1_box: VBoxContainer
var _stage2_box: VBoxContainer
var _progress_bar: ProgressBar
var _status_label: Label

func _ready() -> void:
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	GameState.apply_graphics_mode(get_viewport())
	_build_ui()

func _build_ui() -> void:
	_bg_rect = ColorRect.new()
	_bg_rect.color = Color(0.02, 0.025, 0.035, 1.0)
	_bg_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_bg_rect)

	# Stage 2 background splash texture
	_splash_tex = TextureRect.new()
	_splash_tex.set_anchors_preset(Control.PRESET_FULL_RECT)
	_splash_tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_splash_tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_splash_tex.modulate = Color(1.0, 1.0, 1.0, 0.0)
	if ResourceLoader.exists("res://data/textures/ui/bgmi_loading_splash.jpg"):
		_splash_tex.texture = load("res://data/textures/ui/bgmi_loading_splash.jpg") as Texture2D
	add_child(_splash_tex)

	var dark_tint: ColorRect = ColorRect.new()
	dark_tint.name = "DarkTint"
	dark_tint.color = Color(0.02, 0.03, 0.05, 0.55)
	dark_tint.set_anchors_preset(Control.PRESET_FULL_RECT)
	dark_tint.visible = false
	add_child(dark_tint)

	# --- STAGE 0: OM GAMES ---
	_stage0_box = VBoxContainer.new()
	_stage0_box.set_anchors_preset(Control.PRESET_CENTER)
	_stage0_box.alignment = BoxContainer.ALIGNMENT_CENTER
	_stage0_box.offset_left = -360.0
	_stage0_box.offset_right = 360.0
	_stage0_box.offset_top = -120.0
	_stage0_box.offset_bottom = 120.0
	add_child(_stage0_box)

	var om_title: Label = Label.new()
	om_title.text = "OM GAMES"
	om_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	om_title.add_theme_font_size_override("font_size", 74)
	om_title.add_theme_color_override("font_color", Color(0.98, 0.78, 0.14))
	_stage0_box.add_child(om_title)

	var tricolor: HBoxContainer = HBoxContainer.new()
	tricolor.alignment = BoxContainer.ALIGNMENT_CENTER
	tricolor.custom_minimum_size = Vector2(280, 6)
	for c in [Color(0.98, 0.45, 0.09), Color(0.96, 0.97, 0.98), Color(0.13, 0.77, 0.37)]:
		var seg: ColorRect = ColorRect.new()
		seg.color = c
		seg.custom_minimum_size = Vector2(90, 5)
		tricolor.add_child(seg)
	_stage0_box.add_child(tricolor)

	var om_sub: Label = Label.new()
	om_sub.text = "MADE BY OM BRAHMAN"
	om_sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	om_sub.add_theme_font_size_override("font_size", 22)
	om_sub.add_theme_color_override("font_color", Color(0.84, 0.88, 0.93))
	_stage0_box.add_child(om_sub)

	# --- STAGE 1: VIRTUAL WORLD DISCLAIMER ---
	_stage1_box = VBoxContainer.new()
	_stage1_box.set_anchors_preset(Control.PRESET_CENTER)
	_stage1_box.alignment = BoxContainer.ALIGNMENT_CENTER
	_stage1_box.offset_left = -420.0
	_stage1_box.offset_right = 420.0
	_stage1_box.offset_top = -150.0
	_stage1_box.offset_bottom = 150.0
	_stage1_box.visible = false
	add_child(_stage1_box)

	var warn_title: Label = Label.new()
	warn_title.text = "VIRTUAL WORLD NOTICE"
	warn_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	warn_title.add_theme_font_size_override("font_size", 32)
	warn_title.add_theme_color_override("font_color", Color(0.98, 0.76, 0.16))
	_stage1_box.add_child(warn_title)

	var warn_body: Label = Label.new()
	warn_body.text = "\nThis is a simulation game set in a virtual world and does not represent real life.\nPlease play in moderation, take frequent breaks, and play responsibly.\n\nMOBILE INDIA — Powered by OM GAMES"
	warn_body.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	warn_body.autowrap_mode = TextServer.AUTOWRAP_WORD
	warn_body.add_theme_font_size_override("font_size", 20)
	warn_body.add_theme_color_override("font_color", Color(0.86, 0.89, 0.94))
	_stage1_box.add_child(warn_body)

	# --- STAGE 2: MOBILE INDIA LOADING ---
	_stage2_box = VBoxContainer.new()
	_stage2_box.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	_stage2_box.offset_left = 80.0
	_stage2_box.offset_right = -80.0
	_stage2_box.offset_top = -220.0
	_stage2_box.offset_bottom = -42.0
	_stage2_box.visible = false
	add_child(_stage2_box)

	var game_title: Label = Label.new()
	game_title.text = "MOBILE INDIA"
	game_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	game_title.add_theme_font_size_override("font_size", 64)
	game_title.add_theme_color_override("font_color", Color(0.99, 0.82, 0.18))
	_stage2_box.add_child(game_title)

	_status_label = Label.new()
	_status_label.text = "INITIALIZING TDM MAP, ZOMBIES & ONLINE SERVERS..."
	_status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_status_label.add_theme_font_size_override("font_size", 16)
	_status_label.add_theme_color_override("font_color", Color(0.90, 0.93, 0.96))
	_stage2_box.add_child(_status_label)

	_progress_bar = ProgressBar.new()
	_progress_bar.min_value = 0.0
	_progress_bar.max_value = 100.0
	_progress_bar.value = 0.0
	_progress_bar.custom_minimum_size = Vector2(0, 20)
	_stage2_box.add_child(_progress_bar)

func _input(event: InputEvent) -> void:
	if _transitioning:
		return
	if (event is InputEventMouseButton and event.pressed) or (event is InputEventScreenTouch and event.pressed) or (event is InputEventKey and event.pressed):
		if _elapsed >= 1.2 and _stage < 2:
			_elapsed = 4.4

func _process(delta: float) -> void:
	if _transitioning:
		return
	_elapsed += minf(delta, 0.1)

	if _elapsed < 2.2:
		_stage = 0
		_stage0_box.visible = true
		_stage1_box.visible = false
		_stage2_box.visible = false
		_stage0_box.modulate.a = clampf(_elapsed / 0.55, 0.0, 1.0)
	elif _elapsed < 4.4:
		_stage = 1
		_stage0_box.visible = false
		_stage1_box.visible = true
		_stage2_box.visible = false
		_stage1_box.modulate.a = clampf((_elapsed - 2.2) / 0.45, 0.0, 1.0)
	elif _elapsed < 6.8:
		_stage = 2
		_stage0_box.visible = false
		_stage1_box.visible = false
		_stage2_box.visible = true
		var tint: ColorRect = get_node("DarkTint") as ColorRect
		tint.visible = true
		var pct: float = clampf((_elapsed - 4.4) / 2.3, 0.0, 1.0)
		_splash_tex.modulate.a = clampf(pct * 2.5, 0.0, 1.0)
		_progress_bar.value = pct * 100.0
		if pct < 0.35:
			_status_label.text = "LOADING TDM WAREHOUSE MAP & BARRELS..."
		elif pct < 0.7:
			_status_label.text = "LOADING MONSTER_001 BOSS & WEAPON ARSENAL..."
		else:
			_status_label.text = "PREPARING OPERATIVE PROFILE..."
	else:
		_finish_boot()

func _finish_boot() -> void:
	if _transitioning:
		return
	_transitioning = true
	if GameState.is_logged_in:
		get_tree().change_scene_to_file("res://data/scenes/lobby.tscn")
	else:
		get_tree().change_scene_to_file("res://data/scenes/login_gate.tscn")
