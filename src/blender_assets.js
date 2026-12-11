/**
 * HD-2D Blender Pre-Rendered Asset Pack Loader & Faction-Mask Compositor
 *
 * Loads optional Blender-rendered isometric PNG sprite sheets, sculpted terrain
 * tiles, rigid-body building collapse strips, and VFX flipbooks from
 * `assets/blender/manifest.json`.
 *
 * Always fails silently and falls back to One Ring's procedural Canvas art
 * whenever an asset has not been baked yet or is still streaming in.
 */

function isImageReady(img) {
  if (!img) return false;
  if (typeof img.complete === 'boolean') {
    return img.complete && (img.naturalWidth || img.width || 0) > 0;
  }
  return (img.width || 0) > 0 && (img.height || 0) > 0;
}

export class BlenderAssetPack {
  constructor(basePath = 'assets/blender') {
    this.basePath = basePath.replace(/\/+$/, '');
    this.enabled = true;
    this.manifest = null;
    this.loadStarted = false;
    this.loadComplete = false;
    this.images = new Map();
    this.tintedUnitCache = new Map();
    this.tintedBuildingCache = new Map();
    this.rowIndexCache = new Map();
  }

  /**
   * Non-blocking manifest loader for browser runtimes.
   * Safe no-op in headless environments without fetch/Image.
   */
  async loadManifest(basePath = this.basePath) {
    if (this.loadStarted) return this.manifest;
    this.loadStarted = true;
    this.basePath = basePath.replace(/\/+$/, '');

    if (typeof fetch !== 'function' || typeof Image === 'undefined') {
      this.loadComplete = true;
      return null;
    }

    try {
      const res = await fetch(`${this.basePath}/manifest.json`, { cache: 'no-cache' });
      if (!res || !res.ok) {
        this.loadComplete = true;
        return null;
      }
      const data = await res.json();
      if (!data || typeof data !== 'object') {
        this.loadComplete = true;
        return null;
      }
      this.registerManifest(data, true);
      this.loadComplete = true;
      return this.manifest;
    } catch (_err) {
      this.loadComplete = true;
      return null;
    }
  }

  /**
   * Register a parsed manifest (and optionally preload referenced PNGs, or accept
   * pre-supplied Canvas/Image objects for synchronous testing & mod packs).
   */
  registerManifest(manifest, preloadImages = false, preloadedMap = null) {
    this.manifest = manifest || null;
    this.tintedUnitCache.clear();
    this.tintedBuildingCache.clear();
    this.rowIndexCache.clear();

    if (preloadedMap) {
      const entries = preloadedMap instanceof Map ? preloadedMap.entries() : Object.entries(preloadedMap);
      for (const [k, img] of entries) {
        if (img) this.images.set(k, img);
      }
    }

    if (!manifest || typeof manifest !== 'object') return;

    // Build fast rowIndex map for unit & archetype atlases
    if (manifest.units && Array.isArray(manifest.units.rows)) {
      const rMap = new Map();
      manifest.units.rows.forEach((rowDef, idx) => {
        if (rowDef && rowDef.state && rowDef.dir) {
          rMap.set(`${rowDef.state}:${rowDef.dir}`, idx);
        }
      });
      this.rowIndexCache.set('units', rMap);
    }
    if (manifest.archetypes && typeof manifest.archetypes === 'object') {
      for (const [archKey, spec] of Object.entries(manifest.archetypes)) {
        if (spec && Array.isArray(spec.rows)) {
          const aMap = new Map();
          spec.rows.forEach((rowDef, idx) => {
            if (rowDef && rowDef.state && rowDef.dir) {
              aMap.set(`${rowDef.state}:${rowDef.dir}`, { idx, frames: rowDef.frames || 4 });
            }
          });
          this.rowIndexCache.set(`arch:${archKey}`, aMap);
        }
      }
    }

    if (!preloadImages || typeof Image === 'undefined') return;

    const queueImage = (key, relFile) => {
      if (!relFile || this.images.has(key)) return;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.tintedUnitCache.clear();
        this.tintedBuildingCache.clear();
      };
      img.src = relFile.startsWith('http') || relFile.startsWith('data:') || relFile.startsWith('/')
        ? relFile
        : `${this.basePath}/${relFile}`;
      this.images.set(key, img);
    };

    if (manifest.units) {
      queueImage('units:base', manifest.units.base);
      if (manifest.units.mask) queueImage('units:mask', manifest.units.mask);
    }
    if (manifest.archetypes && typeof manifest.archetypes === 'object') {
      for (const [archKey, spec] of Object.entries(manifest.archetypes)) {
        if (spec && spec.base) queueImage(`arch:${archKey}:base`, spec.base);
        if (spec && spec.mask) queueImage(`arch:${archKey}:mask`, spec.mask);
      }
    }
    if (manifest.bosses && typeof manifest.bosses === 'object') {
      for (const [bossKey, spec] of Object.entries(manifest.bosses)) {
        if (spec && spec.file) queueImage(`boss:${bossKey}`, spec.file);
      }
    }
    if (manifest.mounts && typeof manifest.mounts === 'object') {
      for (const [mKey, spec] of Object.entries(manifest.mounts)) {
        if (spec && spec.file) queueImage(`mount:${mKey}`, spec.file);
      }
    }
    if (manifest.buildings && typeof manifest.buildings === 'object') {
      for (const [bKey, spec] of Object.entries(manifest.buildings)) {
        if (spec && spec.file) queueImage(`bldg:${bKey}`, spec.file);
        if (spec && spec.mask) queueImage(`bldg_mask:${bKey}`, spec.mask);
      }
    }
    if (manifest.collapses && typeof manifest.collapses === 'object') {
      for (const [cKey, spec] of Object.entries(manifest.collapses)) {
        if (spec && spec.file) queueImage(`collapse:${cKey}`, spec.file);
      }
    }
    if (manifest.props && typeof manifest.props === 'object') {
      for (const [pKey, spec] of Object.entries(manifest.props)) {
        if (spec && spec.file) queueImage(`prop:${pKey}`, spec.file);
      }
    }
    if (manifest.biomes && typeof manifest.biomes === 'object') {
      for (const [tKey, spec] of Object.entries(manifest.biomes)) {
        if (spec && spec.file) queueImage(`biome:${tKey}`, spec.file);
      }
    }
    if (manifest.mountains && typeof manifest.mountains === 'object') {
      for (const [mKey, spec] of Object.entries(manifest.mountains)) {
        if (spec && spec.file) queueImage(`mountain:${mKey}`, spec.file);
      }
    }
    if (manifest.vfx && typeof manifest.vfx === 'object') {
      for (const [vKey, spec] of Object.entries(manifest.vfx)) {
        if (spec && spec.file) queueImage(`vfx:${vKey}`, spec.file);
      }
    }
  }

  _getReadyImage(key) {
    if (!this.enabled) return null;
    const img = this.images.get(key);
    return isImageReady(img) ? img : null;
  }

  /**
   * Composite a Blender base sprite + white faction mask tinted to `factionColor`.
   * Caches the tinted offscreen canvas per (key, color) so runtime cost is 0.
   */
  _composeTinted(baseImg, maskImg, factionColor) {
    if (!baseImg || typeof document === 'undefined') return baseImg || null;
    if (!maskImg) return baseImg;
    const w = baseImg.naturalWidth || baseImg.width || 0;
    const h = baseImg.naturalHeight || baseImg.height || 0;
    if (w <= 0 || h <= 0) return baseImg;

    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return baseImg;

    // 1. Draw full PBR base render
    ctx.drawImage(baseImg, 0, 0, w, h);

    // 2. Tint the grayscale mask into factionColor on a temporary canvas
    const tintCanvas = document.createElement('canvas');
    tintCanvas.width = w;
    tintCanvas.height = h;
    const tctx = tintCanvas.getContext('2d');
    if (tctx) {
      tctx.drawImage(maskImg, 0, 0, w, h);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = factionColor || '#2e6fd9';
      tctx.fillRect(0, 0, w, h);
      tctx.globalCompositeOperation = 'source-over';

      // 3. Blend tinted tunic/banner cleanly over shaded PBR base
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.78;
      ctx.drawImage(tintCanvas, 0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.32;
      ctx.drawImage(tintCanvas, 0, 0, w, h);
      ctx.restore();
    }

    return out;
  }

  getUnitAtlas(factionColor = '#2e6fd9') {
    if (!this.enabled || !this.manifest || !this.manifest.units) return null;
    const baseImg = this._getReadyImage('units:base');
    if (!baseImg) return null;

    const colorKey = String(factionColor || '#2e6fd9').toLowerCase();
    let canvas = this.tintedUnitCache.get(colorKey);
    if (!canvas) {
      const maskImg = this._getReadyImage('units:mask');
      canvas = this._composeTinted(baseImg, maskImg, colorKey);
      if (this.tintedUnitCache.size > 32) {
        const firstKey = this.tintedUnitCache.keys().next().value;
        this.tintedUnitCache.delete(firstKey);
      }
      this.tintedUnitCache.set(colorKey, canvas);
    }

    const u = this.manifest.units;
    return {
      canvas,
      cellWidth: u.cellWidth || 128,
      cellHeight: u.cellHeight || 128,
      drawWidth: u.drawWidth || 56,
      drawHeight: u.drawHeight || 56,
      footOffsetY: u.footOffsetY ?? 8,
      rowIndex: this.rowIndexCache.get('units') || new Map(),
      states: u.states || null,
    };
  }

  getArchetypeKey(unit) {
    if (!unit) return null;
    if (unit.isT101s || unit.hasOneRing) return 'hero_t101s';
    if (unit.fightingStyle === 'archery' || unit.weaponType === 'bow' || unit.isArcher) return 'archer';
    if (unit.bender === 'fire') return 'fire_bender';
    if (unit.bender === 'water' || unit.bender === 'earth' || unit.bender === 'air' || unit.bender === 'avatar') {
      return 'mystic_bender';
    }
    return null;
  }

  getArchetypeAtlas(unit, factionColor = '#2e6fd9') {
    if (!this.enabled || !this.manifest || !this.manifest.archetypes) return null;
    const archKey = this.getArchetypeKey(unit);
    if (!archKey || !this.manifest.archetypes[archKey]) return null;

    const baseImg = this._getReadyImage(`arch:${archKey}:base`);
    if (!baseImg) return null;

    const colorKey = `arch:${archKey}:${String(factionColor || '#2e6fd9').toLowerCase()}`;
    let canvas = this.tintedUnitCache.get(colorKey);
    if (!canvas) {
      const maskImg = this._getReadyImage(`arch:${archKey}:mask`);
      canvas = this._composeTinted(baseImg, maskImg, factionColor);
      if (this.tintedUnitCache.size > 64) {
        const firstKey = this.tintedUnitCache.keys().next().value;
        this.tintedUnitCache.delete(firstKey);
      }
      this.tintedUnitCache.set(colorKey, canvas);
    }

    const spec = this.manifest.archetypes[archKey];
    return {
      archKey,
      canvas,
      cellWidth: spec.cellWidth || 128,
      cellHeight: spec.cellHeight || 128,
      drawWidth: spec.drawWidth || 58,
      drawHeight: spec.drawHeight || 58,
      footOffsetY: spec.footOffsetY ?? 9,
      rowIndex: this.rowIndexCache.get(`arch:${archKey}`) || new Map(),
    };
  }

  getBossSheet(bossName = '') {
    if (!this.enabled || !this.manifest || !this.manifest.bosses) return null;
    const lower = String(bossName || '').toLowerCase();
    const bossKey = lower.includes('mammoth')
      ? 'mammoth'
      : lower.includes('magma') || lower.includes('behemoth')
      ? 'magma_behemoth'
      : lower.includes('leviathan')
      ? 'leviathan'
      : 'thunder_roc';
    const spec = this.manifest.bosses[bossKey];
    const img = this._getReadyImage(`boss:${bossKey}`);
    if (!spec || !img) return null;
    return {
      image: img,
      bossKey,
      cellWidth: spec.cellWidth || 192,
      cellHeight: spec.cellHeight || 192,
      drawWidth: spec.drawWidth || 132,
      drawHeight: spec.drawHeight || 132,
      frames: spec.frames || 6,
      fps: spec.fps || 8,
      directions: spec.directions || ['SE', 'SW', 'NE', 'NW'],
    };
  }

  getMountSheet(mountType = '') {
    if (!this.enabled || !this.manifest || !this.manifest.mounts || !mountType) return null;
    const key = mountType === 'horse' ? 'warhorse' : String(mountType);
    const spec = this.manifest.mounts[key];
    const img = this._getReadyImage(`mount:${key}`);
    if (!spec || !img) return null;
    return {
      image: img,
      mountKey: key,
      cellWidth: spec.cellWidth || 160,
      cellHeight: spec.cellHeight || 160,
      drawWidth: spec.drawWidth || 92,
      drawHeight: spec.drawHeight || 92,
      frames: spec.frames || 6,
      fps: spec.fps || 10,
      directions: spec.directions || ['SE', 'SW', 'NE', 'NW'],
    };
  }

  getBuildingSprite(type, stage = 2, factionColor = '#2e6fd9') {
    if (!this.enabled || !this.manifest || !this.manifest.buildings || stage < 2) return null;
    const aliasMap = {
      town_hall: 'town_center',
      citadel: 'town_center',
      house: 'hut',
      lumber_camp: 'sawmill',
      mining_camp: 'quarry',
      stables: 'barracks',
      stable: 'barracks',
      archery_range: 'barracks',
      siege_workshop: 'forge',
    };
    const bKey = this.manifest.buildings[type] ? type : aliasMap[type];
    if (!bKey) return null;
    const spec = this.manifest.buildings[bKey];
    const baseImg = this._getReadyImage(`bldg:${bKey}`);
    if (!spec || !baseImg) return null;

    const colorKey = `${bKey}:${String(factionColor || '#2e6fd9').toLowerCase()}`;
    let canvas = this.tintedBuildingCache.get(colorKey);
    if (!canvas) {
      const maskImg = this._getReadyImage(`bldg_mask:${bKey}`);
      canvas = this._composeTinted(baseImg, maskImg, factionColor);
      if (this.tintedBuildingCache.size > 64) {
        const firstKey = this.tintedBuildingCache.keys().next().value;
        this.tintedBuildingCache.delete(firstKey);
      }
      this.tintedBuildingCache.set(colorKey, canvas);
    }

    return {
      image: canvas,
      drawX: spec.drawX ?? -64,
      drawY: spec.drawY ?? -102,
      drawWidth: spec.drawWidth ?? 128,
      drawHeight: spec.drawHeight ?? 120,
    };
  }

  getCollapseStrip(isStone = true) {
    if (!this.enabled || !this.manifest || !this.manifest.collapses) return null;
    const key = isStone ? 'stone' : 'timber';
    const spec = this.manifest.collapses[key] || this.manifest.collapses.stone;
    const img = this._getReadyImage(`collapse:${key}`) || this._getReadyImage('collapse:stone');
    if (!spec || !img) return null;
    return {
      image: img,
      frames: spec.frames || 12,
      cellWidth: spec.cellWidth || 160,
      cellHeight: spec.cellHeight || 160,
      drawWidth: spec.drawWidth || 140,
      drawHeight: spec.drawHeight || 140,
    };
  }

  getPropSprite(propKey) {
    if (!this.enabled || !this.manifest || !this.manifest.props) return null;
    const spec = this.manifest.props[propKey];
    const img = this._getReadyImage(`prop:${propKey}`);
    if (!spec || !img) return null;
    return {
      image: img,
      drawX: spec.drawX ?? -32,
      drawY: spec.drawY ?? -64,
      drawWidth: spec.drawWidth ?? 64,
      drawHeight: spec.drawHeight ?? 76,
    };
  }

  getBiomeTile(biomeKey) {
    if (!this.enabled || !this.manifest || !this.manifest.biomes) return null;
    const img = this._getReadyImage(`biome:${biomeKey}`);
    return img || null;
  }

  getMountainPeak(biomeType = 'grassland') {
    if (!this.enabled || !this.manifest || !this.manifest.mountains) return null;
    return this._getReadyImage(`mountain:${biomeType}`) || this._getReadyImage('mountain:grassland') || null;
  }

  getVfxFlipbook(vfxKey) {
    if (!this.enabled || !this.manifest || !this.manifest.vfx) return null;
    const spec = this.manifest.vfx[vfxKey];
    const img = this._getReadyImage(`vfx:${vfxKey}`);
    if (!spec || !img) return null;
    return {
      image: img,
      cols: spec.cols || 4,
      rows: spec.rows || 4,
      frames: spec.frames || 16,
      cellWidth: spec.cellWidth || 128,
      cellHeight: spec.cellHeight || 128,
    };
  }
}

export const blenderAssets = new BlenderAssetPack('assets/blender');
