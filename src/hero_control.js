/**
 * Playable 3rd-Person Action-RPG Mode ("Possess Hero t101s") & Native Gamepad Controller.
 *
 * Lets the player drop straight behind Hero t101s's shoulder in Three.js 3D (or 2.5D):
 *   - WASD / Left Stick: direct movement relative to camera yaw
 *   - Left-Click / Gamepad A·X: 3-hit melee combo cleave with glowing trails & recoil
 *   - Space / Gamepad B: invincible dodge roll with golden afterimages
 *   - Right-Click / Gamepad LB: directional block / slow-mo Sword-Clash parry
 *   - Q/E / Right Stick: free camera orbit around Hero t101s
 */

import { WORLD_H, wrapX, wrapDX } from './constants.js';

export class HeroDirectController {
  constructor() {
    this.active = false;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.attackCd = 0;
    this.dodgeCd = 0;
    this.blockCd = 0;
    this._prevPadButtons = {};
  }

  getHero(game) {
    if (!game || !Array.isArray(game.villagers)) return null;
    return (
      game.villagers.find((v) => v && v.isT101s && (v.hp ?? 0) > 0) ||
      game.villagers.find((v) => v && v.hasOneRing && (v.hp ?? 0) > 0) ||
      game.villagers[0] ||
      null
    );
  }

  toggle(game) {
    this.active = !this.active;
    const hero = this.getHero(game);
    if (this.active && hero && game) {
      game.selectedIds = [hero.id];
      if (game.cam) {
        game.cam.followSelected = true;
        game.cam.targetX = hero.x;
        game.cam.targetY = hero.y;
        game.cam.targetZoom = Math.max(1.85, game.cam.targetZoom || 1.04);
      }
      if (game.mode3D && game._renderer3d) {
        game._renderer3d.duelPreset = true;
        game._renderer3d.targetPitch = 0.28;
      }
      game.showBanner?.('👑', '3RD-PERSON HERO CONTROL ON! WASD: Run • Space: Dodge Roll • Click: 3-Hit Combo • R-Click: Clash Parry • J: Exit');
    } else if (game) {
      if (game.mode3D && game._renderer3d) {
        game._renderer3d.duelPreset = false;
        game._renderer3d.targetPitch = 0.88;
      }
      game.showBanner?.('🗺️', 'Returned to Strategic RTS Command View');
    }
    this.syncHUD();
    return this.active;
  }

  performDirectAttack(game) {
    const hero = this.getHero(game);
    if (!hero || this.attackCd > 0) return false;
    const pe = game._physicsEngine;
    const step = this.comboStep;
    this.comboStep = (this.comboStep + 1) % 3;
    this.comboResetTimer = 1.15;
    this.attackCd = hero.lightningSpeed ? 0.22 : 0.34;
    hero.swingAnim = 0.46;
    hero.comboStep = step;
    hero._attackWindup = 0.08;

    const range = step === 2 ? 120 : 88;
    const isHeavy = step === 2;
    const skillAtkBonus = game._rpgForge?.getHeroAttackMultiplier?.() || 1.0;
    const baseDmg = Math.round(((hero.attack || 42) * (isHeavy ? 1.65 : 1.0)) * skillAtkBonus);

    if (isHeavy) {
      pe?.spawnAfterimage?.(hero, '#facc15');
      pe?.addDirectionalShake?.(7.5, hero.facing || 1, 0, 0.036);
    }

    let hitCount = 0;
    const foes = game.enemies || [];
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i];
      if (!f || (f.hp ?? 0) <= 0 || f.invincible) continue;
      const dx = wrapDX(hero.x, f.x);
      const dy = f.y - hero.y;
      const d = Math.hypot(dx, dy);
      if (d <= range) {
        hitCount++;
        // Check simultaneous melee Sword-Clash Parry!
        if ((f.swingAnim || 0) > 0.08 && !(f._clashCd > 0)) {
          f._clashCd = 1.4;
          pe?.triggerSwordClash?.(game, hero, f);
          continue;
        }
        f.hp = Math.max(0, f.hp - baseDmg);
        f.hitFlash = 0.20;
        const kb = isHeavy ? 270 : 155;
        game.applyKnockback?.(f, hero.x, hero.y, kb);
        game._renderer3d?.spawnDamagePopup3D?.(f.x, f.y, `-${baseDmg}${isHeavy ? ' 💥' : ''}`, isHeavy ? '#facc15' : '#fda4af');
        if (f.hp <= 0) {
          game.recordUnitKill?.(hero, f, `Slain by ${hero.name} in Direct Combat`, true);
        }
      }
    }

    // Visual slash crescent even when swinging in open air
    if (Array.isArray(game.slashRibbons)) {
      const ang = hero.facing >= 0 ? 0 : Math.PI;
      game.slashRibbons.push({
        x: wrapX(hero.x + Math.cos(ang) * 20),
        y: hero.y - 12,
        facing: hero.facing || 1,
        angle: ang,
        radius: isHeavy ? 34 : 24,
        width: isHeavy ? 9.5 : 6.0,
        comboStep: step,
        isHeavy,
        color: isHeavy ? '#f43f5e' : '#facc15',
        life: 0.26,
        maxLife: 0.26,
      });
    }
    game.sfx?.play?.(isHeavy ? 'ring' : 'sword');
    return hitCount > 0 || true;
  }

  performDirectDodge(game) {
    const hero = this.getHero(game);
    if (!hero || this.dodgeCd > 0) return false;
    this.dodgeCd = 0.65;
    hero.dodgeAnim = 0.36;
    hero._iframeTimer = 0.38;
    const pe = game._physicsEngine;
    const dirX = Math.abs(hero.vx || 0) > 10 ? Math.sign(hero.vx) : (hero.facing || 1);
    const dirY = Math.abs(hero.vy || 0) > 10 ? Math.sign(hero.vy) * 0.6 : 0;
    const len = Math.hypot(dirX, dirY) || 1;
    for (let g = 0; g < 3; g++) {
      pe?.spawnAfterimage?.(
        { ...hero, x: wrapX(hero.x + (dirX / len) * g * 18), y: hero.y + (dirY / len) * g * 12 },
        '#facc15'
      );
    }
    hero.kx = (hero.kx || 0) + (dirX / len) * 240;
    hero.ky = (hero.ky || 0) + (dirY / len) * 180;
    hero.vz = Math.max(hero.vz || 0, 120);
    pe?.spawnLandingDust?.(hero.x, hero.y, 1.1);
    game.sfx?.play?.('blink');
    return true;
  }

  performDirectBlock(game) {
    const hero = this.getHero(game);
    if (!hero || this.blockCd > 0) return false;
    this.blockCd = 0.55;
    hero.blockAnim = 0.45;
    const pe = game._physicsEngine;
    // Active Parry Check: if an enemy is mid-swing nearby, trigger instant slow-mo Sword-Clash!
    const foes = game.enemies || [];
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i];
      if (!f || (f.hp ?? 0) <= 0) continue;
      const dist = Math.hypot(wrapDX(hero.x, f.x), f.y - hero.y);
      if (dist <= 95 && ((f.swingAnim || 0) > 0.04 || f.state === 'attack')) {
        pe?.triggerSwordClash?.(game, hero, f);
        if (game._rpgForge?.hasSkill?.('immortal_parry')) {
          hero.hp = Math.min(hero.maxHp || 980, (hero.hp || 500) + 80);
          game.spawnFloatText?.(hero.x, hero.y - 44, '🛡️ IMMORTAL PARRY +80 HP!', '#4ade80');
        }
        return true;
      }
    }
    game.sfx?.play?.('parry');
    return true;
  }

  step(game, dt) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    if (this.attackCd > 0) this.attackCd = Math.max(0, this.attackCd - safeDt);
    if (this.dodgeCd > 0) this.dodgeCd = Math.max(0, this.dodgeCd - safeDt);
    if (this.blockCd > 0) this.blockCd = Math.max(0, this.blockCd - safeDt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= safeDt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    if (!this.active || !game) return;
    const hero = this.getHero(game);
    if (!hero) return;
    if ((hero._iframeTimer || 0) > 0) hero._iframeTimer = Math.max(0, hero._iframeTimer - safeDt);

    // 1. Read Keyboard WASD + Optional Gamepad Sticks
    let inX = 0;
    let inY = 0;
    const kd = game.keysDown;
    if (kd && typeof kd.has === 'function') {
      if (kd.has('a') || kd.has('arrowleft')) inX -= 1;
      if (kd.has('d') || kd.has('arrowright')) inX += 1;
      if (kd.has('w') || kd.has('arrowup')) inY -= 1;
      if (kd.has('s') || kd.has('arrowdown')) inY += 1;
    }

    // Native W3C Gamepad API Support (Xbox / PlayStation controllers)
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      try {
        const pads = navigator.getGamepads();
        const pad = pads && (pads[0] || pads[1]);
        if (pad) {
          const lx = Math.abs(pad.axes[0] || 0) > 0.18 ? pad.axes[0] : 0;
          const ly = Math.abs(pad.axes[1] || 0) > 0.18 ? pad.axes[1] : 0;
          inX += lx;
          inY += ly;
          // Right stick orbits 3D camera
          const rx = Math.abs(pad.axes[2] || 0) > 0.18 ? pad.axes[2] : 0;
          const ry = Math.abs(pad.axes[3] || 0) > 0.18 ? pad.axes[3] : 0;
          if (game.mode3D && game._renderer3d) {
            game._renderer3d.targetYaw -= rx * 0.045;
            game._renderer3d.targetPitch = Math.max(0.22, Math.min(1.25, game._renderer3d.targetPitch + ry * 0.03));
          }
          const btnDown = (idx) => {
            const pressed = Boolean(pad.buttons?.[idx]?.pressed);
            const was = Boolean(this._prevPadButtons[idx]);
            this._prevPadButtons[idx] = pressed;
            return pressed && !was;
          };
          if (btnDown(0) || btnDown(2)) this.performDirectAttack(game);
          if (btnDown(1)) this.performDirectDodge(game);
          if (btnDown(4)) this.performDirectBlock(game);
          if (btnDown(3)) game.castHeroAbility?.('blink');
          if (btnDown(5)) game.castHeroAbility?.('dominion');
        }
      } catch (_e) {}
    }

    // Transform input vector into current 3D camera yaw basis when in 3D mode
    const mag = Math.hypot(inX, inY);
    if (mag > 0.05) {
      const nx = inX / Math.max(1, mag);
      const ny = inY / Math.max(1, mag);
      let wx = nx;
      let wy = ny;
      if (game.mode3D && game._renderer3d) {
        const yaw = game._renderer3d.yaw || 0;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        wx = nx * cosY + ny * sinY;
        wy = -nx * sinY + ny * cosY;
      }
      const speedMult = (hero.lightningSpeed ? 1.55 : 1.0) * (hero.mountType ? 1.32 : 1.0) * (game._rpgForge?.getHeroSpeedMultiplier?.() || 1.0);
      const moveSpd = 195 * speedMult;
      hero.vx = wx * moveSpd;
      hero.vy = wy * moveSpd;
      hero.x = wrapX(hero.x + hero.vx * safeDt);
      hero.y = Math.max(1340, Math.min(WORLD_H - 180, hero.y + hero.vy * safeDt));
      if (Math.abs(wx) > 0.1) hero.facing = wx >= 0 ? 1 : -1;
      hero.targetX = hero.x;
      hero.targetY = hero.y;
      hero.targetEntity = null;
      hero.directOrderTimer = 1.0;
    } else {
      hero.vx = (hero.vx || 0) * 0.72;
      hero.vy = (hero.vy || 0) * 0.72;
    }

    // Keep camera locked smoothly behind Hero t101s
    if (game.cam) {
      game.cam.targetX = hero.x;
      game.cam.targetY = hero.y;
    }
  }

  syncHUD() {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('possessHeroBtnText');
    if (el) el.textContent = this.active ? 'Possess: ON' : 'Possess Hero';
  }
}
