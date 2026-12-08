extends RigidBody3D

const BURNT_GROUND_SCENE : PackedScene = preload("res://data/scenes/burnt_ground.tscn")

@export var durability : int = 100
var remove_decal : bool = false

func _ready() -> void:
	$timer.timeout.connect(queue_free)
	$explosion/timer.timeout.connect(_explode_others)

func _damage(damage : float) -> void:
	if durability > 0:
		var dam_calc : float = durability - damage
		
		$audios/impact.pitch_scale = randf_range(0.9, 1.1)
		$audios/impact.play()
		
		durability -= int(round(damage))
		if dam_calc <= 0.0:
			_explosion()
			$explosion/timer.start()
			$timer.start()

func _process(_delta : float) -> void:
	_remove_decal()

func _explosion() -> void:
	$collision.set_deferred("disabled", true)
	
	var main : Node = get_tree().current_scene
	if main == null:
		main = get_tree().root.get_child(0)
	
	var burnt_ground : Node3D = BURNT_GROUND_SCENE.instantiate()
	main.add_child(burnt_ground)
	burnt_ground.global_position = global_position
	
	freeze_mode = RigidBody3D.FREEZE_MODE_STATIC
	set_deferred("freeze", true)
	
	$mesh.visible = false
	$effects/ex.emitting = true
	$effects/plo.emitting = true
	$effects/sion.emitting = true
	$audios/explosion.pitch_scale = randf_range(0.9, 1.1)
	$audios/explosion.play()
	
	remove_decal = true

func _remove_decal() -> void:
	if remove_decal:
		for child in get_children():
			if child.is_in_group("decal"):
				child.queue_free()

func _explode_others() -> void:
	for body in $explosion.get_overlapping_bodies():
		if body != self and body.has_method("_damage"):
			if "durability" in body:
				if body.durability > 0:
					var explosion_distance : float = 5.0 * body.global_position.distance_to(global_position)
					body._damage(maxf(0.0, 300.0 - explosion_distance))
