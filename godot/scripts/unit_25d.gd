extends CharacterBody2D
class_name Unit25D
## 2.5D HD-2D Articulated Combat Unit / World Boss driven by Blender Atlases + Normal Maps

signal died(unit: Unit25D, killer: Unit25D)

@export var unit_name: String = "Warrior"
@export var archetype: String = "warrior" # hero_t101s | warrior | archer | fire_bender | mystic_bender
@export var mount_type: String = "" # "" | "warhorse" | "drake"
@export var is_enemy: bool = false
@export var is_boss: bool = false
@export var boss_key: String = "magma_behemoth"
@export var faction_color: Color = Color(0.18, 0.45, 0.88)

@export var max_hp: float = 220.0
@export var attack_damage: float = 24.0
@export var move_speed: float = 128.0
@export var attack_range: float = 48.0
@export var heart_rate_bpm: float = 76.0

var hp: float = 220.0
var selected: bool = false
var order_target: Vector2 = Vector2.ZERO
var has_move_order: bool = false
var target_unit: Unit25D = null

var knock_vel: Vector2 = Vector2.ZERO
var z_height: float = 0.0
var vz: float = 0.0
var hit_stop_timer: float = 0.0
var hit_flash_timer: float = 0.0
var swing_timer: float = 0.0
var attack_cd: float = 0.0
var combo_step: int = 0
var windup_timer: float = 0.0
var telegraph_timer: float = 0.0
var telegraph_radius: float = 115.0

var _dir_str: String = "SE"
var _anim_state: String = "idle"
var _state_time: float = 0.0
var _squash: Vector2 = Vector2.ONE
var _lean_angle: float = 0.0
var _tumble_angle: float = 0.0
var _tumble_vel: float = 0.0
var _slash_angle: float = 0.0
var _slash_alpha: float = 0.0
var _clash_cd: float = 0.0
var _domino_cd: float = 0.0
var _afterimage_cd: float = 0.0
var _on_ice: bool = false
var _cloak_nodes: Array[Vector2] = []
var _cloak_prev: Array[Vector2] = []

var _mount_sprite: Sprite2D = null
var _mount_pack: Dictionary = {}
var _sprite: Sprite2D
var _shader_mat: ShaderMaterial
var _pack: Dictionary = {}
var _row_map: Dictionary = {}
var _aura_light: PointLight2D = null
var _world: Node = null

const FACTION_SHADER := preload("res://shaders/faction_hd2d.gdshader")

func setup(world_ref: Node) -> void:
	_world = world_ref
	hp = max_hp

func _ready() -> void:
	hp = max_hp
	if not mount_type.is_empty():
		_mount_sprite = Sprite2D.new()
		_mount_sprite.centered = true
		_mount_sprite.region_enabled = true
		add_child(_mount_sprite)
	_sprite = Sprite2D.new()
	_sprite.centered = true
	_sprite.region_enabled = true
	add_child(_sprite)

	# Initialize 4-node Verlet Cape / Archer Scarf in world coordinates
	if archetype == "hero_t101s" or archetype == "fire_bender" or archetype == "mystic_bender" or archetype == "archer":
		for i in range(4):
			var p := global_position + Vector2(-i * 6.0, 0.0)
			_cloak_nodes.append(p)
			_cloak_prev.append(p)

	var col := CollisionShape2D.new()
	var shape := CircleShape2D.new()
	shape.radius = 22.0 if is_boss else 11.0
	col.shape = shape
	add_child(col)

	_load_blender_visuals()

	# Dynamic HD-2D PointLight2D on Ring-Bearer Hero, Firebenders & Magma Bosses
	if archetype == "hero_t101s" or archetype == "fire_bender" or (is_boss and boss_key == "magma_behemoth"):
		_aura_light = PointLight2D.new()
		_aura_light.texture = BlenderAssets.make_radial_light_texture(256)
		_aura_light.position = Vector2(0, -24)
		_aura_light.texture_scale = 1.8 if (archetype == "hero_t101s" or is_boss) else 1.35
		_aura_light.color = Color(1.0, 0.82, 0.25) if archetype == "hero_t101s" else Color(1.0, 0.45, 0.12)
		_aura_light.energy = 1.35
		_aura_light.height = 42.0
		_aura_light.shadow_enabled = true
		_aura_light.shadow_filter = PointLight2D.SHADOW_FILTER_PCF5
		add_child(_aura_light)

func _load_blender_visuals() -> void:
	if is_boss:
		_pack = BlenderAssets.get_boss_pack(boss_key)
		if not _pack.is_empty() and _pack.get("tex") != null:
			_sprite.texture = _pack["tex"]
			_sprite.offset = Vector2(0, -64)
			_sprite.scale = Vector2(0.82, 0.82)
			_shader_mat = ShaderMaterial.new()
			_shader_mat.shader = FACTION_SHADER
			_shader_mat.set_shader_parameter("has_mask", 0.0)
			_shader_mat.set_shader_parameter("outline_px", 1.3)
			_sprite.material = _shader_mat
		return

	if not mount_type.is_empty() and _mount_sprite != null:
		_mount_pack = BlenderAssets.get_mount_pack(mount_type)
		if not _mount_pack.is_empty() and _mount_pack.get("canvas_tex") != null:
			_mount_sprite.texture = _mount_pack["canvas_tex"]
			_mount_sprite.scale = Vector2(0.66, 0.66) if mount_type == "drake" else Vector2(0.56, 0.56)
			_mount_sprite.offset = Vector2(0, -48)

	_pack = BlenderAssets.get_archetype_pack(archetype)
	if not _pack.is_empty() and _pack.get("canvas_tex") != null:
		_sprite.texture = _pack["canvas_tex"]
		var draw_w: float = float(_pack.get("draw_w", 58.0))
		var cell_w: float = float(_pack.get("cell_w", 128))
		var sc: float = (draw_w / maxf(1.0, cell_w)) * (1.26 if archetype == "hero_t101s" else 1.05)
		_sprite.scale = Vector2(sc, sc)
		_sprite.offset = Vector2(0, -cell_w * 0.42)

		_shader_mat = ShaderMaterial.new()
		_shader_mat.shader = FACTION_SHADER
		_shader_mat.set_shader_parameter("faction_color", faction_color)
		if _pack.get("mask_tex") != null:
			_shader_mat.set_shader_parameter("mask_tex", _pack["mask_tex"])
			_shader_mat.set_shader_parameter("has_mask", 1.0)
		else:
			_shader_mat.set_shader_parameter("has_mask", 0.0)
		_shader_mat.set_shader_parameter("outline_px", 1.2)
		_sprite.material = _shader_mat

		var rows: Array = _pack.get("rows", [])
		for idx in range(rows.size()):
			var r: Dictionary = rows[idx]
			_row_map["%s:%s" % [r.get("state", "idle"), r.get("dir", "SE")]] = {
				"row": idx,
				"frames": int(r.get("frames", 4)),
				"fps": float(r.get("fps", 8.0)),
			}

func apply_damage(amount: float, from_pos: Vector2, kb_force: float = 160.0, attacker: Unit25D = null) -> void:
	if hp <= 0.0:
		return
	hp = maxf(0.0, hp - amount)
	hit_flash_timer = 0.16
	var push_dir := (global_position - from_pos)
	if push_dir.length() < 1.0:
		push_dir = Vector2.RIGHT
	var mass := 5.5 if is_boss else (2.4 if archetype == "hero_t101s" else 1.0)
	knock_vel += push_dir.normalized() * (kb_force / mass)
	if kb_force >= 150.0 and not is_boss:
		vz = maxf(vz, minf(240.0, kb_force * 0.62))
		_tumble_vel = (1.0 if push_dir.x >= 0.0 else -1.0) * 10.5
	if kb_force >= 180.0:
		hit_stop_timer = maxf(hit_stop_timer, 0.05)
	if hp <= 0.0:
		emit_signal("died", self, attacker)
		queue_free()

func command_move(world_pos: Vector2) -> void:
	order_target = world_pos
	has_move_order = true
	target_unit = null

func command_attack(foe: Unit25D) -> void:
	target_unit = foe
	has_move_order = false

func _physics_process(delta: float) -> void:
	var dt := minf(0.05, delta)
	if hit_stop_timer > 0.0:
		hit_stop_timer = maxf(0.0, hit_stop_timer - dt)
		_sprite.position.x = sin(Time.get_ticks_msec() * 0.15) * 2.0
		queue_redraw()
		return
	_sprite.position.x = 0.0

	if hit_flash_timer > 0.0:
		hit_flash_timer = maxf(0.0, hit_flash_timer - dt)
	if swing_timer > 0.0:
		swing_timer = maxf(0.0, swing_timer - dt)
	if windup_timer > 0.0:
		windup_timer = maxf(0.0, windup_timer - dt)
	if attack_cd > 0.0:
		attack_cd = maxf(0.0, attack_cd - dt)
	if _clash_cd > 0.0:
		_clash_cd = maxf(0.0, _clash_cd - dt)
	if _domino_cd > 0.0:
		_domino_cd = maxf(0.0, _domino_cd - dt)
	if _slash_alpha > 0.0:
		_slash_alpha = maxf(0.0, _slash_alpha - dt * 3.8)

	# 2.5D Vertical jump/knockup gravity + airborne tumble spin + ground-bounce skid
	if z_height > 0.0 or vz != 0.0:
		vz -= 540.0 * dt
		z_height += vz * dt
		if absf(_tumble_vel) > 0.1:
			_tumble_angle += _tumble_vel * dt
		if z_height <= 0.0:
			z_height = 0.0
			if vz < -70.0:
				_squash = Vector2(1.24, 0.76)
			if vz < -110.0:
				vz = absf(vz) * 0.34
				if _world != null and _world.has_method("spawn_skid_mark") and knock_vel.length() > 45.0:
					_world.spawn_skid_mark(global_position, global_position - knock_vel.normalized() * 24.0, _on_ice)
			else:
				vz = 0.0
	else:
		_tumble_vel = 0.0
		_tumble_angle = lerpf(_tumble_angle, 0.0, minf(1.0, dt * 12.0))

	# World Boss telegraphed AoE ground slam
	if is_boss and telegraph_timer > 0.0:
		telegraph_timer -= dt
		if telegraph_timer <= 0.0 and _world != null and _world.has_method("resolve_boss_slam"):
			_world.resolve_boss_slam(self, telegraph_radius)

	# Autonomous acquisition & combat AI
	_step_ai(dt)

	# Low-friction Ice Patch detection + knockback decay + Domino Bowling collision
	_on_ice = _world != null and _world.has_method("is_on_ice") and _world.is_on_ice(global_position)
	var decay_rate := 1.4 if _on_ice else 7.5
	knock_vel = knock_vel.lerp(Vector2.ZERO, minf(1.0, dt * decay_rate))
	if _on_ice and z_height <= 1.0:
		knock_vel += velocity * 0.38 * dt
	velocity += knock_vel
	move_and_slide()
	velocity -= knock_vel

	# Domino Knockback Bowling: airborne or high-speed knocked-back unit bowls over nearby enemies!
	if (z_height > 6.0 or knock_vel.length() > 115.0) and _world != null and _world.has_method("check_domino_bowling"):
		_world.check_domino_bowling(self)

	# Emit dash / Hero combo-finisher afterimage silhouettes
	if (archetype == "hero_t101s" and (swing_timer > 0.14 or velocity.length() > 130.0)) or (mount_type == "drake" and velocity.length() > 110.0) or knock_vel.length() > 150.0:
		_afterimage_cd -= dt
		if _afterimage_cd <= 0.0 and _world != null and _world.has_method("spawn_afterimage"):
			_afterimage_cd = 0.065
			var gcol := Color(0.98, 0.80, 0.14) if archetype == "hero_t101s" else (Color(1.0, 0.45, 0.12) if archetype == "fire_bender" else faction_color)
			_world.spawn_afterimage(global_position + Vector2(0, -z_height), gcol, _lean_angle)

	# Step 4-node Verlet Cape / Archer Scarf
	_step_verlet_cloak(dt)

	# Update visuals: BPM breathing, acceleration lean, squash-and-stretch, atlas frame
	_update_visual_animation(dt)
	queue_redraw()

func _step_ai(dt: float) -> void:
	if not is_instance_valid(target_unit) or target_unit.hp <= 0.0:
		target_unit = null
		if not has_move_order and _world != null and _world.has_method("find_nearest_enemy"):
			var aggro := 360.0 if is_boss else 280.0
			target_unit = _world.find_nearest_enemy(self, aggro)

	var desired_vel := Vector2.ZERO
	if has_move_order:
		var to_ord := order_target - global_position
		if to_ord.length() > 14.0:
			desired_vel = to_ord.normalized() * move_speed
		else:
			has_move_order = false
	elif is_instance_valid(target_unit):
		var to_foe := target_unit.global_position - global_position
		var dist := to_foe.length()
		var eff_range := attack_range + (22.0 if target_unit.is_boss else 0.0)
		if dist > eff_range:
			desired_vel = to_foe.normalized() * move_speed
		else:
			_update_facing(to_foe)
			if attack_cd <= 0.0:
				_perform_attack(target_unit)

	velocity = velocity.lerp(desired_vel, minf(1.0, dt * 10.0))
	if velocity.length() > 8.0:
		_update_facing(velocity)

func _perform_attack(foe: Unit25D) -> void:
	combo_step = (combo_step + 1) % 3
	windup_timer = 0.12
	swing_timer = 0.44
	attack_cd = 0.42 if archetype == "hero_t101s" else (1.15 if is_boss else 0.82)
	var to_foe := foe.global_position - global_position
	_slash_angle = to_foe.angle()
	_slash_alpha = 1.0

	if is_boss and combo_step == 2:
		# Telegraphed Ground Slam AoE!
		telegraph_timer = 0.85
		return

	if archetype == "archer" and _world != null and _world.has_method("spawn_projectile"):
		_world.spawn_projectile(self, foe, attack_damage, Color(1.0, 0.92, 0.45), "arrow")
		return
	if (archetype == "fire_bender" or archetype == "mystic_bender") and _world != null and _world.has_method("spawn_projectile"):
		var pcol := Color(1.0, 0.45, 0.08) if archetype == "fire_bender" else Color(0.28, 0.82, 1.0)
		_world.spawn_projectile(self, foe, attack_damage * 1.15, pcol, archetype)
		return

	# Simultaneous Melee Sword-Clash Parry & Slow-Mo Time Dilation!
	if foe.swing_timer > 0.08 and _clash_cd <= 0.0 and foe._clash_cd <= 0.0 and archetype != "archer" and foe.archetype != "archer":
		if randf() < (0.55 if (archetype == "hero_t101s" or foe.archetype == "hero_t101s" or foe.is_boss) else 0.30):
			_clash_cd = 1.4
			foe._clash_cd = 1.4
			if _world != null and _world.has_method("trigger_sword_clash"):
				_world.trigger_sword_clash(self, foe)
			return

	var dmg := attack_damage * (1.45 if combo_step == 2 else 1.0)
	var kb := (240.0 if archetype == "hero_t101s" else 145.0) * (1.35 if combo_step == 2 else 1.0)
	foe.apply_damage(dmg, global_position, kb, self)
	if combo_step == 2 or archetype == "hero_t101s":
		hit_stop_timer = 0.045
		if _world != null and _world.has_method("trigger_combat_shake"):
			_world.trigger_combat_shake(5.5 if archetype == "hero_t101s" else 3.2, to_foe, 0.025 if archetype == "hero_t101s" else 0.01)

func _update_facing(v: Vector2) -> void:
	if v.length() < 0.5:
		return
	if v.y >= 0.0:
		_dir_str = "SE" if v.x >= 0.0 else "SW"
	else:
		_dir_str = "NE" if v.x >= 0.0 else "NW"

func _step_verlet_cloak(dt: float) -> void:
	if _cloak_nodes.size() < 4:
		return
	var anchor := global_position + Vector2(0, -z_height - 20.0)
	_cloak_nodes[0] = anchor
	var f_sign := 1.0 if (_dir_str == "SE" or _dir_str == "NE") else -1.0
	var wind := Vector2(36.0 - f_sign * 22.0, 12.0) - velocity * 0.25
	for i in range(1, _cloak_nodes.size()):
		var cur := _cloak_nodes[i]
		var prev := _cloak_prev[i]
		_cloak_prev[i] = cur
		_cloak_nodes[i] = cur + (cur - prev) * 0.84 + wind * dt
	for _iter in range(2):
		_cloak_nodes[0] = anchor
		for i in range(_cloak_nodes.size() - 1):
			var d := _cloak_nodes[i + 1] - _cloak_nodes[i]
			var dist := maxf(0.001, d.length())
			var diff := (dist - 6.5) / dist
			_cloak_nodes[i + 1] -= d * diff * (1.0 if i == 0 else 0.7)

func impulse_cloak(delta_vec: Vector2) -> void:
	for i in range(1, _cloak_nodes.size()):
		_cloak_nodes[i] += delta_vec * (float(i) / float(_cloak_nodes.size()))

func _update_visual_animation(dt: float) -> void:
	var next_state := "idle"
	if swing_timer > 0.04:
		next_state = "bend_cast" if (archetype == "fire_bender" or archetype == "mystic_bender") else "attack"
	elif velocity.length() > 14.0:
		next_state = "walk"

	if next_state != _anim_state:
		_anim_state = next_state
		_state_time = 0.0
	else:
		_state_time += dt

	# BPM breathing + squash recovery + expressive combat lean
	var t_sec := Time.get_ticks_msec() * 0.001
	var breath := sin(t_sec * (heart_rate_bpm / 60.0) * TAU + float(get_instance_id() % 97))
	var breath_amp := 0.032 if _anim_state == "idle" else 0.014
	_squash = _squash.lerp(Vector2.ONE, minf(1.0, dt * 11.0))

	var f_sign := 1.0 if (_dir_str == "SE" or _dir_str == "NE") else -1.0
	var target_lean := clampf(velocity.x / 420.0, -0.15, 0.15)
	if windup_timer > 0.0:
		target_lean -= 0.22 * f_sign
	elif swing_timer > 0.2:
		target_lean += 0.14 * f_sign
	_lean_angle = lerpf(_lean_angle, target_lean, minf(1.0, dt * 14.0))

	var mount_lift := 0.0
	if _mount_sprite != null and not _mount_pack.is_empty():
		var m_dirs: Array = _mount_pack.get("directions", ["SE", "SW", "NE", "NW"])
		var md_idx := maxi(0, m_dirs.find(_dir_str))
		var m_frames := int(_mount_pack.get("frames", 6))
		var m_fps := float(_mount_pack.get("fps", 10.0))
		var mf_idx := int(floor(t_sec * m_fps)) % maxi(1, m_frames)
		var mcw := int(_mount_pack.get("cell_w", 160))
		var mch := int(_mount_pack.get("cell_h", 160))
		_mount_sprite.region_rect = Rect2(mf_idx * mcw, md_idx * mch, mcw, mch)
		var drake_hover := (24.0 + sin(t_sec * 4.2 + float(get_instance_id() % 31)) * 5.0) if mount_type == "drake" else 0.0
		_mount_sprite.position.y = -z_height - drake_hover
		mount_lift = 18.0 + drake_hover

	_sprite.position.y = -z_height - mount_lift
	_sprite.rotation = _lean_angle + _tumble_angle

	if _shader_mat != null:
		_shader_mat.set_shader_parameter("hit_flash", clampf(hit_flash_timer / 0.16, 0.0, 1.0))

	if _aura_light != null:
		_aura_light.energy = (1.35 if archetype == "hero_t101s" else 1.1) * (1.0 + sin(t_sec * 10.5 + float(get_instance_id() % 31)) * 0.1)

	# Update atlas RegionRect
	if is_boss and not _pack.is_empty():
		var dirs: Array = _pack.get("directions", ["SE", "SW", "NE", "NW"])
		var d_idx := maxi(0, dirs.find(_dir_str))
		var frames := int(_pack.get("frames", 6))
		var fps := float(_pack.get("fps", 8.0))
		var f_idx := int(floor(t_sec * fps)) % maxi(1, frames)
		var cw := int(_pack.get("cell_w", 192))
		var ch := int(_pack.get("cell_h", 192))
		_sprite.region_rect = Rect2(f_idx * cw, d_idx * ch, cw, ch)
		_sprite.scale = Vector2(0.82 * _squash.x * (1.0 - breath * 0.01), 0.82 * _squash.y * (1.0 + breath * 0.02))
		return

	if not _row_map.is_empty():
		var key := "%s:%s" % [_anim_state, _dir_str]
		if not _row_map.has(key):
			key = "idle:%s" % _dir_str
		if _row_map.has(key):
			var info: Dictionary = _row_map[key]
			var f_count: int = info["frames"]
			var raw_f := int(floor(_state_time * float(info["fps"])))
			var f_idx := mini(f_count - 1, raw_f) if _anim_state == "attack" else (raw_f % maxi(1, f_count))
			var cw := int(_pack.get("cell_w", 128))
			var ch := int(_pack.get("cell_h", 128))
			_sprite.region_rect = Rect2(f_idx * cw, int(info["row"]) * ch, cw, ch)
			var base_sc: float = (float(_pack.get("draw_w", 58.0)) / maxf(1.0, float(cw))) * (1.26 if archetype == "hero_t101s" else 1.05)
			_sprite.scale = Vector2(
				base_sc * _squash.x * (1.0 - breath * breath_amp * 0.45),
				base_sc * _squash.y * (1.0 + breath * breath_amp)
			)

func _draw() -> void:
	# Ground contact shadow
	var sh_scale := clampf(1.0 - z_height / 120.0, 0.35, 1.0)
	var sh_rx := (34.0 if is_boss else 14.0) * sh_scale
	draw_set_transform(Vector2(0, 3), 0.0, Vector2(1.0, 0.45))
	draw_circle(Vector2.ZERO, sh_rx, Color(0.03, 0.05, 0.08, 0.36 * sh_scale))

	# Selection ring & One Ring sovereign aura
	if selected:
		draw_arc(Vector2.ZERO, sh_rx + 5.0, 0.0, TAU, 28, Color(0.29, 0.87, 0.50, 0.95), 2.4)
	if archetype == "hero_t101s":
		draw_arc(Vector2.ZERO, sh_rx + 8.0, 0.0, TAU, 28, Color(0.98, 0.80, 0.14, 0.85), 2.2)

	# World Boss telegraphed crimson AoE slam warning ring
	if is_boss and telegraph_timer > 0.0:
		var prog := clampf(1.0 - telegraph_timer / 0.85, 0.0, 1.0)
		draw_circle(Vector2.ZERO, telegraph_radius * prog, Color(0.96, 0.24, 0.36, 0.22))
		draw_arc(Vector2.ZERO, telegraph_radius, 0.0, TAU, 36, Color(0.98, 0.32, 0.38, 0.92), 3.0)

	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# Live 4-node Verlet Flowing Cape / Archer Scarf
	if _cloak_nodes.size() >= 4:
		var pts := PackedVector2Array()
		var c_col := Color(0.75, 0.12, 0.14, 0.88) if archetype == "hero_t101s" else (Color(0.92, 0.36, 0.06, 0.80) if archetype == "fire_bender" else (Color(0.10, 0.56, 0.72, 0.80) if archetype == "mystic_bender" else Color(0.10, 0.42, 0.22, 0.82)))
		var w_scale := 0.55 if archetype == "archer" else 1.0
		for i in range(_cloak_nodes.size()):
			var lp := _cloak_nodes[i] - global_position
			pts.append(lp + Vector2(-(3.0 + i * 1.1) * w_scale, 0.0))
		for i in range(_cloak_nodes.size() - 1, -1, -1):
			var lp := _cloak_nodes[i] - global_position
			pts.append(lp + Vector2((3.0 + i * 1.1) * w_scale, 0.0))
		draw_colored_polygon(pts, c_col)

	# Tapered Crescent Melee Slash Smear Arc
	if _slash_alpha > 0.05 and archetype != "archer":
		var r := 52.0 if is_boss else (34.0 if archetype == "hero_t101s" else 24.0)
		var col := Color(0.96, 0.25, 0.37, _slash_alpha) if archetype == "hero_t101s" else Color(0.99, 0.86, 0.28, _slash_alpha)
		draw_arc(Vector2(0, -18), r, _slash_angle - 0.85, _slash_angle + 0.85, 16, col, 6.5 * _slash_alpha)
		draw_arc(Vector2(0, -18), r - 2.0, _slash_angle - 0.65, _slash_angle + 0.65, 14, Color(1, 1, 1, _slash_alpha), 2.2 * _slash_alpha)

	# Compact HP bar
	if hp < max_hp or is_boss or archetype == "hero_t101s":
		var bw := 66.0 if is_boss else 28.0
		var by := -104.0 if is_boss else -58.0
		var ratio := clampf(hp / maxf(1.0, max_hp), 0.0, 1.0)
		draw_rect(Rect2(-bw * 0.5, by, bw, 5.0), Color(0.06, 0.09, 0.16, 0.88))
		var bar_col := Color(0.94, 0.27, 0.27) if is_enemy else (Color(0.98, 0.78, 0.14) if archetype == "hero_t101s" else Color(0.14, 0.77, 0.36))
		draw_rect(Rect2(-bw * 0.5 + 1.0, by + 1.0, (bw - 2.0) * ratio, 3.0), bar_col)
