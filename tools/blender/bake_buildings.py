"""
Headless Blender HD-2D Buildings, Warships, Siege Engines & Rigid-Body Collapses.

Generates:
  1. Isometric PBR buildings + faction-tint roof/banner masks:
     town_center, hut, barracks, forge, shrine, tower, market, gatehouse,
     shipyard, quarry, sawmill, kitchen, wonder, wall
  2. War Galley, Trebuchet, and Battering Ram sprites
  3. Real Bullet Rigid-Body Shatter Collapse flipbook strips (12 frames):
     collapses/collapse_stone.png, collapses/collapse_timber.png

Usage:
  blender --background --python tools/blender/bake_buildings.py -- --fast
  blender --background --python tools/blender/bake_buildings.py -- --hq --export-glb
"""

import math
import os
import random
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
import numpy as np
from mathutils import Vector

from studio_common import (
    blit_cell,
    configure_render,
    make_pbr_mat,
    merge_manifest_section,
    parse_cli_args,
    render_frame_pixels,
    reset_scene,
    restore_materials,
    save_reusable_3d_assets,
    save_rgba_sheet,
    setup_hades_lighting,
    setup_iso_camera,
    swap_to_faction_mask_pass,
)


def box(name, loc, scale, rot=(0, 0, 0), mat=None, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rot
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def cyl(name, loc, scale, rot=(0, 0, 0), mat=None, verts=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=0.5, depth=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rot
    bpy.ops.object.shade_smooth()
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def cone(name, loc, scale, rot=(0, 0, 0), mat=None, verts=4):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=0.72, radius2=0.05, depth=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rot
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def build_structure_scene(b_type):
    stone = make_pbr_mat("MasonryStone", (0.52, 0.50, 0.47), roughness=0.76)
    dark_stone = make_pbr_mat("FoundationStone", (0.30, 0.29, 0.28), roughness=0.82)
    timber = make_pbr_mat("AgedTimber", (0.36, 0.21, 0.11), roughness=0.72)
    plaster = make_pbr_mat("WarmPlaster", (0.80, 0.74, 0.62), roughness=0.80)
    roof_mask = make_pbr_mat("FactionRoof", (0.76, 0.76, 0.78), roughness=0.58)
    gold = make_pbr_mat("GildedTrim", (0.94, 0.74, 0.22), metallic=0.88, roughness=0.24)
    hearth = make_pbr_mat("HearthGlow", (1.0, 0.52, 0.12), emission=(1.0, 0.55, 0.14), emission_strength=3.6)

    objs = []
    # Stone plinth foundation
    objs.append(box("Plinth", (0, 0, 0.12), (2.7, 2.7, 0.24), mat=dark_stone, bevel=0.03))

    if b_type in ("town_center", "wonder"):
        h = 2.1 if b_type == "wonder" else 1.55
        objs.append(box("KeepBody", (0, 0, 0.24 + h * 0.5), (2.1, 2.1, h), mat=stone))
        objs.append(cone("MainRoof", (0, 0, 0.24 + h + 0.65), (2.4, 2.4, 1.3), (0, 0, math.radians(45)), mat=roof_mask))
        for cx in (-0.98, 0.98):
            for cy in (-0.98, 0.98):
                objs.append(cyl(f"Turret_{cx}_{cy}", (cx, cy, 0.24 + h * 0.62), (0.58, 0.58, h * 1.25), mat=stone))
                objs.append(cone(f"Cap_{cx}_{cy}", (cx, cy, 0.24 + h * 1.25 + 0.36), (0.68, 0.68, 0.72), mat=roof_mask, verts=10))
        objs.append(box("ArchDoor", (0, -1.06, 0.68), (0.62, 0.16, 0.88), mat=hearth, bevel=0.02))
        if b_type == "wonder":
            objs.append(cyl("GoldenSpire", (0, 0, 0.24 + h + 1.55), (0.32, 0.32, 1.1), mat=gold))
    elif b_type == "tower":
        objs.append(cyl("TowerShaft", (0, 0, 1.55), (1.28, 1.28, 2.7), mat=stone, verts=8))
        objs.append(cyl("Parapet", (0, 0, 2.95), (1.52, 1.52, 0.34), mat=dark_stone, verts=8))
        objs.append(cone("TowerRoof", (0, 0, 3.62), (1.65, 1.65, 1.05), mat=roof_mask, verts=8))
        objs.append(box("Brazier", (0, -0.68, 2.2), (0.28, 0.20, 0.44), mat=hearth))
    elif b_type == "shrine":
        objs.append(box("Sanctum", (0, 0, 0.92), (1.75, 1.75, 1.35), mat=plaster))
        for cx in (-0.82, 0.82):
            for cy in (-0.82, 0.82):
                objs.append(cyl(f"Pillar_{cx}_{cy}", (cx, cy, 0.96), (0.22, 0.22, 1.48), mat=gold))
        objs.append(cone("ShrineDome", (0, 0, 2.22), (1.9, 1.9, 1.2), mat=roof_mask, verts=8))
        objs.append(cyl("RingRelic", (0, 0, 2.95), (0.42, 0.42, 0.18), (math.radians(90), 0, 0), mat=gold))
    elif b_type == "forge":
        objs.append(box("ForgeHall", (0, 0, 0.84), (2.0, 1.8, 1.2), mat=stone))
        objs.append(box("Chimney", (0.58, 0.48, 1.68), (0.62, 0.62, 1.85), mat=dark_stone))
        objs.append(box("FurnaceMouth", (-0.15, -0.92, 0.66), (0.78, 0.16, 0.65), mat=hearth))
        objs.append(cone("ForgeRoof", (0, 0, 1.88), (2.2, 2.0, 0.9), (0, 0, math.radians(45)), mat=roof_mask))
    elif b_type in ("gatehouse", "wall"):
        w = 2.6 if b_type == "gatehouse" else 2.2
        objs.append(box("WallBody", (0, 0, 1.15), (w, 0.95, 1.8), mat=stone))
        for mx in (-0.9, -0.3, 0.3, 0.9):
            objs.append(box(f"Merlon_{mx}", (mx, 0, 2.22), (0.34, 0.98, 0.34), mat=dark_stone))
        if b_type == "gatehouse":
            objs.append(box("Portcullis", (0, -0.49, 0.82), (0.95, 0.14, 1.15), mat=timber))
            objs.append(box("Banner", (0, -0.52, 1.65), (0.52, 0.08, 0.58), mat=roof_mask))
    else:
        # Timber/stone craft halls: hut, barracks, market, shipyard, quarry, sawmill, kitchen
        body_mat = stone if b_type in ("barracks", "quarry") else plaster
        objs.append(box("HallBody", (0, 0, 0.82), (1.95, 1.75, 1.16), mat=body_mat))
        for bx in (-0.96, 0.96):
            objs.append(box(f"Beam_{bx}", (bx, -0.86, 0.82), (0.14, 0.14, 1.18), mat=timber, bevel=0.01))
        objs.append(cone("HallRoof", (0, 0, 1.92), (2.3, 2.1, 1.12), (0, 0, math.radians(45)), mat=roof_mask))
        objs.append(box("WindowGlow", (0, -0.89, 0.72), (0.48, 0.12, 0.52), mat=hearth, bevel=0.01))

    return objs, {"FactionRoof"}


def build_war_prop(prop_key):
    timber = make_pbr_mat("HullTimber", (0.34, 0.18, 0.09), roughness=0.72)
    iron = make_pbr_mat("DarkIron", (0.28, 0.30, 0.34), metallic=0.85, roughness=0.35)
    sail = make_pbr_mat("CrimsonSail", (0.76, 0.14, 0.14), roughness=0.62)
    gold = make_pbr_mat("TrimGold", (0.96, 0.76, 0.20), metallic=0.88, roughness=0.22)

    if prop_key == "war_galley":
        box("Hull", (0, 0, 0.38), (3.1, 1.05, 0.62), mat=timber, bevel=0.14)
        cone("Prow", (1.85, 0, 0.52), (0.75, 0.75, 0.95), (0, math.radians(82), 0), mat=gold, verts=8)
        cyl("Mast", (0, 0, 1.55), (0.14, 0.14, 2.35), mat=timber)
        box("Sail", (0.14, 0, 1.62), (0.14, 1.68, 1.38), (0, math.radians(10), 0), mat=sail, bevel=0.04)
        box("Pennant", (0.35, 0, 2.65), (0.75, 0.08, 0.24), mat=gold, bevel=0.01)
    elif prop_key == "trebuchet":
        box("BaseFrame", (0, 0, 0.28), (2.4, 1.3, 0.32), mat=timber)
        box("ArmPillarL", (0, -0.52, 1.15), (0.22, 0.20, 1.65), (math.radians(18), 0, 0), mat=timber)
        box("ArmPillarR", (0, 0.52, 1.15), (0.22, 0.20, 1.65), (math.radians(-18), 0, 0), mat=timber)
        box("ThrowBeam", (0.25, 0, 1.85), (2.45, 0.18, 0.18), (0, math.radians(-26), 0), mat=timber)
        box("Counterweight", (-0.85, 0, 1.12), (0.58, 0.62, 0.68), mat=iron)
        for wx in (-0.85, 0.85):
            for wy in (-0.72, 0.72):
                cyl(f"Wheel_{wx}_{wy}", (wx, wy, 0.36), (0.68, 0.68, 0.16), (math.radians(90), 0, 0), mat=iron)
    else:  # battering_ram
        box("RamFrame", (0, 0, 0.42), (2.3, 1.35, 0.45), mat=timber)
        cone("RamRoof", (0, 0, 1.38), (2.6, 1.75, 1.05), (0, 0, math.radians(45)), mat=timber)
        cyl("RamLog", (0.22, 0, 0.74), (0.42, 0.42, 2.75), (0, math.radians(90), 0), mat=timber)
        cone("RamHead", (1.68, 0, 0.74), (0.54, 0.54, 0.52), (0, math.radians(90), 0), mat=gold, verts=10)
        for wx in (-0.8, 0.8):
            for wy in (-0.76, 0.76):
                cyl(f"RWheel_{wx}_{wy}", (wx, wy, 0.36), (0.68, 0.68, 0.16), (math.radians(90), 0, 0), mat=iron)


def bake_rigid_body_collapse(opts, kind="stone"):
    """
    Run a genuine Blender Bullet Rigid-Body fracture collapse simulation
    over 36 physics frames and capture 12 evenly spaced explosion/crumble frames.
    """
    cell_w, cell_h = 160, 160
    num_frames = 12
    scene = reset_scene()
    configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"])
    setup_hades_lighting(scene)
    setup_iso_camera(scene, ortho_scale=6.2, target_z=1.15, distance=15.0, pitch_deg=58.0)

    scene.frame_start = 1
    scene.frame_end = 40
    bpy.ops.rigidbody.world_add()
    scene.rigidbody_world.steps_per_second = 60
    scene.rigidbody_world.solver_iterations = 10

    # Invisible collision floor
    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.name = "CollapseFloor"
    floor.hide_render = True
    bpy.ops.rigidbody.object_add(type="PASSIVE")
    floor.rigid_body.friction = 0.75
    floor.rigid_body.restitution = 0.25

    primary_mat = make_pbr_mat(
        "CollapseStone" if kind == "stone" else "CollapseTimber",
        (0.50, 0.48, 0.45) if kind == "stone" else (0.42, 0.24, 0.12),
        roughness=0.78,
    )
    ember_mat = make_pbr_mat("CollapseEmber", (1.0, 0.38, 0.06), emission=(1.0, 0.45, 0.08), emission_strength=3.8)

    rng = random.Random(42 if kind == "stone" else 99)
    # Build fractured masonry/timber blocks in a 3x3x3 structure with radial blast core
    for gx in (-0.65, 0.0, 0.65):
        for gy in (-0.65, 0.0, 0.65):
            for gz in (0.32, 0.96, 1.60):
                if gx == 0 and gy == 0 and gz < 1.5:
                    continue
                sx = rng.uniform(0.46, 0.62)
                sy = rng.uniform(0.46, 0.62)
                sz = rng.uniform(0.42, 0.58)
                mat = ember_mat if (gz < 0.5 and rng.random() < 0.22) else primary_mat
                blk = box(f"Chunk_{gx}_{gy}_{gz}", (gx, gy, gz), (sx, sy, sz), mat=mat, bevel=0.02)
                bpy.ops.rigidbody.object_add(type="ACTIVE")
                blk.rigid_body.mass = 2.0
                blk.rigid_body.friction = 0.65
                blk.rigid_body.restitution = 0.32

    # Central animated kinetic blast sphere that bursts the walls outward on frames 1-4
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.32, location=(0, 0, 0.75))
    blaster = bpy.context.active_object
    blaster.name = "BlastCore"
    blaster.hide_render = True
    bpy.ops.rigidbody.object_add(type="PASSIVE")
    blaster.rigid_body.kinematic = True
    blaster.scale = (0.2, 0.2, 0.2)
    blaster.keyframe_insert(data_path="scale", frame=1)
    blaster.scale = (3.4, 3.4, 2.8)
    blaster.keyframe_insert(data_path="scale", frame=5)
    blaster.location = (0, 0, -8.0)
    blaster.keyframe_insert(data_path="location", frame=7)

    sheet = np.zeros((cell_h, num_frames * cell_w, 4), dtype=np.float32)
    sample_frames = [1, 3, 5, 7, 10, 13, 16, 19, 23, 27, 31, 36]
    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_png = os.path.join(tmp_dir, "frame.png")
        for f_slot, sim_frame in enumerate(sample_frames):
            scene.frame_set(sim_frame)
            px = render_frame_pixels(scene, tmp_png)
            blit_cell(sheet, px, 0, f_slot, cell_w, cell_h)

    rel_file = f"collapses/collapse_{kind}.png"
    save_rgba_sheet(sheet, os.path.join(opts["out_dir"], rel_file))
    print(f"[OneRing Blender] Baked Bullet Rigid-Body collapse '{kind}' -> {rel_file}")
    return {
        "file": rel_file,
        "frames": num_frames,
        "cellWidth": cell_w,
        "cellHeight": cell_h,
        "drawWidth": 144,
        "drawHeight": 144,
    }


def main():
    opts = parse_cli_args()
    bldg_types = [
        "town_center",
        "hut",
        "barracks",
        "forge",
        "shrine",
        "tower",
        "market",
        "gatehouse",
        "shipyard",
        "quarry",
        "sawmill",
        "kitchen",
        "wonder",
        "wall",
    ]
    bldg_manifest = {}

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_png = os.path.join(tmp_dir, "frame.png")
        for b_type in bldg_types:
            scene = reset_scene()
            configure_render(scene, 256, 240, quality=opts["quality"], samples=opts["samples"])
            setup_hades_lighting(scene)
            setup_iso_camera(scene, ortho_scale=5.2, target_z=1.35, distance=16.0, pitch_deg=58.0)

            objs, mask_mats = build_structure_scene(b_type)
            if b_type in ("town_center", "tower", "forge"):
                save_reusable_3d_assets(opts["out_dir"], f"bldg_{b_type}", opts["save_blend"], opts["export_glb"])

            px_base = render_frame_pixels(scene, tmp_png)
            rel_base = f"buildings/{b_type}.png"
            save_rgba_sheet(np.flipud(px_base), os.path.join(opts["out_dir"], rel_base))

            backup = swap_to_faction_mask_pass(objs, mask_mats)
            px_mask = render_frame_pixels(scene, tmp_png)
            restore_materials(backup)
            rel_mask = f"buildings/{b_type}_mask.png"
            save_rgba_sheet(np.flipud(px_mask), os.path.join(opts["out_dir"], rel_mask))

            bldg_manifest[b_type] = {
                "file": rel_base,
                "mask": rel_mask,
                "drawX": -64,
                "drawY": -102,
                "drawWidth": 128,
                "drawHeight": 120,
            }
            print(f"[OneRing Blender] Baked building '{b_type}' -> {rel_base}")

        props_manifest = {}
        for p_key, draw_spec in [
            ("war_galley", (-54, -56, 108, 72)),
            ("trebuchet", (-40, -56, 80, 64)),
            ("battering_ram", (-40, -54, 80, 62)),
        ]:
            scene = reset_scene()
            configure_render(scene, 220, 160, quality=opts["quality"], samples=opts["samples"])
            setup_hades_lighting(scene)
            setup_iso_camera(scene, ortho_scale=4.8, target_z=1.0, distance=15.0, pitch_deg=58.0)
            build_war_prop(p_key)
            save_reusable_3d_assets(opts["out_dir"], f"prop_{p_key}", opts["save_blend"], opts["export_glb"])
            px = render_frame_pixels(scene, tmp_png)
            rel_p = f"props/{p_key}.png"
            save_rgba_sheet(np.flipud(px), os.path.join(opts["out_dir"], rel_p))
            props_manifest[p_key] = {
                "file": rel_p,
                "drawX": draw_spec[0],
                "drawY": draw_spec[1],
                "drawWidth": draw_spec[2],
                "drawHeight": draw_spec[3],
            }
            print(f"[OneRing Blender] Baked prop '{p_key}' -> {rel_p}")

    collapses_manifest = {
        "stone": bake_rigid_body_collapse(opts, "stone"),
        "timber": bake_rigid_body_collapse(opts, "timber"),
    }

    merge_manifest_section(opts["out_dir"], "buildings", bldg_manifest)
    merge_manifest_section(opts["out_dir"], "props", props_manifest)
    merge_manifest_section(opts["out_dir"], "collapses", collapses_manifest)


if __name__ == "__main__":
    main()
