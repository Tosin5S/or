extends CanvasLayer
## Minimal Sovereign HUD Overlay for One Ring Godot 4 HD-2D

var _stats_label: Label
var _res_label: Label
var _status_label: Label
var _light_btn: Button
var _weather_btn: Button
var _pause_btn: Button

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var world := get_parent()

	var vbox := VBoxContainer.new()
	vbox.position = Vector2(12, 10)
	vbox.add_theme_constant_override("separation", 4)
	add_child(vbox)

	# Row 1: Stats, Powers, Lighting, Weather, Save/Load & 3D World Switch
	var bar := PanelContainer.new()
	vbox.add_child(bar)
	var hbox := HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 6)
	bar.add_child(hbox)

	_stats_label = Label.new()
	_stats_label.text = "One Ring HD-2D"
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
	earth_btn.text = "Earth (3)"
	earth_btn.pressed.connect(func(): world.trigger_earth_pillar())
	hbox.add_child(earth_btn)

	var wave_btn := Button.new()
	wave_btn.text = "Ice Wave (4)"
	wave_btn.pressed.connect(func(): world.trigger_tsunami_ice())
	hbox.add_child(wave_btn)

	var mode3d_btn := Button.new()
	mode3d_btn.text = "3D World (Tab)"
	mode3d_btn.pressed.connect(func(): world.switch_to_3d_world())
	hbox.add_child(mode3d_btn)

	_pause_btn = Button.new()
	_pause_btn.text = "Pause (P)"
	_pause_btn.pressed.connect(func(): world.toggle_pause())
	hbox.add_child(_pause_btn)

	# Row 2: RTS Economy, Ghost Building Placement, Unit Training & JSON Save/Load
	var econ_bar := PanelContainer.new()
	vbox.add_child(econ_bar)
	var ebox := HBoxContainer.new()
	ebox.add_theme_constant_override("separation", 6)
	econ_bar.add_child(ebox)

	_res_label = Label.new()
	_res_label.text = "Wood:340 Stone:240 Gold:280 Food:300"
	ebox.add_child(_res_label)

	for bspec in [["+Hut", "hut"], ["+Barracks", "barracks"], ["+Tower", "tower"], ["+Forge", "forge"], ["+Wonder", "wonder"]]:
		var bb := Button.new()
		bb.text = bspec[0]
		var bt: String = bspec[1]
		bb.pressed.connect(func(): world.start_build_mode(bt))
		ebox.add_child(bb)

	for tspec in [["+Archer", "archer"], ["+Fire", "fire_bender"], ["+Cavalry", "cavalry"]]:
		var tb := Button.new()
		tb.text = tspec[0]
		var tk: String = tspec[1]
		tb.pressed.connect(func(): world.train_player_unit(tk))
		ebox.add_child(tb)

	var save_btn := Button.new()
	save_btn.text = "Save (F6)"
	save_btn.pressed.connect(func(): world.save_game_state())
	ebox.add_child(save_btn)

	var load_btn := Button.new()
	load_btn.text = "Load (F9)"
	load_btn.pressed.connect(func(): world.load_game_state())
	ebox.add_child(load_btn)

	var raid_btn := Button.new()
	raid_btn.text = "+Raid"
	raid_btn.pressed.connect(func(): world.spawn_rival_raid())
	ebox.add_child(raid_btn)

	var boss_btn := Button.new()
	boss_btn.text = "+Boss"
	boss_btn.pressed.connect(func(): world.spawn_world_boss())
	ebox.add_child(boss_btn)

	_status_label = Label.new()
	_status_label.text = "Drag: Select | R-Click: Order | Click +Tower/+Forge to place ghost buildings | Tab: Switch to Native Godot 4 3D World!"
	_status_label.modulate = Color(1.0, 0.94, 0.72, 0.94)
	vbox.add_child(_status_label)

func refresh(friendly: int, hostile: int, sel_count: int, light_name: String, is_paused: bool, weather_name: String = "Clear", res: Dictionary = {}, banner: String = "") -> void:
	if _stats_label != null:
		_stats_label.text = "Allies:%d Foes:%d Sel:%d" % [friendly, hostile, sel_count]
	if _res_label != null and not res.is_empty():
		_res_label.text = "Wood:%d Stone:%d Gold:%d Food:%d" % [int(res.get("wood", 0)), int(res.get("stone", 0)), int(res.get("gold", 0)), int(res.get("food", 0))]
	if _light_btn != null:
		_light_btn.text = "Light:%s (L)" % light_name
	if _weather_btn != null:
		_weather_btn.text = "Weather:%s (V)" % weather_name
	if _pause_btn != null:
		_pause_btn.text = "Resume (P)" if is_paused else "Pause (P)"
	if _status_label != null and not banner.is_empty():
		_status_label.text = banner
