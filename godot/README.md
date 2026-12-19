# One Ring — Godot 4 HD-2D (Blender 2.5D + Normal Maps)

Native **Godot 4.3+** HD-2D RTS vertical slice powered directly by the Blender Cycles renders, faction-tint masks, **OpenGL camera-space normal maps**, and combat VFX flipbooks in `../assets/blender/`.

## Features
- **Zero-Duplication Live Asset Sharing (`scripts/asset_loader.gd`):** Loads `../assets/blender/manifest.json` directly into Godot 4 `CanvasTexture`s (`diffuse_texture` + `normal_texture`) — re-bake in Blender and hit Play to see updates instantly!
- **Real-Time HD-2D Normal-Mapped Lighting & 2D Shadow Casters (`LightOccluder2D`):** Press **`L`** to cycle **Noon Sun → Golden Sunset → Starlit Night → Blood Moon**. Hero `t101s` (the One Ring), Firebenders, Citadels, Forges, Shrines, and Watchtowers emit flickering shadow-casting `PointLight2D` light that dynamically illuminates 3D normal maps and casts live rotating shadows across masonry walls and trees!
- **Native Godot 4 Physics & Combat Juice:** Simultaneous melee **Sword-Clash Parry with 0.22× slow-mo time dilation**, tumbling airborne knockback + **domino bowling**, dash/finisher afterimages, **`RigidBody2D` bouncing siege rubble & shield splinters**, **`GPUParticles2D`** spark/ember/rain/blizzard storms (`V`), **live 4-node Verlet capes & citadel banners**, **low-friction ice patches**, and **parted grass waves**.
- **Heroic Mounts & Heavy Elemental Flipbooks:** Mounted **Armored Warhorse** & **Crimson Sky-Drake** riders plus 4×4 Blender VFX flipbooks (`earth_pillar`, `tsunami_wave`, `shield_shatter`, `ring_shockwave`, `meteor_impact`, `fire_burst`).
- **Custom Godot 4 GLSL Shaders (`shaders/`):**
  - `faction_hd2d.gdshader`: GPU faction-color mask tinting + crisp Hades-style silhouette outlines + hit-flash pulse.
  - `river_water.gdshader`: Animated scrolling river currents, caustics, and shore foam.
  - `tree_wind_sway.gdshader`: GPU wind sway + physical spring-damper radial shockwave bending!
- **Archetype Combat & Bosses (`scripts/unit_25d.gd`):** Distinct Blender rigs for **Hero `t101s`**, **Swordsmen**, **Archers**, **Firebenders**, **Mystic Benders**, **Warhorse Cavalry**, **Sky-Drake Riders**, and all **4 World Bosses** (with telegraphed AoE slam danger rings), plus spring-damped directional camera recoil & zoom-punch (`scripts/camera_25d.gd`).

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
- **`L`:** Cycle HD-2D Day / Sunset / Starlit Night / Blood Moon normal-mapped shadow lighting
- **`V`:** Cycle Weather (**Clear → GPU Rainstorm → Frost Blizzard**)
- **`1`:** Unleash **One Ring Dominion** (shockwave + Blender VFX + cloth/tree impulse + `RigidBody2D` rubble)
- **`2`:** Cast **Meteor Drop** at mouse cursor (with bouncing `RigidBody2D` masonry/rock debris)
- **`3`:** Erupt **Blender Earth Pillar** at cursor (launches foes + rocks)
- **`4`:** Unleash **Tsunami Wave & Freeze Ice Patch** at cursor (low-friction sliding zone)
- **`Tab`:** Switch seamlessly between **HD-2D RTS (`Main.tscn`)** and **Native Godot 4 3D World (`World3D.tscn`)** loading all shared Blender `.glb` models + embedded glTF animations!
- **Economy & Ghost Building:** Click **`+Hut` / `+Barracks` / `+Tower` / `+Forge` / `+Wonder`** to place normal-mapped, shadow-casting buildings with green/red grid-snapped ghost previews, train **`+Archer` / `+Fire` / `+Cavalry`**, and press **`F6` / `F9`** to Save / Load (`user://onering_save.json`).
- **`P`:** Pause / Resume
