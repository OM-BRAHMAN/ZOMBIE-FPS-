class weapon:
	const TRAIL_SCENE : PackedScene = preload("res://data/scenes/trail.tscn")
	const SPARK_SCENE : PackedScene = preload("res://data/scenes/spark.tscn")
	const DECAL_SCENE : PackedScene = preload("res://data/scenes/decal.tscn")

	var owner : Node
	var name : String
	var firerate : float
	var bullets : int
	var ammo : int
	var max_bullets : int
	var damage : int
	var reload_speed : float

	var anim : AnimationPlayer
	var animc : String = ""
	var mesh : Node3D

	func _init(p_owner : Node, p_name : String, p_firerate : float, p_bullets : int, p_ammo : int, p_max_bullets : int, p_damage : int, p_reload_speed : float) -> void:
		self.owner = p_owner
		self.name = p_name
		self.firerate = p_firerate
		self.bullets = p_bullets
		self.ammo = p_ammo
		self.max_bullets = p_max_bullets
		self.damage = p_damage
		self.reload_speed = p_reload_speed

		# Godot 4 initializes class fields BEFORE _init, so resolve child nodes inside _init
		self.mesh = owner.get_node_or_null(name) as Node3D
		self.anim = _find_animation_player()
		if self.anim != null:
			self.animc = self.anim.current_animation

	func _find_animation_player() -> AnimationPlayer:
		var direct : Node = owner.get_node_or_null("%s/mesh/anim" % name)
		if direct is AnimationPlayer:
			return direct as AnimationPlayer
		var gltf_anim : Node = owner.get_node_or_null("%s/mesh/AnimationPlayer" % name)
		if gltf_anim is AnimationPlayer:
			return gltf_anim as AnimationPlayer
		if mesh != null:
			var found : Array[Node] = mesh.find_children("*", "AnimationPlayer", true, false)
			if found.size() > 0:
				return found[0] as AnimationPlayer
		return null

	func _draw() -> void:
		if mesh == null:
			return
		if not mesh.visible:
			mesh.visible = true
			if anim != null and anim.has_animation("Draw"):
				anim.play("Draw")

	func _hide() -> void:
		if mesh == null:
			return
		if mesh.visible:
			if anim != null and anim.has_animation("Hide"):
				anim.play("Hide")
			mesh.visible = false

	func _sprint(sprint : bool, delta : float) -> void:
		if mesh == null:
			return
		var t : float = clampf(5.0 * delta, 0.0, 1.0)
		if sprint and owner.character != null and owner.character.direction != Vector3.ZERO:
			mesh.rotation.x = lerpf(mesh.rotation.x, -deg_to_rad(40.0), t)
		else:
			mesh.rotation.x = lerpf(mesh.rotation.x, 0.0, t)

	func _shoot(delta : float) -> void:
		var audio : Node = owner.get_node_or_null("%s/audio" % name)
		var effect : Node = owner.get_node_or_null("%s/effect" % name)

		if bullets > 0:
			if animc != "Shoot" and animc != "Reload" and animc != "Draw" and animc != "Hide":
				bullets -= 1

				# Recoil
				if owner.camera != null:
					var recoil_t : float = clampf(delta, 0.0, 1.0)
					owner.camera.rotation.x = lerpf(owner.camera.rotation.x, randf_range(1.0, 2.0), recoil_t)
					owner.camera.rotation.y = lerpf(owner.camera.rotation.y, randf_range(-1.0, 1.0), recoil_t)
					owner.camera.shake_force = 0.002
					owner.camera.shake_time = 0.2

				# Muzzle flash & smoke effects
				if effect != null:
					var shoot_light : OmniLight3D = effect.get_node_or_null("shoot") as OmniLight3D
					if shoot_light != null:
						shoot_light.light_energy = 2.0
					var fire_fx : GPUParticles3D = effect.get_node_or_null("fire") as GPUParticles3D
					if fire_fx != null:
						fire_fx.restart()
						fire_fx.emitting = true
					var smoke_fx : GPUParticles3D = effect.get_node_or_null("smoke") as GPUParticles3D
					if smoke_fx != null:
						smoke_fx.restart()
						smoke_fx.emitting = true

				# Play shoot sound
				if audio != null:
					var shoot_snd : Node = audio.get_node_or_null("shoot")
					if shoot_snd != null:
						shoot_snd.pitch_scale = randf_range(0.9, 1.1)
						shoot_snd.play()

				# Play shoot animation using firerate speed
				if anim != null and anim.has_animation("Shoot"):
					anim.play("Shoot", 0.0, firerate)

				# Spawn bullet tracer trail
				var barrel : Node3D = owner.get_node_or_null("%s/barrel" % name) as Node3D
				var main : Node = owner.get_tree().current_scene
				if main == null:
					main = owner.get_tree().root.get_child(0)
				if barrel != null and main != null and owner.camera != null:
					var trail : Node3D = TRAIL_SCENE.instantiate() as Node3D
					main.add_child(trail)
					trail.global_position = barrel.global_position
					trail.global_rotation = owner.camera.global_transform.basis.get_euler()

				# Raycast hitscan check
				var ray : RayCast3D = owner.get_node_or_null("%s/ray" % name) as RayCast3D
				if ray != null and ray.is_colliding():
					var collider : Object = ray.get_collider()
					if collider != null and collider is Node:
						var hit_point : Vector3 = ray.get_collision_point()
						var hit_normal : Vector3 = ray.get_collision_normal()
						var local_damage : int = int(randf_range(float(damage) / 1.5, float(damage)))

						if collider is RigidBody3D:
							(collider as RigidBody3D).apply_central_impulse(-hit_normal * (float(local_damage) * 0.3))

						if collider.is_in_group("prop"):
							if collider.is_in_group("metal"):
								var spark : GPUParticles3D = SPARK_SCENE.instantiate() as GPUParticles3D
								collider.add_child(spark)
								spark.global_position = hit_point
								spark.emitting = true

							if collider.has_method("_damage"):
								collider._damage(local_damage)

						var decal : Node3D = DECAL_SCENE.instantiate() as Node3D
						collider.add_child(decal)
						decal.global_position = hit_point + hit_normal * 0.01
						var up_vec : Vector3 = Vector3.UP if absf(hit_normal.dot(Vector3.UP)) < 0.99 else Vector3.RIGHT
						if hit_normal.length_squared() > 0.0001:
							decal.look_at(hit_point + hit_normal, up_vec)
		else:
			if audio != null:
				var out_snd : Node = audio.get_node_or_null("out")
				if out_snd != null and not out_snd.playing:
					out_snd.pitch_scale = randf_range(0.9, 1.1)
					out_snd.play()

	func _reload() -> void:
		if bullets < max_bullets and ammo > 0:
			if animc != "Reload" and animc != "Shoot" and animc != "Draw" and animc != "Hide":
				if anim != null and anim.has_animation("Reload"):
					anim.play("Reload", 0.2, reload_speed)
				var audio : Node = owner.get_node_or_null("%s/audio" % name)
				if audio != null:
					var rel_snd : Node = audio.get_node_or_null("reload")
					if rel_snd != null:
						rel_snd.play()

				var needed : int = mini(max_bullets - bullets, ammo)
				bullets += needed
				ammo -= needed

	func _zoom(zoom_active : bool, delta : float) -> void:
		var lerp_speed : float = 30.0
		var t : float = clampf(lerp_speed * delta, 0.0, 1.0)
		var camera : Camera3D = owner.camera
		if camera == null or mesh == null:
			return

		if zoom_active and animc != "Reload" and animc != "Hide" and animc != "Draw":
			camera.fov = lerpf(camera.fov, 40.0, t)
			mesh.position.y = lerpf(mesh.position.y, 0.001, t)
			mesh.position.x = lerpf(mesh.position.x, -0.088, t)
		else:
			camera.fov = lerpf(camera.fov, 70.0, t)
			mesh.position.y = lerpf(mesh.position.y, 0.0, t)
			mesh.position.x = lerpf(mesh.position.x, 0.0, t)

	func _update(delta : float) -> void:
		if animc != "Shoot" and owner.camera != null:
			if owner.arsenal.values()[owner.current] == self:
				var recover_t : float = clampf(10.0 * delta, 0.0, 1.0)
				owner.camera.rotation.x = lerpf(owner.camera.rotation.x, 0.0, recover_t)
				owner.camera.rotation.y = lerpf(owner.camera.rotation.y, 0.0, recover_t)

		animc = anim.current_animation if anim != null else ""

		var effect : Node = owner.get_node_or_null("%s/effect" % name)
		if effect != null:
			var shoot_light : OmniLight3D = effect.get_node_or_null("shoot") as OmniLight3D
			if shoot_light != null:
				shoot_light.light_energy = lerpf(shoot_light.light_energy, 0.0, clampf(5.0 * delta, 0.0, 1.0))

		if mesh != null:
			mesh.rotation.x = lerpf(mesh.rotation.x, 0.0, clampf(5.0 * delta, 0.0, 1.0))
