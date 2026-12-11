# One Ring — 2.5D HD-2D Blender Studio Pipeline

This headless Blender Python (`bpy`) studio generates pre-rendered **Hades-style HD-2D** combat sprite sheets, animated World Bosses, PBR isometric buildings, **real Bullet rigid-body building collapse sequences**, sculpted 3D terrain tiles, mountain peaks, trees/ores, and 4×4 combat VFX flipbooks directly into `assets/blender/`.

The game runtime ([src/blender_assets.js](../../src/blender_assets.js)) automatically detects `assets/blender/manifest.json` on load and upgrades the Canvas renderer seamlessly — while falling back cleanly to One Ring's procedural Canvas art for any asset that hasn't been baked yet.

---

## Quick Start

1. **Install Blender 3.6 LTS or 4.x** (zero extra Python packages needed — uses Python's stdlib `array('f')` + Blender's Cycles CPU renderer):
   ```bash
   sudo apt update && sudo apt install -y blender
   ```
   *(Optional: install `python3-numpy` only if you want `--export-glb`, since Blender's built-in glTF exporter imports `numpy`.)*

2. **Bake a fast Cycles preview pack (~1.2 minutes for all packs):**
   ```bash
   chmod +x tools/blender/bake_all.sh
   ./tools/blender/bake_all.sh --fast
   ```

3. **Bake production raytraced Cycles HD-2D assets (28 samples + optional `.glb` 3D exports):**
   ```bash
   ./tools/blender/bake_all.sh --hq
   ```

4. **Bake a single category while iterating on combat, architecture, or real-time 3D `.glb` models:**
   ```bash
   ./tools/blender/bake_all.sh --fast --only units
   ./tools/blender/bake_all.sh --fast --only bosses
   ./tools/blender/bake_all.sh --fast --only buildings
   ./tools/blender/bake_all.sh --fast --only terrain
   ./tools/blender/bake_all.sh --only glb          # Export all 21 real-time 3D GLB models (~2 sec, zero numpy!)
   ```

---

## What Each Script Produces

| Script | Output under `assets/blender/` | Key Features |
|---|---|---|
| `bake_units.py` | `units/unit_atlas_base.png`, `units/unit_atlas_mask.png`, `sources/warrior_rig.blend` | 15 combat/life states × 4 isometric directions (60 rows × 8 cols, 128×128 cells), 3-phase Hades slashes, bending stances, plus white alpha mask for dynamic per-faction tunic/cloak/crest tinting at runtime |
| `bake_bosses.py` | `bosses/{mammoth,magma_behemoth,leviathan,thunder_roc}.png` | 4-direction × 6-frame animated 192×192 sheets for all 4 prehistoric World Bosses |
| `bake_buildings.py` | `buildings/*.png`, `buildings/*_mask.png`, `props/{war_galley,trebuchet,battering_ram}.png`, `collapses/collapse_{stone,timber}.png` | 14 PBR isometric buildings with faction-tinted roof/banner masks, warship & siege props, and **12-frame Bullet Rigid-Body fracture collapse animations** |
| `bake_terrain_and_vfx.py` | `biomes/*.png`, `mountains/*.png`, `props/{tree_pine,tree_oak,ore_stone,ore_gold}.png`, `vfx/*.png` | Sculpted 3D biome ground stamps, snow-capped mountain peaks, 3D flora/ore nodes, and 4×4 3D combat VFX flipbooks (`fire_burst`, `water_splash`, `steam_cloud`, `meteor_impact`, `ring_shockwave`) |

---

## Live Toggle & Modding

In the browser console, you can toggle Blender HD-2D rendering live to compare side-by-side against procedural Canvas sprites:
```js
game._blenderAssets.enabled = false; // procedural Canvas sprites
game._blenderAssets.enabled = true;  // HD-2D Blender renders
```

You can also customize any generated `.blend` file inside `assets/blender/sources/` directly in Blender's GUI (sculpt new armor, tweak lighting, swap materials) and re-render with the same camera and manifest format.
