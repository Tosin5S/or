# One Ring — Godot 4 HD-2D (Blender 2.5D + Normal Maps)

Native **Godot 4.3+** HD-2D RTS vertical slice powered directly by the Blender Cycles renders, faction-tint masks, **OpenGL camera-space normal maps**, and combat VFX flipbooks in `../assets/blender/`.

## Features
- **Zero-Duplication Live Asset Sharing (`scripts/asset_loader.gd`):** Loads `../assets/blender/manifest.json` directly into Godot 4 `CanvasTexture`s (`diffuse_texture` + `normal_texture`) — re-bake in Blender and hit Play to see updates instantly!
- **Real-Time HD-2D Normal-Mapped Lighting:** Press **`L`** to cycle **Noon Sun → Golden Sunset → Starlit Night → Blood Moon**. Hero `t101s` (the One Ring), Firebenders, Citadels, Forges, Shrines, and Watchtowers emit flickering `PointLight2D` light that dynamically illuminates the 3D surface normals of masonry walls and armor plates!
- **Custom Godot 4 GLSL Shaders (`shaders/`):**
  - `faction_hd2d.gdshader`: GPU faction-color mask tinting + crisp Hades-style silhouette outlines + hit-flash pulse.
  - `river_water.gdshader`: Animated scrolling river currents, caustics, and shore foam.
  - `tree_wind_sway.gdshader`: GPU wind sway + physical spring-damper radial shockwave bending!
- **Archetype Combat & Bosses (`scripts/unit_25d.gd`):** Distinct Blender rigs for **Hero `t101s`**, **Swordsmen**, **Archers**, **Firebenders**, **Mystic Benders**, and all **4 World Bosses** (with telegraphed AoE slam danger rings), plus spring-damped directional camera recoil & zoom-punch (`scripts/camera_25d.gd`).

---

## How to Open & Play

### On Windows (Your Remote PC)
1. Download **Godot 4.3 or 4.4 (Standard)** from https://godotengine.org/download/windows/ (single `.exe`, no installer needed).
2. Clone or `git pull` this repo on Windows.
3. Open Godot → click **Import** → select `godot/project.godot` → click **Import & Edit** → press **`F5`** to play!

### On Debian Linux
```bash
# Option A: Official Flatpak (Godot 4.x)
flatpak install -y flathub org.godotengine.Godot
flatpak run org.godotengine.Godot --path /home/t101s/OneDocument/games/or/godot

# Option B: Re-bake Blender assets & normal maps anytime
cd /home/t101s/OneDocument/games/or
./tools/blender/bake_all.sh --fast
```

## Controls
- **Left-Click / Drag Box:** Select single unit or marquee squad
- **Right-Click:** March in formation or focus-fire enemy / World Boss
- **WASD / Arrow Keys / Middle-Drag:** Pan camera
- **Mouse Wheel:** Smooth zoom
- **`H`:** Focus & follow Hero `t101s`
- **`L`:** Cycle HD-2D Day / Sunset / Starlit Night / Blood Moon lighting
- **`1`:** Unleash **One Ring Dominion** (shockwave + Blender VFX flipbook + radial tree impulse + camera zoom-punch)
- **`2`:** Cast **Meteor Drop** at mouse cursor
- **`P`:** Pause / Resume
