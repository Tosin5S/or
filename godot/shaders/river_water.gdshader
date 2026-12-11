shader_type canvas_item;

// Animated 2.5D Shimmering River Water Shader with scrolling currents & bank foam

uniform vec4 deep_color : source_color = vec4(0.04, 0.30, 0.50, 0.94);
uniform vec4 shallow_color : source_color = vec4(0.10, 0.54, 0.76, 0.90);
uniform vec4 foam_color : source_color = vec4(0.86, 0.96, 1.0, 0.82);
uniform float flow_speed = 0.22;

void fragment() {
	vec2 uv = UV;
	float t = TIME * flow_speed;

	float wave1 = sin((uv.x * 46.0 - t * 6.0) + sin(uv.y * 14.0 + t * 2.0) * 1.4);
	float wave2 = cos((uv.x * 82.0 - t * 9.5) - uv.y * 22.0);
	float ripple = (wave1 * 0.5 + wave2 * 0.5) * 0.5 + 0.5;

	float edge_dist = min(uv.y, 1.0 - uv.y);
	float bank_t = smoothstep(0.0, 0.22, edge_dist);
	vec3 col = mix(shallow_color.rgb, deep_color.rgb, bank_t);

	// Sunlit caustic shimmer streaks
	float glint = smoothstep(0.76, 0.96, ripple) * (0.28 + 0.22 * bank_t);
	col += vec3(0.45, 0.72, 0.88) * glint;

	// Frothy shore foam along both riverbanks
	float foam_band = 1.0 - smoothstep(0.02, 0.12 + wave1 * 0.025, edge_dist);
	col = mix(col, foam_color.rgb, clamp(foam_band * 0.75, 0.0, 1.0));

	COLOR = vec4(col, mix(0.85, 0.96, bank_t));
}
