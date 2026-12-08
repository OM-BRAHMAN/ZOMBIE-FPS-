extends CanvasLayer

# Native Godot 3.2 Mobile Touch Controls for FPS Character
# Provides: Left virtual joystick (with auto-sprint outer ring), right-side touch-drag look,
# Fire, ADS/Zoom toggle, Reload, Jump, Crouch toggle, Sprint toggle, and Weapon 1/2/3 selector.

export var enabled_on_desktop : bool = false
export var joystick_radius : float = 78.0
export var joystick_deadzone : float = 0.14
export var auto_sprint_threshold : float = 0.85
export var look_sensitivity : float = 0.25

var move_vector : Vector2 = Vector2.ZERO
var _look_delta : Vector2 = Vector2.ZERO

var action_shoot : bool = false
var action_zoom : bool = false
var action_reload : bool = false
var action_jump : bool = false
var action_crouch : bool = false
var action_sprint : bool = false
var requested_weapon : int = -1

var _joy_touch_id : int = -1
var _look_touch_id : int = -1
var _fire_touch_ids : Dictionary = {}
var _jump_touch_ids : Dictionary = {}
var _joy_center : Vector2 = Vector2(140, 560)
var _joy_knob : Vector2 = Vector2.ZERO
var _joy_overlay : Control = null

var _btn_fire : Button = null
var _btn_reload : Button = null
var _btn_jump : Button = null
var _btn_zoom : Button = null
var _btn_crouch : Button = null
var _btn_sprint : Button = null
var _weapon_buttons : Array = []

func _ready() -> void:
	layer = 20
	add_to_group("mobile_controls")
	visible = OS.has_touchscreen_ui_hint() or enabled_on_desktop
	if visible:
		_build_ui()

func consume_look_delta() -> Vector2:
	var d = _look_delta
	_look_delta = Vector2.ZERO
	return d

func consume_weapon_request() -> int:
	var w = requested_weapon
	requested_weapon = -1
	return w

func _build_ui() -> void:
	var root = Control.new()
	root.name = "TouchRoot"
	root.anchor_right = 1.0
	root.anchor_bottom = 1.0
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	# Virtual joystick visual widget (bottom-left)
	_joy_overlay = Control.new()
	_joy_overlay.name = "VirtualJoystick"
	_joy_overlay.anchor_left = 0.0
	_joy_overlay.anchor_top = 1.0
	_joy_overlay.anchor_right = 0.0
	_joy_overlay.anchor_bottom = 1.0
	_joy_overlay.margin_left = 48
	_joy_overlay.margin_top = -220
	_joy_overlay.margin_right = 228
	_joy_overlay.margin_bottom = -40
	_joy_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_joy_overlay.connect("draw", self, "_draw_joystick")
	root.add_child(_joy_overlay)

	# Right-side action buttons (handled via multi-touch InputEventScreenTouch in _input)
	_btn_fire = _make_button("FIRE", Vector2(-190, -175), Vector2(124, 124), Color(0.86, 0.24, 0.16, 0.85))
	root.add_child(_btn_fire)

	_btn_zoom = _make_button("ADS", Vector2(-300, -160), Vector2(88, 72), Color(0.12, 0.14, 0.18, 0.78))
	_btn_zoom.toggle_mode = true
	root.add_child(_btn_zoom)

	_btn_reload = _make_button("RELOAD", Vector2(-285, -250), Vector2(96, 68), Color(0.12, 0.14, 0.18, 0.78))
	root.add_child(_btn_reload)

	_btn_jump = _make_button("JUMP", Vector2(-165, -280), Vector2(96, 78), Color(0.12, 0.14, 0.18, 0.78))
	root.add_child(_btn_jump)

	_btn_crouch = _make_button("CROUCH", Vector2(-290, -76), Vector2(92, 56), Color(0.12, 0.14, 0.18, 0.78))
	_btn_crouch.toggle_mode = true
	root.add_child(_btn_crouch)

	_btn_sprint = _make_button("SPRINT", Vector2(246, -120), Vector2(88, 60), Color(0.12, 0.14, 0.18, 0.78), true)
	_btn_sprint.toggle_mode = true
	root.add_child(_btn_sprint)

	# Weapon switch bar (top-right corner)
	var names = ["1 MK23", "2 GLOCK", "3 KRISS"]
	for i in range(names.size()):
		var wb = Button.new()
		wb.text = names[i]
		wb.anchor_left = 1.0
		wb.anchor_right = 1.0
		wb.anchor_top = 0.0
		wb.anchor_bottom = 0.0
		var x_off = -346 + i * 110
		wb.margin_left = x_off
		wb.margin_right = x_off + 102
		wb.margin_top = 18
		wb.margin_bottom = 62
		wb.focus_mode = Control.FOCUS_NONE
		wb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		root.add_child(wb)
		_weapon_buttons.append(wb)

func _make_button(label_text : String, offset : Vector2, size : Vector2, bg : Color, anchor_left_side : bool = false) -> Button:
	var btn = Button.new()
	btn.text = label_text
	btn.focus_mode = Control.FOCUS_NONE
	btn.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.anchor_left = 0.0 if anchor_left_side else 1.0
	btn.anchor_right = 0.0 if anchor_left_side else 1.0
	btn.anchor_top = 1.0
	btn.anchor_bottom = 1.0
	btn.margin_left = offset.x
	btn.margin_top = offset.y
	btn.margin_right = offset.x + size.x
	btn.margin_bottom = offset.y + size.y

	var style = StyleBoxFlat.new()
	style.bg_color = bg
	style.border_width_left = 2
	style.border_width_right = 2
	style.border_width_top = 2
	style.border_width_bottom = 2
	style.border_color = Color(1, 1, 1, 0.35)
	style.corner_radius_top_left = 14
	style.corner_radius_top_right = 14
	style.corner_radius_bottom_left = 14
	style.corner_radius_bottom_right = 14
	btn.add_stylebox_override("normal", style)
	return btn

func _hit_control(ctrl : Control, pos : Vector2) -> bool:
	return ctrl != null and ctrl.get_global_rect().has_point(pos)

func _input(event) -> void:
	if not visible:
		return

	var vp_size = get_viewport().size
	var half_x = vp_size.x * 0.45

	if event is InputEventScreenTouch:
		var pos = event.position
		if event.pressed:
			# 1. Check multi-touch buttons first (works even while 2+ other fingers are active)
			if _hit_control(_btn_fire, pos):
				_fire_touch_ids[event.index] = true
				action_shoot = true
				return
			if _hit_control(_btn_zoom, pos):
				action_zoom = not action_zoom
				_btn_zoom.pressed = action_zoom
				return
			if _hit_control(_btn_reload, pos):
				action_reload = true
				return
			if _hit_control(_btn_jump, pos):
				_jump_touch_ids[event.index] = true
				action_jump = true
				return
			if _hit_control(_btn_crouch, pos):
				action_crouch = not action_crouch
				_btn_crouch.pressed = action_crouch
				return
			if _hit_control(_btn_sprint, pos):
				action_sprint = not action_sprint
				_btn_sprint.pressed = action_sprint
				return
			for i in range(_weapon_buttons.size()):
				if _hit_control(_weapon_buttons[i], pos):
					requested_weapon = i
					return

			# 2. Otherwise assign to Joystick (left half) or Look Pad (right half)
			if pos.x < half_x and _joy_touch_id == -1:
				_joy_touch_id = event.index
				_joy_center = pos
				_update_joystick(pos)
			elif pos.x >= half_x and _look_touch_id == -1:
				_look_touch_id = event.index
		else:
			if _fire_touch_ids.has(event.index):
				_fire_touch_ids.erase(event.index)
				action_shoot = _fire_touch_ids.size() > 0
			if _jump_touch_ids.has(event.index):
				_jump_touch_ids.erase(event.index)
				action_jump = _jump_touch_ids.size() > 0
			action_reload = false
			if event.index == _joy_touch_id:
				_joy_touch_id = -1
				move_vector = Vector2.ZERO
				_joy_knob = Vector2.ZERO
				if _joy_overlay:
					_joy_overlay.update()
			elif event.index == _look_touch_id:
				_look_touch_id = -1

	elif event is InputEventScreenDrag:
		if event.index == _joy_touch_id:
			_update_joystick(event.position)
		elif event.index == _look_touch_id or _fire_touch_ids.has(event.index):
			_look_delta += event.relative * look_sensitivity

func _update_joystick(touch_pos : Vector2) -> void:
	var delta = touch_pos - _joy_center
	var dist = delta.length()
	var clamped = delta.clamped(joystick_radius)
	_joy_knob = clamped

	var norm = clamped / joystick_radius
	if norm.length() < joystick_deadzone:
		move_vector = Vector2.ZERO
	else:
		move_vector = norm

	if _joy_overlay:
		_joy_overlay.update()

func _draw_joystick() -> void:
	if not _joy_overlay:
		return
	var c = _joy_overlay.rect_size * 0.5
	_joy_overlay.draw_circle(c, joystick_radius, Color(0.08, 0.09, 0.11, 0.45))
	_joy_overlay.draw_arc(c, joystick_radius, 0, TAU, 36, Color(1, 1, 1, 0.35), 2.5, true)
	_joy_overlay.draw_circle(c + _joy_knob, 30.0, Color(0.95, 0.95, 0.95, 0.72))

func _on_fire_down() -> void:
	action_shoot = true

func _on_fire_up() -> void:
	action_shoot = false

func _on_zoom_toggled(pressed : bool) -> void:
	action_zoom = pressed

func _on_reload_down() -> void:
	action_reload = true

func _on_reload_up() -> void:
	action_reload = false

func _on_jump_down() -> void:
	action_jump = true

func _on_jump_up() -> void:
	action_jump = false

func _on_crouch_toggled(pressed : bool) -> void:
	action_crouch = pressed

func _on_sprint_toggled(pressed : bool) -> void:
	action_sprint = pressed

func _on_weapon_pressed(idx : int) -> void:
	requested_weapon = idx
