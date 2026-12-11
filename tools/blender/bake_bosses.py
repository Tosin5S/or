"""
Headless Blender HD-2D Prehistoric World Boss Sprite Sheet Generator.

Generates 4-direction x 6-frame animated boss sprite sheets (192x192 cells) for:
  - mammoth         (Elder Titan Mammoth with golden ivory tusks & war howdah)
  - magma_behemoth  (Ashland Magma Behemoth with obsidian plates & emissive magma core)
  - leviathan       (Abyssal River Leviathan serpentine aquatic dragon)
  - thunder_roc     (Celestial Thunder-Roc golden lightning-crested apex raptor)

Usage:
  blender --background --python tools/blender/bake_bosses.py -- --fast
  blender --background --python tools/blender/bake_bosses.py -- --hq --export-glb
"""

import math
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
from mathutils import Euler, Vector

from studio_common import (
    DIR_YAW_DEG,
    DIRECTIONS,
    SpriteSheetBuffer,
    configure_render,
    make_pbr_mat,
    merge_manifest_section,
    parse_cli_args,
    render_frame_buffer,
    reset_scene,
    save_reusable_3d_assets,
    setup_hades_lighting,
    setup_iso_camera,
)


def add_mesh(name, prim, loc, scale, rot=(0, 0, 0), mat=None, parent=None):
    if prim == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.5, location=loc)
    elif prim == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.5, depth=1.0, location=loc)
    elif prim == "cone":
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.5, radius2=0.06, depth=1.0, location=loc)
    elif prim == "ico":
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.5, location=loc)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rot
    bpy.ops.object.shade_smooth()
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def make_empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    if parent is not None:
        e.parent = parent
    return e


def build_boss(boss_key):
    turntable = make_empty(f"TT_{boss_key}")
    body = make_empty(f"Body_{boss_key}", (0, 0, 0), turntable)
    parts = {}

    if boss_key == "mammoth":
        fur = make_pbr_mat("MammothFur", (0.28, 0.16, 0.11), roughness=0.85)
        ivory = make_pbr_mat("IvoryTusk", (0.95, 0.90, 0.74), roughness=0.32)
        gold = make_pbr_mat("RoyalGold", (0.96, 0.74, 0.18), metallic=0.9, roughness=0.22, emission=(0.9, 0.65, 0.1), emission_strength=0.3)
        crimson = make_pbr_mat("WarHowdah", (0.68, 0.10, 0.12), roughness=0.55)

        add_mesh("Torso", "sphere", (0, -0.1, 1.35), (1.7, 2.3, 1.55), mat=fur, parent=body)
        add_mesh("Hump", "sphere", (0, 0.45, 1.92), (1.35, 1.3, 1.0), mat=fur, parent=body)
        add_mesh("Howdah", "cube", (0, -0.15, 2.32), (1.1, 1.2, 0.65), mat=crimson, parent=body)
        add_mesh("HowdahTrim", "cube", (0, -0.15, 2.66), (1.2, 1.3, 0.10), mat=gold, parent=body)
        head = make_empty("Head", (0, 1.15, 1.65), body)
        add_mesh("Skull", "sphere", (0, 0, 0), (1.05, 1.05, 1.05), mat=fur, parent=head)
        trunk = make_empty("Trunk", (0, 0.55, -0.15), head)
        add_mesh("TrunkUpper", "cylinder", (0, 0.15, -0.45), (0.32, 0.32, 0.95), (math.radians(-18), 0, 0), mat=fur, parent=trunk)
        add_mesh("TrunkTip", "cone", (0, 0.38, -0.95), (0.24, 0.24, 0.55), (math.radians(38), 0, 0), mat=fur, parent=trunk)
        for side in (-1, 1):
            add_mesh(f"TuskA_{side}", "cone", (side * 0.42, 0.85, -0.15), (0.20, 0.20, 1.45), (math.radians(-68), side * math.radians(16), 0), mat=ivory, parent=head)
            add_mesh(f"TuskBand_{side}", "cylinder", (side * 0.48, 1.12, -0.05), (0.22, 0.22, 0.14), (math.radians(-68), side * math.radians(16), 0), mat=gold, parent=head)
        legs = []
        for lx, ly in [(-0.55, 0.65), (0.55, 0.65), (-0.55, -0.75), (0.55, -0.75)]:
            leg = make_empty(f"Leg_{lx}_{ly}", (lx, ly, 0.95), body)
            add_mesh("Pillar", "cylinder", (0, 0, -0.45), (0.42, 0.42, 0.95), mat=fur, parent=leg)
            legs.append(leg)
        parts = {"body": body, "head": head, "trunk": trunk, "legs": legs}

    elif boss_key == "magma_behemoth":
        basalt = make_pbr_mat("ObsidianBasalt", (0.10, 0.08, 0.09), metallic=0.22, roughness=0.56, bump_strength=0.28, bump_scale=10.0)
        lava = make_pbr_mat("MoltenCore", (0.95, 0.22, 0.02), roughness=0.30, emission=(1.0, 0.26, 0.02), emission_strength=2.6, bump_strength=0.18)
        add_mesh("Core", "ico", (0, 0, 1.65), (1.35, 1.15, 1.45), mat=lava, parent=body)
        add_mesh("ChestArmor", "ico", (0, 0.12, 1.78), (1.65, 1.25, 1.35), mat=basalt, parent=body)
        add_mesh("Head", "ico", (0, 0.20, 2.68), (0.78, 0.74, 0.72), mat=basalt, parent=body)
        add_mesh("CrownLava", "cone", (0, 0.22, 3.05), (0.45, 0.45, 0.45), mat=lava, parent=body)
        arm_r = make_empty("ArmR", (1.05, 0.0, 2.15), body)
        arm_l = make_empty("ArmL", (-1.05, 0.0, 2.15), body)
        for arm in (arm_r, arm_l):
            add_mesh("UpperArm", "ico", (0, 0, -0.45), (0.62, 0.62, 0.92), mat=basalt, parent=arm)
            add_mesh("LavaFist", "ico", (0, 0.18, -1.15), (0.78, 0.78, 0.78), mat=lava, parent=arm)
        leg_r = make_empty("LegR", (0.52, 0, 0.95), body)
        leg_l = make_empty("LegL", (-0.52, 0, 0.95), body)
        for leg in (leg_r, leg_l):
            add_mesh("RockLeg", "cylinder", (0, 0, -0.48), (0.52, 0.52, 0.98), mat=basalt, parent=leg)
        parts = {"body": body, "arm_r": arm_r, "arm_l": arm_l, "leg_r": leg_r, "leg_l": leg_l}

    elif boss_key == "leviathan":
        scale_mat = make_pbr_mat("DeepScale", (0.04, 0.42, 0.62), metallic=0.35, roughness=0.28)
        fin_mat = make_pbr_mat("AquaFin", (0.28, 0.86, 0.98), roughness=0.22, emission=(0.18, 0.78, 1.0), emission_strength=1.8)
        eye_mat = make_pbr_mat("SeaEye", (1.0, 0.92, 0.28), emission=(1.0, 0.92, 0.28), emission_strength=4.0)
        segs = []
        for idx in range(7):
            s_emp = make_empty(f"Seg_{idx}", (0, -idx * 0.42 + 0.8, 0.45 + idx * 0.34), body)
            rad = 0.85 - idx * 0.06
            add_mesh(f"Coil_{idx}", "sphere", (0, 0, 0), (rad, rad * 1.15, rad), mat=scale_mat, parent=s_emp)
            add_mesh(f"Fin_{idx}", "cone", (0, -0.25, rad * 0.55), (0.14, 0.45, 0.52), (math.radians(-30), 0, 0), mat=fin_mat, parent=s_emp)
            segs.append(s_emp)
        head = segs[-1]
        add_mesh("DragonSnout", "cone", (0, 0.68, 0.05), (0.56, 0.52, 1.1), (math.radians(-85), 0, 0), mat=scale_mat, parent=head)
        add_mesh("EyeR", "sphere", (0.24, 0.32, 0.18), (0.14, 0.14, 0.14), mat=eye_mat, parent=head)
        add_mesh("EyeL", "sphere", (-0.24, 0.32, 0.18), (0.14, 0.14, 0.14), mat=eye_mat, parent=head)
        parts = {"body": body, "segs": segs}

    else:  # thunder_roc
        gold_feather = make_pbr_mat("SunFeather", (0.82, 0.48, 0.08), metallic=0.30, roughness=0.40, bump_strength=0.18)
        bolt_mat = make_pbr_mat("LightningCrest", (0.12, 0.72, 1.0), emission=(0.18, 0.80, 1.0), emission_strength=2.8, bump_strength=0.05)
        beak_mat = make_pbr_mat("GoldenBeak", (0.96, 0.78, 0.22), metallic=0.65, roughness=0.25)
        add_mesh("RocBody", "sphere", (0, 0, 1.95), (1.05, 1.65, 1.02), mat=gold_feather, parent=body)
        add_mesh("RocTail", "cone", (0, -1.15, 1.85), (1.05, 0.24, 1.15), (math.radians(82), 0, 0), mat=gold_feather, parent=body)
        add_mesh("RocHead", "sphere", (0, 0.92, 2.38), (0.64, 0.68, 0.62), mat=gold_feather, parent=body)
        add_mesh("RocBeak", "cone", (0, 1.40, 2.32), (0.30, 0.32, 0.58), (math.radians(-100), 0, 0), mat=beak_mat, parent=body)
        add_mesh("RocCrest", "cone", (0, 0.72, 2.86), (0.22, 0.68, 0.55), (math.radians(-22), 0, 0), mat=bolt_mat, parent=body)
        wing_r = make_empty("WingR", (0.48, 0.05, 2.12), body)
        wing_l = make_empty("WingL", (-0.48, 0.05, 2.12), body)
        for side, wing in [(1, wing_r), (-1, wing_l)]:
            add_mesh(f"WingInner_{side}", "cube", (side * 0.88, 0.04, 0.0), (1.55, 0.92, 0.14), (0, 0, side * math.radians(-10)), mat=gold_feather, parent=wing)
            add_mesh(f"WingOuter_{side}", "cone", (side * 2.05, -0.18, 0.02), (0.76, 0.14, 1.35), (0, side * math.radians(90), side * math.radians(-16)), mat=bolt_mat, parent=wing)
        parts = {"body": body, "wing_r": wing_r, "wing_l": wing_l}

    return turntable, parts


def animate_boss(boss_key, parts, frame_idx, frames):
    ang = (frame_idx / max(1, frames)) * math.pi * 2.0
    s = math.sin(ang)
    c = math.cos(ang)

    if boss_key == "mammoth":
        parts["body"].location.z = abs(c) * 0.12
        parts["head"].rotation_euler.x = math.radians(s * 14)
        parts["trunk"].rotation_euler.x = math.radians(-15 + s * 28)
        for idx, leg in enumerate(parts["legs"]):
            sign = 1 if idx in (0, 3) else -1
            leg.rotation_euler.x = math.radians(s * 24 * sign)

    elif boss_key == "magma_behemoth":
        parts["body"].location.z = abs(c) * 0.10
        parts["arm_r"].rotation_euler.x = math.radians(35 + s * 58)
        parts["arm_l"].rotation_euler.x = math.radians(35 - s * 42)
        parts["leg_r"].rotation_euler.x = math.radians(-s * 22)
        parts["leg_l"].rotation_euler.x = math.radians(s * 22)

    elif boss_key == "leviathan":
        for idx, seg in enumerate(parts["segs"]):
            seg.location.x = math.sin(ang + idx * 0.72) * 0.42
            seg.location.z = 0.45 + idx * 0.34 + math.cos(ang + idx * 0.6) * 0.12

    else:  # thunder_roc
        parts["body"].location.z = s * 0.24
        parts["wing_r"].rotation_euler.y = math.radians(-s * 38)
        parts["wing_l"].rotation_euler.y = math.radians(s * 38)


def main():
    opts = parse_cli_args()
    cell_w, cell_h = 192, 192
    frames = 6
    boss_manifest = {}

    for boss_key in ("mammoth", "magma_behemoth", "leviathan", "thunder_roc"):
        scene = reset_scene()
        configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
        setup_hades_lighting(scene)
        setup_iso_camera(scene, ortho_scale=6.4, target_z=1.55, distance=18.0, pitch_deg=58.0)

        turntable, parts = build_boss(boss_key)
        animate_boss(boss_key, parts, 0, frames)
        save_reusable_3d_assets(opts["out_dir"], f"boss_{boss_key}", opts["save_blend"], opts["export_glb"])

        sheet = SpriteSheetBuffer(frames * cell_w, len(DIRECTIONS) * cell_h)
        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_png = os.path.join(tmp_dir, "frame.png")
            for d_idx, d_name in enumerate(DIRECTIONS):
                turntable.rotation_euler.z = math.radians(DIR_YAW_DEG[d_name])
                for f_idx in range(frames):
                    animate_boss(boss_key, parts, f_idx, frames)
                    buf, fw, fh = render_frame_buffer(scene, tmp_png)
                    sheet.blit_cell(buf, fw, fh, d_idx, f_idx, cell_w, cell_h)

        rel_file = f"bosses/{boss_key}.png"
        sheet.save_png(os.path.join(opts["out_dir"], rel_file))
        boss_manifest[boss_key] = {
            "file": rel_file,
            "cellWidth": cell_w,
            "cellHeight": cell_h,
            "drawWidth": 134,
            "drawHeight": 134,
            "frames": frames,
            "fps": 8,
            "directions": DIRECTIONS,
        }
        print(f"[OneRing Blender] Baked World Boss '{boss_key}' -> {rel_file}")

    merge_manifest_section(opts["out_dir"], "bosses", boss_manifest)


if __name__ == "__main__":
    main()
