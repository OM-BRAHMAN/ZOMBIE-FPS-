extends Spatial

# Get character's node path
export(NodePath) var character;

# Get head's node path
export(NodePath) var head;

# Get camera's node path
export(NodePath) var neck;

# Get camera's node path
export(NodePath) var camera;

# Load weapon class for make weapons
var weapon = load("res://data/scripts/weapon/weapon.gd");

# All weapons
var arsenal : Dictionary;

# Current weapon
var current : int = 0;

# Dict of inputs
var input : Dictionary = {};

func _ready() -> void:
	set_as_toplevel(true);
	
	# Get camera node from path
	camera = get_node(camera);
	
	# Get neck node from path
	neck = get_node(neck);
	
	# Get head node from path
	head = get_node(head);
	
	# Get head node from path
	character = get_node(character);
	
	# Class reference : 
	# owner, name, firerate, bullets, ammo, max_bullets, damage, reload_speed;
	
	# Create mk 23 using weapon class (limited reserve ammo)
	arsenal["mk_23"] = weapon.weapon.new(self, "mk_23", 2.0, 12, 36, 12, 45, 1.2);
	
	# Create glock 17 using weapon class (limited reserve ammo)
	arsenal["glock_17"] = weapon.weapon.new(self, "glock_17", 3.0, 12, 48, 12, 36, 1.2);
	
	# Create kriss using weapon class (limited reserve ammo)
	arsenal["kriss"] = weapon.weapon.new(self, "kriss", 6.0, 32, 64, 32, 26, 1.5);
	
	for w in arsenal:
		arsenal.values()[current]._hide();

func _physics_process(_delta) -> void:
	# Call weapon function
	_weapon(_delta);
	_change();
	_position(_delta);

func _weapon(_delta) -> void:
	var nodes = get_tree().get_nodes_in_group("mobile_controls");
	var mc = nodes[0] if nodes.size() > 0 else null;
	
	input["shoot"] = int(Input.is_action_pressed("mb_left") or (mc != null and mc.action_shoot));
	input["reload"] = int(Input.is_action_pressed("KEY_R") or (mc != null and mc.action_reload));
	input["zoom"] = int(Input.is_action_pressed("mb_right") or (mc != null and mc.action_zoom));
	
	if mc != null:
		var req = mc.consume_weapon_request();
		if req >= 0 and req < arsenal.size():
			var anim = arsenal.values()[current].anim;
			if not anim.is_playing():
				current = req;
	
	arsenal.values()[current]._sprint(character.input["sprint"] or character.input["jump"], _delta);
	
	if not character.input["sprint"] or not character.direction:
		if input["shoot"]:
			arsenal.values()[current]._shoot(_delta);
		
		arsenal.values()[current]._zoom(input["zoom"], _delta);
	
	if input["reload"]:
		arsenal.values()[current]._reload();
	
	# Update arsenal
	for w in range(arsenal.size()):
		arsenal.values()[w]._update(_delta);

func _change() -> void:
	# change weapons
	for w in range(arsenal.size()):
		if arsenal.values()[w] != arsenal.values()[current]:
			arsenal.values()[w]._hide();
		else:
			arsenal.values()[w]._draw();

func _position(_delta) -> void:
	var y_lerp = 20;
	var x_lerp = 40;
	
	global_transform.origin = head.global_transform.origin;
	
	if not input["zoom"]:
		rotation.x = lerp_angle(rotation.x, camera.global_transform.basis.get_euler().x, y_lerp * _delta);
		rotation.y = lerp_angle(rotation.y, camera.global_transform.basis.get_euler().y, x_lerp * _delta);
	else:
		rotation = camera.global_transform.basis.get_euler();

func _unhandled_input(event):
	if event is InputEventKey:
		if event.pressed:
			var anim = arsenal.values()[current].anim
			
			if not anim.is_playing():
				if event.scancode == KEY_1:
					current = 0;
				if event.scancode == KEY_2:
					current = 1;
				if event.scancode == KEY_3:
					current = 2;
