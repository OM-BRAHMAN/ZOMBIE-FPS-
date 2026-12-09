extends Control

# Real-Life Account Login + Confirmed Callsign Gate
# Entered Callsign is persisted in GameState and synced across Offline & Online TDM!

var _step: int = 0 # 0 = Login, 1 = Enter & Confirm Callsign
var _login_panel: PanelContainer
var _name_panel: PanelContainer
var _email_input: LineEdit
var _name_input: LineEdit
var _error_label: Label
var _confirm_preview: Label
var _char_choice_btn: OptionButton

func _ready() -> void:
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	GameState.apply_graphics_mode(get_viewport())
	_build_ui()

func _make_panel_style(border_color: Color = Color(0.96, 0.68, 0.14, 0.7)) -> StyleBoxFlat:
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = Color(0.05, 0.07, 0.10, 0.92)
	sb.border_color = border_color
	sb.set_border_width_all(2)
	sb.set_content_margin_all(24)
	return sb

func _make_button_style(bg: Color, border: Color) -> StyleBoxFlat:
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_content_margin_all(12)
	return sb

func _build_ui() -> void:
	var bg: TextureRect = TextureRect.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	if ResourceLoader.exists("res://data/textures/ui/bgmi_loading_splash.jpg"):
		bg.texture = load("res://data/textures/ui/bgmi_loading_splash.jpg") as Texture2D
	add_child(bg)

	var shade: ColorRect = ColorRect.new()
	shade.color = Color(0.03, 0.04, 0.07, 0.76)
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(shade)

	var center: CenterContainer = CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(center)

	# --- STEP 0: LOGIN PANEL ---
	_login_panel = PanelContainer.new()
	_login_panel.custom_minimum_size = Vector2(520, 360)
	_login_panel.add_theme_stylebox_override("panel", _make_panel_style())
	center.add_child(_login_panel)

	var lv: VBoxContainer = VBoxContainer.new()
	lv.add_theme_constant_override("separation", 14)
	_login_panel.add_child(lv)

	var brand: Label = Label.new()
	brand.text = "OM GAMES  ·  MOBILE INDIA"
	brand.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	brand.add_theme_font_size_override("font_size", 15)
	brand.add_theme_color_override("font_color", Color(0.98, 0.78, 0.18))
	lv.add_child(brand)

	var heading: Label = Label.new()
	heading.text = "OPERATIVE SIGN IN"
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	heading.add_theme_font_size_override("font_size", 32)
	lv.add_child(heading)

	var sub: Label = Label.new()
	sub.text = "Login to save your Callsign, Rank, Outfits & Online TDM identity."
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD
	sub.add_theme_color_override("font_color", Color(0.78, 0.83, 0.90))
	lv.add_child(sub)

	_email_input = LineEdit.new()
	_email_input.placeholder_text = "Enter Email / Player ID (e.g. omgames@gmail.com)"
	_email_input.text = GameState.account_email
	_email_input.custom_minimum_size = Vector2(0, 46)
	lv.add_child(_email_input)

	var btn_account: Button = Button.new()
	btn_account.text = "CONTINUE WITH ACCOUNT LOGIN"
	btn_account.custom_minimum_size = Vector2(0, 50)
	btn_account.add_theme_stylebox_override("normal", _make_button_style(Color(0.96, 0.68, 0.08), Color(1.0, 0.85, 0.3)))
	btn_account.add_theme_color_override("font_color", Color(0.06, 0.07, 0.09))
	btn_account.pressed.connect(_on_account_login)
	lv.add_child(btn_account)

	var btn_guest: Button = Button.new()
	btn_guest.text = "QUICK PLAY AS GUEST OPERATIVE"
	btn_guest.custom_minimum_size = Vector2(0, 46)
	btn_guest.add_theme_stylebox_override("normal", _make_button_style(Color(0.11, 0.15, 0.22), Color(0.4, 0.5, 0.65)))
	btn_guest.pressed.connect(_on_guest_login)
	lv.add_child(btn_guest)

	# --- STEP 1: ENTER & CONFIRM CALLSIGN PANEL ---
	_name_panel = PanelContainer.new()
	_name_panel.custom_minimum_size = Vector2(540, 410)
	_name_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.20, 0.82, 0.56)))
	_name_panel.visible = false
	center.add_child(_name_panel)

	var nv: VBoxContainer = VBoxContainer.new()
	nv.add_theme_constant_override("separation", 12)
	_name_panel.add_child(nv)

	var n_tag: Label = Label.new()
	n_tag.text = "STEP 2 OF 2  ·  ONLINE & OFFLINE IDENTITY"
	n_tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	n_tag.add_theme_font_size_override("font_size", 14)
	n_tag.add_theme_color_override("font_color", Color(0.26, 0.88, 0.62))
	nv.add_child(n_tag)

	var n_head: Label = Label.new()
	n_head.text = "ENTER & CONFIRM YOUR NAME"
	n_head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	n_head.add_theme_font_size_override("font_size", 28)
	nv.add_child(n_head)

	_name_input = LineEdit.new()
	_name_input.placeholder_text = "Enter your Soldier Callsign (max 16 chars)"
	_name_input.text = GameState.callsign
	_name_input.max_length = 16
	_name_input.custom_minimum_size = Vector2(0, 48)
	_name_input.text_changed.connect(_on_name_changed)
	nv.add_child(_name_input)

	var char_row: HBoxContainer = HBoxContainer.new()
	char_row.add_theme_constant_override("separation", 10)
	var char_lbl: Label = Label.new()
	char_lbl.text = "Operative Model:"
	char_row.add_child(char_lbl)
	_char_choice_btn = OptionButton.new()
	_char_choice_btn.add_item("Spec-Ops Soldier (3rd_person_model.glb)", 0)
	_char_choice_btn.add_item("Diesel Heavy (Diesel.fbx)", 1)
	_char_choice_btn.selected = 0 if GameState.selected_character == "soldier_glb" else 1
	_char_choice_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	char_row.add_child(_char_choice_btn)
	nv.add_child(char_row)

	_confirm_preview = Label.new()
	_confirm_preview.text = "Online & Kill Feed Name: " + GameState.callsign
	_confirm_preview.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_confirm_preview.add_theme_color_override("font_color", Color(0.98, 0.80, 0.22))
	nv.add_child(_confirm_preview)

	_error_label = Label.new()
	_error_label.text = ""
	_error_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_error_label.add_theme_color_override("font_color", Color(0.98, 0.35, 0.35))
	nv.add_child(_error_label)

	var btn_confirm: Button = Button.new()
	btn_confirm.text = "CONFIRM NAME & ENTER LOBBY"
	btn_confirm.custom_minimum_size = Vector2(0, 52)
	btn_confirm.add_theme_stylebox_override("normal", _make_button_style(Color(0.16, 0.78, 0.50), Color(0.4, 0.96, 0.70)))
	btn_confirm.add_theme_color_override("font_color", Color(0.03, 0.08, 0.06))
	btn_confirm.pressed.connect(_on_confirm_name)
	nv.add_child(btn_confirm)

func _on_account_login() -> void:
	GameState.account_email = _email_input.text.strip_edges()
	if GameState.account_email == "":
		GameState.account_email = "operative@omgames.in"
	_show_name_step()

func _on_guest_login() -> void:
	GameState.account_email = "guest@omgames.in"
	_show_name_step()

func _show_name_step() -> void:
	_step = 1
	_login_panel.visible = false
	_name_panel.visible = true
	_name_input.grab_focus()

func _on_name_changed(new_text: String) -> void:
	var clean: String = GameState.sanitize_callsign(new_text)
	_confirm_preview.text = "Online & Kill Feed Name: " + clean
	_error_label.text = ""

func _on_confirm_name() -> void:
	var raw: String = _name_input.text.strip_edges()
	if raw.length() < 2:
		_error_label.text = "Please enter at least 2 characters for your Callsign."
		return
	GameState.callsign = GameState.sanitize_callsign(raw)
	GameState.selected_character = "soldier_glb" if _char_choice_btn.selected == 0 else "diesel_fbx"
	GameState.is_logged_in = true
	GameState.save_profile()
	get_tree().change_scene_to_file("res://data/scenes/lobby.tscn")
