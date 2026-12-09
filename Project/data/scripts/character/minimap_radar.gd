extends Control

# Live Tactical TDM Warehouse Minimap Radar (Custom _draw() for crisp 60fps Android rendering)
var player_ref: Node3D = null
var _redraw_accum: float = 0.0

func _ready() -> void:
	custom_minimum_size = Vector2(146.0, 146.0)
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func _process(delta: float) -> void:
	_redraw_accum += delta
	if _redraw_accum >= 0.06:
		_redraw_accum = 0.0
		queue_redraw()

func _world_to_radar(world_pos: Vector3) -> Vector2:
	# Map arena X in [-34..34], Z in [-42..42] onto radar rect
	var nx: float = clampf((world_pos.x + 34.0) / 68.0, 0.05, 0.95)
	var nz: float = clampf((world_pos.z + 42.0) / 84.0, 0.05, 0.95)
	return Vector2(nx * size.x, nz * size.y)

func _draw() -> void:
	var rect: Rect2 = Rect2(Vector2.ZERO, size)
	# Dark tactical slate radar background
	draw_rect(rect, Color(0.05, 0.08, 0.13, 0.84), true)
	draw_rect(rect, Color(0.96, 0.65, 0.12, 0.72), false, 2.0)

	# Subtle tactical grid lines
	var grid_col: Color = Color(0.35, 0.50, 0.65, 0.22)
	for i in range(1, 4):
		var gx: float = size.x * (float(i) / 4.0)
		var gy: float = size.y * (float(i) / 4.0)
		draw_line(Vector2(gx, 0.0), Vector2(gx, size.y), grid_col, 1.0)
		draw_line(Vector2(0.0, gy), Vector2(size.x, gy), grid_col, 1.0)

	# Center brick stronghold outline on radar
	var c_tl: Vector2 = _world_to_radar(Vector3(-8.0, 0.0, -6.0))
	var c_br: Vector2 = _world_to_radar(Vector3(8.0, 0.0, 6.0))
	draw_rect(Rect2(c_tl, c_br - c_tl), Color(0.75, 0.58, 0.35, 0.35), true)
	draw_rect(Rect2(c_tl, c_br - c_tl), Color(0.92, 0.75, 0.45, 0.55), false, 1.0)

	# Explosive Barrels (amber squares)
	for b in get_tree().get_nodes_in_group("barrels"):
		if b is Node3D and is_instance_valid(b):
			var bp: Vector2 = _world_to_radar((b as Node3D).global_position)
			draw_rect(Rect2(bp - Vector2(2.5, 2.5), Vector2(5.0, 5.0)), Color(0.98, 0.55, 0.12, 0.92), true)

	# Zombies (red circles, larger gold-rimmed dot for Monster_001 Boss)
	for z in get_tree().get_nodes_in_group("zombies"):
		if z is Node3D and is_instance_valid(z):
			var zp: Vector2 = _world_to_radar((z as Node3D).global_position)
			var is_boss: bool = str(z.get("archetype")) == "boss"
			if is_boss:
				draw_circle(zp, 4.8, Color(1.0, 0.18, 0.14, 1.0))
				draw_arc(zp, 5.5, 0.0, TAU, 16, Color(1.0, 0.84, 0.16, 1.0), 1.5)
			else:
				draw_circle(zp, 3.0, Color(0.96, 0.28, 0.24, 0.95))

	# Online Remote TDM Players (Red/Blue dots)
	for rp in get_tree().get_nodes_in_group("remote_players"):
		if rp is Node3D and is_instance_valid(rp) and (rp as Node3D).visible:
			var rpos: Vector2 = _world_to_radar((rp as Node3D).global_position)
			var rteam: String = str(rp.get("team"))
			var col: Color = Color(1.0, 0.32, 0.32, 1.0) if rteam == "red" else Color(0.24, 0.72, 1.0, 1.0)
			draw_circle(rpos, 3.8, col)

	# Local Player directional arrow
	if player_ref != null and is_instance_valid(player_ref):
		var pp: Vector2 = _world_to_radar(player_ref.global_position)
		var heading: float = -player_ref.rotation.y
		var fwd: Vector2 = Vector2(sin(heading), -cos(heading))
		var right: Vector2 = Vector2(cos(heading), sin(heading))
		var pts: PackedVector2Array = PackedVector2Array([
			pp + fwd * 7.5,
			pp - fwd * 5.0 + right * 4.8,
			pp - fwd * 5.0 - right * 4.8,
		])
		draw_colored_polygon(pts, Color(0.22, 0.96, 0.52, 1.0))
