import {
  WORLD_W,
  WORLD_H,
  RIVER_Y,
  getTerrainSlopeAt,
  wrapX,
  wrapDX,
} from './constants.js';
import { drawIsometricRockMonolith } from './sprites.js';

export class SovereignPhysicsEngine {
  constructor() {
    this.gravity = 580;
    this.restitution = 0.34;
    this.camShakeX = 0;
    this.camShakeY = 0;
    this.camShakeIntensity = 0;
    this.dustRings = [];
      this.seismicWaves = [];
      this.rockDebris = [];
    this.stoneSpires = [];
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
    this.camShakeIntensity = Math.min(18, this.camShakeIntensity + amount);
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
    this.camShakeIntensity = Math.max(this.camShakeIntensity || 0, 5.5);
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
    
    if (this.camShakeIntensity > 0.1) {
      this.camShakeIntensity *= Math.exp(-clampedDt * 12);
      const angle = Math.random() * Math.PI * 2;
      this.camShakeX = Math.cos(angle) * this.camShakeIntensity;
      this.camShakeY = Math.sin(angle) * this.camShakeIntensity;
    } else {
      this.camShakeIntensity = 0;
      this.camShakeX = 0;
      this.camShakeY = 0;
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
        u.swingAnim = 0.42 * (u._firePowerScale || 1); }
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
        const muSurface = u._inRiverWater ? 0.55 : (footpaths && footpaths.getWearAt(u.x, u.y) >= 0.45) ? 0.48 : 0.35;
        for (let st = 0; st < subSteps; st++) {
          if ((u.z || 0) <= 0.5) {
            const surfDecay = Math.exp(-muSurface * 8 * subDt);
            if (typeof u.kx === 'number') u.kx *= surfDecay;
            if (typeof u.ky === 'number') u.ky *= surfDecay;
          }
          if (u.z > 0 || u.vz !== 0) {
            u.vz -= gAccel * subDt;
            u.vz *= Math.exp(-0.22 * subDt);
            u.z += u.vz * subDt;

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

      // Lightweight 4-node Verlet Cloak physics for Ring-Bearer & Elemental Benders
      if (u.hasOneRing || u.bender) {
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
        const wVx = (game.windVx || 12) * 0.55 - (u.facing || 1) * 14;
        const wVy = (game.windVy || 4) * 0.35;
        for (let ci = 1; ci < cn.length; ci++) {
          const n = cn[ci];
          const dvx = (n.x - n.ox) * 0.84;
          const dvy = (n.y - n.oy) * 0.84;
          n.ox = n.x;
          n.oy = n.y;
          n.x += dvx + wVx * clampedDt;
          n.y += dvy + wVy * clampedDt;
        }
        const segLen = 5.5;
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
        if (u.bender === 'water' || u.waterBendingSurf) {
          u.x = wrapX(u.x + (u.vx || 0) * 0.25 * clampedDt, WORLD_W);
        } else {
          const riverPush = inActualRiver ? 26 * clampedDt : 0;
          u.x = wrapX(u.x + riverPush - (u.vx || 0) * 0.22 * clampedDt, WORLD_W);
          u.y = Math.max(1320, Math.min(WORLD_H - 160, u.y - (u.vy || 0) * 0.22 * clampedDt));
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
            if (((u._knockdownTimer || 0) > 0 || Math.hypot(u.kx || 0, u.ky || 0) > 95) && !other.invincible && (other.hp ?? 100) > 0 && !(other._dominoCd > 0)) {
              other._dominoCd = 0.65;
              other._knockdownTimer = Math.max(other._knockdownTimer || 0, 1.15);
              other.hp = Math.max(0, (other.hp ?? 100) - 14);
              other._consequenceTag = '🎳 Domino Momentum Transfer (-14 HP)!';
              other._consequenceTimer = Math.max(other._consequenceTimer || 0, 2.2);
            }
          }
        }
      }
    }
  }

  drawPhysicsVFX(ctx, game, invTilt = 1) {
    if (this.dustRings.length === 0 && this.seismicWaves.length === 0 && this.rockDebris.length === 0 && this.stoneSpires.length === 0) return;
    const viewHalfW = (game.canvas.width * 0.65) / game.cam.zoom;

    ctx.save();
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
    ctx.restore();
  }
}

/* ============================================================================
 * 3. SOVEREIGN POWERS & COMBAT VFX OVERLAY (`renderCombatAndArrowVFX` Upgrade)
 * ========================================================================== */

