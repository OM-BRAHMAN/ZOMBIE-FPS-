extends CanvasLayer

# Complete BGMI Mobile Combat HUD for Godot 4.7:
# - Top-Left: MOBILE INDIA badge + Alive/Kills/Wave OR TDM Red vs Blue Scoreboard
# - Top-Center: Live 360° Compass + Wave Banner + Hinglish Interactive Tutorial + SKIP button
# - Top-Right: Live Tactical Minimap Radar + Animated Slide-In/Fade-Out Kill Feed + Pause/GFX buttons
# - Center: Crosshair + Hit/Headshot Marker + Damage Flash + 5.0s Grenade Fuse Ring + Reload/Medkit bars
# - Bottom: Weapon Strip (MK 23, Glock 17, Kriss, Knife) + HP Bar + Medkit/Grenade status
# - Overlays: Pause/Settings (5-Tier Anti-Blur Graphics Modes, Sensitivity, Speed, Touch Toggle) & Game Over

const MINIMAP_SCRIPT := preload("res://data/scripts/character/minimap_radar.gd")

var arena_ref: Node = null
var player_ref: Node3D = null
var is_tdm_mode: bool = false

# Dynamic HUD Labels & Controls
var _root: Control
var _status_title: Label
var _status_sub: Label
var _compass_label: Label
var _wave_banner: PanelContainer
var _wave_banner_label: Label
var _tutorial_box: PanelContainer
var _tutorial_title: Label
var _tutorial_desc: Label
var _kill_feed_box: VBoxContainer
var _minimap: Control

var _crosshair_box: Control
var _hitmarker_label: Label
var _damage_flash: ColorRect
var _toast_label: Label
var _grenade_panel: PanelContainer
var _grenade_timer_label: Label
var _grenade_bar: ProgressBar
var _action_bar_panel: PanelContainer
var _action_bar_label: Label
var _action_bar: ProgressBar

var _hp_bar: ProgressBar
var _hp_label: Label
var _weapon_name_label: Label
var _ammo_label: Label
var _slot_buttons: Dictionary = {}
var _medkit_label: Label
var _grenade_count_label: Label

var _pause_overlay: ColorRect
var _gfx_buttons: Dictionary = {}
var _touch_check: CheckButton
var _gameover_overlay: ColorRect
var _gameover_stats: Label

var _hitmarker_timer: float = 0.0
var _damage_flash_alpha: float = 0.0
var _toast_timer: float = 0.0
var _wave_banner_timer: float = 0.0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build_ui()

func bind_arena(arena: Node, player: Node3D) -> void:
	arena_ref = arena
	player_ref = player
	if _minimap:
		_minimap.set("player_ref", player_ref)
	if player_ref:
		player_ref.connect("hud_state_changed", _on_hud_state_changed)
		player_ref.connect("hit_confirmed", _on_hit_confirmed)
		player_ref.connect("player_damaged_feedback", _on_player_damaged)
		player_ref.connect("player_died", _on_player_died)
		player_ref.connect("loot_collected_feedback", _on_loot_toast)
		if player_ref.has_method("get_hud_snapshot"):
			_on_hud_state_changed(player_ref.call("get_hud_snapshot"))

func set_tdm_mode(tdm: bool, room_code: String) -> void:
	is_tdm_mode = tdm
	if tdm:
		_status_title.text = "TDM ROOM: " + room_code
		_status_sub.text = "RED 0  -  0 BLUE  |  ONLINE: 1"
	else:
		_status_title.text = "WAVE 1  ·  ZOMBIE SURVIVAL"
		_status_sub.text = "ALIVE: 7  |  KILLS: 0"

func update_wave_info(wave: int, alive_count: int, total_count: int, speed_mult: float, _dmg_mult: float) -> void:
	if is_tdm_mode:
		return
	_status_title.text = "WAVE " + str(wave) + "  ·  ZOMBIE SURVIVAL"
	_status_sub.text = "ALIVE: " + str(alive_count) + "/" + str(total_count) + "  |  SPD: x" + str(snappedf(speed_mult, 0.05))
	if alive_count == total_count:
		_wave_banner_label.text = "WAVE " + str(wave) + " INCOMING!  MONSTER_001 DETECTED"
		_wave_banner.visible = true
		_wave_banner_timer = 3.2

func update_tdm_score(red_score: int, blue_score: int, online_count: int) -> void:
	if not is_tdm_mode:
		return
	_status_sub.text = "RED " + str(red_score) + "  -  " + str(blue_score) + " BLUE  |  ONLINE: " + str(online_count)

func update_tutorial_banner(active: bool, _step_idx: int, title: String, instruction: String) -> void:
	if active:
		_tutorial_title.text = title
		_tutorial_desc.text = instruction
		_tutorial_box.visible = true
	else:
		_tutorial_box.visible = false
		if title != "":
			_wave_banner_label.text = title + " — " + instruction
			_wave_banner.visible = true
			_wave_banner_timer = 3.2

func push_kill_feed(killer: String, victim: String, weapon_label: String, headshot: bool) -> void:
	var panel: PanelContainer = PanelContainer.new()
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = Color(0.06, 0.09, 0.14, 0.84)
	sb.border_color = Color(0.98, 0.78, 0.12, 0.90) if headshot else Color(0.92, 0.32, 0.25, 0.72)
	sb.set_border_width_all(1)
	sb.border_width_left = 3
	sb.set_corner_radius_all(4)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 4
	sb.content_margin_bottom = 4
	panel.add_theme_stylebox_override("panel", sb)

	var lbl: Label = Label.new()
	var hs_tag: String = " [HEADSHOT]" if headshot else ""
	lbl.text = killer + "  [" + weapon_label + "]  " + victim + hs_tag
	lbl.add_theme_font_size_override("font_size", 13)
	lbl.add_theme_color_override("font_color", Color(1.0, 0.86, 0.24) if headshot else Color(0.94, 0.96, 1.0))
	panel.add_child(lbl)

	_kill_feed_box.add_child(panel)
	if _kill_feed_box.get_child_count() > 5:
		_kill_feed_box.get_child(0).queue_free()

	# Smooth slide-in & auto fade-out animation
	panel.modulate.a = 0.0
	var tw: Tween = panel.create_tween()
	tw.tween_property(panel, "modulate:a", 1.0, 0.18)
	tw.tween_interval(3.6)
	tw.tween_property(panel, "modulate:a", 0.0, 0.45)
	tw.tween_callback(panel.queue_free)

func _input(event: InputEvent) -> void:
	if event.is_action_pressed("key_pause") and not _gameover_overlay.visible:
		_toggle_pause()

func _toggle_pause() -> void:
	var will_pause: bool = not _pause_overlay.visible
	_pause_overlay.visible = will_pause
	get_tree().paused = will_pause
	if player_ref:
		player_ref.set("paused", will_pause)
	if will_pause:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif not GameState.touch_controls_enabled:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _on_hud_state_changed(st: Dictionary) -> void:
	var hp_val: int = int(st.get("hp", 100))
	var hp_max: int = int(st.get("max_hp", 100))
	_hp_bar.max_value = hp_max
	_hp_bar.value = hp_val
	_hp_label.text = "HP " + str(hp_val) + " / " + str(hp_max)

	var wid: String = str(st.get("weapon_id", "kriss"))
	_weapon_name_label.text = str(st.get("weapon_name", "KRISS VECTOR"))
	if wid == "knife":
		_ammo_label.text = "MELEE ∞"
	else:
		_ammo_label.text = str(st.get("mag", 0)) + " / " + str(st.get("reserve", 0))

	_medkit_label.text = "MEDKIT [Q]: " + str(st.get("medkits", 0))
	_grenade_count_label.text = "V40 [G]: " + str(st.get("grenades", 0))

	# Highlight active weapon slot
	for k in _slot_buttons.keys():
		var btn: Button = _slot_buttons[k] as Button
		btn.modulate = Color(1.0, 0.84, 0.25) if k == wid else Color(0.75, 0.80, 0.88)

	# 360° Tactical Compass
	var yaw: float = float(st.get("yaw_deg", 0.0))
	var card: String = _cardinal_from_deg(yaw)
	_compass_label.text = "W  ·  " + card + "  " + str(int(round(yaw))) + "°  ·  E"

	# 5.0-second live V40 Mini Grenade Countdown Ring
	var cooking: bool = bool(st.get("grenade_cooking", false))
	_grenade_panel.visible = cooking
	if cooking:
		var fuse: float = float(st.get("grenade_fuse", 5.0))
		var fmax: float = float(st.get("grenade_fuse_max", 5.0))
		_grenade_timer_label.text = "V40 GRENADE  " + str(snappedf(fuse, 0.1)) + "s  (FIRE TO THROW)"
		_grenade_timer_label.add_theme_color_override("font_color", Color(1.0, 0.24, 0.20) if fuse <= 1.5 else Color(1.0, 0.82, 0.16))
		_grenade_bar.max_value = fmax
		_grenade_bar.value = fuse

	# Auto-Reload / Medkit Progress Bar
	var reloading: bool = bool(st.get("reloading", false))
	var healing: bool = bool(st.get("healing", false))
	if healing:
		_action_bar_panel.visible = true
		_action_bar_label.text = "APPLYING MEDKIT..."
		_action_bar.value = float(st.get("heal_progress", 0.0)) * 100.0
	elif reloading:
		_action_bar_panel.visible = true
		_action_bar_label.text = "RELOADING " + str(st.get("weapon_name", "")) + "..."
		_action_bar.value = float(st.get("reload_progress", 0.0)) * 100.0
	else:
		_action_bar_panel.visible = false

func _cardinal_from_deg(deg: float) -> String:
	var dirs: Array[String] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
	var idx: int = int(floor((deg + 22.5) / 45.0)) % 8
	return dirs[idx]

func _on_hit_confirmed(is_headshot: bool, is_kill: bool) -> void:
	_hitmarker_timer = 0.22
	_hitmarker_label.visible = true
	if is_headshot:
		_hitmarker_label.text = "✦ HEADSHOT ✦" if is_kill else "✕ HEAD"
		_hitmarker_label.add_theme_color_override("font_color", Color(1.0, 0.84, 0.12))
	else:
		_hitmarker_label.text = "✕ KILL" if is_kill else "✕"
		_hitmarker_label.add_theme_color_override("font_color", Color(1.0, 0.35, 0.28) if is_kill else Color(1.0, 1.0, 1.0))

func _on_player_damaged(_new_hp: int, attacker: String) -> void:
	_damage_flash_alpha = 0.55
	_on_loot_toast("HIT BY " + attacker.to_upper() + "!")

func _on_loot_toast(msg: String) -> void:
	_toast_label.text = msg
	_toast_label.visible = true
	_toast_timer = 2.0

func _on_player_died(kills: int, headshots: int, wave: int) -> void:
	_gameover_stats.text = "OPERATIVE: " + GameState.callsign + "\nWAVE REACHED: " + str(wave) + "   |   KILLS: " + str(kills) + "   |   HEADSHOTS: " + str(headshots)
	_gameover_overlay.visible = true
	get_tree().paused = true

func _process(delta: float) -> void:
	if _hitmarker_timer > 0.0:
		_hitmarker_timer -= delta
		if _hitmarker_timer <= 0.0:
			_hitmarker_label.visible = false
	if _damage_flash_alpha > 0.0:
		_damage_flash_alpha = maxf(0.0, _damage_flash_alpha - delta * 1.4)
		_damage_flash.color = Color(0.85, 0.08, 0.08, _damage_flash_alpha)
	if _toast_timer > 0.0:
		_toast_timer -= delta
		if _toast_timer <= 0.0:
			_toast_label.visible = false
	if _wave_banner_timer > 0.0:
		_wave_banner_timer -= delta
		if _wave_banner_timer <= 0.0:
			_wave_banner.visible = false

func _make_panel_style(bg: Color, border: Color) -> StyleBoxFlat:
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(6)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	return sb

func _build_ui() -> void:
	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)

	# Fullscreen Red Damage Flash Vignette
	_damage_flash = ColorRect.new()
	_damage_flash.set_anchors_preset(Control.PRESET_FULL_RECT)
	_damage_flash.color = Color(0.85, 0.08, 0.08, 0.0)
	_damage_flash.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_damage_flash)

	# TOP-LEFT: Status / Scoreboard Panel
	var tl_panel: PanelContainer = PanelContainer.new()
	tl_panel.position = Vector2(14.0, 12.0)
	tl_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.08, 0.13, 0.80), Color(0.96, 0.65, 0.12, 0.72)))
	var tl_vb: VBoxContainer = VBoxContainer.new()
	tl_panel.add_child(tl_vb)

	var brand_lbl: Label = Label.new()
	brand_lbl.text = "MOBILE INDIA  ·  " + GameState.callsign
	brand_lbl.add_theme_font_size_override("font_size", 12)
	brand_lbl.add_theme_color_override("font_color", Color(0.98, 0.76, 0.16))
	tl_vb.add_child(brand_lbl)

	_status_title = Label.new()
	_status_title.text = "WAVE 1  ·  ZOMBIE SURVIVAL"
	_status_title.add_theme_font_size_override("font_size", 15)
	_status_title.add_theme_color_override("font_color", Color(0.96, 0.98, 1.0))
	tl_vb.add_child(_status_title)

	_status_sub = Label.new()
	_status_sub.text = "ALIVE: 7  |  KILLS: 0"
	_status_sub.add_theme_font_size_override("font_size", 13)
	_status_sub.add_theme_color_override("font_color", Color(0.74, 0.84, 0.94))
	tl_vb.add_child(_status_sub)
	_root.add_child(tl_panel)

	# TOP-CENTER: 360° Compass + Wave Banner + Interactive Tutorial
	var tc_vb: VBoxContainer = VBoxContainer.new()
	tc_vb.set_anchors_preset(Control.PRESET_CENTER_TOP)
	tc_vb.position = Vector2(-240.0, 10.0)
	tc_vb.custom_minimum_size = Vector2(480.0, 140.0)
	tc_vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(tc_vb)

	var comp_panel: PanelContainer = PanelContainer.new()
	comp_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.08, 0.13, 0.74), Color(0.45, 0.58, 0.74, 0.55)))
	_compass_label = Label.new()
	_compass_label.text = "W  ·  N  0°  ·  E"
	_compass_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_compass_label.add_theme_font_size_override("font_size", 14)
	comp_panel.add_child(_compass_label)
	tc_vb.add_child(comp_panel)

	_wave_banner = PanelContainer.new()
	_wave_banner.visible = false
	_wave_banner.add_theme_stylebox_override("panel", _make_panel_style(Color(0.55, 0.10, 0.08, 0.88), Color(0.98, 0.76, 0.16, 0.95)))
	_wave_banner_label = Label.new()
	_wave_banner_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_wave_banner_label.add_theme_font_size_override("font_size", 16)
	_wave_banner_label.add_theme_color_override("font_color", Color(1.0, 0.92, 0.45))
	_wave_banner.add_child(_wave_banner_label)
	tc_vb.add_child(_wave_banner)

	_tutorial_box = PanelContainer.new()
	_tutorial_box.visible = false
	_tutorial_box.add_theme_stylebox_override("panel", _make_panel_style(Color(0.08, 0.12, 0.20, 0.92), Color(0.98, 0.76, 0.14, 0.95)))
	var tut_hb: HBoxContainer = HBoxContainer.new()
	_tutorial_box.add_child(tut_hb)
	var tut_text_vb: VBoxContainer = VBoxContainer.new()
	tut_text_vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tut_hb.add_child(tut_text_vb)
	_tutorial_title = Label.new()
	_tutorial_title.add_theme_font_size_override("font_size", 14)
	_tutorial_title.add_theme_color_override("font_color", Color(0.98, 0.80, 0.16))
	tut_text_vb.add_child(_tutorial_title)
	_tutorial_desc = Label.new()
	_tutorial_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_tutorial_desc.add_theme_font_size_override("font_size", 13)
	tut_text_vb.add_child(_tutorial_desc)
	var skip_btn: Button = Button.new()
	skip_btn.text = "SKIP"
	skip_btn.custom_minimum_size = Vector2(72.0, 34.0)
	skip_btn.pressed.connect(func() -> void:
		if arena_ref and arena_ref.has_method("skip_tutorial"):
			arena_ref.call("skip_tutorial")
	)
	tut_hb.add_child(skip_btn)
	tc_vb.add_child(_tutorial_box)

	# TOP-RIGHT: Tactical Minimap Radar + Pause Button + Animated Kill Feed
	var tr_vb: VBoxContainer = VBoxContainer.new()
	tr_vb.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	tr_vb.position = Vector2(-170.0, 12.0)
	tr_vb.custom_minimum_size = Vector2(156.0, 300.0)
	tr_vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(tr_vb)

	var top_btns: HBoxContainer = HBoxContainer.new()
	top_btns.alignment = BoxContainer.ALIGNMENT_END
	var pause_btn: Button = Button.new()
	pause_btn.text = "|| PAUSE / GFX"
	pause_btn.custom_minimum_size = Vector2(146.0, 32.0)
	pause_btn.pressed.connect(_toggle_pause)
	top_btns.add_child(pause_btn)
	tr_vb.add_child(top_btns)

	_minimap = MINIMAP_SCRIPT.new() as Control
	tr_vb.add_child(_minimap)

	_kill_feed_box = VBoxContainer.new()
	_kill_feed_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_kill_feed_box.add_theme_constant_override("separation", 4)
	tr_vb.add_child(_kill_feed_box)

	# CENTER: Crosshair + Hitmarker + Toast + 5s Grenade Timer + Action Bar
	_crosshair_box = Control.new()
	_crosshair_box.set_anchors_preset(Control.PRESET_CENTER)
	_crosshair_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_crosshair_box)

	for seg in [
		Rect2(-12.0, -1.0, 8.0, 2.0),
		Rect2(4.0, -1.0, 8.0, 2.0),
		Rect2(-1.0, -12.0, 2.0, 8.0),
		Rect2(-1.0, 4.0, 2.0, 8.0),
	]:
		var bar: ColorRect = ColorRect.new()
		bar.position = seg.position
		bar.size = seg.size
		bar.color = Color(0.98, 0.98, 0.98, 0.92)
		bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_crosshair_box.add_child(bar)

	_hitmarker_label = Label.new()
	_hitmarker_label.position = Vector2(-65.0, -44.0)
	_hitmarker_label.custom_minimum_size = Vector2(130.0, 26.0)
	_hitmarker_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hitmarker_label.add_theme_font_size_override("font_size", 16)
	_hitmarker_label.visible = false
	_crosshair_box.add_child(_hitmarker_label)

	_toast_label = Label.new()
	_toast_label.position = Vector2(-180.0, 32.0)
	_toast_label.custom_minimum_size = Vector2(360.0, 28.0)
	_toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_toast_label.add_theme_font_size_override("font_size", 15)
	_toast_label.add_theme_color_override("font_color", Color(0.98, 0.84, 0.22))
	_toast_label.visible = false
	_crosshair_box.add_child(_toast_label)

	_grenade_panel = PanelContainer.new()
	_grenade_panel.visible = false
	_grenade_panel.position = Vector2(-140.0, 66.0)
	_grenade_panel.custom_minimum_size = Vector2(280.0, 56.0)
	_grenade_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.14, 0.05, 0.04, 0.90), Color(1.0, 0.48, 0.12, 0.95)))
	var gvb: VBoxContainer = VBoxContainer.new()
	_grenade_panel.add_child(gvb)
	_grenade_timer_label = Label.new()
	_grenade_timer_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_grenade_timer_label.add_theme_font_size_override("font_size", 14)
	gvb.add_child(_grenade_timer_label)
	_grenade_bar = ProgressBar.new()
	_grenade_bar.show_percentage = false
	_grenade_bar.custom_minimum_size = Vector2(250.0, 12.0)
	gvb.add_child(_grenade_bar)
	_crosshair_box.add_child(_grenade_panel)

	_action_bar_panel = PanelContainer.new()
	_action_bar_panel.visible = false
	_action_bar_panel.position = Vector2(-130.0, 130.0)
	_action_bar_panel.custom_minimum_size = Vector2(260.0, 48.0)
	_action_bar_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.10, 0.16, 0.88), Color(0.24, 0.82, 0.98, 0.90)))
	var avb: VBoxContainer = VBoxContainer.new()
	_action_bar_panel.add_child(avb)
	_action_bar_label = Label.new()
	_action_bar_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_action_bar_label.add_theme_font_size_override("font_size", 13)
	avb.add_child(_action_bar_label)
	_action_bar = ProgressBar.new()
	_action_bar.show_percentage = false
	_action_bar.max_value = 100.0
	_action_bar.custom_minimum_size = Vector2(236.0, 10.0)
	avb.add_child(_action_bar)
	_crosshair_box.add_child(_action_bar_panel)

	# BOTTOM-CENTER: HP Bar + Weapon Strip + Medkit/Grenade Counts
	var bc_panel: PanelContainer = PanelContainer.new()
	bc_panel.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	bc_panel.position = Vector2(-240.0, -118.0)
	bc_panel.custom_minimum_size = Vector2(480.0, 106.0)
	bc_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.08, 0.13, 0.82), Color(0.96, 0.65, 0.12, 0.65)))
	var bc_vb: VBoxContainer = VBoxContainer.new()
	bc_panel.add_child(bc_vb)

	var top_info: HBoxContainer = HBoxContainer.new()
	_weapon_name_label = Label.new()
	_weapon_name_label.text = "KRISS VECTOR"
	_weapon_name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_weapon_name_label.add_theme_font_size_override("font_size", 15)
	_weapon_name_label.add_theme_color_override("font_color", Color(0.98, 0.78, 0.18))
	top_info.add_child(_weapon_name_label)

	_ammo_label = Label.new()
	_ammo_label.text = "30 / 180"
	_ammo_label.add_theme_font_size_override("font_size", 18)
	top_info.add_child(_ammo_label)
	bc_vb.add_child(top_info)

	var slots_hb: HBoxContainer = HBoxContainer.new()
	slots_hb.add_theme_constant_override("separation", 6)
	var slot_defs: Array[Array] = [
		["mk_23", "1 MK23"],
		["glock_17", "2 GLOCK"],
		["kriss", "3 KRISS"],
		["knife", "4 KNIFE"],
	]
	for sd in slot_defs:
		var b: Button = Button.new()
		b.text = str(sd[1])
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size = Vector2(0.0, 28.0)
		var slot_id: String = str(sd[0])
		b.pressed.connect(func() -> void:
			if player_ref and player_ref.has_method("equip_slot"):
				player_ref.call("equip_slot", slot_id)
		)
		slots_hb.add_child(b)
		_slot_buttons[slot_id] = b
	bc_vb.add_child(slots_hb)

	var hp_hb: HBoxContainer = HBoxContainer.new()
	_hp_label = Label.new()
	_hp_label.text = "HP 100 / 100"
	_hp_label.custom_minimum_size = Vector2(105.0, 20.0)
	_hp_label.add_theme_font_size_override("font_size", 13)
	hp_hb.add_child(_hp_label)

	_hp_bar = ProgressBar.new()
	_hp_bar.max_value = 100.0
	_hp_bar.value = 100.0
	_hp_bar.show_percentage = false
	_hp_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_hp_bar.custom_minimum_size = Vector2(0.0, 14.0)
	hp_hb.add_child(_hp_bar)

	_medkit_label = Label.new()
	_medkit_label.text = "MEDKIT [Q]: 2"
	_medkit_label.add_theme_font_size_override("font_size", 12)
	_medkit_label.add_theme_color_override("font_color", Color(0.28, 0.92, 0.56))
	hp_hb.add_child(_medkit_label)

	_grenade_count_label = Label.new()
	_grenade_count_label.text = "V40 [G]: 3"
	_grenade_count_label.add_theme_font_size_override("font_size", 12)
	_grenade_count_label.add_theme_color_override("font_color", Color(0.98, 0.56, 0.16))
	hp_hb.add_child(_grenade_count_label)
	bc_vb.add_child(hp_hb)
	_root.add_child(bc_panel)

	_build_pause_overlay()
	_build_gameover_overlay()

func _build_pause_overlay() -> void:
	_pause_overlay = ColorRect.new()
	_pause_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_pause_overlay.color = Color(0.03, 0.05, 0.09, 0.82)
	_pause_overlay.visible = false
	add_child(_pause_overlay)

	var center: CenterContainer = CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_pause_overlay.add_child(center)

	var card: PanelContainer = PanelContainer.new()
	card.custom_minimum_size = Vector2(460.0, 360.0)
	card.add_theme_stylebox_override("panel", _make_panel_style(Color(0.07, 0.10, 0.16, 0.96), Color(0.96, 0.65, 0.12, 0.90)))
	center.add_child(card)

	var vb: VBoxContainer = VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	card.add_child(vb)

	var title: Label = Label.new()
	title.text = "MOBILE INDIA  ·  PAUSED & SETTINGS"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 18)
	title.add_theme_color_override("font_color", Color(0.98, 0.78, 0.16))
	vb.add_child(title)

	var gfx_lbl: Label = Label.new()
	gfx_lbl.text = "ANTI-BLUR GRAPHICS MODE:"
	gfx_lbl.add_theme_font_size_override("font_size", 13)
	vb.add_child(gfx_lbl)

	var gfx_hb: HBoxContainer = HBoxContainer.new()
	for mode_id in GameState.GRAPHICS_MODES:
		var gb: Button = Button.new()
		gb.text = mode_id.to_upper()
		gb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var mid: String = mode_id
		gb.pressed.connect(func() -> void:
			GameState.graphics_mode = mid
			GameState.save_profile()
			GameState.apply_graphics_mode(get_viewport())
			_refresh_gfx_buttons()
		)
		gfx_hb.add_child(gb)
		_gfx_buttons[mode_id] = gb
	vb.add_child(gfx_hb)
	_refresh_gfx_buttons()

	var sens_lbl: Label = Label.new()
	sens_lbl.text = "CAMERA SENSITIVITY: " + str(snappedf(GameState.camera_sensitivity, 0.05))
	vb.add_child(sens_lbl)
	var sens_slider: HSlider = HSlider.new()
	sens_slider.min_value = 0.4
	sens_slider.max_value = 3.0
	sens_slider.step = 0.05
	sens_slider.value = GameState.camera_sensitivity
	sens_slider.value_changed.connect(func(v: float) -> void:
		GameState.camera_sensitivity = v
		GameState.save_profile()
		sens_lbl.text = "CAMERA SENSITIVITY: " + str(snappedf(v, 0.05))
	)
	vb.add_child(sens_slider)

	var spd_lbl: Label = Label.new()
	spd_lbl.text = "MOVEMENT SPEED BOOST: x" + str(snappedf(GameState.move_speed_multiplier, 0.05))
	vb.add_child(spd_lbl)
	var spd_slider: HSlider = HSlider.new()
	spd_slider.min_value = 0.8
	spd_slider.max_value = 1.8
	spd_slider.step = 0.05
	spd_slider.value = GameState.move_speed_multiplier
	spd_slider.value_changed.connect(func(v: float) -> void:
		GameState.move_speed_multiplier = v
		GameState.save_profile()
		spd_lbl.text = "MOVEMENT SPEED BOOST: x" + str(snappedf(v, 0.05))
	)
	vb.add_child(spd_slider)

	_touch_check = CheckButton.new()
	_touch_check.text = "ANDROID ON-SCREEN TOUCH CONTROLS"
	_touch_check.button_pressed = GameState.touch_controls_enabled
	_touch_check.toggled.connect(func(on: bool) -> void:
		GameState.touch_controls_enabled = on
		GameState.save_profile()
	)
	vb.add_child(_touch_check)

	var btn_row: HBoxContainer = HBoxContainer.new()
	btn_row.add_theme_constant_override("separation", 10)
	var resume_btn: Button = Button.new()
	resume_btn.text = "RESUME MATCH"
	resume_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	resume_btn.custom_minimum_size = Vector2(0.0, 42.0)
	resume_btn.pressed.connect(_toggle_pause)
	btn_row.add_child(resume_btn)

	var lobby_btn: Button = Button.new()
	lobby_btn.text = "RETURN TO LOBBY"
	lobby_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lobby_btn.custom_minimum_size = Vector2(0.0, 42.0)
	lobby_btn.pressed.connect(func() -> void:
		if arena_ref and arena_ref.has_method("return_to_lobby"):
			arena_ref.call("return_to_lobby")
	)
	btn_row.add_child(lobby_btn)
	vb.add_child(btn_row)

func _refresh_gfx_buttons() -> void:
	for k in _gfx_buttons.keys():
		var b: Button = _gfx_buttons[k] as Button
		b.modulate = Color(1.0, 0.84, 0.22) if k == GameState.graphics_mode else Color(0.76, 0.80, 0.86)

func _build_gameover_overlay() -> void:
	_gameover_overlay = ColorRect.new()
	_gameover_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_gameover_overlay.color = Color(0.10, 0.02, 0.03, 0.86)
	_gameover_overlay.visible = false
	add_child(_gameover_overlay)

	var center: CenterContainer = CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_gameover_overlay.add_child(center)

	var card: PanelContainer = PanelContainer.new()
	card.custom_minimum_size = Vector2(440.0, 240.0)
	card.add_theme_stylebox_override("panel", _make_panel_style(Color(0.08, 0.06, 0.09, 0.96), Color(0.96, 0.28, 0.24, 0.92)))
	center.add_child(card)

	var vb: VBoxContainer = VBoxContainer.new()
	vb.add_theme_constant_override("separation", 14)
	card.add_child(vb)

	var t: Label = Label.new()
	t.text = "ELIMINATED  ·  MATCH OVER"
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.add_theme_font_size_override("font_size", 22)
	t.add_theme_color_override("font_color", Color(1.0, 0.35, 0.30))
	vb.add_child(t)

	_gameover_stats = Label.new()
	_gameover_stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_gameover_stats.add_theme_font_size_override("font_size", 15)
	vb.add_child(_gameover_stats)

	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	var retry_btn: Button = Button.new()
	retry_btn.text = "PLAY AGAIN"
	retry_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	retry_btn.custom_minimum_size = Vector2(0.0, 44.0)
	retry_btn.pressed.connect(func() -> void:
		if arena_ref and arena_ref.has_method("restart_match"):
			arena_ref.call("restart_match")
	)
	row.add_child(retry_btn)

	var lobby_btn: Button = Button.new()
	lobby_btn.text = "BACK TO LOBBY"
	lobby_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lobby_btn.custom_minimum_size = Vector2(0.0, 44.0)
	lobby_btn.pressed.connect(func() -> void:
		if arena_ref and arena_ref.has_method("return_to_lobby"):
			arena_ref.call("return_to_lobby")
	)
	row.add_child(lobby_btn)
	vb.add_child(row)
