extends Node

# Persistent Career Profile, Graphics Modes (Anti-Blur), and Global Settings Autoload
const PROFILE_PATH: String = "user://mobile_india_profile.cfg"

signal profile_changed()
signal graphics_changed(mode_id: String)

var callsign: String = "OM BRAHMAN"
var account_email: String = ""
var is_logged_in: bool = false
var tutorial_completed: bool = false

# Active launch configuration: "zombie" | "tdm" | "tutorial"
var selected_mode: String = "zombie"
var selected_character: String = "soldier_glb" # "soldier_glb" | "diesel_fbx"
var selected_outfit: String = "urban_ops" # "urban_ops" | "desert_ghost" | "crimson_viper" | "cyber_gold"
var primary_weapon: String = "kriss" # "mk_23" | "glock_17" | "kriss"

# 5-Tier Anti-Blur Graphics Modes: "low" | "normal" | "max" | "ultra" | "advanced"
var graphics_mode: String = "max"
var camera_sensitivity: float = 1.25
var move_speed_multiplier: float = 1.25
var sfx_volume: float = 0.85
var music_volume: float = 0.55
var touch_controls_enabled: bool = false

# Online Multiplayer settings
var room_code: String = "GLOBAL-TDM"
var server_ws_url: String = "wss://ais-pre-7ztwaotfgbwa44wipj3pyf-670827780456.asia-east1.run.app/ws/game"
var lan_host_ip: String = "127.0.0.1"
var lan_port: int = 7777
var use_lan_mode: bool = false

# Career Stats
var total_kills: int = 0
var total_headshots: int = 0
var best_wave: int = 1
var matches_played: int = 0

const OUTFIT_COLORS: Dictionary = {
	"urban_ops": {"label": "Urban Ops", "primary": Color(0.20, 0.25, 0.32), "accent": Color(0.96, 0.62, 0.04)},
	"desert_ghost": {"label": "Desert Ghost", "primary": Color(0.55, 0.48, 0.35), "accent": Color(0.98, 0.80, 0.08)},
	"crimson_viper": {"label": "Crimson Viper", "primary": Color(0.28, 0.12, 0.14), "accent": Color(0.94, 0.27, 0.27)},
	"cyber_gold": {"label": "Cyber Gold", "primary": Color(0.14, 0.16, 0.22), "accent": Color(0.22, 0.74, 0.97)},
}

const GRAPHICS_MODES: Array[String] = ["low", "normal", "max", "ultra", "advanced"]

func _ready() -> void:
	touch_controls_enabled = DisplayServer.is_touchscreen_available() or OS.has_feature("mobile")
	load_profile()
	apply_audio_volumes()

func sanitize_callsign(raw: String) -> String:
	var cleaned: String = ""
	for i in range(raw.length()):
		var ch: String = raw.substr(i, 1)
		var code: int = ch.unicode_at(0)
		var is_alnum: bool = (code >= 48 and code <= 57) or (code >= 65 and code <= 90) or (code >= 97 and code <= 122)
		if is_alnum or ch == " " or ch == "_" or ch == "-":
			cleaned += ch
	cleaned = cleaned.strip_edges().substr(0, 16)
	return cleaned if cleaned.length() > 0 else "OM BRAHMAN"

func sanitize_room_code(raw: String) -> String:
	var up: String = raw.to_upper()
	var cleaned: String = ""
	for i in range(up.length()):
		var ch: String = up.substr(i, 1)
		var code: int = ch.unicode_at(0)
		var is_alnum: bool = (code >= 48 and code <= 57) or (code >= 65 and code <= 90)
		if is_alnum or ch == "-":
			cleaned += ch
	cleaned = cleaned.substr(0, 12)
	return cleaned if cleaned.length() >= 3 else "GLOBAL-TDM"

func get_rank_info() -> Dictionary:
	var xp: int = total_kills * 25 + total_headshots * 15 + best_wave * 60 + matches_played * 40
	var level: int = maxi(1, int(floor(xp / 180.0)) + 1)
	var progress: float = clampf(fmod(float(xp), 180.0) / 180.0, 0.08, 1.0)
	var tier_name: String = "BRONZE"
	var tier_color: Color = Color(0.80, 0.50, 0.25)
	if level >= 35:
		tier_name = "CONQUEROR"
		tier_color = Color(0.98, 0.80, 0.08)
	elif level >= 25:
		tier_name = "ACE"
		tier_color = Color(0.96, 0.28, 0.35)
	elif level >= 18:
		tier_name = "CROWN"
		tier_color = Color(0.75, 0.45, 0.98)
	elif level >= 12:
		tier_name = "DIAMOND"
		tier_color = Color(0.22, 0.74, 0.97)
	elif level >= 7:
		tier_name = "PLATINUM"
		tier_color = Color(0.32, 0.86, 0.72)
	elif level >= 4:
		tier_name = "GOLD"
		tier_color = Color(0.96, 0.72, 0.14)
	elif level >= 2:
		tier_name = "SILVER"
		tier_color = Color(0.78, 0.83, 0.88)
	return {
		"level": level,
		"progress": progress,
		"tier_name": tier_name,
		"tier_color": tier_color,
	}

func record_match_result(kills_added: int, headshots_added: int, wave_reached: int) -> void:
	total_kills += maxi(0, kills_added)
	total_headshots += maxi(0, headshots_added)
	best_wave = maxi(best_wave, wave_reached)
	matches_played += 1
	save_profile()
	profile_changed.emit()

func apply_audio_volumes() -> void:
	var master_idx: int = AudioServer.get_bus_index("Master")
	if master_idx >= 0:
		AudioServer.set_bus_volume_db(master_idx, linear_to_db(clampf(sfx_volume, 0.0001, 1.0)))

func apply_graphics_mode(viewport: Viewport, env: Environment = null, sun: DirectionalLight3D = null) -> void:
	if not viewport:
		return
	# Anti-blur guarantee: ALWAYS keep 3D render scale >= 1.0 on all 5 tiers!
	viewport.scaling_3d_scale = 1.0
	match graphics_mode:
		"low":
			viewport.msaa_3d = Viewport.MSAA_DISABLED
			if sun:
				sun.shadow_enabled = false
			if env:
				env.glow_enabled = false
				env.fog_enabled = false
		"normal":
			viewport.msaa_3d = Viewport.MSAA_2X
			if sun:
				sun.shadow_enabled = true
				sun.shadow_blur = 0.8
			if env:
				env.glow_enabled = false
				env.fog_enabled = true
				env.fog_density = 0.004
		"max":
			viewport.msaa_3d = Viewport.MSAA_2X
			if sun:
				sun.shadow_enabled = true
				sun.shadow_blur = 1.2
			if env:
				env.glow_enabled = true
				env.glow_intensity = 0.45
				env.fog_enabled = true
				env.fog_density = 0.005
		"ultra":
			viewport.msaa_3d = Viewport.MSAA_4X
			if sun:
				sun.shadow_enabled = true
				sun.shadow_blur = 1.5
			if env:
				env.glow_enabled = true
				env.glow_intensity = 0.65
				env.fog_enabled = true
				env.fog_density = 0.005
		"advanced":
			viewport.scaling_3d_scale = 1.15
			viewport.msaa_3d = Viewport.MSAA_4X
			if sun:
				sun.shadow_enabled = true
				sun.shadow_blur = 1.8
			if env:
				env.glow_enabled = true
				env.glow_intensity = 0.80
				env.fog_enabled = true
				env.fog_density = 0.0045
	graphics_changed.emit(graphics_mode)

func save_profile() -> void:
	var cfg: ConfigFile = ConfigFile.new()
	cfg.set_value("account", "callsign", callsign)
	cfg.set_value("account", "email", account_email)
	cfg.set_value("account", "logged_in", is_logged_in)
	cfg.set_value("account", "tutorial_completed", tutorial_completed)
	cfg.set_value("loadout", "character", selected_character)
	cfg.set_value("loadout", "outfit", selected_outfit)
	cfg.set_value("loadout", "weapon", primary_weapon)
	cfg.set_value("settings", "graphics_mode", graphics_mode)
	cfg.set_value("settings", "camera_sensitivity", camera_sensitivity)
	cfg.set_value("settings", "move_speed_multiplier", move_speed_multiplier)
	cfg.set_value("settings", "sfx_volume", sfx_volume)
	cfg.set_value("settings", "music_volume", music_volume)
	cfg.set_value("settings", "touch_controls", touch_controls_enabled)
	cfg.set_value("network", "room_code", room_code)
	cfg.set_value("network", "server_ws_url", server_ws_url)
	cfg.set_value("network", "lan_host_ip", lan_host_ip)
	cfg.set_value("career", "total_kills", total_kills)
	cfg.set_value("career", "total_headshots", total_headshots)
	cfg.set_value("career", "best_wave", best_wave)
	cfg.set_value("career", "matches_played", matches_played)
	cfg.save(PROFILE_PATH)

func load_profile() -> void:
	var cfg: ConfigFile = ConfigFile.new()
	if cfg.load(PROFILE_PATH) != OK:
		return
	callsign = sanitize_callsign(str(cfg.get_value("account", "callsign", callsign)))
	account_email = str(cfg.get_value("account", "email", ""))
	is_logged_in = bool(cfg.get_value("account", "logged_in", false))
	tutorial_completed = bool(cfg.get_value("account", "tutorial_completed", false))
	selected_character = str(cfg.get_value("loadout", "character", "soldier_glb"))
	selected_outfit = str(cfg.get_value("loadout", "outfit", "urban_ops"))
	primary_weapon = str(cfg.get_value("loadout", "weapon", "kriss"))
	var gm: String = str(cfg.get_value("settings", "graphics_mode", "max"))
	graphics_mode = gm if GRAPHICS_MODES.has(gm) else "max"
	camera_sensitivity = clampf(float(cfg.get_value("settings", "camera_sensitivity", 1.25)), 0.4, 3.0)
	move_speed_multiplier = clampf(float(cfg.get_value("settings", "move_speed_multiplier", 1.25)), 0.8, 1.8)
	sfx_volume = clampf(float(cfg.get_value("settings", "sfx_volume", 0.85)), 0.0, 1.0)
	music_volume = clampf(float(cfg.get_value("settings", "music_volume", 0.55)), 0.0, 1.0)
	touch_controls_enabled = bool(cfg.get_value("settings", "touch_controls", touch_controls_enabled))
	room_code = sanitize_room_code(str(cfg.get_value("network", "room_code", "GLOBAL-TDM")))
	server_ws_url = str(cfg.get_value("network", "server_ws_url", server_ws_url))
	lan_host_ip = str(cfg.get_value("network", "lan_host_ip", "127.0.0.1"))
	total_kills = int(cfg.get_value("career", "total_kills", 0))
	total_headshots = int(cfg.get_value("career", "total_headshots", 0))
	best_wave = maxi(1, int(cfg.get_value("career", "best_wave", 1)))
	matches_played = int(cfg.get_value("career", "matches_played", 0))
