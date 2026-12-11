"""
Shared Headless Blender Studio utilities for One Ring (Tosin5S/or) HD-2D Pipeline.

Supports Blender 3.6 LTS and Blender 4.0–4.4+ without external pip dependencies.
Provides:
  - Unified orthographic isometric camera & 4-direction turntable (SE, SW, NE, NW)
  - Hades-style 3-point sunlit + cool sky fill + crisp rim-light rig
  - Version-safe Principled BSDF & faction-mask material helpers
  - Zero-dependency PNG sprite-sheet stitching via Blender Image + NumPy
  - Optional .blend / .glb source export for hybrid 3D readiness
"""

import json
import math
import os
import sys

try:
    import bpy
    import numpy as np
    from mathutils import Euler, Vector
except ImportError:
    bpy = None
    np = None
    Euler = None
    Vector = None


# Directions matching src/sprites.js DIRECTIONS = ['SE', 'SW', 'NE', 'NW']
DIRECTIONS = ["SE", "SW", "NE", "NW"]

# Turntable Z-rotations (degrees) so the model faces SE, SW, NE, NW on screen
DIR_YAW_DEG = {
    "SE": -45.0,
    "SW": -135.0,
    "NE": 45.0,
    "NW": 135.0,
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


def parse_cli_args():
    """Parse arguments passed after `--` to `blender --background --python ...`."""
    argv = sys.argv
    extra = argv[argv.index("--") + 1 :] if "--" in argv else []
    opts = {
        "out_dir": os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "assets", "blender")),
        "quality": "fast",  # 'fast' (EEVEE, quick iteration) or 'hq' (Cycles raytraced)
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


def configure_render(scene, width, height, quality="fast", samples=None):
    """Configure transparent RGBA isometric rendering compatible with Blender 3.6 and 4.x."""
    if quality == "hq":
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = samples or 32
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 6
        scene.cycles.diffuse_bounces = 3
        scene.cycles.glossy_bounces = 3
        scene.cycles.transparent_max_bounces = 6
    else:
        available = {item.identifier for item in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items}
        if "BLENDER_EEVEE_NEXT" in available:
            scene.render.engine = "BLENDER_EEVEE_NEXT"
        elif "BLENDER_EEVEE" in available:
            scene.render.engine = "BLENDER_EEVEE"
        else:
            scene.render.engine = "CYCLES"
        if hasattr(scene, "eevee"):
            if hasattr(scene.eevee, "taa_render_samples"):
                scene.eevee.taa_render_samples = samples or 16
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

    # Crisp stylized color management
    try:
        scene.view_settings.view_transform = "Standard"
    except Exception:
        pass
    scene.view_settings.exposure = 0.12


def setup_hades_lighting(scene):
    """Create warm sunlit key + cool sky fill + punchy Hades rim backlight."""
    # 1. Warm Sunlight Key
    key_data = bpy.data.lights.new("KeySun", type="SUN")
    key_data.energy = 3.8
    key_data.color = (1.0, 0.94, 0.82)
    key_data.angle = math.radians(4.5)
    key_obj = bpy.data.objects.new("KeySun", key_data)
    scene.collection.objects.link(key_obj)
    key_obj.rotation_euler = Euler((math.radians(48), math.radians(16), math.radians(-38)), "XYZ")

    # 2. Cool Sky Fill (lifts shadows so armor/tunics stay readable in combat)
    fill_data = bpy.data.lights.new("SkyFill", type="AREA")
    fill_data.energy = 110.0
    fill_data.color = (0.62, 0.78, 1.0)
    fill_data.size = 6.0
    fill_obj = bpy.data.objects.new("SkyFill", fill_data)
    scene.collection.objects.link(fill_obj)
    fill_obj.location = (-4.5, 4.0, 4.2)
    look_at(fill_obj, Vector((0.0, 0.0, 0.9)))

    # 3. Crisp Hades Rim Backlight (carves bright silhouette edge for fighting readability)
    rim_data = bpy.data.lights.new("CombatRim", type="AREA")
    rim_data.energy = 210.0
    rim_data.color = (1.0, 0.82, 0.48)
    rim_data.size = 3.5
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


def make_pbr_mat(name, color, metallic=0.0, roughness=0.55, emission=None, emission_strength=0.0, alpha=1.0):
    """Create a version-safe Principled BSDF material (Blender 3.6 + 4.x)."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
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


def render_frame_pixels(scene, tmp_path):
    """Render current scene frame to tmp_path and return (H, W, 4) float32 NumPy RGBA array."""
    scene.render.filepath = tmp_path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(tmp_path, check_existing=False)
    w, h = img.size[0], img.size[1]
    px = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)
    return px


def save_rgba_sheet(rgba_top_down, out_path):
    """
    Write a top-down (H, W, 4) float32 RGBA NumPy array as a PNG via Blender's native writer.
    Flips vertically back to Blender's bottom-up pixel buffer automatically.
    """
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    h, w, _ = rgba_top_down.shape
    bottom_up = np.flipud(rgba_top_down).reshape(-1)
    img = bpy.data.images.new("PackedAtlas", width=w, height=h, alpha=True, float_buffer=False)
    img.pixels.foreach_set(bottom_up)
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def blit_cell(sheet_top_down, frame_bottom_up, row_idx, col_idx, cell_w, cell_h):
    """Place a bottom-up rendered frame into top-down sprite sheet grid cell (row_idx, col_idx)."""
    frame_top_down = np.flipud(frame_bottom_up)
    y0 = row_idx * cell_h
    x0 = col_idx * cell_w
    sheet_top_down[y0 : y0 + cell_h, x0 : x0 + cell_w, :] = frame_top_down


def save_reusable_3d_assets(out_dir, asset_name, save_blend=True, export_glb=False):
    """Optionally save the .blend rig/model and .glb export for hybrid 3D readiness."""
    src_dir = os.path.join(out_dir, "sources")
    os.makedirs(src_dir, exist_ok=True)
    if save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(src_dir, f"{asset_name}.blend"))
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
