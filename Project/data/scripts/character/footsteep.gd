extends Node3D

@export var feet : RayCast3D
@export var character : CharacterBody3D

var footsteep_timer : float = 0.0
var footsteep_speed : float = 0.5
var footsteep_list : Dictionary = {}
var dont_repeat : int = 0

func _ready() -> void:
	randomize()
	
	if feet == null:
		feet = get_node_or_null("../feet") as RayCast3D
	if character == null:
		character = get_parent() as CharacterBody3D
	
	for child in get_children():
		footsteep_list[child.name] = child

func _process(delta : float) -> void:
	if character == null or feet == null:
		return
	
	if footsteep_timer <= 0.0:
		if character.direction != Vector3.ZERO:
			if feet.is_colliding():
				var collider : Object = feet.get_collider()
				if collider != null and collider is Node:
					var groups : Array[StringName] = collider.get_groups()
					for g in groups:
						var g_name : String = String(g)
						if footsteep_list.has(g_name):
							var footsteep_node : Node = footsteep_list[g_name]
							if footsteep_node.get_child_count() > 0:
								var audio_idx : int = randi() % footsteep_node.get_child_count()
								footsteep_node.get_child(audio_idx).play()
								footsteep_timer = maxf(0.18, 1.0 - (0.06 * character.n_speed))
								break
	else:
		footsteep_timer -= delta
