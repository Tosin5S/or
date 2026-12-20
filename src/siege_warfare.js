/**
 * True Siege Warfare Engine:
 *   - Tower & Wall Garrisons (+45% elevation range & auto-volley arrows from ramparts)
 *   - Gatehouse Drawbridge Toggle (allies pass freely, enemies blocked until breached)
 *   - Destructible Wall Breaches (passable scorched rubble gaps)
 *   - Spreading Dynamic Roof Fire (ignited by siege/firebenders/meteors, extinguished by Waterbenders or Rain into steam!)
 */

import { wrapX, wrapDX } from './constants.js';

export class SiegeWarfareEngine {
  constructor() {
    this.garrisons = new Map(); // buildingId -> array of unitIds
    this.wallBreaches = [];     // { x, y, radius, life, maxLife }
    this.gatesClosed = false;
    this._fireSpreadTimer = 0;
  }

  garrisonSelectedUnits(game) {
    if (!game || !Array.isArray(game.villagers) || !Array.isArray(game.buildings)) return 0;
    const sel = new Set(game.selectedIds || []);
    const candidates = game.villagers.filter(
      (v) => v && (v.hp ?? 0) > 0 && sel.has(v.id) && !v.isBoss && !v._garrisonedBuildingId
    );
    const forts = game.buildings.filter(
      (b) => b && !b._collapsed && (b.hp ?? 1) > 0 && (b.owner === undefined || b.owner === null || b.owner === 0 || b.owner === 'player') &&
        (b.type === 'tower' || b.type === 'wall' || b.type === 'gatehouse' || b.type === 'town_center')
    );
    if (forts.length === 0 || candidates.length === 0) {
      game.showBanner?.('🏰', 'Select friendly units near a Watchtower, Wall, or Citadel to garrison!');
      return 0;
    }

    let placed = 0;
    for (const u of candidates) {
      let bestFort = null;
      let bestD = 320;
      for (const f of forts) {
        const cur = this.garrisons.get(f.id) || [];
        if (cur.length >= 4) continue;
        const d = Math.hypot(wrapDX(u.x, f.x), u.y - f.y);
        if (d < bestD) {
          bestD = d;
          bestFort = f;
        }
      }
      if (bestFort) {
        const list = this.garrisons.get(bestFort.id) || [];
        list.push(u.id);
        this.garrisons.set(bestFort.id, list);
        u._garrisonedBuildingId = bestFort.id;
        u.x = bestFort.x;
        u.y = bestFort.y;
        u.z = 26;
        u._garrisonFireCd = 0.4;
        placed++;
      }
    }

    if (placed > 0) {
      game.sfx?.play?.('horn');
      game.showBanner?.('🏹', `Garrisoned ${placed} Defender(s) onto Fortress Ramparts (+45% Range & Elevation Bonus)!`);
    }
    return placed;
  }

  ungarrisonAll(game) {
    if (!game || !Array.isArray(game.villagers)) return 0;
    let released = 0;
    for (const u of game.villagers) {
      if (u && u._garrisonedBuildingId) {
        u._garrisonedBuildingId = null;
        u.z = 0;
        u.x = wrapX(u.x + (Math.random() - 0.5) * 48);
        u.y += 38;
        released++;
      }
    }
    this.garrisons.clear();
    if (released > 0) game.showBanner?.('🏰', `Deployed ${released} Garrisoned Defender(s) back to the field!`);
    return released;
  }

  toggleGatehouses(game) {
    this.gatesClosed = !this.gatesClosed;
    const el = typeof document !== 'undefined' ? document.getElementById('gateBtnText') : null;
    if (el) el.textContent = this.gatesClosed ? 'Gates: SEALED' : 'Gates: OPEN';
    game?.sfx?.play?.('earth');
    game?.showBanner?.('⛩️', this.gatesClosed ? 'Fortress Gatehouses SEALED — hostile raiders blocked!' : 'Fortress Gatehouses OPENED.');
    return this.gatesClosed;
  }

  igniteBuilding(game, building, intensity = 0.65) {
    if (!building || building._collapsed) return false;
    building._fireIntensity = Math.min(1.0, Math.max(building._fireIntensity || 0, intensity));
    if (game?._physicsEngine) {
      game._physicsEngine.spawnSmokeOrSteam(building.x, building.y, 26, false, game.windVx || 12);
    }
    return true;
  }

  createWallBreach(game, x, y, radius = 38) {
    if (this.wallBreaches.length >= 24) this.wallBreaches.shift();
    this.wallBreaches.push({ x: wrapX(x), y, radius, life: 45, maxLife: 45 });
    game?._physicsEngine?.spawnWallSlamImpact?.(x, y, 0, 1, 220);
    game?._physicsEngine?.spawnGroundDecal?.(x, y, 'scorch', radius);
    game?.sfx?.play?.('earth');
  }

  step(game, dt) {
    if (!game) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const pe = game._physicsEngine;
    const isRain = game.weatherMode === 1 || game._worldOrder?.weatherMode === 'rain';

    // 1. Decay wall breaches
    for (let i = this.wallBreaches.length - 1; i >= 0; i--) {
      this.wallBreaches[i].life -= safeDt;
      if (this.wallBreaches[i].life <= 0) this.wallBreaches.splice(i, 1);
    }

    // 2. Garrisoned Rampart Defenders auto-volley hostile enemies with +45% range!
    const bldgById = new Map();
    for (const b of game.buildings || []) {
      if (b) bldgById.set(b.id, b);
    }
    for (const u of game.villagers || []) {
      if (!u || !u._garrisonedBuildingId) continue;
      const fort = bldgById.get(u._garrisonedBuildingId);
      if (!fort || fort._collapsed || (fort.hp ?? 0) <= 0) {
        u._garrisonedBuildingId = null;
        u.z = 0;
        continue;
      }
      u.x = fort.x;
      u.y = fort.y;
      u.z = 26;
      u._garrisonFireCd = (u._garrisonFireCd || 0) - safeDt;
      if (u._garrisonFireCd <= 0) {
        const fortBonus = game._rpgForge?.hasSkill?.('fortified_bastions') ? 0.72 : 1.0;
        u._garrisonFireCd = 0.95 * fortBonus;
        let target = null;
        let bestD = 420; // +45% rampart range!
        for (const e of game.enemies || []) {
          if (!e || (e.hp ?? 0) <= 0) continue;
          if (typeof game.isEnemyHostileToPlayer === 'function' && !game.isEnemyHostileToPlayer(e)) continue;
          const d = Math.hypot(wrapDX(fort.x, e.x), e.y - fort.y);
          if (d < bestD) {
            bestD = d;
            target = e;
          }
        }
        if (target && typeof game.spawnParabolicArrow === 'function') {
          const dmg = Math.round((u.attack || 22) * 1.25);
          game.spawnParabolicArrow(u, target.x, target.y, u.bender === 'fire' ? 'phoenix' : 'broadhead', target, dmg);
        }
      }
    }

    // 3. Sealed Gatehouses block hostile raiders; enemies attacking gates/walls can breach them!
    if (this.gatesClosed && Array.isArray(game.buildings) && Array.isArray(game.enemies)) {
      for (const b of game.buildings) {
        if (!b || b._collapsed || b.type !== 'gatehouse') continue;
        for (const e of game.enemies) {
          if (!e || (e.hp ?? 0) <= 0 || e.skySoar) continue;
          const dx = wrapDX(b.x, e.x);
          const dy = e.y - b.y;
          const dist = Math.hypot(dx, dy);
          const minR = (b.radius || 36) + 14;
          if (dist < minR && dist > 0.1) {
            e.x = wrapX(b.x + (dx / dist) * minR);
            e.y = b.y + (dy / dist) * minR;
          }
        }
      }
    }

    // 4. Spreading Dynamic Building Roof Fire (extinguishable by Waterbenders & Rainstorms!)
    this._fireSpreadTimer -= safeDt;
    const doSpreadTick = this._fireSpreadTimer <= 0;
    if (doSpreadTick) this._fireSpreadTimer = 1.2;

    for (const b of game.buildings || []) {
      if (!b || b._collapsed) continue;
      const fire = b._fireIntensity || 0;
      if (fire <= 0) continue;

      // Rainstorms or nearby Waterbenders quench roof fire into billowing steam!
      let quenched = false;
      if (isRain) {
        b._fireIntensity = Math.max(0, fire - safeDt * 0.28);
        if (Math.random() < safeDt * 3) pe?.spawnSmokeOrSteam?.(b.x, b.y, 30, true, game.windVx || 12);
        quenched = b._fireIntensity <= 0.02;
      } else {
        for (const u of game.villagers || []) {
          if (u && u.bender === 'water' && (u.hp ?? 0) > 0 && Math.hypot(wrapDX(u.x, b.x), u.y - b.y) < 110) {
            b._fireIntensity = Math.max(0, fire - safeDt * 0.55);
            if (Math.random() < safeDt * 5) pe?.spawnSmokeOrSteam?.(b.x, b.y, 28, true, game.windVx || 12);
            quenched = b._fireIntensity <= 0.02;
            break;
          }
        }
      }
      if (quenched) {
        b._fireIntensity = 0;
        continue;
      }

      // Burn DPS & buoyant smoke plume
      b.hp = Math.max(0, (b.hp ?? 400) - fire * 9 * safeDt);
      if (Math.random() < safeDt * 2.5) pe?.spawnSmokeOrSteam?.(b.x, b.y, 28, false, game.windVx || 14);

      if (b.hp <= 0 && !b._collapsed) {
        if (b.type === 'wall' || b.type === 'gatehouse') {
          this.createWallBreach(game, b.x, b.y, (b.radius || 32) + 8);
        }
        game._worldOrder?.triggerStructureCollapse?.(game, b, 'Consumed by Siege Fire');
        b._fireIntensity = 0;
        continue;
      }

      // Fire spreads to nearby structures within 105px!
      if (doSpreadTick && fire > 0.35) {
        for (const nb of game.buildings || []) {
          if (!nb || nb === b || nb._collapsed || (nb._fireIntensity || 0) > 0.2) continue;
          if (Math.hypot(wrapDX(b.x, nb.x), nb.y - b.y) < 105) {
            nb._fireIntensity = 0.45;
          }
        }
      }
    }
  }

  drawSiegeOverlay(ctx, game, invTilt = 1) {
    if (!ctx || !game || !game.cam) return;
    const viewHalfW = (game.canvas.width * 0.65) / Math.max(0.05, game.cam.zoom);
    const tSec = game.time || 0;

    // 1. Wall Breaches (passable scorched rubble gaps)
    for (const br of this.wallBreaches) {
      const sx = wrapDX(game.cam.x, br.x);
      if (Math.abs(sx) > viewHalfW + 80) continue;
      const sy = br.y - game.cam.y;
      ctx.save();
      ctx.fillStyle = 'rgba(41, 37, 36, 0.58)';
      ctx.strokeStyle = 'rgba(168, 162, 158, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(sx, sy, br.radius, br.radius * 0.46 * invTilt, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Dynamic Building Roof Fires & Garrison Badges
    for (const b of game.buildings || []) {
      if (!b || b._collapsed) continue;
      const sx = wrapDX(game.cam.x, b.x);
      if (Math.abs(sx) > viewHalfW + 90) continue;
      const sy = b.y - game.cam.y;

      const fire = b._fireIntensity || 0;
      if (fire > 0.02) {
        ctx.save();
        for (let k = 0; k < 3; k++) {
          const fl = Math.sin(tSec * 14 + k * 2.1 + b.x) * 4;
          const fx = sx + (k - 1) * 11;
          const fy = sy - (36 + k * 4) * invTilt;
          const rad = (7 + fire * 7) * (0.85 + Math.sin(tSec * 18 + k) * 0.15);
          ctx.fillStyle = k === 1 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(249, 115, 22, 0.82)';
          ctx.beginPath();
          ctx.ellipse(fx + fl * 0.4, fy, rad * 0.72, rad * 1.25 * invTilt, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const gar = this.garrisons.get(b.id);
      if (gar && gar.length > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.fillRect(sx - 18, sy - 66 * invTilt, 36, 14);
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🏹${gar.length}/4`, sx, sy - 55 * invTilt);
        ctx.restore();
      }
    }
  }
}
