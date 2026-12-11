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
var projectiles: Array[Dictionary] = []
var vfx_bursts: Array[Dictionary] = []
var order_pings: Array[Dictionary] = []
var war_galley: Sprite2D = null

var lighting_mode: int = 0 # 0=Noon, 1=Golden Sunset, 2=Starlit Night, 3=Blood Moon
var paused: bool = false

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
	_build_terrain_and_river()
	_build_city_buildings()
	_build_forest_and_ores()
	_spawn_initial_armies()
	_apply_lighting_mode()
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
		var pack := BlenderAssets.get_building_pack(s[0])
		if pack.is_empty() or pack.get("canvas_tex") == null:
			continue
		var holder := Node2D.new()
		holder.position = s[1]

		var sp := Sprite2D.new()
		sp.texture = pack["canvas_tex"]
		sp.scale = Vector2(0.58, 0.58)
		sp.offset = Vector2(0, -82)
		var mat := ShaderMaterial.new()
		mat.shader = FACTION_SHADER
		mat.set_shader_parameter("faction_color", s[2])
		if pack.get("mask_tex") != null:
			mat.set_shader_parameter("mask_tex", pack["mask_tex"])
			mat.set_shader_parameter("has_mask", 1.0)
		else:
			mat.set_shader_parameter("has_mask", 0.0)
		mat.set_shader_parameter("outline_px", 0.9)
		sp.material = mat
		holder.add_child(sp)

		# Flickering HD-2D PointLight2D illuminating Blender normal maps on Citadels, Forges & Towers
		if s[3]:
			var pl := PointLight2D.new()
			pl.texture = BlenderAssets.make_radial_light_texture(256)
			pl.position = Vector2(0, -34)
			pl.texture_scale = 2.0
			pl.color = Color(1.0, 0.62, 0.24) if s[0] != "shrine" else Color(1.0, 0.85, 0.28)
			pl.energy = 1.25
			pl.height = 56.0
			holder.add_child(pl)

		entities_layer.add_child(holder)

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

func _spawn_unit(u_name: String, arch: String, pos: Vector2, enemy: bool, boss: bool = false, b_key: String = "") -> Unit25D:
	var u: Unit25D = UNIT_SCRIPT.new()
	u.unit_name = u_name
	u.archetype = arch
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

	u.setup(self)
	u.died.connect(_on_unit_died)
	entities_layer.add_child(u)
	units.append(u)
	return u

func _spawn_initial_armies() -> void:
	hero_unit = _spawn_unit("Hero t101s", "hero_t101s", Vector2(0, 220), false)
	_spawn_unit("Royal Vanguard", "warrior", Vector2(-65, 235), false)
	_spawn_unit("Shieldbearer", "warrior", Vector2(65, 235), false)
	_spawn_unit("Elven Ranger", "archer", Vector2(-110, 265), false)
	_spawn_unit("Longbowman", "archer", Vector2(110, 265), false)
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
	if u.is_boss:
		trigger_combat_shake(14.0, Vector2.DOWN, 0.06)
		spawn_vfx_burst("meteor_impact", u.global_position, 2.2)
		impulse_trees_radial(u.global_position, 260.0, 2.5)
	_update_hud()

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

func trigger_combat_shake(amount: float, dir: Vector2, zoom_punch: float = 0.0) -> void:
	if is_instance_valid(camera) and camera.has_method("add_directional_shake"):
		camera.add_directional_shake(amount, dir, zoom_punch)

func resolve_boss_slam(boss: Unit25D, radius: float) -> void:
	spawn_vfx_burst("fire_burst", boss.global_position, 2.0)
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
	trigger_combat_shake(15.0, Vector2.DOWN, 0.065)
	impulse_trees_radial(target_pos, 280.0, 3.0)
	for u in units.duplicate():
		if is_instance_valid(u) and u.is_enemy and u.global_position.distance_to(target_pos) < 190.0:
			u.apply_damage(220.0, target_pos, 320.0, hero_unit)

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
	elif event.is_action_pressed("toggle_pause"):
		toggle_pause()

	if event is InputEventMouseButton:
		var mpos := get_global_mouse_position()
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
	if paused:
		queue_redraw()
		return
	var dt := minf(0.05, delta)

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
		hud.refresh(friendly, hostile, selected_units.size(), mode_name, paused)
