import {
  WORLD_W,
  WORLD_H,
  RIVER_Y,
  getEarthTerrainAt,
  getTerrainSlopeAt,
  wrapX,
  wrapDX,
} from './constants.js';
import { drawIsometricRockMonolith } from './sprites.js';
import { blenderAssets } from './blender_assets.js';

export class SovereignPhysicsEngine {
  constructor() {
    this.gravity = 580;
    this.restitution = 0.34;
    this.camShakeX = 0;
    this.camShakeY = 0;
    this.camShakeVx = 0;
    this.camShakeVy = 0;
    this.camShakeIntensity = 0;
    this.camZoomPunch = 0;
    this.camZoomPunchVel = 0;
    this.timeDilationTimer = 0;
    this.timeDilationScale = 1.0;
    this.dustRings = [];
    this.seismicWaves = [];
    this.rockDebris = [];
    this.stoneSpires = [];
    this.leafParticles = [];
    this.footprints = [];
    this.footstepPuffs = [];
    this.airVortices = [];
    this.earthBoulders = [];
    this.smokePuffs = [];
    this.groundDecals = [];
    this.waterStreams = [];
    this.iceShards = [];
    this.chainLightningArcs = [];
    this.afterimageGhosts = [];
    this.skidMarks = [];
    this.rainSplashes = [];
    this.blenderVfxBursts = [];
    this.grassTufts = new Map();
  }

  getTimeScale() {
    return this.timeDilationTimer > 0 ? this.timeDilationScale : 1.0;
  }

  stepTimeDilation(realDt) {
    if (this.timeDilationTimer > 0) {
      this.timeDilationTimer = Math.max(0, this.timeDilationTimer - Math.min(0.05, realDt));
      if (this.timeDilationTimer <= 0) this.timeDilationScale = 1.0;
    }
  }

  spawnBlenderVfx(vfxKey, x, y, scale = 1.15, duration = 0.58) {
    if (!vfxKey) return;
    if (this.blenderVfxBursts.length >= 24) this.blenderVfxBursts.shift();
    this.blenderVfxBursts.push({
      key: vfxKey,
      x: wrapX(x),
      y,
      scale,
      life: duration,
      maxLife: duration,
    });
  }

  spawnAfterimage(unit, color = null) {
    if (!unit) return;
    if (this.afterimageGhosts.length >= 48) this.afterimageGhosts.shift();
    const tint = color || (
      unit.hasOneRing ? '#facc15' :
      unit.bender === 'fire' ? '#fb923c' :
      unit.bender === 'water' ? '#38bdf8' :
      unit.bender === 'air' ? '#e2e8f0' :
      unit.bender === 'earth' ? '#a3e635' :
      unit.color || '#60a5fa'
    );
    this.afterimageGhosts.push({
      x: unit.x,
      y: unit.y,
      z: unit.z || 0,
      facing: unit.facing || 1,
      scale: (unit.hasOneRing ? 1.28 : 1.0) * (unit.childScale || 1.0),
      lean: unit._accelLean || 0,
      color: tint,
      life: 0.28,
      maxLife: 0.28,
    });
  }

  spawnIcePatch(x, y, radius = 34) {
    if (this.groundDecals.length >= 52) this.groundDecals.shift();
    this.groundDecals.push({
      x: wrapX(x),
      y,
      type: 'ice',
      radius,
      life: 16,
      maxLife: 16,
    });
  }

  triggerSwordClash(game, attacker, defender) {
    if (!game || !attacker || !defender) return false;
    const midX = wrapX(attacker.x + wrapDX(attacker.x, defender.x) * 0.5);
    const midY = (attacker.y + defender.y) * 0.5;
    // Brief anime sword-lock slow-mo + directional zoom-in punch
    this.timeDilationTimer = Math.max(this.timeDilationTimer, 0.18);
    this.timeDilationScale = 0.22;
    this.addDirectionalShake(9.5, wrapDX(attacker.x, defender.x), defender.y - attacker.y, 0.048);

    // Push both combatants backward in a dual skid kicking up dust clouds
    const dx = wrapDX(attacker.x, defender.x);
    const dy = defender.y - attacker.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / dist;
    const ny = dy / dist;
    attacker.kx = (attacker.kx || 0) - nx * 135;
    attacker.ky = (attacker.ky || 0) - ny * 85;
    defender.kx = (defender.kx || 0) + nx * 135;
    defender.ky = (defender.ky || 0) + ny * 85;
    attacker._hitStopTimer = Math.max(attacker._hitStopTimer || 0, 0.075);
    defender._hitStopTimer = Math.max(defender._hitStopTimer || 0, 0.075);

    this.spawnLandingDust(attacker.x, attacker.y, 1.0, 'rgba(226, 232, 240, 0.65)');
    this.spawnLandingDust(defender.x, defender.y, 1.0, 'rgba(226, 232, 240, 0.65)');
    this.spawnBlenderVfx('shield_shatter', midX, midY - 12, 0.95, 0.45);
    this.impulseClothRadial(game, midX, midY, 180, 2.2);

    if (Array.isArray(game.parryRings) && game.parryRings.length < 34) {
      game.parryRings.push({ x: midX, y: midY - 14, radius: 6, maxRadius: 48, life: 0.36, color: '#fef08a' });
    }
    if (Array.isArray(game.clashSparks)) {
      for (let s = 0; s < 14; s++) {
        if (game.clashSparks.length >= 90) game.clashSparks.shift();
        const ang = (s / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const spd = 95 + Math.random() * 145;
        game.clashSparks.push({
          x: midX,
          y: midY - 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.6 - 55,
          life: 0.34 + Math.random() * 0.14,
          color: s % 3 === 0 ? '#ffffff' : (s % 2 === 0 ? '#facc15' : '#fb923c'),
        });
      }
    }
    game.sfx?.play?.('parry');
    if (game.mode3D && game._renderer3d?.spawnDamagePopup3D) {
      game._renderer3d.spawnDamagePopup3D(midX, midY, '⚔️ CLASH PARRY!', '#fef08a');
    }
    if (typeof game.spawnFloatText === 'function' && (attacker.isT101s || defender.isT101s || attacker.isBoss || defender.isBoss)) {
      game.spawnFloatText(midX, midY - 34, '⚔️ CLASH PARRY!', '#fef08a');
    }
    return true;
  }

  impulseClothRadial(game, cx, cy, radius = 190, strength = 2.0) {
    if (!game) return;
    const applyChain = (nodes, anchorX, anchorY) => {
      if (!Array.isArray(nodes) || nodes.length < 2) return;
      const dx = wrapDX(cx, anchorX);
      const dy = anchorY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist >= radius) return;
      const falloff = 1 - dist / radius;
      const len = Math.max(1, dist);
      const pushX = (dx / len) * strength * falloff * 14;
      const pushY = (dy / len) * strength * falloff * 8;
      for (let i = 1; i < nodes.length; i++) {
        nodes[i].x = wrapX(nodes[i].x + pushX * (i / nodes.length));
        nodes[i].y += pushY * (i / nodes.length);
      }
    };
    for (const list of [game.villagers, game.enemies]) {
      if (!Array.isArray(list)) continue;
      for (const u of list) {
        if (u && u._cloakNodes) applyChain(u._cloakNodes, u.x, u.y);
      }
    }
    if (Array.isArray(game.buildings)) {
      for (const b of game.buildings) {
        if (b && b._bannerNodes) applyChain(b._bannerNodes, b.x, b.y);
      }
    }
    if (Array.isArray(game.warGalleys)) {
      for (const g of game.warGalleys) {
        if (g && g._bannerNodes) applyChain(g._bannerNodes, g.x, g.y);
      }
    }
  }

  getUnitMass(u) {
    if (!u) return 1.0;
    if (u.isBoss) return 10.0;
    if (u.isT101s) return 3.5;
    if (u.bender === 'earth') return 2.3;
    if (u.isWraith) return 2.8;
    if (u.fightingStyle === 'juggernaut') return 2.4;
    if (u.fightingStyle === 'phalanx') return 1.9;
    if (u.childScale && u.childScale < 0.85) return 0.6;
    return 1.0;
  }

  addCameraShake(amount = 6) {
    this.addDirectionalShake(amount, 0, 0, 0);
  }

  addDirectionalShake(amount = 6, dirX = 0, dirY = 0, zoomPunch = 0) {
    const clamped = Math.min(18, Math.max(0, amount));
    this.camShakeIntensity = Math.min(18, this.camShakeIntensity + clamped);
    const len = Math.hypot(dirX, dirY);
    const ang = len > 0.01 ? Math.atan2(dirY, dirX) : Math.random() * Math.PI * 2;
    this.camShakeVx += Math.cos(ang) * clamped * 28;
    this.camShakeVy += Math.sin(ang) * clamped * 28;
    if (zoomPunch) {
      this.camZoomPunch = Math.max(-0.04, Math.min(0.08, this.camZoomPunch + zoomPunch));
    }
  }

  spawnWallSlamImpact(x, y, nx = 0, ny = 1, speed = 160) {
    this.spawnLandingDust(x, y, Math.min(2.2, speed / 110), 'rgba(214, 211, 209, 0.65)');
    const count = Math.min(10, Math.max(4, Math.round(speed / 35)));
    for (let i = 0; i < count; i++) {
      if (this.rockDebris.length > 90) this.rockDebris.shift();
      const spread = (Math.random() - 0.5) * 1.4;
      const baseAng = Math.atan2(ny, nx) + spread;
      const spd = 45 + Math.random() * 85;
      this.rockDebris.push({
        x: wrapX(x),
        y,
        z: 8 + Math.random() * 12,
        vx: Math.cos(baseAng) * spd,
        vy: Math.sin(baseAng) * spd * 0.65,
        vz: 75 + Math.random() * 85,
        size: 2.5 + Math.random() * 3.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
      });
    }
    this.addDirectionalShake(Math.min(7, speed / 42), -nx, -ny, speed > 210 ? 0.025 : 0);
  }

  impulseTreesRadial(game, cx, cy, radius = 150, strength = 1.6) {
    if (!game || !Array.isArray(game.resourcesNodes)) return;
    this.impulseClothRadial(game, cx, cy, radius * 1.25, strength);
    for (let i = 0; i < game.resourcesNodes.length; i++) {
      const n = game.resourcesNodes[i];
      if (!n || (n.type !== 'tree' && n.type !== 'wood' && n.kind !== 'tree')) continue;
      const dx = wrapDX(cx, n.x);
      const dy = n.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < radius) {
        const falloff = 1 - dist / radius;
        const sign = dx >= 0 ? 1 : -1;
        n._springVel = (n._springVel || 0) + sign * strength * falloff * 2.2;
        if (Math.random() < 0.7 && this.leafParticles.length < 75) {
          this.spawnTreeLeaves(n.x, n.y - 24, sign * 35 * falloff, 2);
        }
      }
    }
  }

  spawnTreeLeaves(x, y, windVx = 14, count = 2) {
    const colors = ['#4ade80', '#22c55e', '#84cc16', '#eab308'];
    for (let i = 0; i < count; i++) {
      if (this.leafParticles.length >= 75) this.leafParticles.shift();
      this.leafParticles.push({
        x: wrapX(x + (Math.random() - 0.5) * 18),
        y: y + (Math.random() - 0.5) * 8,
        z: 18 + Math.random() * 18,
        vx: windVx + (Math.random() - 0.5) * 24,
        vy: (Math.random() - 0.5) * 12,
        vz: -12 - Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1.4 + Math.random() * 0.9,
        maxLife: 2.3,
      });
    }
  }

  spawnSmokeOrSteam(x, y, z = 14, isSteam = false, windVx = 12) {
    if (this.smokePuffs.length >= 90) this.smokePuffs.shift();
    this.smokePuffs.push({
      x: wrapX(x + (Math.random() - 0.5) * 10),
      y: y + (Math.random() - 0.5) * 6,
      z,
      vx: windVx * 0.55 + (Math.random() - 0.5) * 16,
      vy: (Math.random() - 0.5) * 8,
      vz: isSteam ? (28 + Math.random() * 20) : (22 + Math.random() * 16),
      radius: isSteam ? (5 + Math.random() * 4) : (4 + Math.random() * 3),
      isSteam,
      life: isSteam ? 1.15 : 1.35,
      maxLife: isSteam ? 1.15 : 1.35,
    });
  }

  spawnGroundDecal(x, y, type = 'scorch', radius = 22) {
    if (this.groundDecals.length >= 45) this.groundDecals.shift();
    this.groundDecals.push({
      x: wrapX(x),
      y,
      type,
      radius,
      life: type === 'puddle' ? 14 : 10,
      maxLife: type === 'puddle' ? 14 : 10,
    });
  }

  spawnWaterSourceStream(game, caster) {
    if (!caster || !game) return;
    const nearRiver = Math.abs(caster.y - RIVER_Y) < 260;
    let srcX = caster.x;
    let srcY = nearRiver ? RIVER_Y : caster.y + 42;
    if (!nearRiver) {
      const puddle = this.groundDecals.find(d => d.type === 'puddle' && Math.hypot(wrapDX(caster.x, d.x), caster.y - d.y) < 180);
      if (puddle) { srcX = puddle.x; srcY = puddle.y; }
    }
    if (this.waterStreams.length >= 12) this.waterStreams.shift();
    this.waterStreams.push({
      srcX,
      srcY,
      dstX: wrapX(caster.x + (caster.facing || 1) * 52),
      dstY: caster.y,
      caster,
      life: 0.72,
      maxLife: 0.72,
    });
    this.spawnGroundDecal(wrapX(caster.x + (caster.facing || 1) * 34), caster.y, 'puddle', 24);
    this.spawnBlenderVfx('tsunami_wave', wrapX(caster.x + (caster.facing || 1) * 44), caster.y, 1.05, 0.56);
    const _isFrostNow = game.weatherMode === 3 || game._worldOrder?.weatherMode === 'frost' || caster.subElement === 'ice' || getEarthTerrainAt(caster.x, caster.y)?.type === 'iceTundra';
    if (_isFrostNow) {
      this.spawnIcePatch(wrapX(caster.x + (caster.facing || 1) * 46), caster.y, 38);
    }
    // Cross-Element Combo: Water + Fire Scorch -> Rising Steam Cloud!
    const windVx = game._worldOrder?.windVx || 12;
    for (let i = this.groundDecals.length - 1; i >= 0; i--) {
      const dec = this.groundDecals[i];
      if (dec.type === 'scorch' && Math.hypot(wrapDX(caster.x, dec.x), caster.y - dec.y) < 95) {
        for (let s = 0; s < 5; s++) this.spawnSmokeOrSteam(dec.x, dec.y, 6, true, windVx);
        this.groundDecals.splice(i, 1);
      }
    }
  }

  spawnAirVortex(game, caster) {
    if (!caster) return;
    if (this.airVortices.length >= 10) this.airVortices.shift();
    this.airVortices.push({
      x: caster.x,
      y: caster.y,
      radius: 115,
      strength: 380,
      life: 1.35,
      maxLife: 1.35,
      caster,
    });
    this.impulseTreesRadial(game, caster.x, caster.y, 175, 2.0);
  }

  spawnFireConvection(game, caster) {
    if (!caster) return;
    const windVx = game._worldOrder?.windVx || 14;
    const fx = wrapX(caster.x + (caster.facing || 1) * 30);
    const fy = caster.y;
    for (let s = 0; s < 3; s++) this.spawnSmokeOrSteam(fx, fy, 12 + s * 4, false, windVx);
    // Cross-Element Combo: Fire hitting Water Puddle -> Steam; Lightning Mastery + Wet Foes -> Chain Electrocution!
    let hitPuddle = false;
    for (let i = this.groundDecals.length - 1; i >= 0; i--) {
      const dec = this.groundDecals[i];
      if (dec.type === 'puddle' && Math.hypot(wrapDX(fx, dec.x), fy - dec.y) < 70) {
        hitPuddle = true;
        for (let s = 0; s < 5; s++) this.spawnSmokeOrSteam(dec.x, dec.y, 6, true, windVx);
        this.groundDecals.splice(i, 1);
      }
    }
    if (!hitPuddle) this.spawnGroundDecal(fx, fy, 'scorch', 20);
    if ((caster.subElement || caster.isT101s || game.researchedTechs?.subElemental) && game.spatialGrid) {
      const casterIsEnemy = Array.isArray(game.enemies) && game.enemies.includes(caster);
      const nearby = game.spatialGrid.query(caster.x, caster.y, 145);
      const wetFoes = [];
      for (const e of nearby) {
        if (!e || e === caster || e._isBuilding || e.invincible || (e.hp ?? 0) <= 0) continue;
        const eIsEnemy = Array.isArray(game.enemies) && game.enemies.includes(e);
        if (eIsEnemy === casterIsEnemy) continue;
        if (e._inRiverWater || e.inWater || (e._wetTimer || 0) > 0) {
          wetFoes.push(e);
          if (wetFoes.length >= 3) break;
        }
      }
      let prevX = caster.x;
      let prevY = caster.y - 16;
      for (const wf of wetFoes) {
        if (this.chainLightningArcs.length >= 16) this.chainLightningArcs.shift();
        this.chainLightningArcs.push({ x1: prevX, y1: prevY, x2: wf.x, y2: wf.y - 14, life: 0.28, maxLife: 0.28 });
        wf.hp = Math.max(0, (wf.hp ?? 100) - 18);
        wf.hitFlash = 0.2;
        wf._consequenceTag = '⚡ Hydro-Chain Shock (-18 HP)!';
        wf._consequenceTimer = Math.max(wf._consequenceTimer || 0, 2.0);
        prevX = wf.x;
        prevY = wf.y - 14;
      }
    }
  }

  spawnLandingDust(x, y, strength = 1.0, color = 'rgba(214, 195, 165, 0.55)') {
    if (this.dustRings.length > 48) this.dustRings.shift();
    this.dustRings.push({
      x,
      y,
      radius: 4,
      maxRadius: Math.min(48, 12 + strength * 16),
      life: 0.42,
      maxLife: 0.42,
      color,
    });
  }

  triggerCombatReflexOnImpact(game, target, fromX, fromY, force) {
    if (!target) return 'hit';
    const style = target.fightingStyle;
    const roll = Math.random();

    const dodgeChance =
      style === 'kungfu' || target.bender === 'air'
        ? 0.42
        : target.isT101s || style === 'berserker'
        ? 0.30
        : 0.16;

    const blockChance =
      style === 'phalanx' || target.bender === 'earth' || target.bender === 'water'
        ? 0.48
        : target.isT101s || style === 'onering'
        ? 0.35
        : 0.20;

    if (roll < dodgeChance && (target.dodgeAnim || 0) <= 0) {
      target.dodgeAnim = 0.38;
      const dx = wrapDX(fromX, target.x);
      const dy = target.y - fromY;
      const len = Math.max(1, Math.hypot(dx, dy));
      const perpX = -dy / len;
      const perpY = dx / len;
      const side = (target.id || 0) % 2 === 0 ? 1 : -1;
      target.kx = (target.kx || 0) + perpX * side * 145;
      target.ky = (target.ky || 0) + perpY * side * 145;
      target.vz = Math.max(target.vz || 0, 110);
      this.spawnLandingDust(target.x, target.y, 0.7);
      return 'dodged';
    }

    if (roll < dodgeChance + blockChance && (target.blockAnim || 0) <= 0) {
      target.blockAnim = 0.42;
      if (Array.isArray(game.parryRings) && game.parryRings.length < 30) {
        game.parryRings.push({
          x: target.x,
          y: target.y - 14,
          radius: 4,
          maxRadius: 28,
          life: 0.28,
          color: target.bender === 'water' || style === 'phalanx' ? '#38bdf8' : '#facc15',
        });
      }
      if (Array.isArray(game.clashSparks) && game.clashSparks.length < 60) {
        for (let s = 0; s < 4; s++) {
          game.clashSparks.push({
            x: wrapX(target.x + (Math.random() - 0.5) * 16),
            y: target.y - 12 + (Math.random() - 0.5) * 12,
            vx: (Math.random() - 0.5) * 120,
            vy: -35 - Math.random() * 75,
            life: 0.22,
            color: target.bender === 'water' ? '#bae6fd' : '#fef08a',
          });
        }
      }
      return 'blocked';
    }

    return 'hit';
  }

  triggerEarthbenderSeismicStomp(game, caster) {
    if (!caster || !game) return;
    this.addDirectionalShake(5.5, 0, 1, 0.018);
    this.impulseTreesRadial(game, caster.x, caster.y, 160, 1.9);
    this.spawnGroundDecal(caster.x, caster.y, 'crack', 28);
    this.spawnBlenderVfx('earth_pillar', wrapX(caster.x + (caster.facing || 1) * 26), caster.y, 1.15, 0.62);
    // Launch a spinning 3D ballistic rock chunk forward
    if (this.earthBoulders.length < 14) {
      const f = caster.facing || 1;
      this.earthBoulders.push({
        x: wrapX(caster.x + f * 12),
        y: caster.y,
        z: 14,
        vx: f * (115 + Math.random() * 45),
        vy: (Math.random() - 0.5) * 35,
        vz: 165 + Math.random() * 45,
        radius: 7.5 + Math.random() * 3,
        rot: 0,
        vrot: f * 10,
        life: 2.2,
        maxLife: 2.2,
      });
    }
    this.seismicWaves.push({
      x: caster.x,
      y: caster.y,
      radius: 8,
      maxRadius: 96,
      life: 0.55,
      maxLife: 0.55,
      ownerTeam: caster.team,
    });
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
      const spd = 45 + Math.random() * 65;
      this.rockDebris.push({
        x: caster.x + Math.cos(ang) * 10,
        y: caster.y + Math.sin(ang) * 6,
        z: 2 + Math.random() * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.55,
        vz: 85 + Math.random() * 75,
        size: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        life: 0.7 + Math.random() * 0.35,
        maxLife: 1.05,
      });
    }
    for (let i = 0; i < 4; i++) {
      const ang = (Math.PI * 2 * i) / 4 + (Math.random() - 0.5) * 0.5;
      const dist = 22 + Math.random() * 28;
      this.stoneSpires.push({
        x: caster.x + Math.cos(ang) * dist,
        y: caster.y + Math.sin(ang) * dist * 0.55,
        width: 11 + Math.random() * 7,
        maxHeight: 26 + Math.random() * 22,
        life: 1.15,
        maxLife: 1.15,
        isLava: false,
      });
    }
    if (game.spatialGrid) {
      const casterIsEnemy = Array.isArray(game.enemies) && game.enemies.includes(caster);
      const nearby = game.spatialGrid.query(caster.x, caster.y, 96);
      for (const entity of nearby) {
        if (!entity || entity === caster || entity._isBuilding || entity.invincible) continue;
        const entIsEnemy = Array.isArray(game.enemies) && game.enemies.includes(entity);
        if (casterIsEnemy === entIsEnemy) continue;
        if (entity.team && caster.team && entity.team === caster.team) continue;
        const dx = wrapDX(caster.x, entity.x);
        const dy = entity.y - caster.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist <= 96) {
          const falloff = 1 - dist / 96;
          const mass = this.getUnitMass(entity);
          const push = (140 * falloff) / mass;
          entity.kx = (entity.kx || 0) + (dx / dist) * push;
          entity.ky = (entity.ky || 0) + (dy / dist) * push * 0.6;
          entity.vz = Math.max(entity.vz || 0, (110 * falloff) / mass);
        }
      }
    }
  }

  stepWorldPhysics(game, dt, footpaths) {
    const totalDt = Math.min(0.05, Math.max(0.001, dt));
    const clampedDt = totalDt;
    const subSteps = 2;
    const subDt = totalDt / subSteps;

    if (Array.isArray(game.worldBosses)) {
      for (const b of game.worldBosses) {
        if (b && b.y > 3100) {
          b.y = 2280 + ((b.id || 0) % 3) * 140;
        }
      }
    }
    // Rare bending (~8%) is managed by SovereignWorldOrderEngine
    
    // Spring-damped directional camera recoil & zoom-punch
    const springK = 240;
    const springDamp = 18;
    const ax = -springK * this.camShakeX - springDamp * this.camShakeVx;
    const ay = -springK * this.camShakeY - springDamp * this.camShakeVy;
    this.camShakeVx += ax * clampedDt;
    this.camShakeVy += ay * clampedDt;
    this.camShakeX += this.camShakeVx * clampedDt;
    this.camShakeY += this.camShakeVy * clampedDt;
    this.camShakeIntensity = Math.hypot(this.camShakeX, this.camShakeY) + Math.hypot(this.camShakeVx, this.camShakeVy) * 0.025;
    if (this.camShakeIntensity < 0.08) {
      this.camShakeIntensity = 0;
      this.camShakeX = 0;
      this.camShakeY = 0;
      this.camShakeVx = 0;
      this.camShakeVy = 0;
    }
    if (Math.abs(this.camZoomPunch) > 0.0005 || Math.abs(this.camZoomPunchVel) > 0.0005) {
      const zpAcc = -180 * this.camZoomPunch - 16 * this.camZoomPunchVel;
      this.camZoomPunchVel += zpAcc * clampedDt;
      this.camZoomPunch += this.camZoomPunchVel * clampedDt;
    } else {
      this.camZoomPunch = 0;
      this.camZoomPunchVel = 0;
    }

    // Step new physics pools (leafParticles, footprints, footstepPuffs, smokePuffs, groundDecals, airVortices, earthBoulders, waterStreams, iceShards, chainLightningArcs)
    for (let i = this.leafParticles.length - 1; i >= 0; i--) {
      const lf = this.leafParticles[i];
      lf.life -= clampedDt;
      if (lf.life <= 0) { this.leafParticles.splice(i, 1); continue; }
      lf.phase += clampedDt * 5.2;
      lf.x = wrapX(lf.x + (lf.vx + Math.sin(lf.phase) * 18) * clampedDt);
      lf.y += lf.vy * clampedDt;
      lf.z = Math.max(0, lf.z + lf.vz * clampedDt);
    }
    for (let i = this.footprints.length - 1; i >= 0; i--) {
      this.footprints[i].life -= clampedDt;
      if (this.footprints[i].life <= 0) this.footprints.splice(i, 1);
    }
    for (let i = this.footstepPuffs.length - 1; i >= 0; i--) {
      const fp = this.footstepPuffs[i];
      fp.life -= clampedDt;
      if (fp.life <= 0) { this.footstepPuffs.splice(i, 1); continue; }
      fp.x = wrapX(fp.x + fp.vx * clampedDt);
      fp.y += fp.vy * clampedDt;
      fp.z = Math.max(0, fp.z + fp.vz * clampedDt);
      fp.radius += clampedDt * 6;
    }
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sm = this.smokePuffs[i];
      sm.life -= clampedDt;
      if (sm.life <= 0) { this.smokePuffs.splice(i, 1); continue; }
      sm.x = wrapX(sm.x + sm.vx * clampedDt);
      sm.y += sm.vy * clampedDt;
      sm.z += sm.vz * clampedDt;
      sm.radius += clampedDt * (sm.isSteam ? 9 : 6);
    }
    for (let i = this.groundDecals.length - 1; i >= 0; i--) {
      this.groundDecals[i].life -= clampedDt;
      if (this.groundDecals[i].life <= 0) this.groundDecals.splice(i, 1);
    }
    for (let i = this.waterStreams.length - 1; i >= 0; i--) {
      this.waterStreams[i].life -= clampedDt;
      if (this.waterStreams[i].life <= 0) this.waterStreams.splice(i, 1);
    }
    for (let i = this.iceShards.length - 1; i >= 0; i--) {
      const ic = this.iceShards[i];
      ic.life -= clampedDt;
      if (ic.life <= 0) { this.iceShards.splice(i, 1); continue; }
      ic.x = wrapX(ic.x + ic.vx * clampedDt);
      ic.y += ic.vy * clampedDt;
      ic.vz -= 260 * clampedDt;
      ic.z = Math.max(0, ic.z + ic.vz * clampedDt);
      ic.rot += ic.vrot * clampedDt;
    }
    for (let i = this.chainLightningArcs.length - 1; i >= 0; i--) {
      this.chainLightningArcs[i].life -= clampedDt;
      if (this.chainLightningArcs[i].life <= 0) this.chainLightningArcs.splice(i, 1);
    }
    for (let i = this.afterimageGhosts.length - 1; i >= 0; i--) {
      this.afterimageGhosts[i].life -= clampedDt;
      if (this.afterimageGhosts[i].life <= 0) this.afterimageGhosts.splice(i, 1);
    }
    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      this.skidMarks[i].life -= clampedDt;
      if (this.skidMarks[i].life <= 0) this.skidMarks.splice(i, 1);
    }
    for (let i = this.rainSplashes.length - 1; i >= 0; i--) {
      const rs = this.rainSplashes[i];
      rs.life -= clampedDt;
      if (rs.life <= 0) this.rainSplashes.splice(i, 1);
      else rs.radius += clampedDt * 24;
    }
    for (let i = this.blenderVfxBursts.length - 1; i >= 0; i--) {
      this.blenderVfxBursts[i].life -= clampedDt;
      if (this.blenderVfxBursts[i].life <= 0) this.blenderVfxBursts.splice(i, 1);
    }
    // Airbending radial vortices physically curve incoming parabolic arrows mid-flight!
    for (let i = this.airVortices.length - 1; i >= 0; i--) {
      const av = this.airVortices[i];
      av.life -= clampedDt;
      if (av.life <= 0) { this.airVortices.splice(i, 1); continue; }
      if (av.caster && (av.caster.hp ?? 0) > 0) { av.x = av.caster.x; av.y = av.caster.y; }
      if (Array.isArray(game.projectiles)) {
        for (const p of game.projectiles) {
          if (!p || typeof p.vx !== 'number') continue;
          const dx = wrapDX(av.x, p.x);
          const dy = p.y - av.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 4 && dist < av.radius) {
            const falloff = 1 - dist / av.radius;
            const nx = dx / dist;
            const ny = dy / dist;
            // Swirl tangentially + push radially outward to curve arrow around the Airbender
            p.vx += (nx * av.strength - ny * av.strength * 0.85) * falloff * clampedDt;
            p.vy += (ny * av.strength + nx * av.strength * 0.85) * falloff * clampedDt;
            p.vz += 140 * falloff * clampedDt;
            p.angle = Math.atan2(p.vy - p.vz, p.vx);
          }
        }
      }
    }
    // Earthbending 3D ballistic rock boulders shatter on impact
    for (let i = this.earthBoulders.length - 1; i >= 0; i--) {
      const eb = this.earthBoulders[i];
      eb.life -= clampedDt;
      eb.x = wrapX(eb.x + eb.vx * clampedDt);
      eb.y = Math.max(1320, Math.min(WORLD_H - 160, eb.y + eb.vy * clampedDt));
      eb.vz -= 420 * clampedDt;
      eb.z += eb.vz * clampedDt;
      eb.rot += eb.vrot * clampedDt;
      if (eb.z <= 0 || eb.life <= 0) {
        this.spawnLandingDust(eb.x, eb.y, 1.3);
        this.spawnGroundDecal(eb.x, eb.y, 'crack', 22);
        for (let k = 0; k < 5; k++) {
          if (this.rockDebris.length > 90) this.rockDebris.shift();
          const ang = (k / 5) * Math.PI * 2 + Math.random() * 0.5;
          this.rockDebris.push({
            x: eb.x, y: eb.y, z: 4,
            vx: Math.cos(ang) * (55 + Math.random() * 45),
            vy: Math.sin(ang) * (35 + Math.random() * 25),
            vz: 75 + Math.random() * 65,
            size: 3 + Math.random() * 3, rot: 0, vrot: 10, life: 0.75, maxLife: 0.75
          });
        }
        this.earthBoulders.splice(i, 1);
      }
    }

    for (let i = this.dustRings.length - 1; i >= 0; i--) {
      const r = this.dustRings[i];
      r.life -= clampedDt;
      if (r.life <= 0) {
        this.dustRings.splice(i, 1);
      } else {
        const t = 1 - r.life / r.maxLife;
        r.radius = 4 + (r.maxRadius - 4) * t;
      }
    }

    for (let i = this.seismicWaves.length - 1; i >= 0; i--) {
      const w = this.seismicWaves[i];
      w.life -= clampedDt;
      if (w.life <= 0) {
        this.seismicWaves.splice(i, 1);
      } else {
        const t = 1 - w.life / w.maxLife;
        w.radius = 8 + (w.maxRadius - 8) * (1 - Math.pow(1 - t, 2));
      }
    }
    for (let i = this.stoneSpires.length - 1; i >= 0; i--) {
      const s = this.stoneSpires[i];
      s.life -= clampedDt;
      if (s.life <= 0) this.stoneSpires.splice(i, 1);
    }

    for (let i = this.rockDebris.length - 1; i >= 0; i--) {
      const p = this.rockDebris[i];
      p.life -= clampedDt;
      if (p.life <= 0) {
        this.rockDebris.splice(i, 1);
      } else {
        p.x = wrapX(p.x + p.vx * clampedDt, WORLD_W);
        p.y += p.vy * clampedDt;
        p.vz -= 280 * clampedDt;
        p.z += p.vz * clampedDt;
        if (p.z < 0) {
          p.z = 0;
          p.vz = -p.vz * 0.35;
          p.vx *= 0.65;
          p.vy *= 0.65;
        }
        p.rot += p.vrot * clampedDt;
      }
    }

    if (Array.isArray(game.blackHoles) && game.blackHoles.length > 0 && game.spatialGrid) {
      for (const bh of game.blackHoles) {
        const pullR = (bh.radius || 52) * 3.6;
        const nearby = game.spatialGrid.query(bh.x, bh.y, pullR);
        for (const entity of nearby) {
          if (!entity || entity._isBuilding || entity.invincible) continue;
          const dx = wrapDX(entity.x, bh.x);
          const dy = bh.y - entity.y;
          const dist = Math.max(12, Math.hypot(dx, dy));
          if (dist > pullR) continue;

          const normX = dx / dist;
          const normY = dy / dist;
          const falloff = 1 - dist / pullR;
          const swirlForce = 210 * falloff;
          const inwardForce = 180 * falloff * falloff;

          entity.kx = (entity.kx || 0) + (normX * inwardForce - normY * swirlForce) * clampedDt * 8;
          entity.ky = (entity.ky || 0) + (normY * inwardForce + normX * swirlForce) * clampedDt * 8;

          if (dist < (bh.radius || 52) * 1.4) {
            entity.vz = Math.max(entity.vz || 0, 85 * falloff);
          }
        }
      }
    }

    const allUnits = [];
    if (Array.isArray(game.villagers)) {
      for (const u of game.villagers) allUnits.push(u);
    }
    if (Array.isArray(game.enemies)) {
      for (const e of game.enemies) allUnits.push(e);
    }

    for (let i = 0; i < allUnits.length; i++) {
      const u = allUnits[i];
        if (!u) continue;
        if (u._seismicCooldown > 0) u._seismicCooldown = Math.max(0, u._seismicCooldown - clampedDt);
        if ((u._dominoCd || 0) > 0) u._dominoCd = Math.max(0, u._dominoCd - clampedDt);
        if ((u._clashCd || 0) > 0) u._clashCd = Math.max(0, u._clashCd - clampedDt);
        u.o2Breath = Math.min(100, (Number.isFinite(u.o2Breath) ? u.o2Breath : 100) + clampedDt * (u._isSleeping ? 18 : 8));
if (u._fireCastCooldown > 0) u._fireCastCooldown = Math.max(0, u._fireCastCooldown - clampedDt);
      if (u._airCastCooldown > 0) u._airCastCooldown = Math.max(0, u._airCastCooldown - clampedDt);
      const _hasThreat = u.state === 'attack' || u.state === 'fight' || (u._outnumberedCount || 0) >= 1 || (u.kataTimer || 0) > 0;
      const _uEnergy = Number.isFinite(u.energy) ? u.energy : 80;
      const _hasBio = u.isT101s || (_uEnergy >= 24 && (u.hunger ?? 20) <= 78 && (u.chi ?? 8) >= 1 && (u.o2Breath ?? 100) >= 25);
      const wisEff = Math.max(0.55, 1.15 - ((u.wisdom || 10) * 0.02));
      if (u.bender === 'earth' && (u.hp ?? 1) > 0 && _hasThreat && (u.z || 0) <= 4 && !u._inRiverWater && !(u._seismicCooldown > 0)) {
        if (!_hasBio) {
          u._consequenceTag = '🫁 Exhausted (Low ATP/O₂) — Must Breathe, Rest & Eat!';
          u._consequenceTimer = Math.max(u._consequenceTimer || 0, 2.5);
        } else {
          if (!u.isT101s) {
            u.energy = Math.max(0, _uEnergy - 16 * wisEff);
            u.o2Breath = Math.max(0, (u.o2Breath ?? 100) - 22 * wisEff);
            u.chi = Math.max(0, (u.chi ?? 8) - 1);
            u.hunger = Math.min(100, (u.hunger ?? 20) + 12 * wisEff);
          }
          game._worldOrder?.spawnElementalSourceDraw?.(game, u, u.bender);
          u._seismicCooldown = 0.95;
          this.triggerEarthbenderSeismicStomp(game, u); }
        }
if (u.bender === 'air' && (u.hp ?? 1) > 0 && _hasThreat && !(u._airCastCooldown > 0)) {
        if (!_hasBio || (!u.isT101s && (u.o2Breath ?? 100) < 25)) {
          u._consequenceTag = '🫁 Exhausted (Low ATP/O₂) — Must Breathe, Rest & Eat!';
          u._consequenceTimer = Math.max(u._consequenceTimer || 0, 2.5);
        } else {
          u._airCastCooldown = 0.95;
          u.dodgeAnim = 0.30;
          u.vz = Math.max(u.vz || 0, 85);
          if (!u.isT101s) {
            u.energy = Math.max(0, _uEnergy - 16 * wisEff);
            u.o2Breath = Math.max(0, (u.o2Breath ?? 100) - 22 * wisEff);
            u.chi = Math.max(0, (u.chi ?? 8) - 1);
            u.hunger = Math.min(100, (u.hunger ?? 20) + 12 * wisEff);
          }
          game._worldOrder?.spawnElementalSourceDraw?.(game, u, u.bender);
          this.spawnAirVortex(game, u);
        }

      }
      if (u.bender === 'fire' && (u.hp ?? 1) > 0 && _hasThreat && !(u._fireCastCooldown > 0)) {
        if (!_hasBio) {
          u._consequenceTag = '🫁 Exhausted (Low ATP/O₂) — Must Breathe, Rest & Eat!';
          u._consequenceTimer = Math.max(u._consequenceTimer || 0, 2.5);
        } else {
          u._fireCastCooldown = 0.95;
          const _isRainNow = game._worldOrder?.weatherMode === 'rain' || game._worldOrder?.weatherMode === 'Rain' || game.weatherMode === 1 || game.weatherMode === 'Rain';
          u._firePowerScale = _isRainNow ? 0.58 : 1;
          if (!u.isT101s) {
            u.energy = Math.max(0, _uEnergy - 16 * wisEff);
            u.o2Breath = Math.max(0, (u.o2Breath ?? 100) - 22 * wisEff);
            u.chi = Math.max(0, (u.chi ?? 8) - 1);
            u.hunger = Math.min(100, (u.hunger ?? 20) + 12 * wisEff);
          }
          game._worldOrder?.spawnElementalSourceDraw?.(game, u, u.bender);
          this.spawnFireConvection(game, u);
          u.swingAnim = 0.42 * (u._firePowerScale || 1);
        }
      }
      if (u.bender === 'water' && (u.hp ?? 1) > 0 && _hasThreat && !(u._waterCastCooldown > 0)) {
        u._waterCastCooldown = 1.1;
        this.spawnWaterSourceStream(game, u);
      }
      if ((u._waterCastCooldown || 0) > 0) u._waterCastCooldown = Math.max(0, u._waterCastCooldown - clampedDt);
      // Waterbender hydro-shield physically deflects incoming hostile arrows into ice shards
      if (u.bender === 'water' && (u.blockAnim || 0) > 0 && Array.isArray(game.projectiles)) {
        const uIsEnemy = Array.isArray(game.enemies) && game.enemies.includes(u);
        for (let pi = game.projectiles.length - 1; pi >= 0; pi--) {
          const p = game.projectiles[pi];
          if (!p) continue;
          const pFromEnemy = p.owner === 'enemy';
          if (pFromEnemy === uIsEnemy) continue;
          if (Math.hypot(wrapDX(u.x, p.x), p.y - u.y) < 34) {
            for (let k = 0; k < 4; k++) {
              if (this.iceShards.length >= 36) this.iceShards.shift();
              const ang = Math.random() * Math.PI * 2;
              this.iceShards.push({
                x: p.x, y: p.y, z: Math.max(8, p.z || 12),
                vx: Math.cos(ang) * 90, vy: Math.sin(ang) * 55, vz: 65 + Math.random() * 55,
                rot: ang, vrot: 12, life: 0.65, maxLife: 0.65
              });
            }
            game.projectiles.splice(pi, 1);
          }
        }
      }
      if (!u) continue;

      if ((u.blockAnim || 0) > 0) u.blockAnim = Math.max(0, u.blockAnim - clampedDt);
      if ((u.dodgeAnim || 0) > 0) u.dodgeAnim = Math.max(0, u.dodgeAnim - clampedDt);

      if ((u.state === 'attack' || u.state === 'fight') && (u.blockAnim || 0) <= 0 && (u.dodgeAnim || 0) <= 0) {
        if (Math.random() < clampedDt * 0.65) {
          if (u.fightingStyle === 'phalanx' || u.bender === 'earth' || u.bender === 'water') {
            u.blockAnim = 0.35;
          } else if (u.fightingStyle === 'kungfu' || u.bender === 'air') {
            u.dodgeAnim = 0.30;
            u.vz = Math.max(u.vz || 0, 85);
          }
        }
      }

      if (typeof u.z !== 'number') u.z = 0;
      if (typeof u.vz !== 'number') u.vz = 0;

      const gAccel = Math.max(520, this.gravity || 520);
      // Detect low-friction ice patches (Water/Ice benders or Frost weather)
      let onIce = false;
      for (let di = 0; di < this.groundDecals.length; di++) {
        const dec = this.groundDecals[di];
        if (dec.type === 'ice' && Math.hypot(wrapDX(u.x, dec.x), u.y - dec.y) <= dec.radius) {
          onIce = true;
          break;
        }
      }
      u._onIce = onIce;
      const muSurface = onIce
        ? 0.065
        : u._inRiverWater
        ? 0.55
        : (footpaths && footpaths.getWearAt(u.x, u.y) >= 0.45)
        ? 0.48
        : 0.35;
      if (onIce && (u.z || 0) <= 0.5) {
        u.kx = (u.kx || 0) + (u.vx || 0) * 0.22 * clampedDt;
        u.ky = (u.ky || 0) + (u.vy || 0) * 0.22 * clampedDt;
        if (Math.hypot((u.vx || 0) + (u.kx || 0), (u.vy || 0) + (u.ky || 0)) > 65 && Math.random() < clampedDt * 8) {
          if (this.skidMarks.length >= 70) this.skidMarks.shift();
          this.skidMarks.push({ x1: u.x, y1: u.y + 2, x2: wrapX(u.x - ((u.vx || 0) + (u.kx || 0)) * 0.08), y2: u.y + 2 - ((u.vy || 0) + (u.ky || 0)) * 0.08, color: 'rgba(224, 242, 254, 0.65)', life: 2.2, maxLife: 2.2 });
        }
      }
      for (let st = 0; st < subSteps; st++) {
        if ((u.z || 0) <= 0.5) {
          const surfDecay = Math.exp(-muSurface * 8 * subDt);
          if (typeof u.kx === 'number') u.kx *= surfDecay;
          if (typeof u.ky === 'number') u.ky *= surfDecay;
          if (u._tumbleAngle) {
            u._tumbleAngle *= Math.exp(-12 * subDt);
            if (Math.abs(u._tumbleAngle) < 0.02) u._tumbleAngle = 0;
          }
          u._tumbleVel = 0;
        }
        if (u.z > 0 || u.vz !== 0) {
          u.vz -= gAccel * subDt;
          u.vz *= Math.exp(-0.22 * subDt);
          u.z += u.vz * subDt;
          if (u._tumbleVel) {
            u._tumbleAngle = (u._tumbleAngle || 0) + u._tumbleVel * subDt;
          }

          if (u.z <= 0) {
            u.z = 0;
            if (u.vz < -55) {
              const sqStrength = Math.min(0.30, Math.abs(u.vz) / 480);
              u._squashX = 1 + sqStrength;
              u._squashY = 1 - sqStrength * 0.85;
            }
            if (u.vz < -95) {
              const impactSpeed = Math.abs(u.vz);
              u.vz = impactSpeed * this.restitution;
              this.spawnLandingDust(u.x, u.y, impactSpeed / 220);
              const kbSpd = Math.hypot(u.kx || 0, u.ky || 0);
              if (kbSpd > 45) {
                if (this.skidMarks.length >= 70) this.skidMarks.shift();
                this.skidMarks.push({
                  x1: u.x,
                  y1: u.y + 2,
                  x2: wrapX(u.x - (u.kx || 0) * 0.14),
                  y2: u.y + 2 - (u.ky || 0) * 0.14,
                  color: onIce ? 'rgba(224, 242, 254, 0.72)' : 'rgba(92, 68, 46, 0.52)',
                  life: 3.4,
                  maxLife: 3.4,
                });
              }
              if (impactSpeed > 155 && !u.invincible && (u.hp ?? 100) > 0) {
                const fallDmg = Math.max(8, Math.round((impactSpeed - 140) * 0.14));
                u.hp = Math.max(0, (u.hp ?? 100) - fallDmg);
                u._knockdownTimer = Math.max(u._knockdownTimer || 0, 1.35);
                u._consequenceTag = '⛰️ Hard Fall Impact (-' + fallDmg + ' HP)!';
                u._consequenceTimer = Math.max(u._consequenceTimer || 0, 2.5);
              }
            } else {
              u.vz = 0;
            }
          }
        }
      }

      // Emit dash / combo-finisher afterimage silhouettes
      const highSpeedDash =
        (u.dodgeAnim || 0) > 0.08 ||
        (u.lightningSpeed && Math.hypot(u.vx || 0, u.vy || 0) > 75) ||
        (u.hasOneRing && (u.swingAnim || 0) > 0.14 && (u.comboStep === 2 || Math.hypot(u.vx || 0, u.vy || 0) > 90)) ||
        (u.bender === 'air' && (u.z || 0) > 12) ||
        (u.bender === 'fire' && (u.kataTimer || 0) > 0);
      if (highSpeedDash && game.cam && Math.abs(wrapDX(game.cam.x, u.x)) < 950) {
        u._afterimageTimer = (u._afterimageTimer || 0) - clampedDt;
        if (u._afterimageTimer <= 0) {
          u._afterimageTimer = 0.055;
          this.spawnAfterimage(u);
        }
      }

      // Track acceleration lean & terrain slope tilt for expressive posture
      const dvx = (u.vx || 0) - (u._prevVx || 0);
      u._prevVx = u.vx || 0;
      const slopeInfo = getTerrainSlopeAt(u.x, u.y);
      const targetLean = Math.max(-0.18, Math.min(0.18, (u.vx || 0) / 380 + dvx * 0.0018 + (slopeInfo.gx || 0) * 0.32));
      u._accelLean = (u._accelLean || 0) + (targetLean - (u._accelLean || 0)) * Math.min(1, clampedDt * 10);

      // Enhanced 4-node Verlet Cloak & Archer Scarf physics (wind gusts, sprint drag, and vertical updrafts)
      if (u.hasOneRing || u.bender || u.fightingStyle === 'archery' || u.isArcher) {
        if (!Array.isArray(u._cloakNodes) || u._cloakNodes.length !== 4) {
          u._cloakNodes = [
            { x: u.x, y: u.y, ox: u.x, oy: u.y },
            { x: u.x - (u.facing || 1) * 5, y: u.y, ox: u.x - (u.facing || 1) * 5, oy: u.y },
            { x: u.x - (u.facing || 1) * 10, y: u.y, ox: u.x - (u.facing || 1) * 10, oy: u.y },
            { x: u.x - (u.facing || 1) * 15, y: u.y, ox: u.x - (u.facing || 1) * 15, oy: u.y },
          ];
        }
        const cn = u._cloakNodes;
        cn[0].x = u.x;
        cn[0].y = u.y;
        const envWindX = game._worldOrder?.windVx ?? game.windVx ?? 12;
        const sprintBoost = u.lightningSpeed ? 2.1 : 1.0;
        const wVx = envWindX * 0.65 - (u.vx || 0) * 0.34 * sprintBoost - (u.facing || 1) * 14;
        const updraft = -(u.vz || 0) * 0.24 + (u.skySoar ? -16 : 0);
        const wVy = (game.windVy || 4) * 0.35 + updraft;
        for (let ci = 1; ci < cn.length; ci++) {
          const n = cn[ci];
          const dvxN = wrapDX(n.ox, n.x) * 0.85;
          const dvyN = (n.y - n.oy) * 0.85;
          n.ox = n.x;
          n.oy = n.y;
          n.x = wrapX(n.x + dvxN + wVx * clampedDt);
          n.y += dvyN + wVy * clampedDt;
        }
        const segLen = u.lightningSpeed ? 6.8 : 5.5;
        for (let iter = 0; iter < 2; iter++) {
          cn[0].x = u.x;
          cn[0].y = u.y;
          for (let ci = 0; ci < cn.length - 1; ci++) {
            const a = cn[ci];
            const b = cn[ci + 1];
            const dx = wrapDX(a.x, b.x);
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 0.001;
            const diff = (d - segLen) / d;
            if (ci === 0) {
              b.x = wrapX(a.x + dx * (1 - diff));
              b.y -= dy * diff;
            } else {
              a.x = wrapX(a.x + dx * diff * 0.35);
              a.y += dy * diff * 0.35;
              b.x = wrapX(b.x - dx * diff * 0.65);
              b.y -= dy * diff * 0.65;
            }
          }
        }
      }

      const inRiverBand = Math.abs(u.y - RIVER_Y) < 42;
        let onBridge = false;
        let nearestBr = null;
        let nearestBrDist = Infinity;
        if (inRiverBand && Array.isArray(game.stoneBridges)) {
          for (const br of game.stoneBridges) {
            const dxBr = Math.abs(wrapDX(u.x, br.x));
            if (dxBr < nearestBrDist) {
              nearestBrDist = dxBr;
              nearestBr = br;
            }
            if (dxBr < 46) {
              onBridge = true;
              break;
            }
          }
          if (!onBridge && nearestBr && nearestBrDist < 110) {
            const toBrX = wrapDX(u.x, nearestBr.x);
            const funnelPull = (1 - nearestBrDist / 110) * 65 * clampedDt;
            u.x = wrapX(u.x + (toBrX >= 0 ? 1 : -1) * Math.min(Math.abs(toBrX), funnelPull));
          }
        }

      const inActualRiver = inRiverBand && !onBridge && !u.skySoar && u.z < 4;
      u._inRiverWater = inActualRiver || Boolean(u.inWater);
      if (u._inRiverWater) {
        u._wetTimer = 3.2;
        if (u.bender === 'water' || u.waterBendingSurf) {
          u.x = wrapX(u.x + (u.vx || 0) * 0.25 * clampedDt, WORLD_W);
        } else {
          const riverPush = inActualRiver ? 26 * clampedDt : 0;
          u.x = wrapX(u.x + riverPush - (u.vx || 0) * 0.22 * clampedDt, WORLD_W);
          u.y = Math.max(1320, Math.min(WORLD_H - 160, u.y - (u.vy || 0) * 0.22 * clampedDt));
        }
      } else {
        if ((u._wetTimer || 0) > 0) u._wetTimer = Math.max(0, u._wetTimer - clampedDt);
        // Biome-matched footsteps & fading footprints for moving grounded units near camera
        const moveSpd = Math.hypot(u.vx || 0, u.vy || 0);
        if (moveSpd > 26 && (u.z || 0) <= 2 && !u.skySoar && game.cam && Math.abs(wrapDX(game.cam.x, u.x)) < 900) {
          u._stepTimer = (u._stepTimer || 0) - clampedDt;
          if (u._stepTimer <= 0) {
            u._stepTimer = u.lightningSpeed ? 0.14 : 0.30;
            const terr = getEarthTerrainAt(u.x, u.y);
            const isRain = game.weatherMode === 1 || game._worldOrder?.weatherMode === 'rain';
            const puffColor = terr.type === 'iceTundra'
              ? 'rgba(241, 245, 249, 0.72)'
              : (terr.type === 'desert' ? 'rgba(217, 185, 130, 0.58)' : (isRain ? 'rgba(120, 88, 60, 0.55)' : 'rgba(196, 181, 155, 0.44)'));
            if (this.footstepPuffs.length >= 80) this.footstepPuffs.shift();
            this.footstepPuffs.push({
              x: wrapX(u.x - (u.facing || 1) * 4),
              y: u.y + 1,
              z: 1,
              vx: -(u.vx || 0) * 0.12 + (Math.random() - 0.5) * 14,
              vy: (Math.random() - 0.5) * 6,
              vz: 10 + Math.random() * 10,
              radius: 2.2,
              color: puffColor,
              life: 0.42,
              maxLife: 0.42,
            });
            if (terr.type === 'iceTundra' || terr.type === 'desert' || isRain) {
              if (this.footprints.length >= 90) this.footprints.shift();
              this.footprints.push({
                x: u.x,
                y: u.y + 2,
                angle: Math.atan2(u.vy || 0, u.vx || 1),
                color: terr.type === 'iceTundra' ? 'rgba(100, 116, 139, 0.42)' : 'rgba(92, 64, 42, 0.36)',
                life: 4.5,
                maxLife: 4.5,
              });
            }
          }
        }
      }

      if (footpaths && !u._inRiverWater && u.z === 0) {
        const wear = footpaths.getWearAt(u.x, u.y);
        if (wear >= 0.45) {
          const boost = wear >= 0.68 ? 0.18 : 0.10;
          u.x = wrapX(u.x + (u.vx || 0) * boost * clampedDt, WORLD_W);
          u.y += (u.vy || 0) * boost * clampedDt;
        }
      }

      if (!u.skySoar && u.z < 20 && u.y > 1672 && u.y < 1720) {
        let onRamp = false;
        if (Array.isArray(game.cliffRamps)) {
          for (const ramp of game.cliffRamps) {
            if (Math.abs(wrapDX(u.x, ramp.x)) < 54) {
              onRamp = true;
              break;
            }
          }
        }
        if (!onRamp) {
          if (u.y < 1696) u.y = 1672;
          else u.y = 1720;
          u.ky = -(u.ky || 0) * 0.4;
        }
      }
    }

    // Spring-damper reactive trees, live Verlet banners, rainstorm physics & parted grass waves
    this.stepSpringTrees(game, clampedDt, allUnits);
    this.stepBuildingBanners(game, clampedDt);
    this.stepRainstormPhysics(game, clampedDt, allUnits);
    this.stepGrassWaves(game, clampedDt, allUnits);
  }

  stepBuildingBanners(game, dt) {
    if (!game || !game.cam) return;
    const viewSpan = (game.canvas ? game.canvas.width : 1280) / Math.max(0.2, game.cam.zoom) + 260;
    const baseWindX = game._worldOrder?.windVx ?? game.windVx ?? 16;
    const tSec = game.time || 0;

    const stepChain = (anchor, anchorX, anchorY, segLen, velX = 0) => {
      if (!Array.isArray(anchor._bannerNodes) || anchor._bannerNodes.length !== 4) {
        anchor._bannerNodes = [
          { x: anchorX, y: anchorY, ox: anchorX, oy: anchorY },
          { x: anchorX + segLen, y: anchorY, ox: anchorX + segLen, oy: anchorY },
          { x: anchorX + segLen * 2, y: anchorY + 1, ox: anchorX + segLen * 2, oy: anchorY + 1 },
          { x: anchorX + segLen * 3, y: anchorY + 2, ox: anchorX + segLen * 3, oy: anchorY + 2 },
        ];
      }
      const cn = anchor._bannerNodes;
      cn[0].x = anchorX;
      cn[0].y = anchorY;
      const gust = baseWindX * 1.45 + Math.sin(tSec * 4.2 + anchorX * 0.03) * 18 - velX * 0.55;
      const flutter = Math.cos(tSec * 7.5 + anchorX * 0.05) * 9;
      for (let ci = 1; ci < cn.length; ci++) {
        const n = cn[ci];
        const vx = wrapDX(n.ox, n.x) * 0.84;
        const vy = (n.y - n.oy) * 0.84;
        n.ox = n.x;
        n.oy = n.y;
        n.x = wrapX(n.x + vx + gust * dt);
        n.y += vy + (flutter + 6) * dt;
      }
      for (let iter = 0; iter < 2; iter++) {
        cn[0].x = anchorX;
        cn[0].y = anchorY;
        for (let ci = 0; ci < cn.length - 1; ci++) {
          const a = cn[ci];
          const b = cn[ci + 1];
          const dx = wrapDX(a.x, b.x);
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = (d - segLen) / d;
          b.x = wrapX(b.x - dx * diff * (ci === 0 ? 1.0 : 0.7));
          b.y -= dy * diff * (ci === 0 ? 1.0 : 0.7);
        }
      }
    };

    if (Array.isArray(game.buildings)) {
      for (const b of game.buildings) {
        if (!b || b._collapsed) continue;
        if (b.type !== 'town_center' && b.type !== 'tower' && b.type !== 'gatehouse' && b.type !== 'wonder' && b.type !== 'barracks') continue;
        if (Math.abs(wrapDX(game.cam.x, b.x)) > viewSpan) continue;
        stepChain(b, b.x, b.y, 7.5, 0);
      }
    }
    if (Array.isArray(game.warGalleys)) {
      for (const g of game.warGalleys) {
        if (!g || Math.abs(wrapDX(game.cam.x, g.x)) > viewSpan) continue;
        stepChain(g, g.x, g.y, 6.5, g.vx || 0);
      }
    }
  }

  stepRainstormPhysics(game, dt, allUnits) {
    if (!game) return;
    const isRain = game.weatherMode === 1 || game._worldOrder?.weatherMode === 'rain';
    const isFrost = game.weatherMode === 3 || game._worldOrder?.weatherMode === 'frost';
    if (!isRain && !isFrost) return;

    const windVx = game._worldOrder?.windVx ?? 18;
    if (isRain) {
      for (let i = 0; i < allUnits.length; i++) {
        const u = allUnits[i];
        if (!u || (u.hp ?? 0) <= 0) continue;
        u._wetTimer = Math.max(u._wetTimer || 0, 1.8);
      }
      for (let i = this.groundDecals.length - 1; i >= 0; i--) {
        const dec = this.groundDecals[i];
        if (dec.type === 'scorch' && Math.random() < dt * 0.65) {
          this.spawnSmokeOrSteam(dec.x, dec.y, 6, true, windVx);
          dec.life -= 2.5;
          if (dec.life <= 0) this.groundDecals.splice(i, 1);
        }
      }
      if (game.cam && Math.random() < dt * 26) {
        if (this.rainSplashes.length >= 42) this.rainSplashes.shift();
        const span = Math.min(720, (game.canvas ? game.canvas.width : 1280) * 0.5 / Math.max(0.3, game.cam.zoom));
        let sx = wrapX(game.cam.x + (Math.random() - 0.5) * span * 2);
        let sy = Math.max(1340, Math.min(WORLD_H - 180, game.cam.y + (Math.random() - 0.5) * 420));
        let z = 0;
        if (Array.isArray(game.buildings) && game.buildings.length > 0 && Math.random() < 0.35) {
          const b = game.buildings[Math.floor(Math.random() * game.buildings.length)];
          if (b && !b._collapsed && Math.abs(wrapDX(game.cam.x, b.x)) < span) {
            sx = wrapX(b.x + (Math.random() - 0.5) * (b.radius || 28));
            sy = b.y + (Math.random() - 0.5) * 14;
            z = 36 + Math.random() * 14;
          }
        }
        this.rainSplashes.push({ x: sx, y: sy, z, radius: 1.5, life: 0.24, maxLife: 0.24 });
      }
    } else if (isFrost && game.cam) {
      for (const dec of this.groundDecals) {
        if (dec.type === 'puddle' && Math.random() < dt * 0.45) {
          dec.type = 'ice';
          dec.life = Math.max(dec.life, 14);
          dec.maxLife = 16;
        }
      }
    }
  }

  stepGrassWaves(game, dt, allUnits) {
    if (!game || !game.cam || (game.cam.zoom || 1) < 0.55) return;
    const cell = 72;
    const cxCell = Math.floor(game.cam.x / cell);
    const cyCell = Math.floor(game.cam.y / cell);
    const activeKeys = new Set();
    const tSec = game.time || 0;
    const windBase = (game._worldOrder?.windVx ?? 12) * 0.008;

    for (let dx = -6; dx <= 6; dx++) {
      for (let dy = -4; dy <= 4; dy++) {
        const gx = ((cxCell + dx) * cell + WORLD_W) % WORLD_W;
        const gy = (cyCell + dy) * cell;
        if (gy < 1740 || gy > WORLD_H - 220 || Math.abs(gy - RIVER_Y) < 76) continue;
        const terr = getEarthTerrainAt(gx, gy);
        if (!terr || terr.isOcean || terr.type === 'desert') continue;
        const key = `${Math.floor(gx / cell)}:${Math.floor(gy / cell)}`;
        activeKeys.add(key);
        let tuft = this.grassTufts.get(key);
        if (!tuft) {
          const h = Math.sin(gx * 0.13 + gy * 0.29);
          tuft = {
            x: wrapX(gx + h * 24),
            y: gy + Math.cos(gx * 0.17 - gy * 0.11) * 18,
            bend: 0,
            vel: 0,
            isCrop: terr.type === 'agriUrban' || (Math.abs(gy - RIVER_Y) < 380 && (gx % 96000) < 2600 && h > 0.25),
            blades: 4 + (Math.abs(Math.round(h * 10)) % 3),
          };
          this.grassTufts.set(key, tuft);
        }
        let torque = Math.sin(tSec * 2.8 + tuft.x * 0.025 + tuft.y * 0.015) * windBase;
        if (game.spatialGrid) {
          const near = game.spatialGrid.query(tuft.x, tuft.y, 30);
          for (let j = 0; j < near.length; j++) {
            const u = near[j];
            if (!u || u._isBuilding || u.skySoar || (u.z || 0) > 10) continue;
            const ddx = wrapDX(u.x, tuft.x);
            const dist = Math.hypot(ddx, tuft.y - u.y);
            if (dist < 28) {
              const pushSign = ddx >= 0 ? 1 : -1;
              torque += pushSign * (1 - dist / 28) * 3.8;
            }
          }
        }
        for (let k = 0; k < this.airVortices.length; k++) {
          const av = this.airVortices[k];
          const ddx = wrapDX(av.x, tuft.x);
          const dist = Math.hypot(ddx, tuft.y - av.y);
          if (dist < av.radius) torque += (ddx >= 0 ? 1 : -1) * (1 - dist / av.radius) * 6.0;
        }
        const acc = -42 * tuft.bend - 6.5 * tuft.vel + torque * 10;
        tuft.vel += acc * dt;
        tuft.bend = Math.max(-0.85, Math.min(0.85, tuft.bend + tuft.vel * dt));
      }
    }
    if (this.grassTufts.size > 160) {
      for (const k of this.grassTufts.keys()) {
        if (!activeKeys.has(k)) this.grassTufts.delete(k);
      }
    }
  }

  stepSpringTrees(game, dt, allUnits) {
    if (!game || !Array.isArray(game.resourcesNodes) || !game.cam) return;
    const viewSpan = (game.canvas ? game.canvas.width : 1280) / Math.max(0.2, game.cam.zoom) + 220;
    const windBase = ((game._worldOrder?.windVx ?? 12) * 0.0022);
    const tSec = game.time || 0;
    for (let i = 0; i < game.resourcesNodes.length; i++) {
      const n = game.resourcesNodes[i];
      if (!n || (n.type !== 'tree' && n.type !== 'wood' && n.kind !== 'tree')) continue;
      if (Math.abs(wrapDX(game.cam.x, n.x)) > viewSpan && Math.abs(n._springAngle || 0) < 0.002 && Math.abs(n._springVel || 0) < 0.002) continue;
      const gust = Math.sin(tSec * 2.1 + (n.x || 0) * 0.015) * windBase;
      let extTorque = gust;
      if (n._beingHarvested) {
        extTorque += Math.sin(tSec * 28) * 1.4;
        if (Math.random() < dt * 4.5) this.spawnTreeLeaves(n.x, n.y - 26, game._worldOrder?.windVx || 12, 1);
        n._beingHarvested = false;
      }
      if (game.spatialGrid) {
        const near = game.spatialGrid.query(n.x, n.y, 28);
        for (let j = 0; j < near.length; j++) {
          const u = near[j];
          if (!u || u._isBuilding || u.skySoar) continue;
          const spd = Math.hypot(u.vx || 0, u.vy || 0);
          if (spd > 20 && Math.hypot(wrapDX(n.x, u.x), u.y - n.y) < 26) {
            extTorque += Math.sign(u.vx || 1) * Math.min(1.6, spd * 0.012);
          }
        }
      }
      const ang = n._springAngle || 0;
      const vel = n._springVel || 0;
      const acc = -38 * ang - 5.2 * vel + extTorque * 8;
      n._springVel = vel + acc * dt;
      n._springAngle = Math.max(-0.42, Math.min(0.42, ang + n._springVel * dt));
    }
  }

  resolveMassCollisions(game, u, dt) {
    if (!game.spatialGrid || !u || u.isT101s) return;
    const neighbors = game.spatialGrid.query(u.x, u.y, 48);
    const massA = this.getUnitMass(u);
    const radA = u.radius || (u.isT101s ? 14 : 10);

    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (!other || other === u) continue;

      const dx = wrapDX(other.x, u.x);
      const dy = u.y - other.y;
      const dist = Math.hypot(dx, dy);

      if (other._isBuilding) {
        const minSep = radA + (other.radius || 32);
        if (dist < minSep && dist > 0.001) {
          const overlap = minSep - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          u.x = wrapX(u.x + nx * overlap, WORLD_W);
          u.y += ny * overlap;

          const vn = (u.vx || 0) * nx + (u.vy || 0) * ny;
          if (vn < 0) {
            u.vx -= vn * nx * 1.02;
            u.vy -= vn * ny * 1.02;
            const tangX = -ny;
            const tangY = nx;
            const vt = (u.vx || 0) * tangX + (u.vy || 0) * tangY;
            const slideSign = vt >= 0 ? 1 : -1;
            const slidePush = Math.abs(vn) * 0.35 * slideSign;
            u.vx += tangX * slidePush;
            u.vy += tangY * slidePush;
          }
        }
      } else {
        if (Math.abs((u.z || 0) - (other.z || 0)) > 24) continue;
        const radB = other.radius || (other.isT101s ? 14 : 10);
        const minSep = radA + radB;
        if (dist < minSep && dist > 0.001) {
          const overlap = minSep - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          const massB = this.getUnitMass(other);
          const totalMass = massA + massB;
          const shareA = massB / totalMass;
          const shareB = massA / totalMass;

          u.x = wrapX(u.x + nx * overlap * shareA * 0.55, WORLD_W);
          u.y = Math.max(1320, Math.min(WORLD_H - 160, u.y + ny * overlap * shareA * 0.55));
          other.x = wrapX(other.x - nx * overlap * shareB * 0.55, WORLD_W);
          other.y = Math.max(1320, Math.min(WORLD_H - 160, other.y - ny * overlap * shareB * 0.55));
          const vAx = (u.vx || 0) + (u.kx || 0);
          const vAy = (u.vy || 0) + (u.ky || 0);
          const vBx = (other.vx || 0) + (other.kx || 0);
          const vBy = (other.vy || 0) + (other.ky || 0);
          const closingSpeed = -((vAx - vBx) * nx + (vAy - vBy) * ny);
          if (closingSpeed > 55) {
            const e = 0.65;
            const J = ((1 + e) * closingSpeed) / (1 / massA + 1 / massB);
            u.kx = (u.kx || 0) + nx * (J / massA);
            u.ky = (u.ky || 0) + ny * (J / massA);
            other.kx = (other.kx || 0) - nx * (J / massB);
            other.ky = (other.ky || 0) - ny * (J / massB);
            if (((u._knockdownTimer || 0) > 0 || (u.z || 0) > 6 || Math.hypot(u.kx || 0, u.ky || 0) > 95) && !other.invincible && (other.hp ?? 100) > 0 && !(other._dominoCd > 0)) {
              other._dominoCd = 0.65;
              other._knockdownTimer = Math.max(other._knockdownTimer || 0, 1.15);
              other.vz = Math.max(other.vz || 0, 98);
              other._tumbleVel = (u.kx || 1) >= 0 ? 9.5 : -9.5;
              other.hp = Math.max(0, (other.hp ?? 100) - 14);
              other._consequenceTag = '🎳 Domino Bowling (-14 HP)!';
              other._consequenceTimer = Math.max(other._consequenceTimer || 0, 2.2);
              this.spawnLandingDust(other.x, other.y, 0.9);
            }
          }
        }
      }
    }
  }

  drawPhysicsVFX(ctx, game, invTilt = 1) {
    const hasAny =
      this.dustRings.length > 0 ||
      this.seismicWaves.length > 0 ||
      this.rockDebris.length > 0 ||
      this.stoneSpires.length > 0 ||
      this.leafParticles.length > 0 ||
      this.footprints.length > 0 ||
      this.footstepPuffs.length > 0 ||
      this.airVortices.length > 0 ||
      this.earthBoulders.length > 0 ||
      this.smokePuffs.length > 0 ||
      this.groundDecals.length > 0 ||
      this.waterStreams.length > 0 ||
      this.iceShards.length > 0 ||
      this.chainLightningArcs.length > 0 ||
      this.afterimageGhosts.length > 0 ||
      this.skidMarks.length > 0 ||
      this.rainSplashes.length > 0 ||
      this.blenderVfxBursts.length > 0 ||
      this.grassTufts.size > 0 ||
      (Array.isArray(game.buildings) && game.buildings.length > 0);
    if (!hasAny) return;
    const viewHalfW = (game.canvas.width * 0.65) / Math.max(0.05, game.cam.zoom);

    ctx.save();
    // 1. Persistent ground decals (scorches, seismic cracks, water puddles)
    for (const d of this.groundDecals) {
      const sx = wrapDX(game.cam.x, d.x);
      if (Math.abs(sx) > viewHalfW + 80) continue;
      const sy = d.y - game.cam.y;
      const alpha = Math.max(0, Math.min(1, d.life / Math.min(3, d.maxLife * 0.4)));
      ctx.save();
      ctx.globalAlpha = alpha;
      if (d.type === 'scorch') {
        ctx.fillStyle = 'rgba(28, 25, 23, 0.55)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, d.radius, d.radius * 0.48 * invTilt, 0, 0, Math.PI * 2);
        ctx.fill();
        if (d.life > d.maxLife * 0.5) {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(sx, sy, d.radius * 0.55, d.radius * 0.24 * invTilt, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (d.type === 'puddle') {
        ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(sx, sy, d.radius, d.radius * 0.44 * invTilt, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (d.type === 'ice') {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.82)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, sy, d.radius, d.radius * 0.46 * invTilt, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(sx - d.radius * 0.45, sy - d.radius * 0.1 * invTilt);
        ctx.lineTo(sx + d.radius * 0.2, sy + d.radius * 0.16 * invTilt);
        ctx.moveTo(sx + d.radius * 0.35, sy - d.radius * 0.14 * invTilt);
        ctx.lineTo(sx - d.radius * 0.15, sy + d.radius * 0.14 * invTilt);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(41, 37, 36, 0.72)';
        ctx.lineWidth = 1.8;
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + 0.3;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.cos(ang) * d.radius, sy + Math.sin(ang) * d.radius * 0.45 * invTilt);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // 2. Ground-bounce skid streaks, parted grass, afterimages & fading footprints
    for (const sk of this.skidMarks) {
      const x1 = wrapDX(game.cam.x, sk.x1);
      const x2 = wrapDX(game.cam.x, sk.x2);
      if (Math.abs(x1) > viewHalfW + 80) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, sk.life / sk.maxLife);
      ctx.strokeStyle = sk.color;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, sk.y1 - game.cam.y);
      ctx.lineTo(x2, sk.y2 - game.cam.y);
      ctx.stroke();
      ctx.restore();
    }
    if (this.grassTufts.size > 0 && (game.cam.zoom || 1) >= 0.55) {
      for (const tuft of this.grassTufts.values()) {
        const sx = wrapDX(game.cam.x, tuft.x);
        if (Math.abs(sx) > viewHalfW + 40) continue;
        const sy = tuft.y - game.cam.y;
        ctx.strokeStyle = tuft.isCrop ? 'rgba(217, 179, 68, 0.72)' : 'rgba(74, 154, 62, 0.62)';
        ctx.lineWidth = tuft.isCrop ? 1.7 : 1.3;
        for (let b = 0; b < tuft.blades; b++) {
          const ox = (b - (tuft.blades - 1) * 0.5) * 3.5;
          const bh = (tuft.isCrop ? 10 : 7.5) * invTilt;
          ctx.beginPath();
          ctx.moveTo(sx + ox, sy);
          ctx.quadraticCurveTo(sx + ox + tuft.bend * 9, sy - bh * 0.55, sx + ox + tuft.bend * 15, sy - bh);
          ctx.stroke();
        }
      }
    }
    for (const gh of this.afterimageGhosts) {
      const sx = wrapDX(game.cam.x, gh.x);
      if (Math.abs(sx) > viewHalfW + 60) continue;
      const sy = gh.y - game.cam.y - (gh.z || 0) * invTilt;
      const a = Math.max(0, (gh.life / gh.maxLife) * 0.52);
      const sc = gh.scale || 1.0;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(sx, sy);
      ctx.scale(1, invTilt);
      ctx.rotate(gh.lean || 0);
      ctx.fillStyle = gh.color;
      ctx.beginPath();
      ctx.ellipse(0, -14 * sc, 6.5 * sc, 11.5 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -28 * sc, 4.8 * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const f of this.footprints) {
      const sx = wrapDX(game.cam.x, f.x);
      if (Math.abs(sx) > viewHalfW + 40) continue;
      const sy = f.y - game.cam.y;
      const alpha = Math.max(0, (f.life / f.maxLife) * 0.65);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.color;
      ctx.translate(sx, sy);
      ctx.rotate(f.angle || 0);
      ctx.fillRect(-2.2, -1.2, 4.4, 2.4);
      ctx.restore();
    }
    // 3. Biome footstep puffs
    for (const fp of this.footstepPuffs) {
      const sx = wrapDX(game.cam.x, fp.x);
      if (Math.abs(sx) > viewHalfW + 40) continue;
      const sy = fp.y - game.cam.y - (fp.z || 0) * invTilt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fp.life / fp.maxLife);
      ctx.fillStyle = fp.color;
      ctx.beginPath();
      ctx.arc(sx, sy, fp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const r of this.dustRings) {
      const sx = wrapDX(game.cam.x, r.x);
      if (Math.abs(sx) > viewHalfW + 80) continue;
      const sy = r.y - game.cam.y;
      const alpha = Math.max(0, (r.life / r.maxLife) * 0.55);

      ctx.strokeStyle = `rgba(214, 195, 165, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, r.radius, r.radius * 0.45 * invTilt, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const w of this.seismicWaves) {
      const sx = wrapDX(game.cam.x, w.x);
      if (Math.abs(sx) > viewHalfW + 120) continue;
      const sy = w.y - game.cam.y;
      const alpha = Math.max(0, (w.life / w.maxLife) * 0.72);
      ctx.strokeStyle = `rgba(186, 138, 82, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, w.radius, w.radius * 0.46 * invTilt, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 4. Airbending swirling vortices
    for (const av of this.airVortices) {
      const sx = wrapDX(game.cam.x, av.x);
      if (Math.abs(sx) > viewHalfW + 140) continue;
      const sy = av.y - game.cam.y;
      const alpha = Math.max(0, (av.life / av.maxLife) * 0.55);
      const tSpin = (game.time || 0) * 9;
      ctx.save();
      ctx.strokeStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.0;
      for (let ring = 0; ring < 3; ring++) {
        const rr = 22 + ring * 26;
        ctx.beginPath();
        ctx.ellipse(sx, sy - ring * 9 * invTilt, rr, rr * 0.42 * invTilt, 0, tSpin + ring * 2, tSpin + ring * 2 + 2.4);
        ctx.stroke();
      }
      ctx.restore();
    }
    // 5. Waterbending source-pull Bézier streams
    for (const ws of this.waterStreams) {
      const x1 = wrapDX(game.cam.x, ws.srcX);
      const x2 = wrapDX(game.cam.x, ws.caster ? ws.caster.x : ws.dstX);
      if (Math.abs(x1) > viewHalfW + 200 && Math.abs(x2) > viewHalfW + 200) continue;
      const y1 = ws.srcY - game.cam.y;
      const y2 = (ws.caster ? ws.caster.y : ws.dstY) - game.cam.y - 16 * invTilt;
      const alpha = Math.max(0, ws.life / ws.maxLife);
      const midX = (x1 + x2) * 0.5 + Math.sin((game.time || 0) * 14) * 18;
      const midY = Math.min(y1, y2) - 34 * invTilt;
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, midY, x2, y2);
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
    // 6. Spinning 3D ballistic earth boulders
    for (const eb of this.earthBoulders) {
      const sx = wrapDX(game.cam.x, eb.x);
      if (Math.abs(sx) > viewHalfW + 80) continue;
      const gy = eb.y - game.cam.y;
      const sy = gy - Math.max(0, eb.z) * invTilt;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(sx, gy, eb.radius, eb.radius * 0.45 * invTilt, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(eb.rot || 0);
      ctx.fillStyle = '#78716c';
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, eb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.rockDebris) {
      const sx = wrapDX(game.cam.x, p.x);
      if (Math.abs(sx) > viewHalfW + 80) continue;
      const sy = p.y - game.cam.y - (p.z || 0) * invTilt;
      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.4)));
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.rot || 0);
      ctx.fillStyle = `rgba(122, 102, 82, ${alpha.toFixed(3)})`;
      ctx.strokeStyle = `rgba(62, 50, 38, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      const s = p.size || 4;
      ctx.fillRect(-s * 0.5, -s * 0.5, s, s * 0.85);
      ctx.strokeRect(-s * 0.5, -s * 0.5, s, s * 0.85);
      ctx.restore();
    }
    // 7. Ice shards & drifting tree leaves
    for (const ic of this.iceShards) {
      const sx = wrapDX(game.cam.x, ic.x);
      if (Math.abs(sx) > viewHalfW + 60) continue;
      const sy = ic.y - game.cam.y - (ic.z || 0) * invTilt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, ic.life / ic.maxLife);
      ctx.translate(sx, sy);
      ctx.rotate(ic.rot || 0);
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(6, 0); ctx.lineTo(-4, -2.5); ctx.lineTo(-4, 2.5); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    for (const lf of this.leafParticles) {
      const sx = wrapDX(game.cam.x, lf.x);
      if (Math.abs(sx) > viewHalfW + 60) continue;
      const sy = lf.y - game.cam.y - (lf.z || 0) * invTilt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, lf.life / 0.6));
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(lf.phase) * 0.8);
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const sp of this.stoneSpires) {
      const sx = wrapDX(game.cam.x, sp.x);
      if (Math.abs(sx) > viewHalfW + 80) continue;
      const sy = sp.y - game.cam.y;
      const progress = 1 - Math.max(0, sp.life) / sp.maxLife;
      const rise = Math.min(1, progress / 0.18);
      const sink = sp.life < 0.35 ? Math.max(0, sp.life / 0.35) : 1;
      const h = sp.maxHeight * rise * sink;
      const alpha = Math.max(0, Math.min(1, sp.life / (sp.maxLife * 0.3)));
      ctx.save();
      ctx.globalAlpha *= alpha;
      drawIsometricRockMonolith(ctx, sx, sy, sp.width, h, sp.isLava);
      ctx.restore();
    }
    // 8. Rising buoyant smoke & billowing steam clouds
    for (const sm of this.smokePuffs) {
      const sx = wrapDX(game.cam.x, sm.x);
      if (Math.abs(sx) > viewHalfW + 80) continue;
      const sy = sm.y - game.cam.y - (sm.z || 0) * invTilt;
      const alpha = Math.max(0, (sm.life / sm.maxLife) * (sm.isSteam ? 0.58 : 0.42));
      ctx.fillStyle = sm.isSteam
        ? `rgba(241, 245, 249, ${alpha.toFixed(3)})`
        : `rgba(68, 64, 60, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sm.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    // 9. Hydro-Lightning chain electrocution forks
    for (const arc of this.chainLightningArcs) {
      const x1 = wrapDX(game.cam.x, arc.x1);
      const x2 = wrapDX(game.cam.x, arc.x2);
      if (Math.abs(x1) > viewHalfW + 120 && Math.abs(x2) > viewHalfW + 120) continue;
      const y1 = arc.y1 - game.cam.y;
      const y2 = arc.y2 - game.cam.y;
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let seg = 1; seg <= 3; seg++) {
        const t = seg / 4;
        ctx.lineTo(x1 + (x2 - x1) * t + (Math.random() - 0.5) * 14, y1 + (y2 - y1) * t + (Math.random() - 0.5) * 10);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    // 10. Live 4-node Verlet Citadel / Tower / Galley Banners
    const drawBanner = (nodes, anchorX, anchorY, poleH, col) => {
      if (!Array.isArray(nodes) || nodes.length < 3) return;
      const sx = wrapDX(game.cam.x, anchorX);
      if (Math.abs(sx) > viewHalfW + 90) return;
      const sy = anchorY - game.cam.y;
      const topY = sy - poleH * invTilt;
      ctx.save();
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy - (poleH - 16) * invTilt);
      ctx.lineTo(sx, topY);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      for (let i = 1; i < nodes.length; i++) {
        const bx = sx + wrapDX(anchorX, nodes[i].x);
        const by = topY + (nodes[i].y - anchorY) * 0.45 * invTilt;
        ctx.lineTo(bx, by);
      }
      for (let i = nodes.length - 1; i >= 1; i--) {
        const bx = sx + wrapDX(anchorX, nodes[i].x);
        const by = topY + ((nodes[i].y - anchorY) * 0.45 + 6.5 * (1 - i * 0.16)) * invTilt;
        ctx.lineTo(bx, by);
      }
      ctx.lineTo(sx, topY + 7 * invTilt);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    if (Array.isArray(game.buildings)) {
      for (const b of game.buildings) {
        if (!b || b._collapsed || !b._bannerNodes) continue;
        const isEnemyB = b.owner === 'enemy' || (typeof b.owner === 'number' && b.owner !== 0);
        const col = b.customColor || b.color || (isEnemyB ? '#dc2626' : '#2563eb');
        const pH = b.type === 'wonder' ? 76 : (b.type === 'town_center' || b.type === 'tower' ? 62 : 48);
        drawBanner(b._bannerNodes, b.x + 12, b.y, pH, col);
      }
    }
    if (Array.isArray(game.warGalleys)) {
      for (const g of game.warGalleys) {
        if (!g || !g._bannerNodes) continue;
        drawBanner(g._bannerNodes, g.x, g.y, 40, '#e11d48');
      }
    }
    // 11. Rainstorm surface/roof bounce splash ripples
    for (const rs of this.rainSplashes) {
      const sx = wrapDX(game.cam.x, rs.x);
      if (Math.abs(sx) > viewHalfW + 60) continue;
      const sy = rs.y - game.cam.y - (rs.z || 0) * invTilt;
      const a = Math.max(0, (rs.life / rs.maxLife) * 0.65);
      ctx.strokeStyle = `rgba(186, 230, 253, ${a.toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rs.radius, rs.radius * 0.42 * invTilt, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 12. Blender 4x4 Heavy Elemental & Clash VFX Flipbooks
    for (const bv of this.blenderVfxBursts) {
      const book = blenderAssets.getVfxFlipbook(bv.key);
      if (!book) continue;
      const sx = wrapDX(game.cam.x, bv.x);
      if (Math.abs(sx) > viewHalfW + 140) continue;
      const sy = bv.y - game.cam.y;
      const prog = Math.max(0, Math.min(0.999, 1 - bv.life / bv.maxLife));
      const fIdx = Math.floor(prog * book.frames);
      const col = fIdx % book.cols;
      const row = Math.floor(fIdx / book.cols);
      const sz = 96 * (bv.scale || 1.0);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, invTilt);
      ctx.drawImage(
        book.image,
        col * book.cellWidth,
        row * book.cellHeight,
        book.cellWidth,
        book.cellHeight,
        -sz * 0.5,
        -sz * 0.72,
        sz,
        sz
      );
      ctx.restore();
    }
    ctx.restore();
  }
}

/* ============================================================================
 * 3. SOVEREIGN POWERS & COMBAT VFX OVERLAY (`renderCombatAndArrowVFX` Upgrade)
 * ========================================================================== */

