/**
 * Toggleable Tactical Fog of War, Discoverable Ancient Ruins & Minimap Strategy.
 *
 * Lightweight planetary grid (180 x 12 cells covering WORLD_W x [1200..3000])
 * plus 12 scattered Ancient Ruins, Mithril Vaults & Wandering Elemental Masters
 * across all 6 Continents.
 */

import { WORLD_W, CONTINENTS, wrapX, wrapDX } from './constants.js';

const GRID_COLS = 180;
const GRID_ROWS = 12;
const Y_MIN = 1200;
const Y_SPAN = 1800;

export class FogAndRuinsEngine {
  constructor() {
    this.enabled = false; // Sandbox-friendly default; 1-click toggle turns Fog of War ON!
    this.explored = new Uint8Array(GRID_COLS * GRID_ROWS);
    this.ruins = [];
    this.discoveredCount = 0;
    this._scanTimer = 0;
    this._seedAncientRuins();
  }

  _seedAncientRuins() {
    const kinds = [
      { kind: 'mithril_vault', name: 'Forgotten Mithril Vault', icon: '💎', rewardGold: 180, rewardWeapons: 10 },
      { kind: 'elemental_shrine', name: 'Ancient Elemental Shrine', icon: '🌀', recruitBender: true, rewardGold: 110 },
      { kind: 'relic_ruin', name: 'Prehistoric Trophy Cairn', icon: '🏆', grantTrophy: true, rewardGold: 140 },
    ];
    this.ruins = [];
    for (let c = 0; c < CONTINENTS.length; c++) {
      for (let k = 0; k < 2; k++) {
        const spec = kinds[(c * 2 + k) % kinds.length];
        const rx = wrapX(CONTINENTS[c].xStart + 1600 + k * 2400 + c * 180);
        const ry = k === 0 ? 1860 + (c % 2) * 140 : 2540 - (c % 2) * 120;
        this.ruins.push({
          id: `ruin_${c}_${k}`,
          continent: CONTINENTS[c].name,
          x: rx,
          y: ry,
          discovered: false,
          ...spec,
        });
      }
    }
  }

  toggleFog(game) {
    this.enabled = !this.enabled;
    const el = typeof document !== 'undefined' ? document.getElementById('fogBtnText') : null;
    if (el) el.textContent = this.enabled ? 'Fog: ON' : 'Fog: OFF';
    if (this.enabled && game) this.revealAroundPlayerAssets(game);
    game?.showBanner?.('🌫️', this.enabled ? 'Tactical Fog of War ON — Send Scouts, Sky-Drakes & Watchtowers to uncover the world!' : 'Fog of War OFF — Full Planetary Vision Restored.');
    return this.enabled;
  }

  _cellIndex(wx, wy) {
    const col = Math.floor((wrapX(wx) / WORLD_W) * GRID_COLS) % GRID_COLS;
    const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(((wy - Y_MIN) / Y_SPAN) * GRID_ROWS)));
    return row * GRID_COLS + col;
  }

  revealAt(wx, wy, radiusCells = 2) {
    const c0 = Math.floor((wrapX(wx) / WORLD_W) * GRID_COLS) % GRID_COLS;
    const r0 = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(((wy - Y_MIN) / Y_SPAN) * GRID_ROWS)));
    for (let dr = -radiusCells; dr <= radiusCells; dr++) {
      const rr = r0 + dr;
      if (rr < 0 || rr >= GRID_ROWS) continue;
      for (let dc = -radiusCells; dc <= radiusCells; dc++) {
        const cc = (c0 + dc + GRID_COLS) % GRID_COLS;
        this.explored[rr * GRID_COLS + cc] = 1;
      }
    }
  }

  isExplored(wx, wy) {
    if (!this.enabled) return true;
    return this.explored[this._cellIndex(wx, wy)] === 1;
  }

  revealAroundPlayerAssets(game) {
    if (!game) return;
    for (const u of game.villagers || []) {
      if (!u || (u.hp ?? 0) <= 0) continue;
      const rad = (u.mountType === 'drake' || u.skySoar || u.isT101s) ? 3 : 2;
      this.revealAt(u.x, u.y, rad);
    }
    for (const b of game.buildings || []) {
      if (!b || b._collapsed) continue;
      if (b.owner === undefined || b.owner === null || b.owner === 0 || b.owner === 'player') {
        this.revealAt(b.x, b.y, b.type === 'tower' || b.type === 'town_center' ? 3 : 2);
      }
    }
  }

  step(game, dt) {
    if (!game) return;
    this._scanTimer -= Math.min(0.05, dt || 0.016);
    if (this._scanTimer > 0) return;
    this._scanTimer = 0.45;

    if (this.enabled) this.revealAroundPlayerAssets(game);

    // Check discovery of Ancient Ruins by any friendly unit!
    const villagers = game.villagers || [];
    for (let i = 0; i < this.ruins.length; i++) {
      const r = this.ruins[i];
      if (r.discovered) continue;
      for (let j = 0; j < villagers.length; j++) {
        const u = villagers[j];
        if (!u || (u.hp ?? 0) <= 0) continue;
        if (Math.hypot(wrapDX(u.x, r.x), u.y - r.y) < 86) {
          this._claimRuin(game, r, u);
          break;
        }
      }
    }
  }

  _claimRuin(game, ruin, finder) {
    ruin.discovered = true;
    this.discoveredCount++;
    if (game.resources) {
      game.resources.gold = (game.resources.gold || 0) + (ruin.rewardGold || 120);
      if (ruin.rewardWeapons) game.resources.weapons = (game.resources.weapons || 0) + ruin.rewardWeapons;
    }
    let extraMsg = '';
    if (ruin.recruitBender && typeof game.createVillager === 'function' && (game.villagers?.length || 0) < (game.maxBrowserAgents || 500)) {
      const elems = ['fire', 'water', 'earth', 'air'];
      const el = elems[this.discoveredCount % elems.length];
      const master = game.createVillager(ruin.x + 24, ruin.y, `Ancient ${el.toUpperCase()} Master`, false);
      master.bender = el;
      master.attack = (master.attack || 18) + 18;
      game.villagers.push(master);
      extraMsg = ` + Recruited ${master.name}!`;
    }
    if (ruin.grantTrophy && game._rpgForge) {
      const keys = ['titan_ivory', 'magma_heart', 'leviathan_scale', 'storm_pinion'];
      const tk = keys[this.discoveredCount % keys.length];
      game._rpgForge.trophies[tk] = (game._rpgForge.trophies[tk] || 0) + 1;
      extraMsg += ` + 1× ${tk.replace('_', ' ').toUpperCase()} Trophy!`;
    }
    game.sfx?.play?.('ring');
    game._physicsEngine?.spawnLandingDust?.(ruin.x, ruin.y, 1.8);
    game.addChronicle?.('heroes', `Discovered ${ruin.name}`, `${finder.name} uncovered ${ruin.name} in ${ruin.continent} (+${ruin.rewardGold}🪙${extraMsg}).`);
    game.showBanner?.(ruin.icon, `DISCOVERY: ${finder.name} uncovered ${ruin.name} (+${ruin.rewardGold}🪙${extraMsg})`);
    game.updateHUD?.();
  }

  drawRuinsAndFog2D(ctx, game, invTilt = 1) {
    if (!ctx || !game || !game.cam) return;
    const viewHalfW = (game.canvas.width * 0.65) / Math.max(0.05, game.cam.zoom);
    const tSec = game.time || 0;

    // 1. Draw glowing discoverable Ancient Ruins
    for (const r of this.ruins) {
      if (r.discovered) continue;
      const sx = wrapDX(game.cam.x, r.x);
      if (Math.abs(sx) > viewHalfW + 80) continue;
      const sy = r.y - game.cam.y;
      const pulse = 0.72 + 0.28 * Math.sin(tSec * 4.2 + r.x);
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse.toFixed(2)})`;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 22, 10 * invTilt, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(r.icon, sx, sy - 14 * invTilt);
      ctx.restore();
    }

    // 2. Draw Soft Shroud over unexplored cells when Fog of War is enabled
    if (!this.enabled) return;
    const cellW = WORLD_W / GRID_COLS;
    const cellH = Y_SPAN / GRID_ROWS;
    const cCenter = Math.floor((wrapX(game.cam.x) / WORLD_W) * GRID_COLS);
    const spanCols = Math.min(20, Math.ceil(viewHalfW / cellW) + 2);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 22, 0.78)';
    for (let dc = -spanCols; dc <= spanCols; dc++) {
      const col = (cCenter + dc + GRID_COLS) % GRID_COLS;
      const wx = (col + 0.5) * cellW;
      const sx = wrapDX(game.cam.x, wx);
      for (let row = 0; row < GRID_ROWS; row++) {
        if (this.explored[row * GRID_COLS + col] === 1) continue;
        const wy = Y_MIN + row * cellH;
        ctx.fillRect(sx - cellW * 0.52, wy - game.cam.y, cellW * 1.04, cellH * 1.04);
      }
    }
    ctx.restore();
  }

  drawMinimapOverlay(mctx, game, mw, mh, mapY) {
    if (!mctx || !game) return;
    // Shroud unexplored cells on Minimap when Fog is ON
    if (this.enabled) {
      mctx.fillStyle = 'rgba(5, 8, 18, 0.72)';
      const cw = mw / GRID_COLS;
      const ch = mh / GRID_ROWS;
      for (let row = 0; row < GRID_ROWS; row++) {
        for (let col = 0; col < GRID_COLS; col++) {
          if (this.explored[row * GRID_COLS + col] === 0) {
            mctx.fillRect(col * cw, row * ch, cw + 0.6, ch + 0.6);
          }
        }
      }
    }
    // Glowing Ancient Ruin pins on Minimap
    mctx.fillStyle = '#fde047';
    for (const r of this.ruins) {
      if (r.discovered) continue;
      const rx = (r.x / WORLD_W) * mw;
      const ry = mapY(r.y);
      mctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
    }
    // Pulsing Crimson Warlord Raid Alert Ping
    const alert = game._saga?.lastRaidAlert;
    if (alert && (game.time - alert.time) < 12) {
      const ax = (820 / WORLD_W) * mw;
      const ay = mapY(2320);
      mctx.strokeStyle = '#f43f5e';
      mctx.lineWidth = 1.5;
      mctx.beginPath();
      mctx.arc(ax, ay, 4 + ((game.time * 8) % 6), 0, Math.PI * 2);
      mctx.stroke();
    }
  }
}
