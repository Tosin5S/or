shader_type canvas_item;

// Reactive 2.5D Tree Wind + Radial Shockwave Spring Bend Shader

uniform float wind_speed = 2.1;
uniform float wind_strength = 4.2;
uniform float spring_angle = 0.0;
uniform float phase_seed = 0.0;

void vertex() {
	// Anchor trunk at bottom (UV.y = 1.0); bend crown smoothly toward top (UV.y = 0.0)
	float crown = clamp(1.0 - UV.y, 0.0, 1.0);
	float gust = sin(TIME * wind_speed + phase_seed) * wind_strength;
	VERTEX.x += crown * crown * (gust + spring_angle * 32.0);
}
