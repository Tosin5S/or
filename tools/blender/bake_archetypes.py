"""
Headless Blender HD-2D Combat Archetype Fighter Generator (Base + Faction Mask + Normal Map).

Builds & renders 4 unmistakable combat silhouettes (with Base PBR, Faction Tint Mask,
AND OpenGL Camera-Space Normal Maps for Godot 4 real-time 2.5D lighting!):
  - hero_t101s    (Crowned Sovereign Ring-Bearer with golden greatsword & blazing One Ring)
  - archer        (Hooded Ranger with back quiver & drawn recurve bow + arrow)
  - fire_bender   (Agni Flame Striker with blazing gauntlets & hovering fire orbs)
  - mystic_bender (Water/Earth/Air Master with martial robes & levitating elemental orbs)

Also exports articulated 3D `.glb` models for each archetype into `assets/blender/models/`!

Usage:
  blender --background --factory-startup --python-exit-code 1 \
    --python tools/blender/bake_archetypes.py -- --fast
"""

import math
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
from mathutils import Euler, Vector

from bake_units import apply_combat_pose, create_part, make_joint
from glb_exporter import export_scene_to_glb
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
    restore_from_normal_map_pass,
    restore_materials,
    save_reusable_3d_assets,
    setup_hades_lighting,
    setup_iso_camera,
    swap_to_faction_mask_pass,
    swap_to_normal_map_pass,
)

ARCHETYPE_STATES = [
    ("idle", 4, 4),
    ("walk", 6, 11),
    ("attack", 6, 13),
    ("dodge", 4, 14),
    ("block", 4, 10),
    ("bend_cast", 6, 12),
]


def build_archetype_rig(arch_key):
    """Build a specialized heroic 3D combat rig with distinct weapons, headgear & aura."""
    mat_skin = make_pbr_mat("Skin", (0.72, 0.49, 0.35), roughness=0.56, bump_strength=0.05)
    mat_tunic = make_pbr_mat("FactionTunic", (0.62, 0.62, 0.66), roughness=0.66, bump_strength=0.14)
    mat_cloak = make_pbr_mat("FactionCloak", (0.56, 0.56, 0.62), roughness=0.72, bump_strength=0.18)
    mat_dark = make_pbr_mat("DarkArmor", (0.14, 0.13, 0.16), metallic=0.75, roughness=0.34, bump_strength=0.12)
    mat_leather = make_pbr_mat("Leather", (0.20, 0.13, 0.08), roughness=0.72, bump_strength=0.18)
    mat_wood = make_pbr_mat("BowWood", (0.42, 0.24, 0.10), roughness=0.65, bump_strength=0.16)
    mat_gold = make_pbr_mat(
        "RoyalGold", (0.96, 0.72, 0.16), metallic=0.92, roughness=0.20, emission=(0.95, 0.68, 0.12), emission_strength=0.9
    )
    mat_ring_glow = make_pbr_mat(
        "OneRingGlow", (1.0, 0.80, 0.18), metallic=0.95, roughness=0.12, emission=(1.0, 0.78, 0.12), emission_strength=3.2
    )
    mat_fire = make_pbr_mat(
        "FlameCore", (0.98, 0.18, 0.01), roughness=0.28, emission=(1.0, 0.24, 0.01), emission_strength=1.9
    )
    mat_elem = make_pbr_mat(
        "MysticEnergy", (0.20, 0.78, 1.0), roughness=0.20, emission=(0.24, 0.82, 1.0), emission_strength=2.4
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
    sword_j = make_joint("SwordJoint", (0.0, 0.08, -0.44), sh_r)

    meshes = []

    # Core limbs & pelvis shared cleanly across archetypes
    meshes.append(create_part("Pelvis", "cylinder", (0, 0, -0.02), (0.36, 0.28, 0.24), mat=mat_tunic, parent=root))
    meshes.append(create_part("Belt", "cylinder", (0, 0, 0.06), (0.40, 0.31, 0.09), mat=mat_gold if arch_key == "hero_t101s" else mat_leather, parent=root))
    meshes.append(create_part("LegR", "cylinder", (0, 0, -0.34), (0.17, 0.17, 0.62), mat=mat_leather, parent=hip_r))
    meshes.append(create_part("LegL", "cylinder", (0, 0, -0.34), (0.17, 0.17, 0.62), mat=mat_leather, parent=hip_l))
    boot_mat = mat_dark if arch_key == "hero_t101s" else mat_leather
    meshes.append(create_part("BootR", "cylinder", (0, 0.02, -0.62), (0.20, 0.23, 0.30), mat=boot_mat, parent=hip_r))
    meshes.append(create_part("BootL", "cylinder", (0, 0.02, -0.62), (0.20, 0.23, 0.30), mat=boot_mat, parent=hip_l))
    meshes.append(create_part("ArmR", "cylinder", (0, 0, -0.18), (0.14, 0.14, 0.38), mat=mat_skin, parent=sh_r))
    meshes.append(create_part("ArmL", "cylinder", (0, 0, -0.18), (0.14, 0.14, 0.38), mat=mat_skin, parent=sh_l))
    meshes.append(create_part("Head", "sphere", (0, 0, 0.14), (0.28, 0.28, 0.30), mat=mat_skin, parent=head_j))

    if arch_key == "hero_t101s":
        # Sovereign Crowned Dark-Gold Plate + Blazing One Ring + Twin-Runed Golden Greatsword
        meshes.append(create_part("RoyalSurcoat", "cone", (0, 0, 0.20), (0.52, 0.36, 0.46), (math.pi, 0, 0), mat=mat_tunic, parent=torso))
        meshes.append(create_part("SovereignCuirass", "sphere", (0, 0.05, 0.24), (0.48, 0.35, 0.36), mat=mat_dark, parent=torso))
        meshes.append(create_part("ChestEmblem", "cube", (0, 0.22, 0.26), (0.16, 0.06, 0.22), mat=mat_gold, parent=torso))
        for sx in (-0.31, 0.31):
            meshes.append(create_part(f"RoyalPauldron_{sx}", "sphere", (sx, 0, 0.40), (0.28, 0.26, 0.22), mat=mat_dark, parent=torso))
            meshes.append(create_part(f"PauldronTrim_{sx}", "cone", (sx * 1.15, 0, 0.50), (0.16, 0.16, 0.24), mat=mat_gold, parent=torso))
        # Sovereign Crowned Helm
        meshes.append(create_part("CrownHelm", "sphere", (0, -0.01, 0.20), (0.33, 0.34, 0.25), mat=mat_dark, parent=head_j))
        meshes.append(create_part("CrownBand", "cylinder", (0, 0, 0.24), (0.36, 0.36, 0.08), mat=mat_gold, parent=head_j))
        for sp_ang in (0, 72, 144, 216, 288):
            rad = math.radians(sp_ang)
            meshes.append(create_part(f"CrownSpike_{sp_ang}", "cone", (math.cos(rad) * 0.15, math.sin(rad) * 0.15, 0.38), (0.07, 0.07, 0.24), mat=mat_gold, parent=head_j))
        # Flowing Imperial Cape
        meshes.append(create_part("CapeUpper", "cube", (0, -0.05, -0.24), (0.52, 0.07, 0.60), (math.radians(14), 0, 0), mat=mat_cloak, parent=cape_j))
        meshes.append(create_part("CapeLower", "cube", (0, -0.15, -0.60), (0.66, 0.06, 0.54), (math.radians(20), 0, 0), mat=mat_cloak, parent=cape_j))
        # Golden Greatsword in Right Hand
        meshes.append(create_part("GreatswordHilt", "cylinder", (0, 0.06, 0), (0.06, 0.06, 0.30), (math.radians(90), 0, 0), mat=mat_dark, parent=sword_j))
        meshes.append(create_part("GreatswordGuard", "cube", (0, 0.18, 0), (0.40, 0.07, 0.08), mat=mat_gold, parent=sword_j))
        meshes.append(create_part("GreatswordBlade", "cube", (0, 0.68, 0), (0.13, 1.02, 0.04), mat=mat_gold, parent=sword_j))
        meshes.append(create_part("GreatswordTip", "cone", (0, 1.28, 0), (0.13, 0.04, 0.24), (math.radians(-90), 0, 0), mat=mat_ring_glow, parent=sword_j))
        # Blazing One Ring Gauntlet in Left Hand
        meshes.append(create_part("RingGauntlet", "cylinder", (0, 0, -0.36), (0.18, 0.18, 0.20), mat=mat_dark, parent=sh_l))
        bpy.ops.mesh.primitive_torus_add(major_radius=0.14, minor_radius=0.04, location=(0, 0.06, -0.46))
        ring_obj = bpy.context.active_object
        ring_obj.name = "TheOneRing"
        ring_obj.data.materials.append(mat_ring_glow)
        ring_obj.parent = sh_l
        meshes.append(ring_obj)

    elif arch_key == "archer":
        # Agile Hooded Ranger + Back Quiver + Curved Recurve Bow & Arrow
        meshes.append(create_part("RangerJerkin", "cone", (0, 0, 0.20), (0.44, 0.30, 0.44), (math.pi, 0, 0), mat=mat_tunic, parent=torso))
        meshes.append(create_part("RangerHood", "cone", (0, -0.06, 0.28), (0.38, 0.42, 0.36), (math.radians(-16), 0, 0), mat=mat_cloak, parent=head_j))
        meshes.append(create_part("Quiver", "cylinder", (-0.12, -0.22, 0.24), (0.14, 0.14, 0.56), (math.radians(12), math.radians(-22), 0), mat=mat_leather, parent=torso))
        for q_i in (-0.03, 0.0, 0.03):
            meshes.append(create_part(f"QuiverFletch_{q_i}", "cone", (-0.18 + q_i, -0.26, 0.54), (0.06, 0.06, 0.14), mat=mat_gold, parent=torso))
        meshes.append(create_part("RangerCape", "cube", (0, -0.08, -0.34), (0.38, 0.05, 0.68), (math.radians(16), 0, 0), mat=mat_cloak, parent=cape_j))
        # Joined Curved Recurve Bow on Left Arm + taut bowstring
        meshes.append(create_part("BowRiser", "cylinder", (0, 0.22, -0.40), (0.06, 0.06, 0.34), (0, 0, 0), mat=mat_wood, parent=sh_l))
        meshes.append(create_part("BowLimbUp", "cylinder", (0, 0.16, -0.14), (0.05, 0.05, 0.36), (math.radians(-26), 0, 0), mat=mat_wood, parent=sh_l))
        meshes.append(create_part("BowLimbDn", "cylinder", (0, 0.16, -0.66), (0.05, 0.05, 0.36), (math.radians(26), 0, 0), mat=mat_wood, parent=sh_l))
        meshes.append(create_part("BowString", "cylinder", (0, 0.08, -0.40), (0.018, 0.018, 0.78), (0, 0, 0), mat=mat_gold, parent=sh_l))
        # Nocked Arrow in Right Hand
        meshes.append(create_part("ArrowShaft", "cylinder", (0, 0.34, 0), (0.03, 0.03, 0.85), (math.radians(90), 0, 0), mat=mat_wood, parent=sword_j))
        meshes.append(create_part("ArrowTip", "cone", (0, 0.78, 0), (0.08, 0.08, 0.16), (math.radians(-90), 0, 0), mat=mat_gold, parent=sword_j))

    elif arch_key == "fire_bender":
        # Agni Flame Striker: Spiked Shoulder Guards, Flared Sash & Twin Molten Flame Fists
        meshes.append(create_part("AgniGi", "cone", (0, 0, 0.20), (0.48, 0.32, 0.44), (math.pi, 0, 0), mat=mat_tunic, parent=torso))
        meshes.append(create_part("AgniSash", "cube", (0, 0.16, -0.14), (0.24, 0.06, 0.42), mat=mat_cloak, parent=root))
        for sx in (-0.30, 0.30):
            meshes.append(create_part(f"FlameShoulder_{sx}", "cone", (sx, 0, 0.42), (0.26, 0.24, 0.26), (0, sx * -0.9, 0), mat=mat_dark, parent=torso))
        meshes.append(create_part("Topknot", "cone", (0, -0.04, 0.34), (0.14, 0.14, 0.24), mat=mat_dark, parent=head_j))
        meshes.append(create_part("FlameCrown", "cube", (0, 0.04, 0.28), (0.16, 0.08, 0.14), mat=mat_fire, parent=head_j))
        meshes.append(create_part("FlameCape", "cube", (0, -0.08, -0.34), (0.44, 0.05, 0.66), (math.radians(18), 0, 0), mat=mat_cloak, parent=cape_j))
        # Blazing Flame Orbs & Gauntlets on BOTH fists
        meshes.append(create_part("FireFistR", "sphere", (0, 0.10, -0.44), (0.30, 0.30, 0.30), mat=mat_fire, parent=sh_r))
        meshes.append(create_part("FireFistL", "sphere", (0, 0.10, -0.44), (0.30, 0.30, 0.30), mat=mat_fire, parent=sh_l))

    else:  # mystic_bender (Water / Earth / Air Master)
        # Flowing Elemental Robes + Martial Headband + Levitating Elemental Ring & Dual Orbs
        meshes.append(create_part("MysticRobe", "cone", (0, 0, 0.18), (0.50, 0.36, 0.48), (math.pi, 0, 0), mat=mat_tunic, parent=torso))
        meshes.append(create_part("MysticMantle", "cylinder", (0, 0, 0.36), (0.52, 0.38, 0.14), mat=mat_cloak, parent=torso))
        meshes.append(create_part("Headband", "cylinder", (0, 0, 0.20), (0.31, 0.31, 0.06), mat=mat_cloak, parent=head_j))
        meshes.append(create_part("MysticCape", "cube", (0, -0.09, -0.36), (0.48, 0.06, 0.72), (math.radians(16), 0, 0), mat=mat_cloak, parent=cape_j))
        # Elemental Staff + Floating Energy Orbs
        meshes.append(create_part("ElemStaff", "cylinder", (0, 0.12, 0), (0.05, 0.05, 1.45), (math.radians(14), 0, 0), mat=mat_wood, parent=sword_j))
        meshes.append(create_part("StaffCrystal", "sphere", (0, 0.28, 0.72), (0.24, 0.24, 0.24), mat=mat_elem, parent=sword_j))
        meshes.append(create_part("MysticOrbL", "sphere", (0, 0.16, -0.46), (0.26, 0.26, 0.26), mat=mat_elem, parent=sh_l))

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


def apply_archetype_pose(arch_key, joints, state, frame_idx, frame_count):
    """Apply tailored combat choreography per archetype (bow draw for archer, etc.)."""
    apply_combat_pose(joints, state, frame_idx, frame_count)
    if arch_key == "archer" and state == "attack":
        # Smooth recurve bow draw -> hold -> release recoil
        if frame_idx <= 2:
            draw = (frame_idx + 1) / 3.0
            joints["torso"].rotation_euler = Euler((math.radians(6), 0, math.radians(52 * draw)), "XYZ")
            joints["sh_l"].rotation_euler = Euler((math.radians(90), math.radians(15), 0), "XYZ")
            joints["sh_r"].rotation_euler = Euler((math.radians(88), math.radians(-42 * draw), 0), "XYZ")
        else:
            rel = (frame_idx - 2) / max(1, frame_count - 3)
            joints["torso"].rotation_euler = Euler((math.radians(6), 0, math.radians(52 * (1 - rel * 0.6))), "XYZ")
            joints["sh_l"].rotation_euler = Euler((math.radians(90), math.radians(15), 0), "XYZ")
            joints["sh_r"].rotation_euler = Euler((math.radians(78 - rel * 24), math.radians(-52 + rel * 18), 0), "XYZ")
    elif arch_key in ("fire_bender", "mystic_bender") and state == "attack":
        # Twin-fist martial arts elemental blast combo
        apply_combat_pose(joints, "fire_kata" if arch_key == "fire_bender" else "bend_cast", frame_idx, frame_count)


def main():
    opts = parse_cli_args()
    cell_w, cell_h = 128, 128
    max_frames = max(f for _, f, _ in ARCHETYPE_STATES)
    rows_meta = []
    for st_name, f_count, fps in ARCHETYPE_STATES:
        for d in DIRECTIONS:
            rows_meta.append({"state": st_name, "dir": d, "frames": f_count, "fps": fps})

    num_rows = len(rows_meta)
    arch_manifest = {}

    for arch_key in ("hero_t101s", "archer", "fire_bender", "mystic_bender"):
        scene = reset_scene()
        configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
        setup_hades_lighting(scene)
        setup_iso_camera(scene, ortho_scale=3.05, target_z=0.94, distance=12.0, pitch_deg=58.0)

        joints, meshes, mask_mats = build_archetype_rig(arch_key)
        apply_archetype_pose(arch_key, joints, "idle", 0, 4)

        # Save reusable .blend + export lightweight 3D .glb for Three.js / Godot 4 3D too!
        save_reusable_3d_assets(opts["out_dir"], f"arch_{arch_key}", opts["save_blend"], False)
        glb_path = os.path.join(opts["out_dir"], "models", f"arch_{arch_key}.glb")
        export_scene_to_glb(glb_path)

        sheet_base = SpriteSheetBuffer(max_frames * cell_w, num_rows * cell_h)
        sheet_mask = SpriteSheetBuffer(max_frames * cell_w, num_rows * cell_h)
        sheet_norm = SpriteSheetBuffer(max_frames * cell_w, num_rows * cell_h)

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_png = os.path.join(tmp_dir, "frame.png")

            # Pass 1: Full PBR + Hades Rim Lighting
            for r_idx, row in enumerate(rows_meta):
                joints["turntable"].rotation_euler.z = math.radians(DIR_YAW_DEG[row["dir"]])
                for f_idx in range(row["frames"]):
                    apply_archetype_pose(arch_key, joints, row["state"], f_idx, row["frames"])
                    buf, fw, fh = render_frame_buffer(scene, tmp_png)
                    sheet_base.blit_cell(buf, fw, fh, r_idx, f_idx, cell_w, cell_h)

            # Pass 2: Faction-Tint Alpha Mask
            mask_backup = swap_to_faction_mask_pass(meshes, mask_mats)
            orig_s = scene.cycles.samples if scene.render.engine == "CYCLES" else None
            if scene.render.engine == "CYCLES":
                scene.cycles.samples = 2
            for r_idx, row in enumerate(rows_meta):
                joints["turntable"].rotation_euler.z = math.radians(DIR_YAW_DEG[row["dir"]])
                for f_idx in range(row["frames"]):
                    apply_archetype_pose(arch_key, joints, row["state"], f_idx, row["frames"])
                    buf, fw, fh = render_frame_buffer(scene, tmp_png)
                    sheet_mask.blit_cell(buf, fw, fh, r_idx, f_idx, cell_w, cell_h)
            if orig_s is not None:
                scene.cycles.samples = orig_s
            restore_materials(mask_backup)

            # Pass 3: OpenGL Camera-Space Normal Map (for Godot 4 HD-2D real-time lighting!)
            norm_state = swap_to_normal_map_pass(scene, meshes)
            for r_idx, row in enumerate(rows_meta):
                joints["turntable"].rotation_euler.z = math.radians(DIR_YAW_DEG[row["dir"]])
                for f_idx in range(row["frames"]):
                    apply_archetype_pose(arch_key, joints, row["state"], f_idx, row["frames"])
                    buf, fw, fh = render_frame_buffer(scene, tmp_png)
                    sheet_norm.blit_cell(buf, fw, fh, r_idx, f_idx, cell_w, cell_h)
            restore_from_normal_map_pass(scene, norm_state)

        base_rel = f"units/arch_{arch_key}_base.png"
        mask_rel = f"units/arch_{arch_key}_mask.png"
        norm_rel = f"units/arch_{arch_key}_normal.png"
        sheet_base.save_png(os.path.join(opts["out_dir"], base_rel))
        sheet_mask.save_png(os.path.join(opts["out_dir"], mask_rel))
        sheet_norm.save_png(os.path.join(opts["out_dir"], norm_rel))

        arch_manifest[arch_key] = {
            "base": base_rel,
            "mask": mask_rel,
            "normal": norm_rel,
            "cellWidth": cell_w,
            "cellHeight": cell_h,
            "drawWidth": 62 if arch_key == "hero_t101s" else 58,
            "drawHeight": 62 if arch_key == "hero_t101s" else 58,
            "footOffsetY": 9,
            "maxFrames": max_frames,
            "rows": rows_meta,
        }
        print(f"[OneRing Blender] Baked HD-2D archetype '{arch_key}' (base+mask+normal+glb)")

    merge_manifest_section(opts["out_dir"], "archetypes", arch_manifest)


if __name__ == "__main__":
    main()
