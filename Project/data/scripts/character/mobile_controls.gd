extends CanvasLayer

# True Android Multi-Touch BGMI Mobile Controls (Godot 4.7)
# Supports independent per-finger tracking:
# - Left half virtual joystick with Sprint Lock when pushed upward
# - Right half drag-to-aim camera look pad
# - Dedicated tactile buttons: FIRE, ADS, JUMP, CROUCH, RELOAD, V40 GRENADE (5s), KNIFE, MEDKIT

var player_ref: Node3D = null

var _root: Control
var _joy_base: Panel
var _joy_knob: Panel
var _joy_touch_idx: int = -1
var _joy_origin: Vector2 = Vector2.ZERO
var _joy_radius: float = 64.0

var _look_touch_idx: int = -1
var _last_look_pos: Vector2 = Vector2.ZERO

func _ready() -> void:
	_build_touch_ui()
	visible = GameState.touch_controls_enabled

func bind_player(player: Node3D) -> void:
	player_ref = player

func _process(_delta: float) -> void:
	visible = GameState.touch_controls_enabled and not get_tree().paused

func _input(event: InputEvent) -> void:
	if not visible or player_ref == null or not is_instance_valid(player_ref):
		return

	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	var split_x: float = vp_size.x * 0.44

	if event is InputEventScreenTouch:
		var st: InputEventScreenTouch = event as InputEventScreenTouch
		if st.pressed:
			# Left half -> virtual joystick (only if lower 75% so top-left HUD stays clean)
			if st.position.x < split_x and st.position.y > vp_size.y * 0.22 and _joy_touch_idx == -1:
				_joy_touch_idx = st.index
				_joy_origin = st.position
				_joy_base.position = _joy_origin - Vector2(_joy_radius, _joy_radius)
				_joy_knob.position = Vector2(_joy_radius - 26.0, _joy_radius - 26.0)
				_joy_base.modulate.a = 0.92
			# Right half -> camera touch-drag look pad (ignoring buttons in bottom-right corner via Control mouse handling)
			elif st.position.x >= split_x and st.position.x < vp_size.x - 210.0 and st.position.y > vp_size.y * 0.16 and _look_touch_idx == -1:
				_look_touch_idx = st.index
				_last_look_pos = st.position
		else:
			if st.index == _joy_touch_idx:
				_joy_touch_idx = -1
				_reset_joystick()
			elif st.index == _look_touch_idx:
				_look_touch_idx = -1

	elif event is InputEventScreenDrag:
		var sd: InputEventScreenDrag = event as InputEventScreenDrag
		if sd.index == _joy_touch_idx:
			var offset: Vector2 = sd.position - _joy_origin
			var clamped: Vector2 = offset.limit_length(_joy_radius)
			_joy_knob.position = Vector2(_joy_radius - 26.0, _joy_radius - 26.0) + clamped
			var norm: Vector2 = clamped / _joy_radius
			var sprinting: bool = norm.y < -0.78
			player_ref.call("set_touch_move", norm, sprinting)
		elif sd.index == _look_touch_idx:
			var delta_px: Vector2 = sd.position - _last_look_pos
			_last_look_pos = sd.position
			player_ref.call("apply_look_delta", delta_px * 0.0052)

func _reset_joystick() -> void:
	if player_ref and is_instance_valid(player_ref):
		player_ref.call("set_touch_move", Vector2.ZERO, false)
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	_joy_origin = Vector2(118.0, vp_size.y - 128.0)
	_joy_base.position = _joy_origin - Vector2(_joy_radius, _joy_radius)
	_joy_knob.position = Vector2(_joy_radius - 26.0, _joy_radius - 26.0)
	_joy_base.modulate.a = 0.55

func _make_round_btn(label_text: String, pos_from_br: Vector2, btn_size: Vector2, bg: Color, border: Color) -> Button:
	var btn: Button = Button.new()
	btn.text = label_text
	btn.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	btn.position = pos_from_br
	btn.custom_minimum_size = btn_size
	btn.size = btn_size
	btn.focus_mode = Control.FOCUS_NONE
	btn.add_theme_font_size_override("font_size", 13)

	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(int(minf(btn_size.x, btn_size.y) * 0.5))
	btn.add_theme_stylebox_override("normal", sb)
	btn.add_theme_stylebox_override("hover", sb)
	var pressed_sb: StyleBoxFlat = sb.duplicate() as StyleBoxFlat
	pressed_sb.bg_color = bg.lightened(0.24)
	btn.add_theme_stylebox_override("pressed", pressed_sb)
	return btn

func _build_touch_ui() -> void:
	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)

	# Left Virtual Joystick Base & Knob
	_joy_base = Panel.new()
	_joy_base.size = Vector2(_joy_radius * 2.0, _joy_radius * 2.0)
	_joy_base.position = Vector2(54.0, 480.0)
	_joy_base.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var base_sb: StyleBoxFlat = StyleBoxFlat.new()
	base_sb.bg_color = Color(0.06, 0.10, 0.16, 0.42)
	base_sb.border_color = Color(0.96, 0.72, 0.16, 0.72)
	base_sb.set_border_width_all(2)
	base_sb.set_corner_radius_all(int(_joy_radius))
	_joy_base.add_theme_stylebox_override("panel", base_sb)
	_root.add_child(_joy_base)

	_joy_knob = Panel.new()
	_joy_knob.size = Vector2(52.0, 52.0)
	_joy_knob.position = Vector2(_joy_radius - 26.0, _joy_radius - 26.0)
	_joy_knob.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var knob_sb: StyleBoxFlat = StyleBoxFlat.new()
	knob_sb.bg_color = Color(0.98, 0.72, 0.16, 0.85)
	knob_sb.set_corner_radius_all(26)
	_joy_knob.add_theme_stylebox_override("panel", knob_sb)
	_joy_base.add_child(_joy_knob)

	# Large Primary FIRE Button
	var fire_btn: Button = _make_round_btn("FIRE", Vector2(-118.0, -148.0), Vector2(96.0, 96.0), Color(0.86, 0.18, 0.14, 0.82), Color(1.0, 0.74, 0.20, 0.95))
	fire_btn.button_down.connect(func() -> void:
		if player_ref and player_ref.has_method("set_touch_fire"):
			player_ref.call("set_touch_fire", true)
	)
	fire_btn.button_up.connect(func() -> void:
		if player_ref and player_ref.has_method("set_touch_fire"):
			player_ref.call("set_touch_fire", false)
	)
	_root.add_child(fire_btn)

	# ADS / Scope Button
	var ads_btn: Button = _make_round_btn("ADS", Vector2(-194.0, -182.0), Vector2(64.0, 64.0), Color(0.10, 0.16, 0.26, 0.80), Color(0.26, 0.78, 0.98, 0.90))
	ads_btn.pressed.connect(func() -> void:
		if player_ref and player_ref.has_method("toggle_ads"):
			player_ref.call("toggle_ads")
	)
	_root.add_child(ads_btn)

	# JUMP Button
	var jump_btn: Button = _make_round_btn("JUMP", Vector2(-88.0, -236.0), Vector2(64.0, 64.0), Color(0.10, 0.16, 0.26, 0.80), Color(0.85, 0.90, 0.96, 0.85))
	jump_btn.pressed.connect(func() -> void:
		if player_ref and player_ref.has_method("trigger_jump"):
			player_ref.call("trigger_jump")
	)
	_root.add_child(jump_btn)

	# CROUCH Button
	var crouch_btn: Button = _make_round_btn("CROUCH", Vector2(-198.0, -104.0), Vector2(66.0, 56.0), Color(0.10, 0.16, 0.26, 0.80), Color(0.85, 0.90, 0.96, 0.85))
	crouch_btn.pressed.connect(func() -> void:
		if player_ref and player_ref.has_method("toggle_crouch"):
			player_ref.call("toggle_crouch")
	)
	_root.add_child(crouch_btn)

	# RELOAD Button
	var reload_btn: Button = _make_round_btn("RELOAD", Vector2(-164.0, -258.0), Vector2(64.0, 54.0), Color(0.16, 0.14, 0.08, 0.84), Color(0.98, 0.78, 0.16, 0.92))
	reload_btn.pressed.connect(func() -> void:
		if player_ref and player_ref.has_method("start_reload"):
			player_ref.call("start_reload")
	)
	_root.add_child(reload_btn)

	# V40 Mini Frag Grenade (5.0s timer) Button
	var nade_btn: Button = _make_round_btn("V40\n5s", Vector2(-276.0, -142.0), Vector2(62.0, 62.0), Color(0.28, 0.12, 0.06, 0.84), Color(1.0, 0.52, 0.14, 0.95))
	nade_btn.pressed.connect(func() -> void:
		if player_ref and player_ref.has_method("trigger_grenade_button"):
			player_ref.call("trigger_grenade_button")
	)
	_root.add_child(nade_btn)

	# Tactical Combat Knife Button
	var knife_btn: Button = _make_round_btn("KNIFE", Vector2(-276.0, -214.0), Vector2(62.0, 54.0), Color(0.14, 0.16, 0.22, 0.84), Color(0.82, 0.88, 0.96, 0.90))
	knife_btn.pressed.connect(func() -> void:
		if player_ref and player_ref.has_method("equip_slot"):
			player_ref.call("equip_slot", "knife")
	)
	_root.add_child(knife_btn)

	# BGMI Medkit Button
	var med_btn: Button = _make_round_btn("MEDKIT", Vector2(-276.0, -68.0), Vector2(64.0, 52.0), Color(0.06, 0.24, 0.14, 0.86), Color(0.24, 0.92, 0.52, 0.95))
	med_btn.pressed.connect(func() -> void:
		if player_ref and player_ref.has_method("start_medkit"):
			player_ref.call("start_medkit")
	)
	_root.add_child(med_btn)
