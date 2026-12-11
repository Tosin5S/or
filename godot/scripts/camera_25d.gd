extends Camera2D
## Smooth 2.5D RTS Camera with Spring-Damped Directional Recoil & Impact Zoom-Punch

@export var pan_speed: float = 540.0
@export var min_zoom: float = 0.45
@export var max_zoom: float = 2.6

var target_zoom: float = 1.15
var follow_target: Node2D = null

var _shake_pos: Vector2 = Vector2.ZERO
var _shake_vel: Vector2 = Vector2.ZERO
var _zoom_punch: float = 0.0
var _zoom_punch_vel: float = 0.0
var _dragging_pan: bool = false

func add_directional_shake(amount: float = 8.0, dir: Vector2 = Vector2.ZERO, zoom_punch: float = 0.0) -> void:
	var n := dir.normalized() if dir.length() > 0.01 else Vector2.from_angle(randf() * TAU)
	_shake_vel += n * clampf(amount, 0.0, 20.0) * 32.0
	if zoom_punch != 0.0:
		_zoom_punch = clampf(_zoom_punch + zoom_punch, -0.05, 0.12)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP and event.pressed:
			target_zoom = clampf(target_zoom * 1.14, min_zoom, max_zoom)
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN and event.pressed:
			target_zoom = clampf(target_zoom * 0.88, min_zoom, max_zoom)
		elif event.button_index == MOUSE_BUTTON_MIDDLE:
			_dragging_pan = event.pressed
	elif event is InputEventMouseMotion and _dragging_pan:
		follow_target = null
		global_position -= event.relative / maxf(0.25, zoom.x)

func _process(delta: float) -> void:
	var dt := minf(0.05, delta)

	# Keyboard WASD / Arrow camera pan
	var move_vec := Vector2(
		Input.get_axis("cam_left", "cam_right"),
		Input.get_axis("cam_up", "cam_down")
	)
	if move_vec.length() > 0.05:
		follow_target = null
		global_position += move_vec.normalized() * (pan_speed / maxf(0.4, zoom.x)) * dt
	elif is_instance_valid(follow_target):
		global_position = global_position.lerp(follow_target.global_position, minf(1.0, dt * 7.0))

	# Spring-damped directional recoil
	var acc := -240.0 * _shake_pos - 18.0 * _shake_vel
	_shake_vel += acc * dt
	_shake_pos += _shake_vel * dt
	if _shake_pos.length() < 0.08 and _shake_vel.length() < 0.5:
		_shake_pos = Vector2.ZERO
		_shake_vel = Vector2.ZERO
	offset = _shake_pos

	# Spring-damped impact zoom-punch
	if absf(_zoom_punch) > 0.0005 or absf(_zoom_punch_vel) > 0.0005:
		var zacc := -180.0 * _zoom_punch - 16.0 * _zoom_punch_vel
		_zoom_punch_vel += zacc * dt
		_zoom_punch += _zoom_punch_vel * dt
	else:
		_zoom_punch = 0.0
		_zoom_punch_vel = 0.0

	var cur_z := lerpf(zoom.x, target_zoom, minf(1.0, dt * 9.0))
	var eff_z := clampf(cur_z * (1.0 + _zoom_punch), min_zoom * 0.9, max_zoom * 1.15)
	zoom = Vector2(eff_z, eff_z)
