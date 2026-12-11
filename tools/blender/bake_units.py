"""
Headless Blender HD-2D Combat Fighter & Bender Sprite Atlas Generator.

Generates a stylized, rim-lit 3D warrior/bender rig with exaggerated Hades-style
fighting keyframes across all 15 UNIT_STATES x 4 isometric directions (60 rows x 8 cols):
  - assets/blender/units/unit_atlas_base.png   (full PBR + rim lighting)
  - assets/blender/units/unit_atlas_mask.png   (faction tunic/cloak/crest tint mask)
  - assets/blender/sources/warrior_rig.blend   (reusable 3D rig; optional .glb)

Usage:
  blender --background --python tools/blender/bake_units.py -- --fast
  blender --background --python tools/blender/bake_units.py -- --hq --export-glb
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
    UNIT_STATES,
    SpriteSheetBuffer,
    configure_render,
    make_pbr_mat,
    merge_manifest_section,
    parse_cli_args,
    render_frame_buffer,
    reset_scene,
    restore_from_normal_map_pass,
    restore_materials,
    save_reusable_3d_assets,
    setup_hades_lighting,
    setup_iso_camera,
    swap_to_faction_mask_pass,
    swap_to_normal_map_pass,
)


def create_part(name, prim, location, scale, rotation=(0, 0, 0), mat=None, parent=None):
    """Create a clean stylized 3D primitive mesh part parented to a rig bone/empty."""
    if prim == "cube":
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    elif prim == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.5, location=location)
    elif prim == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.5, depth=1.0, location=location)
    elif prim == "cone":
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.5, radius2=0.08, depth=1.0, location=location)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)

    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rotation
    bpy.ops.object.shade_smooth()
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def make_joint(name, location, parent=None):
    empty = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(empty)
    empty.location = location
    if parent is not None:
        empty.parent = parent
    return empty


def build_heroic_fighter_rig(scene):
    """
    Build a bold, readable Hades-proportioned 3D warrior/bender rig
    (broad shoulders, crisp armor plates, faction-masked tunic/cloak/crest,
    forged steel blade, and iron-rimmed round buckler).
    """
    mat_skin = make_pbr_mat("Skin", (0.72, 0.49, 0.35), metallic=0.0, roughness=0.56, bump_strength=0.05)
    mat_tunic = make_pbr_mat("FactionTunic", (0.62, 0.62, 0.66), metallic=0.05, roughness=0.68, bump_strength=0.14)
    mat_cloak = make_pbr_mat("FactionCloak", (0.56, 0.56, 0.62), metallic=0.05, roughness=0.72, bump_strength=0.18)
    mat_steel = make_pbr_mat("ForgedSteel", (0.68, 0.72, 0.78), metallic=0.88, roughness=0.26, bump_strength=0.08)
    mat_bronze = make_pbr_mat("BronzeTrim", (0.80, 0.56, 0.18), metallic=0.84, roughness=0.28, bump_strength=0.08)
    mat_leather = make_pbr_mat("DarkLeather", (0.14, 0.10, 0.07), metallic=0.05, roughness=0.68, bump_strength=0.16)
    mat_blade_glow = make_pbr_mat(
        "BladeEdge", (0.90, 0.96, 1.0), metallic=0.95, roughness=0.15, emission=(0.45, 0.72, 1.0), emission_strength=0.65, bump_strength=0.02
    )

    turntable = make_joint("Turntable", (0.0, 0.0, 0.0))
    root = make_joint("RootPelvis", (0.0, 0.0, 0.86), turntable)
    torso = make_joint("Torso", (0.0, 0.0, 0.16), root)
    head_j = make_joint("HeadJoint", (0.0, 0.0, 0.52), torso)
    sh_r = make_joint("ShoulderR", (0.28, 0.0, 0.36), torso)
    sh_l = make_joint("ShoulderL", (-0.28, 0.0, 0.36), torso)
    hip_r = make_joint("HipR", (0.14, 0.0, -0.04), root)
    hip_l = make_joint("HipL", (-0.14, 0.0, -0.04), root)
    cape_j = make_joint("CapeJoint", (0.0, -0.18, 0.36), torso)

    meshes = []

    # Pelvis & belted tunic skirt (faction masked)
    meshes.append(create_part("Pelvis", "cylinder", (0, 0, -0.02), (0.36, 0.28, 0.22), mat=mat_tunic, parent=root))
    meshes.append(create_part("Belt", "cylinder", (0, 0, 0.06), (0.39, 0.30, 0.08), mat=mat_leather, parent=root))
    meshes.append(create_part("Buckle", "cube", (0, 0.15, 0.06), (0.11, 0.06, 0.09), mat=mat_bronze, parent=root))

    # Heroic chest cuirass & faction surcoat
    meshes.append(create_part("ChestSurcoat", "cone", (0, 0, 0.20), (0.48, 0.34, 0.44), (math.pi, 0, 0), mat=mat_tunic, parent=torso))
    meshes.append(create_part("ChestPlate", "sphere", (0, 0.04, 0.24), (0.44, 0.32, 0.34), mat=mat_steel, parent=torso))
    meshes.append(create_part("PauldronR", "sphere", (0.28, 0.0, 0.38), (0.24, 0.22, 0.18), mat=mat_steel, parent=torso))
    meshes.append(create_part("PauldronL", "sphere", (-0.28, 0.0, 0.38), (0.24, 0.22, 0.18), mat=mat_steel, parent=torso))

    # Head, sculpted helm, visor & faction crest
    meshes.append(create_part("Head", "sphere", (0, 0, 0.14), (0.28, 0.28, 0.30), mat=mat_skin, parent=head_j))
    meshes.append(create_part("HelmDome", "sphere", (0, -0.02, 0.20), (0.32, 0.33, 0.24), mat=mat_steel, parent=head_j))
    meshes.append(create_part("HelmRim", "cylinder", (0, 0.0, 0.16), (0.33, 0.33, 0.05), mat=mat_bronze, parent=head_j))
    meshes.append(create_part("HelmCrest", "cube", (0, -0.04, 0.36), (0.07, 0.34, 0.18), mat=mat_cloak, parent=head_j))

    # Seamless flowing faction cape
    meshes.append(create_part("CapeUpper", "cube", (0, -0.05, -0.24), (0.44, 0.07, 0.56), (math.radians(14), 0, 0), mat=mat_cloak, parent=cape_j))
    meshes.append(create_part("CapeLower", "cube", (0, -0.14, -0.56), (0.54, 0.06, 0.48), (math.radians(20), 0, 0), mat=mat_cloak, parent=cape_j))

    # Right weapon arm + Forged Broadsword
    meshes.append(create_part("ArmR", "cylinder", (0, 0, -0.18), (0.14, 0.14, 0.38), mat=mat_skin, parent=sh_r))
    meshes.append(create_part("BracerR", "cylinder", (0, 0, -0.34), (0.16, 0.16, 0.18), mat=mat_steel, parent=sh_r))
    sword_j = make_joint("SwordJoint", (0.0, 0.08, -0.44), sh_r)
    meshes.append(create_part("SwordHilt", "cylinder", (0, 0.06, 0), (0.05, 0.05, 0.24), (math.radians(90), 0, 0), mat=mat_leather, parent=sword_j))
    meshes.append(create_part("SwordGuard", "cube", (0, 0.16, 0), (0.28, 0.05, 0.06), mat=mat_bronze, parent=sword_j))
    meshes.append(create_part("SwordBlade", "cube", (0, 0.56, 0), (0.09, 0.78, 0.03), mat=mat_blade_glow, parent=sword_j))
    meshes.append(create_part("SwordTip", "cone", (0, 1.02, 0), (0.09, 0.03, 0.18), (math.radians(-90), 0, 0), mat=mat_blade_glow, parent=sword_j))

    # Left shield arm + Iron-rimmed Buckler
    meshes.append(create_part("ArmL", "cylinder", (0, 0, -0.18), (0.14, 0.14, 0.38), mat=mat_skin, parent=sh_l))
    meshes.append(create_part("BracerL", "cylinder", (0, 0, -0.34), (0.16, 0.16, 0.18), mat=mat_steel, parent=sh_l))
    meshes.append(create_part("ShieldFace", "cylinder", (-0.08, 0.12, -0.34), (0.38, 0.38, 0.06), (0, math.radians(90), 0), mat=mat_tunic, parent=sh_l))
    meshes.append(create_part("ShieldBoss", "sphere", (-0.12, 0.12, -0.34), (0.12, 0.14, 0.14), mat=mat_bronze, parent=sh_l))

    # Legs & armored greaves/boots
    meshes.append(create_part("LegR", "cylinder", (0, 0, -0.34), (0.17, 0.17, 0.62), mat=mat_leather, parent=hip_r))
    meshes.append(create_part("GreaveR", "cylinder", (0, 0.02, -0.62), (0.19, 0.22, 0.30), mat=mat_steel, parent=hip_r))
    meshes.append(create_part("LegL", "cylinder", (0, 0, -0.34), (0.17, 0.17, 0.62), mat=mat_leather, parent=hip_l))
    meshes.append(create_part("GreaveL", "cylinder", (0, 0.02, -0.62), (0.19, 0.22, 0.30), mat=mat_steel, parent=hip_l))

    joints = {
        "turntable": turntable,
        "root": root,
        "torso": torso,
        "head": head_j,
        "sh_r": sh_r,
        "sh_l": sh_l,
        "hip_r": hip_r,
        "hip_l": hip_l,
        "cape": cape_j,
        "sword": sword_j,
    }
    return joints, meshes, {"FactionTunic", "FactionCloak"}


def apply_combat_pose(joints, state, frame_idx, frame_count):
    """Apply expressive Hades-inspired fighting & bending poses for every state frame."""
    t = frame_idx / max(1, frame_count)
    ang = t * math.pi * 2.0

    # Reset all joints to neutral athletic stance
    joints["root"].location = Vector((0.0, 0.0, 0.86))
    joints["root"].rotation_euler = Euler((0, 0, 0), "XYZ")
    joints["torso"].rotation_euler = Euler((0, 0, 0), "XYZ")
    joints["head"].rotation_euler = Euler((0, 0, 0), "XYZ")
    joints["sh_r"].rotation_euler = Euler((math.radians(24), math.radians(-10), 0), "XYZ")
    joints["sh_l"].rotation_euler = Euler((math.radians(28), math.radians(14), 0), "XYZ")
    joints["hip_r"].rotation_euler = Euler((math.radians(-6), 0, 0), "XYZ")
    joints["hip_l"].rotation_euler = Euler((math.radians(6), 0, 0), "XYZ")
    joints["cape"].rotation_euler = Euler((math.radians(10), 0, 0), "XYZ")
    joints["sword"].rotation_euler = Euler((0, 0, 0), "XYZ")

    if state == "idle":
        bob = math.sin(ang) * 0.035
        joints["root"].location.z = 0.86 + bob
        joints["torso"].rotation_euler.x = math.radians(4 + math.sin(ang) * 2.5)
        joints["sh_r"].rotation_euler.x = math.radians(22 + math.sin(ang) * 6)
        joints["cape"].rotation_euler.x = math.radians(12 + math.sin(ang + 1.0) * 8)

    elif state == "walk":
        stride = math.sin(ang)
        lift = abs(math.cos(ang)) * 0.07
        joints["root"].location.z = 0.84 + lift
        joints["torso"].rotation_euler = Euler((math.radians(14), 0, math.radians(-stride * 12)), "XYZ")
        joints["hip_r"].rotation_euler.x = math.radians(stride * 38)
        joints["hip_l"].rotation_euler.x = math.radians(-stride * 38)
        joints["sh_r"].rotation_euler.x = math.radians(24 - stride * 34)
        joints["sh_l"].rotation_euler.x = math.radians(24 + stride * 34)
        joints["cape"].rotation_euler.x = math.radians(28 + abs(stride) * 14)

    elif state == "attack":
        # 3-Phase Hades Combat Slash: Anticipation (0-1) -> Explosive Strike (2-3) -> Recovery (4-5)
        if frame_idx <= 1:
            p = (frame_idx + 1) / 2.0
            joints["root"].location.z = 0.78
            joints["torso"].rotation_euler = Euler((math.radians(-12 * p), 0, math.radians(-48 * p)), "XYZ")
            joints["sh_r"].rotation_euler = Euler((math.radians(135 * p), math.radians(-35 * p), math.radians(-30 * p)), "XYZ")
            joints["sh_l"].rotation_euler = Euler((math.radians(45 * p), math.radians(25 * p), 0), "XYZ")
            joints["hip_r"].rotation_euler.x = math.radians(-22 * p)
            joints["hip_l"].rotation_euler.x = math.radians(24 * p)
            joints["cape"].rotation_euler.x = math.radians(22)
        elif frame_idx <= 3:
            p = (frame_idx - 1) / 2.0
            joints["root"].location = Vector((0.0, 0.22 * p, 0.80))
            joints["torso"].rotation_euler = Euler((math.radians(26), 0, math.radians(58 * p)), "XYZ")
            joints["sh_r"].rotation_euler = Euler((math.radians(95), math.radians(38 * p), math.radians(65 * p)), "XYZ")
            joints["sword"].rotation_euler = Euler((math.radians(-28), 0, math.radians(35 * p)), "XYZ")
            joints["sh_l"].rotation_euler = Euler((math.radians(-32), math.radians(20), 0), "XYZ")
            joints["hip_r"].rotation_euler.x = math.radians(34)
            joints["hip_l"].rotation_euler.x = math.radians(-30)
            joints["cape"].rotation_euler.x = math.radians(58)
        else:
            p = (frame_idx - 3) / max(1, frame_count - 4)
            joints["root"].location = Vector((0.0, 0.14 * (1 - p), 0.84))
            joints["torso"].rotation_euler = Euler((math.radians(16 * (1 - p)), 0, math.radians(34 * (1 - p))), "XYZ")
            joints["sh_r"].rotation_euler = Euler((math.radians(45 - 20 * p), math.radians(20 * (1 - p)), math.radians(30 * (1 - p))), "XYZ")
            joints["cape"].rotation_euler.x = math.radians(34 - 16 * p)

    elif state in ("chop", "build"):
        chop_s = math.sin(ang)
        joints["torso"].rotation_euler.x = math.radians(12 + chop_s * 18)
        joints["sh_r"].rotation_euler.x = math.radians(85 + chop_s * 55)
        joints["sh_l"].rotation_euler.x = math.radians(55 + chop_s * 35)
        joints["cape"].rotation_euler.x = math.radians(22 + abs(chop_s) * 14)

    elif state == "dodge":
        # Acrobatic low dash-tuck
        joints["root"].location = Vector((0.0, 0.14 * math.sin(t * math.pi), 0.62 + 0.18 * math.sin(t * math.pi)))
        joints["root"].rotation_euler.x = math.radians(38 + t * 55)
        joints["hip_r"].rotation_euler.x = math.radians(45)
        joints["hip_l"].rotation_euler.x = math.radians(-35)
        joints["sh_r"].rotation_euler.x = math.radians(-40)
        joints["sh_l"].rotation_euler.x = math.radians(65)
        joints["cape"].rotation_euler.x = math.radians(68)

    elif state == "block":
        joints["root"].location.z = 0.72
        joints["torso"].rotation_euler = Euler((math.radians(16), 0, math.radians(-24)), "XYZ")
        joints["sh_l"].rotation_euler = Euler((math.radians(78), math.radians(-36), math.radians(32)), "XYZ")
        joints["sh_r"].rotation_euler = Euler((math.radians(12), math.radians(-24), 0), "XYZ")
        joints["hip_r"].rotation_euler.x = math.radians(-24)
        joints["hip_l"].rotation_euler.x = math.radians(24)

    elif state == "earth_stomp":
        # Hung-Gar Stomp -> Boulder Lift -> Palm Thrust
        if frame_idx < 2:
            joints["root"].location.z = 0.90
            joints["hip_r"].rotation_euler.x = math.radians(62)
            joints["sh_r"].rotation_euler.x = math.radians(120)
            joints["sh_l"].rotation_euler.x = math.radians(120)
        elif frame_idx < 4:
            joints["root"].location.z = 0.66
            joints["torso"].rotation_euler.x = math.radians(24)
            joints["hip_r"].rotation_euler.x = math.radians(-28)
            joints["hip_l"].rotation_euler.x = math.radians(28)
            joints["sh_r"].rotation_euler.x = math.radians(145)
            joints["sh_l"].rotation_euler.x = math.radians(145)
            joints["cape"].rotation_euler.x = math.radians(48)
        else:
            joints["root"].location = Vector((0.0, 0.16, 0.78))
            joints["torso"].rotation_euler.x = math.radians(28)
            joints["sh_r"].rotation_euler.x = math.radians(95)
            joints["sh_l"].rotation_euler.x = math.radians(95)

    elif state in ("bend_cast", "fire_kata"):
        spin = math.sin(ang)
        joints["root"].location.z = 0.84 + abs(spin) * 0.12
        joints["torso"].rotation_euler = Euler((math.radians(18), 0, math.radians(spin * 52)), "XYZ")
        joints["sh_r"].rotation_euler = Euler((math.radians(95 + spin * 35), math.radians(-25), 0), "XYZ")
        joints["sh_l"].rotation_euler = Euler((math.radians(95 - spin * 35), math.radians(25), 0), "XYZ")
        joints["hip_r"].rotation_euler.x = math.radians(spin * 36)
        joints["hip_l"].rotation_euler.x = math.radians(-spin * 36)
        joints["cape"].rotation_euler.x = math.radians(45 + abs(spin) * 20)

    elif state in ("air_levitate", "air_flight", "fire_jet"):
        is_dash = state != "air_levitate"
        joints["root"].location.z = 1.18 + math.sin(ang) * 0.08
        joints["root"].rotation_euler.x = math.radians(38 if is_dash else 6)
        joints["sh_r"].rotation_euler = Euler((math.radians(-25 if is_dash else 48), math.radians(-38), 0), "XYZ")
        joints["sh_l"].rotation_euler = Euler((math.radians(-25 if is_dash else 48), math.radians(38), 0), "XYZ")
        joints["hip_r"].rotation_euler.x = math.radians(-24 if is_dash else 35)
        joints["hip_l"].rotation_euler.x = math.radians(-14 if is_dash else 35)
        joints["cape"].rotation_euler.x = math.radians(72 if is_dash else 35)

    elif state == "swim":
        joints["root"].location.z = 0.56
        joints["root"].rotation_euler.x = math.radians(72)
        joints["sh_r"].rotation_euler.x = math.radians(90 + math.sin(ang) * 75)
        joints["sh_l"].rotation_euler.x = math.radians(90 - math.sin(ang) * 75)
        joints["hip_r"].rotation_euler.x = math.radians(math.sin(ang * 2) * 24)
        joints["hip_l"].rotation_euler.x = math.radians(-math.sin(ang * 2) * 24)

    elif state == "water_surf":
        joints["root"].location.z = 0.88 + math.sin(ang) * 0.06
        joints["torso"].rotation_euler = Euler((math.radians(14), math.radians(math.sin(ang) * 10), math.radians(28)), "XYZ")
        joints["sh_r"].rotation_euler = Euler((math.radians(42), math.radians(-48), 0), "XYZ")
        joints["sh_l"].rotation_euler = Euler((math.radians(42), math.radians(48), 0), "XYZ")
        joints["hip_r"].rotation_euler.x = math.radians(-26)
        joints["hip_l"].rotation_euler.x = math.radians(26)
        joints["cape"].rotation_euler.x = math.radians(48)


def main():
    opts = parse_cli_args()
    cell_w, cell_h = 128, 128
    max_frames = max(f for _, f, _ in UNIT_STATES)
    rows_meta = []
    for st_name, f_count, fps in UNIT_STATES:
        for d in DIRECTIONS:
            rows_meta.append({"state": st_name, "dir": d, "frames": f_count, "fps": fps})

    num_rows = len(rows_meta)
    sheet_base = SpriteSheetBuffer(max_frames * cell_w, num_rows * cell_h)
    sheet_mask = SpriteSheetBuffer(max_frames * cell_w, num_rows * cell_h)
    sheet_norm = SpriteSheetBuffer(max_frames * cell_w, num_rows * cell_h)

    scene = reset_scene()
    configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
    setup_hades_lighting(scene)
    setup_iso_camera(scene, ortho_scale=2.90, target_z=0.92, distance=12.0, pitch_deg=58.0)

    joints, meshes, mask_mats = build_heroic_fighter_rig(scene)

    # Save reusable .blend (and optional .glb) in neutral heroic pose
    apply_combat_pose(joints, "idle", 0, 4)
    save_reusable_3d_assets(opts["out_dir"], "warrior_rig", opts["save_blend"], opts["export_glb"])

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_png = os.path.join(tmp_dir, "frame.png")

        # Pass 1: Full PBR + Hades Rim Lighting
        for r_idx, row in enumerate(rows_meta):
            joints["turntable"].rotation_euler.z = math.radians(DIR_YAW_DEG[row["dir"]])
            for f_idx in range(row["frames"]):
                apply_combat_pose(joints, row["state"], f_idx, row["frames"])
                buf, fw, fh = render_frame_buffer(scene, tmp_png)
                sheet_base.blit_cell(buf, fw, fh, r_idx, f_idx, cell_w, cell_h)

        # Pass 2: Faction-Tint Alpha Mask Pass (fast Holdout + White Emission)
        backup = swap_to_faction_mask_pass(meshes, mask_mats)
        orig_samples = scene.cycles.samples if scene.render.engine == "CYCLES" else None
        if scene.render.engine == "CYCLES":
            scene.cycles.samples = 2
        for r_idx, row in enumerate(rows_meta):
            joints["turntable"].rotation_euler.z = math.radians(DIR_YAW_DEG[row["dir"]])
            for f_idx in range(row["frames"]):
                apply_combat_pose(joints, row["state"], f_idx, row["frames"])
                buf, fw, fh = render_frame_buffer(scene, tmp_png)
                sheet_mask.blit_cell(buf, fw, fh, r_idx, f_idx, cell_w, cell_h)
        if orig_samples is not None:
            scene.cycles.samples = orig_samples
        restore_materials(backup)

        # Pass 3: OpenGL Camera-Space Normal Map (for Godot 4 HD-2D dynamic lighting!)
        norm_state = swap_to_normal_map_pass(scene, meshes)
        for r_idx, row in enumerate(rows_meta):
            joints["turntable"].rotation_euler.z = math.radians(DIR_YAW_DEG[row["dir"]])
            for f_idx in range(row["frames"]):
                apply_combat_pose(joints, row["state"], f_idx, row["frames"])
                buf, fw, fh = render_frame_buffer(scene, tmp_png)
                sheet_norm.blit_cell(buf, fw, fh, r_idx, f_idx, cell_w, cell_h)
        restore_from_normal_map_pass(scene, norm_state)

    base_rel = "units/unit_atlas_base.png"
    mask_rel = "units/unit_atlas_mask.png"
    norm_rel = "units/unit_atlas_normal.png"
    sheet_base.save_png(os.path.join(opts["out_dir"], base_rel))
    sheet_mask.save_png(os.path.join(opts["out_dir"], mask_rel))
    sheet_norm.save_png(os.path.join(opts["out_dir"], norm_rel))

    merge_manifest_section(
        opts["out_dir"],
        "units",
        {
            "base": base_rel,
            "mask": mask_rel,
            "normal": norm_rel,
            "cellWidth": cell_w,
            "cellHeight": cell_h,
            "drawWidth": 58,
            "drawHeight": 58,
            "footOffsetY": 9,
            "maxFrames": max_frames,
            "rows": rows_meta,
        },
    )
    print(f"[OneRing Blender] Baked HD-2D combat unit atlas ({num_rows} rows x {max_frames} cols) -> {opts['out_dir']}")


if __name__ == "__main__":
    main()
