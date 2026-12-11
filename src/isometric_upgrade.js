/**
 * Isometric Graphics, Earth Biomes, 2.5D Physics, VFX & World Order Upgrade
 * Modularized orchestrator re-exporting all upgrade subsystems.
 */
import { WORLD_W, WORLD_H, RIVER_Y, wrapX, wrapDX } from './constants.js';
import { VillagerSpriteBank } from './sprites.js';
import { SovereignPhysicsEngine } from './physics.js';
import { CombatAndPowersVFXRenderer } from './vfx.js';
import { EarthBiomeRenderer } from './biomes.js';
import { EnvironmentSpriteBank, PlanetaryFootpathOverlay } from './environment.js';
import { SovereignWorldOrderEngine } from './world_order.js';
import { BlenderAssetPack, blenderAssets } from './blender_assets.js';
import { Three3DWorldRenderer } from './renderer3d.js';

export {
  VillagerSpriteBank,
  SovereignPhysicsEngine,
  CombatAndPowersVFXRenderer,
  EarthBiomeRenderer,
  EnvironmentSpriteBank,
  PlanetaryFootpathOverlay,
  SovereignWorldOrderEngine,
  BlenderAssetPack,
  blenderAssets,
  Three3DWorldRenderer,
};

export function installIsometricGraphicsUpgrade(targetClassOrInstance) {
  const proto =
    typeof targetClassOrInstance === 'function'
      ? targetClassOrInstance.prototype
      : Object.getPrototypeOf(targetClassOrInstance);
  if (!proto || proto._isometricUpgradeInstalled) return;
  proto._isometricUpgradeInstalled = true;

  const villagerBank = new VillagerSpriteBank();
  const envBank = new EnvironmentSpriteBank();
  const biomeRenderer = new EarthBiomeRenderer();
  const footpaths = new PlanetaryFootpathOverlay({ cellSize: 28 });
  const combatVFX = new CombatAndPowersVFXRenderer();
  const physicsEngine = new SovereignPhysicsEngine();
  const worldOrder = new SovereignWorldOrderEngine();
  worldOrder.labelMode = 'minimal';
  proto._physicsEngine = physicsEngine;
  proto._worldOrder = worldOrder;
  proto._blenderAssets = blenderAssets;
  if (typeof fetch === 'function' && typeof Image !== 'undefined') {
    blenderAssets.loadManifest();
  }
  const origHandleUnitDeath = proto.handleUnitDeath;
  if (typeof origHandleUnitDeath === 'function') {
    proto.handleUnitDeath = function (unit, ...rest) {
      const isEnemy = Boolean(rest[2]);
      if (unit && !isEnemy && (!unit.owner || unit.owner === 'player')) worldOrder.passDownFamilyInheritance(this, unit);
      return origHandleUnitDeath.call(this, unit, ...rest);
    };
  }
  proto.getSelectedUnit = function () {
    const ids = this.selectedIds || [];
    if (Array.isArray(this.villagers)) {
      const v = this.villagers.find((u) => u && ids.includes(u.id));
      if (v) return v;
    }
    if (Array.isArray(this.enemies)) {
      const e = this.enemies.find((u) => u && ids.includes(u.id));
      if (e) return e;
    }
    return (this.villagers && this.villagers[0]) || null;
  };
  const origHandleTap = proto.handleWorldTap;
  if (typeof origHandleTap === 'function') {
    proto.handleWorldTap = function (sx, sy, forceCommand = false) {
      if (this.globeMode) return origHandleTap.call(this, sx, sy, forceCommand);
      const wp = typeof this.screenToWorld === 'function' ? this.screenToWorld(sx, sy) : null;
      if (wp && !forceCommand) {
        const friendlies = this.villagers || [];
        let bestU = null, bestD = Infinity;
        for (const u of friendlies) {
          if (!u) continue;
          const d = Math.hypot(wrapDX(wp.x, u.x), wp.y - u.y);
          const hitR = u.isBoss ? 54 : 36;
          if (d < hitR && d < bestD) {
            bestD = d;
            bestU = u;
          }

        }
        if (bestU) {
          this.selectedIds = [bestU.id];
          this.selectedBuildingId = null;
          if (typeof this.updateInspector === 'function') this.updateInspector();
          return;
        }

      }
      if (wp) {
        const sel = [...(this.villagers || []), ...(this.enemies || [])].filter((u) => u && Array.isArray(this.selectedIds) && this.selectedIds.includes(u.id));
        const node = Array.isArray(this.resourcesNodes) ? this.resourcesNodes.find((n) => n && Math.hypot(wrapDX(wp.x, n.x), wp.y - n.y) < 38) : null;
        const bldg = Array.isArray(this.buildings) ? this.buildings.find((b) => b && Math.hypot(wrapDX(wp.x, b.x), wp.y - b.y) < (b.radius || 32) + 14) : null;
        for (const u of sel) {
          if (bldg && forceCommand) {
            u._attackBuildingTarget = bldg;
            u._directMoveTimer = 0;
            u._forcedGatherType = null;
            u._consequenceTag = `💥 Commanded: Attack & Destroy ${bldg.name}!`;
            u._consequenceTimer = 3.5;
          } else if (u.isT101s && this.heroTeleportOnTap && forceCommand) {
            u.x = wrapX(wp.x, WORLD_W);
            u.y = Math.max(1350, Math.min(WORLD_H - 160, wp.y));
            u.targetX = null;
            u.targetY = null;
            u._directMoveTimer = 0;
            u._forcedGatherType = null;
            u._consequenceTag = '⚡ Sovereign Blink Teleport!';
            u._consequenceTimer = 2.2;
          } else if (node && forceCommand) {
            u._targetNodeRef = node;
            u._forcedGatherType = node.type;
            u._directMoveTimer = 0;
            u._consequenceTag = `🪓 Commanded: Cut ${node.type.toUpperCase()} → Store!`;
            u._consequenceTimer = 3.5;
          } else if (forceCommand || u.isT101s) {
            u._forcedGatherType = null;
            u._cmdTargetX = wp.x;
            u._cmdTargetY = wp.y;
            u._directMoveTimer = 14.0;
            u.targetX = wp.x;
            u.targetY = wp.y;
            u._consequenceTag = '👑 Commanded Move';
            u._consequenceTimer = 2.5;
          }

        }

      }
      return origHandleTap.call(this, sx, sy, forceCommand);
    };
  }
  const origUpdateInsp = proto.updateInspector;
  if (typeof origUpdateInsp === 'function') {
    proto.updateInspector = function () {
      const res = origUpdateInsp.call(this), u = this.getSelectedUnit();
      if (u && typeof document !== 'undefined') {
        const nameEl = document.getElementById('selName'), roleEl = document.getElementById('selRole'), walletEl = document.getElementById('selWalletText');
        const ageVal = Math.floor(u.age ?? 20), stage = ageVal < 4 ? 'Infant' : ageVal < 11 ? 'Child' : ageVal < 18 ? 'Youth' : 'Adult';
        const tribe = u.tribeName || (this.enemies && this.enemies.includes(u) ? 'Rival Clan' : 'Aethelgard');
        const displayTitle = u.greatTitle || u.name || 'Citizen';
        if (nameEl) nameEl.textContent = `${displayTitle} (${ageVal}y ${stage} • ${u.gender === 'female' ? '♀' : '♂'} • ${tribe})`;
        if (walletEl) {
          walletEl.textContent = `👛 ${Math.round(u.walletGold || 0)}🪙 • 📘K:${Math.round(u.knowledge || 30)} 🧠U:${Math.round(u.understanding || 30)} 🦉W:${Math.round(u.wisdom || 30)} • 🏆Renown:${Math.round(u.renown || 10)} • 🎯H:${Math.round(u.headHp ?? 100)}% 💪A:${Math.round(u.armHp ?? 100)}% 🦵L:${Math.round(u.legHp ?? 100)}% 🛡️:${Math.round(u.shieldHp ?? 100)}%`;
          if (u.bender) walletEl.textContent += ` • ✨Chi:${Math.round(u.chi ?? 8)}/${u.maxChi || 8} 🫁O₂:${Math.round(u.o2Breath ?? 100)}% ⚡ATP:${Math.round(u.energy ?? 80)}%`;
          if (u.weaponType === 'bow' || u.isArcher || (u.weaponLabel && u.weaponLabel.toLowerCase().includes('bow'))) walletEl.textContent += ` • 🏹:${Math.round(u.ammo ?? 12)}/${u.maxAmmo || 12}`;
          walletEl.textContent += ` • 🗡️"${u.heirloomName || 'Oathkeeper'}" (${Math.round(u.weaponDurability ?? 100)}%)`;
          walletEl.textContent += ` • 🌡️${(u.bodyTemp ?? 37.0).toFixed(1)}°C ❤️${Math.round(u.heartRate ?? 72)}BPM 💧H₂O:${Math.round(u.hydration ?? 92)}% ⚖️Bal:${Math.round(u.balance ?? 100)}%`;
        }
        if (roleEl) {
          const lv = u.level || 1;
          const rk = u.rankTitle || 'Novice';
          const xp = Math.floor(u.xp || 0);
          const pathStr = u.chosenLifePath || 'Path of Mastery';
          const masteryStr = ((u.understanding || 0) >= 35 || u.isT101s || lv >= 2) ? '🐉 1-vs-10 Mastery' : '⚔️ Training';
          const pregStr = (u.gender === 'female' && u.isPregnant) ? ` • 🤰 Pregnant Woman (${Math.round((u.pregnancyProgress || 0) * 100)}%)` : '';
          roleEl.textContent = `⭐ Lv.${lv} ${rk} (${xp}/${lv * 100} XP) • ${pathStr} • ${masteryStr}${pregStr} • 🥋H:${u.wlHealth || 0} A:${u.wlAttack || 0} D:${u.wlDefense || 0} E:${u.wlEvade || 0} | ${u._roleBadge || u._motiveBadge || 'Ready'}`;
          roleEl.textContent += ` • 😊${Math.round(u.syxHappiness ?? 78)}% ⚖️${Math.round(u.syxLoyalty ?? 80)}% 🚩Morale:${Math.round(u.divisionMorale ?? 92)}% • ${u.lineageText || 'Lineage: House of Vael'}`;
        }

      }
      return res;
    };
  }

  const origUpdate = proto.update;
  if (typeof origUpdate === 'function') {
    for (const fnName of ['constructBuilding', 'buildFromBlueprint']) { const origFn = proto[fnName]; if (typeof origFn === 'function') { proto[fnName] = function (...args) { this._playerManualBuildWindow = 0.5; return origFn.apply(this, args); }; } }
    proto.update = function (dt) {
      this._worldOrder = worldOrder;
      this._physicsEngine = physicsEngine;
      const safeDt = Number.isFinite(dt) ? Math.min(0.05, Math.max(0.001, dt)) : 0.016;
      if ((this._playerManualBuildWindow || 0) > 0) this._playerManualBuildWindow = Math.max(0, this._playerManualBuildWindow - safeDt);
      if (this.simSpeed === 0) {
        try { origUpdate.call(this, safeDt); } catch (e) { console.warn('[OneRing] core update error:', e); }
        return;
      }
      physicsEngine.stepTimeDilation(safeDt);
      const timeScale = physicsEngine.getTimeScale();
      const dilatedDt = safeDt * timeScale;
      const simDt = Math.min(0.08, dilatedDt * (this.simSpeed || 1));
      try { worldOrder.organizeCityLayouts(this); } catch (e) { console.warn('[OneRing] layout error:', e); }
      try { origUpdate.call(this, dilatedDt); } catch (e) { console.warn('[OneRing] core update error:', e); }
      try { worldOrder.stepWorldOrderAndLifecycle(this, simDt); } catch (e) { console.warn('[OneRing] lifecycle error:', e); }
      try { footpaths.updateTraffic(this.villagers, simDt); } catch (e) { console.warn('[OneRing] footpaths error:', e); }
      // Fixed-timestep 60Hz physics accumulator without double-stepping on >60Hz monitors
      const fixedStep = 1 / 60;
      this._physAccum = Math.min(fixedStep * 3, (this._physAccum || 0) + simDt);
      let physSteps = 0;
      while (this._physAccum >= fixedStep && physSteps < 3) {
        try { physicsEngine.stepWorldPhysics(this, fixedStep, footpaths); } catch (e) { console.warn('[OneRing] physics error:', e); }
        try { worldOrder.enforceSolidBuildingCollisions(this, fixedStep); } catch (e) { console.warn('[OneRing] bldg collision error:', e); }
        this._physAccum -= fixedStep;
        physSteps++;
      }
      if (physSteps === 0) {
        const subStepDt = this._physAccum;
        this._physAccum = 0;
        try { physicsEngine.stepWorldPhysics(this, subStepDt, footpaths); } catch (e) { console.warn('[OneRing] physics error:', e); }
        try { worldOrder.enforceSolidBuildingCollisions(this, subStepDt); } catch (e) { console.warn('[OneRing] bldg collision error:', e); }
      }
    };
  }
const origSpectateAICapital = proto.spectateAICapital;
if (typeof origSpectateAICapital === 'function') {
  proto.spectateAICapital = function (aiId) {
    this.duelCamActive = false;
    if (this.cam) {
      this.cam.followSelected = false;
    }
const result = origSpectateAICapital.call(this, aiId);
  if (typeof document !== 'undefined') {
    const dipPanel = document.getElementById('diplomacyPanel');
    if (dipPanel) dipPanel.classList.add('hidden');
    document.querySelectorAll('.fixed.inset-0').forEach((overlay) => {
      if (overlay && overlay.tagName !== 'CANVAS' && !overlay.classList.contains('hidden')) overlay.classList.add('hidden');
    });
  }
    const ai = Array.isArray(this.aiPlayers) ? this.aiPlayers.find((a) => a && a.id === aiId) : null;
    if (ai && this.cam) {
      this.cam.targetX = ai.x;
      this.cam.targetY = ai.y || 2320;
      if ((this.cam.targetZoom || 1) < 0.85) {
        this.cam.targetZoom = 1.15;
      }
    }
    if (typeof this.updateZoomHUD === 'function') {
      this.updateZoomHUD();
    }
    return result;
  };
}
  
const origFocusWorldBoss = proto.focusWorldBoss;
  if (typeof origFocusWorldBoss === 'function') {
    proto.focusWorldBoss = function () {
if (Array.isArray(this.worldBosses)) {
for (const b of this.worldBosses) {
if (b && b.y > 3100) {
b.y = 2280 + ((b.id || 0) % 3) * 140;
}
}
}
this.duelCamActive = false;
if (this.cam) {
this.cam.followSelected = false;
if (this.cam.targetZoom < 0.75) {
this.cam.targetZoom = 1.15;
}
}
const result = origFocusWorldBoss.call(this);
if (typeof this.updateZoomHUD === 'function') {
  this.updateZoomHUD();
} else if (typeof document !== 'undefined') {
  const followEl = document.getElementById('followCamBtnText');
  if (followEl) followEl.textContent = `Follow: ${this.cam && this.cam.followSelected ? 'ON' : 'OFF'}`;
  const zoomEl = document.getElementById('zoomPresetBtnText');
  if (zoomEl && this.cam) {
    const pct = Math.round(this.cam.targetZoom * 100);
    const tag = pct <= 50 ? 'Map' : pct >= 210 ? 'Micro' : pct >= 145 ? 'Duel' : 'RTS';
    zoomEl.textContent = `${pct}% ${tag}`;
  }
  const slider = document.getElementById('zoomRangeSlider');
  if (slider && this.cam && !this.globeMode) {
    slider.value = Math.round(this.cam.targetZoom * 100);
  }
}
return result;
};
  }

  const origResolvePhysics = proto.resolveUnitPhysics;
  if (typeof origResolvePhysics === 'function') {
    proto.resolveUnitPhysics = function (u, dt, isEnemy) {
      origResolvePhysics.call(this, u, dt, isEnemy);
      physicsEngine.resolveMassCollisions(this, u, dt);
    };
  }

  const origApplyKnockback = proto.applyKnockback;
  if (typeof origApplyKnockback === 'function') {
    proto.applyKnockback = function (target, fromX, fromY, force = 160) { worldOrder.dropCarriedCargoOnImpact(target, force);
      const reflex = physicsEngine.triggerCombatReflexOnImpact(this, target, fromX, fromY, force);
      if (reflex === 'dodged') return;

      const mass = physicsEngine.getUnitMass(target);
      const blockMult = reflex === 'blocked' ? 0.28 : 1.0;
      const scaledForce = (force * blockMult) / Math.pow(mass, 0.65);
      origApplyKnockback.call(this, target, fromX, fromY, scaledForce);

      if (target && !target.invincible && reflex !== 'blocked') {
        const lift = Math.min(280, Math.max(65, scaledForce * 0.72));
        target.vz = Math.max(target.vz || 0, lift);
        if (force >= 185 && !target.isBoss) {
          const dirSign = wrapDX(fromX, target.x) >= 0 ? 1 : -1;
          target._tumbleVel = dirSign * Math.min(14, 7.5 + (force - 185) * 0.03);
        }
        if (force >= 120) { worldOrder.resolveAnatomicalHitZone(this, null, target, Math.round(force * 0.14)); }
        if (force >= 220) {
          physicsEngine.addDirectionalShake(
            Math.min(10, force / 45),
            wrapDX(fromX, target.x),
            target.y - fromY,
            force >= 260 ? Math.min(0.036, (force - 220) * 0.00022) : 0
          );
        }
      }
    };
  }

  const origRenderTerrain = proto.renderContinentsAndRiver;
  if (typeof origRenderTerrain === 'function') {
    proto.renderContinentsAndRiver = function (ctx, invTilt) {
      this._physicsEngine = physicsEngine;
      this._worldOrder = worldOrder;
      if (physicsEngine.camShakeIntensity > 0.1) {
        ctx.translate(physicsEngine.camShakeX, physicsEngine.camShakeY);
      }

      const savedGalleys = this.warGalleys;
      const savedBridges = this.stoneBridges;

      this._useEnhancedBiomeRenderer = true;
      this.warGalleys = [];
      this.stoneBridges = [];

      try {
        origRenderTerrain.call(this, ctx, invTilt);
      } finally {
        this.warGalleys = savedGalleys;
        this.stoneBridges = savedBridges;
      }

      const timeSec = this.time || 0;

      biomeRenderer.drawEarthBiomesInViewport(
        ctx,
        this.cam,
        this.canvas.width,
        this.canvas.height,
        invTilt,
        timeSec
      );

      try { footpaths.drawVisiblePaths(ctx, this.cam, this.canvas.width, this.canvas.height); } catch (e) {}
      worldOrder.drawCityBoulevardsAndPlazas(ctx, this, invTilt);

      const viewHalfW = (this.canvas.width * 0.65) / this.cam.zoom;
      const rY = RIVER_Y - this.cam.y;

      if (Array.isArray(this.warGalleys)) {
        for (const g of this.warGalleys) {
          const gx = wrapDX(this.cam.x, g.x);
          if (Math.abs(gx) <= viewHalfW + 120) {
            const gy = g.y - this.cam.y;
            const nearBridge =
              Array.isArray(this.stoneBridges) &&
              this.stoneBridges.some((br) => Math.abs(wrapDX(g.x, br.x)) < 58);

            envBank.drawIsometricWarGalley(
              ctx,
              g,
              gx,
              gy,
              invTilt,
              timeSec,
              this.showFloatingBadges !== false && !nearBridge
            );
          }
        }
      }

      if (Array.isArray(this.stoneBridges)) {
        const bridgeUnits = [];
        if (Array.isArray(this.villagers)) {
          for (let i = 0; i < this.villagers.length; i++) {
            const u = this.villagers[i];
            if (u && u.hp > 0 && Math.abs(u.y - RIVER_Y) < 68) bridgeUnits.push(u);
          }
        }
        if (Array.isArray(this.enemies)) {
          for (let i = 0; i < this.enemies.length; i++) {
            const u = this.enemies[i];
            if (u && u.hp > 0 && Math.abs(u.y - RIVER_Y) < 68) bridgeUnits.push(u);
          }
        }
        for (const br of this.stoneBridges) {
          const bx = wrapDX(this.cam.x, br.x);
          if (Math.abs(bx) <= viewHalfW + 120) {
            const hasHeavyLoad = bridgeUnits.some(
              (u) =>
                Math.abs(wrapDX(u.x, br.x)) < 52 &&
                (/knight|cavalry|catapult|siege|heavy|wagon|paladin|golem/i.test(String(u.type || u.role || u.kind || '')) ||
                  (u.mass || 1) > 1.2 ||
                  u.isBoss ||
                  Boolean(u.mountType))
            );
            envBank.drawIsometricBridge(ctx, bx, rY, invTilt, timeSec, hasHeavyLoad);
          }
        }
      }
    };
  }

  const origRenderGlobe = proto.render3DPlanetaryGlobe;
  if (typeof origRenderGlobe === 'function') {
    proto.render3DPlanetaryGlobe = function (ctx, w = this.canvas.width, h = this.canvas.height) {
      origRenderGlobe.call(this, ctx, w, h);
      biomeRenderer.drawGlobeEarthBreakdownHUD(ctx, w, h);
    };
  }

  const origDrawHuman = proto.drawArticulatedHuman;
  proto.drawArticulatedHuman = function (ctx, unit, dx, sy, invTilt, isEnemy) {
    if (this.cam && this.cam.zoom < 0.45 && !unit.isBoss && !unit.isT101s) {
      if (typeof origDrawHuman === 'function') {
        origDrawHuman.call(this, ctx, unit, dx, sy, invTilt, isEnemy);
      }
      return;
    }

    if (this.selectedIds && this.selectedIds.includes(unit.id)) {
      ctx.save();
      ctx.translate(dx, sy);
      ctx.scale(1, invTilt);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 3, 15, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const effectiveLightMode =
      (this.lightingMode === 2 || this.lightingMode === 3) ? this.lightingMode :
      (worldOrder.lightingMode === 'night') ? 2 :
      (worldOrder.lightingMode === 'dusk' || this.lightingMode === 1) ? 1 : 0;

    villagerBank.drawGameUnit(
      ctx,
      unit,
      dx,
      sy,
      invTilt,
      isEnemy,
      this.time || 0,
      this.showFloatingBadges !== false,
      effectiveLightMode
    );
    worldOrder.drawUnitOverlay(ctx, unit, dx, sy, invTilt, this.time || 0); if (this.showFloatingBadges !== false && (((unit._consequenceTimer || 0) > 0 && unit._consequenceTag) || (isEnemy ? unit._motiveBadge : unit._roleBadge))) {
ctx.save();
ctx.translate(dx, sy);
ctx.scale(1, invTilt);
ctx.font = 'bold 9.5px Inter, sans-serif';
ctx.textAlign = 'center';
const label = ((unit._consequenceTimer || 0) > 0 && unit._consequenceTag) ? unit._consequenceTag : (isEnemy ? unit._motiveBadge : unit._roleBadge);
ctx.fillStyle = (unit._consequenceTimer || 0) > 0 ? (label.includes('Remorse') ? '#fda4af' : '#93c5fd') : '#fde047';
const isPriority = !!(unit.isBoss || unit.hasOneRing || (this.selectedIds && this.selectedIds.includes(unit.id)) || (unit._consequenceTimer || 0) > 0); const smartY = worldOrder.resolveSmartLabelY(dx, sy - 52, Math.max(70, (label || '').length * 5.5), isPriority); if (smartY !== null) ctx.fillText(label, 0, smartY - sy);
ctx.restore();
    }

    if (unit.customTool || unit.customMagic) {
      ctx.save();
      ctx.translate(dx, sy);
      ctx.scale(1, invTilt);
      if (unit.customTool) {
        ctx.fillStyle = unit.customTool.color || '#fbbf24';
        ctx.beginPath();
        ctx.arc((unit.facing || 1) * 10, -14, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (unit.customMagic) {
        ctx.strokeStyle = unit.customMagic.color || '#c084fc';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, -16, 17 + Math.sin((this.time || 0) * 4 + (unit.id || 0)) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  };

  const origRenderCombatVFX = proto.renderCombatAndArrowVFX;
  if (typeof origRenderCombatVFX === 'function') {
    proto.renderCombatAndArrowVFX = function (ctx, invTilt) {
      physicsEngine.drawPhysicsVFX(ctx, this, invTilt);
      origRenderCombatVFX.call(this, ctx, invTilt);
      combatVFX.drawEnhancedCombatVFX(ctx, this, invTilt);
    };
  }

  proto.drawBuilding = function (ctx, building, dx, sy, invTilt) {
    if (!building._footprintStamped) {
      building._footprintStamped = true;
      footpaths.stampBuilding(building.x, building.y, building.radius || 44);
    }
    if (building.auraColor) {
      ctx.save();
      ctx.translate(dx, sy);
      ctx.scale(1, invTilt);
      ctx.globalAlpha = 0.28 + 0.1 * Math.sin((this.time || 0) * 3 + (building.id || 0));
      ctx.strokeStyle = building.auraColor;
      ctx.lineWidth = 2.5;
      const r = building.radius || 28;
      ctx.beginPath();
      ctx.ellipse(0, 4, r * 1.35, r * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const shakeAmp = Math.min(1, (building._hitShake || 0) * 2.2);
    const shakeX = shakeAmp > 0.01 ? Math.sin((this.time || 0) * 60) * 4.0 * shakeAmp : 0;
    const shakeY = shakeAmp > 0.01 ? Math.cos((this.time || 0) * 50) * 1.8 * shakeAmp : 0;
const leanAngle = building._leanAngle || 0;
  if (leanAngle) {
    ctx.save();
    ctx.translate(dx + shakeX, sy);
    ctx.rotate(leanAngle);
    ctx.translate(-(dx + shakeX), -sy);
  }
  const timeSec = this.time || 0;
  const prog = typeof building.constructionProgress === 'number' ? building.constructionProgress : 1.0;
  if (worldOrder.syxCutawayRooms && prog >= 0.995) {
    worldOrder.drawSongsOfSyxCutawayInterior(ctx, building, dx + shakeX, sy + shakeY, invTilt, timeSec);
  } else envBank.drawGameBuilding(
      ctx,
      building,
      dx + shakeX,
      sy,
      invTilt,
      this.time || 0,
      Boolean(this.showFloatingBadges)
    );
if (leanAngle) ctx.restore();
  worldOrder.drawConstructionScaffolding(ctx, building, dx + shakeX, sy, invTilt, this.time || 0);
  if ((building.hp ?? 500) <= 0 && !building._collapsed) {
    worldOrder.triggerStructureCollapse(this, building, 'Siege');
    return;
  }
  const maxHp = building.maxHp || 600, hp = Math.max(0, Math.min(maxHp, building.hp ?? maxHp)), hpRatio = hp / maxHp;
  ctx.save();
  ctx.translate(dx + shakeX, sy);
  ctx.scale(1, invTilt);
  if (hpRatio < 0.85) {
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, -26);
    ctx.lineTo(-3, -18);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-2, -4);
    ctx.stroke();
  }
  if (hpRatio < 0.75 || (building._scorchTimer || 0) > 0) {
    for (let f = 0; f < (hpRatio < 0.4 ? 3 : 2); f++) {
      const fx = (f - 0.5) * 14, fy = -18 - (f % 2) * 8, smokeH = ((this.time || 0) * 22 + f * 11) % 24;
      ctx.fillStyle = 'rgba(68, 64, 60, 0.48)';
      ctx.beginPath();
      ctx.arc(fx, fy - 10 - smokeH, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.88)';
      ctx.beginPath();
      ctx.arc(fx, fy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(fx, fy + 1, 3, 0, Math.PI * 2);
      ctx.fill();
    }

  }
  const barW = 62, barY = (building.constructionProgress ?? 1) < 0.995 ? -68 : -54;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = hpRatio < 0.35 ? '#ef4444' : '#64748b';
  ctx.lineWidth = 1.2;
  ctx.fillRect(-barW * 0.5, barY, barW, 6.5);
  ctx.strokeRect(-barW * 0.5, barY, barW, 6.5);
  ctx.fillStyle = hpRatio > 0.65 ? '#22c55e' : hpRatio > 0.35 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(-barW * 0.5 + 1, barY + 1, Math.round((barW - 2) * hpRatio), 4.5);
  ctx.font = 'bold 8.5px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = hpRatio < 0.5 ? '#fca5a5' : '#f8fafc';
  ctx.fillText(`${building.name || 'Structure'} • ❤️ ${Math.ceil(hp)}/${maxHp} HP${building._leanAngle ? ` • 🧱 ∠${Math.round(Math.abs(building._leanAngle) * (180 / Math.PI))}° Lean` : ''}`, 0, barY - 3);
  ctx.restore();
};

  proto.drawResourceNode = function (ctx, node, dx, sy, invTilt) {
    const isTree = node && (node.type === 'wood' || node.type === 'tree' || node.kind === 'tree');
    if (isTree && ctx) {
      const ambient = Math.sin((this.time || 0) * 2.2 + (node.x || 0) * 0.04) * Math.min(0.08, 0.02 + ((worldOrder && worldOrder.windSpeed) || 12) * 0.0018);
      const springAngle = typeof node._springAngle === 'number' ? node._springAngle : ambient;
      const totalRot = Math.max(-0.42, Math.min(0.42, springAngle + ambient * 0.35));
      ctx.save();
      ctx.translate(dx, sy);
      ctx.rotate(totalRot);
      ctx.translate(-dx, -sy);
      envBank.drawGameResourceNode(ctx, node, dx, sy, invTilt, this.time || 0);
      ctx.restore();
    } else {
      envBank.drawGameResourceNode(ctx, node, dx, sy, invTilt, this.time || 0);
    }
  };

  proto.drawSiegeEngine = function (ctx, s, sx, sy, invTilt) {
    envBank.drawGameSiegeEngine(
      ctx,
      s,
      sx,
      sy,
      invTilt,
      this.time || 0,
      this.showFloatingBadges !== false
    );
  };
}
