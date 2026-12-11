shader_type canvas_item;

// One Ring HD-2D Faction-Mask + Hades Outline + Hit-Flash Shader
// Pairs directly with Godot 4 CanvasTexture (diffuse + Blender normal map)
// so PointLight2D & DirectionalLight2D illuminate every sprite in real 3D relief!

uniform sampler2D mask_tex : filter_linear, hint_default_black;
uniform vec4 faction_color : source_color = vec4(0.18, 0.43, 0.85, 1.0);
uniform float has_mask : hint_range(0.0, 1.0) = 1.0;
uniform float hit_flash : hint_range(0.0, 1.0) = 0.0;
uniform vec4 outline_color : source_color = vec4(0.05, 0.07, 0.12, 0.82);
uniform float outline_px : hint_range(0.0, 3.0) = 1.1;

void fragment() {
	vec4 base = texture(TEXTURE, UV);
	float mask_alpha = has_mask * texture(mask_tex, UV).a;

	// Preserve Blender Cycles shading while tinting tunic/cloak/roof via mask pass
	vec3 shaded_tint = mix(base.rgb, base.rgb * faction_color.rgb * 1.48, clamp(mask_alpha * 0.88, 0.0, 1.0));
	vec3 final_rgb = mix(shaded_tint, vec3(1.0, 0.96, 0.88), hit_flash);
	float final_alpha = base.a;

	// Crisp Hades-style silhouette ink outline around opaque pixels
	if (final_alpha < 0.25 && outline_px > 0.05) {
		vec2 px = TEXTURE_PIXEL_SIZE * outline_px;
		float a_nb = 0.0;
		a_nb = max(a_nb, texture(TEXTURE, UV + vec2(px.x, 0.0)).a);
		a_nb = max(a_nb, texture(TEXTURE, UV - vec2(px.x, 0.0)).a);
		a_nb = max(a_nb, texture(TEXTURE, UV + vec2(0.0, px.y)).a);
		a_nb = max(a_nb, texture(TEXTURE, UV - vec2(0.0, px.y)).a);
		if (a_nb > 0.5) {
			final_rgb = outline_color.rgb;
			final_alpha = outline_color.a;
		}
	}

	COLOR = vec4(final_rgb, final_alpha);
}
