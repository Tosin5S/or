extends Node3D
## One Ring — Native Godot 4 3D World Showcase
## Loads the shared 27 Blender `.glb` models (with embedded glTF animations!) directly from
## `../assets/blender/models/` with Procedural Sky, HDR Glow Bloom, real-time 3D shadows & Orbit Camera!

var _cam_pivot: Node3D
var _camera: Camera3D
var _sun: DirectionalLight3D
var _env: Environment
var _war_galley: Node3D = null
var _lighting_idx: int = 0
var _yaw: float = 0.35
var _pitch: float = -0.62
var _dist: float = 28.0
var _orbiting: bool = false

func _ready() -> void:
	_setup_environment_and_sun()
	_setup_camera()
	_build_ground_and_river()
	_populate_blender_glb_world()
	_build_3d_hud()

func _setup_environment_and_sun() -> void:
	var we := WorldEnvironment.new()
	_env = Environment.new()
	var sky := Sky.new()
	var smat := ProceduralSkyMaterial.new()
	smat.sky_top_color = Color(0.14, 0.38, 0.74)
	smat.sky_horizon_color = Color(0.62, 0.82, 0.96)
	sky.sky_material = smat
	_env.background_mode = Environment.BG_SKY
	_env.sky = sky
	_env.tonemap_mode = Environment.TONE_MAPPER_ACES
	_env.glow_enabled = true
	_env.glow_intensity = 0.85
	_env.glow_bloom = 0.25
	_env.fog_enabled = true
	_env.fog_light_color = Color(0.65, 0.80, 0.92)
	_env.fog_density = 0.008
	we.environment = _env
	add_child(we)

	_sun = DirectionalLight3D.new()
	_sun.shadow_enabled = true
	_sun.light_energy = 1.65
	_sun.rotation_degrees = Vector3(-48, -32, 0)
	add_child(_sun)

func _setup_camera() -> void:
	_cam_pivot = Node3D.new()
	_cam_pivot.position = Vector3(0, 0.8, 0)
	add_child(_cam_pivot)

	_camera = Camera3D.new()
	_camera.fov = 48.0
	_camera.far = 260.0
	_cam_pivot.add_child(_camera)
	_update_cam_transform()

func _build_ground_and_river() -> void:
	var ground := MeshInstance3D.new()
	var pmesh := PlaneMesh.new()
	pmesh.size = Vector2(140, 140)
	ground.mesh = pmesh
	var gmat := StandardMaterial3D.new()
	gmat.albedo_color = Color(0.24, 0.38, 0.17)
	gmat.roughness = 0.88
	ground.material_override = gmat
	add_child(ground)

	# Shimmering 3D River channel
	var river := MeshInstance3D.new()
	var rmesh := PlaneMesh.new()
	rmesh.size = Vector2(140, 9.5)
	river.mesh = rmesh
	river.position = Vector3(0, 0.04, -10.5)
	var rmat := StandardMaterial3D.new()
	rmat.albedo_color = Color(0.06, 0.48, 0.72, 0.86)
	rmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	rmat.roughness = 0.14
	rmat.metallic = 0.35
	river.material_override = rmat
	add_child(river)

	# Stone Bridge
	var bridge := MeshInstance3D.new()
	var bmesh := BoxMesh.new()
	bmesh.size = Vector3(5.2, 0.45, 10.6)
	bridge.mesh = bmesh
	bridge.position = Vector3(0, 0.25, -10.5)
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(0.48, 0.34, 0.18)
	bridge.material_override = bmat
	add_child(bridge)

func _spawn_glb(glb_file: String, pos: Vector3, sc: float = 1.0, rot_y: float = 0.0, clip_name: String = "") -> Node3D:
	var node := BlenderAssets.load_glb_node(glb_file)
	if node == null:
		return null
	node.position = pos
	node.scale = Vector3(sc, sc, sc)
	node.rotation.y = rot_y
	add_child(node)
	_play_embedded_clip(node, clip_name)
	return node

func _play_embedded_clip(node: Node, preferred: String) -> void:
	for child in node.get_children():
		if child is AnimationPlayer:
			var ap: AnimationPlayer = child
			var anims := ap.get_animation_list()
			if anims.size() > 0:
				var chosen: String = anims[0]
				if not preferred.is_empty() and ap.has_animation(preferred):
					chosen = preferred
				ap.get_animation(chosen).loop_mode = Animation.LOOP_LINEAR
				ap.play(chosen)
		_play_embedded_clip(child, preferred)

func _populate_blender_glb_world() -> void:
	# Core Citadel & Fortifications
	_spawn_glb("bldg_town_center.glb", Vector3(0, 0, 5.5), 2.1)
	_spawn_glb("bldg_forge.glb", Vector3(8.5, 0, 3.2), 1.8)
	_spawn_glb("bldg_shrine.glb", Vector3(-8.0, 0, 3.4), 1.8)
	_spawn_glb("bldg_barracks.glb", Vector3(7.5, 0, 10.5), 1.75)
	_spawn_glb("bldg_tower.glb", Vector3(12.5, 0, -2.5), 1.9)
	_spawn_glb("bldg_gatehouse.glb", Vector3(0, 0, -3.8), 1.85)
	_spawn_glb("bldg_wonder.glb", Vector3(-13.0, 0, 10.0), 2.0)

	# Hero t101s, Archetype Squad, Mounted Knights & World Boss across the bridge!
	var hero := _spawn_glb("arch_hero_t101s.glb", Vector3(0, 0, 0.5), 1.35, PI, "Attack")
	if hero != null:
		var glow := OmniLight3D.new()
		glow.light_color = Color(1.0, 0.82, 0.25)
		glow.light_energy = 3.2
		glow.omni_range = 10.0
		glow.position = Vector3(0, 1.8, 0)
		hero.add_child(glow)
	_spawn_glb("arch_fire_bender.glb", Vector3(-2.6, 0, 1.4), 1.15, PI, "Attack")
	_spawn_glb("arch_mystic_bender.glb", Vector3(2.6, 0, 1.4), 1.15, PI, "Idle")
	_spawn_glb("arch_archer.glb", Vector3(-4.2, 0, 2.8), 1.15, PI, "Attack")
	_spawn_glb("mount_warhorse.glb", Vector3(4.5, 0, 0.8), 1.1, PI, "Gallop")
	_spawn_glb("mount_drake.glb", Vector3(-5.8, 2.6, -1.5), 1.2, PI * 0.8, "Gallop")
	_spawn_glb("boss_magma_behemoth.glb", Vector3(2.0, 0, -18.5), 1.8, 0.0, "Walk")
	_spawn_glb("boss_mammoth.glb", Vector3(-9.5, 0, -19.5), 1.7, 0.4, "Walk")

	# Patrolling War Galley & Surrounding Forest
	_war_galley = _spawn_glb("prop_war_galley.glb", Vector3(-12.0, 0.1, -10.5), 1.6, PI * 0.5)
	var rng := RandomNumberGenerator.new()
	rng.seed = 404
	for i in range(28):
		var tx := rng.randf_range(-34.0, 34.0)
		var tz := rng.randf_range(-28.0, 24.0)
		if absf(tz + 10.5) < 6.5 or (absf(tx) < 12.0 and tz > -6.0 and tz < 12.0):
			continue
		_spawn_glb("prop_tree_pine.glb" if i % 2 == 0 else "prop_tree_oak.glb", Vector3(tx, 0, tz), 1.5)

func _build_3d_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(12, 12)
	layer.add_child(panel)
	var hbox := HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 8)
	panel.add_child(hbox)

	var lbl := Label.new()
	lbl.text = "One Ring — Native Godot 4 3D (Shared Blender GLBs + Embedded Clips)"
	hbox.add_child(lbl)

	var lbtn := Button.new()
	lbtn.text = "Cycle Sun/Night (L)"
	lbtn.pressed.connect(_cycle_lighting)
	hbox.add_child(lbtn)

	var back_btn := Button.new()
	back_btn.text = "Back to HD-2D RTS (Tab)"
	back_btn.pressed.connect(func(): get_tree().change_scene_to_file("res://scenes/Main.tscn"))
	hbox.add_child(back_btn)

func _cycle_lighting() -> void:
	_lighting_idx = (_lighting_idx + 1) % 3
	var smat: ProceduralSkyMaterial = _env.sky.sky_material
	if _lighting_idx == 0:
		smat.sky_top_color = Color(0.14, 0.38, 0.74)
		smat.sky_horizon_color = Color(0.62, 0.82, 0.96)
		_sun.light_color = Color(1.0, 0.95, 0.86)
		_sun.light_energy = 1.65
		_sun.rotation_degrees = Vector3(-48, -32, 0)
	elif _lighting_idx == 1:
		smat.sky_top_color = Color(0.16, 0.22, 0.44)
		smat.sky_horizon_color = Color(0.95, 0.48, 0.22)
		_sun.light_color = Color(1.0, 0.56, 0.24)
		_sun.light_energy = 1.45
		_sun.rotation_degrees = Vector3(-16, -65, 0)
	else:
		smat.sky_top_color = Color(0.02, 0.04, 0.12)
		smat.sky_horizon_color = Color(0.08, 0.14, 0.28)
		_sun.light_color = Color(0.45, 0.62, 0.95)
		_sun.light_energy = 0.45
		_sun.rotation_degrees = Vector3(-52, 40, 0)

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("toggle_3d_scene"):
		get_tree().change_scene_to_file("res://scenes/Main.tscn")
	elif event.is_action_pressed("cycle_lighting"):
		_cycle_lighting()
	elif event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_RIGHT:
			_orbiting = event.pressed
		elif event.button_index == MOUSE_BUTTON_WHEEL_UP and event.pressed:
			_dist = clampf(_dist * 0.88, 7.0, 64.0)
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN and event.pressed:
			_dist = clampf(_dist * 1.14, 7.0, 64.0)
	elif event is InputEventMouseMotion and _orbiting:
		_yaw -= event.relative.x * 0.007
		_pitch = clampf(_pitch - event.relative.y * 0.006, -1.35, -0.18)

func _update_cam_transform() -> void:
	var h_dist := cos(-_pitch) * _dist
	var offset := Vector3(sin(_yaw) * h_dist, sin(-_pitch) * _dist, cos(_yaw) * h_dist)
	_camera.position = offset
	_camera.look_at(_cam_pivot.global_position, Vector3.UP)

func _process(delta: float) -> void:
	var dt := minf(0.05, delta)
	var move_2d := Vector2(Input.get_axis("cam_left", "cam_right"), Input.get_axis("cam_up", "cam_down"))
	if move_2d.length() > 0.05:
		var fwd := Vector3(-sin(_yaw), 0, -cos(_yaw))
		var right := Vector3(cos(_yaw), 0, -sin(_yaw))
		_cam_pivot.position += (right * move_2d.x - fwd * move_2d.y) * 18.0 * dt
	if _war_galley != null:
		_war_galley.position.x += 2.6 * dt
		if _war_galley.position.x > 34.0:
			_war_galley.position.x = -34.0
	_update_cam_transform()
