extends Node3D

# Node references (Godot 4 resolves NodePath assignments from .tscn automatically)
@export var character : CharacterBody3D
@export var head : Node3D
@export var neck : Node3D
@export var camera : Camera3D

# Preload weapon class
const WeaponClass = preload("res://data/scripts/weapon/weapon.gd")

# All weapons
var arsenal : Dictionary = {}

# Current weapon index
var current : int = 0

# Dict of inputs
var input : Dictionary = {
	"shoot": 0,
	"reload": 0,
	"zoom": 0,
}

func _ready() -> void:
	top_level = true

	if character == null:
		character = get_parent() as CharacterBody3D
	if head == null:
		head = get_node_or_null("../head") as Node3D
	if neck == null:
		neck = get_node_or_null("../head/neck") as Node3D
	if camera == null:
		camera = get_node_or_null("../head/neck/camera") as Camera3D

	# Class reference:
	# owner, name, firerate, bullets, ammo, max_bullets, damage, reload_speed
	arsenal["mk_23"] = WeaponClass.weapon.new(self, "mk_23", 2.0, 12, 36, 12, 45, 1.2)
	arsenal["glock_17"] = WeaponClass.weapon.new(self, "glock_17", 3.0, 12, 48, 12, 36, 1.2)
	arsenal["kriss"] = WeaponClass.weapon.new(self, "kriss", 6.0, 32, 64, 32, 26, 1.5)

	var weapon_list : Array = arsenal.values()
	for i in range(weapon_list.size()):
		if i == current:
			weapon_list[i]._draw()
		else:
			weapon_list[i]._hide()

func _physics_process(delta : float) -> void:
	if arsenal.is_empty() or character == null:
		return
	_weapon(delta)
	_change()
	_position(delta)

func _weapon(delta : float) -> void:
	var nodes : Array[Node] = get_tree().get_nodes_in_group("mobile_controls")
	var mc : Node = nodes[0] if nodes.size() > 0 else null

	input["shoot"] = int(Input.is_action_pressed("mb_left") or (mc != null and mc.action_shoot))
	input["reload"] = int(Input.is_action_pressed("KEY_R") or (mc != null and mc.action_reload))
	input["zoom"] = int(Input.is_action_pressed("mb_right") or (mc != null and mc.action_zoom))

	var weapon_list : Array = arsenal.values()

	if mc != null and mc.has_method("consume_weapon_request"):
		var req : int = mc.consume_weapon_request()
		if req >= 0 and req < weapon_list.size():
			var cur_anim : AnimationPlayer = weapon_list[current].anim
			if cur_anim == null or not cur_anim.is_playing():
				current = req

	var cur_weapon = weapon_list[current]
	var is_sprinting : bool = bool(character.input.get("sprint", 0)) or bool(character.input.get("jump", 0))
	cur_weapon._sprint(is_sprinting, delta)

	if not bool(character.input.get("sprint", 0)) or character.direction == Vector3.ZERO:
		if input["shoot"]:
			cur_weapon._shoot(delta)
		cur_weapon._zoom(bool(input["zoom"]), delta)

	if input["reload"]:
		cur_weapon._reload()

	for w in weapon_list:
		w._update(delta)

func _change() -> void:
	var weapon_list : Array = arsenal.values()
	for w in range(weapon_list.size()):
		if w != current:
			weapon_list[w]._hide()
		else:
			weapon_list[w]._draw()

func _position(delta : float) -> void:
	if head == null or camera == null:
		return
	var y_lerp : float = 20.0
	var x_lerp : float = 40.0

	global_position = head.global_position

	var cam_euler : Vector3 = camera.global_transform.basis.get_euler()
	if not bool(input["zoom"]):
		rotation.x = lerp_angle(rotation.x, cam_euler.x, clampf(y_lerp * delta, 0.0, 1.0))
		rotation.y = lerp_angle(rotation.y, cam_euler.y, clampf(x_lerp * delta, 0.0, 1.0))
	else:
		rotation = cam_euler

func _unhandled_input(event : InputEvent) -> void:
	if event is InputEventKey:
		var key_event : InputEventKey = event as InputEventKey
		if key_event.pressed and not arsenal.is_empty():
			var cur_anim : AnimationPlayer = arsenal.values()[current].anim
			if cur_anim == null or not cur_anim.is_playing():
				if key_event.keycode == KEY_1:
					current = 0
				elif key_event.keycode == KEY_2:
					current = 1
				elif key_event.keycode == KEY_3:
					current = 2
