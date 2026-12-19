extends Node
## Autoload Singleton (`BlenderAssets`)
## Loads One Ring's shared Blender HD-2D renders, faction masks, and OpenGL normal maps
## directly from `res://assets/blender/` OR `res://../assets/blender/` with zero duplication!

var base_dir: String = ""
var manifest: Dictionary = {}
var _image_tex_cache: Dictionary = {}
var _canvas_tex_cache: Dictionary = {}
var _light_tex: Texture2D = null

const DIRECTIONS := ["SE", "SW", "NE", "NW"]

func _ready() -> void:
	_discover_and_load()

func _discover_and_load() -> void:
	var project_root := ProjectSettings.globalize_path("res://").trim_suffix("/").trim_suffix("\\")
	var parent_root := project_root.get_base_dir()
	var exe_root := OS.get_executable_path().get_base_dir()
	var candidates := [
		project_root.path_join("assets/blender"),
		parent_root.path_join("assets/blender"),
		exe_root.path_join("assets/blender"),
	]
	for dir_path in candidates:
		var mpath := dir_path.path_join("manifest.json")
		if FileAccess.file_exists(mpath):
			var txt := FileAccess.get_file_as_string(mpath)
			var parsed = JSON.parse_string(txt)
			if parsed is Dictionary:
				base_dir = dir_path
				manifest = parsed
				print("[OneRing Godot] Loaded Blender HD-2D manifest from: ", mpath)
				return
	push_warning("[OneRing Godot] Could not locate assets/blender/manifest.json — run tools/blender/bake_all.sh")

func get_raw_texture(rel_path: String) -> Texture2D:
	if rel_path.is_empty() or base_dir.is_empty():
		return null
	if _image_tex_cache.has(rel_path):
		return _image_tex_cache[rel_path]
	var full := base_dir.path_join(rel_path)
	if not FileAccess.file_exists(full):
		return null
	var img := Image.new()
	if img.load(full) != OK:
		return null
	var tex := ImageTexture.create_from_image(img)
	_image_tex_cache[rel_path] = tex
	return tex

func get_hd2d_canvas_texture(diffuse_rel: String, normal_rel: String = "") -> CanvasTexture:
	var cache_key := diffuse_rel + "|" + normal_rel
	if _canvas_tex_cache.has(cache_key):
		return _canvas_tex_cache[cache_key]
	var diff_tex := get_raw_texture(diffuse_rel)
	if diff_tex == null:
		return null
	var ct := CanvasTexture.new()
	ct.diffuse_texture = diff_tex
	if not normal_rel.is_empty():
		var norm_tex := get_raw_texture(normal_rel)
		if norm_tex != null:
			ct.normal_texture = norm_tex
	ct.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_canvas_tex_cache[cache_key] = ct
	return ct

func get_archetype_pack(arch_key: String) -> Dictionary:
	var archs: Dictionary = manifest.get("archetypes", {})
	if archs.has(arch_key):
		var spec: Dictionary = archs[arch_key]
		return {
			"canvas_tex": get_hd2d_canvas_texture(spec.get("base", ""), spec.get("normal", "")),
			"mask_tex": get_raw_texture(spec.get("mask", "")),
			"cell_w": int(spec.get("cellWidth", 128)),
			"cell_h": int(spec.get("cellHeight", 128)),
			"draw_w": float(spec.get("drawWidth", 58)),
			"draw_h": float(spec.get("drawHeight", 58)),
			"rows": spec.get("rows", []),
			"is_archetype": true,
		}
	# Fallback to full 60-row base warrior atlas
	var u: Dictionary = manifest.get("units", {})
	if u.is_empty():
		return {}
	return {
		"canvas_tex": get_hd2d_canvas_texture(u.get("base", ""), u.get("normal", "")),
		"mask_tex": get_raw_texture(u.get("mask", "")),
		"cell_w": int(u.get("cellWidth", 128)),
		"cell_h": int(u.get("cellHeight", 128)),
		"draw_w": float(u.get("drawWidth", 58)),
		"draw_h": float(u.get("drawHeight", 58)),
		"rows": u.get("rows", []),
		"is_archetype": false,
	}

func get_boss_pack(boss_key: String) -> Dictionary:
	var bosses: Dictionary = manifest.get("bosses", {})
	if not bosses.has(boss_key):
		return {}
	var spec: Dictionary = bosses[boss_key]
	return {
		"tex": get_raw_texture(spec.get("file", "")),
		"cell_w": int(spec.get("cellWidth", 192)),
		"cell_h": int(spec.get("cellHeight", 192)),
		"frames": int(spec.get("frames", 6)),
		"fps": float(spec.get("fps", 8.0)),
		"directions": spec.get("directions", DIRECTIONS),
	}

func get_mount_pack(mount_key: String) -> Dictionary:
	var mounts: Dictionary = manifest.get("mounts", {})
	if not mounts.has(mount_key):
		return {}
	var spec: Dictionary = mounts[mount_key]
	return {
		"canvas_tex": get_hd2d_canvas_texture(spec.get("file", ""), spec.get("normal", "")),
		"cell_w": int(spec.get("cellWidth", 160)),
		"cell_h": int(spec.get("cellHeight", 160)),
		"frames": int(spec.get("frames", 6)),
		"fps": float(spec.get("fps", 10.0)),
		"directions": spec.get("directions", DIRECTIONS),
	}

func get_building_pack(bldg_key: String) -> Dictionary:
	var bldgs: Dictionary = manifest.get("buildings", {})
	if not bldgs.has(bldg_key):
		return {}
	var spec: Dictionary = bldgs[bldg_key]
	return {
		"canvas_tex": get_hd2d_canvas_texture(spec.get("file", ""), spec.get("normal", "")),
		"mask_tex": get_raw_texture(spec.get("mask", "")),
	}

func get_prop_texture(prop_key: String) -> Texture2D:
	var props: Dictionary = manifest.get("props", {})
	if not props.has(prop_key):
		return null
	return get_raw_texture(props[prop_key].get("file", ""))

func get_biome_texture(biome_key: String) -> Texture2D:
	var biomes: Dictionary = manifest.get("biomes", {})
	if not biomes.has(biome_key):
		return null
	return get_raw_texture(biomes[biome_key].get("file", ""))

func get_mountain_texture(biome_key: String) -> Texture2D:
	var mnts: Dictionary = manifest.get("mountains", {})
	if not mnts.has(biome_key):
		return null
	return get_raw_texture(mnts[biome_key].get("file", ""))

func get_vfx_pack(vfx_key: String) -> Dictionary:
	var vfx: Dictionary = manifest.get("vfx", {})
	if not vfx.has(vfx_key):
		return {}
	var spec: Dictionary = vfx[vfx_key]
	return {
		"tex": get_raw_texture(spec.get("file", "")),
		"cols": int(spec.get("cols", 4)),
		"rows": int(spec.get("rows", 4)),
		"frames": int(spec.get("frames", 16)),
		"cell_w": int(spec.get("cellWidth", 128)),
		"cell_h": int(spec.get("cellHeight", 128)),
	}

func get_collapse_pack(kind: String = "stone") -> Dictionary:
	var cols: Dictionary = manifest.get("collapses", {})
	if not cols.has(kind):
		return {}
	var spec: Dictionary = cols[kind]
	return {
		"tex": get_raw_texture(spec.get("file", "")),
		"frames": int(spec.get("frames", 12)),
		"cell_w": int(spec.get("cellWidth", 160)),
		"cell_h": int(spec.get("cellHeight", 160)),
	}

func make_radial_light_texture(size: int = 256) -> Texture2D:
	if _light_tex != null:
		return _light_tex
	var grad := Gradient.new()
	grad.colors = PackedColorArray([Color(1, 1, 1, 1), Color(1, 1, 1, 0.42), Color(1, 1, 1, 0)])
	grad.offsets = PackedFloat32Array([0.0, 0.45, 1.0])
	var gtex := GradientTexture2D.new()
	gtex.width = size
	gtex.height = size
	gtex.fill = GradientTexture2D.FILL_RADIAL
	gtex.fill_from = Vector2(0.5, 0.5)
	gtex.fill_to = Vector2(1.0, 0.5)
	gtex.gradient = grad
	_light_tex = gtex
	return _light_tex

func load_glb_node(glb_filename: String) -> Node3D:
	## Load one of One Ring's 27 shared Blender `.glb` models (with embedded glTF animations!)
	## directly into Godot 4 3D with zero asset duplication.
	if base_dir.is_empty() or glb_filename.is_empty():
		return null
	var full := base_dir.path_join("models").path_join(glb_filename)
	if not FileAccess.file_exists(full):
		return null
	var doc := GLTFDocument.new()
	var state := GLTFState.new()
	if doc.append_from_file(full, state) != OK:
		return null
	var root := doc.generate_scene(state)
	if root is Node3D:
		return root
	return null
