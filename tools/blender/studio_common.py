"""
Shared Headless Blender Studio utilities for One Ring (Tosin5S/or) HD-2D Pipeline.

Supports Blender 3.6 LTS and Blender 4.0–4.4+ with ZERO external pip/numpy dependencies
(uses Python stdlib `array('f')` + Blender's native C-level `foreach_get`/`foreach_set`).
Provides:
  - Unified orthographic isometric camera & 4-direction turntable (SE, SW, NE, NW)
  - Hades-style 3-point sunlit + cool sky fill + crisp rim-light rig
  - Version-safe Principled BSDF, Cycles/EEVEE setup (no OIDN requirement), & faction masks
  - Zero-dependency PNG sprite-sheet stitching
  - Optional .blend / .glb source export for hybrid 3D readiness
"""

from array import array
import json
import math
import os
import shutil
import sys

try:
    import addon_utils
    import bpy
    from mathutils import Euler, Vector
except ImportError:
    addon_utils = None
    bpy = None
    Euler = None
    Vector = None


# Directions matching src/sprites.js DIRECTIONS = ['SE', 'SW', 'NE', 'NW']
DIRECTIONS = ["SE", "SW", "NE", "NW"]

# Turntable Z-rotations (degrees) so +Y-facing models point toward screen SE, SW, NE, NW
DIR_YAW_DEG = {
    "SE": -135.0,
    "SW": 135.0,
    "NE": -45.0,
    "NW": 45.0,
}

# Exact 15 combat/life states matching src/sprites.js UNIT_STATES
UNIT_STATES = [
    ("idle", 4, 4),
    ("walk", 8, 12),
    ("chop", 6, 10),
    ("build", 6, 11),
    ("attack", 6, 13),
    ("dodge", 4, 14),
    ("block", 4, 10),
    ("bend_cast", 6, 11),
    ("swim", 6, 10),
    ("water_surf", 6, 12),
    ("earth_stomp", 6, 11),
    ("air_levitate", 6, 9),
    ("air_flight", 6, 12),
    ("fire_kata", 6, 12),
    ("fire_jet", 6, 13),
]


class SpriteSheetBuffer:
    """Zero-dependency float32 RGBA sprite sheet buffer using stdlib array('f')."""

    def __init__(self, width, height):
        self.width = int(width)
        self.height = int(height)
        # Native Blender bottom-up RGBA float32 buffer for direct foreach_set()
        self.pixels = array("f", [0.0]) * (self.width * self.height * 4)

    def blit_cell(self, frame_buf, frame_w, frame_h, row_idx, col_idx, cell_w, cell_h, alpha_scale=1.0):
        """Place a bottom-up rendered frame into top-down grid slot (row_idx, col_idx)."""
        dst_y_bottom = self.height - (row_idx + 1) * cell_h
        dst_x0 = col_idx * cell_w
        row_floats = cell_w * 4
        src_stride = frame_w * 4
        dst_stride = self.width * 4
        if alpha_scale == 1.0:
            for y in range(cell_h):
                src_off = y * src_stride
                dst_off = (dst_y_bottom + y) * dst_stride + dst_x0 * 4
                self.pixels[dst_off : dst_off + row_floats] = frame_buf[src_off : src_off + row_floats]
        else:
            for y in range(cell_h):
                src_off = y * src_stride
                dst_off = (dst_y_bottom + y) * dst_stride + dst_x0 * 4
                chunk = array("f", frame_buf[src_off : src_off + row_floats])
                for a_idx in range(3, row_floats, 4):
                    chunk[a_idx] *= alpha_scale
                self.pixels[dst_off : dst_off + row_floats] = chunk

    def save_png(self, out_path):
        """Write buffer to PNG using Blender's native image encoder."""
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        img = bpy.data.images.new("PackedAtlas", width=self.width, height=self.height, alpha=True, float_buffer=False)
        img.pixels.foreach_set(self.pixels)
        img.filepath_raw = out_path
        img.file_format = "PNG"
        img.save()
        bpy.data.images.remove(img)


def parse_cli_args():
    """Parse arguments passed after `--` to `blender --background --python ...`."""
    argv = sys.argv
    extra = argv[argv.index("--") + 1 :] if "--" in argv else []
    opts = {
        "out_dir": os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "assets", "blender")),
        "quality": "fast",  # 'fast' (Cycles 8 spp CPU — fast headless) or 'hq' (Cycles 28 spp)
        "engine": "cycles",  # 'cycles' (reliable headless) or 'eevee'
        "export_glb": False,
        "save_blend": True,
        "samples": None,
    }
    i = 0
    while i < len(extra):
        tok = extra[i]
        if tok == "--out" and i + 1 < len(extra):
            opts["out_dir"] = os.path.abspath(extra[i + 1])
            i += 2
        elif tok == "--hq":
            opts["quality"] = "hq"
            i += 1
        elif tok == "--fast":
            opts["quality"] = "fast"
            i += 1
        elif tok == "--eevee":
            opts["engine"] = "eevee"
            i += 1
        elif tok == "--cycles":
            opts["engine"] = "cycles"
            i += 1
        elif tok == "--export-glb":
            opts["export_glb"] = True
            i += 1
        elif tok == "--no-blend":
            opts["save_blend"] = False
            i += 1
        elif tok == "--samples" and i + 1 < len(extra):
            opts["samples"] = int(extra[i + 1])
            i += 2
        else:
            i += 1
    return opts


def reset_scene():
    """Clear the scene completely for deterministic headless baking."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("OneRingStudioWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.14, 0.18, 0.25, 1.0)
        bg.inputs[1].default_value = 0.45
    return scene


def configure_render(scene, width, height, quality="fast", samples=None, engine="cycles"):
    """
    Configure transparent RGBA isometric rendering compatible with Blender 3.6 and 4.x.
    Defaults to Cycles CPU with denoising safely disabled so builds without
    OpenImageDenoise (e.g., Debian's Blender 4.3 package) render fast and cleanly.
    """
    if addon_utils is not None:
        try:
            addon_utils.enable("cycles", default_set=False, persistent=False)
        except Exception:
            pass

    use_cycles = engine != "eevee" or quality == "hq"
    if use_cycles:
        try:
            scene.render.engine = "CYCLES"
            scene.cycles.device = "CPU"
            scene.cycles.samples = samples or (28 if quality == "hq" else 8)
            scene.cycles.use_adaptive_sampling = True
            scene.cycles.adaptive_threshold = 0.03 if quality == "hq" else 0.08
            # Explicitly disable OIDN so Linux distro builds compiled without OIDN never fail
            scene.cycles.use_denoising = False
            scene.cycles.max_bounces = 5 if quality == "hq" else 3
            scene.cycles.diffuse_bounces = 2 if quality == "hq" else 1
            scene.cycles.glossy_bounces = 2 if quality == "hq" else 1
            scene.cycles.transparent_max_bounces = 4
        except Exception:
            use_cycles = False

    if not use_cycles:
        available = {item.identifier for item in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items}
        if "BLENDER_EEVEE_NEXT" in available:
            scene.render.engine = "BLENDER_EEVEE_NEXT"
        elif "BLENDER_EEVEE" in available:
            scene.render.engine = "BLENDER_EEVEE"
        if hasattr(scene, "eevee"):
            if hasattr(scene.eevee, "taa_render_samples"):
                scene.eevee.taa_render_samples = samples or 12
            if hasattr(scene.eevee, "use_gtao"):
                scene.eevee.use_gtao = True

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.compression = 15

    # Filmic / AgX color management so fire, magma & sunlit roofs keep rich saturation
    for vt in ("AgX", "Filmic", "Standard"):
        try:
            scene.view_settings.view_transform = vt
            break
        except Exception:
            continue
    scene.view_settings.exposure = -0.22


def setup_hades_lighting(scene):
    """Create warm sunlit key + cool sky fill + punchy Hades rim backlight."""
    # 1. Warm Sunlight Key
    key_data = bpy.data.lights.new("KeySun", type="SUN")
    key_data.energy = 2.4
    key_data.color = (1.0, 0.93, 0.80)
    key_data.angle = math.radians(5.0)
    key_obj = bpy.data.objects.new("KeySun", key_data)
    scene.collection.objects.link(key_obj)
    key_obj.rotation_euler = Euler((math.radians(46), math.radians(18), math.radians(-38)), "XYZ")

    # 2. Cool Sky Fill (lifts shadows so armor/tunics stay readable in combat)
    fill_data = bpy.data.lights.new("SkyFill", type="AREA")
    fill_data.energy = 52.0
    fill_data.color = (0.56, 0.74, 1.0)
    fill_data.size = 6.5
    fill_obj = bpy.data.objects.new("SkyFill", fill_data)
    scene.collection.objects.link(fill_obj)
    fill_obj.location = (-4.5, 4.0, 4.2)
    look_at(fill_obj, Vector((0.0, 0.0, 0.9)))

    # 3. Crisp Hades Rim Backlight (carves bright silhouette edge for fighting readability)
    rim_data = bpy.data.lights.new("CombatRim", type="AREA")
    rim_data.energy = 95.0
    rim_data.color = (1.0, 0.80, 0.44)
    rim_data.size = 3.8
    rim_obj = bpy.data.objects.new("CombatRim", rim_data)
    scene.collection.objects.link(rim_obj)
    rim_obj.location = (-3.2, -4.6, 3.4)
    look_at(rim_obj, Vector((0.0, 0.0, 1.0)))

    return [key_obj, fill_obj, rim_obj]


def look_at(obj, target):
    """Aim an object's -Z axis at target with +Y up."""
    direction = target - obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    obj.rotation_euler = rot_quat.to_euler()


def setup_iso_camera(scene, ortho_scale=3.2, target_z=0.95, distance=12.0, pitch_deg=58.0):
    """Create orthographic dimetric camera aligned with One Ring's 2.5D tiltScale."""
    cam_data = bpy.data.cameras.new("IsoCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("IsoCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    elev = math.radians(90.0 - pitch_deg)
    cam_obj.location = Vector((0.0, -distance * math.cos(elev), target_z + distance * math.sin(elev)))
    look_at(cam_obj, Vector((0.0, 0.0, target_z)))
    return cam_obj


def make_pbr_mat(
    name,
    color,
    metallic=0.0,
    roughness=0.55,
    emission=None,
    emission_strength=0.0,
    alpha=1.0,
    bump_strength=0.14,
    bump_scale=14.0,
):
    """Create a version-safe Principled BSDF material with tactile procedural surface bump."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        rgba = (color[0], color[1], color[2], 1.0)
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Alpha" in bsdf.inputs and alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
        if emission is not None and emission_strength > 0.0:
            em_key = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
            if em_key in bsdf.inputs:
                bsdf.inputs[em_key].default_value = (emission[0], emission[1], emission[2], 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission_strength
        if bump_strength > 0.0:
            noise = nt.nodes.new("ShaderNodeTexNoise")
            noise.inputs["Scale"].default_value = bump_scale
            noise.inputs["Detail"].default_value = 5.0
            bump = nt.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = bump_strength
            bump.inputs["Distance"].default_value = 0.08
            nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_flat_mask_mat(name, is_masked=True):
    """Create pure white emissive mask material or transparent holdout material."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    if is_masked:
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        em.inputs["Strength"].default_value = 1.0
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    else:
        hold = nt.nodes.new("ShaderNodeHoldout")
        nt.links.new(hold.outputs["Holdout"], out.inputs["Surface"])
    return mat


def swap_to_faction_mask_pass(objects, mask_material_names):
    """
    Swap materials on `objects` so any slot whose name is in `mask_material_names`
    renders solid white, and every other mesh acts as an alpha Holdout occluder.
    Returns a backup dictionary for restoring original PBR materials.
    """
    white_mat = make_flat_mask_mat("FactionMaskWhite", True)
    holdout_mat = make_flat_mask_mat("FactionMaskHoldout", False)
    backup = {}
    for obj in objects:
        if obj.type != "MESH":
            continue
        orig = [slot.material for slot in obj.material_slots]
        backup[obj] = orig
        for idx, m in enumerate(orig):
            is_target = m is not None and m.name in mask_material_names
            obj.material_slots[idx].material = white_mat if is_target else holdout_mat
    return backup


def restore_materials(backup):
    for obj, orig in backup.items():
        for idx, m in enumerate(orig):
            if idx < len(obj.material_slots):
                obj.material_slots[idx].material = m


def make_camera_normal_mat(name="HD2DCameraNormal"):
    """
    Create an OpenGL screen/camera-space normal map Emission shader (R=Right, G=Up, B=Out).
    Compatible directly with Godot 4 CanvasTexture.normal_texture + PointLight2D!
    """
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    vtrans = nt.nodes.new("ShaderNodeVectorTransform")
    vtrans.vector_type = "NORMAL"
    vtrans.convert_from = "WORLD"
    vtrans.convert_to = "CAMERA"

    vscale = nt.nodes.new("ShaderNodeVectorMath")
    vscale.operation = "MULTIPLY"
    # Blender Cycles camera-space Z points into the scene, so negate Z so +B points out toward the viewer
    vscale.inputs[1].default_value = (0.5, 0.5, -0.5)

    vadd = nt.nodes.new("ShaderNodeVectorMath")
    vadd.operation = "ADD"
    vadd.inputs[1].default_value = (0.5, 0.5, 0.5)

    nt.links.new(geom.outputs["Normal"], vtrans.inputs["Vector"])
    nt.links.new(vtrans.outputs["Vector"], vscale.inputs[0])
    nt.links.new(vscale.outputs["Vector"], vadd.inputs[0])
    nt.links.new(vadd.outputs["Vector"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def swap_to_normal_map_pass(scene, objects):
    """
    Swap every mesh material to the camera-space normal shader and switch color
    management to Raw (linear, exposure 0) so RGB values encode exact surface normals.
    Returns (mat_backup, prev_view_transform, prev_exposure, prev_samples).
    """
    norm_mat = make_camera_normal_mat("HD2DCameraNormal")
    backup = {}
    for obj in objects:
        if obj.type != "MESH":
            continue
        orig = [slot.material for slot in obj.material_slots]
        backup[obj] = orig
        if len(obj.material_slots) == 0:
            obj.data.materials.append(norm_mat)
        else:
            for idx in range(len(orig)):
                obj.material_slots[idx].material = norm_mat

    prev_vt = scene.view_settings.view_transform
    prev_exp = scene.view_settings.exposure
    prev_samples = scene.cycles.samples if scene.render.engine == "CYCLES" else None
    try:
        scene.view_settings.view_transform = "Raw"
    except Exception:
        pass
    scene.view_settings.exposure = 0.0
    if scene.render.engine == "CYCLES":
        scene.cycles.samples = 2
    return (backup, prev_vt, prev_exp, prev_samples)


def restore_from_normal_map_pass(scene, state_tuple):
    backup, prev_vt, prev_exp, prev_samples = state_tuple
    restore_materials(backup)
    try:
        scene.view_settings.view_transform = prev_vt
    except Exception:
        pass
    scene.view_settings.exposure = prev_exp
    if prev_samples is not None and scene.render.engine == "CYCLES":
        scene.cycles.samples = prev_samples


def render_frame_buffer(scene, tmp_path):
    """Render current scene frame to tmp_path and return (array('f'), w, h) in bottom-up RGBA."""
    scene.render.filepath = tmp_path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(tmp_path, check_existing=False)
    w, h = img.size[0], img.size[1]
    buf = array("f", [0.0]) * (w * h * 4)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    return buf, w, h


def render_still_png(scene, out_path):
    """Render current scene frame directly to out_path as RGBA PNG."""
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def save_reusable_3d_assets(out_dir, asset_name, save_blend=True, export_glb=False):
    """Optionally save the .blend rig/model and .glb export for hybrid 3D readiness."""
    src_dir = os.path.join(out_dir, "sources")
    os.makedirs(src_dir, exist_ok=True)
    if save_blend:
        blend_path = os.path.join(src_dir, f"{asset_name}.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)
        bak = blend_path + "1"
        if os.path.exists(bak):
            try:
                os.remove(bak)
            except OSError:
                pass
    if export_glb:
        try:
            bpy.ops.export_scene.gltf(
                filepath=os.path.join(src_dir, f"{asset_name}.glb"),
                export_format="GLB",
                export_apply=False,
            )
        except Exception as err:
            print(f"[OneRing Blender] GLB export skipped for {asset_name}: {err}")


def merge_manifest_section(out_dir, section_key, section_value):
    """Safely merge a section into assets/blender/manifest.json."""
    os.makedirs(out_dir, exist_ok=True)
    mpath = os.path.join(out_dir, "manifest.json")
    data = {"version": 1, "generator": "OneRing Blender HD-2D Studio"}
    if os.path.exists(mpath):
        try:
            with open(mpath, "r", encoding="utf-8") as fh:
                existing = json.load(fh)
            if isinstance(existing, dict):
                data.update(existing)
        except Exception:
            pass
    if isinstance(section_value, dict) and isinstance(data.get(section_key), dict):
        data[section_key].update(section_value)
    else:
        data[section_key] = section_value
    with open(mpath, "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2)
    return mpath
