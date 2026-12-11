extends CanvasLayer
## Minimal Sovereign HUD Overlay for One Ring Godot 4 HD-2D

var _stats_label: Label
var _light_btn: Button
var _weather_btn: Button
var _pause_btn: Button

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var world := get_parent()

	var bar := PanelContainer.new()
	bar.position = Vector2(12, 12)
	add_child(bar)

	var hbox := HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 6)
	bar.add_child(hbox)

	_stats_label = Label.new()
	_stats_label.text = "One Ring HD-2D (Blender + Godot 4)"
	hbox.add_child(_stats_label)

	var hero_btn := Button.new()
	hero_btn.text = "Hero (H)"
	hero_btn.pressed.connect(func(): world.focus_hero())
	hbox.add_child(hero_btn)

	_light_btn = Button.new()
	_light_btn.text = "Light: Noon (L)"
	_light_btn.pressed.connect(func(): world.cycle_lighting_mode())
	hbox.add_child(_light_btn)

	_weather_btn = Button.new()
	_weather_btn.text = "Weather: Clear (V)"
	_weather_btn.pressed.connect(func(): world.cycle_weather_mode())
	hbox.add_child(_weather_btn)

	var dom_btn := Button.new()
	dom_btn.text = "Dominion (1)"
	dom_btn.pressed.connect(func(): world.trigger_one_ring_dominion())
	hbox.add_child(dom_btn)

	var met_btn := Button.new()
	met_btn.text = "Meteor (2)"
	met_btn.pressed.connect(func(): world.trigger_meteor_drop())
	hbox.add_child(met_btn)

	var earth_btn := Button.new()
	earth_btn.text = "Earth Pillar (3)"
	earth_btn.pressed.connect(func(): world.trigger_earth_pillar())
	hbox.add_child(earth_btn)

	var wave_btn := Button.new()
	wave_btn.text = "Tsunami/Ice (4)"
	wave_btn.pressed.connect(func(): world.trigger_tsunami_ice())
	hbox.add_child(wave_btn)

	var raid_btn := Button.new()
	raid_btn.text = "+ Raid"
	raid_btn.pressed.connect(func(): world.spawn_rival_raid())
	hbox.add_child(raid_btn)

	var boss_btn := Button.new()
	boss_btn.text = "+ Boss"
	boss_btn.pressed.connect(func(): world.spawn_world_boss())
	hbox.add_child(boss_btn)

	_pause_btn = Button.new()
	_pause_btn.text = "Pause (P)"
	_pause_btn.pressed.connect(func(): world.toggle_pause())
	hbox.add_child(_pause_btn)

	var hint := Label.new()
	hint.position = Vector2(14, 58)
	hint.text = "Drag: Select | R-Click: Move/Attack | WASD: Pan | L: Night Normal-Mapped Shadows | V: Rain/Snow GPU Storm | 1-4: Powers (Clash Slow-Mo + Rubble + Ice!)"
	hint.modulate = Color(1.0, 0.94, 0.72, 0.92)
	add_child(hint)

func refresh(friendly: int, hostile: int, sel_count: int, light_name: String, is_paused: bool, weather_name: String = "Clear") -> void:
	if _stats_label != null:
		_stats_label.text = "One Ring HD-2D | Allies: %d | Foes: %d | Sel: %d" % [friendly, hostile, sel_count]
	if _light_btn != null:
		_light_btn.text = "Light: %s (L)" % light_name
	if _weather_btn != null:
		_weather_btn.text = "Weather: %s (V)" % weather_name
	if _pause_btn != null:
		_pause_btn.text = "Resume (P)" if is_paused else "Pause (P)"
