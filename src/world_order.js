import {
  WORLD_W,
  WORLD_H,
  RIVER_Y,
  CONTINENTS,
  wrapX,
  wrapDX,
} from './constants.js';
import { blenderAssets } from './blender_assets.js';

const MASTERPLAN_HOME_LAYOUT = {
  shipyard: [{ x: 780, y: 2108 }],
shrine: [{ x: 780, y: 2205 }],
town_center: [{ x: 780, y: 2320 }],
market: [{ x: 780, y: 2435 }],
quarry: [{ x: 640, y: 2205 }],
sawmill: [{ x: 640, y: 2320 }],
kitchen: [{ x: 640, y: 2435 }],
forge: [{ x: 920, y: 2205 }],
barracks: [{ x: 920, y: 2320 }],
hut: [{ x: 920, y: 2435 }, { x: 510, y: 2320 }, { x: 510, y: 2435 }, { x: 510, y: 2205 }],
tower: [{ x: 1065, y: 2205 }, { x: 1065, y: 2435 }],
gatehouse: [{ x: 1065, y: 2320 }],
};

const WAR_MOTIVES = [
{ reason: '🌾 Famine Raid → Kitchen', targetTypes: ['kitchen', 'market'] },
{ reason: '⚖️ Avenging Kin → Barracks', targetTypes: ['barracks', 'tower', 'gatehouse'] },
{ reason: '⚒️ Seizing Iron → Forge', targetTypes: ['forge', 'quarry', 'sawmill'] },
{ reason: '💍 Ring Crusade → Citadel', targetTypes: ['town_center', 'shrine'] },
];

const WEAPON_ARSENAL = [ {
  id: 'spear', label: '🗡️ Spear', bonusDmg: 4
}, {
  id: 'sword', label: '⚔️ Sword', bonusDmg: 5
}, {
  id: 'bow', label: '🏹 Bow', bonusDmg: 3
}, {
  id: 'battleaxe', label: '🪓 Battle-Axe', bonusDmg: 7
}, {
  id: 'warhammer', label: '🔨 War-Maul', bonusDmg: 8
}, {
  id: 'twin_daggers', label: '🗡️ Twin Daggers', bonusDmg: 4
}, ];
const PROFESSIONS = [ {
  id: 'builder', label: '🔨 Builder'
}, {
  id: 'cook', label: '🍲 Cook'
}, {
  id: 'fisherman', label: '🎣 Fisherman'
}, {
  id: 'hunter', label: '🏹 Hunter'
}, {
  id: 'trader', label: '⚖️ Trader'
}, {
  id: 'miner', label: '⛏️ Gatherer'
}, {
  id: 'soldier', label: '🛡️ Soldier'
}, ];
export class SovereignWorldOrderEngine {
  constructor() {
    this.worldChronicle = [{
      time: '00:00', text: '👑 One Ring Known World Founded (Zero Spawning Active)'
    }];
    this.syxCutawayRooms = true;
    this.packMuleCaravans = [];
    this.merchantShips = [];
    this.diplomaticEnvoys = [];
    this.treatyCeremonies = [];
    this.treeStumps = [];
    this.depositPopups = [];
    this._universalCycleIdx = 0;
    this.droppedCargoCrates = [];
    this.waterSplashes = [];
    this.ricochetArrows = [];
    this.elementalPatches = [];
    this.collapsingStructures = [];
    this.collapseDebris = [];
    this.rubbleRuins = [];
    this.wildHerds = [];
    this.cropPlots = [];
    this.memorialGraves = [];
    this.hydroLightningArcs = [];
    this.verletChains = [];
    this.bernoulliVortices = [];
    this.tsunamiWaves = [];
    this.fulcrumLevers = [];
    this.avalancheSlides = [];
    this.machCones = [];
    this.elasticPoleVaults = [];
    this.magneticFields = [];
    this.widelandsFlags = [];
    this.widelandsRoads = [];
    this.widelandsCarriers = [];
    this.widelandsProductionSites = [];
    this.widelandsTrainingSites = [];
    this.syxGuardPosts = [];
    this.syxJanitors = [];
    this.syxTourists = [];
    this.syxLawMode = 'balanced';
    this.syxMarketPrices = { wood: 3, ore: 5, bread: 4, armor: 14 };
    this.lightingMode = 'day';
    this.weatherMode = 'clear';
    this.weatherParticles = [];
    this.cultureRooms = null;
  }
  dropCarriedCargoOnImpact(target, force = 160) {
    if (!target || (target.carryAmount || 0) <= 0 || force < 110) return;
    if (this.droppedCargoCrates.length > 20) this.droppedCargoCrates.shift();
    this.droppedCargoCrates.push({
      id: Date.now() + Math.random(), x: target.x + (Math.random() - 0.5) * 16, y: target.y + (Math.random() - 0.5) * 10, z: 18, vz: 95, amount: target.carryAmount, type: target.gatherType || 'wood', life: 25.0
    });
    target._consequenceTag = `📦 Dropped ${target.carryAmount} ${(target.gatherType || 'wood').toUpperCase()} from Impact!`;
    target._consequenceTimer = 3.2;
    target.carryAmount = 0;
  }
  spawnWaterSplash(x, y, label = '🌊 River Plunge Splash!') {
    if (this.waterSplashes.length > 20) this.waterSplashes.shift();
    this.waterSplashes.push({ x, y, radius: 6, maxRadius: 34, life: 0.75, maxLife: 0.75, label });
  }
  stepHumanAttackStructure(game, u, dt) {
    const b = u._attackBuildingTarget;
    if (b && typeof b.hp !== 'number') {
      b.maxHp = b.maxHp || 600;
      b.hp = b.maxHp;
    }
    if (!b || !Array.isArray(game.buildings) || !game.buildings.includes(b) || (b.hp ?? 600) <= 0) {
      u._attackBuildingTarget = null;
      return false;
    }
    const dx = wrapDX(u.x, b.x), dy = b.y - u.y, dist = Math.hypot(dx, dy);
    if (dist > (b.radius || 32) + 22) {
      const spd = u.isT101s ? 98 : 46;
      u.x = wrapX(u.x + (dx / dist) * spd * dt, WORLD_W);
      u.y += (dy / dist) * spd * dt;
      u.state = 'move';
      u.facing = dx >= 0 ? 1 : -1;
      u._roleBadge = `⚔️ Marching to Destroy ${b.name} (${Math.ceil(b.hp)}/${b.maxHp} HP)`;
      return true;
    }
    u.vx = 0;
    u.vy = 0;
    u.state = 'attack';
    u.facing = dx >= 0 ? 1 : -1;
    u._siegeSwingCd = (u._siegeSwingCd || 0) - dt;
    if (u._siegeSwingCd <= 0) {
      u._siegeSwingCd = 0.85;
      u.swingAnim = 0.55;
      const dmg = Math.round(u.isT101s ? 95 : (u.attack || 24) * 1.6);
      b.hp = Math.max(0, (b.hp || 500) - dmg);
      b._hitShake = 0.48;
      b._scorchTimer = 5.0;
      this.awardUnitXP(u, 16, 'Structure Demolition');
      this.depositPopups.push({
        x: b.x, y: b.y - 12, text: `💥 -${dmg} HP (${Math.ceil(b.hp)}/${b.maxHp})`, color: '#f87171', life: 1.4, maxLife: 1.4
      });
      if (b.hp <= 0) {
        this.triggerStructureCollapse(game, b, u.name || 'Attacker');
        u._attackBuildingTarget = null;
      }

    }
    u._roleBadge = `💥 Destroying ${b.name} (${Math.ceil(b.hp)}/${b.maxHp} HP)`;
    return true;
  }
  triggerStructureCollapse(game, b, destroyerName = 'Siege') {
    if (!b || b._collapsed) return;
    b._collapsed = true;
    this.logChronicleEvent(`🏚️ ${b.name || 'Structure'} was destroyed by ${(destroyerName || 'Siege').split('-')[0]}!`);
    this.collapsingStructures.push({ ...b, life: 1.45, maxLife: 1.45, destroyerName });
    // Spawn multi-piece 3D rigid-body collapse debris (roof timbers, masonry stones, embers)
    if (!Array.isArray(this.collapseDebris)) this.collapseDebris = [];
    const pieceColors = [
      { kind: 'timber', color: '#78350f', stroke: '#451a03', w: 12, h: 4.5 },
      { kind: 'stone', color: '#78716c', stroke: '#44403c', w: 8, h: 6.5 },
      { kind: 'stone', color: '#a8a29e', stroke: '#57534e', w: 7, h: 5.5 },
      { kind: 'ember', color: '#f97316', stroke: '#fde047', w: 4.5, h: 4.5 },
    ];
    const bRad = b.radius || 32;
    for (let i = 0; i < 12; i++) {
      if (this.collapseDebris.length >= 90) this.collapseDebris.shift();
      const spec = pieceColors[i % pieceColors.length];
      const ang = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = 45 + Math.random() * 95;
      this.collapseDebris.push({
        x: wrapX(b.x + Math.cos(ang) * bRad * 0.35),
        y: b.y + Math.sin(ang) * bRad * 0.25,
        z: 14 + Math.random() * 28,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.6,
        vz: 95 + Math.random() * 145,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        w: spec.w * (0.85 + Math.random() * 0.35),
        h: spec.h * (0.85 + Math.random() * 0.35),
        color: spec.color,
        stroke: spec.stroke,
        kind: spec.kind,
        life: 4.5 + Math.random() * 2.0,
        maxLife: 6.5,
      });
    }
    if (game._physicsEngine) {
      game._physicsEngine.impulseTreesRadial(game, b.x, b.y, 185, 2.2);
      game._physicsEngine.addDirectionalShake(9.5, 0, 1, 0.038);
      game._physicsEngine.spawnGroundDecal(b.x, b.y, 'crack', bRad * 1.15);
      for (let s = 0; s < 4; s++) {
        game._physicsEngine.spawnSmokeOrSteam(
          b.x + (Math.random() - 0.5) * bRad,
          b.y + (Math.random() - 0.5) * bRad * 0.5,
          14 + s * 5,
          false,
          this.windVx || 12
        );
      }
    }
    this.rubbleRuins.push({
      x: b.x, y: b.y, radius: b.radius || 32, name: b.name || 'Structure', destroyerName: (destroyerName || 'Human').split('-')[0], life: 65.0
    });
    const idx = Array.isArray(game.buildings) ? game.buildings.indexOf(b) : -1;
    if (idx !== -1) game.buildings.splice(idx, 1);
    if (typeof game.showToast === 'function') game.showToast(`🏚️ ${b.name} was destroyed by ${destroyerName}!`, 'rose');
  }
  passDownFamilyInheritance(game, deceased) {
    if (!deceased || deceased._inheritanceProcessed || deceased.isBoss) return;
    deceased._inheritanceProcessed = true;
    if (this.memorialGraves.length > 24) this.memorialGraves.shift();
    this.memorialGraves.push({
      x: deceased.x, y: deceased.y, name: (deceased.name || 'Founder').split('-')[0], age: Math.floor(deceased.age ?? 58), house: deceased.familyHouse || 'Aethelgard', life: 90.0
    });
    const pool = Array.isArray(game.villagers) ? game.villagers : [];
    const heir = pool.find((u) => u && u !== deceased && u.hp > 0 && u.id === deceased.spouseId) || pool.find((u) => u && u !== deceased && u.hp > 0 && u.familyHouse && u.familyHouse === deceased.familyHouse) || pool.find((u) => u && u !== deceased && u.hp > 0 && !u.isT101s);
    if (heir) {
      const legacyGold = Math.max(4, Math.round(deceased.walletGold || 8));
      heir.walletGold = (heir.walletGold || 0) + legacyGold;
      const heirFirst = (heir.name || 'Heir').split('-')[0];
      let inheritedBldg = null;
      if (Array.isArray(game.buildings)) {
        for (const b of game.buildings) {
          if (b && (b.privateOwnerId === deceased.id || b.privateOwnerName === (deceased.name || '').split('-')[0])) {
            b.privateOwnerId = heir.id;
            b.privateOwnerName = heirFirst;
            inheritedBldg = b.name;
          }

        }

      }
      heir._consequenceTag = inheritedBldg ? `📜 Inherited ${legacyGold}🪙 & ${inheritedBldg} from ${(deceased.name || 'Kin').split('-')[0]}!` : `📜 Inherited ${legacyGold}🪙 Estate from ${(deceased.name || 'Kin').split('-')[0]}!`;
      heir._consequenceTimer = 5.5;
    }

  }
  spawnFallingTree(x, y, fallDir = 1) {
    if (!this.fallingTrees) this.fallingTrees = [];
    if (this.fallingTrees.length > 12) this.fallingTrees.shift();
    this.fallingTrees.push({
      x, y, fallDir: fallDir >= 0 ? 1 : -1, angle: 0.04, angularVel: 1.15, phase: 'falling', dustRadius: 6, life: 3.6, maxLife: 3.6
    });
  }
  spawnBladeClashAndDisarm(x, y, foe = null, forceDisarm = false) {
    if (!this.bladeClashes) this.bladeClashes = [];
    if (!this.disarmedWeapons) this.disarmedWeapons = [];
    if (this.bladeClashes.length > 16) this.bladeClashes.shift();
    this.bladeClashes.push({ x, y, life: 0.65, maxLife: 0.65 });
    if (foe && (forceDisarm || Math.random() < 0.32) && (foe._disarmedTimer || 0) <= 0) {
      foe._disarmedTimer = 5.5;
      if (this.disarmedWeapons.length > 14) this.disarmedWeapons.shift();
      this.disarmedWeapons.push({
        x: foe.x, y: foe.y, z: 18, vx: (Math.random() - 0.5) * 95, vy: (Math.random() - 0.5) * 60, vz: 145, angle: 0, vRot: 16, weaponType: foe.weaponType || 'sword', weaponLabel: foe.weaponLabel || 'Steel Blade', ownerId: foe.id, life: 11.0
      });
      foe._consequenceTag = `\u{1F5E1}\uFE0F Disarmed (${foe.weaponLabel || 'Blade'} Flying)!`;
      foe._consequenceTimer = 3.5;
    }

  }
  spawnRollingBoulder(x, y, dirX = 1, dirY = 0.15, launcherName = 'Earthbender') {
    if (!this.rollingBoulders) this.rollingBoulders = [];
    if (this.rollingBoulders.length > 10) this.rollingBoulders.shift();
    const mag = Math.max(0.01, Math.hypot(dirX, dirY));
    this.rollingBoulders.push({
      id: Date.now() + Math.random(), x, y, z: 14, vx: (dirX / mag) * 145, vy: (dirY / mag) * 95, vz: 85, rot: 0, radius: 15, mass: 8.5, launcherName, life: 4.8, maxLife: 4.8
    });
  }
  applyShieldArmorKineticAndHitStop(game, attacker, target, baseDamage = 24, isBlunt = false, isSlash = true) {
    if (!target || target.hp <= 0) return baseDamage;
    if (!this.shieldShards) this.shieldShards = [];
    if (!this.sonicRings) this.sonicRings = [];
    if (!this.bloodSplatters) this.bloodSplatters = [];
    if (typeof target.shieldHp !== 'number') target.shieldHp = 100;
    if (typeof target.armorHp !== 'number') target.armorHp = 100;
    const avx = attacker ? (attacker.vx || 0) : 0;
    const avy = attacker ? (attacker.vy || 0) : 0;
    const tvx = target.vx || 0;
    const tvy = target.vy || 0;
    const vRel = Math.hypot(avx - tvx, avy - tvy) + Math.abs((attacker && attacker.vz) || 0) * 0.45;
    const keMult = Math.min(2.5, Math.max(1.0, 1.0 + vRel / 180));
    if (keMult >= 1.35) {
      this.sonicRings.push({ x: target.x, y: target.y, z: target.z || 8, r: 8, maxR: 52, life: 0.45, maxLife: 0.45 });
    }
    let dmg = Math.round(baseDamage * keMult);
    if (target.shieldHp > 0) {
      const shieldDmg = Math.round(dmg * (isBlunt ? 1.65 : 1.0));
      target.shieldHp = Math.max(0, target.shieldHp - shieldDmg);
      dmg = Math.round(dmg * (target.shieldHp > 0 ? 0.45 : 0.75));
      if (target.shieldHp <= 0) {
        for (let i = 0; i < 7; i++) {
          const ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.4;
          this.shieldShards.push({
            x: target.x, y: target.y, z: (target.z || 10) + 12, vx: Math.cos(ang) * (55 + Math.random() * 65), vy: Math.sin(ang) * (55 + Math.random() * 65), vz: 95 + Math.random() * 85, angle: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 14, life: 1.6
          });
        }
        target._consequenceTag = '🛡️💥 Shield Shattered! Guard Broken!';
        target._consequenceTimer = 3.0;
      }

    } else {
      target.armorHp = Math.max(0, target.armorHp - Math.round(dmg * 0.65));
    }
    if (isSlash && target.armorHp <= 45) {
      target._bleedTimer = 5.0;
    }
    if (dmg >= 28) {
      target._hitStopTimer = 0.065;
      if (attacker) attacker._hitStopTimer = 0.065;
    }
    if ((target.z || 0) > 4) {
      target.vz = Math.max(target.vz || 0, 155);
      target._consequenceTag = `⬆️ Air-Juggle Combo! (KE ${keMult.toFixed(1)}× • -${dmg} HP)`;
      target._consequenceTimer = 3.0;
    }
    const hitAng = attacker ? Math.atan2(target.y - attacker.y, wrapDX(attacker.x, target.x)) : Math.random() * Math.PI * 2;
    for (let i = 0; i < 4; i++) {
      const a = hitAng + (Math.random() - 0.5) * 0.9;
      const spd = 45 + Math.random() * 75;
      this.bloodSplatters.push({
        x: target.x, y: target.y, z: (target.z || 8) + 10, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: 65 + Math.random() * 55, r: 2 + Math.random() * 2.5, life: 1.4
      });
    }
    return dmg;
  }
  resolveAnatomicalHitZone(game, attacker, target, baseDamage = 24, forcedZone = null) {
    if (!target || target.hp <= 0) return {
      zone: 'none', zHit: 0, finalDmg: 0
    };
    const isBlunt = attacker && (attacker.weaponType === 'warhammer' || attacker.bender === 'earth');
    baseDamage = this.applyShieldArmorKineticAndHitStop(game, attacker, target, baseDamage, isBlunt, !isBlunt);
    if (!this.flyingHelmets) this.flyingHelmets = [];
    if (!this.anatomicalPopups) this.anatomicalPopups = [];
    const zHit = forcedZone === 'head' ? 26 : (forcedZone === 'arm' ? 15 : (forcedZone === 'leg' ? 5 : Math.round(4 + Math.random() * 26)));
    const tName = (target.name || 'Unit').split('-')[0];
    if (zHit >= 22) {
      const finalDmg = Math.round(baseDamage * 2.0);
      if (typeof target.hp === 'number' && !target.invincible) target.hp = Math.max(0, target.hp - finalDmg);
      target.headHp = Math.max(0, (target.headHp ?? 100) - 48);
      target._headConcussionTimer = 6.5;
      target._stunTimer = Math.max(target._stunTimer || 0, 1.25);
      if (this.flyingHelmets.length > 14) this.flyingHelmets.shift();
      this.flyingHelmets.push({
        x: target.x, y: target.y, z: 24, vx: (Math.random() - 0.5) * 110, vy: (Math.random() - 0.5) * 70, vz: 165, angle: 0, vRot: 14, label: '🪖 Flying Helmet (' + tName + ')', life: 8.5
      });
      if (this.anatomicalPopups.length > 18) this.anatomicalPopups.shift();
      this.anatomicalPopups.push({
        x: target.x, y: target.y, z: 32, text: `🎯 HEAD CONCUSSION! (z=${zHit} • 2.0× Crit -${finalDmg} HP • 🪖 Helmet Flying!)`, color: '#fb7185', life: 2.2, maxLife: 2.2
      });
      target._consequenceTag = `🎯 Head Concussion (2.0× Crit -${finalDmg} HP • 🪖 Helmet Flying!)`;
      target._consequenceTimer = 4.0;
      return {
        zone: 'head', zHit, finalDmg
      };
    } else if (zHit >= 10) {
      const finalDmg = Math.round(baseDamage * 1.35);
      if (typeof target.hp === 'number' && !target.invincible) target.hp = Math.max(0, target.hp - finalDmg);
      target.armHp = Math.max(0, (target.armHp ?? 100) - 45);
      target._armFractureTimer = 8.0;
      if (this.anatomicalPopups.length > 18) this.anatomicalPopups.shift();
      this.anatomicalPopups.push({
        x: target.x, y: target.y, z: 26, text: `💪 ARM FRACTURE! (z=${zHit} • -${finalDmg} HP • -35% Swing Spd!)`, color: '#fb923c', life: 2.2, maxLife: 2.2
      });
      target._consequenceTag = `💪 Arm Fracture (-${finalDmg} HP • -35% Swing Spd!)`;
      target._consequenceTimer = 4.0;
      return {
        zone: 'arm', zHit, finalDmg
      };
    } else {
      const finalDmg = Math.round(baseDamage * 1.25);
      if (typeof target.hp === 'number' && !target.invincible) target.hp = Math.max(0, target.hp - finalDmg);
      target.legHp = Math.max(0, (target.legHp ?? 100) - 52);
      target._legCrippleTimer = 9.0;
      if (this.anatomicalPopups.length > 18) this.anatomicalPopups.shift();
      this.anatomicalPopups.push({
        x: target.x, y: target.y, z: 20, text: `🦵 HAMSTRING CRIPPLED! (z=${zHit} • -${finalDmg} HP • -50% Spd Limp!)`, color: '#facc15', life: 2.2, maxLife: 2.2
      });
      target._consequenceTag = `🦵 Hamstring Crippled (-${finalDmg} HP • -50% Spd Limp!)`;
      target._consequenceTimer = 4.0;
      return {
        zone: 'leg', zHit, finalDmg
      };
    }

  }
  spawnGrappleShoulderThrow(game, thrower, target) {
    if (!thrower || !target) return;
    if (!this.thrownBodies) this.thrownBodies = [];
    const f = thrower.facing || 1;
    thrower.facing = -f;
    thrower.swingAnim = 0.7;
    thrower._consequenceTag = '🤼 Judo Shoulder-Throw on ' + ((target.name || 'Foe').split('-')[0]) + '!';
    thrower._consequenceTimer = 3.5;
    target.vz = 175;
    target.z = 18;
    target.kx = f * 155;
    target.ky = -25;
    target._isThrownProjectile = true;
    target._consequenceTag = '🤼 Hurled Through Air (Human Projectile)!';
    target._consequenceTimer = 3.5;
    if (this.thrownBodies.length > 10) this.thrownBodies.shift();
    this.thrownBodies.push({
      unit: target, startX: thrower.x, startY: thrower.y, x: target.x, y: target.y, throwerName: (thrower.name || 'Master').split('-')[0], targetName: (target.name || 'Challenger').split('-')[0], rot: 0, life: 2.8, maxLife: 2.8
    });
  }
  spawnImpactCrater(x, y, radius = 26, label = '🕳️ Impact Crater (-20% Spd)') {
    if (!this.impactCraters) this.impactCraters = [];
    if (this.impactCraters.length > 14) this.impactCraters.shift();
    this.impactCraters.push({ x, y, radius, label, life: 55.0, maxLife: 55.0 });
  }
  spawnMountedCavalryCharge(x, y, dirX = 1, riderName = 'Aethelgard Lancer') {
    if (!this.cavalryCharges) this.cavalryCharges = [];
    if (this.cavalryCharges.length > 6) this.cavalryCharges.shift();
    this.cavalryCharges.push({
      id: Date.now() + Math.random(), x, y, vx: (dirX >= 0 ? 1 : -1) * 135, vy: 8, mount: Math.random() < 0.5 ? 'mammoth' : 'sabre', riderName, life: 4.2
    });
  }
  triggerRadialPressureShockwave(game, x, y, maxRadius = 155, peakForce = 240, label = '💥 1/r² Newtonian Shockwave!') {
    if (!this.pressureShockwaves) this.pressureShockwaves = [];
    if (this.pressureShockwaves.length > 10) this.pressureShockwaves.shift();
    this.pressureShockwaves.push({ id: Date.now() + Math.random(), x, y, radius: 12, maxRadius, peakForce, label, life: 0.95, maxLife: 0.95 });
  }
  triggerThermoAndHydroConductivity(game, sourceUnit) {
    if (!game || !sourceUnit) return;
    if (!Array.isArray(this.hydroLightningArcs)) this.hydroLightningArcs = [];
    if (Array.isArray(this.elementalPatches)) {
      for (const ep of this.elementalPatches) {
        if (!ep) continue;
        if (ep.type === 'ice') {
          ep.type = 'water_puddle';
          ep.label = '💧 Melted Water Puddle';
          ep.life = Math.max(ep.life || 8, 12);
        } else if (ep.type === 'magma') {
          ep.type = 'obsidian';
          ep.label = '🪨 Solidified Obsidian Crust';
          ep.life = Math.max(ep.life || 10, 15);
        }

      }

    }
    const pool = [...(game.villagers || []), ...(game.enemies || [])].filter(v => v && v !== sourceUnit && (v.hp ?? 100) > 0 && Math.hypot(wrapDX(sourceUnit.x, v.x), sourceUnit.y - v.y) < 175).slice(0, 4);
    let prev = sourceUnit;
    for (const target of pool) {
      target.hp = Math.max(0, (target.hp ?? 100) - 26);
      target._stunTimer = Math.max(target._stunTimer || 0, 1.4);
      target._hitFlash = 0.35;
      target._consequenceTag = '⚡ Hydro-Conductive Lightning Arc (-26 HP • Wet Zone)!';
      target._consequenceTimer = 3.2;
      this.hydroLightningArcs.push({
        x1: prev.x, y1: prev.y, x2: target.x, y2: target.y, label: '⚡ Hydro-Conductive Arc!', life: 0.75, maxLife: 0.75
      });
      prev = target;
    }

  }
  spawnVerletWhipChain(game, owner, target) {
    if (!owner || !target) return;
    if (!Array.isArray(this.verletChains)) this.verletChains = [];
    const nodes = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const nx = owner.x + (target.x - owner.x) * t;
      const ny = owner.y + (target.y - owner.y) * t;
      nodes.push({ x: nx, y: ny, oldX: nx, oldY: ny });
    }
    target._consequenceTag = '⛓️ Verlet Whip-Chain Yank (F=285N Tension)!';
    target._consequenceTimer = 3.2;
    this.verletChains.push({ owner, target, nodes, restLen: 12, life: 2.6, maxLife: 2.6 });
  }
  spawnBernoulliVortex(x, y) {
    if (!Array.isArray(this.bernoulliVortices)) this.bernoulliVortices = [];
    this.bernoulliVortices.push({ x, y, radius: 92, life: 3.4, maxLife: 3.4, phase: 0 });
  }
  spawnRiverTsunamiWave(x, dirX = 1) {
    if (!Array.isArray(this.tsunamiWaves)) this.tsunamiWaves = [];
    this.tsunamiWaves.push({ x, y: RIVER_Y, vx: (dirX >= 0 ? 1 : -1) * 125, width: 68, height: 26, life: 4.2, maxLife: 4.2 });
  }
  spawnFulcrumLeverCatapult(game, x, y, victim) {
    if (!Array.isArray(this.fulcrumLevers)) this.fulcrumLevers = [];
    this.fulcrumLevers.push({ id: Date.now() + Math.random(), x, y, angle: -0.38, targetAngle: 0.46, life: 2.8, maxLife: 2.8 });
    if (victim) {
      victim.vz = 195;
      victim.z = 26;
      victim._consequenceTag = '🪵 Fulcrum Lever Launch (τ=420 N·m • z=44px)!';
      victim._consequenceTimer = 3.8;
    }

  }
  spawnGranularAvalanche(x, y) {
    if (!Array.isArray(this.avalancheSlides)) this.avalancheSlides = [];
    const rocks = [];
    for (let i = 0; i < 8; i++) {
      rocks.push({
        dx: (i - 3.5) * 9 + (Math.random() - 0.5) * 6, dy: (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 18, vy: 58 + Math.random() * 34, r: 4 + (i % 3) * 1.6
      });
    }
    this.avalancheSlides.push({ id: Date.now() + Math.random(), x, y, rocks, mu: 0.42, life: 3.2, maxLife: 3.2 });
  }
  spawnSupersonicMachCone(game, x, y, dirX = 1, ownerName = 't101s') {
    if (!Array.isArray(this.machCones)) this.machCones = [];
    const dir = dirX >= 0 ? 1 : -1;
    this.machCones.push({ id: Date.now() + Math.random(), x, y, dir, vx: dir * 165, ownerName, life: 2.2, maxLife: 2.2 });
  }
  spawnElasticPoleVault(unit) {
    if (!unit) return;
    if (!Array.isArray(this.elasticPoleVaults)) this.elasticPoleVaults = [];
    unit.vz = Math.max(unit.vz || 0, 165);
    unit.z = Math.max(unit.z || 0, 22);
    unit._consequenceTag = '🎋 Elastic Pole-Vault (U=½kx² • z=34px)!';
    unit._consequenceTimer = 3.2;
    this.elasticPoleVaults.push({ x: unit.x, y: unit.y, unit, bend: 14, life: 2.2, maxLife: 2.2 });
  }
  spawnFerromagneticLorentzField(game, x, y) {
    if (!Array.isArray(this.magneticFields)) this.magneticFields = [];
    this.magneticFields.push({
      id: Date.now() + Math.random(), x, y, radius: 105, phase: 'attract', life: 3.4, maxLife: 3.4
    });
  }
  triggerAdvancedPhysicsShowcase(game, actor) {
    const u = actor || (game && game.getSelectedUnit ? game.getSelectedUnit() : null) || (game && game.villagers && game.villagers[0]);
    if (!game || !u) return;
    const f = u.facing || 1;
    this.spendPhysicalResource(game, 0, 1, 0, 0);
    this.spawnRollingBoulder(u.x + 18 * f, u.y, f, 0.12, u.greatTitle || u.name || 'Sovereign');
    this.triggerRadialPressureShockwave(game, u.x + 48 * f, u.y + 10, 155, 240, '💥 1/r² Newtonian Shockwave!');
    this.spawnSoundWave(game, u.x, u.y, 130, '🔊 Shockwave Boom');
    this.spawnFallingTree(u.x - 42 * f, u.y - 18, f);
    if (Array.isArray(this.treeStumps)) this.treeStumps.push({ x: u.x - 42 * f, y: u.y - 18 });
    const targetFoe = (Array.isArray(game.enemies) && game.enemies.find((e) => e && !e.isBoss)) || (Array.isArray(game.villagers) && game.villagers.find((v) => v && v !== u));
    this.spawnBladeClashAndDisarm(u.x + 28 * f, u.y + 6, targetFoe || u, true);
    if (targetFoe) {
      targetFoe._knockdownTimer = 1.65;
      targetFoe._rollRecoveryTimer = 0.75;
      targetFoe.vz = 115;
      targetFoe._consequenceTag = '\u{1F9B5} Leg-Sweep Knockdown \u2192 \u{1F938} Kip-Up Roll!';
      targetFoe._consequenceTimer = 4.0;
    }
    if (targetFoe) {
      this.spawnGrappleShoulderThrow(game, u, targetFoe);
    }
    this.spawnImpactCrater(u.x + 48 * f, u.y + 10, 28, '🕳️ Blast Crater (-20% Spd)');
    this.spawnMountedCavalryCharge(u.x - 35 * f, u.y + 22, f, u.greatTitle || u.name || 'Sovereign');
    if (!this.buoyantRiverObjects) this.buoyantRiverObjects = [];
    this.buoyantRiverObjects.push({
      id: Date.now() + Math.random(), x: u.x, y: RIVER_Y + (Math.random() - 0.5) * 28, vx: 36, type: 'log', label: '🌊 Buoyant Timber Log (Drifting Downstream)', life: 35.0
    });
    this.windSpeed = 34;
    this.windAngle = f >= 0 ? 0.18 : Math.PI - 0.18;
    this.windVx = Math.cos(this.windAngle) * this.windSpeed;
    this.windVy = Math.sin(this.windAngle) * this.windSpeed * 0.45;
    game.windVx = this.windVx;
    game.windVy = this.windVy;
    if (!this.windGustParticles) this.windGustParticles = [];
    for (let w = 0; w < 10; w++) {
      this.windGustParticles.push({
        x: u.x + (Math.random() - 0.5) * 260, y: u.y + (Math.random() - 0.5) * 160, vx: this.windVx * 4.2, vy: this.windVy * 4.2, len: 28 + Math.random() * 22, life: 1.4
      });
    }
    u.swingAnim = 0.65;
    const foeFirst = targetFoe ? (targetFoe.name || 'Foe').split('-')[0] : 'Challenger';
    const anatPool = [...(Array.isArray(game.enemies) ? game.enemies : []), ...(Array.isArray(game.villagers) ? game.villagers : [])].filter(v => v && v !== u && v.hp > 0);
    ['head', 'arm', 'leg'].forEach((zone, zIdx) => {
      const victim = anatPool[zIdx] || targetFoe || u; if (zIdx === 0 && victim) {
        victim.shieldHp = 25; victim.armorHp = 30; victim.z = 16;
      }
      this.resolveAnatomicalHitZone(game, u, victim, 24, zone);
    });
    this.triggerThermoAndHydroConductivity(game, u);
    if (targetFoe) this.spawnVerletWhipChain(game, u, targetFoe);
    this.spawnBernoulliVortex(u.x + 54 * f, u.y - 14);
    this.spawnRiverTsunamiWave(u.x, f);
    this.spawnFulcrumLeverCatapult(game, u.x - 28 * f, u.y + 18, targetFoe);
    this.spawnGranularAvalanche(u.x + 68 * f, u.y - 24);
    this.spawnSupersonicMachCone(game, u.x, u.y - 6, f, u.greatTitle || u.name || 't101s');
    this.spawnElasticPoleVault(u);
    this.spawnFerromagneticLorentzField(game, u.x + 36 * f, u.y + 14);
    const b0 = Array.isArray(game.buildings) ? game.buildings.find(b => b && b.hp > 0 && b.type !== 'town_center') : null;
    if (b0) b0._leanAngle = 0.28 * f;
    u._consequenceTag = '🪵 Fulcrum Lever + ⛰️ Avalanche + 🔊 Mach 1.4 Cone + 🎋 Pole-Vault + 🧲 Lorentz Rail!';
    u._consequenceTimer = 4.8;
    if (typeof document !== 'undefined') {
      const bannerEl = document.getElementById('eventBannerText');
      if (bannerEl) {
        bannerEl.textContent = `\u{1FAA8} 2.5D PHYSICS: Rolling Boulder + \u{1F332} Timber-Felling Arc + \u2694\uFE0F Blade-Lock Disarm + \u{1F32C}\uFE0F Wind (${this.windSpeed} mph) + \u{1F9B5} Knockdown Roll!`;
      }

    }
    if (typeof game.showToast === 'function') {
      game.showToast('\u{1FAA8} Triggered 2.5D Rolling Boulder, Timber-Felling Arc, Blade-Lock Disarm, Wind Gusts & Knockdown Roll!', 'amber');
    }

  }
  triggerOneVsTenArenaTrial(game, champion) {
    if (!game || !champion || !Array.isArray(game.enemies)) return;
    champion.knowledge = Math.max(78, (champion.knowledge || 40) + 25);
    champion.understanding = Math.max(84, (champion.understanding || 45) + 25);
    champion.wisdom = Math.max(82, (champion.wisdom || 40) + 25);
    champion.renown = (champion.renown || 20) + 45;
    champion.chosenLifePath = '🐉 Path of the 1-vs-10 Peerless Master';
    const knownRivals = (game.enemies || []).filter((e) => e && !e.isBoss && e !== champion && (e.age ?? 20) >= 18 && (e.hp ?? 100) > 0).slice(0, 10);
    if (!knownRivals.length) {
      champion._consequenceTag = '🕊️ NO ADULT RIVALS AVAILABLE FOR TRIAL';
      champion._consequenceTimer = 3.5;
      return;
    }
    knownRivals.forEach((foe, k) => {
      const ang = (k / Math.max(1, knownRivals.length)) * Math.PI * 2; foe.x = wrapX(champion.x + Math.cos(ang) * 52, WORLD_W); foe.y = Math.max(1450, Math.min(WORLD_H - 180, champion.y + Math.sin(ang) * 38)); foe.vx = 0; foe.vy = 0; foe.facing = Math.cos(ang) > 0 ? -1 : 1; foe._isTrialChallenger = true; foe._trialTarget = champion; foe.state = 'attack';
    });
    if (game.cam) {
      game.cam.followSelected = false;
      game.cam.targetX = champion.x;
      game.cam.targetY = champion.y;
      if ((game.cam.targetZoom || 1) < 1.25) game.cam.targetZoom = 1.45;
      if (typeof game.updateZoomHUD === 'function') game.updateZoomHUD();
    }
    champion._whirlwindCd = 0.05;
    champion._consequenceTag = '🐉 1-vs-10 PEERLESS TRIAL BEGINS!';
    champion._consequenceTimer = 4.5;
    if (typeof document !== 'undefined') {
      const bannerEl = document.getElementById('eventBannerText');
      if (bannerEl) {
        bannerEl.textContent = `⚔️ 1-vs-${knownRivals.length} TRIAL (Zero Spawning): ${champion.greatTitle || champion.name} faces ${knownRivals.length} known rival warriors!`;
      }

    }
    if (typeof game.updateInspector === 'function') game.updateInspector();
    if (typeof game.showToast === 'function') {
      game.showToast(`⚔️ ${champion.name} enters a 1-vs-10 Trial of Knowledge, Understanding & Wisdom!`, 'amber');
    }

  }
  stepProjectileAmmoAndResupply(game, u, dt, isEnemy = false) {
    if (u.bender) {
      if (typeof u.maxChi !== 'number') {
        u.maxChi = 8;
        u.chi = 8;
      }
      if ((u._chiCastCd || 0) > 0) u._chiCastCd = Math.max(0, u._chiCastCd - dt);
      if (u.chi > 0 && ((u.kataTimer || 0) > 0 || (u.swingAnim || 0) > 0.28) && (u._chiCastCd || 0) <= 0) {
        u._chiCastCd = 1.1;
        u.chi = Math.max(0, u.chi - 1);
      }
      if (u._isSleeping || (u.hunger || 0) < 10) {
        u.chi = Math.min(u.maxChi, u.chi + dt * 1.4);
      }

    }
    const isBow = u && (u.weaponType === 'bow' || u.isArcher || (u.weaponLabel && u.weaponLabel.toLowerCase().includes('bow')));
    if (!isBow) return false;
    if (typeof u.maxAmmo !== 'number') u.maxAmmo = 12;
    if (typeof u.ammo !== 'number') u.ammo = 6 + ((u.id || 0) % 7);
    u._ammoCooldown = Math.max(0, (u._ammoCooldown || 0) - dt);
    if (!u._resupplyingArrows && (u.state === 'attack' || (u.swingAnim || 0) > 0.28) && u._ammoCooldown <= 0 && u.ammo > 0) {
      u.ammo = Math.max(0, u.ammo - 1);
      u._ammoCooldown = 0.85;
    }
    if (u.ammo <= 0) u._resupplyingArrows = true;
    if (u._resupplyingArrows) {
      u._roleBadge = '🏹 Out of Arrows (0/12)! Walking to Store to Craft More!';
      const ownerId = isEnemy ? u.aiOwnerId : 'player';
      const candidates = (game.buildings || []).filter((b) => b && b.owner === ownerId && (b.type === 'market' || b.type === 'town_center' || b.type === 'barracks'));
      let storeB = null;
      let bestDist = Infinity;
      for (const b of candidates) {
        const d = Math.hypot(wrapDX(u.x, b.x), b.y - u.y);
        if (d < bestDist) {
          bestDist = d;
          storeB = b;
        }

      }
      if (!storeB && game.buildings && game.buildings[0]) storeB = game.buildings[0];
      if (storeB) {
        const dx = wrapDX(u.x, storeB.x);
        const dy = storeB.y - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist > (storeB.radius || 32) + 18) {
          u.x = wrapX(u.x + (dx / Math.max(1, dist)) * 52 * dt, WORLD_W);
          u.y += (dy / Math.max(1, dist)) * 38 * dt;
          u.state = 'move';
          u._motiveBadge = u._roleBadge;
          return true;
        }
        if (!isEnemy) this.spendPhysicalResource(game, 2, 1, 0, 0);
        u.ammo = u.maxAmmo;
        u._resupplyingArrows = false;
        u._consequenceTag = '🏹 Crafted +12 Arrows (-2🪵 -1🪨)';
        u._consequenceTimer = 3.2;
        if (Array.isArray(this.depositPopups)) {
          this.depositPopups.push({
            x: storeB.x, y: storeB.y - 30, text: '🏹 Crafted +12 Arrows (-2🪵 -1🪨)', color: '#38bdf8', life: 2.0, maxLife: 2.0
          });
        }

      }
      return true;
    }
    return false;
  }
  stepKnowledgeWisdomAndGreatness(game, u, dt, isEnemy = false) {
    if (!u || u.isBoss) return;
    if (typeof u.knowledge !== 'number') {
      const s = u.id || 1;
      u.knowledge = u.isT101s ? 88 : 22 + (s * 13) % 45;
      u.understanding = u.isT101s ? 92 : 20 + (s * 17) % 48;
      u.wisdom = u.isT101s ? 90 : 18 + (s * 19) % 46;
      u.renown = u.isT101s ? 95 : 10 + (s * 11) % 35;
      const PATHS = ['⚔️ Path of the 1-vs-10 Peerless Fighter', '🦉 Path of the All-Wise Sage', '🏛️ Path of the Grand Architect', '👑 Path of the Sovereign Conqueror'];
      u.chosenLifePath = u.isT101s ? '👑 Path of the One Ring Sovereign' : PATHS[s % PATHS.length];
    }
    if (u.state === 'chop' || u.state === 'build') {
      u.knowledge = Math.min(100, u.knowledge + dt * 0.45);
      u.understanding = Math.min(100, u.understanding + dt * 0.35);
    } else if (u.state === 'attack' || (u.swingAnim || 0) > 0.05) {
      u.understanding = Math.min(100, u.understanding + dt * 0.85);
      u.wisdom = Math.min(100, u.wisdom + dt * 0.55);
    }
    const opponents = isEnemy ? (game.villagers || []) : (game.enemies || []);
    const foes = [];
    const oppSet = new Set(opponents);
    const nearbyCandidates = game.spatialGrid ? game.spatialGrid.query(u.x, u.y, 120) : opponents;
    for (const f of nearbyCandidates) {
      if (f && !f._isBuilding && oppSet.has(f) && (f.hp ?? 100) > 0 && Math.hypot(wrapDX(u.x, f.x), u.y - f.y) < 115) {
        foes.push(f);
        if (foes.length >= 10) break;
      }

    }
    u._outnumberedCount = foes.length;
    if (foes.length >= 2 && ((u.understanding || 0) >= 35 || u.isT101s || (u.level || 1) >= 2)) {
      u._whirlwindCd = (u._whirlwindCd || 0) - dt;
      if (u._whirlwindCd <= 0) {
        u._whirlwindCd = 0.82;
        u.swingAnim = 0.65;
        u.blockAnim = 0.45;
        u.dodgeAnim = 0.32;
        const mult = 1 + 0.18 * foes.length + ((u.understanding || 40) + (u.wisdom || 40)) / 200;
        const dmg = Math.round((u.attack || 22) * mult);
        let defeated = 0;
        for (const f of foes) {
          if (f.invincible) continue;
          f.hitFlash = 0.22;
          const dxF = wrapDX(u.x, f.x), dyF = f.y - u.y, dF = Math.max(6, Math.hypot(dxF, dyF));
          f.kx = (dxF / dF) * 135;
          f.ky = (dyF / dF) * 135;
          f.vz = 125;
          this.resolveAnatomicalHitZone(game, u, f, dmg);
          if (f.hp <= 0) {
            defeated++;
            if (typeof game.handleUnitDeath === 'function') game.handleUnitDeath(f, `Defeated by ${u.name || 'Champion'}`, u, !isEnemy);
            const idx = opponents.indexOf(f);
            if (idx !== -1 && !f.isBoss && !f.isT101s) opponents.splice(idx, 1);
          }

        }
        u.hp = Math.min(u.maxHp || 250, (u.hp || 200) + foes.length * 8);
        u.renown = (u.renown || 10) + foes.length * 4 + defeated * 12;
        u.kills = (u.kills || 0) + defeated;
        u.understanding = Math.min(100, (u.understanding || 40) + 4);
        u.wisdom = Math.min(100, (u.wisdom || 40) + 4);
        this.awardUnitXP(u, 22 + foes.length * 5, '1-vs-10 Mastery');
        u._consequenceTag = `🐉 1-vs-${foes.length} Counter-Sweep! (-${dmg} HP to all • ${u.greatTitle || 'Rising Legend'})`;
        u._consequenceTimer = 2.8;
      }

    }
    const baseName = (u.baseName || u.name || 'Hero').replace(/ the Great| the Peerless| the Wise/gi, '');
    u.baseName = baseName;
    const totalMind = (u.knowledge || 0) + (u.understanding || 0) + (u.wisdom || 0);
    if ((u.renown || 0) >= 85 || (u.kills || 0) >= 6 || totalMind >= 235 || u.isT101s) {
      if (!u._crownedGreat) {
        u._crownedGreat = true;
        u.greatTitle = `${baseName.split('-')[0]} THE GREAT`;
        u.maxHp = (u.maxHp || 220) + 120;
        u.hp = u.maxHp;
        u.attack = (u.attack || 22) + 18;
        u._consequenceTag = `👑 Ascended as "${u.greatTitle}"!`;
        this.logChronicleEvent(`👑 ${u.greatTitle} ascended in glory!`);
        u._consequenceTimer = 5.5;
      }

    } else if ((u.renown || 0) >= 50 || (u.understanding || 0) >= 65) u.greatTitle = `${baseName.split('-')[0]} the Peerless`;
    else if ((u.wisdom || 0) >= 65) u.greatTitle = `${baseName.split('-')[0]} the Wise`;
  }
  awardUnitXP(u, amount = 10, reason = 'Practice') {
    if (!u || u.isBoss) return;
    if (typeof u.xp !== 'number') u.xp = 20 + ((u.id || 0) % 5) * 15;
    if (typeof u.level !== 'number') u.level = 1;
    if (!Array.isArray(u.unlockedSkills)) u.unlockedSkills = ['Basic Training'];
    u.xp += amount;
    if (u.xp >= u.level * 100 && u.level < 10) {
      u.level += 1;
      u._levelUpTimer = 3.5;
      u.maxHp = (u.maxHp || 180) + 28;
      u.hp = Math.min(u.maxHp, (u.hp || 180) + 45);
      u.attack = (u.attack || 16) + 4;
      const RANKS = ['Novice', 'Novice', 'Apprentice', 'Adept', 'Master', 'Grandmaster'];
      u.rankTitle = RANKS[Math.min(5, u.level)] || `Lv.${u.level} Legend`;
      let newSkill = '';
      if (u.bender) {
        if (u.level === 2) newSkill = u.bender === 'fire' ? 'Jet-Stepping' : u.bender === 'water' ? 'Wave-Surfing' : u.bender === 'earth' ? 'Seismic Sense' : 'Air-Scooter';
        else if (u.level === 3) newSkill = `${u.bender.toUpperCase()} Bulwark Shield`;
        else if (u.level === 4) {
          u.subElement = u.bender === 'fire' ? 'lightning' : u.bender === 'water' ? 'ice' : u.bender === 'earth' ? 'lava' : 'flight';
          newSkill = u.bender === 'fire' ? '⚡ Lightning Generation' : u.bender === 'water' ? '❄️ Ice & Blood Mastery' : u.bender === 'earth' ? '🌋 Lavabending' : '🦅 Weightless Flight';
        } else newSkill = '⛩️ Elemental Grandmaster';
      } else if (u.talent === 'martial_prodigy' || u.weaponType || u.profession === 'soldier' || u.profession === 'hunter') {
        if (u.level === 2) newSkill = '🛡️ Shield Parry & Dodge';
        else if (u.level === 3) {
          u.talent = 'martial_prodigy';
          newSkill = `⚔️ ${u.weaponLabel || 'Weapon'} Crit Mastery`;
        } else if (u.level === 4) newSkill = '🦣 Prehistoric Mount Mastery';
        else newSkill = '👑 Warlord Command';
      } else {
        if (u.level === 2) newSkill = '💪 Strong Back (-50% Load Drag)';
        else if (u.level === 3) {
          u.talent = 'master_artisan';
          newSkill = '⚒️ Master Artisan (+50% Speed)';
        } else if (u.level === 4) newSkill = '⚖️ Merchant Tycoon (+4🪙 Wage)';
        else newSkill = '🏛️ Guild Grandmaster';
      }
      if (newSkill && !u.unlockedSkills.includes(newSkill)) u.unlockedSkills.push(newSkill);
      u._consequenceTag = `⬆️ LEVEL UP! Lv.${u.level} ${u.rankTitle} • Unlocked: ${newSkill || reason}!`;
      u._consequenceTimer = 4.2;
    }

  }
  spendPhysicalResource(game, costWood = 0, costStone = 0, costFood = 0, costGold = 0) {
    if (!game || !game.resources) return false;
    const r = game.resources;
    if ((r.wood || 0) < costWood || (r.stone || 0) < costStone || (r.food || 0) < costFood || (r.gold || 0) < costGold) return false;
    r.wood = Math.max(0, (r.wood || 0) - costWood);
    r.stone = Math.max(0, (r.stone || 0) - costStone);
    r.food = Math.max(0, (r.food || 0) - costFood);
    r.gold = Math.max(0, (r.gold || 0) - costGold);
    game._authorizedResourceSnapshot = { ...r };
    if (typeof game.updateHUD === 'function') game.updateHUD();
    if (typeof document !== 'undefined') {
      const wEl = document.getElementById('resWood');
      const sEl = document.getElementById('resStone');
      const fEl = document.getElementById('resFood');
      const gEl = document.getElementById('resGold');
      if (wEl) wEl.textContent = Math.floor(r.wood);
      if (sEl) sEl.textContent = Math.floor(r.stone);
      if (fEl) fEl.textContent = Math.floor(r.food);
      if (gEl) gEl.textContent = Math.floor(r.gold);
    }
    return true;
  }
  resolveSmartLabelY(sx, sy, textWidth = 110, isPriority = false) {
    if (this.labelMode === 'minimal' && !isPriority) return null;
    if (this.labelMode === 'all') return sy;
    if (!Array.isArray(this._frameLabelBoxes)) this._frameLabelBoxes = [];
    let y = sy;
    for (let i = 0; i < 3; i++) {
      const hit = this._frameLabelBoxes.some(b => Math.abs(b.y - y) < 11 && sx + textWidth * 0.5 > b.x1 && sx - textWidth * 0.5 < b.x2);
      if (!hit) break;
      y -= 12;
    }
    this._frameLabelBoxes.push({ x1: sx - textWidth * 0.5, x2: sx + textWidth * 0.5, y });
    return y;
  }
  loadKnownWorld(game) {
    if (!game || typeof localStorage === 'undefined') return false;
    try {
      const raw = localStorage.getItem('one_ring_known_world_v1');
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data) return false;
      if (data.resources && game.resources) Object.assign(game.resources, data.resources);
      if (Array.isArray(data.villagers) && Array.isArray(game.villagers)) {
        for (const sv of data.villagers) {
          const v = game.villagers.find(u => u && (u.id === sv.id || (sv.name && u.name === sv.name)));
          if (v) {
            if (typeof sv.x === 'number') v.x = sv.x;
            if (typeof sv.y === 'number') v.y = sv.y;
            if (typeof sv.hp === 'number') v.hp = sv.hp;
            if (typeof sv.k === 'number') v.knowledge = sv.k;
            if (typeof sv.u === 'number') v.understanding = sv.u;
            if (typeof sv.w === 'number') v.wisdom = sv.w;
            if (typeof sv.gold === 'number') v.walletGold = sv.gold;
          }

        }

      }
      if (Array.isArray(data.buildings) && Array.isArray(game.buildings)) {
        for (const sb of data.buildings) {
          const b = game.buildings.find(bd => bd && (bd.id === sb.id || (sb.name && bd.name === sb.name)));
          if (b && typeof sb.hp === 'number') b.hp = sb.hp;
        }

      }
      this.logChronicleEvent(`📂 Loaded Known World Snapshot (${(data.villagers || []).length} Citizens Restored)!`);
      if (typeof game.showToast === 'function') game.showToast(`📂 Loaded Known World Snapshot (${(data.villagers || []).length} Citizens Restored)!`, 'lime');
      this._lastCensusRenderMs = 0;
      this.updateWorldCensusHUD(game);
      return true;
    } catch (_) {
      return false;
    }

  }
  ransomCapturedPrisoner(game) {
    if (!game) return;
    const all = [...(game.enemies || []), ...(game.villagers || [])];
    const pris = all.find(u => u && u._isCapturedPrisoner && !u.deceased);
    if (!pris) {
      if (typeof game.showToast === 'function') game.showToast('⛓️ No captured prisoners in the Stockade to ransom!', 'amber');
      return;
    }
    pris._isCapturedPrisoner = false;
    pris._motiveBadge = '🕊️ Ransomed & Released';
    pris.hp = Math.max(pris.hp || 1, Math.round((pris.maxHp || 100) * 0.5));
    pris.x = Math.min(WORLD_W - 80, (pris.x || 560) + 180);
    if (game.resources) {
      game.resources.gold = (game.resources.gold || 0) + 25;
      game._authorizedResourceSnapshot = { ...game.resources };
      if (typeof game.updateHUD === 'function') game.updateHUD();
      if (typeof document !== 'undefined') {
        const gEl = document.getElementById('resGold');
        if (gEl) gEl.textContent = Math.floor(game.resources.gold);
      }

    }
    this.logChronicleEvent(`🪙 Ransomed prisoner ${pris.name} for +25🪙 Gold!`);
    if (typeof game.showToast === 'function') game.showToast(`🪙 Ransomed ${pris.name} for +25🪙 Gold!`, 'emerald');
  }
  logChronicleEvent(text) {
    if (!this.worldChronicle) this.worldChronicle = [];
    const now = new Date();
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    this.worldChronicle.unshift({
      time: `${mm}:${ss}`, text
    });
    if (this.worldChronicle.length > 24) this.worldChronicle.length = 24;
  }
  saveKnownWorld(game) {
    if (!game || typeof localStorage === 'undefined') return false;
    try {
      const payload = {
        savedAt: Date.now(), villagers: (game.villagers || []).map(u => ({ id: u.id, name: u.name, age: u.age, hp: u.hp, maxHp: u.maxHp, x: u.x, y: u.y, role: u.role, greatTitle: u.greatTitle })), rivals: (game.enemies || []).map(e => ({ id: e.id, name: e.name, tribe: e.tribeName || e.tribe, age: e.age, hp: e.hp, maxHp: e.maxHp, x: e.x, y: e.y, isBoss: e.isBoss })), buildings: (game.buildings || []).map(b => ({ id: b.id, name: b.name, type: b.type, x: b.x, y: b.y, hp: b.hp, maxHp: b.maxHp })), resources: game.resources || {

        }, chronicle: this.worldChronicle || []
      };
      localStorage.setItem('one_ring_known_world_v1', JSON.stringify(payload));
      this.logChronicleEvent(`💾 Known World Saved (${payload.villagers.length} citizens, ${payload.rivals.length} rivals, ${payload.buildings.length} structures)`);
      if (typeof game.showToast === 'function') game.showToast('💾 Known World saved!', 'lime');
      this._lastCensusRenderMs = 0;
      this.updateWorldCensusHUD(game);
      return true;
    } catch (_) {
      return false;
    }

  }
  recruitKnownRival(game) {
    if (!game || !Array.isArray(game.enemies) || !Array.isArray(game.villagers)) return null;
    const idx = game.enemies.findIndex(e => e && !e.isBoss && e.hp > 0 && (e.age ?? 22) >= 16);
    if (idx === -1) {
      if (typeof game.showToast === 'function') game.showToast('No eligible adult rival available to recruit.', 'amber');
      return null;
    }
    const [rival] = game.enemies.splice(idx, 1);
    const rName = (rival.name || 'Wanderer').split('-')[0];
    const rTribe = rival.tribeName || rival.tribe || 'Rival Tribe';
    rival.isEnemy = false;
    rival.tribe = 'Aethelgard';
    rival.tribeName = 'Aethelgard';
    rival._consequenceTag = `🤝 Migrated from ${rTribe}!`;
    rival._consequenceTimer = 4.5;
    game.villagers.push(rival);
    this.logChronicleEvent(`🤝 ${rName} migrated from ${rTribe} to Aethelgard!`);
    if (typeof game.showToast === 'function') game.showToast(`🤝 ${rName} joined Aethelgard!`, 'lime');
    this._lastCensusRenderMs = 0;
    this.updateWorldCensusHUD(game);
    return rival;
  }
  updateWorldCensusHUD(game) {
    if (!game || typeof document === 'undefined') return;
    const playerHumans = Array.isArray(game.villagers) ? game.villagers.filter((v) => v && (v.hp ?? 1) > 0).length : 0;
    const rivalHumans = Array.isArray(game.enemies) ? game.enemies.filter((e) => e && !e.isBoss && (e.hp ?? 1) > 0).length : 0;
    const totalHumans = playerHumans + rivalHumans;
    const buildings = Array.isArray(game.buildings) ? game.buildings : [];
    const totalHouses = buildings.filter((b) => b && b.type === 'hut').length;
    const totalStructures = buildings.length;
    const totalNodes = Array.isArray(game.resourcesNodes) ? game.resourcesNodes.length : 0;
    const btn = document.getElementById('btnWorldCensus');
    if (btn) btn.textContent = `📊 Census: ${totalHumans} Humans • ${totalHouses} Houses (${totalStructures} Bldgs) • 🚫0 Spawns`;
    const panel = document.getElementById('oneRingCensusPanel');
    const body = document.getElementById('oneRingCensusBody');
    if (panel && body && !panel.classList.contains('hidden') && panel.style.display !== 'none') {
      if (!body._delegatedBound) {
        body._delegatedBound = true;
        body.onclick = (ev) => {
          const t = ev?.target;
          if (!t || typeof t.closest !== 'function') return;
          if (t.closest('#btnSaveKnownWorld')) {
            this.saveKnownWorld(game);
            return;
          }
          if (t.closest('#btnLoadKnownWorld')) {
            this.loadKnownWorld(game);
            return;
          }
          if (t.closest('#btnRecruitRivalInPanel')) {
            this.recruitKnownRival(game);
            return;
          }
          if (t.closest('#btnRansomPrisonerInPanel')) {
            this.ransomCapturedPrisoner(game);
            return;
          }
          const jumpEl = t.closest('[data-jump-uid]');
          if (jumpEl) {
            const uid = Number(jumpEl.getAttribute('data-jump-uid'));
            const found = [...(game.villagers || []), ...(game.enemies || [])].find(x => x && Number(x.id) === uid);
            if (found) {
              game.selectedIds = [found.id];
              if (game.cam) {
                game.cam.targetX = found.x;
                game.cam.targetY = found.y;
              }
              if (typeof game.updateInspector === 'function') game.updateInspector();
              if (typeof game.updateZoomHUD === 'function') game.updateZoomHUD();
              if (typeof game.showToast === 'function') game.showToast(`🎯 Focused on ${(found.name || 'Human').split('-')[0]}`, 'sky');
            }

          }

        };
      }
      const nowMs = Date.now();
      if (this._lastCensusRenderMs && nowMs - this._lastCensusRenderMs < 550) return;
      this._lastCensusRenderMs = nowMs;
      const tribeCounts = new Map();
      for (const v of (game.villagers || [])) {
        if (!v || (v.hp ?? 1) <= 0) continue;
        const t = v.tribeName || v.tribe || 'Player Tribe';
        tribeCounts.set(t, (tribeCounts.get(t) || 0) + 1);
      }
      for (const e of (game.enemies || [])) {
        if (!e || e.isBoss || (e.hp ?? 1) <= 0) continue;
        const t = e.tribeName || e.tribe || 'Rival Tribe';
        tribeCounts.set(t, (tribeCounts.get(t) || 0) + 1);
      }
      const rows = Array.from(tribeCounts.entries()).map(([t, c]) => `<div class="flex justify-between text-xs py-0.5 border-b border-slate-700/60"><span>${t}</span><span class="font-bold text-amber-300">${c}</span></div>`).join('');
      body.innerHTML = `<div class="text-xs text-slate-300 mb-2">Humans: <b>${totalHumans}</b> (${playerHumans} Player / ${rivalHumans} Rival) • Houses: <b>${totalHouses}</b> • Structures: <b>${totalStructures}</b> • Nodes: <b>${totalNodes}</b> • Spawns: <b class="text-emerald-400">🚫 0</b></div>${rows || '<div class="text-xs text-slate-400">No living humans recorded.</div>'}<div class="flex gap-2 my-2"><button id="btnSaveKnownWorld" class="px-2 py-1 text-xs font-bold rounded bg-emerald-700 hover:bg-emerald-600 text-white">💾 Save World</button><button id="btnLoadKnownWorld" class="px-2 py-1 text-xs font-bold rounded bg-sky-700 hover:bg-sky-600 text-white">📂 Load</button><button id="btnRecruitRivalInPanel" class="px-2 py-1 text-xs font-bold rounded bg-amber-700 hover:bg-amber-600 text-white">🤝 Recruit Rival</button><button id="btnRansomPrisonerInPanel" class="px-2 py-1 text-xs font-bold rounded bg-yellow-700 hover:bg-yellow-600 text-white">🪙 Ransom</button></div><div class="text-xs font-bold text-amber-300 mt-2 mb-1">📖 Clickable Known Humans</div><div class="max-h-36 overflow-y-auto">${[...(game.villagers || []).filter(v => v && (v.hp ?? 1) > 0).map(v => ({ u: v, icon: '🧑' })), ...(game.enemies || []).filter(e => e && !e.isBoss && (e.hp ?? 1) > 0).map(e => ({ u: e, icon: '⚔️' }))].map(({ u, icon }) => `<div data-jump-uid="${u.id}" class="flex justify-between text-xs py-0.5 px-1 rounded hover:bg-slate-700/60 cursor-pointer border-b border-slate-800"><span>${icon} ${(u.name || 'Human').split('-')[0]} (Age ${Math.floor(u.age ?? 20)})</span><span class="text-emerald-300">HP ${Math.ceil(u.hp ?? 0)}/${Math.ceil(u.maxHp ?? u.hp ?? 100)}</span></div>`).join('') || '<div class="text-xs text-slate-400">None</div>'}</div><div class="text-xs font-bold text-sky-300 mt-2 mb-1">📜 World Chronicle</div><div class="max-h-32 overflow-y-auto">${(this.worldChronicle || []).slice(0, 12).map(ev => `<div class="text-xs text-slate-300 py-0.5 border-b border-slate-800/70"><span class="text-amber-400 font-mono">[${ev.time}]</span> ${ev.text}</div>`).join('') || '<div class="text-xs text-slate-400">No events yet.</div>'}</div>`;
    }

  }
  syncOneRingBrandingAndUI(game) {
    if (typeof document === 'undefined') return;
    if (document.title !== 'One Ring') document.title = 'One Ring';
    if (!document.getElementById('oneRingMobileStyles')) {
      const style = document.createElement('style');
      style.id = 'oneRingMobileStyles';
      style.textContent = `.hud-interactive .flex-wrap, #unitActionGroup { flex-wrap: nowrap !important; overflow-x: auto !important; -webkit-overflow-scrolling: touch !important; max-width: 96vw !important; scrollbar-width: none !important; gap: 4px !important; padding-bottom: 2px !important; } .hud-interactive .flex-wrap::-webkit-scrollbar, #unitActionGroup::-webkit-scrollbar { display: none !important; } .hud-interactive button, #unitActionGroup button { flex-shrink: 0 !important; white-space: nowrap !important; } body.or-compact-hud header, body.or-compact-hud .fixed.top-0 { max-height: 11vh !important; overflow: hidden !important; } body.or-compact-hud #planetaryRadarContainer, body.or-compact-hud canvas#radarCanvas { max-height: 30px !important; } @media (max-width: 900px) { .hud-interactive { font-size: 9px !important; padding: 3px 5px !important; } .hud-interactive button { padding: 2px 6px !important; font-size: 9px !important; } }`;
      document.head.appendChild(style);
      if (typeof window !== 'undefined' && window.innerWidth <= 900) document.body.classList.add('or-compact-hud');
    }
    const ageEl = document.getElementById('ageTitleText');
    if (ageEl && !ageEl.textContent.includes('ONE RING')) ageEl.textContent = `💍 ONE RING • ${ageEl.textContent}`;
    const bannerEl = document.getElementById('eventBannerText');
    if (bannerEl && bannerEl.textContent.includes('Prehistoric Tribes')) bannerEl.textContent = bannerEl.textContent.replace('Prehistoric Tribes', 'One Ring');
    const actionGroup = document.getElementById('unitActionGroup');
    if (actionGroup && !document.getElementById('btnWorldCensus')) {
      const btnCensus = document.createElement('button');
      btnCensus.id = 'btnWorldCensus';
      btnCensus.className = 'px-2 py-1 rounded bg-emerald-800/90 hover:bg-emerald-700 text-white font-bold text-[10px] shadow';
      btnCensus.textContent = '📊 Census: 0 Humans • 0 Houses (0 Bldgs) • 🚫0 Spawns';
      btnCensus.onclick = () => {
        const p = document.getElementById('oneRingCensusPanel');
        if (p) {
          const hidden = p.classList.toggle('hidden');
          p.style.display = hidden ? 'none' : 'block';
          if (!hidden) this.updateWorldCensusHUD(game);
        }

      };
      actionGroup.prepend(btnCensus);
    }
    if (!document.getElementById('oneRingCensusPanel')) {
      const panel = document.createElement('div');
      panel.id = 'oneRingCensusPanel';
      panel.className = 'hidden fixed top-16 right-4 z-50 w-80 max-h-96 overflow-y-auto rounded-lg bg-slate-900/95 border border-amber-500/40 p-3 text-white shadow-2xl';
      panel.style.display = 'none';
      panel.innerHTML = '<div class="flex items-center justify-between mb-2"><span class="font-bold text-sm text-amber-300">🌍 One Ring Known World Census</span><button id="closeOneRingCensusPanel" class="text-xs px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600">✕</button></div><div id="oneRingCensusBody"></div>';
      document.body.appendChild(panel);
      const closeBtn = document.getElementById('closeOneRingCensusPanel');
      if (closeBtn) closeBtn.onclick = () => {
        panel.classList.add('hidden');
        panel.style.display = 'none';
      };
    }
    if (actionGroup && !document.getElementById('btnToggleLabelMode')) {
      const btnLbl = document.createElement('button');
      btnLbl.id = 'btnToggleLabelMode';
      btnLbl.className = 'px-2 py-1 rounded bg-slate-700/90 hover:bg-slate-600 text-white font-bold text-[10px] shadow';
      btnLbl.textContent = '🏷️ Labels: Smart';
      btnLbl.onclick = () => {
        const modes = ['smart', 'minimal', 'all'];
        this.labelMode = modes[(modes.indexOf(this.labelMode || 'smart') + 1) % modes.length];
        btnLbl.textContent = this.labelMode === 'minimal' ? '🏷️ Labels: MINIMAL' : this.labelMode === 'all' ? '🏷️ Labels: ALL' : '🏷️ Labels: Smart';
      };
      actionGroup.prepend(btnLbl);
    }
    if (actionGroup && !document.getElementById('btnToggleSyxLaw')) {
      const btnSyx = document.createElement('button');
      btnSyx.id = 'btnToggleSyxLaw';
      btnSyx.className = 'px-2 py-1 rounded bg-amber-700/90 hover:bg-amber-600 text-white font-bold text-[10px] shadow';
      btnSyx.textContent = '⚖️ Syx Law: Balanced';
      btnSyx.onclick = () => {
        const modes = ['balanced', 'utopia', 'tyranny'];
        this.syxLawMode = modes[(modes.indexOf(this.syxLawMode || 'balanced') + 1) % modes.length];
        btnSyx.textContent = this.syxLawMode === 'utopia' ? '⚖️ Syx Law: Utopia (+😊)' : (this.syxLawMode === 'tyranny' ? '⚖️ Syx Law: Tyranny (+⚖️)' : '⚖️ Syx Law: Balanced');
      };
      actionGroup.prepend(btnSyx);
    }
    if (actionGroup && !document.getElementById('btnToggleCutaway')) {
      const btnCutaway = document.createElement('button');
      btnCutaway.id = 'btnToggleCutaway';
      btnCutaway.className = 'px-2 py-1 rounded bg-stone-700/90 hover:bg-stone-600 text-amber-200 font-bold text-[10px] shadow';
      btnCutaway.textContent = this.syxCutawayRooms ? '🏛️ Cutaway Rooms: ON' : '🏛️ Cutaway Rooms: OFF';
      btnCutaway.onclick = () => {
        this.syxCutawayRooms = !this.syxCutawayRooms;
        btnCutaway.textContent = this.syxCutawayRooms ? '🏛️ Cutaway Rooms: ON' : '🏛️ Cutaway Rooms: OFF';
      };
      actionGroup.prepend(btnCutaway);
    }
    if (actionGroup && !document.getElementById('btnToggleDayWeather')) {
      const btnDW = document.createElement('button');
      btnDW.id = 'btnToggleDayWeather';
      btnDW.className = 'px-2 py-1 rounded bg-indigo-800/90 hover:bg-indigo-700 text-amber-100 font-bold text-[10px] shadow';
      const _dwLabel = () => this.lightingMode === 'dusk' ? '🌧️ Dusk • Rain (Mud μ=0.78)' : (this.lightingMode === 'night' ? '🌙 Night • Frost (Torch Glow)' : '🌤️ Day • Clear');
      btnDW.textContent = _dwLabel();
      btnDW.onclick = () => {
        const seq = ['day', 'dusk', 'night'];
        const idx = (seq.indexOf(this.lightingMode || 'day') + 1) % seq.length;
        this.lightingMode = seq[idx];
        this.weatherMode = this.lightingMode === 'dusk' ? 'rain' : (this.lightingMode === 'night' ? 'frost' : 'clear');
        btnDW.textContent = _dwLabel();
      };
      actionGroup.prepend(btnDW);
    }
    if (actionGroup && !document.getElementById('btnUniversalCycle')) {
      const btnSiege = document.createElement('button');
      btnSiege.id = 'btnCommandDemolish';
      btnSiege.className = 'px-2 py-1 rounded bg-rose-700/90 hover:bg-rose-600 text-white font-bold text-[10px] shadow';
      btnSiege.textContent = '💥 Attack Structure';
      btnSiege.onclick = () => {
        const u = game.getSelectedUnit ? game.getSelectedUnit() : null;
        if (u && Array.isArray(game.buildings) && game.buildings.length > 0) {
          const candidates = game.buildings.filter(b => b && (b.type === 'market' || b.type === 'hut'));
          const pool = candidates.length > 0 ? candidates : game.buildings;
          let bestB = null, bestD = Infinity;
          for (const b of pool) {
            if (!b) continue;
            const d = Math.hypot(wrapDX(u.x, b.x), u.y - b.y);
            if (d < bestD) {
              bestD = d;
              bestB = b;
            }

          }
          if (bestB) {
            bestB.hp = bestB.hp ?? (bestB.maxHp || 600);
            bestB.maxHp = bestB.maxHp || 600;
            u._attackBuildingTarget = bestB;
            u._directMoveTimer = 0;
            u._forcedGatherType = null;
            u._consequenceTag = `💥 Commanded: Attack & Destroy ${bestB.name}!`;
            u._consequenceTimer = 4.0;
          }

        }

      };
      actionGroup.prepend(btnSiege);
      const btnCycle = document.createElement('button');
      btnCycle.id = 'btnUniversalCycle';
      btnCycle.className = 'px-2 py-1 rounded bg-amber-600/90 hover:bg-amber-500 text-white font-bold text-[10px] shadow';
      btnCycle.textContent = '👁️ Inspect Next Human/Raider';
      btnCycle.onclick = () => {
        const all = [...(game.villagers || []), ...(game.enemies || [])];
        if (!all.length) return;
        this._universalCycleIdx = (this._universalCycleIdx + 1) % all.length;
        const picked = all[this._universalCycleIdx];
        if (picked) {
          game.selectedIds = [picked.id];
          game.duelCamActive = false;
          if (game.cam) {
            game.cam.followSelected = false;
            game.cam.targetX = picked.x;
            game.cam.targetY = picked.y;
            if (game.cam.targetZoom < 1.15) game.cam.targetZoom = 1.35;
          }
          if (typeof game.updateInspector === 'function') game.updateInspector();
          if (typeof game.updateZoomHUD === 'function') game.updateZoomHUD();
        }

      };
      const btnCut = document.createElement('button');
      btnCut.id = 'btnCommandCutWood';
      btnCut.className = 'px-2 py-1 rounded bg-emerald-700/90 hover:bg-emerald-600 text-white font-bold text-[10px] shadow';
      btnCut.textContent = '🌲 Cut Wood → Store';
      btnCut.onclick = () => {
        const u = game.getSelectedUnit ? game.getSelectedUnit() : null;
        if (u) {
          u._forcedGatherType = 'tree';
          u._directMoveTimer = 0;
          u._consequenceTag = '🌲 Commanded: Cut Wood → Take to Store!';
          u._consequenceTimer = 4.0;
        }

      };
      const btnEnv = document.createElement('button');
      btnEnv.id = 'btnCommandEnvoy';
      btnEnv.className = 'px-2 py-1 rounded bg-sky-700/90 hover:bg-sky-600 text-white font-bold text-[10px] shadow';
      btnEnv.textContent = '🕊️ Dispatch Envoy';
      btnEnv.onclick = () => this.spawnDiplomaticEnvoy(game, null, 'PEACE & TRADE PACT');
      actionGroup.prepend(btnEnv);
      actionGroup.prepend(btnCut);
      actionGroup.prepend(btnCycle);
    }
    if (actionGroup && !document.getElementById('btnToggleCompactHUD')) {
      const btnMobileHUD = document.createElement('button');
      btnMobileHUD.id = 'btnToggleCompactHUD';
      btnMobileHUD.className = 'px-2 py-1 rounded bg-slate-700/90 hover:bg-slate-600 text-amber-300 font-bold text-[10px] shadow';
      btnMobileHUD.textContent = '📱 Compact HUD';
      btnMobileHUD.onclick = () => {
        document.body.classList.toggle('or-compact-hud');
      };
      actionGroup.prepend(btnMobileHUD);
    }
    if (actionGroup && !document.getElementById('btnCommandBoulder')) {
      const btnBoulder = document.createElement('button');
      btnBoulder.id = 'btnCommandBoulder';
      btnBoulder.className = 'px-2 py-1 rounded bg-amber-700/90 hover:bg-amber-600 text-white font-bold text-[10px] shadow';
      btnBoulder.textContent = '\u{1FAA8} Boulder & Physics';
      btnBoulder.onclick = () => {
        const u = game.getSelectedUnit ? game.getSelectedUnit() : null;
        this.triggerAdvancedPhysicsShowcase(game, u);
      };
      actionGroup.prepend(btnBoulder);
    }
    if (actionGroup && !document.getElementById('btnCommand1v10')) {
      const btn1v10 = document.createElement('button');
      btn1v10.id = 'btnCommand1v10';
      btn1v10.className = 'px-2 py-1 rounded bg-purple-700/90 hover:bg-purple-600 text-white font-bold text-[10px] shadow';
      btn1v10.textContent = '⚔️ 1-vs-10 Trial (Become GREAT)';
      btn1v10.onclick = () => {
        const u = game.getSelectedUnit ? game.getSelectedUnit() : null;
        if (u) this.triggerOneVsTenArenaTrial(game, u);
      };
      actionGroup.prepend(btn1v10);
    }

  }
  spawnDiplomaticEnvoy(game, targetAI = null, pactTitle = 'ALLIANCE & TRADE TREATY') {
    if (!game || !Array.isArray(game.aiPlayers) || !game.aiPlayers.length) return;
    const ai = targetAI || game.aiPlayers[this.diplomaticEnvoys.length % game.aiPlayers.length];
    if (!ai) return;
    this.diplomaticEnvoys.push({
      id: Date.now() + Math.random(), x: 780, y: 2290, startX: 780, targetX: ai.x || 2800, yPos: 2290, vx: 62, returning: false, aiName: ai.tribe || 'Sun-Spear Dynasty', pactTitle, bannerColor: ai.color || '#10b981', statusLabel: `🕊️ Envoy → ${ai.tribe} (${pactTitle})`
    });
    this.treatyCeremonies.push({
      x: 780, y: 2300, life: 4.5, maxLife: 4.5, title: `📜 Envoy Dispatched: ${pactTitle} with ${ai.tribe}!`
    });
  }
  stepPhysicalHarvestAndStoreCycle(game, u, dt, isEnemy = false) {
    if (!Array.isArray(game.resourcesNodes) || !Array.isArray(game.buildings)) return;
    if ((u._directMoveTimer || 0) > 0) {
      u._directMoveTimer = Math.max(0, u._directMoveTimer - dt);
      const dx = wrapDX(u.x, u._cmdTargetX || u.x), dy = (u._cmdTargetY || u.y) - u.y, dist = Math.hypot(dx, dy);
      if (dist > 14) {
        u.x = wrapX(u.x + (dx / dist) * 52 * dt, WORLD_W);
        u.y += (dy / dist) * 38 * dt;
        u.state = 'move';
        u._roleBadge = `👑 Commanded Move → (${Math.round(u._cmdTargetX)}, ${Math.round(u._cmdTargetY)})`;
        return;
      }
      u._directMoveTimer = 0;
    }
    const ownerId = isEnemy ? u.aiOwnerId : 'player';
    const storeB = game.buildings.find((b) => b && b.owner === ownerId && b.type === 'market') || game.buildings.find((b) => b && b.owner === ownerId && b.type === 'town_center') || game.buildings[0];
    if ((u.carryAmount || 0) < 5) {
      let targetNode = u._targetNodeRef;
      if (!targetNode || targetNode._depleted || (targetNode.amount || 0) <= 0) {
        const wantType = u._forcedGatherType || (u.id % 3 === 0 ? 'stone' : 'tree');
        let bestD = Infinity;
        targetNode = null;
        for (const n of game.resourcesNodes) {
          if (!n || (n.amount || 0) <= 0) continue;
          if (wantType && n.type !== wantType && bestD < 500) continue;
          const d = Math.hypot(wrapDX(u.x, n.x), u.y - n.y);
          if (d < bestD) {
            bestD = d;
            targetNode = n;
          }

        }
        u._targetNodeRef = targetNode;
      }
      if (targetNode) {
        const dx = wrapDX(u.x, targetNode.x), dy = targetNode.y - u.y, dist = Math.hypot(dx, dy);
        const resLabel = targetNode.type === 'tree' ? 'Wood' : targetNode.type === 'stone' ? 'Stone' : 'Gold Ore';
        if (dist > 28) {
          u.x = wrapX(u.x + (dx / dist) * 42 * dt, WORLD_W);
          u.y += (dy / dist) * 32 * dt;
          u.state = 'move';
          u._roleBadge = `🌲 Walking to Cut ${resLabel} (${u.walletGold || 0}🪙)`;
        } else {
          u.vx = 0;
          u.vy = 0;
          u.state = 'chop';
          targetNode._beingHarvested = true;
          targetNode._hitTilt = Math.sin((game.time || 0) * 28) * 0.12;
          u._chopProgress = (u._chopProgress || 0) + dt * 1.45;
          if (u._chopProgress >= 1.0) {
            this.awardUnitXP(u, 8, 'Resource Harvesting');
            u._chopProgress = 0;
            u.carryAmount = (u.carryAmount || 0) + 1;
            u.gatherType = targetNode.type === 'tree' ? 'wood' : targetNode.type;
            targetNode.amount = Math.max(0, (targetNode.amount || 60) - 4);
            if (targetNode.amount <= 0) {
              targetNode._depleted = true;
              if (targetNode.type === 'tree') {
                if (this.treeStumps.length > 60) this.treeStumps.shift();
                this.treeStumps.push({ x: targetNode.x, y: targetNode.y });
              }
              const idx = game.resourcesNodes.indexOf(targetNode);
              if (idx !== -1) game.resourcesNodes.splice(idx, 1);
              u._targetNodeRef = null;
            }

          }
          u._roleBadge = `🪓 Cutting ${resLabel} (${u.carryAmount || 0}/5 • Left: ${Math.ceil(targetNode.amount || 0)})`;
        }

      }
      return;
    }
    if (storeB) {
      const dxS = wrapDX(u.x, storeB.x), dyS = storeB.y - u.y, distS = Math.hypot(dxS, dyS);
      if (distS > (storeB.radius || 32) + 16) {
        const encumbMult = Math.max(0.68, 1 - (u.carryAmount || 0) * ((u.level || 1) >= 2 ? 0.025 : 0.055));
        u.x = wrapX(u.x + (dxS / distS) * 38 * encumbMult * dt, WORLD_W);
        u.y += (dyS / distS) * 28 * encumbMult * dt;
        u.state = 'move';
        u._roleBadge = `🪵 Hauling ${u.carryAmount} ${u.gatherType || 'Wood'} (-${Math.round((1 - encumbMult) * 100)}% Load Spd) → ${storeB.name}`;
      } else {
        this.awardUnitXP(u, 24, 'Store Delivery');
        const delivered = u.carryAmount || 5, rKey = u.gatherType === 'wood' ? 'wood' : u.gatherType === 'stone' ? 'stone' : 'gold';
        if (!isEnemy && game.resources) game.resources[rKey] = (game.resources[rKey] || 0) + delivered;
        storeB._stockpileWood = (storeB._stockpileWood || 0) + delivered;
        u.carryAmount = 0;
        u._forcedGatherType = null;
        u.walletGold = (u.walletGold || 0) + 6;
        u._consequenceTag = `📦 Stored +${delivered}🪵 in ${storeB.name} (+6🪙 Wage!)`;
        u._consequenceTimer = 3.5;
        this.depositPopups.push({
          x: storeB.x, y: storeB.y, text: `+${delivered}🪵 Stored!`, life: 1.8, maxLife: 1.8
        });
      }

    }

  }
  organizeCityLayouts(game) {
    if (!Array.isArray(game.buildings)) return;
    if (!game._humbleBeginningsInitialized && game.buildings.length >= 5) {
      game._humbleBeginningsInitialized = true;
      if (game.resources) {
        game.resources.wood = 40;
        game.resources.food = 45;
        game.resources.stone = 25;
        game.resources.gold = 12;
      }
      const kept = [];
      let hasTC = false, hasHut = false, hasMarket = false;
      for (const b of game.buildings) {
        if (!b) continue;
        if (b.owner === 'player') {
          if (b.type === 'town_center' && !hasTC) {
            hasTC = true;
            b.x = 780;
            b.y = 2320;
            b.constructionProgress = 1.0;
            b._authorized = true;
            b._gridAligned = true;
            b.privateOwnerName = 'Sovereign Clan';
            kept.push(b);
          } else if (b.type === 'hut' && !hasHut) {
            hasHut = true;
            b.x = 645;
            b.y = 2320;
            b.constructionProgress = 1.0;
            b._authorized = true;
            b._gridAligned = true;
            b._householdName = 'House Kael';
            b.privateOwnerName = 'House Kael';
            kept.push(b);
          } else if (b.type === 'market' && !hasMarket) {
            hasMarket = true;
            b.x = 915;
            b.y = 2320;
            b.constructionProgress = 0.38;
            b._authorized = true;
            b._gridAligned = true;
            b.privateOwnerName = 'Community Guild';
            kept.push(b);
          }

        } else if (b.type === 'town_center') {
          b._authorized = true;
          b._gridAligned = true;
          b.constructionProgress = 1.0;
          kept.push(b);
        }

      }
      if (!hasHut) {
        kept.push({
          type: 'hut', name: 'Hut', owner: 'player', x: 645, y: 2320, hp: 620, maxHp: 620, constructionProgress: 1.0, _authorized: true, _gridAligned: true, _householdName: 'House Kael', privateOwnerName: 'House Kael'
        });
      }
      if (!hasMarket) {
        kept.push({
          type: 'market', name: 'Market', owner: 'player', x: 915, y: 2320, hp: 720, maxHp: 720, constructionProgress: 0.38, _authorized: true, _gridAligned: true, privateOwnerName: 'Community Guild'
        });
      }
      for (const kb of kept) {
        kb.maxHp = kb.maxHp || 600;
        kb.hp = kb.hp ?? kb.maxHp;
      }
      game.buildings.length = 0;
      for (const kb of kept) game.buildings.push(kb);
      if (Array.isArray(game.villagers) && game.villagers.length > 7) {
        const hero = game.villagers.find((v) => v && v.isT101s);
        const others = game.villagers.filter((v) => v && !v.isT101s).slice(0, 6);
        game.villagers.length = 0;
        if (hero) {
          hero.x = 780;
          hero.y = 2245;
          hero.targetX = null;
          hero.targetY = null;
          game.villagers.push(hero);
        }
        for (const o of others) game.villagers.push(o);
      }
      if (Array.isArray(game.enemies)) {
        const bosses = game.enemies.filter((e) => e && e.isBoss);
        const clan = game.enemies.filter((e) => e && !e.isBoss).slice(0, 12);
        for (let m = 0; m < clan.length; m++) {
          clan[m].age = m % 2 === 0 ? 2.4 + (m % 5) : 21;
          clan[m].childScale = clan[m].age < 18 ? 0.36 + 0.62 * (clan[m].age / 18) : 1.0;
          clan[m]._authorizedEnemy = true;
        }
        game.enemies.length = 0;
        for (const b of bosses) game.enemies.push(b);
        for (const c of clan) game.enemies.push(c);
      }

    }
    if (!game._humbleBeginningsInitialized && game.buildings.length >= 5) {
      game._humbleBeginningsInitialized = true;
      game._imperialMasterplanApplied = true;
      game.resources = { wood: 40, food: 45, stone: 25, gold: 12 };
      const kept = [];
      const pTc = game.buildings.find((b) => b && b.owner === 'player' && b.type === 'town_center');
      if (pTc) {
        pTc.x = 780;
        pTc.y = 2320;
        pTc.constructionProgress = 1.0;
        pTc._gridAligned = true;
        pTc._authorized = true;
        kept.push(pTc);
      }
      const pHut = game.buildings.find((b) => b && b.owner === 'player' && b.type === 'hut');
      if (pHut) {
        pHut.x = 645;
        pHut.y = 2320;
        pHut.constructionProgress = 1.0;
        pHut._householdName = 'House Kael';
        pHut.privateOwnerName = 'House Kael';
        pHut._gridAligned = true;
        pHut._authorized = true;
        kept.push(pHut);
      }
      const pMkt = game.buildings.find((b) => b && b.owner === 'player' && b.type === 'market') || {
        id: 'init_mkt_' + Date.now(), owner: 'player', type: 'market', name: 'Market', radius: 36, hp: 400, maxHp: 400
      };
      pMkt.x = 915;
      pMkt.y = 2320;
      pMkt.constructionProgress = 0.35;
      pMkt.privateOwnerName = 'Community Guild';
      pMkt._gridAligned = true;
      pMkt._authorized = true;
      kept.push(pMkt);
      if (Array.isArray(game.aiPlayers)) {
        for (const ai of game.aiPlayers) {
          if (!ai) continue;
          if (CONTINENTS && CONTINENTS[ai.cont]) {
            ai.x = CONTINENTS[ai.cont].xStart + 2800;
            ai.y = 2320;
          }
          const aiTc = game.buildings.find((b) => b && b.owner === ai.id && b.type === 'town_center');
          if (aiTc) {
            aiTc.x = ai.x;
            aiTc.y = 2320;
            aiTc.constructionProgress = 1.0;
            aiTc._gridAligned = true;
            aiTc._authorized = true;
            kept.push(aiTc);
          }
          const aiHut = game.buildings.find((b) => b && b.owner === ai.id && b.type === 'hut') || {
            id: 'ai_hut_' + ai.id, owner: ai.id, type: 'hut', name: 'Hut', radius: 28, hp: 250, maxHp: 250
          };
          aiHut.x = ai.x - 135;
          aiHut.y = 2320;
          aiHut.constructionProgress = 1.0;
          aiHut._gridAligned = true;
          aiHut._authorized = true;
          kept.push(aiHut);
        }

      }
      game.buildings = kept;
      if (Array.isArray(game.villagers)) {
        const hero = game.villagers.find((v) => v && (v.isHero || v.id === 't101s' || String(v.name || '').toLowerCase().includes('t101s')));
        const others = game.villagers.filter((v) => v && v !== hero).slice(0, hero ? 6 : 7);
        const founders = hero ? [hero, ...others] : others;
        let adultIdx = 0, childIdx = 0;
        const totalNonHero = others.length;
        for (const v of founders) {
          v._lifecycleInitialized = true;
          if (v === hero) {
            v.age = 24;
            v.childScale = 1.0;
            v.lifeStage = 'adult';
            v.personalGold = v.personalGold ?? 12;
          } else if (childIdx < 2 && adultIdx >= totalNonHero - 2) {
            const age = childIdx === 0 ? 2.4 : 7.5;
            v.age = age;
            v.childScale = 0.36 + 0.62 * (age / 18);
            v.lifeStage = 'child';
            v.personalGold = 0;
            v.weaponType = null;
            childIdx++;
          } else {
            v.age = 22 + adultIdx * 3;
            v.childScale = 1.0;
            v.lifeStage = 'adult';
            v.personalGold = adultIdx === 0 ? 72 : 4 + (adultIdx * 3) % 9;
            adultIdx++;
          }

        }
        game.villagers = founders;
      }
      if (Array.isArray(game.enemies) && Array.isArray(game.aiPlayers)) {
        const keptEnemies = [];
        for (const ai of game.aiPlayers) {
          if (!ai) continue;
          const tribeMembers = game.enemies.filter((e) => e && !e.isBoss && e.aiOwnerId === ai.id).slice(0, 4);
          tribeMembers.forEach((e, idx) => {
            e._authorizedEnemy = true; e._lifecycleInitialized = true; if (idx < 2) {
              e.age = 24 + idx * 2; e.childScale = 1.0; e.lifeStage = 'adult'; e.personalGold = idx === 0 ? 72 : 8;
            } else {
              const age = idx === 2 ? 2.2 : 6.5; e.age = age; e.childScale = 0.36 + 0.62 * (age / 18); e.lifeStage = 'child'; e.personalGold = 0; e.weaponType = null;
            }
            keptEnemies.push(e);
          });
        }
        for (const e of game.enemies) {
          if (!e) continue;
          if (!Number.isFinite(e.x)) e.x = 780;
          if (!Number.isFinite(e.y)) e.y = 2320;
          if (!Number.isFinite(e.vx)) e.vx = 0;
          if (!Number.isFinite(e.vy)) e.vy = 0;
          if (!Number.isFinite(e.z)) e.z = 0;
          if (!Number.isFinite(e.vz)) e.vz = 0;
          if (e.isBoss) keptEnemies.push(e);
        }
        game.enemies = keptEnemies;
      }

    }
    if (game._humbleBeginningsInitialized) {
      game.buildings = game.buildings.filter((b) => {
        if (!b) return false; if (b._authorized) return true; if ((game._playerManualBuildWindow || 0) > 0 && b.owner === 'player') {
          b._authorized = true; return true;
        }
        return false;
      });
      if (Array.isArray(game.enemies)) {
        game.enemies = game.enemies.filter((e) => e && (e.isBoss || e._authorizedEnemy));
      }

    }
    for (const b of game.buildings) {
      if (!b) continue;
      if (typeof b.constructionProgress !== 'number') b.constructionProgress = b.type === 'town_center' ? 1.0 : 0.08;
      if (b._gridAligned) continue;
      if (b.type === 'town_center' || b.type === 'shipyard') {
        b._gridAligned = true;
        continue;
      }
      const center = game.buildings.find((tc) => tc && tc.owner === b.owner && tc.type === 'town_center') || {
        x: b.owner === 'player' ? 780 : b.x, y: 2320
      };
      const cols = [-270, -135, 0, 135, 270, 405], rows = [-115, 0, 115, 230];
      let bestSpot = null, bestDist = Infinity;
      for (const dy of rows) {
        for (const dx of cols) {
          if (dx === 0 && dy === 0) continue;
          const cx = wrapX(center.x + dx, WORLD_W), cy = Math.max(2165, Math.min(2680, center.y + dy));
          if (!game.buildings.some((o) => o && o !== b && Math.hypot(wrapDX(cx, o.x), cy - o.y) < 105)) {
            const d = Math.hypot(wrapDX(b.x, cx), b.y - cy);
            if (d < bestDist) {
              bestDist = d;
              bestSpot = { x: cx, y: cy };
            }

          }

        }

      }
      if (bestSpot) {
        b.x = bestSpot.x;
        b.y = bestSpot.y;
      }
      b._gridAligned = true;
    }

  }
  drawCityBoulevardsAndPlazas(ctx, game, invTilt) {
    if (!Array.isArray(game.buildings) || !game.cam) return;
    this._frameLabelBoxes = [];
    const viewHalfW = (game.canvas.width * 0.65) / game.cam.zoom;
    ctx.save();
    const _nowSec = (game.time || Date.now() * 0.001);
    if (Array.isArray(this.cultureRooms)) {
      for (const cr of this.cultureRooms) {
        const crx = wrapDX(game.cam.x, cr.x), cry = cr.y - game.cam.y;
        ctx.save();
        ctx.fillStyle = cr.type === 'stockade' ? 'rgba(51,65,85,0.85)' : (cr.type === 'tavern' ? 'rgba(120,53,15,0.82)' : (cr.type === 'apothecary' ? 'rgba(6,78,59,0.85)' : 'rgba(30,58,138,0.82)'));
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.fillRect(crx - cr.w * 0.5, cry - cr.h * 0.5, cr.w, cr.h);
        ctx.strokeRect(crx - cr.w * 0.5, cry - cr.h * 0.5, cr.w, cr.h);
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        if (cr.type === 'apothecary') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(crx - 22, cry - 6, 14, 7);
          ctx.fillRect(crx - 22, cry + 4, 14, 7);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(crx + 8, cry - 11, 16, 6);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(crx + 12, cry - 1, 8, 3);
          ctx.fillRect(crx + 14.5, cry - 3.5, 3, 8);
        }
        ctx.fillText(cr.name, crx, cry - cr.h * 0.5 - 5);
        ctx.restore();
      }

    }
    if (Array.isArray(this.mineCarts)) {
      for (const mc of this.mineCarts) {
        const mcx = wrapDX(game.cam.x, mc.x), mcy = mc.y - game.cam.y;
        const sy1 = (mc.startY || 2185) - game.cam.y, sy2 = (mc.endY || 2345) - game.cam.y;
        ctx.save();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        for (let ty = sy1; ty <= sy2; ty += 12) {
          ctx.beginPath();
          ctx.moveTo(mcx - 8, ty);
          ctx.lineTo(mcx + 8, ty);
          ctx.stroke();
        }
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mcx - 5, sy1);
        ctx.lineTo(mcx - 5, sy2);
        ctx.moveTo(mcx + 5, sy1);
        ctx.lineTo(mcx + 5, sy2);
        ctx.stroke();
        ctx.fillStyle = '#b45309';
        ctx.fillRect(mcx - 7, mcy - 6, 14, 12);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🛒 Mine Cart: ${mc.ore ?? 8}🪨 (Downhill g·sinθ)`, mcx, mcy - 12);
        ctx.restore();
      }

    }
    if (Array.isArray(this.weatherParticles) && this.weatherParticles.length) {
      ctx.save();
      ctx.strokeStyle = this.weatherMode === 'rain' ? 'rgba(147,197,253,0.6)' : 'rgba(224,242,254,0.85)';
      ctx.fillStyle = 'rgba(224,242,254,0.85)';
      ctx.lineWidth = 1.2;
      for (const p of this.weatherParticles) {
        const wpx = wrapDX(game.cam.x, p.x), wpy = p.y - game.cam.y;
        if (this.weatherMode === 'rain') {
          ctx.beginPath();
          ctx.moveTo(wpx, wpy);
          ctx.lineTo(wpx - 3, wpy + 10);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(wpx, wpy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

      }
      ctx.restore();
    }
    if (Array.isArray(this.widelandsRoads) && Array.isArray(this.widelandsFlags)) {
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      for (const r of this.widelandsRoads) {
        const fA = this.widelandsFlags[r.from];
        const fB = this.widelandsFlags[r.to];
        if (!fA || !fB) continue;
        const ax = wrapDX(game.cam.x, fA.x), ay = fA.y - game.cam.y;
        const bx = wrapDX(game.cam.x, fB.x), by = fB.y - game.cam.y;
        if (Math.abs(ax) > viewHalfW + 250 && Math.abs(bx) > viewHalfW + 250) continue;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (Array.isArray(this.widelandsFlags)) {
      for (const fl of this.widelandsFlags) {
        const fx = wrapDX(game.cam.x, fl.x);
        if (Math.abs(fx) > viewHalfW + 120) continue;
        const fy = fl.y - game.cam.y;
        ctx.save();
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🚩 ${fl.name} (${fl.wares.length}/8 Wares)`, fx, fy - 14);
        if (fl.wares.length > 0) {
          ctx.font = '10px Inter, sans-serif';
          ctx.fillText(fl.wares.map(w => w.split(' ')[0]).join(' '), fx, fy + 10);
        }
        ctx.restore();
      }

    }
    if (Array.isArray(this.widelandsCarriers)) {
      for (const c of this.widelandsCarriers) {
        const cx = wrapDX(game.cam.x, c.x);
        if (Math.abs(cx) > viewHalfW + 100) continue;
        const cy = c.y - game.cam.y;
        ctx.save();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx, cy - 6, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`📦 Carrier ${c.name}: ${c.carry || 'Empty'}`, cx, cy - 16);
        ctx.restore();
      }

    }
    if (Array.isArray(this.widelandsProductionSites)) {
      for (const s of this.widelandsProductionSites) {
        const sx = wrapDX(game.cam.x, s.x);
        if (Math.abs(sx) > viewHalfW + 140) continue;
        const sy = s.y - game.cam.y;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(sx - 92, sy - 22, 184, 20);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${s.name} [${s.inputA.ware}:${s.inputA.count} ${s.inputB.ware}:${s.inputB.count}]`, sx, sy - 9);
        ctx.restore();
      }

    }
    if (Array.isArray(this.widelandsTrainingSites)) {
      for (const ts of this.widelandsTrainingSites) {
        const tx = wrapDX(game.cam.x, ts.x);
        if (Math.abs(tx) > viewHalfW + 140) continue;
        const ty = ts.y - game.cam.y;
        ctx.save();
        ctx.fillStyle = 'rgba(30, 41, 59, 0.82)';
        ctx.fillRect(tx - 88, ty - 22, 176, 20);
        ctx.fillStyle = '#f472b6';
        ctx.font = 'bold 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${ts.name} (H/A/D/E)`, tx, ty - 9);
        ctx.restore();
      }

    }
    if (Array.isArray(this.syxGuardPosts)) {
      const _mode = String(this.syxLawMode || 'balanced').toUpperCase();
      const _wP = this.syxMarketPrices?.wood ?? 3;
      const _bP = this.syxMarketPrices?.bread ?? 4;
      for (const gp of this.syxGuardPosts) {
        const gx = wrapDX(game.cam.x, gp.x);
        if (Math.abs(gx) > viewHalfW + 160) continue;
        const gy = gp.y - game.cam.y;
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.ellipse(gx, gy, gp.radius || 135, (gp.radius || 135) * 0.55 * invTilt, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.fillRect(gx - 125, gy - 26, 250, 20);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚖️ Syx Law Aura (${_mode}) • Wood:${_wP}🪙 Bread:${_bP}🪙`, gx, gy - 12);
        ctx.restore();
      }

    }
    if (Array.isArray(this.syxJanitors)) {
      for (const j of this.syxJanitors) {
        const jx = wrapDX(game.cam.x, j.x);
        if (Math.abs(jx) > viewHalfW + 100) continue;
        const jy = j.y - game.cam.y;
        ctx.save();
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(jx, jy - 6, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d1fae5';
        ctx.font = 'bold 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🧹 ${j.name.replace(/^🧹\s*/, '')}`, jx, jy - 16);
        ctx.restore();
      }

    }
    if (Array.isArray(this.syxTourists)) {
      for (const t of this.syxTourists) {
        const vx = wrapDX(game.cam.x, t.x);
        if (Math.abs(vx) > viewHalfW + 120) continue;
        const vy = t.y - game.cam.y;
        ctx.save();
        ctx.fillStyle = '#a78bfa';
        ctx.beginPath();
        ctx.arc(vx, vy - 6, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ede9fe';
        ctx.font = 'bold 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🎓 Scholar Alaric (Tourist) (+${t.goldSpent || 0}🪙)`, vx, vy - 16);
        ctx.restore();
      }

    }
    if (Array.isArray(this.bloodSplatters)) {
      for (const bs of this.bloodSplatters) {
        const bx = wrapDX(game.cam.x, bs.x);
        if (Math.abs(bx) > viewHalfW + 80) continue;
        const by = bs.y - game.cam.y - (bs.z || 0) * invTilt;
        ctx.save();
        ctx.globalAlpha = Math.min(1, bs.life || 1);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(bx, by, bs.r || 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

    }
    if (Array.isArray(this.sonicRings)) {
      for (const sr of this.sonicRings) {
        const sx = wrapDX(game.cam.x, sr.x);
        if (Math.abs(sx) > viewHalfW + 100) continue;
        const sy = sr.y - game.cam.y - (sr.z || 0) * invTilt;
        const prog = 1 - Math.max(0, (sr.life || 0) / (sr.maxLife || 0.45));
        const rad = (sr.r || 8) + ((sr.maxR || 52) - (sr.r || 8)) * prog;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = 'rgba(250, 204, 21, ' + Math.max(0.1, 1 - prog) + ')';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, rad, rad * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

    }
    if (Array.isArray(this.shieldShards)) {
      for (const sh of this.shieldShards) {
        const shx = wrapDX(game.cam.x, sh.x);
        if (Math.abs(shx) > viewHalfW + 80) continue;
        const shy = sh.y - game.cam.y - (sh.z || 0) * invTilt;
        ctx.save();
        ctx.translate(shx, shy);
        ctx.rotate(sh.angle || 0);
        ctx.globalAlpha = Math.min(1, sh.life || 1);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-4, -3);
        ctx.lineTo(4, -1);
        ctx.lineTo(1, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

    }
    if (Array.isArray(this.flyingHelmets)) {
      for (const fh of this.flyingHelmets) {
        const fx = wrapDX(game.cam.x, fh.x);
        if (Math.abs(fx) > viewHalfW + 80) continue;
        const fy = fh.y - game.cam.y;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, invTilt);
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(fx, fy - (fh.z || 0) * invTilt);
        ctx.rotate(fh.angle || 0);
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(fx, fy - (fh.z || 0) * invTilt - 11);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fh.label || '🪖 Flying Helmet', 0, 0);
        ctx.restore();
      }

    }
    if (Array.isArray(this.anatomicalPopups)) {
      for (const ap of this.anatomicalPopups) {
        const ax = wrapDX(game.cam.x, ap.x);
        if (Math.abs(ax) > viewHalfW + 120) continue;
        const ay = ap.y - game.cam.y - (ap.z || 24) * invTilt;
        ctx.save();
        ctx.globalAlpha = Math.max(0.15, Math.min(1, (ap.life || 1) / (ap.maxLife || 2.2)));
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(15,23,42,0.82)';
        const tw = ctx.measureText(ap.text || '').width + 10;
        ctx.fillRect(ax - tw / 2, ay - 11, tw, 15);
        ctx.fillStyle = ap.color || '#fb7185';
        ctx.fillText(ap.text || '', ax, ay);
        ctx.restore();
      }

    }
    if (Array.isArray(this.impactCraters)) {
      for (const ic of this.impactCraters) {
        const cx = wrapDX(game.cam.x, ic.x);
        if (Math.abs(cx) > viewHalfW + 100) continue;
        const cy = ic.y - game.cam.y;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, invTilt);
        ctx.fillStyle = 'rgba(28, 25, 23, 0.72)';
        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, ic.radius || 26, (ic.radius || 26) * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ic.label || '🕳️ Impact Crater (-20% Spd)', 0, -(ic.radius || 26) * 0.65);
        ctx.restore();
      }

    }
    if (Array.isArray(this.buoyantEmbers)) {
      for (const _em of this.buoyantEmbers) {
        const _ex = wrapDX(game.cam.x, _em.x);
        if (Math.abs(_ex) > viewHalfW + 80) continue;
        const _ey = _em.y - game.cam.y - (_em.z || 0) * invTilt;
        const _alpha = Math.max(0.1, Math.min(1, (_em.life || 1) / (_em.maxLife || 3)));
        ctx.save();
        ctx.globalAlpha = _alpha * 0.65;
        ctx.fillStyle = 'rgba(41, 37, 36, 0.72)';
        ctx.beginPath();
        ctx.arc(_ex, _ey, _em.size || 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = _alpha;
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(_ex + 1, _ey + 1, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(_ex, _ey, 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

    }
    if (Array.isArray(this.biomeFootprints)) {
      for (const fp of this.biomeFootprints) {
        const fx = wrapDX(game.cam.x, fp.x);
        if (Math.abs(fx) > viewHalfW + 80) continue;
        const fy = fp.y - game.cam.y;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, invTilt);
        ctx.fillStyle = fp.kind === 'scorched' ? 'rgba(234, 88, 12, 0.45)' : (fp.kind === 'hoof' ? 'rgba(68, 64, 60, 0.55)' : 'rgba(120, 113, 108, 0.45)');
        ctx.beginPath();
        ctx.ellipse(0, 0, fp.kind === 'hoof' ? 4 : 3, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

    }
    if (Array.isArray(this.waterWakeRipples)) {
      for (const wk of this.waterWakeRipples) {
        const wx = wrapDX(game.cam.x, wk.x);
        if (Math.abs(wx) > viewHalfW + 80) continue;
        const wy = wk.y - game.cam.y;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = 'rgba(186, 230, 253, ' + Math.max(0.1, (wk.life / (wk.maxLife || 1.1)) * 0.75) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, wk.r, wk.r * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

    }
    if (Array.isArray(this.buoyantRiverObjects)) {
      for (const bo of this.buoyantRiverObjects) {
        const bx = wrapDX(game.cam.x, bo.x);
        if (Math.abs(bx) > viewHalfW + 100) continue;
        const by = bo.y - game.cam.y;
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-14, -4);
        ctx.lineTo(-28, -10);
        ctx.moveTo(-14, 4);
        ctx.lineTo(-28, 10);
        ctx.stroke();
        ctx.fillStyle = bo.type === 'crate' ? '#b45309' : '#78350f';
        ctx.fillRect(-12, -5, 24, 10);
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(bo.label || '🌊 Buoyant Timber Log', 0, -12);
        ctx.restore();
      }

    }
    if (Array.isArray(this.cavalryCharges)) {
      for (const cc of this.cavalryCharges) {
        const cx = wrapDX(game.cam.x, cc.x);
        if (Math.abs(cx) > viewHalfW + 120) continue;
        const cy = cc.y - game.cam.y;
        const dir = (cc.vx || 135) >= 0 ? 1 : -1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, invTilt);
        ctx.fillStyle = 'rgba(168, 162, 158, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-18 * dir, 10, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = cc.mount === 'mammoth' ? '#57534e' : '#d97706';
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(14 * dir, 2);
        ctx.quadraticCurveTo(24 * dir, -2, 26 * dir, -9);
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4 * dir, -10);
        ctx.lineTo(30 * dir, -12);
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🦣 Cavalry Trample (' + (cc.riderName || 'Lancer') + ')', 0, -22);
        ctx.restore();
      }

    }
    for (const tb of this.thrownBodies || []) {
      const tx = wrapDX(game.cam.x, tb.x || (tb.unit ? tb.unit.x : 780));
      if (Math.abs(tx) > viewHalfW + 120) continue;
      const ty = (tb.y || (tb.unit ? tb.unit.y : 2245)) - game.cam.y;
      const sx = wrapDX(game.cam.x, tb.startX || (tb.x - 45));
      const sy = (tb.startY || tb.y) - game.cam.y;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2.2 * invTilt;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, sy - 14 * invTilt);
      ctx.quadraticCurveTo((sx + tx) * 0.5, Math.min(sy, ty) - 48 * invTilt, tx, ty - 10 * invTilt);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(tx, ty - 28 * invTilt);
      ctx.scale(1, invTilt);
      ctx.font = 'bold 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`🤼 Judo Shoulder-Throw! (${tb.targetName || 'Foe'} Hurled Through Air!)`, 0, -14);
      ctx.restore();
    }
    if (Array.isArray(this.elementalSourceDraws)) {
      for (const d of this.elementalSourceDraws) {
        const prog = Math.max(0, Math.min(1, 1 - (d.life / (d.maxLife || 1.35))));
        const x1 = wrapDX(game.cam.x, d.sx), y1 = d.sy - game.cam.y;
        const x2 = wrapDX(game.cam.x, d.unit ? d.unit.x : d.tx), y2 = (d.unit ? (d.unit.y - 16) : d.ty) - game.cam.y;
        if (Math.abs(x1) > viewHalfW + 180 && Math.abs(x2) > viewHalfW + 180) continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, (d.life / (d.maxLife || 1.35)) * 1.15));
        ctx.strokeStyle = d.color || '#ff6b2b';
        ctx.lineWidth = 2.2;
        ctx.shadowColor = d.color || '#ff6b2b';
        ctx.shadowBlur = 9;
        if (prog < 0.55) {
          const t = prog / 0.55;
          const cx = (x1 + x2) * 0.5;
          const cy = Math.min(y1, y2) - 32;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(cx, cy, x2, y2);
          ctx.stroke();
          const omt = 1 - t;
          const ox = omt * omt * x1 + 2 * omt * t * cx + t * t * x2;
          const oy = omt * omt * y1 + 2 * omt * t * cy + t * t * y2;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ox, oy, 3.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const lt = (prog - 0.55) / 0.45;
          const fDir = d.unit ? (d.unit.facing ?? (d.unit.vx >= 0 ? 1 : -1)) : 1;
          const lx = x2 + fDir * lt * 95;
          const ly = y2 - Math.sin(lt * Math.PI) * 14;
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(lx, ly);
          ctx.stroke();
          ctx.fillStyle = d.color || '#ff6b2b';
          ctx.beginPath();
          ctx.arc(lx, ly, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

    }
    if (Array.isArray(this.soundWaves)) {
      for (const sw of this.soundWaves) {
        const sx = wrapDX(game.cam.x, sw.x), sy = sw.y - game.cam.y;
        if (Math.abs(sx) > viewHalfW + 160) continue;
        const prog = Math.max(0, Math.min(1, 1 - (sw.life / (sw.maxLife || 0.9))));
        const alpha = Math.max(0, (1 - prog) * 0.42);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

    }
    if (Array.isArray(this.hydroLightningArcs)) {
      for (const arc of this.hydroLightningArcs) {
        const sx1 = wrapDX(game.cam.x, arc.x1), sy1 = arc.y1 - game.cam.y, sx2 = wrapDX(game.cam.x, arc.x2), sy2 = arc.y2 - game.cam.y;
        if (Math.abs(sx1) > viewHalfW + 180 && Math.abs(sx2) > viewHalfW + 180) continue;
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo((sx1 + sx2) * 0.5 + Math.sin(_nowSec * 40) * 8, (sy1 + sy2) * 0.5 - 10);
        ctx.lineTo(sx2, sy2);
        ctx.stroke();
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(arc.label || '⚡ Hydro-Conductive Arc!', (sx1 + sx2) * 0.5, (sy1 + sy2) * 0.5 - 16);
        ctx.restore();
      }

    }
    if (Array.isArray(this.verletChains)) {
      for (const vc of this.verletChains) {
        if (!vc.nodes || vc.nodes.length < 2) continue;
        const sx0 = wrapDX(game.cam.x, vc.nodes[0].x);
        if (Math.abs(sx0) > viewHalfW + 200) continue;
        ctx.save();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        vc.nodes.forEach((n, idx) => {
          const nx = wrapDX(game.cam.x, n.x), ny = n.y - game.cam.y; if (idx === 0) ctx.moveTo(nx, ny); else ctx.lineTo(nx, ny);
        });
        ctx.stroke();
        const mid = vc.nodes[Math.floor(vc.nodes.length / 2)];
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⛓️ Verlet Tension Chain (F=-k·Δx)', wrapDX(game.cam.x, mid.x), mid.y - game.cam.y - 10);
        ctx.restore();
      }

    }
    if (Array.isArray(this.fulcrumLevers)) {
      for (const fl of this.fulcrumLevers) {
        const fx = wrapDX(game.cam.x, fl.x), fy = fl.y - game.cam.y;
        if (Math.abs(fx) > viewHalfW + 140) continue;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, invTilt);
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.moveTo(-10, 6);
        ctx.lineTo(0, -10);
        ctx.lineTo(10, 6);
        ctx.closePath();
        ctx.fill();
        ctx.save();
        ctx.translate(0, -10);
        ctx.rotate(fl.angle || 0);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-34, -3, 68, 6);
        ctx.restore();
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🪵 Fulcrum Lever Catapult (τ=r×F • z=44px)', 0, -28);
        ctx.restore();
      }

    }
    if (Array.isArray(this.avalancheSlides)) {
      for (const av of this.avalancheSlides) {
        const ax = wrapDX(game.cam.x, av.x), ay = av.y - game.cam.y;
        if (Math.abs(ax) > viewHalfW + 180) continue;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.scale(1, invTilt);
        for (const rk of av.rocks || []) {
          ctx.fillStyle = '#78716c';
          ctx.beginPath();
          ctx.arc(rk.dx, rk.dy, rk.r || 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#d6d3d1';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⛰️ Granular Rockslide Avalanche (Ff=μ·N • θ=36°)', 0, -24);
        ctx.restore();
      }

    }
    if (Array.isArray(this.machCones)) {
      for (const mc of this.machCones) {
        const mx = wrapDX(game.cam.x, mc.x), my = mc.y - game.cam.y;
        if (Math.abs(mx) > viewHalfW + 160) continue;
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(1, invTilt);
        const d = mc.dir || 1;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-d * 52, -26);
        ctx.moveTo(0, 0);
        ctx.lineTo(-d * 52, 26);
        ctx.stroke();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-d * 48, -22);
        ctx.lineTo(-d * 48, 22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔊 Mach 1.4 Sonic Boom Cone (sin μ=cs/v)', 0, -32);
        ctx.restore();
      }

    }
    if (Array.isArray(this.elasticPoleVaults)) {
      for (const pv of this.elasticPoleVaults) {
        const px = wrapDX(game.cam.x, pv.unit ? pv.unit.x : pv.x), py = (pv.unit ? pv.unit.y : pv.y) - game.cam.y;
        if (Math.abs(px) > viewHalfW + 140) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = '#65a30d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-12, 4);
        ctx.quadraticCurveTo(pv.bend || 0, -22, 6, -42);
        ctx.stroke();
        ctx.fillStyle = '#ecfccb';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🎋 Elastic Spear Pole-Vault (U=½kx² • z=34px)', 0, -48);
        ctx.restore();
      }

    }
    if (Array.isArray(this.magneticFields)) {
      for (const mf of this.magneticFields) {
        const gx = wrapDX(game.cam.x, mf.x), gy = mf.y - game.cam.y;
        if (Math.abs(gx) > viewHalfW + 160) continue;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = mf.life > 1.1 ? 'rgba(192, 132, 252, 0.78)' : 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, mf.radius, mf.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = mf.life > 1.1 ? '#f3e8ff' : '#e0f2fe';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(mf.life > 1.1 ? '🧲 Ferromagnetic Dipole Pull (F∝1/r³)' : '⚡ Lorentz Rail-Launch (F=q(E+v×B))!', 0, -mf.radius * 0.48 - 6);
        ctx.restore();
      }

    }
    if (Array.isArray(this.bernoulliVortices)) {
      for (const bv of this.bernoulliVortices) {
        const bx = wrapDX(game.cam.x, bv.x), by = bv.y - game.cam.y;
        if (Math.abs(bx) > viewHalfW + 140) continue;
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
        ctx.lineWidth = 2;
        for (let r = 22; r <= bv.radius; r += 22) {
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.25, r, r * 0.42, 0, (bv.phase || 0) + r, (bv.phase || 0) + r + Math.PI * 1.4);
          ctx.stroke();
        }
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🌪️ Bernoulli Vortex (ΔP=-½ρv² • z=38)', 0, -bv.radius * 0.55);
        ctx.restore();
      }

    }
    if (Array.isArray(this.tsunamiWaves)) {
      for (const tw of this.tsunamiWaves) {
        const tx = wrapDX(game.cam.x, tw.x), ty = tw.y - game.cam.y;
        if (Math.abs(tx) > viewHalfW + 140) continue;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.fillStyle = 'rgba(14, 165, 233, 0.65)';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, tw.width * 0.5, tw.height * 0.5, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🌊 Tsunami Surge Wave (h=4.2m)', 0, -tw.height * 0.75);
        ctx.restore();
      }

    }
    if (Array.isArray(this.pressureShockwaves)) {
      for (const sw of this.pressureShockwaves) {
        const sx = wrapDX(game.cam.x, sw.x);
        if (Math.abs(sx) > viewHalfW + (sw.maxRadius || 160)) continue;
        const sy = sw.y - game.cam.y;
        const alpha = Math.max(0.12, (sw.life || 0) / (sw.maxLife || 0.95));
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = 'rgba(249, 115, 22, ' + alpha + ')';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, sw.radius, sw.radius * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(254, 240, 138, ' + (alpha * 0.75) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, sw.radius * 0.72, sw.radius * 0.37, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText((sw.label || '💥 1/r² Newtonian Shockwave!') + ' (r=' + Math.round(sw.radius) + 'px)', 0, -sw.radius * 0.45 - 8);
        ctx.restore();
      }

    }
    if (Array.isArray(this.workshopStations)) {
      for (const ws of this.workshopStations) {
        const wx = wrapDX(game.cam.x, ws.x);
        if (Math.abs(wx) > viewHalfW + 120) continue;
        const wy = ws.y - game.cam.y;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.scale(1, invTilt);
        if (ws.type === 'forge') {
          ctx.fillStyle = '#334155';
          ctx.fillRect(-12, -6, 24, 10);
          const swing = Math.sin(_nowSec * 8) * 0.6;
          ctx.save();
          ctx.translate(10, -14);
          ctx.rotate(swing);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(-10, -3, 12, 5);
          ctx.restore();
          for (let s = 0; s < 4; s++) {
            const spA = _nowSec * 6 + s * 1.5;
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.arc(Math.cos(spA) * 10, -10 - Math.abs(Math.sin(spA)) * 14, 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#fdba74';
          ctx.font = 'bold 9px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚒️ Blacksmith Anvil & Forge (Sparks!)', 0, -28);
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(0, -4, 11, 0, Math.PI);
          ctx.fill();
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.ellipse(0, -4, 9, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, -14 - ((_nowSec * 12) % 10), 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.save();
          ctx.translate(22, -22);
          ctx.rotate(_nowSec * 2.2);
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(14, 0);
          ctx.moveTo(0, -14);
          ctx.lineTo(0, 14);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = '#86efac';
          ctx.font = 'bold 9px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🍲 Bubbling Cauldron & Windmill', 0, -38);
        }
        ctx.restore();
      }

    }
    if (Array.isArray(this.fallingTrees)) {
      for (const ft of this.fallingTrees) {
        const fx = wrapDX(game.cam.x, ft.x);
        if (Math.abs(fx) > viewHalfW + 120) continue;
        const fy = ft.y - game.cam.y;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, invTilt);
        if (ft.phase === 'crashed') {
          ctx.strokeStyle = 'rgba(214, 211, 209, 0.55)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(ft.fallDir * 28, 0, ft.dustRadius, ft.dustRadius * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.rotate(ft.fallDir * ft.angle);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-4, -38, 8, 38);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(0, -44, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

    }
    if (Array.isArray(this.bladeClashes)) {
      for (const bc of this.bladeClashes) {
        const bx = wrapDX(game.cam.x, bc.x);
        if (Math.abs(bx) > viewHalfW + 80) continue;
        const by = bc.y - game.cam.y;
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(1, invTilt);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        for (let s = 0; s < 6; s++) {
          const ang = (s / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * 4, Math.sin(ang) * 4);
          ctx.lineTo(Math.cos(ang) * 18, Math.sin(ang) * 18);
          ctx.stroke();
        }
        ctx.restore();
      }

    }
    if (Array.isArray(this.disarmedWeapons)) {
      for (const dw of this.disarmedWeapons) {
        const wx = wrapDX(game.cam.x, dw.x);
        if (Math.abs(wx) > viewHalfW + 80) continue;
        const wy = dw.y - game.cam.y - (dw.z || 0);
        ctx.save();
        ctx.translate(wx, wy);
        ctx.scale(1, invTilt);
        ctx.rotate(dw.angle || 0);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-2, -14, 4, 20);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-5, 4, 10, 3);
        ctx.restore();
      }

    }
    if (Array.isArray(this.rollingBoulders)) {
      for (const b of this.rollingBoulders) {
        const rx = wrapDX(game.cam.x, b.x);
        if (Math.abs(rx) > viewHalfW + 100) continue;
        const ry = b.y - game.cam.y;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.scale(1, invTilt);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 4, b.radius, b.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(0, -(b.z || 0));
        ctx.rotate(b.rot || 0);
        ctx.fillStyle = '#78716c';
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a8a29e';
        ctx.beginPath();
        ctx.arc(-4, -4, b.radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

    }
    if (Array.isArray(this.windGustParticles)) {
      for (const wp of this.windGustParticles) {
        const gx = wrapDX(game.cam.x, wp.x);
        if (Math.abs(gx) > viewHalfW + 120) continue;
        const gy = wp.y - game.cam.y;
        ctx.save();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(this.windAngle || 0) * (wp.len || 30), gy + Math.sin(this.windAngle || 0) * (wp.len || 30) * invTilt);
        ctx.stroke();
        ctx.restore();
      }

    }
    for (let i = 0; i < game.buildings.length; i++) {
      const a = game.buildings[i];
      if (!a) continue;
      const ax = wrapDX(game.cam.x, a.x);
      if (Math.abs(ax) > viewHalfW + 180) continue;
      const ay = a.y - game.cam.y;
      for (let j = i + 1; j < game.buildings.length; j++) {
        const b = game.buildings[j];
        if (!b || b.owner !== a.owner) continue;
        const dx = wrapDX(a.x, b.x), dy = b.y - a.y, dist = Math.hypot(dx, dy);
        if (dist > 10 && dist <= 165 && (Math.abs(dx) < 25 || Math.abs(dy) < 25)) {
          ctx.strokeStyle = 'rgba(214, 195, 165, 0.42)';
          ctx.lineWidth = 18 * invTilt;
          ctx.beginPath();
          ctx.moveTo(ax, ay + 4);
          ctx.lineTo(ax + dx, ay + dy + 4);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(120, 113, 108, 0.52)';
          ctx.lineWidth = 12 * invTilt;
          ctx.beginPath();
          ctx.moveTo(ax, ay + 4);
          ctx.lineTo(ax + dx, ay + dy + 4);
          ctx.stroke();
        }

      }
      const r = (a.radius || 32) * 1.38;
      ctx.fillStyle = a.owner === 'player' ? 'rgba(168, 162, 158, 0.34)' : 'rgba(120, 113, 108, 0.28)';
      ctx.strokeStyle = a.owner === 'player' ? 'rgba(251, 191, 36, 0.48)' : 'rgba(168, 162, 158, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(ax, ay + 4, r, r * 0.48 * invTilt, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (a.owner === 'player' && (a.type === 'shrine' || a.type === 'barracks')) {
        ctx.save();
        ctx.translate(ax, ay + 46 * invTilt);
        ctx.scale(1, invTilt);
        ctx.fillStyle = a.type === 'shrine' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(245, 158, 11, 0.18)';
        ctx.strokeStyle = a.type === 'shrine' ? '#38bdf8' : '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 34, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (a.type === 'barracks') {
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(22, 2);
          ctx.lineTo(22, -18);
          ctx.moveTo(15, -11);
          ctx.lineTo(29, -11);
          ctx.stroke();
          ctx.fillStyle = '#d97706';
          ctx.beginPath();
          ctx.arc(22, -20, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = 'bold 8.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = a.type === 'shrine' ? '#7dd3fc' : '#fde68a';
        ctx.fillText(a.type === 'shrine' ? '⛩️ Elemental Dojo' : '🥋 Martial Dojo', 0, 22);
        ctx.restore();
      }
      if (a.type === 'hut' && a._householdName) {
        ctx.save();
        ctx.font = 'bold 8.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fbcfe8';
        ctx.fillText(`🏡 ${a._householdName}`, ax, ay + 26 * invTilt);
        ctx.restore();
      }

    }
    const timeSec = game.time || 0;
    for (const c of this.packMuleCaravans) {
      const cx = wrapDX(game.cam.x, c.x);
      if (Math.abs(cx) > viewHalfW + 120) continue;
      const cy = c.y - game.cam.y, f = c.vx < 0 ? -1 : 1, stride = Math.sin(timeSec * 8 + c.id) * 4, bob = Math.abs(Math.cos(timeSec * 8 + c.id)) * 1.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, invTilt);
      ctx.fillStyle = 'rgba(10, 14, 18, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4e342e';
      ctx.lineWidth = 3.2;
      for (const [lx, sOff] of [[-8 * f, stride], [8 * f, -stride], [-5 * f, -stride], [5 * f, stride]]) {
        ctx.beginPath();
        ctx.moveTo(lx, -10 - bob);
        ctx.lineTo(lx + sOff * 0.6, 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#795548';
      ctx.strokeStyle = '#3e2723';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, -11 - bob, 14, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#fbbf24';
      ctx.fillRect(-9, -21 - bob, 18, 9);
      ctx.strokeRect(-9, -21 - bob, 18, 9);
      ctx.fillStyle = '#6d4c41';
      ctx.beginPath();
      ctx.ellipse(13 * f, -16 - bob, 5.5, 4.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(c.statusLabel || '🐪 Pack-Mule Caravan (+5🪙)', 0, -27 - bob);
      ctx.restore();
    }
    for (const m of this.merchantShips) {
      const mx = wrapDX(game.cam.x, m.x);
      if (Math.abs(mx) > viewHalfW + 140) continue;
      const my = m.y - game.cam.y, f = m.vx < 0 ? -1 : 1, rock = Math.sin(timeSec * 3.2 + m.id) * 1.8;
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(1, invTilt);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, 28, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-24 * f, -3 + rock);
      ctx.lineTo(26 * f, -5 + rock);
      ctx.lineTo(19 * f, 6 + rock);
      ctx.lineTo(-19 * f, 6 + rock);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-10, -9 + rock, 18, 6);
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-12 * f, -31 + rock);
      ctx.quadraticCurveTo(14 * f, -22 + rock, 12 * f, -10 + rock);
      ctx.lineTo(-10 * f, -11 + rock);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(m.statusLabel || '⛵ Merchant Dhow (Silk & Gold • +8🪙)', 0, -36 + rock);
      ctx.restore();
    }
    for (const env of this.diplomaticEnvoys) {
      const ex = wrapDX(game.cam.x, env.x);
      if (Math.abs(ex) > viewHalfW + 140) continue;
      const ey = (env.yPos || 2290) - game.cam.y, f = env.vx < 0 ? -1 : 1, bob = Math.abs(Math.sin(timeSec * 7)) * 2;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.scale(1, invTilt);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(0, -12 - bob, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-4, -26 - bob, 8, 12);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(4 * f, -16 - bob);
      ctx.lineTo(4 * f, -48 - bob);
      ctx.stroke();
      ctx.fillStyle = env.bannerColor || '#10b981';
      ctx.beginPath();
      ctx.moveTo(4 * f, -48 - bob);
      ctx.lineTo(4 - 22 * f, -42 - bob);
      ctx.lineTo(4 * f, -36 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(env.statusLabel, 0, -53 - bob);
      ctx.restore();
    }
    for (const tc of this.treatyCeremonies) {
      const tx = wrapDX(game.cam.x, tc.x);
      if (Math.abs(tx) > viewHalfW + 160) continue;
      const ty = tc.y - game.cam.y, ratio = Math.max(0, tc.life / tc.maxLife);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(1, invTilt);
      ctx.strokeStyle = `rgba(250, 204, 21, ${(ratio * 0.9).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16 + (1 - ratio) * 54, (16 + (1 - ratio) * 54) * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(tc.title, 0, -48);
      ctx.restore();
    }
    for (const dp of this.depositPopups) {
      const px = wrapDX(game.cam.x, dp.x);
      if (Math.abs(px) > viewHalfW + 120) continue;
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = dp.color || '#4ade80';
      ctx.fillText(dp.text, px, dp.y - game.cam.y - 38);
    }
    for (const ep of this.elementalPatches) {
      const ex = wrapDX(game.cam.x, ep.x);
      if (Math.abs(ex) > viewHalfW + 120) continue;
      const ey = ep.y - game.cam.y;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.scale(1, invTilt);
      ctx.fillStyle = ep.type === 'ice' ? 'rgba(186, 230, 253, 0.42)' : ep.type === 'steam' ? 'rgba(241, 245, 249, 0.52)' : 'rgba(234, 88, 12, 0.38)';
      ctx.strokeStyle = ep.type === 'ice' ? '#38bdf8' : ep.type === 'steam' ? '#f8fafc' : '#fde047';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, ep.radius, ep.radius * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText(ep.type === 'ice' ? '❄️ Ice Slip Zone (Low Friction)' : ep.type === 'steam' ? '☁️ Steam Cloud (Fire + Water)' : '🌋 Magma Zone (Earth + Fire)', 0, -ep.radius * 0.55);
      ctx.restore();
    }
    for (const cr of this.droppedCargoCrates) {
      const cx = wrapDX(game.cam.x, cr.x);
      if (Math.abs(cx) > viewHalfW + 80) continue;
      const cy = cr.y - game.cam.y - (cr.z || 0) * invTilt;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, invTilt);
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-7, -7, 14, 10);
      ctx.strokeRect(-7, -7, 14, 10);
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`📦 Dropped ${cr.amount} ${cr.type}`, 0, -11);
      ctx.restore();
    }
    for (const sp of this.waterSplashes) {
      const sx = wrapDX(game.cam.x, sp.x);
      if (Math.abs(sx) > viewHalfW + 100) continue;
      const sy = sp.y - game.cam.y;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, invTilt);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.88)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, sp.radius, sp.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(sp.label, 0, -22);
      ctx.restore();
    }
    for (const ra of this.ricochetArrows) {
      const rx = wrapDX(game.cam.x, ra.x);
      if (Math.abs(rx) > viewHalfW + 90) continue;
      const ry = ra.y - game.cam.y - (ra.z || 0) * invTilt;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ra.angle || 0);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.restore();
    }
    for (const ru of this.rubbleRuins) {
      const rx = wrapDX(game.cam.x, ru.x);
      if (Math.abs(rx) > viewHalfW + 120) continue;
      const ry = ru.y - game.cam.y, r = ru.radius || 32;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(1, invTilt);
      ctx.fillStyle = 'rgba(28, 25, 23, 0.65)';
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, r * 1.15, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [bx, by, bw, bh] of [[-14, -2, 10, 6], [4, -4, 12, 7], [-5, 3, 11, 5]]) {
        ctx.fillStyle = '#57534e';
        ctx.fillRect(bx, by, bw, bh);
      }
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(-3, -1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(`🏚️ Ruins of ${ru.name} (Destroyed by ${ru.destroyerName})`, 0, -20);
      ctx.restore();
    }
    for (const cs of this.collapsingStructures) {
      const cx = wrapDX(game.cam.x, cs.x);
      if (Math.abs(cx) > viewHalfW + 140) continue;
      const cy = cs.y - game.cam.y, prog = 1 - cs.life / cs.maxLife, r = cs.radius || 32;
      ctx.save();
      ctx.translate(cx + Math.sin(timeSec * 65) * 5, cy + prog * 28 * invTilt);
      ctx.scale(1, invTilt);
      ctx.fillStyle = `rgba(168, 162, 158, ${((1 - prog) * 0.65).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (1 + prog * 0.9), r * (0.5 + prog * 0.45), 0, 0, Math.PI * 2);
      ctx.fill();
      const bCollapse = blenderAssets.getCollapseStrip(cs.type !== 'hut' && cs.type !== 'house' && cs.type !== 'sawmill');
      if (bCollapse) {
        const cFrame = Math.min(bCollapse.frames - 1, Math.max(0, Math.floor(prog * bCollapse.frames)));
        ctx.drawImage(
          bCollapse.image,
          cFrame * bCollapse.cellWidth,
          0,
          bCollapse.cellWidth,
          bCollapse.cellHeight,
          -bCollapse.drawWidth * 0.5,
          -bCollapse.drawHeight * 0.72,
          bCollapse.drawWidth,
          bCollapse.drawHeight
        );
      }
      ctx.font = 'bold 10.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ef4444';
      ctx.fillText(`💥 COLLAPSING: ${cs.name}! (0/${cs.maxHp} HP)`, 0, -34);
      ctx.restore();
    }
    if (Array.isArray(this.collapseDebris)) {
      for (const deb of this.collapseDebris) {
        const dx = wrapDX(game.cam.x, deb.x);
        if (Math.abs(dx) > viewHalfW + 100) continue;
        const dy = deb.y - game.cam.y;
        const alpha = Math.max(0, Math.min(1, deb.life / 1.4));
        ctx.save();
        ctx.translate(dx, dy);
        ctx.scale(1, invTilt);
        ctx.globalAlpha = alpha;
        // Ground shadow
        const sh = Math.max(0.35, 1 - (deb.z || 0) / 120);
        ctx.fillStyle = `rgba(15, 23, 42, ${(0.32 * sh).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 2, deb.w * 0.55 * sh, deb.h * 0.35 * sh, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tumbling 3D piece
        ctx.translate(0, -(deb.z || 0));
        ctx.rotate(deb.rot || 0);
        ctx.fillStyle = deb.color;
        ctx.strokeStyle = deb.stroke;
        ctx.lineWidth = 1;
        ctx.fillRect(-deb.w * 0.5, -deb.h * 0.5, deb.w, deb.h);
        ctx.strokeRect(-deb.w * 0.5, -deb.h * 0.5, deb.w, deb.h);
        ctx.restore();
      }
    }
    for (const cp of this.cropPlots) {
      const cx = wrapDX(game.cam.x, cp.x);
      if (Math.abs(cx) > viewHalfW + 120) continue;
      const cy = cp.y - game.cam.y, prog = Math.max(0, Math.min(1, cp.growth || 0));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, invTilt);
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-26, -14, 52, 28);
      ctx.strokeRect(-26, -14, 52, 28);
      const stalkH = 3 + prog * 14, sway = Math.sin(timeSec * 3.5 + cp.id) * 2.5 * prog;
      ctx.strokeStyle = prog > 0.7 ? '#facc15' : '#4ade80';
      ctx.lineWidth = 1.8;
      for (let r = -10; r <= 10; r += 7) {
        for (let c = -18; c <= 18; c += 9) {
          ctx.beginPath();
          ctx.moveTo(c, r);
          ctx.lineTo(c + sway, r - stalkH);
          ctx.stroke();
        }

      }
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = prog >= 0.95 ? '#fde047' : '#bbf7d0';
      ctx.fillText(prog >= 0.95 ? `🌾 ${cp.name} (Ready to Harvest! +8🍖)` : `🌱 ${cp.name} (Growing ${Math.round(prog * 100)}%)`, 0, -20);
      ctx.restore();
    }
    for (const wh of this.wildHerds) {
      const wx = wrapDX(game.cam.x, wh.x);
      if (Math.abs(wx) > viewHalfW + 100) continue;
      const wy = wh.y - game.cam.y, f = wh.vx < 0 ? -1 : 1, bob = Math.abs(Math.cos(timeSec * 7 + wh.id)) * 1.4;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(1, invTilt);
      ctx.fillStyle = wh.species === 'boar' ? '#44403c' : '#92400e';
      ctx.strokeStyle = '#271203';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, -9 - bob, 11, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10 * f, -15 - bob, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fed7aa';
      ctx.fillText(wh.label || '🦌 Wild Stag (35🍖)', 0, -24 - bob);
      ctx.restore();
    }
    for (const gr of this.memorialGraves) {
      const gx = wrapDX(game.cam.x, gr.x);
      if (Math.abs(gx) > viewHalfW + 90) continue;
      const gy = gr.y - game.cam.y;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(1, invTilt);
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-7, 2);
      ctx.lineTo(-7, -12);
      ctx.arc(0, -12, 7, Math.PI, 0);
      ctx.lineTo(7, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`🪦 Grave of ${gr.name} (${gr.age}y • ${gr.house})`, 0, -23);
      ctx.restore();
    }
    ctx.restore();
  }
  drawConstructionScaffolding(ctx, building, dx, sy, invTilt, timeSec) {
    const prog = typeof building.constructionProgress === 'number' ? building.constructionProgress : 1.0;
    const ownerFirst = building.privateOwnerName ? String(building.privateOwnerName).split(' ')[0] : '';
    if (!building.privateOwnerName && prog >= 0.995) return;
    ctx.save();
    ctx.translate(dx, sy);
    ctx.scale(1, invTilt);
    if (building.privateOwnerName) {
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`🏛️ Owned by ${building.privateOwnerName}`, 0, 38);
    }
    if (prog < 0.995) {
      const r = building.radius || 32, h = 42 * (0.25 + 0.75 * prog);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2.0;
      for (const px of [-r * 0.85, -r * 0.35, r * 0.35, r * 0.85]) {
        ctx.beginPath();
        ctx.moveTo(px, 6);
        ctx.lineTo(px, -h - 8);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.4;
      for (let tier = 1; tier <= 3; tier++) {
        const ty = -(h * tier) / 3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, ty);
        ctx.lineTo(r * 0.9, ty);
        ctx.stroke();
      }
      const barW = 54, barY = -h - 24;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(-barW * 0.5, barY, barW, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-barW * 0.5 + 1, barY + 1, Math.round((barW - 2) * prog), 4);
      const pct = Math.round(prog * 100);
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(ownerFirst ? `🏗️ ${ownerFirst}: ${pct}%` : `🏗️ Building ${pct}%`, 0, barY - 3);
    }
    ctx.restore();
  }
  drawSongsOfSyxCutawayInterior(ctx, building, dx, sy, invTilt, timeSec) {
    ctx.save();
    ctx.translate(dx, sy);
    ctx.scale(1, invTilt);
    const rawType = String((building && (building.type || building.kind || building.id)) || 'hut').toLowerCase();
    const bName = String((building && building.name) || '').toLowerCase();
    const bType = (rawType.includes('market') || bName.includes('market')) ? 'market' : rawType;
    const isGrand = bType === 'town_center' || bType === 'shrine';
    const isStone = bType === 'forge' || bType === 'barracks' || bType === 'market';
    const w = (isGrand || isStone) ? 102 : 76;
    const h = (isGrand || isStone) ? 76 : 58;
    const hw = w / 2;
    const hh = h / 2;
    const wallCol = isGrand ? '#44403c' : (isStone ? '#57534e' : '#5c4033');
    const floorCol = isGrand ? '#334155' : (isStone ? '#292524' : '#451a03');
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-hw, -hh, w, h, 8);
    } else {
      ctx.rect(-hw, -hh, w, h);
    }
    ctx.fillStyle = floorCol;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = wallCol;
    ctx.stroke();
    if (isGrand) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fbbf24';
      ctx.stroke();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(-hw + 5, -hh + 5, w - 10, h - 10);
    ctx.clip();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.lineWidth = 1;
    for (let gx = -hw + 12; gx < hw - 4; gx += 12) {
      ctx.beginPath();
      ctx.moveTo(gx, -hh + 5);
      ctx.lineTo(gx, hh - 5);
      ctx.stroke();
    }
    for (let gy = -hh + 12; gy < hh - 4; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(-hw + 5, gy);
      ctx.lineTo(hw - 5, gy);
      ctx.stroke();
    }
    const flicker = 0.88 + Math.sin((timeSec || 0) * 9 + dx * 0.1) * 0.12;
    const hearthGlow = this._getGlowStamp('hearth', 'rgba(251, 146, 60, 0.42)', 'rgba(251, 146, 60, 0)');
    if (hearthGlow) {
      const r = hw * 0.85 * flicker;
      ctx.drawImage(hearthGlow, -r, -r, r * 2, r * 2);
    } else {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.18)';
      ctx.fillRect(-hw + 5, -hh + 5, w - 10, h - 10);
    }
    if (bType === 'market') {
      const bins = [[-28, -20], [10, -20], [-28, 6], [10, 6]];
      for (const [bx, by] of bins) {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(bx, by, 18, 14);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(bx + 2, by + 2, 14, 10);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx + 4, by + 4, 5, 4);
      }

    } else if (bType === 'hut') {
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.arc(0, -4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, -4, 3.5 * flicker, 0, Math.PI * 2);
      ctx.fill();
      for (const bx of [-26, 12]) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(bx, -16, 14, 22);
        ctx.fillStyle = '#e7e5e4';
        ctx.fillRect(bx + 2, -14, 10, 5);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(bx + 2, -8, 10, 12);
      }

    } else {
      for (const rowY of [-20, 10]) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-34, rowY, 24, 9);
        ctx.fillRect(10, rowY, 24, 9);
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(-30, rowY + 2, 6, 4);
        ctx.fillRect(14, rowY + 2, 6, 4);
      }
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(0, 0, 5 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#d6c3a5';
    ctx.fillRect(-10, hh - 6, 20, 7);
    ctx.restore();
  }
  _getGlowStamp(key, innerColor, outerColor) {
    if (!this._glowStamps) this._glowStamps = new Map();
    if (this._glowStamps.has(key)) return this._glowStamps.get(key);
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gctx = c.getContext('2d');
    if (gctx) {
      const g = gctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, innerColor);
      g.addColorStop(1, outerColor);
      gctx.fillStyle = g;
      gctx.beginPath();
      gctx.arc(32, 32, 30, 0, Math.PI * 2);
      gctx.fill();
    }
    this._glowStamps.set(key, c);
    return c;
  }

  drawUnitOverlay(ctx, unit, dx, sy, invTilt, timeSec) {
    if (!unit || unit.isBoss) return;
    if ((unit.balance ?? 100) < 75 && Math.hypot(unit.kx || 0, unit.ky || 0) > 25) {
      const _skDir = (unit.kx || 0) >= 0 ? -1 : 1;
      ctx.save();
      ctx.translate(dx, sy);
      ctx.scale(1, invTilt);
      ctx.strokeStyle = 'rgba(214, 211, 209, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(-4 + _skDir * 16, 4);
      ctx.moveTo(4, 3);
      ctx.lineTo(4 + _skDir * 16, 5);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🦶 Skid Brace!', 0, 16);
      ctx.restore();
    }
    const f = (unit.vx || 0) < -0.05 ? -1 : unit.facing || 1, scale = unit.childScale || 1.0, age = unit.age ?? 20;
    ctx.save();
    ctx.translate(dx, sy);
    ctx.scale(1, invTilt);
    if ((unit._headConcussionTimer || 0) > 0) {
      ctx.fillStyle = '#fb7185';
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎯 Concussed (2.0× Crit)', 0, -44 * scale);
    }
    if ((unit._armFractureTimer || 0) > 0) {
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(8 * scale - 4, -18 * scale - 4);
      ctx.lineTo(8 * scale + 4, -18 * scale + 4);
      ctx.moveTo(8 * scale + 4, -18 * scale - 4);
      ctx.lineTo(8 * scale - 4, -18 * scale + 4);
      ctx.stroke();
    }
    if ((unit._legCrippleTimer || 0) > 0) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🦵 Limping (-50% Spd)', 0, 14 * scale);
    }
    if ((unit._outnumberedCount || 0) >= 2) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 22 + Math.sin(timeSec * 8) * 3, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (unit._crownedGreat) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -34 * scale, 10 * scale, 4 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    {
      const age = unit.age ?? 20;
      if (age < 18) {
        const growthRatio = Math.max(0, Math.min(1, age / 18)), pulse = (timeSec * 1.8 + (unit.id || 0) * 0.4) % 1;
        const ringY = -4 - pulse * 28 * scale, ringR = (9 + Math.sin(pulse * Math.PI) * 5) * scale;
        ctx.strokeStyle = (unit._growthSpurtTimer || 0) > 0 ? '#fde047' : `rgba(74, 222, 128, ${((1 - pulse) * 0.78).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(0, ringY, ringR, ringR * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        const gw = 32, gy = -38 * scale - 6;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(-gw * 0.5, gy, gw, 4);
        ctx.fillStyle = age < 4 ? '#f472b6' : age < 11 ? '#4ade80' : '#38bdf8';
        ctx.fillRect(-gw * 0.5 + 0.5, gy + 0.5, (gw - 1) * growthRatio, 3);
      }

    }
    if (age < 18) {
      const stageColor = age < 4 ? '#f472b6' : age < 11 ? '#4ade80' : '#38bdf8';
      const prog = Math.max(0, Math.min(1, age / 18));
      const rise = ((timeSec * 1.6 + (unit.id || 0) * 0.37) % 1);
      const ringY = 4 - rise * (28 * scale + 6);
      ctx.strokeStyle = (unit._growthSpurtTimer || 0) > 0 ? '#fde047' : '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.85 * (1 - rise * 0.45);
      ctx.beginPath();
      ctx.ellipse(0, ringY, 10 * scale, 3.8 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1.0;
      const barW = 28, barH = 3.5, barY = -28 * scale - 10;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-barW * 0.5, barY, barW, barH);
      ctx.fillStyle = stageColor;
      ctx.fillRect(-barW * 0.5 + 0.5, barY + 0.5, (barW - 1) * prog, barH - 1);
      if ((unit._growthSpurtTimer || 0) > 0) {
        for (let i = 0; i < 5; i++) {
          const sx = Math.sin(timeSec * 6 + i * 1.4) * 10 * scale;
          const sy2 = -4 - ((timeSec * 22 + i * 7) % (26 * scale));
          ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#4ade80';
          ctx.beginPath();
          ctx.arc(sx, sy2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

      }

    }
    if ((unit._levelUpTimer || 0) > 0) {
      const lvR = unit._levelUpTimer / 3.5;
      ctx.strokeStyle = `rgba(250, 204, 21, ${lvR.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, -36 * (1 - lvR) * scale, 18 * scale, 8 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(250, 204, 21, ${(lvR * 0.32).toFixed(3)})`;
      ctx.fillRect(-11 * scale, -44 * scale, 22 * scale, 46 * scale);
    }
    if ((unit.age ?? 20) >= 18) {
      const xpR = Math.max(0, Math.min(1, ((unit.xp || 0) % 100) / 100)), xw = 26, xy = -42 * scale;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-xw * 0.5, xy, xw, 3);
      ctx.fillStyle = unit.bender ? '#38bdf8' : unit.talent === 'martial_prodigy' ? '#f59e0b' : '#a855f7';
      ctx.fillRect(-xw * 0.5 + 0.5, xy + 0.5, (xw - 1) * xpR, 2);
    }
    if (unit.isPregnant && unit.gender === 'female') {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.3)';
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(3.5 * f * scale, -14 * scale, 4.8 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (unit.profession === 'fisherman' && Math.abs(unit.y - RIVER_Y) < 95) {
      const bobY = RIVER_Y - unit.y + Math.sin(timeSec * 5 + (unit.id || 0)) * 2.5;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(6 * f, -16);
      ctx.lineTo(22 * f, -28);
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(22 * f, -28);
      ctx.lineTo(28 * f, bobY);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(28 * f, bobY, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (unit.weaponType && scale >= 0.85) {
      ctx.strokeStyle = unit.weaponType === 'spear' ? '#e2e8f0' : '#fbbf24';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(4 * f, -12);
      ctx.lineTo(18 * f, -22);
      ctx.stroke();
    }
    if ((unit.age ?? 20) >= 55) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -25 * scale, 5.2 * scale, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(8 * f, -18);
      ctx.lineTo(10 * f, 2);
      ctx.stroke();
    }
    if (unit._isSleeping) {
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#93c5fd';
      ctx.fillText('💤 Zzz', 0, -40 * scale);
    }
    if (unit.profession === 'soldier' && (unit.age ?? 20) >= 18) {
      const torchStamp = this._getGlowStamp('torch', 'rgba(251, 191, 36, 0.55)', 'rgba(251, 191, 36, 0)');
      if (torchStamp) {
        ctx.drawImage(torchStamp, 12 * f - 26, -16 - 26, 52, 52);
      }
    }
    if (unit && (unit.profession === 'soldier' || unit.greatTitle || unit.bender || (this.windSpeed || 0) > 15)) {
      const wDir = (this.windVx || 12) >= 0 ? 1 : -1;
      const flutter = Math.sin((timeSec || 0) * 10 + (unit.id || 0)) * 3.5;
      const wLen = Math.min(20, 7 + (this.windSpeed || 12) * 0.35);
      ctx.fillStyle = unit.greatTitle ? 'rgba(217, 119, 6, 0.8)' : 'rgba(185, 28, 28, 0.72)';
      ctx.beginPath();
      ctx.moveTo(-3 * f, -20 * scale);
      ctx.quadraticCurveTo(wDir * wLen * 0.6, -15 * scale + flutter, wDir * wLen, -5 * scale + flutter);
      ctx.lineTo(-2 * f, -6 * scale);
      ctx.closePath();
      ctx.fill();
    }
    if ((unit._knockdownTimer || 0) > 0) {
      ctx.font = 'bold 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('\u{1F9B5} Knocked Flat!', 0, -44 * scale);
    } else if ((unit._rollRecoveryTimer || 0) > 0) {
      ctx.font = 'bold 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText('\u{1F938} Kip-Up Roll!', 0, -44 * scale);
    }
    const _bTemp = unit.bodyTemp ?? 37.0;
    if (_bTemp < 36.4) {
      const _bp = ((timeSec * 1.8 + (unit.id || 0)) % 1);
      ctx.save();
      ctx.fillStyle = `rgba(241, 245, 249, ${((1 - _bp) * 0.72).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc((4 + _bp * 8) * f * scale, (-21 - _bp * 7) * scale, (2.1 + _bp * 2.2) * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (_bTemp > 38.2) {
      const _sp = ((timeSec * 2.4 + (unit.id || 0)) % 1);
      ctx.save();
      ctx.fillStyle = `rgba(56, 189, 248, ${((1 - _sp * 0.5) * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(5 * f * scale, (-23 + _sp * 10) * scale, 1.8 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
spawnSoundWave(game, x, y, maxR = 115, label = '🔊 Sound Wave') {
    if (!this.soundWaves) this.soundWaves = [];
    this.soundWaves.push({ x, y, radius: 8, maxRadius: maxR, label, life: 0.9, maxLife: 0.9 });
    if (Array.isArray(this.wildHerds)) {
      for (const wh of this.wildHerds) {
        if (!wh) continue;
        const dist = Math.hypot(wrapDX(x, wh.x), wh.y - y);
        if (dist <= maxR * 1.4) {
          wh.vx = (wrapDX(x, wh.x) >= 0 ? 1 : -1) * 58;
          wh.label = '🦌 Startled Wild Herd (Bolting from Sound!)';
        }

      }

    }

  }
  spawnElementalSourceDraw(game, u, element = 'fire') {
    if (!u) return;
    if (!this.elementalSourceDraws) this.elementalSourceDraws = [];
    let sx = u.x, sy = u.y - 40, color = '#ff6b2b', label = '🔥 Source';
    if (element === 'fire') {
      const sources = [{
        x: 685, y: 2405, label: '🔥 Blacksmith Forge'
      }, {
        x: 780, y: 2320, label: '🔥 Town Hearth'
      }, {
        x: 995, y: 2405, label: '🔥 Tavern Fire'
      }];
      let best = sources[0], bestD = Infinity;
      for (const s of sources) {
        const d = Math.hypot(u.x - s.x, u.y - s.y);
        if (d < bestD) {
          bestD = d;
          best = s;
        }

      }
      sx = best.x;
      sy = best.y;
      color = '#ff6b2b';
      label = best.label;
    } else if (element === 'water') {
      sx = u.x;
      sy = typeof RIVER_Y === 'number' ? RIVER_Y : 2060;
      color = '#38bdf8';
      label = '💧 River';
    } else if (element === 'earth') {
      sx = u.x;
      sy = u.y + 28;
      color = '#a16207';
      label = '🪨 Bedrock';
    } else if (element === 'air') {
      sx = u.x + (Math.random() - 0.5) * 90;
      sy = u.y - 95;
      color = '#e2e8f0';
      label = '💨 Air';
    }
    this.elementalSourceDraws.push({ sx, sy, tx: u.x, ty: u.y - 16, unit: u, element, color, label, life: 1.35, maxLife: 1.35 });
  }
  enforceSolidBuildingCollisions(game, dt) {

    if (!game || !Array.isArray(game.buildings) || game.buildings.length === 0) return;

    // 1. Decay building shake & scorch timers smoothly to 0 so structures stand rock-solid!
    for (const b of game.buildings) {
      if (!b) continue;
      b._isBuilding = true;
      if ((b._hitShake || 0) > 0) b._hitShake = Math.max(0, b._hitShake - dt);
      if ((b._scorchTimer || 0) > 0) b._scorchTimer = Math.max(0, b._scorchTimer - dt);
    }

    // 2. Push every grounded human (villagers & rivals) cleanly outside every solid building footprint
    const allUnits = [...(game.villagers || []), ...(game.enemies || [])];
    for (const u of allUnits) {
      if (!u) continue;
      if ((u._wallSlamCd || 0) > 0) u._wallSlamCd = Math.max(0, u._wallSlamCd - dt);
      if (u._isSleeping || u._isCapturedPrisoner || u.skySoar || (u.z || 0) > 22) continue;
      const uRad = u.radius || (u.isBoss ? 22 : 10);
      const candidates = game.spatialGrid ? game.spatialGrid.query(u.x, u.y, 96) : game.buildings;
      for (const b of candidates) {
        if (!b || !b._isBuilding || b._collapsed) continue;
        const bRad = (b.radius || 32) + uRad;
        let dx = wrapDX(b.x, u.x);
        let dy = u.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < bRad) {
          let nx, ny;
          if (dist < 0.01) {
            nx = 0;
            ny = 1;
          } else {
            nx = dx / dist;
            ny = dy / dist;
          }
          u.x = wrapX(b.x + nx * (bRad + 0.5), WORLD_W);
          u.y = Math.max(1320, Math.min(WORLD_H - 160, b.y + ny * (bRad + 0.5)));
          const vn = (u.vx || 0) * nx + (u.vy || 0) * ny;
          if (vn < 0) {
            u.vx = (u.vx || 0) - vn * nx;
            u.vy = (u.vy || 0) - vn * ny;
          }
          // Rigid-body Wall-Slam physics when knocked back violently into solid masonry!
          const kn = -((u.kx || 0) * nx + (u.ky || 0) * ny);
          if (kn > 85) {
            const restitution = 0.45;
            u.kx = (u.kx || 0) + (1 + restitution) * kn * nx;
            u.ky = (u.ky || 0) + (1 + restitution) * kn * ny;
            b._hitShake = Math.max(b._hitShake || 0, 0.38);
            game._physicsEngine?.spawnWallSlamImpact(u.x, u.y, nx, ny, kn);
            if (!u.invincible && (u.hp ?? 0) > 0 && !(u._wallSlamCd > 0)) {
              const slamDmg = Math.min(32, Math.max(6, Math.round((kn - 70) * 0.14)));
              u.hp = Math.max(0, u.hp - slamDmg);
              u.hitFlash = 0.2;
              u._wallSlamCd = 0.65;
              u._consequenceTag = `🧱 Wall Slam (-${slamDmg} HP)!`;
              u._consequenceTimer = Math.max(u._consequenceTimer || 0, 2.2);
              if (u.hp <= 0 && typeof game.handleUnitDeath === 'function') {
                const isE = Array.isArray(game.enemies) && game.enemies.includes(u);
                game.handleUnitDeath(u, `Slammed into ${b.name || 'stone wall'}`, null, isE);
              }
            }
          }
        }
      }
    }

    // 3. Keep Janitors, Tourists & Pack-Mule Caravans outside building footprints too
    const roamingProps = [
      ...(this.syxJanitors || []),
      ...(this.syxTourists || []),
      ...(this.packMuleCaravans || []),
      ...(this.diplomaticEnvoys || []),
      ...(this.wildHerds || []),
    ];
    for (const rp of roamingProps) {
      if (!rp) continue;
      for (const b of game.buildings) {
        if (!b || b._collapsed) continue;
        const minSep = (b.radius || 32) + 22;
        const dx = wrapDX(b.x, rp.x);
        const dy = rp.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minSep) {
          const ny = dy >= 0 ? 1 : -1;
          rp.y = b.y + ny * (minSep + 2);
        }
      }
    }
  }

stepWorldOrderAndLifecycle(game, dt) {
    if (!game) return;
    if (!Array.isArray(this.cultureRooms) || this.cultureRooms.length === 0) {
      this.cultureRooms = [ {
        id: 'CR1', type: 'library', name: '📚 Grand Scroll Library (+📘K +🦉W)', x: 560, y: 2405, w: 58, h: 34
      }, {
        id: 'CR2', type: 'stockade', name: '⛓️ Cutaway Stockade Cell (Prisoners)', x: 560, y: 2455, w: 54, h: 30
      }, {
        id: 'CR3', type: 'tavern', name: '🍺 Hearth Tavern & Inn (+😊 +🪙)', x: 995, y: 2405, w: 60, h: 34
      }, {
        id: 'CR4', type: 'apothecary', name: '⚕️ Cutaway Apothecary (Heals 🎯H/💪A/🦵L)', x: 780, y: 2455, w: 62, h: 34
      } ];
    }
    if (!Array.isArray(this.mineCarts) || this.mineCarts.length === 0) {
      this.mineCarts = [{
        id: 'MC1', x: 575, y: 2205, startY: 2185, endY: 2345, vy: 28, dir: 1, ore: 8
      }];
    }
    for (const mc of this.mineCarts) {
      if (mc.dir >= 0) {
        mc.vy = Math.min(110, (mc.vy || 25) + 62 * dt);
        mc.y += mc.vy * dt;
        if (mc.y >= (mc.endY || 2345)) {
          mc.y = mc.endY || 2345;
          mc.dir = -1;
          mc.vy = 42;
          if (Array.isArray(this.widelandsFlags) && this.widelandsFlags[0] && Array.isArray(this.widelandsFlags[0].wares)) {
            if (this.widelandsFlags[0].wares.length < (this.widelandsFlags[0].maxWares || 8)) this.widelandsFlags[0].wares.push('🪨 Ore');
          }
          if (game.resources) game.resources.stone = (game.resources.stone || 0) + 2;
          if (Array.isArray(this.depositPopups)) this.depositPopups.push({
            x: mc.x, y: mc.y - 16, text: '🛒 +2🪨 Ore', color: '#fde68a', life: 1.5, maxLife: 1.5
          });
        }

      } else {
        mc.y -= 42 * dt;
        if (mc.y <= (mc.startY || 2185)) {
          mc.y = mc.startY || 2185;
          mc.dir = 1;
          mc.vy = 25;
          mc.ore = 8;
        }

      }

    }
    if (this.weatherMode === 'rain' || this.weatherMode === 'frost') {
      if (!Array.isArray(this.weatherParticles)) this.weatherParticles = [];
      for (let k = 0; k < 4 && this.weatherParticles.length < 48; k++) {
        this.weatherParticles.push({
          x: (game.cam?.x || 780) + (Math.random() - 0.5) * 900, y: (game.cam?.y || 2360) + (Math.random() - 0.5) * 600, vy: this.weatherMode === 'rain' ? 280 + Math.random() * 120 : 45 + Math.random() * 35, vx: this.weatherMode === 'rain' ? -45 : (Math.random() - 0.5) * 30
        });
      }
      for (const p of this.weatherParticles) {
        p.x += (p.vx || 0) * dt;
        p.y += (p.vy || 80) * dt;
        if (p.y > (game.cam?.y || 2360) + 320) {
          p.y = (game.cam?.y || 2360) - 320;
          p.x = (game.cam?.x || 780) + (Math.random() - 0.5) * 900;
        }

      }

    } else if (Array.isArray(this.weatherParticles) && this.weatherParticles.length) {
      this.weatherParticles = [];
    }
    if (Array.isArray(game.warGalleys)) {
      for (const g of game.warGalleys) {
        if (g) g.name = '🐉 WAR GALLEY (⚓2 Crew • 📦3 Cargo)';
      }

    }
    if (!game._initialPhysicsPatchesSeeded) {
      game._initialPhysicsPatchesSeeded = true;
      this.spawnImpactCrater(780, 2360, 26, '🕳️ Impact Crater (-20% Spd)');
      if (!this.cavalryCharges) this.cavalryCharges = [];
      this.spawnMountedCavalryCharge(700, 2375, 1, 'Aethelgard Lancer');
      if (!this.buoyantRiverObjects) this.buoyantRiverObjects = [];
      this.buoyantRiverObjects.push({
        id: Date.now() + 1, x: 740, y: RIVER_Y - 6, vx: 34, type: 'log', label: '🌊 Buoyant Timber Log', life: 45.0
      });
      this.buoyantRiverObjects.push({
        id: Date.now() + 2, x: 830, y: RIVER_Y + 8, vx: 30, type: 'crate', label: '🌊 Floating Cargo Crate', life: 45.0
      });
      if (!this.workshopStations) this.workshopStations = [];
      this.workshopStations.push({
        id: 1, type: 'forge', x: 685, y: 2405, label: '⚒️ Blacksmith Anvil & Forge'
      }, {
        id: 2, type: 'cauldron', x: 875, y: 2405, label: '🍲 Bubbling Stew Cauldron & Windmill'
      });
      this.widelandsFlags = [{
        id: 0, name: 'West Quarry Flag', x: 575, y: 2382, maxWares: 8, wares: ['🪨 Ore', '🪵 Log', '🌾 Grain']
      }, {
        id: 1, name: 'Town Center Flag', x: 780, y: 2382, maxWares: 8, wares: ['🪵 Log', '⚔️ Sword']
      }, {
        id: 2, name: 'Forge & Training Flag', x: 965, y: 2382, maxWares: 8, wares: ['🪨 Ore']
      }];
      this.widelandsRoads = [{ from: 0, to: 1 }, { from: 1, to: 2 }];
      this.widelandsCarriers = [{
        id: 'bram', name: 'Bram', roadIdx: 0, dir: 1, t: 0.25, x: 626, y: 2351, carry: '🪨 Ore', speed: 0.22
      }, {
        id: 'mara', name: 'Mara', roadIdx: 1, dir: -1, t: 0.7, x: 910, y: 2351, carry: '⚔️ Sword', speed: 0.22
      }];
      this.widelandsProductionSites = [{
        id: 'armorsmith', name: '⚒️ Widelands Armorsmith', x: 685, y: 2435, flagIdx: 0, inputA: {
          ware: '🪨 Ore', count: 2, max: 6
        }, inputB: {
          ware: '🪵 Log', count: 2, max: 6
        }, output: '🛡️ Shield', altOutput: '🪖 Helmet', progress: 0, duration: 5.5, toggle: false
      }, {
        id: 'bakery', name: '🍞 Widelands Bakery', x: 875, y: 2435, flagIdx: 1, inputA: {
          ware: '🌾 Grain', count: 2, max: 6
        }, inputB: {
          ware: '🪵 Log', count: 2, max: 6
        }, output: '🍞 Bread', progress: 0, duration: 4.5
      }];
      this.widelandsTrainingSites = [{
        id: 'dojo', name: '🥋 Widelands Arena & Dojo', x: 985, y: 2310, flagIdx: 2, timer: 0, interval: 4.0
      }];
      this.syxGuardPosts = [{
        id: 'G1', name: '⚖️ Syx Guard Post (Law Aura)', x: 780, y: 2265, radius: 135, lawStrength: 88
      }];
      this.syxJanitors = [{
        id: 'J1', name: '🧹 Janitor Orin', x: 720, y: 2380, vx: 30, targetIdx: 0, repairedCount: 0
      }];
      this.syxTourists = [{
        id: 'V1', name: '🎓 Scholar Alaric (Tourist)', x: 640, y: 2386, vx: 26, goldSpent: 0, targetX: 965
      }];
    }
    if (Array.isArray(this.syxJanitors)) {
      const dmgBlds = Array.isArray(game.buildings) ? game.buildings.filter(b => b && !b.isEnemy && ((b.hp ?? b.maxHp ?? 100) < (b.maxHp ?? 100) || Math.abs(b._leanAngle || 0) > 0.01)) : [];
      for (const j of this.syxJanitors) {
        const tgt = dmgBlds.length > 0 ? dmgBlds[j.targetIdx % dmgBlds.length] : null;
        if (tgt) {
          const dx = tgt.x - j.x, dy = tgt.y - j.y, dist = Math.hypot(dx, dy);
          if (dist > 28) {
            j.x += (dx / dist) * Math.abs(j.vx || 30) * dt;
            j.y += (dy / dist) * Math.abs(j.vx || 30) * dt;
          } else {
            if ((tgt.hp ?? 100) < (tgt.maxHp ?? 100)) {
              tgt.hp = Math.min(tgt.maxHp ?? 100, (tgt.hp ?? 100) + 18 * dt);
              j.repairedCount = (j.repairedCount || 0) + dt;
            }
            if (tgt._leanAngle) tgt._leanAngle *= Math.max(0, 1 - 3 * dt);
          }

        } else {
          j.x += (j.vx || 30) * dt;
          if (j.x > 940) {
            j.x = 940;
            j.vx = -Math.abs(j.vx || 30);
          } else if (j.x < 640) {
            j.x = 640;
            j.vx = Math.abs(j.vx || 30);
          }

        }

      }

    }
    if (this.syxMarketPrices) {
      const stock = game.stockpile || game.resources || game;
      const woodQty = stock.wood ?? 50;
      const breadQty = stock.bread ?? stock.food ?? 50;
      this.syxMarketPrices.wood = Math.max(1, Math.min(12, Math.round(6 - woodQty * 0.04 + Math.sin((game.time || 0) * 0.5))));
      this.syxMarketPrices.bread = Math.max(1, Math.min(14, Math.round(7 - breadQty * 0.04 + Math.cos((game.time || 0) * 0.4))));
    }
    if (Array.isArray(this.syxTourists)) {
      for (const t of this.syxTourists) {
        const dx = (t.targetX ?? 965) - t.x;
        if (Math.abs(dx) > 6) {
          t.x += Math.sign(dx) * Math.abs(t.vx || 26) * dt;
        } else {
          t.goldSpent = (t.goldSpent || 0) + 4;
          if (game.resources && typeof game.resources.gold === 'number') game.resources.gold += 4;
          t.targetX = t.targetX > 800 ? 640 : 965;
          this.depositPopups.push({
            x: t.x, y: t.y - 22, text: '🎓 +4🪙 Plaza Market', color: '#fde047', life: 1.5, maxLife: 1.5
          });
        }

      }

    }
    if (Array.isArray(game.siegeEngines)) {
      for (const s of game.siegeEngines) {
        if (typeof s.maxAmmo !== 'number') {
          s.maxAmmo = 6;
          s.ammo = 6;
        }
        if ((s._ammoCd || 0) > 0) s._ammoCd = Math.max(0, s._ammoCd - dt);
        if (((s.shootTimer ?? s.attackCooldown ?? 0)) > 0.7 && (s._ammoCd || 0) <= 0 && s.ammo > 0) {
          s._ammoCd = 0.9;
          s.ammo = Math.max(0, s.ammo - 1);
        }
        if (s.ammo <= 0 && this.spendPhysicalResource(game, 0, 3, 0, 0)) {
          s.ammo = s.maxAmmo;
          if (Array.isArray(this.depositPopups)) {
            this.depositPopups.push({
              x: s.x, y: (s.y || 0) - 36, text: '🪨 Reloaded +6 Siege Boulders (-3🪨 Stone)!', color: '#cbd5e1', life: 1.8, maxLife: 1.8
            });
          }

        }

      }

    }
    if (Array.isArray(this.widelandsCarriers) && Array.isArray(this.widelandsFlags) && Array.isArray(this.widelandsRoads)) {
      for (const c of this.widelandsCarriers) {
        const r = this.widelandsRoads[c.roadIdx];
        const fA = r && this.widelandsFlags[r.from];
        const fB = r && this.widelandsFlags[r.to];
        if (!fA || !fB) continue;
        c.t += c.dir * (c.speed || 0.22) * dt;
        if (c.t >= 1) {
          c.t = 1;
          c.dir = -1;
          if (c.carry && fB.wares.length < (fB.maxWares || 8)) {
            fB.wares.push(c.carry);
            c.carry = null;
          }
          if (!c.carry && fB.wares.length > 0) c.carry = fB.wares.shift();
        } else if (c.t <= 0) {
          c.t = 0;
          c.dir = 1;
          if (c.carry && fA.wares.length < (fA.maxWares || 8)) {
            fA.wares.push(c.carry);
            c.carry = null;
          }
          if (!c.carry && fA.wares.length > 0) c.carry = fA.wares.shift();
        }
        c.x = fA.x + (fB.x - fA.x) * c.t;
        c.y = fA.y + (fB.y - fA.y) * c.t;
      }

    }
    if (Array.isArray(this.widelandsProductionSites)) {
      for (const s of this.widelandsProductionSites) {
        const flag = this.widelandsFlags && this.widelandsFlags[s.flagIdx];
        if (flag && flag.wares.length > 0) {
          for (let i = flag.wares.length - 1; i >= 0; i--) {
            const w = flag.wares[i];
            if (w === s.inputA.ware && s.inputA.count < (s.inputA.max || 6)) {
              s.inputA.count++;
              flag.wares.splice(i, 1);
            } else if (w === s.inputB.ware && s.inputB.count < (s.inputB.max || 6)) {
              s.inputB.count++;
              flag.wares.splice(i, 1);
            }

          }

        }
        if (s.inputA.count >= 1 && s.inputB.count >= 1) {
          s.progress = (s.progress || 0) + dt;
          if (s.progress >= (s.duration || 5.0)) {
            s.progress = 0;
            s.inputA.count--;
            s.inputB.count--;
            const produced = s.altOutput ? (s.toggle ? s.altOutput : s.output) : s.output;
            if (s.altOutput) s.toggle = !s.toggle;
            if (flag && flag.wares.length < (flag.maxWares || 8)) flag.wares.push(produced);
            if (s.id === 'armorsmith' && Array.isArray(game.villagers) && game.villagers.length > 0) {
              const v = game.villagers.find(u => (u.shieldHp ?? 100) < 100 || (u.headHp ?? 100) < 100) || game.villagers[0];
              if (v) {
                v.shieldHp = 100;
                v.headHp = 100;
                v._roleBadge = '🛡️ Equipped Newly Forged Shield & Helmet!';
                this.depositPopups.push({
                  x: v.x, y: v.y - 24, text: '🛡️ Equipped Newly Forged Shield & Helmet!', color: '#93c5fd', life: 1.6, maxLife: 1.6
                });
              }

            }

          }

        }

      }

    }
    if (Array.isArray(this.widelandsTrainingSites)) {
      for (const site of this.widelandsTrainingSites) {
        site.timer = (site.timer || 0) + dt;
        if (site.timer >= (site.interval || 4.0)) {
          site.timer = 0;
          const trainees = Array.isArray(game.villagers) ? game.villagers : [];
          const t = trainees.find(u => (u.wlHealth || 0) < 4 || (u.wlAttack || 0) < 4 || (u.wlDefense || 0) < 4 || (u.wlEvade || 0) < 4);
          if (t) {
            t.wlHealth = t.wlHealth || 0;
            t.wlAttack = t.wlAttack || 0;
            t.wlDefense = t.wlDefense || 0;
            t.wlEvade = t.wlEvade || 0;
            if (t.wlHealth < 4) t.wlHealth++;
            else if (t.wlAttack < 4) t.wlAttack++;
            else if (t.wlDefense < 4) t.wlDefense++;
            else if (t.wlEvade < 4) t.wlEvade++;
            t._roleBadge = `🥋 Trained! H:${t.wlHealth} A:${t.wlAttack} D:${t.wlDefense} E:${t.wlEvade}`;
            this.depositPopups.push({
              x: site.x, y: site.y - 20, text: `🥋 Trained! H:${t.wlHealth} A:${t.wlAttack} D:${t.wlDefense} E:${t.wlEvade}`, color: '#fde047', life: 1.8, maxLife: 1.8
            });
          }

        }

      }

    }
    const _allU = [...(game.villagers || []), ...(game.enemies || [])];
    for (const u of _allU) {
      if (!u) continue;
      if (typeof u.weaponDurability !== 'number') u.weaponDurability = 100;
      if (!u.heirloomName) {
        const _hn = ['Ring-Breaker', 'Phoenix-Talon', 'Sun-Cleaver', 'Wind-Whisper', 'Sky-Piercer', 'Oathkeeper', 'Frost-Fang', 'Titan-Maul'];
        u.heirloomName = _hn[Math.abs((u.id || 0) + (u.name ? u.name.length : 0)) % _hn.length];
      }
      if ((u.swingAnim || 0) > 0.35 && (u._durCd || 0) <= 0) {
        u._durCd = 0.8;
        u.weaponDurability = Math.max(10, u.weaponDurability - 4);
      }
      if ((u._durCd || 0) > 0) u._durCd = Math.max(0, u._durCd - dt);
      if (Math.hypot((u.x || 0) - 685, (u.y || 0) - 2405) < 55 && u.weaponDurability < 100) {
        u.weaponDurability = 100;
        if (Array.isArray(this.depositPopups)) this.depositPopups.push({
          x: u.x, y: (u.y || 0) - 26, text: '⚒️ Resharpened Edge 100%', color: '#93c5fd', life: 1.4, maxLife: 1.4
        });
      }
      if (Math.hypot((u.x || 0) - 780, (u.y || 0) - 2455) < 55 && ((u.headHp ?? 100) < 100 || (u.armHp ?? 100) < 100 || (u.legHp ?? 100) < 100 || (u._bleedTimer || 0) > 0)) {
        u.headHp = 100;
        u.armHp = 100;
        u.legHp = 100;
        u._bleedTimer = 0;
        if (Array.isArray(this.depositPopups)) this.depositPopups.push({
          x: u.x, y: (u.y || 0) - 26, text: '⚕️ Apothecary Physician Restored Limbs (🎯H:100% 💪A:100% 🦵L:100%)!', color: '#4ade80', life: 1.8, maxLife: 1.8
        });
      }
      if ((u.isEnemy || (Array.isArray(game.enemies) && game.enemies.includes(u))) && !u._isCapturedPrisoner && !u.deceased && (u.hp || 0) > 0 && (u.hp || 0) < (u.maxHp || 100) * 0.25) {
        u._isCapturedPrisoner = true;
        u.x = 560;
        u.y = 2455;
        u._motiveBadge = '⛓️ Prisoner in Stockade (Ransom +25🪙 or Recruit)';
        this.logChronicleEvent(`⛓️ Captured ${u.name || 'Rival'} into the Stockade!`);
      }
      if (u._isCapturedPrisoner) {
        u.x = 560;
        u.y = 2455;
        u.vx = 0;
        u.vy = 0;
        continue;
      }
      if (u.syxHappiness === undefined) u.syxHappiness = 78;
      if (u.syxLoyalty === undefined) u.syxLoyalty = 80;
      if (u.divisionMorale === undefined) u.divisionMorale = 92;
      if (!u.lineageText) {
        const _lin = ['Lineage: House of Vael', 'Lineage: Ironforge Clan', 'Lineage: Oakhaven Guild', 'Lineage: Dawnwatch Keep'];
        u.lineageText = _lin[Math.abs(Math.floor((u.id || u.x || 0))) % _lin.length];
      }
      const _lawHappy = this.syxLawMode === 'utopia' ? 12 : (this.syxLawMode === 'tyranny' ? -10 : 0);
      const _lawLoyal = this.syxLawMode === 'tyranny' ? 14 : (this.syxLawMode === 'utopia' ? -4 : 0);
      let _inAura = false;
      if (Array.isArray(this.syxGuardPosts)) {
        for (const gp of this.syxGuardPosts) {
          if (Math.hypot((u.x || 0) - gp.x, (u.y || 0) - gp.y) <= (gp.radius || 135)) {
            _inAura = true;
            break;
          }

        }

      }
      u.syxHappiness = Math.max(10, Math.min(100, 78 + _lawHappy));
      u.syxLoyalty = Math.max(10, Math.min(100, 80 + _lawLoyal + (_inAura ? 15 : 0)));
      const _hpRatio = (u.hp ?? u.maxHp ?? 100) / Math.max(1, u.maxHp ?? 100);
      if (_hpRatio < 0.28 && (u._outnumberedCount || 0) >= 3) {
        u.divisionMorale = Math.max(0, u.divisionMorale - 35 * dt);
        if (!u._syxRouted) {
          u._syxRouted = true;
          u._roleBadge = '🏳️ Division Morale Broken — Routing!';
          this.depositPopups.push({
            x: u.x || 0, y: (u.y || 0) - 26, text: '🏳️ Division Morale Broken — Routing!', color: '#fca5a5', life: 1.8, maxLife: 1.8
          });
        }

      } else {
        u.divisionMorale = Math.min(100, u.divisionMorale + 5 * dt);
        if (_hpRatio > 0.5) u._syxRouted = false;
      }
      if ((u._headConcussionTimer || 0) > 0) u._headConcussionTimer = Math.max(0, u._headConcussionTimer - dt);
      if ((u._stunTimer || 0) > 0) u._stunTimer = Math.max(0, u._stunTimer - dt);
      if ((u._armFractureTimer || 0) > 0) {
        u._armFractureTimer = Math.max(0, u._armFractureTimer - dt);
        if ((u.attackTimer || 0) > 0) u.attackTimer += dt * 0.35;
        if ((u.attackCooldown || 0) > 0) u.attackCooldown += dt * 0.35;
      }
      if ((u._legCrippleTimer || 0) > 0) {
        u._legCrippleTimer = Math.max(0, u._legCrippleTimer - dt);
        u.x -= (u.vx || 0) * 0.5 * dt;
        u.y -= (u.vy || 0) * 0.5 * dt;
      }

    }
    if (Array.isArray(this.shieldShards)) {
      for (let i = this.shieldShards.length - 1; i >= 0; i--) {
        const sh = this.shieldShards[i];
        sh.life -= dt;
        sh.x += (sh.vx || 0) * dt;
        sh.y += (sh.vy || 0) * dt;
        sh.vz = (sh.vz || 0) - 390 * dt;
        sh.z = (sh.z || 0) + sh.vz * dt;
        sh.angle = (sh.angle || 0) + (sh.spin || 0) * dt;
        if (sh.z <= 0) {
          sh.z = 0;
          sh.vz = Math.abs(sh.vz) * 0.42;
          sh.vx *= 0.65;
          sh.vy *= 0.65;
        }
        if (sh.life <= 0) this.shieldShards.splice(i, 1);
      }

    }
    if (Array.isArray(this.bloodSplatters)) {
      for (let i = this.bloodSplatters.length - 1; i >= 0; i--) {
        const bs = this.bloodSplatters[i];
        bs.life -= dt;
        bs.x += (bs.vx || 0) * dt;
        bs.y += (bs.vy || 0) * dt;
        bs.vz = (bs.vz || 0) - 390 * dt;
        bs.z = (bs.z || 0) + bs.vz * dt;
        if (bs.z <= 0) {
          bs.z = 0;
          bs.vz = 0;
          bs.vx *= 0.25;
          bs.vy *= 0.25;
        }
        if (bs.life <= 0) this.bloodSplatters.splice(i, 1);
      }

    }
    if (Array.isArray(this.sonicRings)) {
      for (let i = this.sonicRings.length - 1; i >= 0; i--) {
        const sr = this.sonicRings[i];
        sr.life -= dt;
        if (sr.life <= 0) this.sonicRings.splice(i, 1);
      }

    }
    if (Array.isArray(this.flyingHelmets)) {
      for (let i = this.flyingHelmets.length - 1; i >= 0; i--) {
        const fh = this.flyingHelmets[i];
        fh.life -= dt;
        fh.x += fh.vx * dt;
        fh.y += fh.vy * dt;
        fh.vz -= 390 * dt;
        fh.z += fh.vz * dt;
        fh.angle += fh.vRot * dt;
        if (fh.z <= 0) {
          fh.z = 0;
          fh.vz = Math.abs(fh.vz) * 0.42;
          fh.vx *= 0.65;
          fh.vy *= 0.65;
          fh.vRot *= 0.55;
          if (fh.vz < 28) {
            fh.vz = 0;
            fh.vx = 0;
            fh.vy = 0;
            fh.vRot = 0;
          }

        }
        if (fh.life <= 0) this.flyingHelmets.splice(i, 1);
      }

    }
    if (Array.isArray(this.anatomicalPopups)) {
      for (let i = this.anatomicalPopups.length - 1; i >= 0; i--) {
        const ap = this.anatomicalPopups[i];
        ap.life -= dt;
        ap.z += 22 * dt;
        if (ap.life <= 0) this.anatomicalPopups.splice(i, 1);
      }

    }
    if (Array.isArray(this.thrownBodies)) {
      for (let i = this.thrownBodies.length - 1; i >= 0; i--) {
        const tb = this.thrownBodies[i];
        tb.life -= dt;
        tb.rot += 11 * dt;
        if (tb.unit) {
          tb.x = tb.unit.x;
          tb.y = tb.unit.y;
          if (!tb._landed && (tb.unit.z || 0) <= 1 && tb.life < (tb.maxLife || 2.8) - 0.25) {
            tb._landed = true;
            tb.unit._isThrownProjectile = false;
            tb.unit._knockdownTimer = 1.8;
            tb.unit._rollRecoveryTimer = 0.75;
            tb.unit._consequenceTag = '🤼 Hurled Through Air (Human Projectile)!';
            tb.unit._consequenceTimer = 3.5;
            this.spawnImpactCrater(tb.unit.x, tb.unit.y, 22, '🕳️ Throw Impact Crater');
            const allFoes = [...(game.enemies || []), ...(game.villagers || [])];
            for (const other of allFoes) {
              if (other && other !== tb.unit && !other.isT101s && Math.hypot(wrapDX(tb.unit.x, other.x), tb.unit.y - other.y) < 48) {
                other.hp = Math.max(10, (other.hp || 100) - 28);
                other.vz = 110;
                other._knockdownTimer = 1.2;
                other._consequenceTag = '💥 Bowling Hit by Thrown Body (-28 HP)!';
                other._consequenceTimer = 3.0;
              }

            }

          }

        }
        if (tb.life <= 0) {
          this.thrownBodies.splice(i, 1);
        }

      }

    }
    if (Array.isArray(this.buoyantRiverObjects)) {
      if (!this.waterWakeRipples) this.waterWakeRipples = [];
      for (let i = this.buoyantRiverObjects.length - 1; i >= 0; i--) {
        const bo = this.buoyantRiverObjects[i];
        bo.life -= dt;
        bo.x += (bo.vx || 34) * dt;
        bo.y = RIVER_Y + Math.sin((bo.x || 0) * 0.025 + (bo.id || 0)) * 10;
        if (Math.random() < dt * 4) {
          this.waterWakeRipples.push({ x: bo.x - 10, y: bo.y, r: 4, life: 1.1, maxLife: 1.1 });
        }
        if (bo.life <= 0) this.buoyantRiverObjects.splice(i, 1);
      }
      for (let i = this.waterWakeRipples.length - 1; i >= 0; i--) {
        const wk = this.waterWakeRipples[i];
        wk.life -= dt;
        wk.r += dt * 18;
        if (wk.life <= 0) this.waterWakeRipples.splice(i, 1);
      }

    }
    if (Array.isArray(this.cavalryCharges)) {
      if (!this.biomeFootprints) this.biomeFootprints = [];
      for (let i = this.cavalryCharges.length - 1; i >= 0; i--) {
        const cc = this.cavalryCharges[i];
        cc.life -= dt;
        cc.x += (cc.vx || 135) * dt;
        cc.y += (cc.vy || 0) * dt;
        if (Math.random() < dt * 8) {
          this.biomeFootprints.push({
            x: cc.x, y: cc.y + 8, kind: 'hoof', life: 8.0
          });
        }
        for (const f of _allU) {
          if (f && Math.hypot(f.x - cc.x, f.y - cc.y) < 42 && (f._trampleCooldown || 0) <= 0) {
            f.hp = Math.max(0, (f.hp || 100) - 36);
            f.vz = 135;
            f._trampleCooldown = 1.5;
            f._consequenceTag = '🦣 Trampled by Cavalry Charge (-36 HP)!';
            f._consequenceTimer = 3.5;
          }

        }
        if (cc.life <= 0) this.cavalryCharges.splice(i, 1);
      }

    }
    if (Array.isArray(this.impactCraters)) {
      for (let i = this.impactCraters.length - 1; i >= 0; i--) {
        const ic = this.impactCraters[i];
        ic.life -= dt;
        if (this.weatherMode === 'rain' || game.weather === 'rain' || game.weatherMode === 1) {
          ic.waterFilled = Math.min(1, (ic.waterFilled || 0) + dt * 0.25);
          if (ic.waterFilled > 0.2) ic.label = '💧 Rain-Filled Crater (μ=0.78)';
        }
        for (const u of _allU) {
          if (u && Math.hypot(u.x - ic.x, u.y - ic.y) < (ic.radius || 26)) {
            u._craterSlowFactor = 0.8;
            if (u.vx) u.vx *= 0.96;
            if (u.vy) u.vy *= 0.96;
          }

        }
        if (ic.life <= 0) this.impactCraters.splice(i, 1);
      }

    }
    if (!this.biomeFootprints) this.biomeFootprints = [];
    for (const u of _allU) {
      if (u && (u._trampleCooldown || 0) > 0) u._trampleCooldown = Math.max(0, u._trampleCooldown - dt);
      if (u && (Math.abs(u.vx || 0) > 12 || Math.abs(u.vy || 0) > 12) && Math.random() < dt * 2.5) {
        const kind = u.bender === 'fire' ? 'scorched' : 'mud';
        if (this.biomeFootprints.length > 80) this.biomeFootprints.shift();
        this.biomeFootprints.push({ x: u.x, y: u.y + 4, kind, life: 6.0 });
      }

    }
    for (let i = this.biomeFootprints.length - 1; i >= 0; i--) {
      this.biomeFootprints[i].life -= dt;
      if (this.biomeFootprints[i].life <= 0) this.biomeFootprints.splice(i, 1);
    }
    for (const u of _allU) {
      if (!u) continue;
      if ((u._knockdownTimer || 0) > 0) {
        u._knockdownTimer = Math.max(0, u._knockdownTimer - dt);
      } else if ((u._rollRecoveryTimer || 0) > 0) {
        u._rollRecoveryTimer = Math.max(0, u._rollRecoveryTimer - dt);
      }
      if ((u._disarmedTimer || 0) > 0) u._disarmedTimer = Math.max(0, u._disarmedTimer - dt);
    }
    if (Array.isArray(this.fallingTrees)) {
      for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
        const ft = this.fallingTrees[i];
        ft.life -= dt;
        if (ft.phase === 'falling') {
          ft.angularVel = (ft.angularVel || 1.15) + 3.4 * dt;
          ft.angle += ft.angularVel * dt;
          if (ft.angle >= Math.PI / 2) {
            ft.angle = Math.PI / 2;
            ft.phase = 'crashed';
            ft.dustRadius = 10;
            const cx = ft.x + ft.fallDir * 36;
            for (const u of _allU) {
              if (u && Math.hypot(u.x - cx, u.y - ft.y) < 34 && (u._knockdownTimer || 0) <= 0) {
                u._knockdownTimer = 1.4;
                u._rollRecoveryTimer = 0.65;
                u._consequenceTag = '\u{1F332} Timber Knockdown!';
                u._consequenceTimer = 3.0;
              }

            }

          }

        } else if (ft.phase === 'crashed') {
          ft.dustRadius = Math.min(44, (ft.dustRadius || 10) + 42 * dt);
        }
        if (ft.life <= 0) this.fallingTrees.splice(i, 1);
      }

    }
    if (Array.isArray(this.bladeClashes)) {
      for (let i = this.bladeClashes.length - 1; i >= 0; i--) {
        this.bladeClashes[i].life -= dt;
        if (this.bladeClashes[i].life <= 0) this.bladeClashes.splice(i, 1);
      }

    }
    if (Array.isArray(this.disarmedWeapons)) {
      for (let i = this.disarmedWeapons.length - 1; i >= 0; i--) {
        const dw = this.disarmedWeapons[i];
        dw.life -= dt;
        if (dw.life <= 0) {
          this.disarmedWeapons.splice(i, 1);
          continue;
        }
        if (dw.z > 0 || dw.vz > 0) {
          dw.x += dw.vx * dt;
          dw.y += dw.vy * dt;
          dw.vz -= 380 * dt;
          dw.z += dw.vz * dt;
          dw.angle += dw.vRot * dt;
          if (dw.z <= 0) {
            dw.z = 0;
            dw.vx *= 0.25;
            dw.vy *= 0.25;
            dw.vz = 0;
            dw.vRot = 0;
          }

        } else {
          for (const u of _allU) {
            if (u && Math.hypot(u.x - dw.x, u.y - dw.y) < 22 && ((u._disarmedTimer || 0) <= 0 || dw.life < 9.5)) {
              u._disarmedTimer = 0;
              u.weaponType = dw.weaponType || u.weaponType;
              u._consequenceTag = '\u{1F5E1}\uFE0F Recovered Weapon!';
              u._consequenceTimer = 2.5;
              this.disarmedWeapons.splice(i, 1);
              break;
            }

          }

        }

      }

    }
    if (typeof this.windAngle !== 'number') this.windAngle = 0.25;
    if (typeof this.windSpeed !== 'number') this.windSpeed = 12;
    this.windAngle += Math.sin((game.time || 0) * 0.25) * 0.08 * dt;
    this.windSpeed = Math.max(6, this.windSpeed + (14 - this.windSpeed) * 0.08 * dt);
    this.windVx = Math.cos(this.windAngle) * this.windSpeed;
    this.windVy = Math.sin(this.windAngle) * this.windSpeed * 0.45;
    game.windVx = this.windVx;
    game.windVy = this.windVy;
    if (Array.isArray(this.windGustParticles)) {
      for (let i = this.windGustParticles.length - 1; i >= 0; i--) {
        const wp = this.windGustParticles[i];
        wp.x += wp.vx * dt;
        wp.y += wp.vy * dt;
        wp.life -= dt;
        if (wp.life <= 0) this.windGustParticles.splice(i, 1);
      }

    }
    if (!Array.isArray(this.buoyantEmbers)) this.buoyantEmbers = [];
    this._emberSeedTimer = (this._emberSeedTimer || 0) - dt;
    if (this._emberSeedTimer <= 0 && this.buoyantEmbers.length < 24) {
      this._emberSeedTimer = 0.35;
      const _emitters = [{ x: 685, y: 2405 }, { x: 780, y: 2320 }];
      if (Array.isArray(game.buildings)) {
        for (const _b of game.buildings) {
          if (_b && (_b.burning || _b.onFire || (_b.fireTimer || 0) > 0)) _emitters.push({ x: _b.x, y: _b.y });
        }

      }
      const _src = _emitters[Math.floor(Math.random() * _emitters.length)];
      if (_src) this.buoyantEmbers.push({
        x: _src.x + (Math.random() - 0.5) * 18, y: _src.y + (Math.random() - 0.5) * 12, z: 6, life: 2.8 + Math.random() * 1.4, maxLife: 4.2, size: 4 + Math.random() * 5
      });
    }
    for (let i = this.buoyantEmbers.length - 1; i >= 0; i--) {
      const _em = this.buoyantEmbers[i];
      _em.z += 22 * dt;
      _em.x = wrapX(_em.x + (this.windVx || 18) * 1.4 * dt, WORLD_W);
      _em.life -= dt;
      if (_em.life <= 0) this.buoyantEmbers.splice(i, 1);
    }
    if (Array.isArray(game.projectiles)) {
      for (const a of game.projectiles) {
        if (a && !a.stuck && typeof a.vx !== 'number') {
          a.x = wrapX(a.x + (this.windVx || 0) * 0.35 * dt, WORLD_W);
          a.y += (this.windVy || 0) * 0.35 * dt;
        }

      }

    }
    if (Array.isArray(this.fireParticles)) {
      for (const fp of this.fireParticles) {
        if (fp) {
          fp.x += (this.windVx || 0) * 0.25 * dt;
          fp.y += (this.windVy || 0) * 0.25 * dt;
        }

      }

    }
    if (Array.isArray(this.rollingBoulders)) {
      for (let i = this.rollingBoulders.length - 1; i >= 0; i--) {
        const b = this.rollingBoulders[i];
        b.life -= dt;
        const bSlope = getTerrainSlopeAt(b.x, b.y);
        b.vx -= bSlope.gx * 240 * dt;
        b.vy -= bSlope.gy * 240 * dt;
        b.x = wrapX(b.x + b.vx * dt, WORLD_W);
        b.y += b.vy * dt;
        b.rot += (Math.hypot(b.vx, b.vy) / Math.max(1, b.radius)) * dt;
        b.vz = (b.vz || 0) - 340 * dt;
        b.z = (b.z || 0) + b.vz * dt;
        if (b.z <= 0) {
          b.z = 0;
          b.vz = Math.abs(b.vz) > 45 ? Math.abs(b.vz) * 0.48 : 0;
        }
        for (const u of _allU) {
          if (u && Math.hypot(u.x - b.x, u.y - b.y) < b.radius + 14 && (u._knockdownTimer || 0) <= 0) {
            u.hp = Math.max(1, (u.hp || 100) - 32);
            u._knockdownTimer = 1.6;
            u._rollRecoveryTimer = 0.7;
            u.vz = 95;
            u._consequenceTag = '\u{1FAA8} Bowled (-32 HP)!';
            u._consequenceTimer = 3.2;
          }

        }
        if (Array.isArray(game.stoneBridges)) {
          for (const br of game.stoneBridges) {
            if (br && Math.abs(wrapDX(b.x, br.x)) < 42 && Math.abs(b.y - (br.y ?? RIVER_Y)) < 32) {
              br.cracked = true;
              br.damage = (br.damage || 0) + 25 * dt;
            }

          }

        }
        if (Array.isArray(game.buildings)) {
          for (const bld of game.buildings) {
            if (!bld || bld.hp <= 0) continue;
            const dx = b.x - bld.x;
            const dy = b.y - bld.y;
            const hitR = (b.radius || 18) + (bld.radius || 30);
            const dist = Math.hypot(dx, dy);
            if (dist > 0.001 && dist < hitR) {
              const nx = dx / dist;
              const ny = dy / dist;
              const vn = (b.vx || 0) * nx + (b.vy || 0) * ny;
              if (vn < 0) {
                bld._leanAngle = Math.max(-0.31, Math.min(0.31, (bld._leanAngle || 0) + (nx >= 0 ? -0.14 : 0.14)));
                const e = 0.85;
                b.vx = (b.vx || 0) - (1 + e) * vn * nx;
                b.vy = (b.vy || 0) - (1 + e) * vn * ny;
                b.x = bld.x + nx * (hitR + 2);
                b.y = bld.y + ny * (hitR + 2);
                bld.hp = Math.max(1, (bld.hp || 100) - 45);
                b.ricochetTag = '🪨 Elastic Boulder Ricochet off ' + (bld.name || bld.type || 'Wall') + ' (-45 HP)!';
                if (this.spawnImpactCrater) this.spawnImpactCrater(b.x, b.y, 16);
              }

            }

          }

        }
        if (b.life <= 0) this.rollingBoulders.splice(i, 1);
      }

    }
    if (Array.isArray(this.elementalSourceDraws)) {
      for (let i = this.elementalSourceDraws.length - 1; i >= 0; i--) {
        this.elementalSourceDraws[i].life -= dt;
        if (this.elementalSourceDraws[i].life <= 0) this.elementalSourceDraws.splice(i, 1);
      }

    }
    if (Array.isArray(this.soundWaves)) {
      for (let i = this.soundWaves.length - 1; i >= 0; i--) {
        const sw = this.soundWaves[i];
        sw.life -= dt;
        const swP = Math.max(0, Math.min(1, 1 - (sw.life / (sw.maxLife || 0.9))));
        sw.radius = 8 + ((sw.maxRadius || 115) - 8) * swP;
        if (sw.life <= 0) this.soundWaves.splice(i, 1);
      }

    }
    this._forgeClangTimer = (this._forgeClangTimer || 0) + dt;
    if (this._forgeClangTimer >= 4.2) {
      this._forgeClangTimer = 0;
      this.spawnSoundWave(game, 685, 2405, 95, '🔊 Forge Anvil Clang');
    }
    if (Array.isArray(this.hydroLightningArcs)) {
      for (let i = this.hydroLightningArcs.length - 1; i >= 0; i--) {
        this.hydroLightningArcs[i].life -= dt;
        if (this.hydroLightningArcs[i].life <= 0) this.hydroLightningArcs.splice(i, 1);
      }

    }
    if (Array.isArray(this.verletChains)) {
      for (let i = this.verletChains.length - 1; i >= 0; i--) {
        const vc = this.verletChains[i];
        vc.life -= dt;
        if (vc.life <= 0 || !vc.owner || !vc.target || vc.target.hp <= 0) {
          this.verletChains.splice(i, 1);
          continue;
        }
        const nodes = vc.nodes;
        for (let k = 1; k < nodes.length - 1; k++) {
          const n = nodes[k], vx = (n.x - n.oldX) * 0.92, vy = (n.y - n.oldY) * 0.92;
          n.oldX = n.x;
          n.oldY = n.y;
          n.x += vx;
          n.y += vy + 45 * dt;
        }
        for (let iter = 0; iter < 4; iter++) {
          nodes[0].x = vc.owner.x;
          nodes[0].y = vc.owner.y;
          nodes[nodes.length - 1].x = vc.target.x;
          nodes[nodes.length - 1].y = vc.target.y;
          for (let k = 0; k < nodes.length - 1; k++) {
            const a = nodes[k], b = nodes[k + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, diff = (vc.restLen - d) / d * 0.5;
            if (k > 0) {
              a.x -= dx * diff;
              a.y -= dy * diff;
            }
            if (k + 1 < nodes.length - 1) {
              b.x += dx * diff;
              b.y += dy * diff;
            }

          }

        }
        const dx = vc.owner.x - vc.target.x, dy = vc.owner.y - vc.target.y, d = Math.hypot(dx, dy);
        if (d > vc.restLen * 3) {
          vc.target.vx = (vc.target.vx || 0) + (dx / d) * 160 * dt;
          vc.target.vy = (vc.target.vy || 0) + (dy / d) * 160 * dt;
        }

      }

    }
    if (Array.isArray(this.bernoulliVortices)) {
      for (let i = this.bernoulliVortices.length - 1; i >= 0; i--) {
        const bv = this.bernoulliVortices[i];
        bv.life -= dt;
        bv.phase = (bv.phase || 0) + dt * 6;
        if (bv.life <= 0) {
          this.bernoulliVortices.splice(i, 1);
          continue;
        }
        for (const u of _allU) {
          if (!u || (u.hp ?? 100) <= 0) continue;
          const dx = bv.x - u.x, dy = bv.y - u.y, d = Math.hypot(dx, dy);
          if (d < bv.radius) {
            const pull = (1 - d / bv.radius) * 145 * dt;
            u.vx = (u.vx || 0) + (dx / (d || 1)) * pull - (dy / (d || 1)) * pull * 0.7;
            u.vy = (u.vy || 0) + (dy / (d || 1)) * pull + (dx / (d || 1)) * pull * 0.7;
            u.z = Math.min(38, Math.max(u.z || 0, (u.z || 0) + 95 * dt));
            if (u.z >= 36) u.z = 38;
            u._consequenceTag = `🌪️ Bernoulli Vortex Orbit (z=${Math.round(u.z)}px)!`;
            u._consequenceTimer = 2.0;
          }

        }

      }

    }
    if (Array.isArray(this.fulcrumLevers)) {
      for (let i = this.fulcrumLevers.length - 1; i >= 0; i--) {
        const fl = this.fulcrumLevers[i];
        fl.life -= dt;
        fl.angle += (fl.targetAngle - fl.angle) * Math.min(1, dt * 8);
        if (fl.life <= 0) this.fulcrumLevers.splice(i, 1);
      }

    }
    if (Array.isArray(this.avalancheSlides)) {
      for (let i = this.avalancheSlides.length - 1; i >= 0; i--) {
        const av = this.avalancheSlides[i];
        av.life -= dt;
        if (av.life <= 0) {
          this.avalancheSlides.splice(i, 1);
          continue;
        }
        for (const rk of av.rocks || []) {
          rk.dx += (rk.vx || 0) * dt;
          rk.dy += (rk.vy || 0) * dt;
          rk.vy *= (1 - av.mu * 0.45 * dt);
          for (const u of _allU) {
            if (!u || (u.hp ?? 100) <= 0) continue;
            if (Math.hypot(av.x + rk.dx - u.x, av.y + rk.dy - u.y) < 18) {
              u._knockdownTimer = Math.max(u._knockdownTimer || 0, 1.4);
              u.hp = Math.max(1, (u.hp ?? 100) - 28 * dt);
              u._consequenceTag = '⛰️ Buried by Granular Avalanche (Ff=μN • -28 HP)!';
              u._consequenceTimer = 2.4;
            }

          }

        }

      }

    }
    if (Array.isArray(this.machCones)) {
      for (let i = this.machCones.length - 1; i >= 0; i--) {
        const mc = this.machCones[i];
        mc.life -= dt;
        mc.x = wrapX(mc.x + mc.vx * dt, WORLD_W);
        if (mc.life <= 0) this.machCones.splice(i, 1);
      }

    }
    if (Array.isArray(this.elasticPoleVaults)) {
      for (let i = this.elasticPoleVaults.length - 1; i >= 0; i--) {
        const pv = this.elasticPoleVaults[i];
        pv.life -= dt;
        pv.bend *= Math.max(0, 1 - dt * 4);
        if (pv.life <= 0) this.elasticPoleVaults.splice(i, 1);
      }

    }
    if (Array.isArray(this.magneticFields)) {
      for (let i = this.magneticFields.length - 1; i >= 0; i--) {
        const mf = this.magneticFields[i];
        mf.life -= dt;
        mf.phase = mf.life > 1.1 ? 'attract' : 'launch';
        if (mf.life <= 0) {
          this.magneticFields.splice(i, 1);
          continue;
        }
        const metalLists = [this.disarmedWeapons, this.flyingHelmets, this.shieldShards];
        for (const list of metalLists) {
          if (!Array.isArray(list)) continue;
          for (const obj of list) {
            if (!obj) continue;
            const dist = Math.hypot(mf.x - obj.x, mf.y - obj.y);
            if (dist < mf.radius) {
              if (mf.life > 1.1) {
                const ang = Math.atan2(obj.y - mf.y, obj.x - mf.x) + dt * 4.5;
                const r = Math.max(24, dist * (1 - dt * 2.5));
                obj.x = mf.x + Math.cos(ang) * r;
                obj.y = mf.y + Math.sin(ang) * r;
              } else {
                const dir = obj.x >= mf.x ? 1 : -1;
                obj.vx = dir * 280;
                obj.x += obj.vx * dt;
              }

            }

          }

        }

      }

    }
    if (Array.isArray(this.tsunamiWaves)) {
      for (let i = this.tsunamiWaves.length - 1; i >= 0; i--) {
        const tw = this.tsunamiWaves[i];
        tw.life -= dt;
        tw.x = wrapX(tw.x + tw.vx * dt, WORLD_W);
        if (tw.life <= 0) {
          this.tsunamiWaves.splice(i, 1);
          continue;
        }
        if (Array.isArray(game.warGalleys)) {
          for (const g of game.warGalleys) {
            if (g && Math.abs(wrapDX(tw.x, g.x)) < tw.width) {
              g._pitch = Math.sin(tw.life * 8) * 0.24;
              g.vx = (g.vx || 0) + Math.sign(tw.vx) * 28 * dt;
            }

          }

        }
        for (const u of _allU) {
          if (!u || (u.hp ?? 100) <= 0) continue;
          if (Math.abs(wrapDX(tw.x, u.x)) < tw.width * 0.85 && Math.abs(u.y - tw.y) < 42) {
            u.vx = (u.vx || 0) + Math.sign(tw.vx) * 165 * dt;
            u._consequenceTag = '🌊 Swept by River Tsunami Surge (Fd Drag)!';
            u._consequenceTimer = 2.2;
          }

        }

      }

    }
    if (Array.isArray(this.pressureShockwaves)) {
      for (let i = this.pressureShockwaves.length - 1; i >= 0; i--) {
        const sw = this.pressureShockwaves[i];
        sw.life -= dt;
        const prevR = sw.radius;
        sw.radius = Math.min(sw.maxRadius || 155, sw.radius + ((sw.maxRadius || 155) / (sw.maxLife || 0.95)) * dt);
        if (Array.isArray(game.resourcesNodes)) {
          for (const rn of game.resourcesNodes) {
            if (!rn || rn.type !== 'tree') continue;
            const d = Math.hypot(rn.x - sw.x, rn.y - sw.y);
            if (d <= sw.radius && d >= Math.max(0, prevR - 18)) {
              rn._windBend = (rn.x >= sw.x ? 1 : -1) * Math.min(0.85, 0.35 + ((sw.peakForce || 240) / Math.max(25, d)) * 0.08);
            }

          }

        }
        for (const u of _allU) {
          if (!u) continue;
          const dx = u.x - sw.x;
          const dy = u.y - sw.y;
          const d = Math.hypot(dx, dy);
          if (d > 1 && d <= sw.radius && d >= Math.max(0, prevR - 22)) {
            const invR = (sw.peakForce || 240) / Math.max(24, d);
            u.kx = (u.kx || 0) + (dx / d) * invR * 28;
            u.ky = (u.ky || 0) + (dy / d) * invR * 28;
            u.vz = Math.max(u.vz || 0, 130);
            u._knockdownTimer = Math.max(u._knockdownTimer || 0, 1.65);
            u._rollRecoveryTimer = 0.75;
            u._consequenceTag = '💥 1/r² Newtonian Shockwave!';
          }

        }
        if (sw.life <= 0) this.pressureShockwaves.splice(i, 1);
      }

    }
    if (!game._realLifeEcosystemSeeded) {
      game._realLifeEcosystemSeeded = true;
      this.cropPlots.push({
        id: 1, name: 'South Wheat Field', x: 645, y: 2435, growth: 0.65
      }, {
        id: 2, name: 'West Barley Terrace', x: 515, y: 2415, growth: 0.96
      });
      this.wildHerds.push({
        id: 201, species: 'stag', label: '🦌 Wild Stag (35🍖)', x: 540, y: 2175, minX: 470, maxX: 620, vx: 22, meat: 35
      }, {
        id: 202, species: 'boar', label: '🐗 Wild Boar (30🍖)', x: 1020, y: 2225, minX: 960, maxX: 1140, vx: -18, meat: 30
      });
      this.memorialGraves.push({
        x: 725, y: 2215, name: 'Elder Aethel', age: 74, house: 'House Kael', life: 300
      });
    }
    for (const cp of this.cropPlots) cp.growth = Math.min(1.0, (cp.growth || 0) + dt * 0.025);
    for (const wh of this.wildHerds) {
      wh.x += wh.vx * dt;
      if (wh.x >= wh.maxX) wh.vx = -Math.abs(wh.vx);
      else if (wh.x <= wh.minX) wh.vx = Math.abs(wh.vx);
    }
    for (let i = this.memorialGraves.length - 1; i >= 0; i--) {
      this.memorialGraves[i].life -= dt;
      if (this.memorialGraves[i].life <= 0) this.memorialGraves.splice(i, 1);
    }
    for (let i = this.rubbleRuins.length - 1; i >= 0; i--) {
      const ru = this.rubbleRuins[i];
      ru.rebuildTimer = (ru.rebuildTimer || 0) + dt;
      if (ru.rebuildTimer >= 10.0 && Array.isArray(game.buildings)) {
        game.buildings.push({
          id: game.nextId++, type: 'market', name: ru.name || 'Rebuilt Structure', icon: '🏛️', x: ru.x, y: ru.y, hp: 680, maxHp: 680, radius: ru.radius || 32, owner: 'player', privateOwnerName: 'Rebuilt Guild', constructionProgress: 0.12, _authorized: true, _gridAligned: true, shootTimer: 0
        });
        this.depositPopups.push({
          x: ru.x, y: ru.y - 10, text: `🏗️ Salvaged & Rebuilding ${ru.name}!`, color: '#fbbf24', life: 2.8, maxLife: 2.8
        });
        this.rubbleRuins.splice(i, 1);
      }

    }
    if (!game._initialElementalPatchesSeeded) {
      game._initialElementalPatchesSeeded = true;
      this.elementalPatches.push({
        x: 845, y: 2265, radius: 42, type: 'ice', life: 60
      }, {
        x: 780, y: RIVER_Y + 26, radius: 38, type: 'steam', life: 60
      });
    }
    for (let i = this.elementalPatches.length - 1; i >= 0; i--) {
      this.elementalPatches[i].life -= dt;
      if (this.elementalPatches[i].life <= 0) this.elementalPatches.splice(i, 1);
    }
    for (let i = this.collapsingStructures.length - 1; i >= 0; i--) {
      this.collapsingStructures[i].life -= dt;
      if (this.collapsingStructures[i].life <= 0) this.collapsingStructures.splice(i, 1);
    }
    if (Array.isArray(this.collapseDebris)) {
      const debDt = Math.min(0.05, Math.max(0.001, dt));
      for (let i = this.collapseDebris.length - 1; i >= 0; i--) {
        const deb = this.collapseDebris[i];
        deb.life -= dt;
        if (deb.life <= 0) {
          this.collapseDebris.splice(i, 1);
          continue;
        }
        deb.x = wrapX(deb.x + deb.vx * debDt);
        deb.y = Math.max(1320, Math.min(WORLD_H - 160, deb.y + deb.vy * debDt));
        deb.vz -= 520 * debDt;
        deb.z += deb.vz * debDt;
        deb.rot += deb.vrot * debDt;
        if (deb.z <= 0) {
          deb.z = 0;
          if (deb.vz < -42) {
            deb.vz = Math.abs(deb.vz) * 0.36;
            deb.vx *= 0.58;
            deb.vy *= 0.58;
            deb.vrot *= 0.52;
          } else {
            deb.vz = 0;
            deb.vx *= Math.exp(-9 * debDt);
            deb.vy *= Math.exp(-9 * debDt);
            deb.vrot *= Math.exp(-10 * debDt);
          }
        }
      }
    }
    for (let i = this.rubbleRuins.length - 1; i >= 0; i--) {
      this.rubbleRuins[i].life -= dt;
      if (this.rubbleRuins[i].life <= 0) this.rubbleRuins.splice(i, 1);
    }
    for (let i = this.droppedCargoCrates.length - 1; i >= 0; i--) {
      const cr = this.droppedCargoCrates[i];
      cr.life -= dt;
      if (cr.z > 0) {
        cr.vz -= 420 * dt;
        cr.z = Math.max(0, cr.z + cr.vz * dt);
      }
      if (cr.life <= 0) this.droppedCargoCrates.splice(i, 1);
    }
    for (let i = this.waterSplashes.length - 1; i >= 0; i--) {
      const sp = this.waterSplashes[i];
      sp.life -= dt;
      if (sp.life <= 0) this.waterSplashes.splice(i, 1);
      else sp.radius = 6 + (sp.maxRadius - 6) * (1 - sp.life / sp.maxLife);
    }
    for (let i = this.ricochetArrows.length - 1; i >= 0; i--) {
      const ra = this.ricochetArrows[i];
      ra.life -= dt;
      if (ra.life <= 0) this.ricochetArrows.splice(i, 1);
      else if (ra.z > 0) {
        ra.x = wrapX(ra.x + ra.vx * dt, WORLD_W);
        ra.y += ra.vy * dt;
        ra.vz -= 380 * dt;
        ra.z = Math.max(0, ra.z + ra.vz * dt);
        ra.angle += ra.vRot * dt;
      }

    }
    if (Array.isArray(game.projectiles)) {
      const allC = [...(game.villagers || []), ...(game.enemies || [])];
      for (let i = game.projectiles.length - 1; i >= 0; i--) {
        const arr = game.projectiles[i];
        if (!arr || (arr.age || 0) < 0.08) continue;
        const ax = arr.x ?? arr.startX ?? 0, ay = arr.y ?? arr.startY ?? 0;
        const def = allC.find((u) => u && u.id !== arr.shooterId && Math.hypot(wrapDX(ax, u.x), ay - u.y) < 42 && ((u.bender === 'air' && (u.swingAnim || 0) > 0.04) || (u.blockAnim || 0) > 0.02 || u.fightingStyle === 'phalanx'));
        if (def) {
          this.ricochetArrows.push({ x: def.x, y: def.y, z: 18, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 110, vz: 130, angle: 0.5, vRot: 14, life: 1.4 });
          def._consequenceTag = def.bender === 'air' ? '🌪️ Wind-Deflected Arrow!' : '🛡️ Shield Ricochet!';
          def._consequenceTimer = 2.4;
          game.projectiles.splice(i, 1);
        }

      }

    }
    const allU = [...(game.villagers || []), ...(game.enemies || [])];
    for (const u of allU) {
      if (!u) continue;
      if ((u._levelUpTimer || 0) > 0) u._levelUpTimer = Math.max(0, u._levelUpTimer - dt);
      if (typeof u.level !== 'number') u.level = 1;
      if (typeof u.xp !== 'number') u.xp = 20 + ((u.id || 0) % 5) * 15;
      if (!u.rankTitle) u.rankTitle = 'Novice';
      if (!Array.isArray(u.unlockedSkills)) u.unlockedSkills = ['Basic Training'];
      if (((u.swingAnim || 0) > 0.1 || u.state === 'build') && Math.random() < dt * 0.9) this.awardUnitXP(u, 14, 'Combat & Craft');
      if ((u._stunTimer || 0) > 0) {
        u.vx = 0;
        u.vy = 0;
      }
      if ((u._hitStopTimer || 0) > 0) {
        u.vx = 0;
        u.vy = 0;
      }
      if ((u._bleedTimer || 0) > 0) {
        u._bleedTimer = Math.max(0, u._bleedTimer - dt);
        if (!u.invincible && (u.hp ?? 0) > 0) u.hp = Math.max(1, (u.hp ?? 100) - 5 * dt);
      }
      if (Array.isArray(game.enemies) && game.enemies.includes(u) && (u._consequenceTimer || 0) > 0) {
        u._consequenceTimer = Math.max(0, u._consequenceTimer - dt);
      }
      if ((u.carryAmount || 0) < 5 && (u.age ?? 20) >= 18 && !u.isBoss) {
        const cIdx = this.droppedCargoCrates.findIndex((cr) => cr && cr.z <= 2 && Math.hypot(wrapDX(u.x, cr.x), u.y - cr.y) < 28);
        if (cIdx !== -1) {
          const cr = this.droppedCargoCrates[cIdx];
          u.carryAmount = Math.min(5, (u.carryAmount || 0) + cr.amount);
          u.gatherType = cr.type;
          this.droppedCargoCrates.splice(cIdx, 1);
          u._consequenceTag = `📦 Recovered Dropped ${cr.type.toUpperCase()}!`;
          u._consequenceTimer = 2.8;
        }

      }
      const kSpd = Math.hypot(u.kx || 0, u.ky || 0);
      if (kSpd > 65 && (u._stunTimer || 0) <= 0) {
        const hitB = Array.isArray(game.buildings) && game.buildings.find((b) => b && Math.hypot(wrapDX(u.x, b.x), u.y - b.y) < (b.radius || 32) + 16);
        const hitT = !hitB && Array.isArray(game.resourcesNodes) && game.resourcesNodes.find((n) => n && Math.hypot(wrapDX(u.x, n.x), u.y - n.y) < 26);
        if (hitB || hitT) {
          if (kSpd > 75) {
            u._knockdownTimer = 1.45;
            u.hp = Math.max(5, (u.hp || 100) - 45);
            u.kx = -(u.kx || 0) * 0.45;
            u.ky = -(u.ky || 0) * 0.45;
            if (hitB) {
              hitB._hitShake = 0.45;
              if (typeof hitB.hp === 'number') hitB.hp = Math.max(0, hitB.hp - 30);
              u._consequenceTag = `🧱 Crushed Against ${hitB.name}! (+45 Crush DMG • -30 Wall HP)`;
            } else {
              hitT._hitTilt = 0.35;
              u._stunTimer = 1.45;
              u._consequenceTag = '🌲 Pinned Against Tree! (+45 Crush DMG • Stunned!)';
            }

          } else {
            u._stunTimer = 1.4;
            u.hp = Math.max(5, (u.hp || 100) - 12);
            u.kx = -(u.kx || 0) * 0.45;
            u.ky = -(u.ky || 0) * 0.45;
            if (hitB) {
              hitB._hitShake = 0.35;
              u._consequenceTag = `💥 Wall-Slam into ${hitB.name} (-12 HP • Stunned!)`;
            } else {
              hitT._hitTilt = 0.28;
              u._consequenceTag = '🌲 Tree-Slam Impact (-12 HP • Stunned!)';
            }

          }
          u._consequenceTimer = 3.0;
        }

      }
      const inRiv = Math.abs(u.y - RIVER_Y) < 38 && !u.skySoar && (u.z || 0) <= 2;
      if (inRiv && !u._wasInRiverSplash) {
        u._wasInRiverSplash = true;
        this.spawnWaterSplash(u.x, u.y, kSpd > 40 ? '🌊 Knocked into River!' : '💦 River Splash!');
      } else if (!inRiv) u._wasInRiverSplash = false;
      for (const ep of this.elementalPatches) {
        if (Math.hypot(wrapDX(u.x, ep.x), u.y - ep.y) < ep.radius && ep.type === 'ice') {
          u.x = wrapX(u.x + (u.vx || 0) * 0.38 * dt, WORLD_W);
          u.y += (u.vy || 0) * 0.38 * dt;
        }

      }
      if (u.bodyTemp == null) u.bodyTemp = 37.0;
      if (u.heartRate == null) u.heartRate = 72;
      const _inCombat = u.state === 'attack' || u.state === 'fight' || (u._combatTimer || 0) > 0 || (u.swingAnim || 0) > 0 || (u._fireCastCooldown || 0) > 0;
      const _isMoving = Math.abs(u.vx || 0) > 4 || Math.abs(u.vy || 0) > 4 || u.state === 'move' || u.state === 'walk';
      const _nearHeat = Math.hypot(wrapDX(u.x, 685), u.y - 2405) < 140 || Math.hypot(wrapDX(u.x, 780), u.y - 2320) < 140 || Math.hypot(wrapDX(u.x, 995), u.y - 2405) < 140;
      const _isFrost = this.weatherMode === 'frost' || game.weatherMode === 'frost' || game.weatherMode === 3;
      const _targetTemp = (_inCombat || (u.bender === 'fire' && (u.swingAnim || 0) > 0)) ? 39.2 : (_nearHeat ? 37.6 : (_isFrost ? 35.5 : 37.0));
      u.bodyTemp += (_targetTemp - u.bodyTemp) * Math.min(1, dt * 0.35);
      const _baseHr = u._isSleeping ? 58 : (_inCombat ? 164 : (_isMoving ? 102 : 72));
      const _wisMod = Math.max(0.84, 1.0 - (((u.wisdom ?? 10) - 10) * 0.008));
      const _targetHr = Math.max(52, Math.min(168, _baseHr * _wisMod));
      u.heartRate += (_targetHr - u.heartRate) * Math.min(1, dt * 1.4);
      if (u.hydration == null) u.hydration = 92;
      const _isHauling = (u.carryAmount || 0) > 0;
      const _drainRate = ((u.bodyTemp || 37) > 38.2 || _isHauling) ? 1.8 : 0.55;
      u.hydration = Math.max(0, u.hydration - _drainRate * dt);
      if (u.hydration < 35) {
        const _nearWater = Math.abs(u.y - RIVER_Y) < 72 || (Array.isArray(this.elementalPatches) && this.elementalPatches.some(ep => ep && ep.type === 'water_puddle' && Math.hypot(wrapDX(u.x, ep.x), u.y - ep.y) < (ep.radius || 32) + 18));
        if (_nearWater) {
          u.hydration = 100;
          u._consequenceTag = '💧 Drank Fresh Water (+H₂O Osmosis!)';
          u._consequenceTimer = 2.6;
        } else {
          const _shoreY = u.y < RIVER_Y ? RIVER_Y - 64 : RIVER_Y + 64;
          u.y += Math.sign(_shoreY - u.y) * Math.min(Math.abs(_shoreY - u.y), 24 * dt);
          u._roleBadge = '💧 Thirsty → Seeking River Water';
        }

      }
      if (u.balance == null) u.balance = 100;
      const _knockSpd = Math.hypot(u.kx || 0, u.ky || 0);
      if (_knockSpd > 45) {
        u.balance = Math.max(0, u.balance - dt * 55);
        u._consequenceTag = '🦶 Skid Brace!';
        u._consequenceTimer = Math.max(u._consequenceTimer || 0, 1.2);
      } else {
        u.balance = Math.min(100, u.balance + 18 * dt);
      }

    }
    this._uiSyncAccum = (this._uiSyncAccum || 0) + dt;
    if (!this._uiSyncedOnce || this._uiSyncAccum >= 0.35) {
      this._uiSyncedOnce = true;
      this._uiSyncAccum = 0;
      this.syncOneRingBrandingAndUI(game);
      this.updateWorldCensusHUD(game);
    }
    game.globalTaxTimer = 99999;
    game.raidTimer = 99999;
    game.waveTimer = 99999;
    game.spawnTimer = 99999;
    game.enemySpawnTimer = 99999;
    if (Array.isArray(game.villagers)) {
      for (const v of game.villagers) if (v) v.econTimer = 99999;
    }
    if (this.diplomaticEnvoys.length === 0) this.spawnDiplomaticEnvoy(game, null, 'DIPLOMATIC TRADE EMBASSY');
    for (let i = this.diplomaticEnvoys.length - 1; i >= 0; i--) {
      const env = this.diplomaticEnvoys[i], destX = env.returning ? env.startX : env.targetX, dx = wrapDX(env.x, destX);
      if (Math.abs(dx) > 35) {
        env.vx = Math.sign(dx) * 65;
        env.x = wrapX(env.x + env.vx * dt, WORLD_W);
      } else if (!env.returning) {
        env.returning = true;
        env.statusLabel = `🕊️ Envoy Returning from ${env.aiName} (📜 Treaty Signed!)`;
      } else this.diplomaticEnvoys.splice(i, 1);
    }
    for (let i = this.treatyCeremonies.length - 1; i >= 0; i--) {
      this.treatyCeremonies[i].life -= dt;
      if (this.treatyCeremonies[i].life <= 0) this.treatyCeremonies.splice(i, 1);
    }
    for (let i = this.depositPopups.length - 1; i >= 0; i--) {
      this.depositPopups[i].life -= dt;
      if (this.depositPopups[i].life <= 0) this.depositPopups.splice(i, 1);
    }
    /* 1. Initialize Rare Bending (~8%), Professions, Weapons, Genders & Scarce Money */ if (Array.isArray(game.villagers)) {
      let benderCount = 0;
      const maxBenders = 2;
      for (let i = 0; i < game.villagers.length; i++) {
        const v = game.villagers[i];
        if (!v) continue;
        if (!v._societyInitialized) {
          v._societyInitialized = true;
          v.gender = v.isT101s ? 'male' : (i % 2 === 0 ? 'male' : 'female');
          if (v.isT101s) v.gender = 'male';
          const FEMALE_NAMES = ['Lyra', 'Elena', 'Seraphina', 'Mira', 'Freya', 'Nyssa', 'Isolde', 'Aethel'];
          const MALE_NAMES = ['t101s', 'Torak', 'Kael', 'Bram', 'Garrick', 'Doran', 'Theron', 'Alaric'];
          if (!v.isT101s) {
            const pool = v.gender === 'female' ? FEMALE_NAMES : MALE_NAMES;
            v.name = `${pool[i % pool.length]}-${i}`;
            v.baseName = v.name;
          }
          v.personalGold = v.personalGold ?? (i === 1 ? 72 : 4 + (i * 3) % 9);
          v.walletGold = v.personalGold;
          if (v.isT101s) {
            v.profession = 'sovereign';
            v.professionLabel = '👑 Sovereign';
            v.weaponType = 'sword';
          } else if (benderCount < maxBenders && (i === 1 || i === 4)) {
            benderCount++;
            v.bender = i === 1 ? 'fire' : 'air';
            v.subElement = i === 1 ? 'lightning' : 'flight';
            v.talent = 'bending_savant';
            v.profession = 'bender';
            v.professionLabel = `✨ Rare ${v.bender.toUpperCase()} Bender`;
          } else if (i === 2) {
            v.age = i === 2 ? 2.4 : 7.5;
            v.childScale = 0.36 + 0.62 * (v.age / 18);
            v.bender = 'fire';
            v.subElement = 'lightning';
            v.talent = 'bending_savant';
            v.profession = 'apprentice_bender';
            v.professionLabel = '🥋 Bending Apprentice';
          } else if (i === 5) {
            v.age = i === 2 ? 2.4 : 7.5;
            v.childScale = 0.36 + 0.62 * (v.age / 18);
            v.bender = null;
            v.talent = 'martial_prodigy';
            v.profession = 'apprentice_martial';
            v.weaponType = 'spear';
            v.weaponLabel = '🗡️ Spear';
            v.professionLabel = '🥋 Martial Apprentice (🗡️ Spear)';
          } else {
            v.bender = null;
            v.subElement = null;
            v.skySoar = false;
            const p = PROFESSIONS[i % PROFESSIONS.length];
            v.profession = p.id;
            v.professionLabel = p.label;
            if (p.id === 'soldier' || p.id === 'hunter' || i % 3 === 0) {
              v.talent = 'martial_prodigy';
              const w = WEAPON_ARSENAL[i % WEAPON_ARSENAL.length];
              v.weaponType = p.id === 'hunter' ? 'bow' : w.id;
              v.weaponLabel = p.id === 'hunter' ? '🏹 Bow' : w.label;
            }

          }
          if (i === 4) {
            v.weaponType = 'bow';
            v.weaponLabel = '🏹 Recurve Bow';
            v.isArcher = true;
            v.maxAmmo = 12;
            v.ammo = 4;
          }

        } else if (v.bender && !v.isT101s) {
          benderCount++;
          if (benderCount > maxBenders) {
            v.bender = null;
            v.subElement = null;
          }

        }
        if ((v.walletGold || 0) > 120 && !v.isT101s) {
          v.personalGold = 12;
          v.walletGold = 12;
        }

      }
      if (!game._initialFamilySeeded && game.villagers.length >= 6) {
        game._initialFamilySeeded = true;
        const w = game.villagers.find((u) => u && !u.isT101s && u.gender === 'female' && (u.age || 20) >= 18);
        const m = game.villagers.find((u) => u && !u.isT101s && u.gender === 'male' && (u.age || 20) >= 18);
        for (const u of game.villagers) {
          if (u && u.gender !== 'female') {
            u.isPregnant = false;
            u.pregnancyProgress = 0;
          }

        }
        if (w && m && w.gender === 'female') {
          w.isPregnant = true;
          w.pregnancyProgress = 0.58;
          m.isPregnant = false;
          m.pregnancyProgress = 0;
          w.familyHouse = 'House Kael';
          m.familyHouse = 'House Kael';
          m._consequenceTag = `💕 Expecting Child with ${w.name.split('-')[0]}`;
          m._consequenceTimer = 7.0;
        }
        if (Array.isArray(game.buildings)) {
          const huts = game.buildings.filter((b) => b && b.owner === 'player' && b.type === 'hut');
          if (huts[0]) huts[0]._householdName = 'House Kael';
          if (huts[1]) huts[1]._householdName = 'House Dax';
        }

      }

    }
    /* 2. Step Professions, Pregnancy, Love-Making (Success vs Failure), Scarce Trade & Construction */ if (Array.isArray(game.villagers) && Array.isArray(game.buildings)) {
      const unfinishedB = game.buildings.find((b) => b && b.owner === 'player' && (b.constructionProgress ?? 1) < 1.0);
      const marketB = game.buildings.find((b) => b && b.owner === 'player' && b.type === 'market');
      for (const u of game.villagers) {
        if (!u) continue;
        if (!Number.isFinite(u.x)) u.x = 780;
        if (!Number.isFinite(u.y)) u.y = 2320;
        if (!Number.isFinite(u.vx)) u.vx = 0;
        if (!Number.isFinite(u.vy)) u.vy = 0;
        if (!Number.isFinite(u.z)) u.z = 0;
        if (!Number.isFinite(u.vz)) u.vz = 0;
        if (u.gender !== 'female' || u.isT101s) {
          u.isPregnant = false;
          u.pregnancyProgress = 0;
          u.pregnant = false;
          u.reproTimer = 99999;
          if (u._consequenceTag && (u._consequenceTag.includes('Pregnant') || u._consequenceTag.includes('Gave Birth') || u._consequenceTag.includes('Conceived'))) {
            u._consequenceTag = null;
            u._consequenceTimer = 0;
          }

        }
        if ((u._consequenceTimer || 0) > 0) u._consequenceTimer = Math.max(0, u._consequenceTimer - dt);
        if ((u._loveCooldown || 0) > 0) u._loveCooldown = Math.max(0, u._loveCooldown - dt);
        if ((u._tradeCooldown || 0) > 0) u._tradeCooldown = Math.max(0, u._tradeCooldown - dt);
        if ((u._growthSpurtTimer || 0) > 0) u._growthSpurtTimer = Math.max(0, u._growthSpurtTimer - dt);
        this.stepKnowledgeWisdomAndGreatness(game, u, dt, false);
        if (this.stepProjectileAmmoAndResupply(game, u, dt, false)) continue;
        if (u._attackBuildingTarget && this.stepHumanAttackStructure(game, u, dt)) continue;
        if (u.isT101s) {
          u._stunTimer = 0;
          if ((u._directMoveTimer || 0) > 0 && typeof u._cmdTargetX === 'number') {
            u._directMoveTimer = Math.max(0, u._directMoveTimer - dt);
            const dx = wrapDX(u.x, u._cmdTargetX), dy = u._cmdTargetY - u.y, dist = Math.hypot(dx, dy);
            if (dist > 10) {
              const spd = u.lightningSpeed ? 260 : 98;
              u.vx = (dx / dist) * spd;
              u.vy = (dy / dist) * spd;
              u.x = wrapX(u.x + u.vx * dt, WORLD_W);
              u.y = Math.max(1350, Math.min(WORLD_H - 160, u.y + u.vy * dt));
              u.state = 'move';
              u.facing = dx >= 0 ? 1 : -1;
            } else {
              u._directMoveTimer = 0;
              u.vx = 0;
              u.vy = 0;
              u.state = 'idle';
            }

          } else if (u._forcedGatherType) {
            this.stepPhysicalHarvestAndStoreCycle(game, u, dt, false);
          }
          u._roleBadge = '👑 Sovereign t101s';
          continue;
        }
        if ((u.age ?? 20) < 18) {
          const prevFloor = Math.floor(u.age || 0);
          u.age = (u.age ?? 2) + dt * 0.22;
          u.childScale = Math.max(0.36, Math.min(0.98, 0.36 + 0.62 * (u.age / 18)));
          const newFloor = Math.floor(u.age);
          if (newFloor > prevFloor && u.age < 18) {
            u._growthSpurtTimer = 2.2;
            u._consequenceTag = `🌱 Growing Up! Now ${newFloor}y`;
            u._consequenceTimer = 3.0;
          }
          const pct = Math.min(99, Math.round((u.age / 18) * 100));
          if (u.age >= 18) {
            u.age = 18;
            u.childScale = 1.0;
            u.lifeStage = 'adult';
            u._growthSpurtTimer = 2.2;
            u._roleBadge = '🎉 Came of Age (18y Adult)!';
            u._consequenceTag = '🎉 Came of Age (18y Adult)!';
            u._consequenceTimer = 4.0;
          } else {
            u._roleBadge = u.age < 4 ? `👶 Crawling Infant (${u.age.toFixed(1)}y • ${Math.round((u.age/18)*100)}%)` : u.age < 11 ? `👧 Growing Child (${Math.floor(u.age)}y • ${Math.round((u.age/18)*100)}%)` : `🧒 Apprentice Youth (${Math.floor(u.age)}y • ${Math.round((u.age/18)*100)}%)`;
          }
          continue;
        }
        if (u.isPregnant && u.gender === 'female' && !u.isT101s) {
          u.pregnancyProgress = (u.pregnancyProgress || 0) + dt * 0.032;
          u._roleBadge = `🤰 Pregnant (${Math.min(99, Math.floor(u.pregnancyProgress * 100))}%) • ${u.professionLabel || 'Citizen'}`;
          if (u.pregnancyProgress >= 1.0) {
            u.isPregnant = false;
            u.pregnancyProgress = 0;
            u._loveCooldown = 35;
            const motherFirst = (u.name || 'Lyra').split('-')[0];
            const babyGender = Math.random() < 0.5 ? 'female' : 'male';
            const babyName = babyGender === 'female' ? `${motherFirst}Jr` : `${(u._fatherName || 'Kael')}Jr`;
            if (game.villagers.length < 120 && typeof game.createVillager === 'function') {
              const babyGender = Math.random() < 0.5 ? 'male' : 'female';
              const motherFirst = (u.name || 'Lyra').split('-')[0];
              const fatherFirst = u._fatherName || 'Kael';
              const baby = game.createVillager(u.x + 12, u.y + 8, `${babyGender === 'female' ? motherFirst : fatherFirst}Jr-${game.nextId}`);
              if (baby) {
                baby.age = 0.2;
                baby.childScale = 0.36 + 0.62 * (0.2 / 18);
                baby.lifeStage = 'child';
                baby.personalGold = 0;
                baby.walletGold = 0;
                baby.gender = babyGender;
                baby.isPregnant = false;
                baby.pregnancyProgress = 0;
                baby.bender = Math.random() < 0.08 ? 'water' : null;
                baby._societyInitialized = true;
                game.villagers.push(baby);
              }

            }
            u._consequenceTag = '👶 Gave Birth to Newborn Child!';
            try {
              this.logChronicleEvent(`👶 ${motherFirst} gave birth to a newborn in Aethelgard!`);
            } catch (e) {

            }
            u._consequenceTimer = 6.0;
          }
          continue;
        }
        if (u.gender === 'male' && (u._loveCooldown || 0) <= 0 && !u.isT101s) {
          const partner = game.villagers.find((w) => w && w !== u && w.gender === 'female' && (w.age ?? 20) >= 18 && !w.isPregnant && (w._loveCooldown || 0) <= 0 && Math.hypot(wrapDX(u.x, w.x), u.y - w.y) < 34);
          if (partner) {
            u._loveCooldown = 28;
            partner._loveCooldown = 28;
            if (Math.random() < 0.42 && partner.gender === 'female') {
              partner.isPregnant = true;
              partner.pregnancyProgress = 0.05;
              partner._fatherName = u.name ? u.name.split('-')[0] : 'Kael';
              u.isPregnant = false;
              u.pregnancyProgress = 0;
              u._consequenceTag = '❤️ Expecting Father';
              partner._consequenceTag = '🤰 Pregnant';
            } else {
              u._consequenceTag = '💔 Made Love (No Pregnancy)';
              partner._consequenceTag = '💭 Made Love (Not Pregnant)';
            }
            u._consequenceTimer = 4.5;
            partner._consequenceTimer = 4.5;
          }

        }
        if (u.profession === 'builder' && unfinishedB) {
          const dxB = wrapDX(u.x, unfinishedB.x), dyB = unfinishedB.y - u.y;
          if (Math.hypot(dxB, dyB) > (unfinishedB.radius || 32) + 18) {
            u.x = wrapX(u.x + Math.sign(dxB) * 38 * dt, WORLD_W);
            u.y += Math.sign(dyB) * 26 * dt;
            u.state = 'move';
          } else {
            u.state = 'build';
            unfinishedB.constructionProgress = Math.min(1.0, (unfinishedB.constructionProgress || 0) + dt * 0.045);
          }
          u._roleBadge = `🔨 Builder (${Math.round((unfinishedB.constructionProgress || 0) * 100)}%)`;
        } else if (u.profession === 'fisherman') {
          if (Math.abs(u.y - (RIVER_Y + 34)) > 18) u.y += Math.sign(RIVER_Y + 34 - u.y) * 28 * dt;
          u._roleBadge = `🎣 Fisherman • ${u.walletGold || 0}🪙`;
        } else {
          u._gatherTimer = (u._gatherTimer || 0) + dt;
          if ((u._carriedGoods || 0) < 3) {
            if (u._gatherTimer >= 1.6) {
              u._gatherTimer = 0;
              u._carriedGoods = (u._carriedGoods || 0) + 1;
            }
            u._roleBadge = `🪵 ${u._carriedGoods || 0}/3 • ${Math.floor(u.walletGold ?? u.personalGold ?? 0)}🪙`;
          } else if (marketB) {
            const dxM = wrapDX(u.x, marketB.x), dyM = marketB.y - u.y;
            if (Math.hypot(dxM, dyM) >= 95) {
              u.x = wrapX(u.x + Math.sign(dxM) * 38 * dt, WORLD_W);
              u.y += Math.sign(dyM) * 26 * dt;
              u.state = 'move';
              u._roleBadge = `🪵 3/3 → Market`;
            } else if ((u._tradeCooldown || 0) <= 0) {
              u._tradeCooldown = 4.0;
              u._carriedGoods = 0;
              const curG = (u.walletGold ?? u.personalGold ?? 0) + 7;
              u.walletGold = curG;
              u.personalGold = curG;
              u._consequenceTag = `🤝 Traded Goods (+7🪙 • Saved ${Math.floor(curG)}/85🪙)`;
              u._consequenceTimer = 3.2;
              u._roleBadge = `⚖️ Saved ${Math.floor(curG)}/85🪙`;
            }

          }
          const curGold = u.walletGold ?? u.personalGold ?? 0;
          if (curGold >= 85 && !unfinishedB) {
            const reqGold = 85;
            u.walletGold = Math.max(0, curGold - reqGold);
            u.personalGold = u.walletGold;
            const BUILD_SEQ = [{
              type: 'sawmill', name: 'Sawmill', icon: '🪚'
            }, {
              type: 'kitchen', name: 'Kitchen', icon: '🍲'
            }, {
              type: 'quarry', name: 'Quarry', icon: '⛏️'
            }, {
              type: 'forge', name: 'Forge', icon: '⚒️'
            }, {
              type: 'barracks', name: 'Barracks', icon: '⚔️'
            }, {
              type: 'shrine', name: 'Shrine', icon: '⛩️'
            }, {
              type: 'hut', name: 'Hut', icon: '🏠'
            }];
            const pCount = game.buildings.filter((b) => b && b.owner === 'player').length;
            const spec = BUILD_SEQ[Math.max(0, pCount - 3) % BUILD_SEQ.length];
            const tc = game.buildings.find((b) => b && b.owner === 'player' && b.type === 'town_center') || {
              x: 780, y: 2320
            };
            const cols = [-270, -135, 0, 135, 270, 405], rows = [-115, 0, 115, 230];
            let spot = null;
            for (const dy of rows) {
              for (const dx of cols) {
                if (dx === 0 && dy === 0) continue;
                const cx = wrapX(tc.x + dx, WORLD_W), cy = Math.max(2165, Math.min(2680, tc.y + dy));
                if (!game.buildings.some((o) => o && Math.hypot(wrapDX(cx, o.x), cy - o.y) < 105)) {
                  spot = { x: cx, y: cy };
                  break;
                }

              }
              if (spot) break;
            }
            if (spot) {
              const ownerFirst = String(u.name || 'Citizen').split(/[\s-]/)[0];
              game.buildings.push({
                id: game.nextId++, owner: 'player', type: spec.type, name: `${ownerFirst}'s ${spec.name}`, icon: spec.icon, x: spot.x, y: spot.y, hp: 450, maxHp: 450, radius: 32, constructionProgress: 0.05, _authorized: true, _gridAligned: true, privateOwnerId: u.id, privateOwnerName: u.name.split('-')[0]
              });
              u._consequenceTag = `🏗️ ${ownerFirst} started ${spec.name} (-85🪙)`;
              u._consequenceTimer = 4.0;
            }

          }

        }
        if (typeof u.hunger !== 'number' || !Number.isFinite(u.hunger)) {
          u.hunger = u.id % 3 === 0 ? 68 : 24;
          if (u.id % 5 === 0 && (u.age ?? 20) >= 20) u.age = 58;
        }
        if (typeof u.energy !== 'number' || !Number.isFinite(u.energy)) {
          u.energy = u.id % 4 === 0 ? 24 : 82;
        }
        if (typeof u.morale !== 'number' || !Number.isFinite(u.morale)) {
          u.morale = 88;
        }
        u.hunger = Math.min(100, u.hunger + dt * 1.4);
        u.energy = Math.max(0, u.energy - dt * 1.1);
        u._isSleeping = false;
        if ((u.age ?? 20) >= 55) {
          u.professionLabel = `🧓 Elder ${(u.name || 'Sage').split('-')[0]}`;
          if ((u.age ?? 58) >= (u.maxAge || 78)) this.passDownFamilyInheritance(game, u);
        }
        const homeHut = game.buildings.find((b) => b && b.owner === 'player' && b.type === 'hut') || game.buildings[0];
        if (u.energy <= 20 && homeHut) {
          const dxH = wrapDX(u.x, homeHut.x), dyH = homeHut.y - u.y;
          const sleepReach = (homeHut.radius || 28) + (u.radius || 10) + 14;
          if (Math.hypot(dxH, dyH) > sleepReach) {
            u.x = wrapX(u.x + Math.sign(dxH) * 34 * dt, WORLD_W);
            u.y += Math.sign(dyH) * 24 * dt;
            u.state = 'move';
            u._roleBadge = `🥱 Tired (${Math.round(u.energy)}% Energy) → Walking Home to Sleep`;
          } else {
            u.vx = 0;
            u.vy = 0;
            u.state = 'idle';
            u._isSleeping = true;
            u.energy = Math.min(100, u.energy + dt * 18);
            u._roleBadge = `💤 Sleeping in ${homeHut._householdName || 'Family Hut'} (Energy ${Math.round(u.energy)}%)`;
          }
          continue;
        }
        const foodStore = game.buildings.find((b) => b && b.owner === 'player' && (b.type === 'kitchen' || b.type === 'market' || b.type === 'town_center')) || game.buildings[0];
        if (u.hunger >= 72 && foodStore) {
          const dxF = wrapDX(u.x, foodStore.x), dyF = foodStore.y - u.y;
          const eatReach = (foodStore.radius || 34) + (u.radius || 10) + 14;
          if (Math.hypot(dxF, dyF) > eatReach) {
            u.x = wrapX(u.x + Math.sign(dxF) * 40 * dt, WORLD_W);
            u.y += Math.sign(dyF) * 28 * dt;
            u.state = 'move';
            u._roleBadge = `🍖 Hungry (${Math.round(u.hunger)}%) → Seeking Meal at ${foodStore.name}`;
          } else if ((u.walletGold || 0) >= 1) {
            u.walletGold -= 1;
            u.hunger = 0;
            u.energy = Math.min(100, u.energy + 25);
            u._consequenceTag = `🍲 Ate Cooked Meal at ${foodStore.name} (-1🪙 • +HP & Morale!)`;
            u._consequenceTimer = 3.2;
          } else {
            u.hunger = 15;
            u._consequenceTag = '⚖️ Guard Deterred Pilfering & Issued Emergency Ration!';
            u._consequenceTimer = 3.8;
          }
          continue;
        }
        if (!u.isT101s) this.stepPhysicalHarvestAndStoreCycle(game, u, dt, false);
      }
      for (const b of game.buildings) {
        if (b && (b.constructionProgress ?? 1) < 1.0) b.constructionProgress = Math.min(1.0, b.constructionProgress + dt * 0.018);
      }

    }
    /* 3. Rival Homelands, Rare Enemy Bending (~8%), Weapons & Childhood Lifecycle */ if (Array.isArray(game.aiPlayers) && Array.isArray(game.buildings) && Array.isArray(game.enemies)) {
      if (!game._rivalHomelandsSeeded) {
        game._rivalHomelandsSeeded = true;
        for (const ai of game.aiPlayers) {
          if (!ai) continue;
          ai.y = 2320;
          if (!game.buildings.some((b) => b && b.owner === ai.id && b.type === 'hut')) {
            game.buildings.push( {
              id: game.nextId++, type: 'hut', name: `${ai.tribe} Nursery`, icon: '🛖', x: wrapX(ai.x - 135, WORLD_W), y: 2320, hp: 650, maxHp: 650, radius: 28, owner: ai.id, customColor: ai.color, constructionProgress: 1.0, _authorized: true, _gridAligned: true
            }, {
              id: game.nextId++, type: 'barracks', name: `${ai.tribe} Barracks`, icon: '⚔️', x: wrapX(ai.x + 135, WORLD_W), y: 2320, hp: 980, maxHp: 980, radius: 36, owner: ai.id, customColor: ai.color, constructionProgress: 0.45, _authorized: true, _gridAligned: true
            } );
          }

        }

      }
      if (!game._vanguardRelocatedToHomeland && game.aiPlayers.length > 0) {
        game._vanguardRelocatedToHomeland = true;
        for (let i = 0; i < game.enemies.length; i++) {
          const e = game.enemies[i];
          if (!e || e.isBoss) continue;
          const ai = game.aiPlayers.find((a) => a.id === e.aiOwnerId) || game.aiPlayers[i % game.aiPlayers.length];
          if (ai && Math.abs(wrapDX(780, e.x)) < 700) {
            e.x = wrapX(ai.x + ((i % 4) - 1.5) * 42, WORLD_W);
            e.y = 2320 + ((i % 3) - 1) * 34;
            e.age = i % 2 === 0 ? 6 : 14;
            e.childScale = 0.5 + 0.5 * (e.age / 18);
          }

        }

      }
      for (let i = 0; i < game.enemies.length; i++) {
        const e = game.enemies[i];
        if (!e || e.isBoss) continue;
        if (e._attackBuildingTarget && this.stepHumanAttackStructure(game, e, dt)) continue;
        if (!e._lifecycleInitialized) {
          e._lifecycleInitialized = true;
          e.gender = i % 2 === 0 ? 'male' : 'female';
          if ((e.id || i) % 11 !== 0) e.bender = null;
          const w = WEAPON_ARSENAL[(e.id || i) % WEAPON_ARSENAL.length];
          e.weaponType = w.id;
          e.weaponLabel = w.label;
          if (!e.ringCrusader && e.age >= 18 && i > 12) e.age = 4 + (i % 7);
        }
        e.age = (e.age ?? 8) + dt * 0.12;
        if (e.age < 18) {
          e.childScale = Math.max(0.48, Math.min(0.95, 0.48 + 0.52 * (e.age / 18)));
          e.lifeStage = e.age < 12 ? 'child' : 'youth';
          const homeAI = game.aiPlayers.find((a) => a.id === e.aiOwnerId);
          if (homeAI && Math.hypot(wrapDX(e.x, homeAI.x), 2320 - e.y) > 150) {
            e.x = wrapX(e.x + Math.sign(wrapDX(e.x, homeAI.x)) * 32 * dt, WORLD_W);
            e.y += Math.sign(2320 - e.y) * 20 * dt;
          }
          e._motiveBadge = e.age < 12 ? `👶 Clan Child (${Math.floor(e.age)}y)` : `🧒 Training Youth (${Math.floor(e.age)}y • ${e.weaponLabel})`;
        } else {
          e.childScale = 1.0;
          if (this.stepProjectileAmmoAndResupply(game, e, dt, true)) {
            e._motiveBadge = e._roleBadge || '🏹 Resupplying Arrows';
            continue;
          }
          e.lifeStage = 'adult';
          if (!e.warMotive) {
            const spec = WAR_MOTIVES[(e.id || 0) % WAR_MOTIVES.length];
            e.warMotive = spec.reason;
            e.motiveTargetTypes = spec.targetTypes;
          }
          e._motiveBadge = `${e.warMotive} (${e.bender ? '✨ ' + e.bender.toUpperCase() : e.weaponLabel})`;
        }
        if (e._isTrialChallenger && e._trialTarget && (e._trialTarget.hp ?? 100) > 0) {
          const tgt = e._trialTarget;
          const dxT = wrapDX(e.x, tgt.x);
          const dyT = tgt.y - e.y;
          const dT = Math.max(1, Math.hypot(dxT, dyT));
          e.facing = dxT >= 0 ? 1 : -1;
          if (dT > 34) {
            e.vx = (dxT / dT) * 52;
            e.vy = (dyT / dT) * 38;
            e.x = wrapX(e.x + e.vx * dt, WORLD_W);
            e.y += e.vy * dt;
            e.state = 'move';
          } else {
            e.vx = 0;
            e.vy = 0;
            e.state = 'attack';
            e.swingAnim = Math.max(e.swingAnim || 0, 0.35);
          }
          e._motiveBadge = `⚔️ 1-vs-10 Challenger (${Math.ceil(e.hp || 0)} HP)`;
          continue;
        }
        this.stepPhysicalHarvestAndStoreCycle(game, e, dt, true);
      }

    }
    if (this.packMuleCaravans.length === 0) {
      this.packMuleCaravans.push({
        id: 1, x: 780, y: 2375, minX: 640, maxX: 1180, vx: 36, statusLabel: '🐪 Pack-Mule Caravan (Silk & Iron • +5🪙)'
      }, {
        id: 2, x: 960, y: 2320, minX: 640, maxX: 1320, vx: -34, statusLabel: '🐪 Pack-Mule Caravan (Grain & Gold • +5🪙)'
      });
    }
    for (const c of this.packMuleCaravans) {
      c.x += c.vx * dt;
      if (c.x <= c.minX) {
        c.x = c.minX;
        c.vx = Math.abs(c.vx);
      } else if (c.x >= c.maxX) {
        c.x = c.maxX;
        c.vx = -Math.abs(c.vx);
      }

    }
    if (this.merchantShips.length === 0) {
      this.merchantShips.push({
        id: 101, x: 760, y: RIVER_Y, minX: 480, maxX: 1360, vx: 42, statusLabel: '⛵ Merchant Dhow (Spice & Gold • +8🪙)'
      }, {
        id: 102, x: 1040, y: RIVER_Y, minX: 480, maxX: 1420, vx: -38, statusLabel: '⛵ Merchant Dhow (Timber & Ore • +8🪙)'
      });
    }
    for (const m of this.merchantShips) {
      m.x += m.vx * dt;
      if (m.x <= m.minX) {
        m.x = m.minX;
        m.vx = Math.abs(m.vx);
      } else if (m.x >= m.maxX) {
        m.x = m.maxX;
        m.vx = -Math.abs(m.vx);
      }

    }
    if (Array.isArray(game.villagers)) {
      const canTrainAtDojo = (u) => (
        u &&
        !u._isSleeping &&
        !u.targetEntity &&
        (u.directOrderTimer || 0) <= 0 &&
        (u._directMoveTimer || 0) <= 0 &&
        (u.hunger ?? 0) < 72 &&
        (u.energy ?? 80) > 20 &&
        Math.hypot(u.kx || 0, u.ky || 0) < 12
      );
      const bMaster = game.villagers.find((v) => v && !v.isT101s && v.bender && v.profession !== 'apprentice_bender' && (v.age ?? 20) >= 18);
      const bApp = game.villagers.find((v) => v && v.profession === 'apprentice_bender');
      if (canTrainAtDojo(bMaster) && canTrainAtDojo(bApp)) {
        const kata = Math.sin((game.time || 0) * 3.5) * 6;
        bMaster.x = 780 - 16;
        bMaster.y = 2250 + kata * 0.3;
        bApp.x = 780 + 16;
        bApp.y = 2250 - kata * 0.3;
        bApp._roleBadge = `🥋 Dojo Apprentice (${(bApp.bender || 'fire').toUpperCase()} • Master ${bMaster.name.split('-')[0]})`;
      }
      const mMaster = game.villagers.find((v) => v && !v.bender && v.talent === 'martial_prodigy' && v.profession !== 'apprentice_martial' && (v.age ?? 20) >= 18);
      const mApp = game.villagers.find((v) => v && v.profession === 'apprentice_martial');
      if (canTrainAtDojo(mMaster) && canTrainAtDojo(mApp)) {
        const kata = Math.cos((game.time || 0) * 4.0) * 6;
        mMaster.x = 995 - 16;
        mMaster.y = 2395 + kata * 0.3;
        mApp.x = 995 + 16;
        mApp.y = 2395 - kata * 0.3;
        mApp._roleBadge = `🥋 Martial Apprentice (${mApp.weaponLabel || '🗡️ Spear'} • Master ${mMaster.name.split('-')[0]})`;
      }
      for (const u of game.villagers) {
        if (u && u.familyHouse && u._roleBadge && !u._roleBadge.includes('💍')) {
          u._roleBadge += ` • 💍 ${u.familyHouse}`;
        }

      }

    }

  }

}

