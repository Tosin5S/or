"""
Headless Blender 3D GLB Model Pack Exporter for One Ring's Real-Time Three.js Mode.

Exports 21 lightweight, multi-material, articulated glTF 2.0 binary (.glb) models
directly from Blender 3.6/4.x into `assets/blender/models/` with ZERO numpy dependency!

Usage:
  blender --background --factory-startup --python-exit-code 1 \
    --python tools/blender/export_glb_pack.py
"""

import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy

from bake_archetypes import apply_archetype_pose, build_archetype_rig
from bake_bosses import animate_boss, build_boss
from bake_buildings import build_structure_scene, build_war_prop
from bake_mounts_and_elements import animate_mount, build_mount_rig
from bake_units import apply_combat_pose, build_heroic_fighter_rig
from glb_exporter import export_scene_to_glb
from studio_common import make_pbr_mat, parse_cli_args, reset_scene


def build_flora_or_ore(key):
    if key == "tree_pine":
        bark = make_pbr_mat("PineBark", (0.28, 0.17, 0.09), roughness=0.86, bump_strength=0.0)
        needles = make_pbr_mat("PineNeedles", (0.12, 0.40, 0.18), roughness=0.72, bump_strength=0.0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.16, depth=1.2, location=(0, 0, 0.6))
        bpy.context.active_object.data.materials.append(bark)
        for z, r, h in [(1.15, 0.92, 0.95), (1.72, 0.72, 0.88), (2.22, 0.48, 0.78)]:
            bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r, radius2=0.05, depth=h, location=(0, 0, z))
            bpy.context.active_object.data.materials.append(needles)
    elif key == "tree_oak":
        bark = make_pbr_mat("OakBark", (0.30, 0.19, 0.10), roughness=0.86, bump_strength=0.0)
        leaf = make_pbr_mat("OakCanopy", (0.18, 0.48, 0.16), roughness=0.68, bump_strength=0.0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.20, depth=1.35, location=(0, 0, 0.68))
        bpy.context.active_object.data.materials.append(bark)
        for cx, cy, cz, cr in [
            (0, 0, 1.85, 0.82),
            (-0.52, 0.18, 1.55, 0.58),
            (0.55, -0.15, 1.60, 0.56),
            (0.05, 0.42, 1.68, 0.52),
        ]:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=cr, location=(cx, cy, cz))
            bpy.ops.object.shade_smooth()
            bpy.context.active_object.data.materials.append(leaf)
    else:
        is_gold = key == "ore_gold"
        rock = make_pbr_mat("OreRock", (0.36, 0.38, 0.42), roughness=0.78, bump_strength=0.0)
        vein = make_pbr_mat(
            "GoldVein" if is_gold else "QuartzVein",
            (0.98, 0.76, 0.16) if is_gold else (0.72, 0.78, 0.84),
            metallic=0.92 if is_gold else 0.35,
            roughness=0.22,
            emission=(0.95, 0.68, 0.10) if is_gold else None,
            emission_strength=0.8 if is_gold else 0.0,
            bump_strength=0.0,
        )
        for ox, oy, oz, rad, mat in [
            (0, 0, 0.42, 0.62, rock),
            (-0.48, 0.15, 0.28, 0.42, rock),
            (0.45, -0.12, 0.32, 0.44, vein),
            (-0.15, -0.35, 0.52, 0.26, vein),
        ]:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rad, location=(ox, oy, oz))
            bpy.context.active_object.data.materials.append(mat)


def main():
    opts = parse_cli_args()
    models_dir = os.path.join(opts["out_dir"], "models")
    os.makedirs(models_dir, exist_ok=True)
    manifest = {"version": 1, "generator": "OneRing Blender 3D GLB Pack", "models": {}}

    def save_model(key, filename, anim_clips=None):
        out_path = os.path.join(models_dir, filename)
        export_scene_to_glb(out_path, anim_clips=anim_clips)
        sz = os.path.getsize(out_path)
        manifest["models"][key] = {"file": filename, "bytes": sz, "clips": [c[0] for c in (anim_clips or [])]}
        print(f"[OneRing 3D GLB] Exported {key} -> {filename} ({sz // 1024} KB, {len(anim_clips or [])} clips)")

    # 1. Articulated Warrior / Bender Fighter Rig + 4 Archetypes with embedded Idle/Walk/Attack clips
    scene = reset_scene()
    joints, _meshes, _masks = build_heroic_fighter_rig(scene)
    apply_combat_pose(joints, "idle", 0, 4)
    warrior_clips = [
        ("Idle", 6.0, 5, lambda f, n, j=joints: apply_combat_pose(j, "idle", f % 4, 4)),
        ("Walk", 10.0, 7, lambda f, n, j=joints: apply_combat_pose(j, "walk", f % 6, 6)),
        ("Attack", 12.0, 6, lambda f, n, j=joints: apply_combat_pose(j, "attack", f, n)),
    ]
    save_model("warrior", "warrior.glb", warrior_clips)

    for arch_key in ("hero_t101s", "archer", "fire_bender", "mystic_bender"):
        reset_scene()
        ajoints, _ameshes, _amasks = build_archetype_rig(arch_key)
        apply_archetype_pose(arch_key, ajoints, "idle", 0, 4)
        arch_clips = [
            ("Idle", 6.0, 5, lambda f, n, k=arch_key, j=ajoints: apply_archetype_pose(k, j, "idle", f % 4, 4)),
            ("Walk", 10.0, 7, lambda f, n, k=arch_key, j=ajoints: apply_archetype_pose(k, j, "walk", f % 6, 6)),
            ("Attack", 12.0, 6, lambda f, n, k=arch_key, j=ajoints: apply_archetype_pose(k, j, "attack", f, n)),
        ]
        save_model(f"arch_{arch_key}", f"arch_{arch_key}.glb", arch_clips)

    # 2. All 4 Prehistoric World Bosses + Heroic Mounts with embedded Walk/Gallop/Wingbeat clips
    for boss_key in ("mammoth", "magma_behemoth", "leviathan", "thunder_roc"):
        reset_scene()
        _tt, parts = build_boss(boss_key)
        animate_boss(boss_key, parts, 0, 6)
        boss_clips = [
            ("Walk", 8.0, 7, lambda f, n, k=boss_key, p=parts: animate_boss(k, p, f % 6, 6)),
        ]
        save_model(f"boss_{boss_key}", f"boss_{boss_key}.glb", boss_clips)

    for m_key in ("warhorse", "drake"):
        reset_scene()
        mparts, _mmeshes = build_mount_rig(m_key)
        animate_mount(m_key, mparts, 0, 6)
        mount_clips = [
            ("Gallop", 10.0, 7, lambda f, n, k=m_key, p=mparts: animate_mount(k, p, f % 6, 6)),
        ]
        save_model(f"mount_{m_key}", f"mount_{m_key}.glb", mount_clips)

    # 3. Core 3D Architectural Buildings (reset 45-deg iso root rotation so buildings align cleanly in 3D)
    for b_type in (
        "town_center",
        "hut",
        "barracks",
        "forge",
        "shrine",
        "tower",
        "gatehouse",
        "wonder",
        "wall",
    ):
        reset_scene()
        build_structure_scene(b_type)
        iso_root = bpy.data.objects.get("IsoBuildingRoot")
        if iso_root:
            iso_root.rotation_euler = (0.0, 0.0, 0.0)
        save_model(f"bldg_{b_type}", f"bldg_{b_type}.glb")

    # 4. Naval War Galley & Siege Engines
    for p_key in ("war_galley", "trebuchet", "battering_ram"):
        reset_scene()
        build_war_prop(p_key)
        save_model(f"prop_{p_key}", f"prop_{p_key}.glb")

    # 5. World Flora & Mineral Nodes
    for f_key in ("tree_pine", "tree_oak", "ore_stone", "ore_gold"):
        reset_scene()
        build_flora_or_ore(f_key)
        save_model(f"prop_{f_key}", f"prop_{f_key}.glb")

    mpath = os.path.join(models_dir, "manifest.json")
    with open(mpath, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)
    total_kb = sum(v["bytes"] for v in manifest["models"].values()) // 1024
    print(f"[OneRing 3D GLB] Exported {len(manifest['models'])} 3D GLB models ({total_kb} KB total) -> {mpath}")


if __name__ == "__main__":
    main()
