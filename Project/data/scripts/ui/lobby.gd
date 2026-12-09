extends Node3D

# BGMI-Style 3D Character Lobby for MOBILE INDIA (OM GAMES)
# Supports 360° drag rotation, Character/Weapon/Outfit Armory, Zombie Survival,
# Interactive Combat Tutorial, Online TDM Rooms (Cloud WebSocket + LAN ENet), and 5-Tier Graphics Settings!

@onready var hero_pivot: Node3D = $Stage/HeroPivot
@onready var sun_light: DirectionalLight3D = $SunLight
@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var ui_layer: CanvasLayer = $UILayer

var _dragging: bool = false
var _last_drag_x: float = 0.0
var _hero_instance: Node3D = null

var _mode_label: Label
var _mode_thumb: TextureRect
var _start_btn: Button
var _armory_panel: PanelContainer
var _rooms_panel: PanelContainer
var _settings_panel: PanelContainer
var _room_status_lbl: Label
var _room_code_edit: LineEdit
var _ws_url_edit: LineEdit
var _lan_ip_edit: LineEdit
var _profile_name_lbl: Label
var _profile_stats_lbl: Label

func _ready() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	NetManager.disconnect_all()
	GameState.apply_graphics_mode(get_viewport(), world_env.environment, sun_light)
	_apply_gold_ring_material()
	_spawn_lobby_character()
	_build_lobby_ui()
	_refresh_mode_card()

func _apply_gold_ring_material() -> void:
	var ring: MeshInstance3D = $Stage/GoldRing as MeshInstance3D
	if ring:
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.albedo_color = Color(0.98, 0.75, 0.14)
		mat.emission_enabled = true
		mat.emission = Color(0.98, 0.72, 0.12)
		mat.emission_energy_multiplier = 1.4
		ring.material_override = mat

func _spawn_lobby_character() -> void:
	if _hero_instance != null and is_instance_valid(_hero_instance):
		_hero_instance.queue_free()
		_hero_instance = null

	var model_path: String = "res://data/models/characters/3rd_person_model.glb"

	var root: Node3D = Node3D.new()
	if ResourceLoader.exists(model_path):
		var packed: PackedScene = load(model_path) as PackedScene
		if packed != null:
			var inst: Node = packed.instantiate()
			if inst is Node3D:
				var inst3d: Node3D = inst as Node3D
				root.add_child(inst3d)
				_normalize_hero_scale(inst3d)
				if GameState.selected_character == "diesel_fbx":
					inst3d.scale *= Vector3(1.10, 1.05, 1.10)
				_apply_outfit_accent(inst3d)
				_play_idle_if_available(inst3d)

	if root.get_child_count() == 0:
		# Clean fallback silhouette if model is still importing
		var cap: MeshInstance3D = MeshInstance3D.new()
		var cm: CapsuleMesh = CapsuleMesh.new()
		cm.radius = 0.32
		cm.height = 1.75
		cap.mesh = cm
		cap.position.y = 0.9
		root.add_child(cap)

	hero_pivot.add_child(root)
	_hero_instance = root

func _normalize_hero_scale(model: Node3D) -> void:
	var aabb: AABB = _compute_combined_aabb(model)
	if aabb.size.y > 0.01:
		var target_h: float = 1.82
		var scale_factor: float = clampf(target_h / aabb.size.y, 0.005, 50.0)
		model.scale = Vector3.ONE * scale_factor
		var scaled_min_y: float = aabb.position.y * scale_factor
		model.position.y = -scaled_min_y
		model.position.x = -(aabb.position.x + aabb.size.x * 0.5) * scale_factor
		model.position.z = -(aabb.position.z + aabb.size.z * 0.5) * scale_factor

func _compute_combined_aabb(node: Node) -> AABB:
	var has_box: bool = false
	var combined: AABB = AABB()
	var stack: Array[Node] = [node]
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		if cur is VisualInstance3D:
			var vi: VisualInstance3D = cur as VisualInstance3D
			var local_aabb: AABB = vi.get_aabb()
			if local_aabb.size.length() > 0.001:
				if not has_box:
					combined = local_aabb
					has_box = true
				else:
					combined = combined.merge(local_aabb)
		for child in cur.get_children():
			stack.append(child)
	return combined

func _apply_outfit_accent(node: Node) -> void:
	var preset: Dictionary = GameState.OUTFIT_COLORS.get(GameState.selected_outfit, GameState.OUTFIT_COLORS["urban_ops"])
	var accent: Color = preset["accent"]
	var ring: MeshInstance3D = $Stage/GoldRing as MeshInstance3D
	if ring and ring.material_override is StandardMaterial3D:
		var mat: StandardMaterial3D = ring.material_override as StandardMaterial3D
		mat.albedo_color = accent
		mat.emission = accent
	if GameState.selected_character == "diesel_fbx":
		var primary: Color = preset["primary"]
		var stack: Array[Node] = [node]
		while not stack.is_empty():
			var cur: Node = stack.pop_back()
			if cur is MeshInstance3D:
				var mi: MeshInstance3D = cur as MeshInstance3D
				var base_mat: Material = mi.get_active_material(0)
				if base_mat is StandardMaterial3D:
					var dup: StandardMaterial3D = (base_mat as StandardMaterial3D).duplicate() as StandardMaterial3D
					dup.albedo_color = dup.albedo_color.lerp(primary, 0.42)
					mi.material_override = dup
				elif base_mat == null:
					var dmat: StandardMaterial3D = StandardMaterial3D.new()
					dmat.albedo_color = primary
					dmat.roughness = 0.72
					mi.material_override = dmat
			for child in cur.get_children():
				stack.append(child)

func _play_idle_if_available(node: Node) -> void:
	var stack: Array[Node] = [node]
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		if cur is AnimationPlayer:
			var ap: AnimationPlayer = cur as AnimationPlayer
			var anims: PackedStringArray = ap.get_animation_list()
			if anims.size() > 0:
				ap.play(anims[0])
				return
		for child in cur.get_children():
			stack.append(child)

func _unhandled_input(event: InputEvent) -> void:
	if _rooms_panel.visible or _settings_panel.visible:
		return
	if event is InputEventMouseButton:
		var mb: InputEventMouseButton = event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			_dragging = mb.pressed
			_last_drag_x = mb.position.x
	elif event is InputEventMouseMotion and _dragging:
		var mm: InputEventMouseMotion = event as InputEventMouseMotion
		var dx: float = mm.position.x - _last_drag_x
		_last_drag_x = mm.position.x
		hero_pivot.rotate_y(dx * 0.011)
	elif event is InputEventScreenDrag:
		var sd: InputEventScreenDrag = event as InputEventScreenDrag
		hero_pivot.rotate_y(sd.relative.x * 0.012)

func _process(delta: float) -> void:
	if not _dragging:
		hero_pivot.rotate_y(delta * 0.14)

func _panel_style(bg: Color, border: Color) -> StyleBoxFlat:
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_content_margin_all(12)
	return sb

func _build_lobby_ui() -> void:
	var root: Control = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui_layer.add_child(root)

	# --- TOP-LEFT PROFILE CARD ---
	var prof_panel: PanelContainer = PanelContainer.new()
	prof_panel.position = Vector2(20, 18)
	prof_panel.custom_minimum_size = Vector2(290, 68)
	prof_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.05, 0.07, 0.10, 0.88), Color(0.96, 0.74, 0.16, 0.8)))
	root.add_child(prof_panel)

	var pv: VBoxContainer = VBoxContainer.new()
	prof_panel.add_child(pv)
	var rank: Dictionary = GameState.get_rank_info()
	_profile_name_lbl = Label.new()
	_profile_name_lbl.text = GameState.callsign + "  [" + str(rank["tier_name"]) + " Lv." + str(rank["level"]) + "]"
	_profile_name_lbl.add_theme_font_size_override("font_size", 17)
	_profile_name_lbl.add_theme_color_override("font_color", Color.WHITE)
	pv.add_child(_profile_name_lbl)

	_profile_stats_lbl = Label.new()
	_profile_stats_lbl.text = "Kills: " + str(GameState.total_kills) + "  ·  Best Wave: W" + str(GameState.best_wave) + "  ·  " + GameState.graphics_mode.to_upper()
	_profile_stats_lbl.add_theme_font_size_override("font_size", 13)
	_profile_stats_lbl.add_theme_color_override("font_color", Color(0.96, 0.78, 0.25))
	pv.add_child(_profile_stats_lbl)

	# --- TOP-RIGHT ACTIONS (ROOMS + SETTINGS) ---
	var top_right: HBoxContainer = HBoxContainer.new()
	top_right.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	top_right.offset_left = -330.0
	top_right.offset_right = -20.0
	top_right.offset_top = 18.0
	top_right.offset_bottom = 66.0
	top_right.add_theme_constant_override("separation", 10)
	root.add_child(top_right)

	var btn_rooms: Button = Button.new()
	btn_rooms.text = "ONLINE ROOMS"
	btn_rooms.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn_rooms.add_theme_stylebox_override("normal", _panel_style(Color(0.05, 0.14, 0.12, 0.90), Color(0.20, 0.85, 0.60)))
	btn_rooms.add_theme_color_override("font_color", Color(0.45, 0.98, 0.75))
	btn_rooms.pressed.connect(func() -> void: _toggle_modal("rooms"))
	top_right.add_child(btn_rooms)

	var btn_settings: Button = Button.new()
	btn_settings.text = "SETTINGS"
	btn_settings.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn_settings.add_theme_stylebox_override("normal", _panel_style(Color(0.06, 0.08, 0.12, 0.90), Color(0.75, 0.80, 0.88, 0.6)))
	btn_settings.pressed.connect(func() -> void: _toggle_modal("settings"))
	top_right.add_child(btn_settings)

	# --- RIGHT SIDE: ARMORY BUTTON ---
	var right_col: VBoxContainer = VBoxContainer.new()
	right_col.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	right_col.offset_left = -180.0
	right_col.offset_right = -20.0
	right_col.offset_top = -90.0
	right_col.offset_bottom = 90.0
	right_col.add_theme_constant_override("separation", 10)
	root.add_child(right_col)

	var btn_armory: Button = Button.new()
	btn_armory.text = "ARMORY\nHeroes & Guns"
	btn_armory.custom_minimum_size = Vector2(155, 58)
	btn_armory.add_theme_stylebox_override("normal", _panel_style(Color(0.06, 0.08, 0.12, 0.88), Color(0.96, 0.72, 0.16, 0.75)))
	btn_armory.pressed.connect(func() -> void: _toggle_modal("armory"))
	right_col.add_child(btn_armory)

	var btn_switch_mode: Button = Button.new()
	btn_switch_mode.text = "SWITCH MODE\nZombie / TDM"
	btn_switch_mode.custom_minimum_size = Vector2(155, 58)
	btn_switch_mode.add_theme_stylebox_override("normal", _panel_style(Color(0.06, 0.08, 0.12, 0.88), Color(0.32, 0.74, 0.98, 0.75)))
	btn_switch_mode.pressed.connect(_on_cycle_mode)
	right_col.add_child(btn_switch_mode)

	# --- BOTTOM-LEFT: BGMI MODE CARD + COMBAT TUTORIAL + GIANT GOLDEN START ---
	var bot_left: VBoxContainer = VBoxContainer.new()
	bot_left.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	bot_left.offset_left = 20.0
	bot_left.offset_right = 310.0
	bot_left.offset_top = -255.0
	bot_left.offset_bottom = -20.0
	bot_left.add_theme_constant_override("separation", 8)
	root.add_child(bot_left)

	var mode_card: PanelContainer = PanelContainer.new()
	mode_card.custom_minimum_size = Vector2(280, 96)
	mode_card.add_theme_stylebox_override("panel", _panel_style(Color(0.06, 0.08, 0.12, 0.92), Color(0.95, 0.95, 0.98, 0.45)))
	bot_left.add_child(mode_card)

	var mc_overlay: Control = Control.new()
	mc_overlay.custom_minimum_size = Vector2(256, 72)
	mode_card.add_child(mc_overlay)

	_mode_thumb = TextureRect.new()
	_mode_thumb.set_anchors_preset(Control.PRESET_FULL_RECT)
	_mode_thumb.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_mode_thumb.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_mode_thumb.modulate = Color(1, 1, 1, 0.65)
	mc_overlay.add_child(_mode_thumb)

	_mode_label = Label.new()
	_mode_label.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	_mode_label.offset_left = 8.0
	_mode_label.offset_top = -46.0
	_mode_label.add_theme_font_size_override("font_size", 17)
	_mode_label.add_theme_color_override("font_color", Color.WHITE)
	mc_overlay.add_child(_mode_label)

	var btn_tutorial: Button = Button.new()
	btn_tutorial.text = "COMBAT TUTORIAL  (PRACTICE -> WAVE 1)"
	btn_tutorial.custom_minimum_size = Vector2(0, 44)
	btn_tutorial.add_theme_stylebox_override("normal", _panel_style(Color(0.06, 0.25, 0.20, 0.92), Color(0.20, 0.85, 0.62)))
	btn_tutorial.add_theme_color_override("font_color", Color(0.75, 1.0, 0.90))
	btn_tutorial.pressed.connect(_on_start_tutorial)
	bot_left.add_child(btn_tutorial)

	_start_btn = Button.new()
	_start_btn.text = "START MATCH"
	_start_btn.custom_minimum_size = Vector2(0, 62)
	_start_btn.add_theme_font_size_override("font_size", 24)
	_start_btn.add_theme_stylebox_override("normal", _panel_style(Color(0.98, 0.68, 0.05), Color(1.0, 0.88, 0.40)))
	_start_btn.add_theme_color_override("font_color", Color(0.06, 0.06, 0.08))
	_start_btn.pressed.connect(_on_start_selected)
	bot_left.add_child(_start_btn)

	# --- BOTTOM-RIGHT BRAND WATERMARK ---
	var brand_lbl: Label = Label.new()
	brand_lbl.text = "MOBILE INDIA\nOM GAMES  ·  MADE BY OM BRAHMAN"
	brand_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	brand_lbl.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	brand_lbl.offset_left = -340.0
	brand_lbl.offset_right = -20.0
	brand_lbl.offset_top = -64.0
	brand_lbl.offset_bottom = -16.0
	brand_lbl.add_theme_color_override("font_color", Color(0.98, 0.78, 0.22))
	root.add_child(brand_lbl)

	_build_armory_modal(root)
	_build_rooms_modal(root)
	_build_settings_modal(root)

func _build_armory_modal(parent: Control) -> void:
	_armory_panel = PanelContainer.new()
	_armory_panel.set_anchors_preset(Control.PRESET_CENTER)
	_armory_panel.offset_left = -260.0
	_armory_panel.offset_right = 260.0
	_armory_panel.offset_top = -220.0
	_armory_panel.offset_bottom = 220.0
	_armory_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.05, 0.07, 0.11, 0.96), Color(0.96, 0.72, 0.16)))
	_armory_panel.visible = false
	parent.add_child(_armory_panel)

	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	_armory_panel.add_child(v)

	var title: Label = Label.new()
	title.text = "ARMORY — HEROES, WEAPONS & OUTFITS"
	title.add_theme_font_size_override("font_size", 20)
	title.add_theme_color_override("font_color", Color(0.98, 0.78, 0.20))
	v.add_child(title)

	var c_lbl: Label = Label.new()
	c_lbl.text = "3D Lobby Operative:"
	v.add_child(c_lbl)
	var c_row: HBoxContainer = HBoxContainer.new()
	c_row.add_theme_constant_override("separation", 8)
	for cid in ["soldier_glb", "diesel_fbx"]:
		var b: Button = Button.new()
		b.text = "Spec-Ops Operative" if cid == "soldier_glb" else "Diesel Heavy"
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.pressed.connect(func() -> void:
			GameState.selected_character = cid
			GameState.save_profile()
			_spawn_lobby_character()
		)
		c_row.add_child(b)
	v.add_child(c_row)

	var w_lbl: Label = Label.new()
	w_lbl.text = "Primary Spawn Weapon:"
	v.add_child(w_lbl)
	var w_row: HBoxContainer = HBoxContainer.new()
	w_row.add_theme_constant_override("separation", 8)
	for wid in ["mk_23", "glock_17", "kriss"]:
		var wb: Button = Button.new()
		wb.text = wid.to_upper().replace("_", " ")
		wb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		wb.pressed.connect(func() -> void:
			GameState.primary_weapon = wid
			GameState.save_profile()
		)
		w_row.add_child(wb)
	v.add_child(w_row)

	var o_lbl: Label = Label.new()
	o_lbl.text = "Tactical Outfit Theme:"
	v.add_child(o_lbl)
	var o_row: HBoxContainer = HBoxContainer.new()
	o_row.add_theme_constant_override("separation", 6)
	for oid in GameState.OUTFIT_COLORS.keys():
		var ob: Button = Button.new()
		ob.text = str(GameState.OUTFIT_COLORS[oid]["label"])
		ob.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		ob.pressed.connect(func() -> void:
			GameState.selected_outfit = str(oid)
			GameState.save_profile()
			_spawn_lobby_character()
		)
		o_row.add_child(ob)
	v.add_child(o_row)

	var close_btn: Button = Button.new()
	close_btn.text = "CLOSE ARMORY"
	close_btn.pressed.connect(func() -> void: _armory_panel.visible = false)
	v.add_child(close_btn)

func _build_rooms_modal(parent: Control) -> void:
	_rooms_panel = PanelContainer.new()
	_rooms_panel.set_anchors_preset(Control.PRESET_CENTER)
	_rooms_panel.offset_left = -290.0
	_rooms_panel.offset_right = 290.0
	_rooms_panel.offset_top = -230.0
	_rooms_panel.offset_bottom = 230.0
	_rooms_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.04, 0.08, 0.09, 0.96), Color(0.20, 0.85, 0.62)))
	_rooms_panel.visible = false
	parent.add_child(_rooms_panel)

	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	_rooms_panel.add_child(v)

	var title: Label = Label.new()
	title.text = "ONLINE TDM MULTIPLAYER ROOMS"
	title.add_theme_font_size_override("font_size", 20)
	title.add_theme_color_override("font_color", Color(0.32, 0.96, 0.72))
	v.add_child(title)

	var name_lock: Label = Label.new()
	name_lock.text = "Locked Callsign: " + GameState.callsign + " (synced online)"
	name_lock.add_theme_color_override("font_color", Color(0.98, 0.80, 0.22))
	v.add_child(name_lock)

	_room_code_edit = LineEdit.new()
	_room_code_edit.placeholder_text = "Room Code (e.g. GLOBAL-TDM)"
	_room_code_edit.text = GameState.room_code
	v.add_child(_room_code_edit)

	_ws_url_edit = LineEdit.new()
	_ws_url_edit.placeholder_text = "Cloud WebSocket URL (wss://.../ws/game)"
	_ws_url_edit.text = GameState.server_ws_url
	v.add_child(_ws_url_edit)

	var join_cloud: Button = Button.new()
	join_cloud.text = "JOIN ONLINE CLOUD TDM ROOM"
	join_cloud.custom_minimum_size = Vector2(0, 44)
	join_cloud.add_theme_stylebox_override("normal", _panel_style(Color(0.14, 0.76, 0.48), Color(0.4, 0.96, 0.72)))
	join_cloud.add_theme_color_override("font_color", Color(0.03, 0.08, 0.05))
	join_cloud.pressed.connect(_on_join_cloud_tdm)
	v.add_child(join_cloud)

	var lan_lbl: Label = Label.new()
	lan_lbl.text = "OR Local Wi-Fi / Hotspot LAN TDM:"
	v.add_child(lan_lbl)

	_lan_ip_edit = LineEdit.new()
	_lan_ip_edit.placeholder_text = "Host IP (e.g. 192.168.43.1)"
	_lan_ip_edit.text = GameState.lan_host_ip
	v.add_child(_lan_ip_edit)

	var lan_row: HBoxContainer = HBoxContainer.new()
	lan_row.add_theme_constant_override("separation", 8)
	var b_host: Button = Button.new()
	b_host.text = "HOST LAN TDM"
	b_host.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_host.pressed.connect(_on_host_lan_tdm)
	lan_row.add_child(b_host)
	var b_join: Button = Button.new()
	b_join.text = "JOIN LAN IP"
	b_join.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_join.pressed.connect(_on_join_lan_tdm)
	lan_row.add_child(b_join)
	v.add_child(lan_row)

	_room_status_lbl = Label.new()
	_room_status_lbl.text = ""
	_room_status_lbl.add_theme_color_override("font_color", Color(0.98, 0.76, 0.25))
	v.add_child(_room_status_lbl)

	var close_btn: Button = Button.new()
	close_btn.text = "CLOSE"
	close_btn.pressed.connect(func() -> void: _rooms_panel.visible = false)
	v.add_child(close_btn)

func _build_settings_modal(parent: Control) -> void:
	_settings_panel = PanelContainer.new()
	_settings_panel.set_anchors_preset(Control.PRESET_CENTER)
	_settings_panel.offset_left = -290.0
	_settings_panel.offset_right = 290.0
	_settings_panel.offset_top = -240.0
	_settings_panel.offset_bottom = 240.0
	_settings_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.05, 0.07, 0.11, 0.96), Color(0.96, 0.72, 0.16)))
	_settings_panel.visible = false
	parent.add_child(_settings_panel)

	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	_settings_panel.add_child(v)

	var title: Label = Label.new()
	title.text = "GRAPHICS (ANTI-BLUR) & CONTROLS"
	title.add_theme_font_size_override("font_size", 20)
	title.add_theme_color_override("font_color", Color(0.98, 0.78, 0.20))
	v.add_child(title)

	var g_lbl: Label = Label.new()
	g_lbl.text = "Graphics Quality (Native 100%+ Sharpness — No Blur):"
	v.add_child(g_lbl)

	var g_row: HBoxContainer = HBoxContainer.new()
	g_row.add_theme_constant_override("separation", 6)
	for gm in GameState.GRAPHICS_MODES:
		var gb: Button = Button.new()
		gb.text = gm.to_upper()
		gb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		gb.pressed.connect(func() -> void:
			GameState.graphics_mode = gm
			GameState.save_profile()
			GameState.apply_graphics_mode(get_viewport(), world_env.environment, sun_light)
			_profile_stats_lbl.text = "Kills: " + str(GameState.total_kills) + "  ·  Best Wave: W" + str(GameState.best_wave) + "  ·  " + GameState.graphics_mode.to_upper()
		)
		g_row.add_child(gb)
	v.add_child(g_row)

	var sens_lbl: Label = Label.new()
	sens_lbl.text = "Camera Sensitivity: " + str(snappedf(GameState.camera_sensitivity, 0.05))
	v.add_child(sens_lbl)
	var sens_slider: HSlider = HSlider.new()
	sens_slider.min_value = 0.5
	sens_slider.max_value = 2.8
	sens_slider.step = 0.05
	sens_slider.value = GameState.camera_sensitivity
	sens_slider.value_changed.connect(func(val: float) -> void:
		GameState.camera_sensitivity = val
		sens_lbl.text = "Camera Sensitivity: " + str(snappedf(val, 0.05))
		GameState.save_profile()
	)
	v.add_child(sens_slider)

	var spd_lbl: Label = Label.new()
	spd_lbl.text = "Movement Speed Boost: " + str(snappedf(GameState.move_speed_multiplier, 0.05)) + "x"
	v.add_child(spd_lbl)
	var spd_slider: HSlider = HSlider.new()
	spd_slider.min_value = 0.9
	spd_slider.max_value = 1.75
	spd_slider.step = 0.05
	spd_slider.value = GameState.move_speed_multiplier
	spd_slider.value_changed.connect(func(val: float) -> void:
		GameState.move_speed_multiplier = val
		spd_lbl.text = "Movement Speed Boost: " + str(snappedf(val, 0.05)) + "x"
		GameState.save_profile()
	)
	v.add_child(spd_slider)

	var touch_chk: CheckButton = CheckButton.new()
	touch_chk.text = "Enable Mobile Multi-Touch Controls"
	touch_chk.button_pressed = GameState.touch_controls_enabled
	touch_chk.toggled.connect(func(pressed: bool) -> void:
		GameState.touch_controls_enabled = pressed
		GameState.save_profile()
	)
	v.add_child(touch_chk)

	var btn_rename: Button = Button.new()
	btn_rename.text = "CHANGE LOGIN / CALLSIGN"
	btn_rename.pressed.connect(func() -> void:
		GameState.is_logged_in = false
		GameState.save_profile()
		get_tree().change_scene_to_file("res://data/scenes/login_gate.tscn")
	)
	v.add_child(btn_rename)

	var close_btn: Button = Button.new()
	close_btn.text = "SAVE & CLOSE"
	close_btn.pressed.connect(func() -> void: _settings_panel.visible = false)
	v.add_child(close_btn)

func _toggle_modal(which: String) -> void:
	_armory_panel.visible = (which == "armory") and not _armory_panel.visible
	_rooms_panel.visible = (which == "rooms") and not _rooms_panel.visible
	_settings_panel.visible = (which == "settings") and not _settings_panel.visible

func _on_cycle_mode() -> void:
	GameState.selected_mode = "tdm" if GameState.selected_mode != "tdm" else "zombie"
	_refresh_mode_card()

func _refresh_mode_card() -> void:
	if GameState.selected_mode == "tdm":
		_mode_label.text = "ONLINE TDM WAREHOUSE\nRoom: " + GameState.room_code
		_start_btn.text = "START ONLINE TDM"
		if ResourceLoader.exists("res://data/textures/ui/mode_thumb_tdm.jpg"):
			_mode_thumb.texture = load("res://data/textures/ui/mode_thumb_tdm.jpg") as Texture2D
	else:
		_mode_label.text = "ZOMBIE SURVIVAL\nTDM Map · Monster_001 Boss"
		_start_btn.text = "START ZOMBIE MODE"
		if ResourceLoader.exists("res://data/textures/ui/mode_thumb_zombie.jpg"):
			_mode_thumb.texture = load("res://data/textures/ui/mode_thumb_zombie.jpg") as Texture2D

func _on_start_tutorial() -> void:
	GameState.selected_mode = "tutorial"
	get_tree().change_scene_to_file("res://data/scenes/main.tscn")

func _on_start_selected() -> void:
	if GameState.selected_mode == "tdm":
		_toggle_modal("rooms")
	else:
		GameState.selected_mode = "zombie"
		get_tree().change_scene_to_file("res://data/scenes/main.tscn")

func _on_join_cloud_tdm() -> void:
	GameState.room_code = GameState.sanitize_room_code(_room_code_edit.text)
	GameState.server_ws_url = _ws_url_edit.text.strip_edges()
	GameState.use_lan_mode = false
	GameState.selected_mode = "tdm"
	GameState.save_profile()
	NetManager.connect_cloud_tdm(GameState.server_ws_url, GameState.room_code)
	get_tree().change_scene_to_file("res://data/scenes/main.tscn")

func _on_host_lan_tdm() -> void:
	GameState.use_lan_mode = true
	GameState.selected_mode = "tdm"
	if NetManager.host_lan_tdm(GameState.lan_port):
		get_tree().change_scene_to_file("res://data/scenes/main.tscn")
	else:
		_room_status_lbl.text = "Could not host LAN server on port " + str(GameState.lan_port)

func _on_join_lan_tdm() -> void:
	GameState.lan_host_ip = _lan_ip_edit.text.strip_edges()
	GameState.use_lan_mode = true
	GameState.selected_mode = "tdm"
	GameState.save_profile()
	if NetManager.join_lan_tdm(GameState.lan_host_ip, GameState.lan_port):
		get_tree().change_scene_to_file("res://data/scenes/main.tscn")
	else:
		_room_status_lbl.text = "Could not connect to LAN host " + GameState.lan_host_ip
