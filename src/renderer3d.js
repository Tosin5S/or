/**
 * Real-Time 3D Blender WebGL Renderer for One Ring (Three.js + GLTFLoader).
 *
 * Renders the live One Ring RTS simulation using the 21 Blender-exported `.glb`
 * models in `assets/blender/models/`, real-time sculpted 3D terrain heightfields,
 * shimmering river & stone bridges, articulated 3D melee/bending combat, dynamic
 * sun/night/firelight shadows, and free-orbit + shoulder-level Duel camera controls.
 *
 * Lazily loads Three.js on first activation so 2.5D startup stays instant and
 * headless CI/smoke tests can inject a lightweight mock THREE module.
 */

import {
  WORLD_W,
  WORLD_H,
  RIVER_Y,
  wrapX,
  wrapDX,
  getEarthTerrainAt,
  getContinuousElevationAt,
} from './constants.js';
import {
  createAtmosphericSkyDome,
  createReflectiveWaterMaterial,
  createInstancedGrassSystem,
  createWeatherAndSparksSystem,
  initPostProcessingAndIBL,
} from './renderer3d_fx.js';

const WORLD_SCALE = 0.08; // 100 world units = 8 Three.js meters
const TERRAIN_SPAN = 190; // meters across dynamic heightfield patch
const TERRAIN_SEG = 68;

const MODEL_FILES = {
  warrior: 'warrior.glb',
  arch_hero_t101s: 'arch_hero_t101s.glb',
  arch_archer: 'arch_archer.glb',
  arch_fire_bender: 'arch_fire_bender.glb',
  arch_mystic_bender: 'arch_mystic_bender.glb',
  boss_mammoth: 'boss_mammoth.glb',
  boss_magma_behemoth: 'boss_magma_behemoth.glb',
  boss_leviathan: 'boss_leviathan.glb',
  boss_thunder_roc: 'boss_thunder_roc.glb',
  mount_warhorse: 'mount_warhorse.glb',
  mount_drake: 'mount_drake.glb',
  bldg_town_center: 'bldg_town_center.glb',
  bldg_hut: 'bldg_hut.glb',
  bldg_barracks: 'bldg_barracks.glb',
  bldg_forge: 'bldg_forge.glb',
  bldg_shrine: 'bldg_shrine.glb',
  bldg_tower: 'bldg_tower.glb',
  bldg_gatehouse: 'bldg_gatehouse.glb',
  bldg_wonder: 'bldg_wonder.glb',
  bldg_wall: 'bldg_wall.glb',
  prop_war_galley: 'prop_war_galley.glb',
  prop_trebuchet: 'prop_trebuchet.glb',
  prop_battering_ram: 'prop_battering_ram.glb',
  prop_tree_pine: 'prop_tree_pine.glb',
  prop_tree_oak: 'prop_tree_oak.glb',
  prop_ore_stone: 'prop_ore_stone.glb',
  prop_ore_gold: 'prop_ore_gold.glb',
};

const BLDG_MODEL_ALIAS = {
  town_center: 'bldg_town_center',
  town_hall: 'bldg_town_center',
  citadel: 'bldg_town_center',
  hut: 'bldg_hut',
  house: 'bldg_hut',
  kitchen: 'bldg_hut',
  market: 'bldg_hut',
  sawmill: 'bldg_hut',
  lumber_camp: 'bldg_hut',
  shipyard: 'bldg_hut',
  barracks: 'bldg_barracks',
  stables: 'bldg_barracks',
  stable: 'bldg_barracks',
  archery_range: 'bldg_barracks',
  quarry: 'bldg_barracks',
  mining_camp: 'bldg_barracks',
  forge: 'bldg_forge',
  siege_workshop: 'bldg_forge',
  shrine: 'bldg_shrine',
  tower: 'bldg_tower',
  gatehouse: 'bldg_gatehouse',
  wonder: 'bldg_wonder',
  wall: 'bldg_wall',
};

function getBossModelKey(name = '') {
  const lower = String(name || '').toLowerCase();
  if (lower.includes('mammoth')) return 'boss_mammoth';
  if (lower.includes('magma') || lower.includes('behemoth')) return 'boss_magma_behemoth';
  if (lower.includes('leviathan')) return 'boss_leviathan';
  return 'boss_thunder_roc';
}

export class Three3DWorldRenderer {
  constructor(game, opts = {}) {
    this.game = game;
    this.modelsBasePath = (opts.modelsBasePath || 'assets/blender/models').replace(/\/+$/, '');
    this.active = false;
    this.initialized = false;
    this.initializing = false;
    this.initError = null;

    this.THREE = opts.THREE || null;
    this.GLTFLoader = opts.GLTFLoader || null;
    this._opts = opts || {};

    this.canvas = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;

    // Next-Gen Post-Processing, IBL, Sky, Water, Instanced Grass & GPU Particles
    this.bloomEnabled = true;
    this.composer = null;
    this.bloomPass = null;
    this.skyDome = null;
    this.waterFX = null;
    this.grassSystem = null;
    this.weatherSparks = null;
    this.orderPings3D = [];
    this._marqueeEl = null;
    this._projVec = null;

    // Free-orbit & Hero Duel camera parameters
    this.yaw = 0.0;          // radians around Y (0 = North-up classic RTS view)
    this.pitch = 0.88;       // radians elevation from ground (0.28 = shoulder duel, 0.92 = RTS)
    this.targetYaw = 0.0;
    this.targetPitch = 0.88;
    this.duelPreset = false;

    this._dragMode = null;   // 'orbit' | 'pan' | null
    this._dragMoved = false;
    this._lastPtrX = 0;
    this._lastPtrY = 0;
    this._downX = 0;
    this._downY = 0;

    // Loaded Blender GLB prototype templates & embedded AnimationClips
    this.templates = new Map();
    this.clipBank = new Map();
    this.modelsLoadedCount = 0;
    this.modelsTotalCount = Object.keys(MODEL_FILES).length;
    this.autoSolarCycle = false;
    this._solarPhase = 0.25; // 0=dawn, 0.25=noon, 0.5=sunset, 0.75=midnight
    this._lastFrameTime = 0;
    this.damagePopups3D = [];
    this._popupLayerEl = null;

    // Live scene pools
    this.unitPool = new Map();
    this.buildingPool = new Map();
    this.propPool = new Map();
    this.galleyPool = new Map();
    this.siegePool = new Map();
    this.bridgePool = [];
    this.vfxMeshPool = [];
    this.vfxUsed = 0;
    this.pointLights = [];

    this._terrainAnchorX = NaN;
    this._terrainAnchorY = NaN;
    this._sharedMats = new Map();
    this._sharedGeos = {};
    this._boundEvents = [];
  }

  /**
   * Compute consistent 3D terrain elevation (Three.js meters) for any world (wx, wy).
   */
  sampleGroundHeight(wx, wy) {
    const distRiver = Math.abs(wy - RIVER_Y);
    if (distRiver < 56) {
      const t = distRiver / 56;
      return -1.45 * (1 - t * t);
    }
    const elev = getContinuousElevationAt(wx, wy);
    const terr = getEarthTerrainAt(wx, wy);
    if (terr && terr.isOcean) {
      return -1.35;
    }
    let h = Math.max(0, (elev - 22) * 0.065);
    if (wy < 1685) {
      // Northern highland plateau shelf
      h += Math.min(3.8, (1685 - wy) * 0.045);
    }
    if (terr && terr.isMountain) {
      h += 3.2 + Math.max(0, (elev - 55) * 0.14);
    }
    // Smooth bank bevel right next to river
    if (distRiver < 96) {
      const bankT = (distRiver - 56) / 40;
      h *= bankT * bankT * (3 - 2 * bankT);
    }
    return h;
  }

  async init() {
    if (this.initialized) return true;
    if (this.initializing) return false;
    this.initializing = true;

    try {
      if (!this.THREE) {
        this.THREE = await import('three');
      }
      if (!this.GLTFLoader) {
        const mod = await import('three/addons/loaders/GLTFLoader.js');
        this.GLTFLoader = mod.GLTFLoader;
      }

      const THREE = this.THREE;
      const hostCanvas = this.game?.canvas;

      // Create dedicated WebGL canvas stacked directly over the 2D game canvas
      this.canvas = document.getElementById('gameCanvas3D');
      if (!this.canvas && typeof document !== 'undefined') {
        this.canvas = document.createElement('canvas');
        this.canvas.id = 'gameCanvas3D';
        this.canvas.className = 'fixed inset-0 w-full h-full hidden';
        this.canvas.style.zIndex = '5';
        this.canvas.style.touchAction = 'none';
        if (hostCanvas && hostCanvas.parentNode) {
          hostCanvas.parentNode.insertBefore(this.canvas, hostCanvas.nextSibling);
        } else if (document.body) {
          document.body.appendChild(this.canvas);
        }
      }

      const w = (hostCanvas && hostCanvas.width) || (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280;
      const h = (hostCanvas && hostCanvas.height) || (typeof window !== 'undefined' ? window.innerHeight : 720) || 720;

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(2, (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1));
      this.renderer.setSize(w, h, false);
      if (this.renderer.shadowMap) {
        this.renderer.shadowMap.enabled = true;
        if (THREE.PCFSoftShadowMap !== undefined) {
          this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
      }
      if ('toneMapping' in this.renderer && THREE.ACESFilmicToneMapping !== undefined) {
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.08;
      }

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x87b8de);
      this.scene.fog = new THREE.FogExp2(0x87b8de, 0.0055);

      this.camera = new THREE.PerspectiveCamera(46, Math.max(0.2, w / Math.max(1, h)), 0.5, 420);

      // Build Lighting Rig (Hemisphere sky + Shadow-casting Sun + Rim + Pooled Fire PointLights)
      this.hemiLight = new THREE.HemisphereLight(0xbfe0ff, 0x3b4d2b, 0.95);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.1);
      this.sunLight.position.set(36, 62, 28);
      this.sunLight.castShadow = true;
      if (this.sunLight.shadow && this.sunLight.shadow.mapSize) {
        this.sunLight.shadow.mapSize.width = 2048;
        this.sunLight.shadow.mapSize.height = 2048;
        if (this.sunLight.shadow.camera) {
          const sc = this.sunLight.shadow.camera;
          sc.near = 10;
          sc.far = 190;
          sc.left = -65;
          sc.right = 65;
          sc.top = 65;
          sc.bottom = -65;
        }
        this.sunLight.shadow.bias = -0.0005;
      }
      this.scene.add(this.sunLight);
      if (this.sunLight.target) this.scene.add(this.sunLight.target);

      this.rimLight = new THREE.DirectionalLight(0xffcb7a, 0.65);
      this.rimLight.position.set(-34, 28, -32);
      this.scene.add(this.rimLight);

      // Pooled dynamic 3D PointLights for firebenders, One Ring, forges & meteors
      this.pointLights = [];
      for (let i = 0; i < 8; i++) {
        const pl = new THREE.PointLight(0xff8c2b, 0, 26, 1.6);
        pl.visible = false;
        this.scene.add(pl);
        this.pointLights.push(pl);
      }

      // Dynamic Sculpted 3D Terrain Mesh
      this.terrainGeo = new THREE.PlaneGeometry(TERRAIN_SPAN, TERRAIN_SPAN, TERRAIN_SEG, TERRAIN_SEG);
      this.terrainGeo.rotateX(-Math.PI / 2);
      const posAttr = this.terrainGeo.attributes.position;
      const colorBuf = new Float32Array(posAttr.count * 3);
      this.terrainGeo.setAttribute('color', new THREE.BufferAttribute(colorBuf, 3));
      this.terrainMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.04,
      });
      this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
      this.terrainMesh.receiveShadow = true;
      this.scene.add(this.terrainMesh);

      // Custom GLSL Reflective 3D Water Plane (River + Seas with animated waves, Fresnel & wake foam)
      this.waterFX = createReflectiveWaterMaterial(THREE);
      const waterSeg = this.waterFX ? 44 : 1;
      const waterGeo = new THREE.PlaneGeometry(TERRAIN_SPAN * 1.1, TERRAIN_SPAN * 1.1, waterSeg, waterSeg);
      waterGeo.rotateX(-Math.PI / 2);
      this.waterMat = this.waterFX
        ? this.waterFX.material
        : new THREE.MeshStandardMaterial({
            color: 0x0c74a8,
            roughness: 0.16,
            metalness: 0.35,
            transparent: true,
            opacity: 0.82,
          });
      this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
      this.waterMesh.position.y = -0.32;
      this.waterMesh.receiveShadow = true;
      this.scene.add(this.waterMesh);

      // Procedural GLSL Atmospheric Sky Dome (gradient + sun/moon halo + twinkling night stars)
      this.skyDome = createAtmosphericSkyDome(THREE);
      if (this.skyDome && this.skyDome.mesh) {
        this.scene.add(this.skyDome.mesh);
      }

      // GPU InstancedMesh 3D Grass & Golden Crop Field (single draw call, unit-parting waves!)
      this.grassSystem = createInstancedGrassSystem(THREE, 520);
      if (this.grassSystem && this.grassSystem.mesh) {
        this.scene.add(this.grassSystem.mesh);
      }

      // 3D GPU Weather Storm (Rain/Snow/Embers) & Live Combat Sparks Points
      this.weatherSparks = createWeatherAndSparksSystem(THREE);
      if (this.weatherSparks) {
        this.scene.add(this.weatherSparks.weatherPoints, this.weatherSparks.sparkPoints);
      }

      // HDR Post-Processing Bloom + Metallic IBL Reflections (graceful fallback when unavailable)
      const postFX = await initPostProcessingAndIBL(this.renderer, this.scene, this.camera, THREE, w, h, this._opts);
      this.composer = postFX.composer;
      this.bloomPass = postFX.bloomPass;
      this.envTexture = postFX.envTexture;

      // Shared lightweight geometries for VFX, rings, arrows & bridges
      this._sharedGeos = {
        selRing: new THREE.RingGeometry(0.95, 1.25, 24),
        auraRing: new THREE.RingGeometry(1.15, 1.42, 24),
        slashArc: new THREE.RingGeometry(0.75, 1.55, 14, 1, -Math.PI * 0.42, Math.PI * 0.84),
        sphere: new THREE.SphereGeometry(0.5, 10, 8),
        box: new THREE.BoxGeometry(1, 1, 1),
        arrow: new THREE.CylinderGeometry(0.04, 0.04, 1.25, 6),
        vortexRing: new THREE.TorusGeometry(1.0, 0.09, 6, 18),
      };
      this._sharedGeos.selRing.rotateX(-Math.PI / 2);
      this._sharedGeos.auraRing.rotateX(-Math.PI / 2);
      this._sharedGeos.slashArc.rotateX(-Math.PI / 2);
      this._sharedGeos.arrow.rotateX(Math.PI / 2);
      this._sharedGeos.vortexRing.rotateX(Math.PI / 2);

      // World groups
      this.unitsGroup = new THREE.Group();
      this.buildingsGroup = new THREE.Group();
      this.propsGroup = new THREE.Group();
      this.bridgesGroup = new THREE.Group();
      this.vfxGroup = new THREE.Group();
      this.scene.add(this.unitsGroup, this.buildingsGroup, this.propsGroup, this.bridgesGroup, this.vfxGroup);

      // Raycaster for 3D terrain picking & unit commands
      this.raycaster = new THREE.Raycaster();
      this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      this._ndc = new THREE.Vector2();
      this._hitPt = new THREE.Vector3();
      this._projVec = new THREE.Vector3();

      // Lightweight DOM overlay for Left-Drag 3D RTS Squad Marquee Selection
      if (typeof document !== 'undefined' && document.body) {
        this._marqueeEl = document.getElementById('blender3dMarquee');
        if (!this._marqueeEl) {
          this._marqueeEl = document.createElement('div');
          this._marqueeEl.id = 'blender3dMarquee';
          this._marqueeEl.style.cssText =
            'position:fixed;pointer-events:none;z-index:12;display:none;border:2px solid #4ade80;background:rgba(74,222,128,0.16);border-radius:4px;box-shadow:0 0 14px rgba(74,222,128,0.45);';
          document.body.appendChild(this._marqueeEl);
        }
        this._popupLayerEl = document.getElementById('blender3dPopups');
        if (!this._popupLayerEl) {
          this._popupLayerEl = document.createElement('div');
          this._popupLayerEl.id = 'blender3dPopups';
          this._popupLayerEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:11;overflow:hidden;';
          document.body.appendChild(this._popupLayerEl);
        }
      }

      this._bindCanvasEvents();
      this._loadAllBlenderGLBs();

      this.initialized = true;
      this.initializing = false;
      return true;
    } catch (err) {
      this.initError = err;
      this.initializing = false;
      console.warn('[OneRing 3D] Failed to initialize Three.js 3D renderer:', err);
      return false;
    }
  }

  _loadAllBlenderGLBs() {
    if (!this.GLTFLoader) return;
    const loader = new this.GLTFLoader();
    for (const [key, file] of Object.entries(MODEL_FILES)) {
      const url = `${this.modelsBasePath}/${file}`;
      try {
        loader.load(
          url,
          (gltf) => {
            const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            if (!root) return;
            root.traverse((obj) => {
              if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
              }
            });
            this.templates.set(key, root);
            if (Array.isArray(gltf.animations) && gltf.animations.length > 0) {
              this.clipBank.set(key, gltf.animations);
            }
            this.modelsLoadedCount++;
            // Clear pooled placeholders for this category so fresh GLB clones spawn immediately
            if (key === 'warrior' || key.startsWith('arch_') || key.startsWith('boss_') || key.startsWith('mount_')) this._clearPool(this.unitPool, this.unitsGroup);
            else if (key.startsWith('bldg_')) this._clearPool(this.buildingPool, this.buildingsGroup);
            else if (key === 'prop_war_galley') this._clearPool(this.galleyPool, this.propsGroup);
            else if (key === 'prop_trebuchet' || key === 'prop_battering_ram') this._clearPool(this.siegePool, this.propsGroup);
            else this._clearPool(this.propPool, this.propsGroup);
          },
          undefined,
          () => {}
        );
      } catch (_e) {}
    }
  }

  _clearPool(pool, parentGroup) {
    for (const entry of pool.values()) {
      if (entry && entry.root && parentGroup) parentGroup.remove(entry.root);
    }
    pool.clear();
  }

  _bindCanvasEvents() {
    if (!this.canvas || typeof this.canvas.addEventListener !== 'function') return;
    const on = (el, ev, fn, opt) => {
      el.addEventListener(ev, fn, opt);
      this._boundEvents.push([el, ev, fn, opt]);
    };

    on(this.canvas, 'contextmenu', (e) => e.preventDefault());

    on(this.canvas, 'pointerdown', (e) => {
      if (!this.active) return;
      this._lastPtrX = e.clientX;
      this._lastPtrY = e.clientY;
      this._downX = e.clientX;
      this._downY = e.clientY;
      this._dragMoved = false;
      if (e.button === 2) {
        this._dragMode = 'orbit';
      } else if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
        this._dragMode = 'pan';
      } else if (e.button === 0) {
        this._dragMode = 'marquee';
      }
      if (typeof this.canvas.setPointerCapture === 'function') {
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_err) {}
      }
    });

    on(this.canvas, 'pointermove', (e) => {
      if (!this.active || !this._dragMode) return;
      const dx = e.clientX - this._lastPtrX;
      const dy = e.clientY - this._lastPtrY;
      this._lastPtrX = e.clientX;
      this._lastPtrY = e.clientY;
      if (Math.hypot(e.clientX - this._downX, e.clientY - this._downY) > 6) {
        this._dragMoved = true;
      }

      if (this._dragMode === 'orbit') {
        this.targetYaw -= dx * 0.0075;
        this.targetPitch = Math.max(0.24, Math.min(1.32, this.targetPitch + dy * 0.006));
      } else if (this._dragMode === 'marquee' && this._dragMoved && this._marqueeEl) {
        const left = Math.min(this._downX, e.clientX);
        const top = Math.min(this._downY, e.clientY);
        const width = Math.abs(e.clientX - this._downX);
        const height = Math.abs(e.clientY - this._downY);
        this._marqueeEl.style.display = 'block';
        this._marqueeEl.style.left = `${left}px`;
        this._marqueeEl.style.top = `${top}px`;
        this._marqueeEl.style.width = `${width}px`;
        this._marqueeEl.style.height = `${height}px`;
      } else if (this._dragMode === 'pan' && this._dragMoved && this.game?.cam) {
        const cam = this.game.cam;
        cam.followSelected = false;
        this.game.duelCamActive = false;
        const speed = 1.45 / Math.max(0.2, cam.zoom);
        const cosY = Math.cos(this.yaw);
        const sinY = Math.sin(this.yaw);
        const panX = (-dx * cosY - dy * sinY) * speed;
        const panY = (dx * sinY - dy * cosY) * speed;
        cam.targetX = wrapX(cam.targetX + panX);
        cam.targetY = Math.max(1320, Math.min(WORLD_H - 160, cam.targetY + panY));
      }
    });

    on(this.canvas, 'pointerup', (e) => {
      if (!this.active) return;
      const wasClick = !this._dragMoved;
      const wasMarquee = this._dragMode === 'marquee' && this._dragMoved;
      const isRight = e.button === 2;
      this._dragMode = null;
      if (this._marqueeEl) this._marqueeEl.style.display = 'none';
      if (this.game?._heroControl?.active && wasClick) {
        if (isRight) this.game._heroControl.performDirectBlock(this.game);
        else this.game._heroControl.performDirectAttack(this.game);
        return;
      }
      if (wasMarquee) {
        this.selectUnitsInMarquee(this._downX, this._downY, e.clientX, e.clientY);
      } else if (wasClick) {
        this.handle3DClick(e.clientX, e.clientY, isRight);
      }
    });

    on(
      this.canvas,
      'wheel',
      (e) => {
        if (!this.active || !this.game?.cam) return;
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.88 : 1.14;
        this.game.cam.targetZoom = Math.max(0.28, Math.min(3.4, this.game.cam.targetZoom * factor));
        if (typeof this.game.updateZoomHUD === 'function') this.game.updateZoomHUD();
      },
      { passive: false }
    );
  }

  handle3DClick(clientX, clientY, isForceCommand = false) {
    if (!this.camera || !this.canvas || !this.game) return;
    const rect = this.canvas.getBoundingClientRect();
    const rx = (clientX - rect.left) / Math.max(1, rect.width);
    const ry = (clientY - rect.top) / Math.max(1, rect.height);
    this._ndc.set(rx * 2 - 1, -(ry * 2 - 1));
    this.raycaster.setFromCamera(this._ndc, this.camera);

    // Raycast against horizontal world plane at average local elevation
    const centerElev = this.sampleGroundHeight(this.game.cam.x, this.game.cam.y);
    this._groundPlane.constant = -centerElev;
    const hit = this.raycaster.ray.intersectPlane(this._groundPlane, this._hitPt);
    if (!hit) return;

    const wx = wrapX(this.game.cam.x + this._hitPt.x / WORLD_SCALE);
    const wy = Math.max(1320, Math.min(WORLD_H - 160, this.game.cam.y + this._hitPt.z / WORLD_SCALE));

    // Spawn pulsing 3D tactical Ground Order Ping on command clicks
    const clickedEnemy = Array.isArray(this.game.enemies) && this.game.enemies.some(
      (en) => en && (en.hp ?? 0) > 0 && Math.hypot(wrapDX(wx, en.x), en.y - wy) < (en.isBoss ? 54 : 34)
    );
    if (isForceCommand || (this.game.selectedIds && this.game.selectedIds.length > 0)) {
      this.spawnOrderPing3D(wx, wy, clickedEnemy ? 0xf43f5e : 0x4ade80);
    }

    // Convert world (wx, wy) back to virtual 2D screen coordinates for One Ring's handleWorldTap
    const cw = this.game.canvas.width || 1280;
    const ch = this.game.canvas.height || 720;
    const sx = cw * 0.5 + wrapDX(this.game.cam.x, wx) * this.game.cam.zoom;
    const sy = ch * 0.5 + (wy - this.game.cam.y) * this.game.cam.zoom * (this.game.cam.tiltScale || 0.72);
    if (typeof this.game.handleWorldTap === 'function') {
      this.game.handleWorldTap(sx, sy, isForceCommand);
    }
  }

  spawnOrderPing3D(wx, wy, colorHex = 0x4ade80) {
    if (this.orderPings3D.length >= 12) this.orderPings3D.shift();
    this.orderPings3D.push({ x: wrapX(wx), y: wy, colorHex, life: 0.65, maxLife: 0.65 });
  }

  selectUnitsInMarquee(x1, y1, x2, y2) {
    if (!this.camera || !this.canvas || !this.game || !Array.isArray(this.game.villagers)) return 0;
    const rect = this.canvas.getBoundingClientRect();
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    const picked = [];

    for (const u of this.game.villagers) {
      if (!u || (u.hp ?? 0) <= 0) continue;
      const entry = this.unitPool.get(u.id);
      if (!entry || !entry.root) continue;
      const v = this._projVec;
      v.set(entry.root.position.x, entry.root.position.y + 1.0, entry.root.position.z);
      if (typeof v.project === 'function') {
        v.project(this.camera);
        if (v.z < -1 || v.z > 1) continue;
        const px = rect.left + (v.x * 0.5 + 0.5) * Math.max(1, rect.width);
        const py = rect.top + (-v.y * 0.5 + 0.5) * Math.max(1, rect.height);
        if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
          picked.push(u.id);
        }
      }
    }

    if (picked.length > 0) {
      this.game.selectedIds = picked;
      if (typeof this.game.updateInspector === 'function') this.game.updateInspector();
      if (typeof this.game.showBanner === 'function') {
        this.game.showBanner('🛡️', `Selected ${picked.length} Unit(s) in 3D Formation`);
      }
    }
    return picked.length;
  }

  spawnDamagePopup3D(wx, wy, text, color = '#facc15') {
    if (!this.active || !text) return;
    if (this.damagePopups3D.length >= 16) {
      const old = this.damagePopups3D.shift();
      if (old?.el && old.el.parentNode) old.el.parentNode.removeChild(old.el);
    }
    let el = null;
    if (this._popupLayerEl && typeof document !== 'undefined') {
      el = document.createElement('div');
      el.textContent = text;
      el.style.cssText = `position:absolute;font:800 13px Inter,sans-serif;color:${color};text-shadow:0 2px 6px rgba(0,0,0,0.92);transform:translate(-50%,-50%);white-space:nowrap;`;
      this._popupLayerEl.appendChild(el);
    }
    this.damagePopups3D.push({ x: wrapX(wx), y: wy, z: 2.2, text, color, life: 0.95, maxLife: 0.95, el });
  }

  _updateDamagePopups3D(game, dt) {
    if (!this.damagePopups3D.length) return;
    const rect = this.canvas?.getBoundingClientRect?.() || { left: 0, top: 0, width: 1280, height: 720 };
    for (let i = this.damagePopups3D.length - 1; i >= 0; i--) {
      const p = this.damagePopups3D[i];
      p.life -= dt;
      p.z += dt * 1.9;
      if (p.life <= 0) {
        if (p.el && p.el.parentNode) p.el.parentNode.removeChild(p.el);
        this.damagePopups3D.splice(i, 1);
        continue;
      }
      if (p.el && this._projVec && typeof this._projVec.project === 'function') {
        const dx = wrapDX(game.cam.x, p.x) * WORLD_SCALE;
        const dz = (p.y - game.cam.y) * WORLD_SCALE;
        const gy = this.sampleGroundHeight(p.x, p.y) + p.z;
        this._projVec.set(dx, gy, dz).project(this.camera);
        if (this._projVec.z >= -1 && this._projVec.z <= 1) {
          const sx = rect.left + (this._projVec.x * 0.5 + 0.5) * Math.max(1, rect.width);
          const sy = rect.top + (-this._projVec.y * 0.5 + 0.5) * Math.max(1, rect.height);
          p.el.style.left = `${sx.toFixed(1)}px`;
          p.el.style.top = `${sy.toFixed(1)}px`;
          p.el.style.opacity = Math.max(0, Math.min(1, p.life / p.maxLife)).toFixed(2);
        } else {
          p.el.style.opacity = '0';
        }
      }
    }
  }

  toggleBloom() {
    this.bloomEnabled = !this.bloomEnabled;
    return this.bloomEnabled;
  }

  setActive(flag) {
    this.active = Boolean(flag);
    if (this.canvas) {
      if (this.active) this.canvas.classList.remove('hidden');
      else this.canvas.classList.add('hidden');
    }
    if (!this.active && this._marqueeEl) this._marqueeEl.style.display = 'none';
    if (!this.active && this._popupLayerEl) this._popupLayerEl.innerHTML = '';
    const hint = typeof document !== 'undefined' ? document.getElementById('blender3dHintBar') : null;
    if (hint) {
      if (this.active) hint.classList.remove('hidden');
      else hint.classList.add('hidden');
    }
    const btn = typeof document !== 'undefined' ? document.getElementById('blender3dBtnLabel') : null;
    if (btn) btn.textContent = this.active ? '3D ON' : '3D World';
    if (this.active) {
      this.resize(this.game.canvas.width, this.game.canvas.height);
    }
  }

  toggleDuelCameraPreset() {
    this.duelPreset = !this.duelPreset;
    if (this.duelPreset) {
      this.targetPitch = 0.30;
      if (this.game?.cam) {
        this.game.cam.followSelected = true;
        this.game.cam.targetZoom = Math.max(1.85, this.game.cam.targetZoom);
      }
      if (typeof this.game?.showBanner === 'function') {
        this.game.showBanner('⚔️', '3D Duel Cam Active — Right-Drag or Q/E to orbit around combat!');
      }
    } else {
      this.targetPitch = 0.88;
      if (this.game?.cam) {
        this.game.cam.targetZoom = Math.min(1.25, this.game.cam.targetZoom);
      }
    }
  }

  resize(w, h) {
    if (!this.renderer || !this.camera || w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h, false);
    if (this.composer && typeof this.composer.setSize === 'function') {
      this.composer.setSize(w, h);
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _getSharedMat(key, factory) {
    if (this._sharedMats.has(key)) return this._sharedMats.get(key);
    const m = factory();
    this._sharedMats.set(key, m);
    return m;
  }

  _updateLightingAndSky(game) {
    const THREE = this.THREE;
    const woLight = game._worldOrder?.lightingMode;
    const lm = game.lightingMode || 0;
    const isBlood = lm === 3 || (game.greatCometTimer || 0) > 0;
    let isNight = lm === 2 || woLight === 'night';
    let isSunset = lm === 1 || woLight === 'dusk';

    let skyHex = 0x87b8de;
    let fogDensity = 0.0046;
    let sunHex = 0xfff1d6;
    let sunIntensity = 2.15;
    let hemiIntensity = 0.95;
    let sunPos = [36, 62, 28];

    if (this.autoSolarCycle || game.autoSolarCycle) {
      // Smooth continuous Day -> Golden Sunset -> Starlit Night -> Dawn solar orbit!
      this._solarPhase = (this._solarPhase + 0.0022) % 1.0;
      const ang = this._solarPhase * Math.PI * 2;
      const elev = Math.sin(ang); // +1 noon, 0 horizon, -1 midnight
      sunPos = [Math.cos(ang) * 62, Math.max(10, elev * 64 + 14), Math.sin(ang * 0.5) * 28];
      if (elev > 0.35) {
        isNight = false; isSunset = false;
        skyHex = 0x87b8de; sunHex = 0xfff1d6; sunIntensity = 2.15; hemiIntensity = 0.95; fogDensity = 0.0046;
      } else if (elev > -0.15) {
        isNight = false; isSunset = true;
        skyHex = 0xd97742; sunHex = 0xff9a44; sunIntensity = 1.85; hemiIntensity = 0.70; fogDensity = 0.0056;
      } else {
        isNight = true; isSunset = false;
        skyHex = 0x0b152a; sunHex = 0x7da4e0; sunIntensity = 0.60; hemiIntensity = 0.36; fogDensity = 0.0076;
      }
    } else if (isBlood) {
      skyHex = 0x3b1219;
      fogDensity = 0.0072;
      sunHex = 0xf43f5e;
      sunIntensity = 1.45;
      hemiIntensity = 0.55;
      sunPos = [-48, 28, -22];
    } else if (isNight) {
      skyHex = 0x0b152a;
      fogDensity = 0.0078;
      sunHex = 0x7da4e0;
      sunIntensity = 0.62;
      hemiIntensity = 0.36;
      sunPos = [-32, 46, -28];
    } else if (isSunset) {
      skyHex = 0xd97742;
      fogDensity = 0.0056;
      sunHex = 0xff9a44;
      sunIntensity = 1.9;
      hemiIntensity = 0.72;
      sunPos = [-58, 22, 18];
    }

    if (this.scene.background && this.scene.background.setHex) {
      this.scene.background.setHex(skyHex);
    }
    if (this.scene.fog) {
      if (this.scene.fog.color && this.scene.fog.color.setHex) this.scene.fog.color.setHex(skyHex);
      this.scene.fog.density = fogDensity;
    }
    this.sunLight.color.setHex(sunHex);
    this.sunLight.intensity = sunIntensity;
    this.sunLight.position.set(sunPos[0], sunPos[1], sunPos[2]);
    this.hemiLight.intensity = hemiIntensity;

    // Sync Procedural Sky Dome, HDR Bloom strength & Metallic IBL intensity
    const sunLen = Math.hypot(sunPos[0], sunPos[1], sunPos[2]) || 1;
    const sdx = sunPos[0] / sunLen;
    const sdy = sunPos[1] / sunLen;
    const sdz = sunPos[2] / sunLen;
    if (this.skyDome && this.skyDome.uniforms) {
      const su = this.skyDome.uniforms;
      su.uTime.value = game.time || 0;
      su.uSunDir.value.set(sdx, sdy, sdz);
      su.uSunColor.value.setHex(sunHex);
      if (isBlood) {
        su.uTopColor.value.setHex(0x16050c);
        su.uHorizonColor.value.setHex(0x6b1525);
        su.uBottomColor.value.setHex(0x2b0a12);
        su.uStarIntensity.value = 0.75;
        su.uBloodFactor.value = 1.0;
      } else if (isNight) {
        su.uTopColor.value.setHex(0x030714);
        su.uHorizonColor.value.setHex(0x112244);
        su.uBottomColor.value.setHex(0x071022);
        su.uStarIntensity.value = 1.0;
        su.uBloodFactor.value = 0.0;
      } else if (isSunset) {
        su.uTopColor.value.setHex(0x243b6b);
        su.uHorizonColor.value.setHex(0xf28c4b);
        su.uBottomColor.value.setHex(0x66382b);
        su.uStarIntensity.value = 0.15;
        su.uBloodFactor.value = 0.0;
      } else {
        su.uTopColor.value.setHex(0x1e60b8);
        su.uHorizonColor.value.setHex(0x9fd3f5);
        su.uBottomColor.value.setHex(0x4b705b);
        su.uStarIntensity.value = 0.0;
        su.uBloodFactor.value = 0.0;
      }
    }
    if (this.waterFX && this.waterFX.uniforms) {
      const wu = this.waterFX.uniforms;
      wu.uTime.value = game.time || 0;
      wu.uSunDir.value.set(sdx, sdy, sdz);
      wu.uSunColor.value.setHex(sunHex);
      wu.uSkyColor.value.setHex(skyHex);
      wu.uFogColor.value.setHex(skyHex);
      wu.uFogDensity.value = fogDensity;
      wu.uRiverCenterZ.value = (RIVER_Y - game.cam.y) * WORLD_SCALE;
      const g0 = Array.isArray(game.warGalleys) ? game.warGalleys[0] : null;
      const g1 = Array.isArray(game.warGalleys) ? game.warGalleys[1] : null;
      if (g0) wu.uWake0.value.set(wrapDX(game.cam.x, g0.x) * WORLD_SCALE, 0, (g0.y - game.cam.y) * WORLD_SCALE);
      else wu.uWake0.value.set(9999, 0, 9999);
      if (g1) wu.uWake1.value.set(wrapDX(game.cam.x, g1.x) * WORLD_SCALE, 0, (g1.y - game.cam.y) * WORLD_SCALE);
      else wu.uWake1.value.set(9999, 0, 9999);
    }
    if (this.bloomPass) {
      this.bloomPass.strength = isBlood ? 0.85 : isNight ? 0.78 : isSunset ? 0.56 : 0.36;
      this.bloomPass.threshold = isNight || isBlood ? 0.62 : 0.80;
    }
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = isNight ? 0.32 : isBlood ? 0.42 : isSunset ? 0.58 : 0.74;
    }

    // Update dynamic fire / hearth / One Ring 3D PointLights
    const emitters = [];
    const camX = game.cam.x;
    const camY = game.cam.y;
    const pushEmitter = (wx, wy, wz, colorHex, intensity) => {
      const dx = wrapDX(camX, wx) * WORLD_SCALE;
      const dz = (wy - camY) * WORLD_SCALE;
      const d2 = dx * dx + dz * dz;
      if (d2 > 68 * 68) return;
      emitters.push({ x: dx, y: wz, z: dz, colorHex, intensity, d2 });
    };

    const nightBoost = isNight || isBlood ? 1.55 : isSunset ? 1.1 : 0.45;
    if (game.oneRing && game.oneRing.dropped) {
      pushEmitter(game.oneRing.x, game.oneRing.y, 1.4, 0xfacc15, 3.2 * nightBoost);
    }
    if (Array.isArray(game.fallingMeteors)) {
      for (const m of game.fallingMeteors) {
        const mx = m.x + (m.targetX - m.x) * m.progress;
        const my = m.y + (m.targetY - m.y) * m.progress;
        pushEmitter(mx, my, (1 - m.progress) * 18 + 2, 0xf97316, 6.0);
      }
    }
    const allU = [...(game.villagers || []), ...(game.enemies || [])];
    for (const u of allU) {
      if (!u || (u.hp ?? 0) <= 0) continue;
      if (u.hasOneRing) {
        pushEmitter(u.x, u.y, this.sampleGroundHeight(u.x, u.y) + 2.4, 0xfacc15, 3.4 * nightBoost);
      } else if (u.bender === 'fire' || u.bender === 'avatar') {
        pushEmitter(u.x, u.y, this.sampleGroundHeight(u.x, u.y) + 2.1, 0xf97316, 2.8 * nightBoost);
      }
    }
    if (Array.isArray(game.buildings)) {
      for (const b of game.buildings) {
        if (!b || b._collapsed) continue;
        if ((b._fireIntensity || 0) > 0.08) {
          const flick = 0.8 + Math.sin((game.time || 0) * 19 + b.x) * 0.25;
          pushEmitter(b.x, b.y, this.sampleGroundHeight(b.x, b.y) + 3.4, 0xff6b1a, 5.2 * (b._fireIntensity || 0.6) * flick);
        } else if (b.type === 'forge' || b.type === 'town_center' || b.type === 'shrine' || b.type === 'tower') {
          pushEmitter(b.x, b.y, this.sampleGroundHeight(b.x, b.y) + 2.6, 0xfb923c, 2.6 * nightBoost);
        }
      }
    }

    emitters.sort((a, b) => a.d2 - b.d2);
    const tSec = game.time || 0;
    for (let i = 0; i < this.pointLights.length; i++) {
      const pl = this.pointLights[i];
      if (i < emitters.length) {
        const em = emitters[i];
        const flicker = 1 + Math.sin(tSec * 11 + i * 2.1) * 0.1;
        pl.visible = true;
        pl.position.set(em.x, em.y, em.z);
        pl.color.setHex(em.colorHex);
        pl.intensity = em.intensity * flicker;
      } else {
        pl.visible = false;
        pl.intensity = 0;
      }
    }
  }

  _updateTerrain(game) {
    const stepWorld = (TERRAIN_SPAN / TERRAIN_SEG) / WORLD_SCALE;
    const snapX = Math.round(game.cam.x / stepWorld) * stepWorld;
    const snapY = Math.round(game.cam.y / stepWorld) * stepWorld;

    // Position mesh offset smoothly even between grid snaps
    this.terrainMesh.position.x = wrapDX(game.cam.x, snapX) * WORLD_SCALE;
    this.terrainMesh.position.z = (snapY - game.cam.y) * WORLD_SCALE;
    this.waterMesh.position.y = -0.32 + Math.sin((game.time || 0) * 2.4) * 0.04;

    if (snapX === this._terrainAnchorX && snapY === this._terrainAnchorY) return;
    this._terrainAnchorX = snapX;
    this._terrainAnchorY = snapY;

    const pos = this.terrainGeo.attributes.position;
    const col = this.terrainGeo.attributes.color;
    const count = pos.count;

    const biomeRGB = {
      forest: [0.16, 0.36, 0.17],
      grassland: [0.36, 0.50, 0.21],
      desert: [0.76, 0.60, 0.36],
      agriUrban: [0.54, 0.52, 0.24],
      iceTundra: [0.80, 0.85, 0.90],
    };

    for (let i = 0; i < count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = wrapX(snapX + lx / WORLD_SCALE);
      const wy = Math.max(1200, Math.min(WORLD_H - 120, snapY + lz / WORLD_SCALE));
      const h = this.sampleGroundHeight(wx, wy);
      pos.setY(i, h);

      const distR = Math.abs(wy - RIVER_Y);
      const terr = getEarthTerrainAt(wx, wy);
      let r, g, b;
      if (distR < 64 || (terr && terr.isOcean)) {
        // Sandy/pebble riverbed
        r = 0.28; g = 0.32; b = 0.26;
      } else if (h > 4.6) {
        // Snow-capped mountain peaks
        r = 0.92; g = 0.95; b = 0.98;
      } else if (h > 2.4) {
        // Rocky cliff & mountain granite
        r = 0.42; g = 0.41; b = 0.40;
      } else {
        const base = biomeRGB[terr?.type] || biomeRGB.grassland;
        const shade = 0.92 + Math.sin(wx * 0.008) * Math.cos(wy * 0.008) * 0.08;
        r = base[0] * shade;
        g = base[1] * shade;
        b = base[2] * shade;
      }
      col.setXYZ(i, r, g, b);
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
  }

  _cloneTemplateWithTint(templateKey, factionColor) {
    const THREE = this.THREE;
    const proto = this.templates.get(templateKey);
    let model;
    if (proto) {
      model = proto.clone(true);
      if (factionColor) {
        const fCol = new THREE.Color(factionColor);
        model.traverse((node) => {
          if (node.isMesh && node.material) {
            const mName = node.material.name || '';
            if (mName === 'FactionTunic' || mName === 'FactionCloak' || mName === 'FactionRoof') {
              node.material = node.material.clone();
              node.material.color.copy(fCol);
            }
          }
        });
      }
    } else {
      // Lightweight placeholder proxy until GLB finishes streaming
      model = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: factionColor || 0x4f7ad9, roughness: 0.6 });
      const body = new THREE.Mesh(this._sharedGeos.box, mat);
      body.scale.set(0.7, 1.5, 0.7);
      body.position.y = 0.75;
      body.castShadow = true;
      model.add(body);
    }
    return model;
  }

  _getOrCreateUnitEntry(u, isEnemy) {
    const existing = this.unitPool.get(u.id);
    const factionColor = u.isWraith
      ? '#312e81'
      : u.isShadowClone
      ? '#7c3aed'
      : isEnemy
      ? '#c93b2b'
      : u.hasOneRing
      ? '#eab308'
      : u.color || u.tribeColor || '#2e6fd9';
    const wantModel = u.isBoss
      ? getBossModelKey(u.name)
      : (u.isT101s || u.hasOneRing) && this.templates.has('arch_hero_t101s')
      ? 'arch_hero_t101s'
      : (u.fightingStyle === 'archery' || u.weaponType === 'bow' || u.isArcher) && this.templates.has('arch_archer')
      ? 'arch_archer'
      : u.bender === 'fire' && this.templates.has('arch_fire_bender')
      ? 'arch_fire_bender'
      : u.bender && this.templates.has('arch_mystic_bender')
      ? 'arch_mystic_bender'
      : 'warrior';

    const wantMount = u.isBoss
      ? null
      : u.mountType === 'drake' && this.templates.has('mount_drake')
      ? 'mount_drake'
      : u.mountType === 'warhorse' && this.templates.has('mount_warhorse')
      ? 'mount_warhorse'
      : u.mountType === 'mammoth' && this.templates.has('boss_mammoth')
      ? 'boss_mammoth'
      : null;

    if (existing && existing.modelKey === wantModel && existing.mountKey === wantMount && existing.factionColor === factionColor) {
      return existing;
    }
    if (existing && existing.root) {
      this.unitsGroup.remove(existing.root);
    }

    const THREE = this.THREE;
    const root = new THREE.Group();
    let mountModel = null;
    const mountJoints = {};
    if (wantMount) {
      mountModel = this._cloneTemplateWithTint(wantMount, factionColor);
      if (wantMount === 'boss_mammoth') mountModel.scale.setScalar(0.68);
      root.add(mountModel);
      for (const mjn of ['BodyRoot', 'NeckJoint', 'WingR', 'WingL', 'TailJoint', 'LegFR', 'LegFL', 'LegBR', 'LegBL', 'Trunk']) {
        const mf = mountModel.getObjectByName(mjn);
        if (mf) mountJoints[mjn] = mf;
      }
    }

    const model = this._cloneTemplateWithTint(wantModel, factionColor);
    if (wantMount) {
      model.position.y = wantMount === 'boss_mammoth' ? 1.55 : (wantMount === 'mount_drake' ? 1.42 : 1.28);
    }
    root.add(model);

    // Selection ring & Ring-Bearer / Bender aura ring
    const selMat = this._getSharedMat('selRing', () => new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide }));
    const selRing = new THREE.Mesh(this._sharedGeos.selRing, selMat);
    selRing.position.y = 0.08;
    selRing.visible = false;
    root.add(selRing);

    const auraMat = new THREE.MeshBasicMaterial({
      color: u.hasOneRing ? 0xfacc15 : 0x38bdf8,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    const auraRing = new THREE.Mesh(this._sharedGeos.auraRing, auraMat);
    auraRing.position.y = 0.12;
    auraRing.visible = false;
    root.add(auraRing);

    // 3D Crescent Combat Slash Arc + Glowing Sword-Trail Ribbon attached to fighter
    const slashColor = u.hasOneRing ? 0xf43f5e : (u.bender === 'fire' ? 0xf97316 : (u.bender === 'water' ? 0x38bdf8 : 0xfde047));
    const slashMat = new THREE.MeshBasicMaterial({
      color: slashColor,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const slashArc = new THREE.Mesh(this._sharedGeos.slashArc, slashMat);
    slashArc.position.set(0, 1.15, -0.35);
    slashArc.visible = false;
    root.add(slashArc);

    const trailCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const trailCore = new THREE.Mesh(this._sharedGeos.slashArc, trailCoreMat);
    trailCore.position.set(0, 1.24, -0.42);
    trailCore.scale.set(0.84, 0.84, 0.84);
    trailCore.visible = false;
    root.add(trailCore);

    // 3D Floating Billboard HP Bar (shown for Hero t101s, World Bosses, Selected & Damaged units)
    const hpGroup = new THREE.Group();
    hpGroup.position.set(0, u.isBoss ? 4.4 : (wantMount ? 3.9 : 2.75), 0);
    const hpBgMat = this._getSharedMat('hpBg', () => new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
    const hpBg = new THREE.Mesh(this._sharedGeos.box, hpBgMat);
    const barW = u.isBoss ? 2.8 : 1.35;
    hpBg.scale.set(barW, 0.18, 0.05);
    hpGroup.add(hpBg);
    const hpFillMat = new THREE.MeshBasicMaterial({
      color: isEnemy ? 0xef4444 : (u.hasOneRing ? 0xfacc15 : 0x22c55e),
      side: THREE.DoubleSide,
    });
    const hpFill = new THREE.Mesh(this._sharedGeos.box, hpFillMat);
    hpFill.scale.set(barW * 0.94, 0.12, 0.07);
    hpGroup.add(hpFill);
    hpGroup.visible = false;
    root.add(hpGroup);

    // Cache articulated joint references for 60fps 3D combat animation
    const joints = {};
    for (const jName of ['RootPelvis', 'Torso', 'HeadJoint', 'ShoulderR', 'SwordJoint', 'ShoulderL', 'HipR', 'HipL', 'CapeJoint', 'Head', 'Trunk', 'ArmR', 'ArmL', 'WingR', 'WingL']) {
      const found = model.getObjectByName(jName);
      if (found) joints[jName] = found;
    }

    // Optional Three.js AnimationMixer driven by embedded Blender glTF AnimationClips!
    let mixer = null;
    const actions = {};
    const clips = this.clipBank.get(wantModel);
    if (clips && clips.length > 0 && typeof THREE.AnimationMixer === 'function') {
      mixer = new THREE.AnimationMixer(model);
      for (const clip of clips) {
        const act = mixer.clipAction(clip);
        actions[clip.name] = act;
      }
      const def = actions.Idle || actions.Walk || Object.values(actions)[0];
      if (def) def.play();
    }

    this.unitsGroup.add(root);
    const entry = { root, model, mountModel, mountJoints, joints, mixer, actions, activeClip: 'Idle', selRing, auraRing, auraMat, slashArc, slashMat, trailCore, trailCoreMat, hpGroup, hpFill, hpBarW: barW * 0.94, modelKey: wantModel, mountKey: wantMount, factionColor, seen: true };
    this.unitPool.set(u.id, entry);
    return entry;
  }

  _animateUnit3D(entry, u, game, tSec, frameDt = 0.016) {
    const j = entry.joints;
    const speed = Math.hypot(u.vx || 0, u.vy || 0);
    const idSeed = (u.id || 0) * 0.73;

    // Step embedded Blender glTF AnimationMixer clips (Idle / Walk / Attack) when present
    if (entry.mixer && entry.actions) {
      const wantClip = (u.swingAnim || 0) > 0.06 && entry.actions.Attack
        ? 'Attack'
        : speed > 5 && entry.actions.Walk
        ? 'Walk'
        : entry.actions.Idle
        ? 'Idle'
        : entry.activeClip;
      if (wantClip !== entry.activeClip && entry.actions[wantClip]) {
        if (entry.actions[entry.activeClip]) entry.actions[entry.activeClip].fadeOut?.(0.14);
        entry.actions[wantClip].reset?.().fadeIn?.(0.14).play?.();
        entry.activeClip = wantClip;
      }
      entry.mixer.update(frameDt);
    }

    if (u.isBoss) {
      const phase = tSec * 3.5 + idSeed;
      const s = Math.sin(phase);
      if (j.WingR && j.WingL) {
        j.WingR.rotation.z = s * 0.62;
        j.WingL.rotation.z = -s * 0.62;
      }
      if (j.ArmR && j.ArmL) {
        j.ArmR.rotation.x = 0.4 + s * 0.85;
        j.ArmL.rotation.x = 0.4 - s * 0.65;
      }
      if (j.Trunk) j.Trunk.rotation.x = -0.25 + s * 0.45;
      if (entry.slashArc) {
        entry.slashArc.visible = (u.swingAnim || 0) > 0.08;
        if (entry.slashArc.visible) {
          entry.slashArc.scale.setScalar(2.6);
          entry.slashArc.rotation.y = (0.45 - u.swingAnim) * 6.5;
        }
      }
      return;
    }

    // Humanoid Warrior / Bender live 3D fighting choreography
    const bpm = Math.max(48, Math.min(180, u.heartRate || 72));
    const breath = Math.sin(tSec * (bpm / 60) * Math.PI * 2 + idSeed);

    // Base neutral athletic pose
    if (j.RootPelvis) {
      j.RootPelvis.position.y = 0.86 + breath * 0.025;
      j.RootPelvis.rotation.set(0, 0, 0);
    }
    if (j.Torso) j.Torso.rotation.set(0.06, 0, 0);
    if (j.HipR) j.HipR.rotation.set(0, 0, 0);
    if (j.HipL) j.HipL.rotation.set(0, 0, 0);
    if (j.ShoulderR) j.ShoulderR.rotation.set(0.35, 0, -0.15);
    if (j.ShoulderL) j.ShoulderL.rotation.set(0.42, 0, 0.18);
    if (j.SwordJoint) j.SwordJoint.rotation.set(0, 0, 0);
    if (j.CapeJoint) j.CapeJoint.rotation.set(0.2 + Math.min(0.9, speed * 0.008) + Math.sin(tSec * 6 + idSeed) * 0.12, 0, 0);

    if ((u.dodgeAnim || 0) > 0.04) {
      // Acrobatic 3D combat roll
      const rollP = (0.35 - u.dodgeAnim) / 0.35;
      if (j.RootPelvis) {
        j.RootPelvis.position.y = 0.68 + Math.sin(rollP * Math.PI) * 0.45;
        j.RootPelvis.rotation.x = -rollP * Math.PI * 2;
      }
    } else if ((u.blockAnim || 0) > 0.04) {
      // Braced 3D shield wall crouch
      if (j.RootPelvis) j.RootPelvis.position.y = 0.72;
      if (j.Torso) j.Torso.rotation.set(0.26, -0.42, 0);
      if (j.ShoulderL) j.ShoulderL.rotation.set(1.25, 0.55, -0.45);
    } else if ((u.swingAnim || 0) > 0.05) {
      // 3-Phase Hades 3D Sword Slash (Windup -> Explosive Cleave -> Follow-Through)
      const prog = 1 - Math.max(0, Math.min(1, u.swingAnim / 0.48));
      if (prog < 0.28) {
        const p = prog / 0.28;
        if (j.Torso) j.Torso.rotation.set(-0.22 * p, -0.85 * p, 0);
        if (j.ShoulderR) j.ShoulderR.rotation.set(2.35 * p, 0, -0.55 * p);
      } else if (prog < 0.68) {
        const p = (prog - 0.28) / 0.40;
        if (j.Torso) j.Torso.rotation.set(0.42, -0.85 + p * 1.95, 0);
        if (j.ShoulderR) j.ShoulderR.rotation.set(1.65 - p * 0.85, p * 1.1, 0.65 * p);
        if (j.SwordJoint) j.SwordJoint.rotation.set(-0.45, p * 0.7, 0);
      } else {
        const p = (prog - 0.68) / 0.32;
        if (j.Torso) j.Torso.rotation.set(0.42 * (1 - p), 1.1 * (1 - p), 0);
        if (j.ShoulderR) j.ShoulderR.rotation.set(0.8 * (1 - p) + 0.35 * p, 1.1 * (1 - p), 0);
      }
    } else if (speed > 4) {
      // Energetic 3D combat march/sprint stride
      const stride = Math.sin(tSec * (u.lightningSpeed ? 16 : 10.5) + idSeed);
      if (j.RootPelvis) j.RootPelvis.position.y = 0.84 + Math.abs(Math.cos(tSec * 10.5 + idSeed)) * 0.08;
      if (j.Torso) j.Torso.rotation.set(0.24, -stride * 0.18, 0);
      if (j.HipR) j.HipR.rotation.x = stride * 0.68;
      if (j.HipL) j.HipL.rotation.x = -stride * 0.68;
      if (j.ShoulderR) j.ShoulderR.rotation.x = 0.35 - stride * 0.58;
      if (j.ShoulderL) j.ShoulderL.rotation.x = 0.35 + stride * 0.58;
    }

    // 3D Glowing Slash Crescent + Layered Sword-Trail Ribbon
    const showSlash = (u.swingAnim || 0) > 0.10 && (u.swingAnim || 0) < 0.42;
    entry.slashArc.visible = showSlash;
    if (entry.trailCore) entry.trailCore.visible = showSlash;
    if (showSlash) {
      const p = 1 - u.swingAnim / 0.48;
      const comboTilt = (u.comboStep || 0) === 1 ? -0.32 : ((u.comboStep || 0) === 2 ? 0.38 : 0.08);
      entry.slashArc.rotation.set(comboTilt, -1.35 + p * 3.1, 0);
      entry.slashArc.scale.setScalar((u.hasOneRing ? 1.65 : 1.24) * (u.comboStep === 2 ? 1.2 : 1.0));
      entry.slashMat.opacity = Math.max(0.15, Math.min(0.92, u.swingAnim * 2.7));
      if (entry.trailCore) {
        entry.trailCore.rotation.set(comboTilt * 0.9, -1.55 + p * 3.25, 0);
        entry.trailCore.scale.setScalar((u.hasOneRing ? 1.38 : 1.04) * (u.comboStep === 2 ? 1.18 : 1.0));
        entry.trailCoreMat.opacity = Math.max(0.18, Math.min(0.95, u.swingAnim * 2.9));
      }
    }

    // 3D Knockback Launch Tumble Rotation when knocked airborne
    if (entry.model) {
      entry.model.rotation.x = (u.z || 0) > 2 ? (u._tumbleAngle || 0) : 0;
    }

    // 3D Heroic Mount Animation (Warhorse gallop / Sky-Drake wingbeats)
    if (entry.mountJoints) {
      const mj = entry.mountJoints;
      const gallopRate = speed > 6 ? 12.0 : 3.2;
      const gp = tSec * gallopRate + idSeed;
      const gs = Math.sin(gp);
      if (mj.WingR && mj.WingL) {
        mj.WingR.rotation.z = -gs * 0.65;
        mj.WingL.rotation.z = gs * 0.65;
      }
      if (mj.LegFR) mj.LegFR.rotation.x = gs * (speed > 6 ? 0.72 : 0.12);
      if (mj.LegFL) mj.LegFL.rotation.x = Math.sin(gp + 0.7) * (speed > 6 ? 0.72 : 0.12);
      if (mj.LegBR) mj.LegBR.rotation.x = -gs * (speed > 6 ? 0.68 : 0.12);
      if (mj.LegBL) mj.LegBL.rotation.x = -Math.sin(gp + 0.7) * (speed > 6 ? 0.68 : 0.12);
      if (mj.TailJoint) mj.TailJoint.rotation.y = Math.cos(gp * 0.7) * 0.35;
    }
  }

  _syncUnits(game, tSec) {
    for (const entry of this.unitPool.values()) entry.seen = false;

    const camX = game.cam.x;
    const camY = game.cam.y;
    const selectedSet = new Set(game.selectedIds || []);
    const pools = [
      [game.villagers || [], false],
      [game.enemies || [], true],
    ];

    for (const [list, isEnemy] of pools) {
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        if (!u || (u.hp ?? 0) <= 0) continue;
        const dxW = wrapDX(camX, u.x);
        const dyW = u.y - camY;
        if (Math.abs(dxW) > 1050 || Math.abs(dyW) > 1050) continue;

        const entry = this._getOrCreateUnitEntry(u, isEnemy);
        entry.seen = true;

        const gx = dxW * WORLD_SCALE;
        const gz = dyW * WORLD_SCALE;
        const groundY = this.sampleGroundHeight(u.x, u.y);
        const hoverY = (u.z || 0) * WORLD_SCALE + (u.skySoar || u.bender === 'air' ? 1.5 + Math.sin(tSec * 4 + (u.id || 0)) * 0.25 : 0);

        entry.root.position.set(gx, groundY + hoverY, gz);

        // Compute smooth heading in Y-up glTF space (model forward = -Z)
        const vx = Math.abs(u.vx || 0) > 2 ? u.vx : (u.facing || 1) * 10;
        const vy = Math.abs(u.vy || 0) > 2 ? u.vy : 4;
        const targetRotY = Math.atan2(-vx, -vy);
        entry.root.rotation.y = targetRotY;

        const baseSc = u.isBoss ? 1.65 : (u.hasOneRing ? 1.38 : 1.12) * (u.childScale || 1.0);
        const sqX = u._squashX ?? 1.0;
        const sqY = u._squashY ?? 1.0;
        entry.root.scale.set(baseSc * sqX, baseSc * sqY, baseSc * sqX);

        entry.selRing.visible = selectedSet.has(u.id);
        const isHitFlash = (u.hitFlash || 0) > 0.02;
        const hasAura = Boolean(u.hasOneRing || u.bender || u.controlledByRing || isHitFlash);
        entry.auraRing.visible = hasAura;
        if (hasAura) {
          const aCol = isHitFlash
            ? 0xffffff
            : u.hasOneRing
            ? 0xfacc15
            : u.controlledByRing
            ? 0xf43f5e
            : u.bender === 'fire'
            ? 0xf97316
            : u.bender === 'water'
            ? 0x38bdf8
            : u.bender === 'earth'
            ? 0xa3e635
            : 0xe2e8f0;
          entry.auraMat.color.setHex(aCol);
          entry.auraRing.rotation.z = tSec * 2.2;
        }
        // Update 3D Floating Billboard HP Bar
        if (entry.hpGroup && entry.hpFill) {
          const maxHp = Math.max(1, u.maxHp || 100);
          const ratio = Math.max(0, Math.min(1, (u.hp ?? maxHp) / maxHp));
          const showHp = ratio < 0.99 || u.isBoss || u.hasOneRing || selectedSet.has(u.id);
          entry.hpGroup.visible = showHp;
          if (showHp) {
            entry.hpGroup.rotation.y = this.yaw - targetRotY;
            const fw = Math.max(0.04, entry.hpBarW * ratio);
            entry.hpFill.scale.x = fw;
            entry.hpFill.position.x = -(entry.hpBarW - fw) * 0.5;
          }
        }

        this._animateUnit3D(entry, u, game, tSec, this._frameDt || 0.016);
      }
    }

    // Cull units outside view range or dead
    for (const [id, entry] of this.unitPool.entries()) {
      if (!entry.seen) {
        this.unitsGroup.remove(entry.root);
        this.unitPool.delete(id);
      }
    }
  }

  _syncBuildings(game, tSec) {
    for (const entry of this.buildingPool.values()) entry.seen = false;
    const camX = game.cam.x;
    const camY = game.cam.y;

    if (Array.isArray(game.buildings)) {
      for (let i = 0; i < game.buildings.length; i++) {
        const b = game.buildings[i];
        if (!b || b._collapsed) continue;
        const dxW = wrapDX(camX, b.x);
        const dyW = b.y - camY;
        if (Math.abs(dxW) > 1150 || Math.abs(dyW) > 1150) continue;

        const key = b.id ?? `b_${i}`;
        const modelKey = BLDG_MODEL_ALIAS[b.type] || 'bldg_hut';
        const isEnemyOwner = b.owner === 'enemy' || (typeof b.owner === 'number' && b.owner !== 0);
        const factionColor = b.customColor || b.color || (isEnemyOwner ? '#c93b2b' : '#2e6fd9');

        let entry = this.buildingPool.get(key);
        if (!entry || entry.modelKey !== modelKey) {
          if (entry && entry.root) this.buildingsGroup.remove(entry.root);
          const root = this._cloneTemplateWithTint(modelKey, factionColor);
          this.buildingsGroup.add(root);
          entry = { root, modelKey, seen: true };
          this.buildingPool.set(key, entry);
        }
        entry.seen = true;

        const shakeAmp = Math.min(1, (b._hitShake || 0) * 2.2);
        const sx = shakeAmp > 0.01 ? Math.sin(tSec * 58) * 0.25 * shakeAmp : 0;
        const prog = Math.max(0.18, Math.min(1, b.constructionProgress ?? b.progress ?? 1));
        const sc = ((b.radius || 32) / 28) * 1.55;
        const gy = this.sampleGroundHeight(b.x, b.y);

        entry.root.position.set(dxW * WORLD_SCALE + sx, gy, dyW * WORLD_SCALE);
        entry.root.scale.set(sc, sc * prog, sc);
        entry.root.rotation.z = b._leanAngle || 0;
      }
    }

    for (const [id, entry] of this.buildingPool.entries()) {
      if (!entry.seen) {
        this.buildingsGroup.remove(entry.root);
        this.buildingPool.delete(id);
      }
    }
  }

  _syncPropsAndShips(game, tSec) {
    const camX = game.cam.x;
    const camY = game.cam.y;

    // 1. Trees (spring-damper reactive!) & Ore nodes
    for (const entry of this.propPool.values()) entry.seen = false;
    if (Array.isArray(game.resourcesNodes)) {
      for (let i = 0; i < game.resourcesNodes.length; i++) {
        const n = game.resourcesNodes[i];
        if (!n) continue;
        const dxW = wrapDX(camX, n.x);
        const dyW = n.y - camY;
        if (Math.abs(dxW) > 1000 || Math.abs(dyW) > 1000) continue;

        const isTree = n.type === 'tree' || n.type === 'wood' || n.kind === 'tree';
        const modelKey = isTree
          ? ((n.id || Math.round(n.x)) % 3 === 0 ? 'prop_tree_pine' : 'prop_tree_oak')
          : (n.type === 'gold' ? 'prop_ore_gold' : 'prop_ore_stone');
        const key = n.id ?? `n_${i}`;
        let entry = this.propPool.get(key);
        if (!entry || entry.modelKey !== modelKey) {
          if (entry && entry.root) this.propsGroup.remove(entry.root);
          const root = this._cloneTemplateWithTint(modelKey, null);
          this.propsGroup.add(root);
          entry = { root, modelKey, seen: true };
          this.propPool.set(key, entry);
        }
        entry.seen = true;

        const gy = this.sampleGroundHeight(n.x, n.y);
        entry.root.position.set(dxW * WORLD_SCALE, gy, dyW * WORLD_SCALE);
        const sc = isTree ? 1.55 : 1.25;
        entry.root.scale.setScalar(sc);
        if (isTree) {
          const sway = (n._springAngle || 0) + Math.sin(tSec * 2.0 + n.x * 0.04) * 0.04;
          entry.root.rotation.z = -sway;
        }
      }
    }
    for (const [id, entry] of this.propPool.entries()) {
      if (!entry.seen) {
        this.propsGroup.remove(entry.root);
        this.propPool.delete(id);
      }
    }

    // 2. Naval War Galleys
    for (const entry of this.galleyPool.values()) entry.seen = false;
    if (Array.isArray(game.warGalleys)) {
      for (let i = 0; i < game.warGalleys.length; i++) {
        const g = game.warGalleys[i];
        const dxW = wrapDX(camX, g.x);
        const dyW = g.y - camY;
        if (Math.abs(dxW) > 1100 || Math.abs(dyW) > 1100) continue;
        const key = g.id ?? `g_${i}`;
        let entry = this.galleyPool.get(key);
        if (!entry) {
          const root = this._cloneTemplateWithTint('prop_war_galley', null);
          this.propsGroup.add(root);
          entry = { root, seen: true };
          this.galleyPool.set(key, entry);
        }
        entry.seen = true;
        const dir = (g.vx || 0) < 0 ? -1 : 1;
        entry.root.position.set(dxW * WORLD_SCALE, -0.25 + Math.sin(tSec * 3.5 + i) * 0.12, dyW * WORLD_SCALE);
        entry.root.rotation.y = dir >= 0 ? 0 : Math.PI;
        entry.root.rotation.z = Math.sin(tSec * 2.6 + i) * 0.05;
        entry.root.scale.setScalar(1.9);
      }
    }
    for (const [id, entry] of this.galleyPool.entries()) {
      if (!entry.seen) {
        this.propsGroup.remove(entry.root);
        this.galleyPool.delete(id);
      }
    }

    // 3. Siege Engines (Trebuchets & Battering Rams)
    for (const entry of this.siegePool.values()) entry.seen = false;
    if (Array.isArray(game.siegeEngines)) {
      for (let i = 0; i < game.siegeEngines.length; i++) {
        const s = game.siegeEngines[i];
        const dxW = wrapDX(camX, s.x);
        const dyW = s.y - camY;
        if (Math.abs(dxW) > 1100 || Math.abs(dyW) > 1100) continue;
        const isRam = /ram|mammoth/i.test(String(s.name || s.type || ''));
        const modelKey = isRam ? 'prop_battering_ram' : 'prop_trebuchet';
        const key = s.id ?? `s_${i}`;
        let entry = this.siegePool.get(key);
        if (!entry || entry.modelKey !== modelKey) {
          if (entry && entry.root) this.propsGroup.remove(entry.root);
          const root = this._cloneTemplateWithTint(modelKey, null);
          this.propsGroup.add(root);
          entry = { root, modelKey, seen: true };
          this.siegePool.set(key, entry);
        }
        entry.seen = true;
        const gy = this.sampleGroundHeight(s.x, s.y);
        entry.root.position.set(dxW * WORLD_SCALE, gy, dyW * WORLD_SCALE);
        entry.root.rotation.y = (s.vx || 0) < -0.05 ? Math.PI : 0;
        entry.root.scale.setScalar(1.45);
      }
    }
    for (const [id, entry] of this.siegePool.entries()) {
      if (!entry.seen) {
        this.propsGroup.remove(entry.root);
        this.siegePool.delete(id);
      }
    }

    // 4. 3D Stone & Timber Bridges across RIVER_Y
    const THREE = this.THREE;
    let usedBridges = 0;
    if (Array.isArray(game.stoneBridges)) {
      for (const br of game.stoneBridges) {
        const dxW = wrapDX(camX, br.x);
        const dyW = RIVER_Y - camY;
        if (Math.abs(dxW) > 1100 || Math.abs(dyW) > 1100) continue;
        let bGrp = this.bridgePool[usedBridges];
        if (!bGrp) {
          bGrp = new THREE.Group();
          const deckMat = this._getSharedMat('bridgeDeck', () => new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.82 }));
          const stoneMat = this._getSharedMat('bridgeStone', () => new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }));
          const deck = new THREE.Mesh(this._sharedGeos.box, deckMat);
          deck.scale.set(6.8, 0.35, 11.2);
          deck.position.y = 0.25;
          deck.receiveShadow = true;
          deck.castShadow = true;
          bGrp.add(deck);
          for (const side of [-3.3, 3.3]) {
            const rail = new THREE.Mesh(this._sharedGeos.box, stoneMat);
            rail.scale.set(0.35, 0.9, 11.2);
            rail.position.set(side, 0.72, 0);
            rail.castShadow = true;
            bGrp.add(rail);
          }
          this.bridgesGroup.add(bGrp);
          this.bridgePool.push(bGrp);
        }
        bGrp.visible = true;
        bGrp.position.set(dxW * WORLD_SCALE, 0.0, dyW * WORLD_SCALE);
        usedBridges++;
      }
    }
    for (let i = usedBridges; i < this.bridgePool.length; i++) {
      this.bridgePool[i].visible = false;
    }
  }

  _acquireVfxMesh(geo, colorHex, emissiveHex = 0x000000, opacity = 1.0) {
    const THREE = this.THREE;
    let mesh = this.vfxMeshPool[this.vfxUsed];
    if (!mesh) {
      const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, transparent: true, opacity });
      mesh = new THREE.Mesh(geo, mat);
      this.vfxGroup.add(mesh);
      this.vfxMeshPool.push(mesh);
    }
    mesh.geometry = geo;
    mesh.material.color.setHex(colorHex);
    if (mesh.material.emissive && mesh.material.emissive.setHex) {
      mesh.material.emissive.setHex(emissiveHex);
      mesh.material.emissiveIntensity = emissiveHex ? 1.6 : 0;
    }
    mesh.material.opacity = opacity;
    mesh.material.transparent = opacity < 0.99;
    mesh.visible = true;
    mesh.rotation.set(0, 0, 0);
    this.vfxUsed++;
    return mesh;
  }

  _syncVFX3D(game, tSec) {
    this.vfxUsed = 0;
    const camX = game.cam.x;
    const camY = game.cam.y;
    const pe = game._physicsEngine;
    const wo = game._worldOrder;

    // 1. Parabolic 3D Arrows
    if (Array.isArray(game.projectiles)) {
      for (const p of game.projectiles) {
        const dxW = wrapDX(camX, p.x);
        const dyW = p.y - camY;
        if (Math.abs(dxW) > 1050 || Math.abs(dyW) > 1050) continue;
        const m = this._acquireVfxMesh(
          this._sharedGeos.arrow,
          p.arrowKind === 'phoenix' ? 0xf97316 : 0xfef08a,
          p.arrowKind === 'phoenix' ? 0xf97316 : 0xfde047
        );
        const gy = this.sampleGroundHeight(p.x, p.y);
        m.position.set(dxW * WORLD_SCALE, gy + Math.max(0.3, (p.z || 10) * WORLD_SCALE), dyW * WORLD_SCALE);
        m.scale.set(1, 1, 1);
        m.rotation.y = Math.atan2(p.vx || 1, p.vy || 0);
      }
    }

    // 2. Falling Blazing Meteors
    if (Array.isArray(game.fallingMeteors)) {
      for (const met of game.fallingMeteors) {
        const mx = met.x + (met.targetX - met.x) * met.progress;
        const my = met.y + (met.targetY - met.y) * met.progress;
        const dxW = wrapDX(camX, mx);
        const dyW = my - camY;
        const m = this._acquireVfxMesh(this._sharedGeos.sphere, 0xf97316, 0xff4500);
        m.position.set(dxW * WORLD_SCALE, (1 - met.progress) * 26 + 1.2, dyW * WORLD_SCALE);
        m.scale.setScalar(3.2);
      }
    }

    // 3. Expanding Combat / Shockwave Rings
    if (Array.isArray(game.parryRings)) {
      for (const r of game.parryRings) {
        const dxW = wrapDX(camX, r.x);
        const dyW = r.y - camY;
        if (Math.abs(dxW) > 1050 || Math.abs(dyW) > 1050) continue;
        const rad = (r.radius + (r.maxRadius - r.radius) * Math.max(0, 1 - r.life)) * WORLD_SCALE;
        const col = r.color === '#f43f5e' ? 0xf43f5e : (r.color === '#38bdf8' ? 0x38bdf8 : 0xfacc15);
        const m = this._acquireVfxMesh(this._sharedGeos.vortexRing, col, col, Math.max(0.15, Math.min(0.9, r.life)));
        m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(r.x, r.y) + 0.35, dyW * WORLD_SCALE);
        m.scale.set(rad, rad, 1);
      }
    }

    // 4. Dropped One Ring Glowing Torus
    if (game.oneRing && game.oneRing.dropped) {
      const dxW = wrapDX(camX, game.oneRing.x);
      const dyW = game.oneRing.y - camY;
      if (Math.abs(dxW) < 1100 && Math.abs(dyW) < 1100) {
        const m = this._acquireVfxMesh(this._sharedGeos.vortexRing, 0xfacc15, 0xf59e0b);
        m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(game.oneRing.x, game.oneRing.y) + 1.1 + Math.sin(tSec * 4) * 0.25, dyW * WORLD_SCALE);
        m.scale.setScalar(0.85);
        m.rotation.set(tSec * 2.4, tSec * 1.8, 0);
      }
    }

    // 5. Physics Engine 3D Elemental VFX (Earth Boulders, Air Vortices, Smoke/Steam, Ice Shards, Rock Chips)
    if (pe) {
      for (const eb of pe.earthBoulders || []) {
        const dxW = wrapDX(camX, eb.x);
        const dyW = eb.y - camY;
        if (Math.abs(dxW) > 1050 || Math.abs(dyW) > 1050) continue;
        const m = this._acquireVfxMesh(this._sharedGeos.sphere, 0x78716c);
        m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(eb.x, eb.y) + eb.z * WORLD_SCALE, dyW * WORLD_SCALE);
        m.scale.setScalar(Math.max(0.6, (eb.radius || 9) * WORLD_SCALE * 1.8));
        m.rotation.set(eb.rot, eb.rot * 0.7, 0);
      }
      for (const av of pe.airVortices || []) {
        const dxW = wrapDX(camX, av.x);
        const dyW = av.y - camY;
        if (Math.abs(dxW) > 1050 || Math.abs(dyW) > 1050) continue;
        for (let ring = 0; ring < 2; ring++) {
          const m = this._acquireVfxMesh(this._sharedGeos.vortexRing, 0xe2e8f0, 0x94a3b8, 0.52);
          m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(av.x, av.y) + 0.7 + ring * 1.1, dyW * WORLD_SCALE);
          m.scale.setScalar(2.4 + ring * 1.3);
          m.rotation.z = tSec * 7 + ring;
        }
      }
      for (const sm of pe.smokePuffs || []) {
        if (this.vfxUsed >= 140) break;
        const dxW = wrapDX(camX, sm.x);
        const dyW = sm.y - camY;
        if (Math.abs(dxW) > 950 || Math.abs(dyW) > 950) continue;
        const m = this._acquireVfxMesh(
          this._sharedGeos.sphere,
          sm.isSteam ? 0xf1f5f9 : 0x44403c,
          0x000000,
          Math.max(0.1, (sm.life / sm.maxLife) * 0.55)
        );
        m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(sm.x, sm.y) + (sm.z || 8) * WORLD_SCALE, dyW * WORLD_SCALE);
        m.scale.setScalar(Math.max(0.5, (sm.radius || 8) * WORLD_SCALE * 1.5));
      }
      // 3D Low-Friction Ice Patches & Scorch Craters
      for (const dec of pe.groundDecals || []) {
        if (this.vfxUsed >= 165) break;
        if (dec.type !== 'ice' && dec.type !== 'scorch') continue;
        const dxW = wrapDX(camX, dec.x);
        const dyW = dec.y - camY;
        if (Math.abs(dxW) > 950 || Math.abs(dyW) > 950) continue;
        const isIce = dec.type === 'ice';
        const m = this._acquireVfxMesh(
          this._sharedGeos.box,
          isIce ? 0xbae6fd : 0x1c1917,
          isIce ? 0x38bdf8 : 0x000000,
          Math.max(0.15, Math.min(0.68, dec.life / 4))
        );
        const rad3 = Math.max(1.2, (dec.radius || 24) * WORLD_SCALE * 2.0);
        m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(dec.x, dec.y) + 0.08, dyW * WORLD_SCALE);
        m.scale.set(rad3, 0.08, rad3);
      }
      // 3D Dash/Finisher Afterimage Silhouettes
      for (const gh of pe.afterimageGhosts || []) {
        if (this.vfxUsed >= 175) break;
        const dxW = wrapDX(camX, gh.x);
        const dyW = gh.y - camY;
        if (Math.abs(dxW) > 950 || Math.abs(dyW) > 950) continue;
        const colHex = gh.color === '#facc15' ? 0xfacc15 : (gh.color === '#fb923c' ? 0xfb923c : (gh.color === '#38bdf8' ? 0x38bdf8 : 0xe2e8f0));
        const m = this._acquireVfxMesh(this._sharedGeos.box, colHex, colHex, Math.max(0.1, (gh.life / gh.maxLife) * 0.45));
        m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(gh.x, gh.y) + (gh.z || 0) * WORLD_SCALE + 1.0, dyW * WORLD_SCALE);
        m.scale.set(0.65, 1.65, 0.55);
      }
      // 3D Heavy Elemental Bursts (Earth Pillar, Tsunami Crest, Shield Shatter)
      for (const bv of pe.blenderVfxBursts || []) {
        if (this.vfxUsed >= 185) break;
        const dxW = wrapDX(camX, bv.x);
        const dyW = bv.y - camY;
        if (Math.abs(dxW) > 1000 || Math.abs(dyW) > 1000) continue;
        const prog = Math.max(0, Math.min(1, 1 - bv.life / bv.maxLife));
        const gy = this.sampleGroundHeight(bv.x, bv.y);
        if (bv.key === 'earth_pillar') {
          const rise = Math.sin(prog * Math.PI);
          const m = this._acquireVfxMesh(this._sharedGeos.box, 0x78716c, 0x000000, 0.92);
          m.position.set(dxW * WORLD_SCALE, gy + rise * 2.2, dyW * WORLD_SCALE);
          m.scale.set(1.5, Math.max(0.2, rise * 4.4), 1.5);
        } else if (bv.key === 'tsunami_wave') {
          const arch = Math.sin(prog * Math.PI);
          const m = this._acquireVfxMesh(this._sharedGeos.sphere, 0x0284c7, 0x38bdf8, Math.max(0.2, arch * 0.85));
          m.position.set(dxW * WORLD_SCALE, gy + arch * 1.8, dyW * WORLD_SCALE);
          m.scale.set(3.2 + prog * 2.0, Math.max(0.3, arch * 3.0), 1.8);
        } else {
          const m = this._acquireVfxMesh(this._sharedGeos.vortexRing, 0xfef08a, 0xfacc15, Math.max(0.15, 1 - prog));
          m.position.set(dxW * WORLD_SCALE, gy + 1.2, dyW * WORLD_SCALE);
          m.scale.setScalar(1.2 + prog * 3.4);
        }
      }
    }

    // 6. Multi-Piece 3D Building Collapse Debris
    if (wo && Array.isArray(wo.collapseDebris)) {
      for (const deb of wo.collapseDebris) {
        if (this.vfxUsed >= 170) break;
        const dxW = wrapDX(camX, deb.x);
        const dyW = deb.y - camY;
        if (Math.abs(dxW) > 1000 || Math.abs(dyW) > 1000) continue;
        const col = deb.kind === 'ember' ? 0xf97316 : (deb.kind === 'timber' ? 0x78350f : 0x78716c);
        const m = this._acquireVfxMesh(this._sharedGeos.box, col, deb.kind === 'ember' ? 0xf97316 : 0x000000);
        m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(deb.x, deb.y) + Math.max(0.2, (deb.z || 0) * WORLD_SCALE), dyW * WORLD_SCALE);
        m.scale.set(Math.max(0.35, deb.w * WORLD_SCALE), Math.max(0.28, deb.h * WORLD_SCALE), Math.max(0.35, deb.h * WORLD_SCALE));
        m.rotation.set(deb.rot, deb.rot * 0.8, deb.rot * 0.5);
      }
    }

    // 7. Fallen Ragdoll Bodies
    if (Array.isArray(game.dyingUnits)) {
      for (const d of game.dyingUnits) {
        if (this.vfxUsed >= 190) break;
        const dxW = wrapDX(camX, d.x);
        const dyW = d.y - camY;
        if (Math.abs(dxW) > 1000 || Math.abs(dyW) > 1000) continue;
        const m = this._acquireVfxMesh(
          this._sharedGeos.box,
          d.isEnemy ? 0x991b1b : 0x0f766e,
          0x000000,
          Math.max(0.15, Math.min(1, d.life / 1.5))
        );
        m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(d.x, d.y) + Math.max(0.25, (d.z || 0) * WORLD_SCALE), dyW * WORLD_SCALE);
        m.scale.set(0.65, 0.35, 1.35);
        m.rotation.set(0, d.rot || 0, Math.PI * 0.45);
      }
    }

    // 8. Live 3D Waving Citadel / Tower / Galley Banners (synced to Verlet _bannerNodes!)
    const draw3DBanner = (nodes, anchorX, anchorY, poleH, colHex) => {
      if (!Array.isArray(nodes) || nodes.length < 3 || this.vfxUsed >= 205) return;
      const dxW = wrapDX(camX, anchorX);
      const dyW = anchorY - camY;
      if (Math.abs(dxW) > 950 || Math.abs(dyW) > 950) return;
      const gy = this.sampleGroundHeight(anchorX, anchorY);
      const topY = gy + poleH;
      const pole = this._acquireVfxMesh(this._sharedGeos.box, 0x78716c);
      pole.position.set(dxW * WORLD_SCALE, gy + poleH * 0.5, dyW * WORLD_SCALE);
      pole.scale.set(0.09, poleH, 0.09);
      for (let bi = 1; bi < nodes.length && this.vfxUsed < 215; bi++) {
        const seg = this._acquireVfxMesh(this._sharedGeos.box, colHex, colHex, 0.94);
        const nx = (dxW + wrapDX(anchorX, nodes[bi].x)) * WORLD_SCALE;
        const nz = (dyW + (nodes[bi].y - anchorY) * 0.5) * WORLD_SCALE;
        seg.position.set(nx, topY - 0.35 - bi * 0.06, nz);
        seg.scale.set(0.62, 0.52 * (1 - bi * 0.14), 0.10);
        seg.rotation.y = Math.sin(tSec * 6.0 + bi) * 0.25;
      }
    };
    if (Array.isArray(game.buildings)) {
      for (const b of game.buildings) {
        if (!b || b._collapsed || !b._bannerNodes) continue;
        const isEnemyB = b.owner === 'enemy' || (typeof b.owner === 'number' && b.owner !== 0);
        const colHex = isEnemyB ? 0xdc2626 : 0x2563eb;
        const pH = b.type === 'wonder' ? 6.2 : (b.type === 'town_center' || b.type === 'tower' ? 5.0 : 3.8);
        draw3DBanner(b._bannerNodes, b.x + 12, b.y, pH, colHex);
      }
    }
    if (Array.isArray(game.warGalleys)) {
      for (const g of game.warGalleys) {
        if (!g || !g._bannerNodes) continue;
        draw3DBanner(g._bannerNodes, g.x, g.y, 3.6, 0xe11d48);
      }
    }

    // 9. 3D Chain-Lightning Arcs & Waterbending Source Streams
    if (pe) {
      for (const arc of pe.chainLightningArcs || []) {
        if (this.vfxUsed >= 225) break;
        const x1 = wrapDX(camX, arc.x1) * WORLD_SCALE;
        const z1 = (arc.y1 - camY) * WORLD_SCALE;
        const x2 = wrapDX(camX, arc.x2) * WORLD_SCALE;
        const z2 = (arc.y2 - camY) * WORLD_SCALE;
        const dist = Math.hypot(x2 - x1, z2 - z1) || 0.5;
        const m = this._acquireVfxMesh(this._sharedGeos.box, 0xe0f2fe, 0x38bdf8, 0.92);
        m.position.set((x1 + x2) * 0.5, this.sampleGroundHeight(arc.x1, arc.y1) + 1.4, (z1 + z2) * 0.5);
        m.scale.set(0.14, 0.14, dist);
        m.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      }
    }

    // 10. 3D Tactical Ground Order Pings (Move = Emerald, Attack = Crimson)
    for (let i = this.orderPings3D.length - 1; i >= 0; i--) {
      const ping = this.orderPings3D[i];
      ping.life -= 0.016;
      if (ping.life <= 0) {
        this.orderPings3D.splice(i, 1);
        continue;
      }
      if (this.vfxUsed >= 235) continue;
      const t = 1 - ping.life / ping.maxLife;
      const dxW = wrapDX(camX, ping.x);
      const dyW = ping.y - camY;
      const m = this._acquireVfxMesh(this._sharedGeos.vortexRing, ping.colorHex, ping.colorHex, Math.max(0.12, 1 - t));
      m.position.set(dxW * WORLD_SCALE, this.sampleGroundHeight(ping.x, ping.y) + 0.25, dyW * WORLD_SCALE);
      m.scale.setScalar(0.6 + t * 2.4);
    }

    // 11. 3D Dynamic Building Roof Fire Plumes & Glowing Ancient Ruin Beacons
    if (Array.isArray(game.buildings)) {
      for (const b of game.buildings) {
        if (!b || b._collapsed || (b._fireIntensity || 0) <= 0.05 || this.vfxUsed >= 248) continue;
        const dxW = wrapDX(camX, b.x);
        const dyW = b.y - camY;
        if (Math.abs(dxW) > 1000 || Math.abs(dyW) > 1000) continue;
        const gy = this.sampleGroundHeight(b.x, b.y);
        for (let f = 0; f < 2 && this.vfxUsed < 248; f++) {
          const fl = 0.8 + Math.sin(tSec * 16 + f * 2.3 + b.x) * 0.25;
          const m = this._acquireVfxMesh(
            this._sharedGeos.sphere,
            f === 0 ? 0xf97316 : 0xfde047,
            f === 0 ? 0xf97316 : 0xfacc15,
            0.84
          );
          m.position.set(dxW * WORLD_SCALE + (f - 0.5) * 0.8, gy + 2.8 + f * 0.65, dyW * WORLD_SCALE);
          m.scale.set(0.65 * fl, (1.2 + b._fireIntensity * 1.1) * fl, 0.65 * fl);
        }
      }
    }
    const ruins = game._fogRuins?.ruins;
    if (Array.isArray(ruins)) {
      for (const r of ruins) {
        if (!r || r.discovered || this.vfxUsed >= 256) continue;
        const dxW = wrapDX(camX, r.x);
        const dyW = r.y - camY;
        if (Math.abs(dxW) > 1100 || Math.abs(dyW) > 1100) continue;
        const gy = this.sampleGroundHeight(r.x, r.y);
        const ob = this._acquireVfxMesh(this._sharedGeos.box, 0xfacc15, 0xf59e0b, 0.82);
        ob.position.set(dxW * WORLD_SCALE, gy + 1.8 + Math.sin(tSec * 3.5 + r.x) * 0.25, dyW * WORLD_SCALE);
        ob.scale.set(0.55, 3.2, 0.55);
        ob.rotation.y = tSec * 1.4;
      }
    }

    for (let i = this.vfxUsed; i < this.vfxMeshPool.length; i++) {
      this.vfxMeshPool[i].visible = false;
    }
  }

  _updateCamera3D(game) {
    // Smoothly interpolate orbit yaw & tilt pitch + apply Q/E/R/T keyboard controls
    const kd = game.keysDown;
    if (kd && typeof kd.has === 'function') {
      if (kd.has('q')) this.targetYaw -= 0.034;
      if (kd.has('e')) this.targetYaw += 0.034;
      if (kd.has('r')) this.targetPitch = Math.max(0.24, this.targetPitch - 0.024);
      if (kd.has('t')) this.targetPitch = Math.min(1.32, this.targetPitch + 0.024);
    }

    this.yaw += (this.targetYaw - this.yaw) * 0.16;
    this.pitch += (this.targetPitch - this.pitch) * 0.16;

    const pe = game._physicsEngine;
    const zoomPunch = pe ? (pe.camZoomPunch || 0) : 0;
    const effZoom = Math.max(0.25, (game.cam.zoom || 1.0) * (1 + zoomPunch));
    const directHero = Boolean(game._heroControl?.active);
    const baseDist = (directHero ? 14 : (this.duelPreset ? 18 : 42)) / effZoom;
    const dist = Math.max(7, Math.min(135, baseDist));

    const targetY = this.sampleGroundHeight(game.cam.x, game.cam.y) + (directHero ? 1.8 : (this.duelPreset ? 1.5 : 0.6));
    const shakeX = pe && pe.camShakeIntensity > 0.1 ? pe.camShakeX * WORLD_SCALE * 0.55 : 0;
    const shakeY = pe && pe.camShakeIntensity > 0.1 ? pe.camShakeY * WORLD_SCALE * 0.55 : 0;

    const horiz = Math.cos(this.pitch) * dist;
    const camX = Math.sin(this.yaw) * horiz + shakeX;
    const camY = targetY + Math.sin(this.pitch) * dist + shakeY;
    const camZ = Math.cos(this.yaw) * horiz;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(shakeX * 0.4, targetY, 0);
  }

  render(game) {
    if (!this.active || !this.initialized || !this.renderer || !game) return;
    const tSec = game.time || 0;
    this._frameDt = Math.max(0.004, Math.min(0.05, tSec - (this._lastFrameTime || 0) || 0.016));
    this._lastFrameTime = tSec;
    this._updateLightingAndSky(game);
    this._updateTerrain(game);
    this._syncUnits(game, tSec);
    this._syncBuildings(game, tSec);
    this._syncPropsAndShips(game, tSec);
    this._syncVFX3D(game, tSec);
    if (this.grassSystem) this.grassSystem.update(game, (x, y) => this.sampleGroundHeight(x, y), tSec);
    if (this.weatherSparks) this.weatherSparks.update(game, (x, y) => this.sampleGroundHeight(x, y), tSec);
    this._updateCamera3D(game);
    this._updateDamagePopups3D(game, this._frameDt);
    if (this.bloomEnabled && this.composer && typeof this.composer.render === 'function') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
