"""
Headless Blender Studio — Heroic Mounts (Warhorse + Sky-Drake) & Heavy Elemental VFX.

Generates:
  1. Animated 4-direction x 6-frame HD-2D sprite sheets + OpenGL normal maps + 3D .glb:
       - assets/blender/mounts/warhorse_base.png, warhorse_normal.png, models/mount_warhorse.glb
       - assets/blender/mounts/drake_base.png, drake_normal.png, models/mount_drake.glb
  2. Heavy 4x4 (16-frame) Blender elemental & combat shatter VFX flipbooks:
       - assets/blender/vfx/earth_pillar.png
       - assets/blender/vfx/tsunami_wave.png
       - assets/blender/vfx/shield_shatter.png

Zero numpy dependency (Blender 4.3+ Debian compatible).
"""

import math
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
from mathutils import Euler

from glb_exporter import export_scene_to_glb
from studio_common import (
    DIRECTIONS,
    DIR_YAW_DEG,
    SpriteSheetBuffer,
    configure_render,
    make_pbr_mat,
    merge_manifest_section,
    parse_cli_args,
    render_frame_buffer,
    reset_scene,
    restore_from_normal_map_pass,
    save_reusable_3d_assets,
    setup_hades_lighting,
    setup_iso_camera,
    swap_to_normal_map_pass,
)


def _add_empty(name, loc=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    if parent:
        obj.parent = parent
    return obj


def _add_mesh(op_fn, name, loc, scale=(1, 1, 1), rot=(0, 0, 0), mat=None, parent=None, smooth=True, **kwargs):
    op_fn(location=loc, **kwargs)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = Euler(rot, "XYZ")
    if smooth:
        bpy.ops.object.shade_smooth()
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def build_mount_rig(mount_key):
    """Build an articulated 3D mount rig ('warhorse' or 'drake') ready for HD-2D & GLB."""
    tt = _add_empty("Turntable")
    parts = {"turntable": tt}
    meshes = []

    if mount_key == "warhorse":
        coat = make_pbr_mat("HorseCoat", (0.24, 0.14, 0.08), roughness=0.58)
        armor = make_pbr_mat("HorseBarding", (0.64, 0.68, 0.75), metallic=0.88, roughness=0.25)
        barding_cloth = make_pbr_mat("FactionTunic", (0.78, 0.78, 0.80), roughness=0.62)
        gold = make_pbr_mat("HorseGold", (0.95, 0.74, 0.16), metallic=0.95, roughness=0.20)
        mane = make_pbr_mat("HorseMane", (0.08, 0.06, 0.05), roughness=0.72)

        body = _add_empty("BodyRoot", (0, 0, 1.05), tt)
        parts["body"] = body

        # Barrel torso & armored caparison
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "HorseBarrel", (0, 0, 0), (0.50, 0.96, 0.46), mat=coat, parent=body, segments=16, ring_count=10))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cube_add, "Caparison", (0, 0.05, -0.04), (0.54, 0.76, 0.44), mat=barding_cloth, parent=body))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cube_add, "SaddleSeat", (0, 0.06, 0.36), (0.42, 0.38, 0.14), mat=gold, parent=body))

        # Neck & armored head (chamfron)
        neck = _add_empty("NeckJoint", (0, -0.72, 0.25), body)
        parts["neck"] = neck
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cylinder_add, "HorseNeck", (0, -0.18, 0.32), (0.24, 0.28, 0.46), (math.radians(32), 0, 0), mat=coat, parent=neck, vertices=12))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "HorseHead", (0, -0.45, 0.66), (0.22, 0.36, 0.22), (math.radians(24), 0, 0), mat=coat, parent=neck, segments=12, ring_count=8))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cube_add, "SteelChamfron", (0, -0.54, 0.72), (0.20, 0.30, 0.14), (math.radians(28), 0, 0), mat=armor, parent=neck))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cube_add, "HorseManeMesh", (0, -0.02, 0.45), (0.10, 0.18, 0.48), (math.radians(32), 0, 0), mat=mane, parent=neck))

        # Articulated galloping legs
        for lname, lx, ly in [("LegFR", 0.30, -0.60), ("LegFL", -0.30, -0.60), ("LegBR", 0.30, 0.62), ("LegBL", -0.30, 0.62)]:
            lj = _add_empty(lname, (lx, ly, -0.18), body)
            parts[lname] = lj
            meshes.append(_add_mesh(bpy.ops.mesh.primitive_cylinder_add, f"{lname}_Upper", (0, 0, -0.42), (0.11, 0.12, 0.44), mat=coat, parent=lj, vertices=10))
            meshes.append(_add_mesh(bpy.ops.mesh.primitive_cylinder_add, f"{lname}_Hoof", (0, 0, -0.82), (0.12, 0.13, 0.10), mat=mane, parent=lj, vertices=10))

        # Flowing tail
        tail = _add_empty("TailJoint", (0, 0.88, 0.10), body)
        parts["tail"] = tail
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cone_add, "HorseTail", (0, 0.24, -0.34), (0.16, 0.18, 0.48), (math.radians(-42), 0, 0), mat=mane, parent=tail, vertices=10))

    else:  # Sky-Drake (winged crimson dragon)
        scale_red = make_pbr_mat("DrakeScales", (0.72, 0.11, 0.10), roughness=0.42, metallic=0.18)
        ember_belly = make_pbr_mat("DrakeEmber", (0.98, 0.54, 0.10), roughness=0.35, emission=(0.98, 0.36, 0.04), emission_strength=1.25)
        wing_mem = make_pbr_mat("WingMembrane", (0.48, 0.08, 0.10), roughness=0.55)
        horn_gold = make_pbr_mat("DrakeHorns", (0.94, 0.78, 0.26), metallic=0.72, roughness=0.28)
        saddle = make_pbr_mat("FactionTunic", (0.78, 0.78, 0.80), roughness=0.58)

        body = _add_empty("BodyRoot", (0, 0, 1.25), tt)
        parts["body"] = body

        meshes.append(_add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "DrakeTorso", (0, 0, 0), (0.52, 1.05, 0.44), mat=scale_red, parent=body, segments=16, ring_count=10))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "DrakeBelly", (0, -0.10, -0.20), (0.38, 0.80, 0.24), mat=ember_belly, parent=body, segments=12, ring_count=8))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cube_add, "DrakeSaddle", (0, 0.04, 0.38), (0.42, 0.40, 0.14), mat=saddle, parent=body))

        # Sinuous neck + horned head
        neck = _add_empty("NeckJoint", (0, -0.82, 0.18), body)
        parts["neck"] = neck
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cylinder_add, "DrakeNeck", (0, -0.26, 0.24), (0.24, 0.24, 0.46), (math.radians(48), 0, 0), mat=scale_red, parent=neck, vertices=12))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "DrakeHead", (0, -0.62, 0.50), (0.28, 0.42, 0.24), mat=scale_red, parent=neck, segments=12, ring_count=8))
        for side in (-1, 1):
            meshes.append(_add_mesh(bpy.ops.mesh.primitive_cone_add, f"DrakeHorn_{side}", (side * 0.20, -0.44, 0.74), (0.07, 0.07, 0.36), (math.radians(-48), side * math.radians(22), 0), mat=horn_gold, parent=neck, vertices=8))

        # Sweeping articulated Dragon Wings (WingR, WingL)
        for wname, side in [("WingR", 1), ("WingL", -1)]:
            wj = _add_empty(wname, (side * 0.44, -0.12, 0.22), body)
            parts[wname] = wj
            meshes.append(_add_mesh(bpy.ops.mesh.primitive_cylinder_add, f"{wname}_Spar", (side * 0.85, 0.0, 0.12), (0.07, 0.07, 0.92), (0, math.radians(90 - side * 8), 0), mat=scale_red, parent=wj, vertices=8))
            meshes.append(_add_mesh(bpy.ops.mesh.primitive_cube_add, f"{wname}_Web1", (side * 0.78, 0.26, 0.02), (0.82, 0.52, 0.04), (0, 0, side * math.radians(-12)), mat=wing_mem, parent=wj))
            meshes.append(_add_mesh(bpy.ops.mesh.primitive_cube_add, f"{wname}_Web2", (side * 1.48, 0.38, -0.02), (0.58, 0.42, 0.03), (0, 0, side * math.radians(-26)), mat=wing_mem, parent=wj))

        # Spiked Tail
        tail = _add_empty("TailJoint", (0, 0.95, 0.04), body)
        parts["tail"] = tail
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cone_add, "DrakeTail", (0, 0.78, -0.12), (0.28, 0.28, 0.95), (math.radians(-82), 0, 0), mat=scale_red, parent=tail, vertices=10))
        meshes.append(_add_mesh(bpy.ops.mesh.primitive_cone_add, "DrakeTailTip", (0, 1.56, -0.14), (0.18, 0.06, 0.34), (math.radians(-86), 0, 0), mat=ember_belly, parent=tail, vertices=6))

    return parts, meshes


def animate_mount(mount_key, parts, frame_idx, frames):
    t = (frame_idx / max(1, frames)) * math.pi * 2.0
    s = math.sin(t)
    c = math.cos(t)
    if mount_key == "warhorse":
        parts["body"].location.z = 1.05 + abs(c) * 0.14
        parts["body"].rotation_euler = Euler((math.radians(s * 6.0), 0, 0), "XYZ")
        parts["neck"].rotation_euler = Euler((math.radians(-c * 8.0), 0, 0), "XYZ")
        parts["LegFR"].rotation_euler = Euler((math.radians(s * 42.0), 0, 0), "XYZ")
        parts["LegFL"].rotation_euler = Euler((math.radians(math.sin(t + 0.7) * 42.0), 0, 0), "XYZ")
        parts["LegBR"].rotation_euler = Euler((math.radians(-s * 40.0), 0, 0), "XYZ")
        parts["LegBL"].rotation_euler = Euler((math.radians(-math.sin(t + 0.7) * 40.0), 0, 0), "XYZ")
        parts["tail"].rotation_euler = Euler((math.radians(10.0 + s * 16.0), 0, math.radians(c * 14.0)), "XYZ")
    else:
        parts["body"].location.z = 1.25 + s * 0.22
        parts["body"].rotation_euler = Euler((math.radians(-c * 7.0), 0, 0), "XYZ")
        parts["neck"].rotation_euler = Euler((math.radians(c * 10.0), 0, 0), "XYZ")
        parts["WingR"].rotation_euler = Euler((0, math.radians(-s * 38.0), math.radians(c * 8.0)), "XYZ")
        parts["WingL"].rotation_euler = Euler((0, math.radians(s * 38.0), math.radians(-c * 8.0)), "XYZ")
        parts["tail"].rotation_euler = Euler((math.radians(s * 12.0), 0, math.radians(c * 18.0)), "XYZ")


def bake_mounts(opts):
    cell_w, cell_h = 160, 160
    frames = 6
    mounts_dir = os.path.join(opts["out_dir"], "mounts")
    models_dir = os.path.join(opts["out_dir"], "models")
    os.makedirs(mounts_dir, exist_ok=True)
    os.makedirs(models_dir, exist_ok=True)
    manifest = {}

    for m_key in ("warhorse", "drake"):
        scene = reset_scene()
        configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
        setup_hades_lighting(scene)
        ortho = 4.6 if m_key == "drake" else 3.8
        setup_iso_camera(scene, ortho_scale=ortho, target_z=1.1, distance=13.0, pitch_deg=56.0)

        parts, meshes = build_mount_rig(m_key)
        animate_mount(m_key, parts, 0, frames)
        save_reusable_3d_assets(opts["out_dir"], f"mount_{m_key}", opts["save_blend"], False)
        export_scene_to_glb(os.path.join(models_dir, f"mount_{m_key}.glb"))

        sheet_base = SpriteSheetBuffer(frames * cell_w, len(DIRECTIONS) * cell_h)
        sheet_norm = SpriteSheetBuffer(frames * cell_w, len(DIRECTIONS) * cell_h)

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_png = os.path.join(tmp_dir, "frame.png")
            for d_idx, d_name in enumerate(DIRECTIONS):
                parts["turntable"].rotation_euler.z = math.radians(DIR_YAW_DEG[d_name])
                for f_idx in range(frames):
                    animate_mount(m_key, parts, f_idx, frames)
                    buf, fw, fh = render_frame_buffer(scene, tmp_png)
                    sheet_base.blit_cell(buf, fw, fh, d_idx, f_idx, cell_w, cell_h)

            norm_state = swap_to_normal_map_pass(scene, meshes)
            for d_idx, d_name in enumerate(DIRECTIONS):
                parts["turntable"].rotation_euler.z = math.radians(DIR_YAW_DEG[d_name])
                for f_idx in range(frames):
                    animate_mount(m_key, parts, f_idx, frames)
                    buf, fw, fh = render_frame_buffer(scene, tmp_png)
                    sheet_norm.blit_cell(buf, fw, fh, d_idx, f_idx, cell_w, cell_h)
            restore_from_normal_map_pass(scene, norm_state)

        base_rel = f"mounts/{m_key}_base.png"
        norm_rel = f"mounts/{m_key}_normal.png"
        sheet_base.save_png(os.path.join(opts["out_dir"], base_rel))
        sheet_norm.save_png(os.path.join(opts["out_dir"], norm_rel))

        manifest[m_key] = {
            "file": base_rel,
            "normal": norm_rel,
            "cellWidth": cell_w,
            "cellHeight": cell_h,
            "drawWidth": 106 if m_key == "drake" else 86,
            "drawHeight": 106 if m_key == "drake" else 86,
            "frames": frames,
            "fps": 10,
            "directions": list(DIRECTIONS),
        }
        print(f"[OneRing Blender] Baked HD-2D mount '{m_key}' (base+normal+glb)")

    return manifest


def bake_heavy_elemental_vfx(opts):
    """Bake 4x4 (16-frame) Earth Pillar, Tsunami Wave, and Shield Shatter flipbooks."""
    cell_w, cell_h = 128, 128
    cols, rows = 4, 4
    frames = cols * rows
    vfx_dir = os.path.join(opts["out_dir"], "vfx")
    os.makedirs(vfx_dir, exist_ok=True)
    manifest = {}

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_png = os.path.join(tmp_dir, "vfx.png")

        # 1. Shattering Earth Pillar eruption
        scene = reset_scene()
        configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
        setup_hades_lighting(scene)
        setup_iso_camera(scene, ortho_scale=4.2, target_z=1.1, distance=11.0, pitch_deg=55.0)
        rock = make_pbr_mat("BasaltPillar", (0.34, 0.30, 0.26), roughness=0.84)
        glow_crack = make_pbr_mat("EarthFissure", (0.98, 0.56, 0.14), roughness=0.4, emission=(0.95, 0.48, 0.08), emission_strength=2.2)

        pillar = _add_mesh(bpy.ops.mesh.primitive_cylinder_add, "MainPillar", (0, 0, 0), (0.65, 0.55, 1.25), mat=rock, smooth=False, vertices=7)
        ring = _add_mesh(bpy.ops.mesh.primitive_torus_add, "FissureRing", (0, 0, 0.08), (1.0, 1.0, 0.2), mat=glow_crack, major_radius=0.85, minor_radius=0.08)
        shards = []
        for i in range(10):
            ang = (i / 10.0) * math.pi * 2.0
            sh = _add_mesh(bpy.ops.mesh.primitive_ico_sphere_add, f"RockShard_{i}", (0, 0, 0.2), (0.22, 0.18, 0.24), mat=rock, smooth=False, subdivisions=1)
            shards.append((sh, ang, 0.65 + (i % 3) * 0.28))

        sheet = SpriteSheetBuffer(cols * cell_w, rows * cell_h)
        for f_idx in range(frames):
            t = f_idx / max(1, frames - 1)
            rise = min(1.0, t / 0.30) if t < 0.72 else max(0.05, (1.0 - t) / 0.28)
            pillar.location.z = -0.6 + rise * 1.45
            pillar.scale = (0.65, 0.55, max(0.1, 1.35 * rise))
            ring.scale = (0.4 + t * 1.6, 0.4 + t * 1.6, 0.2)
            for sh, ang, spd in shards:
                r = 0.25 + t * 1.65 * spd
                z = max(0.05, t * 2.4 * spd - 2.6 * t * t)
                sh.location = (math.cos(ang) * r, math.sin(ang) * r, z)
                sh.rotation_euler = Euler((t * 6.0, t * 4.5, ang), "XYZ")
                sc = max(0.04, 0.24 * (1.0 - t * 0.7))
                sh.scale = (sc, sc * 0.85, sc)
            buf, fw, fh = render_frame_buffer(scene, tmp_png)
            sheet.blit_cell(buf, fw, fh, f_idx // cols, f_idx % cols, cell_w, cell_h, alpha_scale=max(0.0, 1.0 - max(0.0, t - 0.75) * 3.8))
        rel_file = "vfx/earth_pillar.png"
        sheet.save_png(os.path.join(opts["out_dir"], rel_file))
        manifest["earth_pillar"] = {"file": rel_file, "cols": cols, "rows": rows, "frames": frames, "cellWidth": cell_w, "cellHeight": cell_h}
        print(f"[OneRing Blender] Baked 4x4 VFX flipbook 'earth_pillar' -> {rel_file}")

        # 2. Tsunami Wave Crest (sweeping curved ocean wall + foaming whitecap curls)
        scene = reset_scene()
        configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
        setup_hades_lighting(scene)
        setup_iso_camera(scene, ortho_scale=4.4, target_z=0.95, distance=11.0, pitch_deg=54.0)
        ocean = make_pbr_mat("TsunamiBody", (0.04, 0.46, 0.86), roughness=0.14, emission=(0.05, 0.36, 0.78), emission_strength=0.85)
        foam = make_pbr_mat("TsunamiFoam", (0.90, 0.97, 1.0), roughness=0.22, emission=(0.82, 0.96, 1.0), emission_strength=1.9)

        wave_ribs = []
        for i in range(9):
            u = (i / 8.0) * 2.0 - 1.0
            rib = _add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"WaveRib_{i}", (u * 1.25, 0, 0.5), (0.34, 0.44, 0.72), mat=ocean, segments=12, ring_count=8)
            wave_ribs.append((rib, u))
        foams = []
        for i in range(14):
            u = (i / 13.0) * 2.0 - 1.0
            fm = _add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Foam_{i}", (u * 1.25, 0, 1.0), (0.22, 0.22, 0.22), mat=foam, segments=10, ring_count=6)
            foams.append((fm, u))

        sheet = SpriteSheetBuffer(cols * cell_w, rows * cell_h)
        for f_idx in range(frames):
            t = f_idx / max(1, frames - 1)
            arch = math.sin(max(0.05, min(0.98, t)) * math.pi)
            for idx_r, (rib, u) in enumerate(wave_ribs):
                curve_y = -0.85 + t * 1.85 - (u * u) * 0.48
                crest_h = (0.32 + arch * 0.95) * (1.0 - 0.25 * u * u)
                rib.location = (u * (1.05 + t * 0.55), curve_y, crest_h * 0.55)
                rib.scale = (0.32 + t * 0.14, 0.38 + arch * 0.28, max(0.08, crest_h))
                rib.rotation_euler = Euler((math.radians(-22 - t * 38), 0, u * 0.25), "XYZ")
            for idx_f, (fm, u) in enumerate(foams):
                curve_y = -0.58 + t * 2.05 - (u * u) * 0.46 + math.sin(idx_f + t * 8) * 0.10
                crest_z = (0.58 + arch * 1.15) * (1.0 - 0.22 * u * u) + math.cos(idx_f * 1.7) * 0.12
                fm.location = (u * (1.02 + t * 0.62), curve_y, crest_z)
                fs = max(0.04, arch * (0.20 + (idx_f % 3) * 0.08))
                fm.scale = (fs * 1.25, fs, fs * 0.9)
            buf, fw, fh = render_frame_buffer(scene, tmp_png)
            sheet.blit_cell(buf, fw, fh, f_idx // cols, f_idx % cols, cell_w, cell_h, alpha_scale=max(0.0, 1.0 - max(0.0, t - 0.72) * 3.4))
        rel_file = "vfx/tsunami_wave.png"
        sheet.save_png(os.path.join(opts["out_dir"], rel_file))
        manifest["tsunami_wave"] = {"file": rel_file, "cols": cols, "rows": rows, "frames": frames, "cellWidth": cell_w, "cellHeight": cell_h}
        print(f"[OneRing Blender] Baked 4x4 VFX flipbook 'tsunami_wave' -> {rel_file}")

        # 3. Shield Shatter / Sword-Clash Explosion
        scene = reset_scene()
        configure_render(scene, cell_w, cell_h, quality=opts["quality"], samples=opts["samples"], engine=opts["engine"])
        setup_hades_lighting(scene)
        setup_iso_camera(scene, ortho_scale=4.2, target_z=0.75, distance=11.0, pitch_deg=56.0)
        wood = make_pbr_mat("ShieldOak", (0.48, 0.28, 0.12), roughness=0.72)
        steel = make_pbr_mat("ClashSteel", (0.85, 0.88, 0.94), metallic=0.92, roughness=0.20)
        spark = make_pbr_mat("ClashSpark", (1.0, 0.92, 0.42), emission=(1.0, 0.82, 0.20), emission_strength=3.6)

        flash = _add_mesh(bpy.ops.mesh.primitive_torus_add, "ClashFlash", (0, 0, 0.75), (0.3, 0.3, 0.2), mat=spark, major_radius=0.8, minor_radius=0.12)
        splinters = []
        for i in range(14):
            ang = (i / 14.0) * math.pi * 2.0
            mat_i = spark if i % 3 == 0 else (steel if i % 2 == 0 else wood)
            sp = _add_mesh(bpy.ops.mesh.primitive_cube_add, f"Splinter_{i}", (0, 0, 0.75), (0.28, 0.10, 0.06), mat=mat_i, smooth=False)
            splinters.append((sp, ang, 0.75 + (i % 4) * 0.25))

        sheet = SpriteSheetBuffer(cols * cell_w, rows * cell_h)
        for f_idx in range(frames):
            t = f_idx / max(1, frames - 1)
            fl = math.sin(min(1.0, t * 1.4) * math.pi)
            flash.scale = (0.25 + t * 1.9, 0.25 + t * 1.9, max(0.04, fl * 0.35))
            for idx_s, (sp, ang, spd) in enumerate(splinters):
                rad = 0.12 + t * 1.85 * spd
                z = max(0.06, 0.75 + t * 1.35 * spd - 2.1 * t * t)
                sp.location = (math.cos(ang) * rad, math.sin(ang) * rad, z)
                sp.rotation_euler = Euler((t * 9.0 + idx_s, t * 7.0, ang), "XYZ")
                sc = max(0.03, (1.0 - t * 0.75))
                sp.scale = (0.26 * sc, 0.09 * sc, 0.05 * sc)
            buf, fw, fh = render_frame_buffer(scene, tmp_png)
            sheet.blit_cell(buf, fw, fh, f_idx // cols, f_idx % cols, cell_w, cell_h, alpha_scale=max(0.0, 1.0 - t * 0.85))
        rel_file = "vfx/shield_shatter.png"
        sheet.save_png(os.path.join(opts["out_dir"], rel_file))
        manifest["shield_shatter"] = {"file": rel_file, "cols": cols, "rows": rows, "frames": frames, "cellWidth": cell_w, "cellHeight": cell_h}
        print(f"[OneRing Blender] Baked 4x4 VFX flipbook 'shield_shatter' -> {rel_file}")

    return manifest


def main():
    opts = parse_cli_args()
    mounts = bake_mounts(opts)
    vfx = bake_heavy_elemental_vfx(opts)
    merge_manifest_section(opts["out_dir"], "mounts", mounts)
    merge_manifest_section(opts["out_dir"], "vfx", vfx)


if __name__ == "__main__":
    main()
