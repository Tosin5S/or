"""
Headless Blender HD-2D Sculpted Terrain, Flora, Ores & 3D Combat VFX Flipbook Generator.

Generates:
  1. Sculpted 3D biome ground stamps (256x256 radial feathered discs):
     forest, grassland, desert, agriUrban, iceTundra, coastalSea, deepOcean
  2. Sculpted 3D mountain peaks per biome (140x110)
  3. Stylized 3D flora & mineral nodes: tree_pine, tree_oak, ore_stone, ore_gold
  4. Animated 4x4 3D volumetric/metaball VFX flipbooks (512x512 -> 16 x 128x128 frames):
     fire_burst, water_splash, steam_cloud, meteor_impact, ring_shockwave

Usage:
  blender --background --python tools/blender/bake_terrain_and_vfx.py -- --fast
  blender --background --python tools/blender/bake_terrain_and_vfx.py -- --hq
"""

import math
import os
import random
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
from mathutils import Vector

from studio_common import (
    SpriteSheetBuffer,
    configure_render,
    make_pbr_mat,
    merge_manifest_section,
    parse_cli_args,
    render_frame_buffer,
    render_still_png,
    reset_scene,
    save_reusable_3d_assets,
    setup_hades_lighting,
    setup_iso_camera,
)


def apply_radial_feather(buf, w, h, inner_r=0.22, outer_r=0.96):
    """Apply smooth radial alpha feathering in-place on a bottom-up float32 RGBA array."""
    half_w = w * 0.5
    half_h = h * 0.5
    span = max(0.001, outer_r - inner_r)
    for y in range(h):
        ny = (y - half_h) / half_h
        ny2 = ny * ny
        row_off = y * w * 4
        for x in range(w):
            nx = (x - half_w) / half_w
            dist = math.sqrt(nx * nx + ny2)
            if dist > inner_r:
                t = min(1.0, (dist - inner_r) / span)
                falloff = 1.0 - t * t * (3.0 - 2.0 * t)
                buf[row_off + x * 4 + 3] *= falloff
    return buf


def bake_biome_tiles(opts):
    biomes_spec = {
        "forest": ((0.11, 0.30, 0.14), 0.14, 0.85),
        "grassland": ((0.36, 0.50, 0.18), 0.08, 0.80),
        "desert": ((0.76, 0.58, 0.35), 0.18, 0.72),
        "agriUrban": ((0.56, 0.54, 0.25), 0.06, 0.82),
        "iceTundra": ((0.82, 0.87, 0.92), 0.12, 0.40),
        "coastalSea": ((0.05, 0.45, 0.68), 0.09, 0.15),
        "deepOcean": ((0.03, 0.24, 0.44), 0.07, 0.12),
    }
    manifest = {}
    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_png = os.path.join(tmp_dir, "tile.png")
        for b_key, (col, disp_amp, rough) in biomes_spec.items():
            scene = reset_scene()
            configure_render(scene, 256, 256, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
            setup_hades_lighting(scene)
            cam = setup_iso_camera(scene, ortho_scale=3.8, target_z=0.0, distance=12.0, pitch_deg=0.0)
            cam.location = Vector((0, 0, 12.0))
            cam.rotation_euler = (0, 0, 0)

            bpy.ops.mesh.primitive_grid_add(x_subdivisions=28, y_subdivisions=28, size=4.2, location=(0, 0, 0))
            grid = bpy.context.active_object
            rng = random.Random(hash(b_key) & 0xFFFF)
            for v in grid.data.vertices:
                v.co.z += (math.sin(v.co.x * 2.8) * math.cos(v.co.y * 2.4) + rng.uniform(-0.35, 0.35)) * disp_amp
            bpy.ops.object.shade_smooth()
            mat = make_pbr_mat(f"Biome_{b_key}", col, metallic=0.05 if "Sea" in b_key or "Ocean" in b_key else 0.0, roughness=rough)
            grid.data.materials.append(mat)

            buf, fw, fh = render_frame_buffer(scene, tmp_png)
            apply_radial_feather(buf, fw, fh, inner_r=0.22, outer_r=0.96)
            sheet = SpriteSheetBuffer(fw, fh)
            sheet.pixels = buf
            rel_file = f"biomes/{b_key}.png"
            sheet.save_png(os.path.join(opts["out_dir"], rel_file))
            manifest[b_key] = {"file": rel_file}
            print(f"[OneRing Blender] Baked sculpted biome tile '{b_key}' -> {rel_file}")
    return manifest


def bake_mountain_peaks(opts):
    palettes = {
        "iceTundra": ((0.55, 0.62, 0.72), (0.94, 0.97, 1.0)),
        "desert": ((0.64, 0.44, 0.22), (0.85, 0.72, 0.50)),
        "forest": ((0.28, 0.27, 0.25), (0.82, 0.86, 0.90)),
        "agriUrban": ((0.40, 0.37, 0.34), (0.86, 0.89, 0.92)),
        "grassland": ((0.35, 0.40, 0.46), (0.92, 0.95, 0.98)),
    }
    manifest = {}
    for b_key, (rock_col, snow_col) in palettes.items():
        scene = reset_scene()
        configure_render(scene, 280, 220, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
        setup_hades_lighting(scene)
        setup_iso_camera(scene, ortho_scale=4.6, target_z=1.05, distance=14.0, pitch_deg=58.0)

        rock_mat = make_pbr_mat(f"Rock_{b_key}", rock_col, roughness=0.84)
        snow_mat = make_pbr_mat(f"Snow_{b_key}", snow_col, roughness=0.42)

        rng = random.Random(101 + (hash(b_key) & 0xFF))
        peaks = [(0.0, 0.0, 2.35, 1.85), (-0.95, -0.25, 1.45, 1.25), (1.05, 0.15, 1.60, 1.30)]
        for idx, (px_loc, py_loc, h, rad) in enumerate(peaks):
            bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=rad, radius2=0.06, depth=h, location=(px_loc, py_loc, h * 0.5))
            pk = bpy.context.active_object
            for v in pk.data.vertices:
                if v.co.z < h * 0.45:
                    v.co.x += rng.uniform(-0.18, 0.18)
                    v.co.y += rng.uniform(-0.18, 0.18)
            pk.data.materials.append(rock_mat)
            if idx == 0:
                bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=rad * 0.44, radius2=0.04, depth=h * 0.44, location=(px_loc, py_loc, h * 0.79))
                cap = bpy.context.active_object
                cap.data.materials.append(snow_mat)

        rel_file = f"mountains/{b_key}.png"
        render_still_png(scene, os.path.join(opts["out_dir"], rel_file))
        manifest[b_key] = {"file": rel_file}
        print(f"[OneRing Blender] Baked mountain peak '{b_key}' -> {rel_file}")
    return manifest


def bake_flora_and_ores(opts):
    manifest = {}
    for key, draw_spec in [
        ("tree_pine", (-32, -68, 64, 76)),
        ("tree_oak", (-32, -68, 64, 76)),
        ("ore_stone", (-22, -26, 44, 34)),
        ("ore_gold", (-22, -26, 44, 34)),
    ]:
        scene = reset_scene()
        configure_render(scene, 128, 152 if "tree" in key else 104, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
        setup_hades_lighting(scene)
        setup_iso_camera(scene, ortho_scale=3.4 if "tree" in key else 2.6, target_z=1.2 if "tree" in key else 0.45, distance=12.0, pitch_deg=58.0)

        if key == "tree_pine":
            bark = make_pbr_mat("PineBark", (0.28, 0.17, 0.09), roughness=0.86)
            needles = make_pbr_mat("PineNeedles", (0.12, 0.38, 0.18), roughness=0.72)
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.16, depth=1.2, location=(0, 0, 0.6))
            bpy.context.active_object.data.materials.append(bark)
            for tier, (z, r, h) in enumerate([(1.15, 0.92, 0.95), (1.72, 0.72, 0.88), (2.22, 0.48, 0.78)]):
                bpy.ops.mesh.primitive_cone_add(vertices=9, radius1=r, radius2=0.05, depth=h, location=(0, 0, z))
                bpy.context.active_object.data.materials.append(needles)
        elif key == "tree_oak":
            bark = make_pbr_mat("OakBark", (0.30, 0.19, 0.10), roughness=0.86)
            leaf = make_pbr_mat("OakCanopy", (0.18, 0.48, 0.16), roughness=0.68)
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.20, depth=1.35, location=(0, 0, 0.68))
            bpy.context.active_object.data.materials.append(bark)
            for cx, cy, cz, cr in [(0, 0, 1.85, 0.82), (-0.52, 0.18, 1.55, 0.58), (0.55, -0.15, 1.60, 0.56), (0.05, 0.42, 1.68, 0.52)]:
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=cr, location=(cx, cy, cz))
                bpy.ops.object.shade_smooth()
                bpy.context.active_object.data.materials.append(leaf)
        else:
            is_gold = key == "ore_gold"
            rock = make_pbr_mat("OreRock", (0.36, 0.38, 0.42), roughness=0.78)
            vein = make_pbr_mat(
                "GoldVein" if is_gold else "QuartzVein",
                (0.98, 0.78, 0.18) if is_gold else (0.72, 0.78, 0.84),
                metallic=0.92 if is_gold else 0.35,
                roughness=0.20,
                emission=(0.95, 0.72, 0.12) if is_gold else None,
                emission_strength=0.6 if is_gold else 0.0,
            )
            for ox, oy, oz, rad, mat in [
                (0, 0, 0.42, 0.62, rock),
                (-0.48, 0.15, 0.28, 0.42, rock),
                (0.45, -0.12, 0.32, 0.44, vein),
                (-0.15, -0.35, 0.52, 0.26, vein),
            ]:
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rad, location=(ox, oy, oz))
                bpy.context.active_object.data.materials.append(mat)

        if key in ("tree_oak", "ore_gold"):
            save_reusable_3d_assets(opts["out_dir"], f"prop_{key}", opts["save_blend"], opts["export_glb"])
        rel_file = f"props/{key}.png"
        render_still_png(scene, os.path.join(opts["out_dir"], rel_file))
        manifest[key] = {
            "file": rel_file,
            "drawX": draw_spec[0],
            "drawY": draw_spec[1],
            "drawWidth": draw_spec[2],
            "drawHeight": draw_spec[3],
        }
        print(f"[OneRing Blender] Baked flora/ore '{key}' -> {rel_file}")
    return manifest


def bake_vfx_flipbooks(opts):
    """Render 4x4 (16-frame) 3D combat VFX flipbooks for explosive fighting impact."""
    cell_w, cell_h = 128, 128
    cols, rows = 4, 4
    frames = cols * rows
    vfx_defs = {
        "fire_burst": ((0.85, 0.16, 0.02), (1.0, 0.56, 0.08), (0.14, 0.12, 0.11), 2.4),
        "water_splash": ((0.06, 0.48, 0.88), (0.58, 0.90, 1.0), (0.04, 0.28, 0.52), 1.4),
        "steam_cloud": ((0.76, 0.82, 0.88), (0.90, 0.94, 0.98), (0.52, 0.58, 0.66), 0.35),
        "meteor_impact": ((0.88, 0.12, 0.02), (1.0, 0.48, 0.04), (0.10, 0.08, 0.08), 3.0),
        "ring_shockwave": ((0.78, 0.06, 0.18), (0.98, 0.62, 0.10), (0.14, 0.04, 0.08), 2.8),
    }
    manifest = {}

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_png = os.path.join(tmp_dir, "vfx.png")
        for v_key, (c_outer, c_inner, c_smoke, em_str) in vfx_defs.items():
            scene = reset_scene()
            configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
            setup_hades_lighting(scene)
            setup_iso_camera(scene, ortho_scale=4.8, target_z=0.65, distance=12.0, pitch_deg=52.0)

            mat_out = make_pbr_mat(f"VFXOut_{v_key}", c_outer, roughness=0.52, emission=c_outer, emission_strength=em_str, bump_strength=0.24)
            mat_in = make_pbr_mat(f"VFXIn_{v_key}", c_inner, roughness=0.30, emission=c_inner, emission_strength=em_str * 1.25, bump_strength=0.14)
            mat_smoke = make_pbr_mat(f"VFXSmoke_{v_key}", c_smoke, roughness=0.92, bump_strength=0.30)

            rng = random.Random(77 + (hash(v_key) & 0xFF))
            puffs = []
            for idx in range(16):
                ang = (idx / 16.0) * math.pi * 2.0
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.36, location=(0, 0, 0.25))
                p = bpy.context.active_object
                bpy.ops.object.shade_smooth()
                p.data.materials.append(mat_in if idx < 5 else (mat_out if idx < 11 else mat_smoke))
                puffs.append((p, ang, rng.uniform(0.55, 1.35), rng.uniform(0.4, 1.4)))

            bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.10, location=(0, 0, 0.18))
            ring = bpy.context.active_object
            bpy.ops.object.shade_smooth()
            ring.data.materials.append(mat_in)

            sheet = SpriteSheetBuffer(cols * cell_w, rows * cell_h)
            for f_idx in range(frames):
                t = f_idx / max(1, frames - 1)
                expand = 0.2 + t * 1.95
                fade_scale = math.sin(max(0.05, min(0.98, t)) * math.pi)
                ring.scale = (expand * 1.65, expand * 1.65, max(0.05, 0.55 * (1.0 - t * 0.7)))
                for p, ang, r_spd, z_spd in puffs:
                    rad = t * 1.65 * r_spd
                    p.location = (math.cos(ang) * rad, math.sin(ang) * rad, 0.18 + t * 1.45 * z_spd)
                    s_val = max(0.04, fade_scale * (0.65 + 0.55 * r_spd))
                    p.scale = (s_val, s_val, s_val)
                buf, fw, fh = render_frame_buffer(scene, tmp_png)
                sheet.blit_cell(buf, fw, fh, f_idx // cols, f_idx % cols, cell_w, cell_h, alpha_scale=max(0.0, 1.0 - t * 0.82))

            rel_file = f"vfx/{v_key}.png"
            sheet.save_png(os.path.join(opts["out_dir"], rel_file))
            manifest[v_key] = {
                "file": rel_file,
                "cols": cols,
                "rows": rows,
                "frames": frames,
                "cellWidth": cell_w,
                "cellHeight": cell_h,
            }
            print(f"[OneRing Blender] Baked 4x4 VFX flipbook '{v_key}' -> {rel_file}")
    return manifest


def main():
    opts = parse_cli_args()
    biomes = bake_biome_tiles(opts)
    mountains = bake_mountain_peaks(opts)
    props = bake_flora_and_ores(opts)
    vfx = bake_vfx_flipbooks(opts)

    merge_manifest_section(opts["out_dir"], "biomes", biomes)
    merge_manifest_section(opts["out_dir"], "mountains", mountains)
    merge_manifest_section(opts["out_dir"], "props", props)
    merge_manifest_section(opts["out_dir"], "vfx", vfx)


if __name__ == "__main__":
    main()
