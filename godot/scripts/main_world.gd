extends Node2D
## One Ring — Godot 4 2.5D HD-2D Main World Controller
## Renders Blender-baked biomes, normal-mapped buildings, shader river, reactive trees,
## archetype warriors/benders/Hero t101s, World Bosses, and live HD-2D Day/Night lighting!

const FACTION_SHADER := preload("res://shaders/faction_hd2d.gdshader")
const RIVER_SHADER := preload("res://shaders/river_water.gdshader")
const TREE_SWAY_SHADER := preload("res://shaders/tree_wind_sway.gdshader")
const UNIT_SCRIPT := preload("res://scripts/unit_25d.gd")

@onready var camera: Camera2D = $Camera2D
@onready var world_modulate: CanvasModulate = $CanvasModulate
@onready var sun_light: DirectionalLight2D = $DirectionalLight2D
@onready var terrain_layer: Node2D = $TerrainLayer
@onready var entities_layer: Node2D = $EntitiesLayer
@onready var vfx_layer: Node2D = $VFXLayer
@onready var hud: CanvasLayer = $HUD

var units: Array[Unit25D] = []
var selected_units: Array[Unit25D] = []
var hero_unit: Unit25D = null
var trees: Array[Dictionary] = []
var banners: Array[Dictionary] = []
var grass_tufts: Array[Dictionary] = []
var ice_patches: Array[Dictionary] = []
var skid_marks: Array[Dictionary] = []
var afterimages: Array[Dictionary] = []
var rubble_bodies: Array[RigidBody2D] = []
var projectiles: Array[Dictionary] = []
var vfx_bursts: Array[Dictionary] = []
var order_pings: Array[Dictionary] = []
var war_galley: Sprite2D = null
var _weather_particles: GPUParticles2D = null

var lighting_mode: int = 0 # 0=Noon, 1=Golden Sunset, 2=Starlit Night, 3=Blood Moon
var weather_mode: int = 0 # 0=Clear, 1=Rainstorm, 2=Frost Blizzard
var paused: bool = false
var _slowmo_end_msec: int = 0

# Full RTS Economy, Interactive Ghost Building Placement & Save/Load
var resources: Dictionary = {"wood": 340, "stone": 240, "gold": 280, "food": 300}
var placed_buildings: Array[Dictionary] = []
var build_mode_type: String = ""
var _ghost_sprite: Sprite2D = null
var _gather_timer: float = 2.5
var _status_banner: String = ""

const BUILD_COSTS := {
	"hut": {"wood": 60, "stone": 20, "gold": 0, "light": false},
	"barracks": {"wood": 110, "stone": 60, "gold": 40, "light": false},
	"tower": {"wood": 50, "stone": 90, "gold": 30, "light": true},
	"forge": {"wood": 80, "stone": 80, "gold": 50, "light": true},
	"wonder": {"wood": 220, "stone": 220, "gold": 180, "light": true},
}
const SAVE_PATH := "user://onering_save.json"
const WEATHER_NAMES := ["Clear", "Rainstorm", "Frost Blizzard"]

var _lasso_active: bool = false
var _lasso_start: Vector2 = Vector2.ZERO
var _lasso_end: Vector2 = Vector2.ZERO

const LIGHTING_PRESETS := [
	{"name": "Noon Sun", "ambient": Color(0.95, 0.96, 0.98), "sun_color": Color(1.0, 0.95, 0.85), "sun_energy": 0.42},
	{"name": "Golden Sunset", "ambient": Color(0.76, 0.56, 0.44), "sun_color": Color(1.0, 0.58, 0.24), "sun_energy": 0.72},
	{"name": "Starlit Night", "ambient": Color(0.22, 0.28, 0.44), "sun_color": Color(0.45, 0.62, 0.95), "sun_energy": 0.25},
	{"name": "Blood Moon", "ambient": Color(0.46, 0.22, 0.26), "sun_color": Color(0.96, 0.26, 0.34), "sun_energy": 0.55},
]

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	entities_layer.process_mode = Node.PROCESS_MODE_PAUSABLE
	vfx_layer.process_mode = Node.PROCESS_MODE_PAUSABLE
	entities_layer.y_sort_enabled = true
	sun_light.shadow_enabled = true
	_build_terrain_and_river()
	_build_city_buildings()
	_build_forest_and_ores()
	_build_parted_grass_and_weather()
	_spawn_initial_armies()
	_apply_lighting_mode()
	_apply_weather_mode()
	if is_instance_valid(hero_unit):
		camera.global_position = hero_unit.global_position
		_select_single(hero_unit)
	_update_hud()

func _build_terrain_and_river() -> void:
	# Base earth ground fill
	var bg := Polygon2D.new()
	bg.polygon = PackedVector2Array([
		Vector2(-1800, -1100), Vector2(1800, -1100),
		Vector2(1800, 1200), Vector2(-1800, 1200)
	])
	bg.color = Color(0.24, 0.34, 0.16)
	terrain_layer.add_child(bg)

	# Sculpted Blender biome ground stamps
	var biome_placements := [
		["grassland", Vector2(-380, 180), 2.4],
		["grassland", Vector2(220, 210), 2.5],
		["forest", Vector2(-780, 120), 2.6],
		["forest", Vector2(760, 160), 2.6],
		["agriUrban", Vector2(0, 160), 2.2],
		["desert", Vector2(960, -260), 2.5],
		["iceTundra", Vector2(-880, -380), 2.5],
	]
	for item in biome_placements:
		var tex := BlenderAssets.get_biome_texture(item[0])
		if tex != null:
			var sp := Sprite2D.new()
			sp.texture = tex
			sp.position = item[1]
			sp.scale = Vector2(item[2], item[2] * 0.72)
			terrain_layer.add_child(sp)

	# Sculpted Blender mountain range along northern horizon
	var mnt_specs := [
		["iceTundra", Vector2(-720, -420), 1.3],
		["forest", Vector2(-320, -450), 1.4],
		["grassland", Vector2(120, -440), 1.45],
		["desert", Vector2(580, -430), 1.35],
	]
	for m in mnt_specs:
		var mtex := BlenderAssets.get_mountain_texture(m[0])
		if mtex != null:
			var msp := Sprite2D.new()
			msp.texture = mtex
			msp.position = m[1]
			msp.scale = Vector2(m[2], m[2])
			terrain_layer.add_child(msp)

	# Shimmering animated river band with custom GLSL water shader
	var river := ColorRect.new()
	river.position = Vector2(-1800, -170)
	river.size = Vector2(3600, 125)
	var rmat := ShaderMaterial.new()
	rmat.shader = RIVER_SHADER
	river.material = rmat
	terrain_layer.add_child(river)

	# Stone Bridge crossing the river
	var bridge := Polygon2D.new()
	bridge.polygon = PackedVector2Array([
		Vector2(-48, -178), Vector2(48, -178),
		Vector2(48, -36), Vector2(-48, -36)
	])
	bridge.color = Color(0.50, 0.33, 0.16)
	terrain_layer.add_child(bridge)

	# Patrolling Blender War Galley on the river
	var gtex := BlenderAssets.get_prop_texture("war_galley")
	if gtex != null:
		war_galley = Sprite2D.new()
		war_galley.texture = gtex
		war_galley.position = Vector2(-280, -108)
		war_galley.scale = Vector2(0.62, 0.62)
		entities_layer.add_child(war_galley)

func _build_city_buildings() -> void:
	var player_blue := Color(0.18, 0.45, 0.88)
	var enemy_red := Color(0.79, 0.22, 0.18)
	var specs := [
		["town_center", Vector2(0, 140), player_blue, true],
		["forge", Vector2(190, 95), player_blue, true],
		["shrine", Vector2(-175, 95), player_blue, true],
		["barracks", Vector2(180, 240), player_blue, false],
		["hut", Vector2(-190, 240), player_blue, false],
		["tower", Vector2(325, 130), player_blue, true],
		["gatehouse", Vector2(0, -10), player_blue, false],
		# Rival fortified outpost across the river
		["town_center", Vector2(260, -310), enemy_red, true],
		["tower", Vector2(110, -280), enemy_red, true],
	]
	for s in specs:
		_place_building_node(s[0], s[1], s[2], s[3], false)

func _place_building_node(b_type: String, pos: Vector2, col: Color, has_light: bool, record_player_build: bool = true) -> void:
	var pack := BlenderAssets.get_building_pack(b_type)
	if pack.is_empty() or pack.get("canvas_tex") == null:
		return
	var holder := Node2D.new()
	holder.position = pos

	var sp := Sprite2D.new()
	sp.texture = pack["canvas_tex"]
	sp.scale = Vector2(0.58, 0.58)
	sp.offset = Vector2(0, -82)
	var mat := ShaderMaterial.new()
	mat.shader = FACTION_SHADER
	mat.set_shader_parameter("faction_color", col)
	if pack.get("mask_tex") != null:
		mat.set_shader_parameter("mask_tex", pack["mask_tex"])
		mat.set_shader_parameter("has_mask", 1.0)
	else:
		mat.set_shader_parameter("has_mask", 0.0)
	mat.set_shader_parameter("outline_px", 0.9)
	sp.material = mat
	holder.add_child(sp)

	var occ := LightOccluder2D.new()
	var poly := OccluderPolygon2D.new()
	poly.polygon = PackedVector2Array([
		Vector2(-24, -10), Vector2(24, -10),
		Vector2(28, 12), Vector2(-28, 12)
	])
	occ.occluder = poly
	holder.add_child(occ)

	if has_light:
		var pl := PointLight2D.new()
		pl.texture = BlenderAssets.make_radial_light_texture(256)
		pl.position = Vector2(0, -34)
		pl.texture_scale = 2.15
		pl.color = Color(1.0, 0.62, 0.24) if b_type != "shrine" else Color(1.0, 0.85, 0.28)
		pl.energy = 1.3
		pl.height = 56.0
		pl.shadow_enabled = true
		pl.shadow_filter = PointLight2D.SHADOW_FILTER_PCF5
		holder.add_child(pl)

	if b_type in ["town_center", "tower", "gatehouse", "barracks", "wonder"]:
		var pole_top: Vector2 = pos + Vector2(14, -78 if (b_type == "town_center" or b_type == "wonder") else -62)
		var bnodes: Array[Vector2] = []
		var bprev: Array[Vector2] = []
		for bi in range(4):
			bnodes.append(pole_top + Vector2(bi * 8.0, 0.0))
			bprev.append(pole_top + Vector2(bi * 8.0, 0.0))
		banners.append({"anchor": pole_top, "nodes": bnodes, "prev": bprev, "color": col})

	entities_layer.add_child(holder)
	if record_player_build:
		placed_buildings.append({"type": b_type, "x": pos.x, "y": pos.y})

func start_build_mode(b_type: String) -> void:
	if not BUILD_COSTS.has(b_type):
		cancel_build_mode()
		return
	build_mode_type = b_type
	if _ghost_sprite != null and is_instance_valid(_ghost_sprite):
		_ghost_sprite.queue_free()
	var pack := BlenderAssets.get_building_pack(b_type)
	if not pack.is_empty() and pack.get("canvas_tex") != null:
		_ghost_sprite = Sprite2D.new()
		_ghost_sprite.texture = pack["canvas_tex"]
		_ghost_sprite.scale = Vector2(0.58, 0.58)
		_ghost_sprite.offset = Vector2(0, -82)
		_ghost_sprite.modulate = Color(0.4, 1.0, 0.5, 0.62)
		vfx_layer.add_child(_ghost_sprite)
	_status_banner = "Place %s (Left-Click to build, Right-Click to cancel)" % b_type.capitalize()
	_update_hud()

func cancel_build_mode() -> void:
	build_mode_type = ""
	if _ghost_sprite != null and is_instance_valid(_ghost_sprite):
		_ghost_sprite.queue_free()
	_ghost_sprite = null
	_status_banner = ""
	_update_hud()

func _can_afford_and_place(b_type: String, snapped: Vector2) -> bool:
	if not BUILD_COSTS.has(b_type):
		return false
	var c: Dictionary = BUILD_COSTS[b_type]
	if resources["wood"] < c["wood"] or resources["stone"] < c["stone"] or resources["gold"] < c["gold"]:
		return false
	# Keep clear of river channel
	if snapped.y > -185.0 and snapped.y < -30.0:
		return false
	return true

func _try_confirm_build(world_pos: Vector2) -> void:
	var snapped := Vector2(roundf(world_pos.x / 32.0) * 32.0, roundf(world_pos.y / 32.0) * 32.0)
	if not _can_afford_and_place(build_mode_type, snapped):
		_status_banner = "Cannot build %s here (check resources / river)!" % build_mode_type.capitalize()
		_update_hud()
		return
	var c: Dictionary = BUILD_COSTS[build_mode_type]
	resources["wood"] -= int(c["wood"])
	resources["stone"] -= int(c["stone"])
	resources["gold"] -= int(c["gold"])
	_place_building_node(build_mode_type, snapped, Color(0.18, 0.45, 0.88), bool(c["light"]), true)
	spawn_gpu_sparks(snapped, Color(0.96, 0.84, 0.32), 18)
	_status_banner = "Constructed %s!" % build_mode_type.capitalize()
	cancel_build_mode()

func train_player_unit(arch: String) -> void:
	var cost := 75 if (arch == "fire_bender" or arch == "mystic_bender") else 45
	if resources["gold"] < cost or resources["food"] < 25:
		_status_banner = "Need %d Gold & 25 Food to train %s!" % [cost, arch]
		_update_hud()
		return
	resources["gold"] -= cost
	resources["food"] -= 25
	var sp_pos := Vector2(randf_range(-60.0, 60.0), 195.0 + randf_range(-20.0, 35.0))
	var mount := "warhorse" if arch == "cavalry" else ""
	var eff_arch := "warrior" if arch == "cavalry" else arch
	var u := _spawn_unit(arch.capitalize(), eff_arch, sp_pos, false, false, "", mount)
	spawn_gpu_sparks(sp_pos, Color(0.45, 0.92, 0.65), 14)
	_select_single(u)
	_status_banner = "Trained %s!" % arch.capitalize()
	_update_hud()

func save_game_state() -> void:
	var unit_list := []
	for u in units:
		if is_instance_valid(u) and not u.is_enemy and u.hp > 0.0:
			unit_list.append({
				"name": u.unit_name, "arch": u.archetype, "mount": u.mount_type,
				"x": u.global_position.x, "y": u.global_position.y, "hp": u.hp,
			})
	var payload := {
		"version": 1,
		"resources": resources,
		"lighting_mode": lighting_mode,
		"weather_mode": weather_mode,
		"placed_buildings": placed_buildings,
		"friendly_units": unit_list,
	}
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(payload, "\t"))
		f.close()
		_status_banner = "Saved Kingdom to %s (%d units, %d builds)" % [SAVE_PATH, unit_list.size(), placed_buildings.size()]
		_update_hud()

func load_game_state() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		_status_banner = "No save file yet — press F6 or Save first!"
		_update_hud()
		return
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	if not (parsed is Dictionary):
		return
	if parsed.has("resources") and parsed["resources"] is Dictionary:
		for k in ["wood", "stone", "gold", "food"]:
			if parsed["resources"].has(k):
				resources[k] = int(parsed["resources"][k])
	lighting_mode = int(parsed.get("lighting_mode", 0)) % LIGHTING_PRESETS.size()
	weather_mode = int(parsed.get("weather_mode", 0)) % WEATHER_NAMES.size()
	_apply_lighting_mode()
	_apply_weather_mode()
	for pb in parsed.get("placed_buildings", []):
		if pb is Dictionary and BUILD_COSTS.has(str(pb.get("type", ""))):
			var bt := str(pb["type"])
			_place_building_node(bt, Vector2(float(pb.get("x", 0)), float(pb.get("y", 200))), Color(0.18, 0.45, 0.88), bool(BUILD_COSTS[bt]["light"]), false)
	_status_banner = "Loaded Saved Kingdom!"
	_update_hud()

func switch_to_3d_world() -> void:
	Engine.time_scale = 1.0
	get_tree().change_scene_to_file("res://scenes/World3D.tscn")

func _build_forest_and_ores() -> void:
	var pine_tex := BlenderAssets.get_prop_texture("tree_pine")
	var oak_tex := BlenderAssets.get_prop_texture("tree_oak")
	var gold_tex := BlenderAssets.get_prop_texture("ore_gold")
	var stone_tex := BlenderAssets.get_prop_texture("ore_stone")

	var rng := RandomNumberGenerator.new()
	rng.seed = 1015
	for i in range(42):
		var tx := rng.randf_range(-920.0, 920.0)
		var ty := rng.randf_range(30.0, 480.0) if i % 3 != 0 else rng.randf_range(-410.0, -210.0)
		if absf(tx) < 260.0 and absf(ty - 140.0) < 160.0:
			continue
		var tex := pine_tex if i % 2 == 0 else oak_tex
		if tex == null:
			continue
		var sp := Sprite2D.new()
		sp.texture = tex
		sp.position = Vector2(tx, ty)
		sp.scale = Vector2(0.58, 0.58)
		sp.offset = Vector2(0, -56)
		var tmat := ShaderMaterial.new()
		tmat.shader = TREE_SWAY_SHADER
		tmat.set_shader_parameter("phase_seed", float(i) * 1.13)
		sp.material = tmat
		var tocc := LightOccluder2D.new()
		var tpoly := OccluderPolygon2D.new()
		tpoly.polygon = PackedVector2Array([Vector2(-7, -4), Vector2(7, -4), Vector2(7, 6), Vector2(-7, 6)])
		tocc.occluder = tpoly
		sp.add_child(tocc)
		entities_layer.add_child(sp)
		trees.append({"node": sp, "mat": tmat, "angle": 0.0, "vel": 0.0})

	for o_idx in range(8):
		var otex := gold_tex if o_idx % 2 == 0 else stone_tex
		if otex == null:
			continue
		var osp := Sprite2D.new()
		osp.texture = otex
		osp.position = Vector2(-420.0 + o_idx * 125.0, 340.0 + (o_idx % 2) * 45.0)
		osp.scale = Vector2(0.45, 0.45)
		entities_layer.add_child(osp)

func _build_parted_grass_and_weather() -> void:
	# Interactive parting grass & golden wheat tufts across the battlefield
	var rng := RandomNumberGenerator.new()
	rng.seed = 2026
	for i in range(95):
		var gx := rng.randf_range(-780.0, 780.0)
		var gy := rng.randf_range(35.0, 420.0) if i % 4 != 0 else rng.randf_range(-380.0, -205.0)
		grass_tufts.append({
			"pos": Vector2(gx, gy),
			"bend": 0.0,
			"vel": 0.0,
			"is_crop": absf(gx) < 260.0 and gy > 120.0,
		})

	# GPU-Accelerated Rainstorm / Frost Blizzard Particle System
	_weather_particles = GPUParticles2D.new()
	_weather_particles.amount = 360
	_weather_particles.lifetime = 1.4
	_weather_particles.preprocess = 1.0
	_weather_particles.emitting = false
	var pmat := ParticleProcessMaterial.new()
	pmat.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pmat.emission_box_extents = Vector3(820.0, 460.0, 0.0)
	pmat.direction = Vector3(-0.35, 1.0, 0.0)
	pmat.spread = 8.0
	pmat.initial_velocity_min = 380.0
	pmat.initial_velocity_max = 520.0
	pmat.gravity = Vector3(0.0, 120.0, 0.0)
	pmat.scale_min = 2.0
	pmat.scale_max = 4.0
	pmat.color = Color(0.72, 0.88, 1.0, 0.65)
	_weather_particles.process_material = pmat
	vfx_layer.add_child(_weather_particles)

func _spawn_unit(u_name: String, arch: String, pos: Vector2, enemy: bool, boss: bool = false, b_key: String = "", mount: String = "") -> Unit25D:
	var u: Unit25D = UNIT_SCRIPT.new()
	u.unit_name = u_name
	u.archetype = arch
	u.mount_type = mount
	u.is_enemy = enemy
	u.is_boss = boss
	u.boss_key = b_key
	u.position = pos
	u.faction_color = Color(0.84, 0.20, 0.18) if enemy else (Color(0.92, 0.68, 0.14) if arch == "hero_t101s" else Color(0.18, 0.45, 0.88))

	if boss:
		u.max_hp = 1650.0
		u.attack_damage = 55.0
		u.move_speed = 76.0
		u.attack_range = 74.0
	elif arch == "hero_t101s":
		u.max_hp = 820.0
		u.attack_damage = 54.0
		u.move_speed = 178.0
		u.attack_range = 56.0
	elif arch == "archer":
		u.max_hp = 170.0
		u.attack_damage = 22.0
		u.move_speed = 136.0
		u.attack_range = 210.0
	elif arch == "fire_bender" or arch == "mystic_bender":
		u.max_hp = 210.0
		u.attack_damage = 30.0
		u.move_speed = 142.0
		u.attack_range = 175.0
	if not mount.is_empty():
		u.move_speed *= 1.32
		u.max_hp += 110.0

	u.setup(self)
	u.died.connect(_on_unit_died)
	entities_layer.add_child(u)
	units.append(u)
	return u

func _spawn_initial_armies() -> void:
	hero_unit = _spawn_unit("Hero t101s", "hero_t101s", Vector2(0, 220), false)
	_spawn_unit("Royal Vanguard", "warrior", Vector2(-65, 235), false, false, "", "warhorse")
	_spawn_unit("Sky-Drake Knight", "warrior", Vector2(75, 225), false, false, "", "drake")
	_spawn_unit("Elven Ranger", "archer", Vector2(-115, 265), false)
	_spawn_unit("Longbowman", "archer", Vector2(115, 265), false)
	_spawn_unit("Agni Striker", "fire_bender", Vector2(-45, 275), false)
	_spawn_unit("Tide Mystic", "mystic_bender", Vector2(45, 275), false)

	# Rival Crimson Raiding Band across the bridge
	spawn_rival_raid()
	# Roaming World Boss
	spawn_world_boss()

func spawn_rival_raid() -> void:
	var base := Vector2(210, -240)
	_spawn_unit("Crimson Marauder", "warrior", base + Vector2(-40, 20), true)
	_spawn_unit("Crimson Marauder", "warrior", base + Vector2(35, 30), true)
	_spawn_unit("Ash Archer", "archer", base + Vector2(-15, -25), true)
	_spawn_unit("Pyro Zealot", "fire_bender", base + Vector2(55, -15), true)
	_update_hud()

func spawn_world_boss() -> void:
	var boss_choices := ["magma_behemoth", "mammoth", "thunder_roc", "leviathan"]
	var b_key: String = boss_choices[randi() % boss_choices.size()]
	var b_pos := Vector2(-380, -260)
	_spawn_unit("World Boss (" + b_key.capitalize() + ")", "warrior", b_pos, true, true, b_key)
	_update_hud()

func _on_unit_died(u: Unit25D, _killer: Unit25D) -> void:
	units.erase(u)
	selected_units.erase(u)
	if u.is_enemy:
		resources["gold"] += 160 if u.is_boss else 24
	if u.is_boss:
		trigger_combat_shake(14.0, Vector2.DOWN, 0.06)
		spawn_vfx_burst("meteor_impact", u.global_position, 2.2)
		spawn_physics_rubble(u.global_position, 10, "stone")
		spawn_gpu_sparks(u.global_position, Color(1.0, 0.55, 0.14), 28)
		impulse_trees_radial(u.global_position, 260.0, 2.5)
	_update_hud()

func spawn_gpu_sparks(world_pos: Vector2, col: Color, count: int = 18) -> void:
	var gp := GPUParticles2D.new()
	gp.position = world_pos
	gp.amount = count
	gp.one_shot = true
	gp.explosiveness = 0.92
	gp.lifetime = 0.45
	var pmat := ParticleProcessMaterial.new()
	pmat.direction = Vector3(0.0, -1.0, 0.0)
	pmat.spread = 180.0
	pmat.initial_velocity_min = 95.0
	pmat.initial_velocity_max = 260.0
	pmat.gravity = Vector3(0.0, 320.0, 0.0)
	pmat.scale_min = 2.5
	pmat.scale_max = 5.0
	pmat.color = col
	gp.process_material = pmat
	vfx_layer.add_child(gp)
	gp.emitting = true
	get_tree().create_timer(0.65).timeout.connect(func(): if is_instance_valid(gp): gp.queue_free())

func spawn_physics_rubble(world_pos: Vector2, count: int = 8, kind: String = "stone") -> void:
	# Actual Godot RigidBody2D bouncing masonry blocks / timber / iron splinters!
	for i in range(count):
		while rubble_bodies.size() >= 48:
			var old: RigidBody2D = rubble_bodies.pop_front()
			if is_instance_valid(old):
				old.queue_free()
		var rb := RigidBody2D.new()
		rb.position = world_pos + Vector2(randf_range(-14.0, 14.0), randf_range(-10.0, 10.0))
		rb.collision_layer = 2
		rb.collision_mask = 2
		rb.gravity_scale = 0.0
		rb.linear_damp = 2.6
		rb.angular_damp = 2.2
		var pmat := PhysicsMaterial.new()
		pmat.bounce = 0.52
		pmat.friction = 0.45
		rb.physics_material_override = pmat

		var cs := CollisionShape2D.new()
		var rect_shape := RectangleShape2D.new()
		var sz := Vector2(randf_range(7.0, 13.0), randf_range(5.0, 10.0))
		rect_shape.size = sz
		cs.shape = rect_shape
		rb.add_child(cs)

		var vis := Polygon2D.new()
		var hw := sz.x * 0.5
		var hh := sz.y * 0.5
		vis.polygon = PackedVector2Array([Vector2(-hw, -hh), Vector2(hw, -hh), Vector2(hw, hh), Vector2(-hw, hh)])
		vis.color = Color(0.88, 0.72, 0.25) if kind == "shield" else (Color(0.48, 0.30, 0.14) if kind == "timber" else Color(0.48, 0.45, 0.42))
		rb.add_child(vis)

		entities_layer.add_child(rb)
		var ang := randf() * TAU
		rb.apply_central_impulse(Vector2.from_angle(ang) * randf_range(120.0, 290.0))
		rb.apply_torque_impulse(randf_range(-420.0, 420.0))
		rubble_bodies.append(rb)

func trigger_sword_clash(attacker: Unit25D, defender: Unit25D) -> void:
	# Anime Sword-Lock Parry with 0.22x Slow-Mo Time Dilation + GPU Sparks + RigidBody2D Splinters!
	var mid := (attacker.global_position + defender.global_position) * 0.5
	Engine.time_scale = 0.22
	_slowmo_end_msec = Time.get_ticks_msec() + 185
	var sep := (defender.global_position - attacker.global_position).normalized()
	if sep.length() < 0.1:
		sep = Vector2.RIGHT
	attacker.knock_vel -= sep * 155.0
	defender.knock_vel += sep * 155.0
	attacker.hit_stop_timer = maxf(attacker.hit_stop_timer, 0.04)
	defender.hit_stop_timer = maxf(defender.hit_stop_timer, 0.04)
	spawn_vfx_burst("shield_shatter", mid + Vector2(0, -14), 1.35)
	spawn_gpu_sparks(mid + Vector2(0, -16), Color(1.0, 0.92, 0.35), 26)
	spawn_physics_rubble(mid, 5, "shield")
	trigger_combat_shake(10.0, sep, 0.055)
	impulse_trees_radial(mid, 200.0, 2.0)

func spawn_afterimage(world_pos: Vector2, col: Color, rot: float = 0.0) -> void:
	if afterimages.size() >= 40:
		afterimages.pop_front()
	afterimages.append({"pos": world_pos, "color": col, "rot": rot, "t": 0.0, "duration": 0.28})

func spawn_skid_mark(p1: Vector2, p2: Vector2, on_ice: bool = false) -> void:
	if skid_marks.size() >= 60:
		skid_marks.pop_front()
	skid_marks.append({
		"p1": p1,
		"p2": p2,
		"color": Color(0.86, 0.95, 1.0, 0.72) if on_ice else Color(0.36, 0.26, 0.18, 0.55),
		"t": 0.0,
		"duration": 3.5,
	})

func spawn_ice_patch(world_pos: Vector2, radius: float = 68.0) -> void:
	if ice_patches.size() >= 18:
		ice_patches.pop_front()
	ice_patches.append({"pos": world_pos, "radius": radius, "t": 0.0, "duration": 18.0})

func is_on_ice(world_pos: Vector2) -> bool:
	for ip in ice_patches:
		if world_pos.distance_to(ip["pos"]) <= float(ip["radius"]):
			return true
	return false

func check_domino_bowling(flying_unit: Unit25D) -> void:
	for other in units:
		if not is_instance_valid(other) or other == flying_unit or other.hp <= 0.0 or other._domino_cd > 0.0:
			continue
		if other.global_position.distance_to(flying_unit.global_position) < 28.0:
			other._domino_cd = 0.7
			other.apply_damage(18.0, flying_unit.global_position, 195.0, flying_unit)
			spawn_gpu_sparks(other.global_position, Color(0.95, 0.85, 0.65), 10)

func find_nearest_enemy(seeker: Unit25D, max_dist: float) -> Unit25D:
	var best: Unit25D = null
	var best_d := max_dist
	for other in units:
		if not is_instance_valid(other) or other == seeker or other.hp <= 0.0:
			continue
		if other.is_enemy == seeker.is_enemy:
			continue
		var d := seeker.global_position.distance_to(other.global_position)
		if d < best_d:
			best_d = d
			best = other
	return best

func spawn_projectile(shooter: Unit25D, target: Unit25D, dmg: float, col: Color, kind: String) -> void:
	projectiles.append({
		"start": shooter.global_position + Vector2(0, -18),
		"pos": shooter.global_position + Vector2(0, -18),
		"target_pos": target.global_position + Vector2(0, -14),
		"target_ref": target,
		"shooter": shooter,
		"damage": dmg,
		"color": col,
		"kind": kind,
		"t": 0.0,
		"duration": maxf(0.28, shooter.global_position.distance_to(target.global_position) / 360.0),
	})

func spawn_vfx_burst(vfx_key: String, world_pos: Vector2, scale_mult: float = 1.4) -> void:
	var pack := BlenderAssets.get_vfx_pack(vfx_key)
	if pack.is_empty() or pack.get("tex") == null:
		return
	var sp := Sprite2D.new()
	sp.texture = pack["tex"]
	sp.region_enabled = true
	sp.position = world_pos
	sp.scale = Vector2(scale_mult, scale_mult)
	vfx_layer.add_child(sp)
	vfx_bursts.append({"sprite": sp, "pack": pack, "t": 0.0, "duration": 0.65})

func impulse_trees_radial(center: Vector2, radius: float, strength: float) -> void:
	for tr in trees:
		var node: Sprite2D = tr["node"]
		var diff := node.global_position - center
		var dist := diff.length()
		if dist < radius:
			var falloff := 1.0 - dist / radius
			var sign_x := 1.0 if diff.x >= 0.0 else -1.0
			tr["vel"] += sign_x * strength * falloff * 3.2
	# Whip every nearby Hero/Bender/Archer Verlet cape & Citadel banner outward radially!
	for u in units:
		if is_instance_valid(u):
			var d := u.global_position - center
			if d.length() < radius * 1.25:
				var f := 1.0 - d.length() / (radius * 1.25)
				u.impulse_cloak(d.normalized() * strength * f * 18.0)
	for bn in banners:
		var d: Vector2 = bn["anchor"] - center
		if d.length() < radius * 1.3:
			var f := 1.0 - d.length() / (radius * 1.3)
			var bnodes: Array = bn["nodes"]
			for bi in range(1, bnodes.size()):
				bnodes[bi] += d.normalized() * strength * f * 18.0 * (float(bi) / 4.0)
	for gt in grass_tufts:
		var d: Vector2 = gt["pos"] - center
		if d.length() < radius:
			var f := 1.0 - d.length() / radius
			gt["vel"] += (1.0 if d.x >= 0.0 else -1.0) * strength * f * 5.0

func trigger_combat_shake(amount: float, dir: Vector2, zoom_punch: float = 0.0) -> void:
	if is_instance_valid(camera) and camera.has_method("add_directional_shake"):
		camera.add_directional_shake(amount, dir, zoom_punch)

func resolve_boss_slam(boss: Unit25D, radius: float) -> void:
	spawn_vfx_burst("fire_burst", boss.global_position, 2.0)
	spawn_physics_rubble(boss.global_position, 8, "stone")
	spawn_gpu_sparks(boss.global_position, Color(1.0, 0.48, 0.14), 22)
	trigger_combat_shake(12.0, Vector2.DOWN, 0.05)
	impulse_trees_radial(boss.global_position, 240.0, 2.4)
	for u in units.duplicate():
		if not is_instance_valid(u) or u.is_enemy == boss.is_enemy:
			continue
		if u.global_position.distance_to(boss.global_position) <= radius:
			u.apply_damage(65.0, boss.global_position, 260.0, boss)

func trigger_one_ring_dominion() -> void:
	var caster := hero_unit if is_instance_valid(hero_unit) else (selected_units[0] if selected_units.size() > 0 else null)
	if caster == null:
		return
	spawn_vfx_burst("ring_shockwave", caster.global_position, 2.6)
	spawn_gpu_sparks(caster.global_position, Color(1.0, 0.84, 0.20), 30)
	spawn_physics_rubble(caster.global_position, 6, "stone")
	trigger_combat_shake(13.0, Vector2.UP, 0.055)
	impulse_trees_radial(caster.global_position, 290.0, 2.8)
	for u in units.duplicate():
		if is_instance_valid(u) and u.is_enemy and u.global_position.distance_to(caster.global_position) < 260.0:
			u.apply_damage(145.0, caster.global_position, 300.0, caster)

func trigger_meteor_drop() -> void:
	var target_pos := get_global_mouse_position()
	if is_instance_valid(hero_unit) and hero_unit.global_position.distance_to(target_pos) > 900.0:
		target_pos = hero_unit.global_position + Vector2(120, -40)
	spawn_vfx_burst("meteor_impact", target_pos, 2.5)
	spawn_physics_rubble(target_pos, 10, "stone")
	spawn_gpu_sparks(target_pos, Color(1.0, 0.42, 0.08), 32)
	trigger_combat_shake(15.0, Vector2.DOWN, 0.065)
	impulse_trees_radial(target_pos, 280.0, 3.0)
	for u in units.duplicate():
		if is_instance_valid(u) and u.is_enemy and u.global_position.distance_to(target_pos) < 190.0:
			u.apply_damage(220.0, target_pos, 320.0, hero_unit)

func trigger_earth_pillar() -> void:
	var target_pos := get_global_mouse_position()
	if is_instance_valid(hero_unit) and hero_unit.global_position.distance_to(target_pos) > 900.0:
		target_pos = hero_unit.global_position + Vector2(110, 0)
	spawn_vfx_burst("earth_pillar", target_pos, 2.2)
	spawn_physics_rubble(target_pos, 9, "stone")
	spawn_gpu_sparks(target_pos, Color(0.86, 0.64, 0.36), 20)
	trigger_combat_shake(11.0, Vector2.UP, 0.042)
	impulse_trees_radial(target_pos, 220.0, 2.4)
	for u in units.duplicate():
		if is_instance_valid(u) and u.is_enemy and u.global_position.distance_to(target_pos) < 155.0:
			u.apply_damage(115.0, target_pos, 290.0, hero_unit)

func trigger_tsunami_ice() -> void:
	var target_pos := get_global_mouse_position()
	if is_instance_valid(hero_unit) and hero_unit.global_position.distance_to(target_pos) > 900.0:
		target_pos = hero_unit.global_position + Vector2(110, 0)
	spawn_vfx_burst("tsunami_wave", target_pos, 2.3)
	spawn_ice_patch(target_pos, 82.0)
	spawn_gpu_sparks(target_pos, Color(0.45, 0.88, 1.0), 24)
	trigger_combat_shake(8.5, Vector2.RIGHT, 0.03)
	impulse_trees_radial(target_pos, 240.0, 2.2)
	for u in units.duplicate():
		if is_instance_valid(u) and u.is_enemy and u.global_position.distance_to(target_pos) < 165.0:
			u.apply_damage(95.0, target_pos, 245.0, hero_unit)

func cycle_weather_mode() -> void:
	weather_mode = (weather_mode + 1) % WEATHER_NAMES.size()
	_apply_weather_mode()
	_update_hud()

func _apply_weather_mode() -> void:
	if _weather_particles == null:
		return
	var pmat: ParticleProcessMaterial = _weather_particles.process_material
	if weather_mode == 0:
		_weather_particles.emitting = false
	elif weather_mode == 1:
		_weather_particles.emitting = true
		pmat.initial_velocity_min = 420.0
		pmat.initial_velocity_max = 580.0
		pmat.color = Color(0.68, 0.86, 1.0, 0.68)
		pmat.scale_min = 2.0
		pmat.scale_max = 3.5
	else:
		_weather_particles.emitting = true
		pmat.initial_velocity_min = 65.0
		pmat.initial_velocity_max = 125.0
		pmat.color = Color(0.92, 0.97, 1.0, 0.88)
		pmat.scale_min = 3.0
		pmat.scale_max = 5.5
		if is_instance_valid(hero_unit):
			spawn_ice_patch(hero_unit.global_position + Vector2(0, -80), 92.0)

func cycle_lighting_mode() -> void:
	lighting_mode = (lighting_mode + 1) % LIGHTING_PRESETS.size()
	_apply_lighting_mode()
	_update_hud()

func _apply_lighting_mode() -> void:
	var p: Dictionary = LIGHTING_PRESETS[lighting_mode]
	world_modulate.color = p["ambient"]
	sun_light.color = p["sun_color"]
	sun_light.energy = p["sun_energy"]

func focus_hero() -> void:
	if is_instance_valid(hero_unit):
		camera.follow_target = hero_unit
		_select_single(hero_unit)

func toggle_pause() -> void:
	paused = not paused
	get_tree().paused = paused
	_update_hud()

func _select_single(u: Unit25D) -> void:
	for s in selected_units:
		if is_instance_valid(s):
			s.selected = false
	selected_units.clear()
	if is_instance_valid(u):
		u.selected = true
		selected_units.append(u)
	_update_hud()

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("cycle_lighting"):
		cycle_lighting_mode()
	elif event.is_action_pressed("focus_hero"):
		focus_hero()
	elif event.is_action_pressed("power_dominion"):
		trigger_one_ring_dominion()
	elif event.is_action_pressed("power_meteor"):
		trigger_meteor_drop()
	elif event.is_action_pressed("power_earth"):
		trigger_earth_pillar()
	elif event.is_action_pressed("power_tsunami"):
		trigger_tsunami_ice()
	elif event.is_action_pressed("cycle_weather"):
		cycle_weather_mode()
	elif event.is_action_pressed("toggle_3d_scene"):
		switch_to_3d_world()
	elif event.is_action_pressed("quick_save"):
		save_game_state()
	elif event.is_action_pressed("quick_load"):
		load_game_state()
	elif event.is_action_pressed("toggle_pause"):
		toggle_pause()

	if event is InputEventMouseButton:
		var mpos := get_global_mouse_position()
		if not build_mode_type.is_empty():
			if event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
				_try_confirm_build(mpos)
			elif event.button_index == MOUSE_BUTTON_RIGHT and event.pressed:
				cancel_build_mode()
			return
		if event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed:
				_lasso_active = true
				_lasso_start = mpos
				_lasso_end = mpos
			else:
				_lasso_active = false
				_lasso_end = mpos
				_resolve_left_selection()
		elif event.button_index == MOUSE_BUTTON_RIGHT and event.pressed:
			_issue_right_click_command(mpos)
	elif event is InputEventMouseMotion and _lasso_active:
		_lasso_end = get_global_mouse_position()

func _resolve_left_selection() -> void:
	var drag_dist := _lasso_start.distance_to(_lasso_end)
	if drag_dist < 10.0:
		var best: Unit25D = null
		var best_d := 44.0
		for u in units:
			if is_instance_valid(u) and not u.is_enemy:
				var d := u.global_position.distance_to(_lasso_end)
				if d < best_d:
					best_d = d
					best = u
		if best != null:
			_select_single(best)
	else:
		var rect := Rect2(_lasso_start, _lasso_end - _lasso_start).abs()
		for s in selected_units:
			if is_instance_valid(s):
				s.selected = false
		selected_units.clear()
		for u in units:
			if is_instance_valid(u) and not u.is_enemy and rect.has_point(u.global_position):
				u.selected = true
				selected_units.append(u)
		_update_hud()

func _issue_right_click_command(world_pos: Vector2) -> void:
	if selected_units.is_empty():
		return
	var clicked_enemy: Unit25D = null
	for u in units:
		if is_instance_valid(u) and u.is_enemy and u.global_position.distance_to(world_pos) < (52.0 if u.is_boss else 34.0):
			clicked_enemy = u
			break
	var count := selected_units.size()
	for idx in range(count):
		var u := selected_units[idx]
		if not is_instance_valid(u):
			continue
		if clicked_enemy != null:
			u.command_attack(clicked_enemy)
		else:
			var ang := (float(idx) / maxf(1.0, float(count))) * TAU
			var spread := Vector2(cos(ang), sin(ang) * 0.65) * (0.0 if count == 1 else 26.0)
			u.command_move(world_pos + spread)
	order_pings.append({
		"pos": world_pos,
		"color": Color(0.96, 0.26, 0.36) if clicked_enemy != null else Color(0.29, 0.87, 0.50),
		"t": 0.0,
		"duration": 0.55,
	})

func _process(delta: float) -> void:
	# Recover smoothly from Sword-Clash slow-motion time dilation via wall clock
	if _slowmo_end_msec > 0 and Time.get_ticks_msec() >= _slowmo_end_msec:
		Engine.time_scale = 1.0
		_slowmo_end_msec = 0

	if _weather_particles != null and is_instance_valid(camera):
		_weather_particles.global_position = camera.global_position + Vector2(0, -240)

	# Update Ghost Building Placement Preview cursor
	if not build_mode_type.is_empty() and _ghost_sprite != null and is_instance_valid(_ghost_sprite):
		var mpos := get_global_mouse_position()
		var snapped := Vector2(roundf(mpos.x / 32.0) * 32.0, roundf(mpos.y / 32.0) * 32.0)
		_ghost_sprite.global_position = snapped
		_ghost_sprite.modulate = Color(0.35, 1.0, 0.45, 0.65) if _can_afford_and_place(build_mode_type, snapped) else Color(1.0, 0.25, 0.25, 0.65)

	if paused:
		queue_redraw()
		return
	var dt := minf(0.05, delta)

	# Passive RTS Economy Resource Gathering Tick
	_gather_timer -= dt
	if _gather_timer <= 0.0:
		_gather_timer = 2.5
		resources["wood"] += 12
		resources["stone"] += 8
		resources["gold"] += 10
		resources["food"] += 10
		_update_hud()
	var t_sec := Time.get_ticks_msec() * 0.001

	# Step Live 4-Node Verlet Citadel & Tower Banners
	var wind_x := 46.0 if weather_mode > 0 else 28.0
	for bn in banners:
		var bnodes: Array = bn["nodes"]
		var bprev: Array = bn["prev"]
		var anc: Vector2 = bn["anchor"]
		bnodes[0] = anc
		var gust := Vector2(wind_x + sin(t_sec * 4.5 + anc.x * 0.04) * 18.0, 6.0 + cos(t_sec * 7.2 + anc.x * 0.05) * 8.0)
		for bi in range(1, bnodes.size()):
			var cur: Vector2 = bnodes[bi]
			var prv: Vector2 = bprev[bi]
			bprev[bi] = cur
			bnodes[bi] = cur + (cur - prv) * 0.84 + gust * dt
		for _it in range(2):
			bnodes[0] = anc
			for bi in range(bnodes.size() - 1):
				var d: Vector2 = bnodes[bi + 1] - bnodes[bi]
				var dist := maxf(0.001, d.length())
				bnodes[bi + 1] -= d * ((dist - 8.0) / dist) * (1.0 if bi == 0 else 0.72)

	# Step Interactive Parted Grass & Wheat Tufts
	for gt in grass_tufts:
		var gpos: Vector2 = gt["pos"]
		var torque := sin(t_sec * 2.8 + gpos.x * 0.03) * (0.35 if weather_mode > 0 else 0.16)
		for u in units:
			if is_instance_valid(u) and u.z_height < 12.0:
				var d := gpos - u.global_position
				if d.length() < 34.0:
					torque += (1.0 if d.x >= 0.0 else -1.0) * (1.0 - d.length() / 34.0) * 4.0
		var acc := -42.0 * float(gt["bend"]) - 6.5 * float(gt["vel"]) + torque * 10.0
		gt["vel"] = float(gt["vel"]) + acc * dt
		gt["bend"] = clampf(float(gt["bend"]) + float(gt["vel"]) * dt, -0.85, 0.85)

	for arr in [ice_patches, skid_marks, afterimages]:
		for i in range(arr.size() - 1, -1, -1):
			arr[i]["t"] = float(arr[i]["t"]) + dt
			if float(arr[i]["t"]) >= float(arr[i]["duration"]):
				arr.remove_at(i)

	# Patrol War Galley along the river
	if is_instance_valid(war_galley):
		war_galley.position.x += 42.0 * dt
		if war_galley.position.x > 980.0:
			war_galley.position.x = -980.0
		war_galley.position.y = -108.0 + sin(Time.get_ticks_msec() * 0.004) * 3.0

	# Step spring-damper tree shockwave oscillators
	for tr in trees:
		var ang: float = tr["angle"]
		var vel: float = tr["vel"]
		if absf(ang) > 0.001 or absf(vel) > 0.001:
			var acc := -38.0 * ang - 5.2 * vel
			vel += acc * dt
			ang = clampf(ang + vel * dt, -0.5, 0.5)
			tr["angle"] = ang
			tr["vel"] = vel
			tr["mat"].set_shader_parameter("spring_angle", ang)

	# Step parabolic arrows & elemental projectiles
	for i in range(projectiles.size() - 1, -1, -1):
		var p: Dictionary = projectiles[i]
		p["t"] += dt
		var u_t := clampf(p["t"] / maxf(0.05, p["duration"]), 0.0, 1.0)
		var arc_y := -sin(u_t * PI) * 56.0
		p["pos"] = p["start"].lerp(p["target_pos"], u_t) + Vector2(0, arc_y)
		if u_t >= 1.0:
			var foe = p["target_ref"]
			if is_instance_valid(foe) and foe.hp > 0.0:
				foe.apply_damage(p["damage"], p["start"], 110.0, p["shooter"])
				if p["kind"] == "fire_bender":
					spawn_vfx_burst("fire_burst", foe.global_position, 0.9)
				elif p["kind"] == "mystic_bender":
					spawn_vfx_burst("water_splash", foe.global_position, 0.9)
			projectiles.remove_at(i)

	# Step Blender 4x4 VFX flipbooks
	for i in range(vfx_bursts.size() - 1, -1, -1):
		var vb: Dictionary = vfx_bursts[i]
		vb["t"] += dt
		var prog := vb["t"] / vb["duration"]
		if prog >= 1.0:
			vb["sprite"].queue_free()
			vfx_bursts.remove_at(i)
		else:
			var pk: Dictionary = vb["pack"]
			var cols: int = maxi(1, int(pk["cols"]))
			var f_idx := mini(int(pk["frames"]) - 1, int(floor(prog * float(pk["frames"]))))
			var col := f_idx % cols
			var row := int(floor(float(f_idx) / float(cols)))
			vb["sprite"].region_rect = Rect2(col * int(pk["cell_w"]), row * int(pk["cell_h"]), int(pk["cell_w"]), int(pk["cell_h"]))

	for i in range(order_pings.size() - 1, -1, -1):
		order_pings[i]["t"] += dt
		if order_pings[i]["t"] >= order_pings[i]["duration"]:
			order_pings.remove_at(i)

	queue_redraw()

func _draw() -> void:
	# Draw Low-Friction Translucent Ice Patches
	for ip in ice_patches:
		var a := clampf(1.0 - float(ip["t"]) / float(ip["duration"]), 0.0, 1.0)
		var r := float(ip["radius"])
		var p: Vector2 = ip["pos"]
		draw_set_transform(p, 0.0, Vector2(1.0, 0.48))
		draw_circle(Vector2.ZERO, r, Color(0.72, 0.90, 1.0, 0.38 * a))
		draw_arc(Vector2.ZERO, r, 0.0, TAU, 32, Color(0.94, 0.98, 1.0, 0.82 * a), 2.2)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# Draw Ground-Bounce & Ice Skid Marks
	for sk in skid_marks:
		var a := clampf(1.0 - float(sk["t"]) / float(sk["duration"]), 0.0, 1.0)
		var c: Color = sk["color"]
		c.a *= a
		draw_line(sk["p1"], sk["p2"], c, 3.2)

	# Draw Interactive Parted Grass & Crop Waves
	for gt in grass_tufts:
		var gp: Vector2 = gt["pos"]
		var b: float = gt["bend"]
		var col := Color(0.86, 0.72, 0.28, 0.78) if gt["is_crop"] else Color(0.30, 0.62, 0.24, 0.68)
		for k in range(-1, 2):
			var base_p := gp + Vector2(k * 4.5, 0.0)
			var tip_p := base_p + Vector2(b * 14.0, -11.0 if gt["is_crop"] else -8.0)
			draw_line(base_p, tip_p, col, 1.8)

	# Draw Dash & Combo-Finisher Afterimage Silhouettes
	for gh in afterimages:
		var a := clampf(1.0 - float(gh["t"]) / float(gh["duration"]), 0.0, 1.0) * 0.48
		var c: Color = gh["color"]
		c.a = a
		draw_circle(gh["pos"] + Vector2(0, -18), 9.0, c)
		draw_circle(gh["pos"] + Vector2(0, -32), 5.5, c)

	# Draw Live 4-Node Verlet Citadel & Tower Banners
	for bn in banners:
		var bnodes: Array = bn["nodes"]
		var anc: Vector2 = bn["anchor"]
		draw_line(anc + Vector2(0, 18), anc, Color(0.45, 0.42, 0.38), 2.0)
		var pts := PackedVector2Array()
		for bi in range(bnodes.size()):
			pts.append(bnodes[bi])
		for bi in range(bnodes.size() - 1, -1, -1):
			pts.append(bnodes[bi] + Vector2(0, 8.0 * (1.0 - bi * 0.16)))
		draw_colored_polygon(pts, bn["color"])

	# Draw active parabolic arrows & elemental blasts
	for p in projectiles:
		var col: Color = p["color"]
		draw_circle(p["pos"], 4.8 if p["kind"] != "arrow" else 3.2, col)
		draw_circle(p["pos"], 2.0, Color.WHITE)

	# Draw tactical move/attack order pings
	for ping in order_pings:
		var t := ping["t"] / ping["duration"]
		var c: Color = ping["color"]
		c.a = 1.0 - t
		draw_arc(ping["pos"], 8.0 + t * 28.0, 0.0, TAU, 24, c, 2.2)

	# Draw marquee RTS selection box
	if _lasso_active and _lasso_start.distance_to(_lasso_end) > 8.0:
		var r := Rect2(_lasso_start, _lasso_end - _lasso_start).abs()
		draw_rect(r, Color(0.29, 0.87, 0.50, 0.16), true)
		draw_rect(r, Color(0.29, 0.87, 0.50, 0.9), false, 2.0)

func _update_hud() -> void:
	if is_instance_valid(hud) and hud.has_method("refresh"):
		var friendly := 0
		var hostile := 0
		for u in units:
			if is_instance_valid(u):
				if u.is_enemy:
					hostile += 1
				else:
					friendly += 1
		var mode_name: String = LIGHTING_PRESETS[lighting_mode]["name"]
		var w_name: String = WEATHER_NAMES[weather_mode]
		hud.refresh(friendly, hostile, selected_units.size(), mode_name, paused, w_name, resources, _status_banner)
