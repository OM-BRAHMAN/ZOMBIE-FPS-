extends CanvasLayer

@export var weapon : Node3D
@export var weapon_hud : Node2D
@export var crosshair : Node2D

func _ready() -> void:
	if weapon == null:
		weapon = get_node_or_null("../weapons") as Node3D
	if weapon_hud == null:
		weapon_hud = get_node_or_null("weapon_hud") as Node2D
	if crosshair == null:
		crosshair = get_node_or_null("crosshair") as Node2D

func _process(_delta : float) -> void:
	_weapon_hud()
	_crosshair()

func _weapon_hud() -> void:
	if weapon == null or weapon_hud == null:
		return
	if weapon.arsenal.is_empty():
		return
	
	var vp_size : Vector2 = get_viewport().get_visible_rect().size
	var off : Vector2 = Vector2(180.0, 80.0)
	weapon_hud.position = vp_size - off
	
	var current_weapon = weapon.arsenal.values()[weapon.current]
	weapon_hud.get_node("name").text = str(current_weapon.name)
	weapon_hud.get_node("bullets").text = str(current_weapon.bullets)
	weapon_hud.get_node("ammo").text = str(current_weapon.ammo)
	
	var bullets_label : Label = weapon_hud.get_node("bullets") as Label
	if current_weapon.bullets < int(current_weapon.max_bullets / 4.0):
		bullets_label.add_theme_color_override("font_color", Color("#ff0000"))
	elif current_weapon.bullets < int(current_weapon.max_bullets / 2.0):
		bullets_label.add_theme_color_override("font_color", Color("#dd761b"))
	else:
		bullets_label.add_theme_color_override("font_color", Color("#ffffff"))

func _crosshair() -> void:
	if crosshair == null:
		return
	crosshair.position = get_viewport().get_visible_rect().size * 0.5
