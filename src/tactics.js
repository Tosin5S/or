/**
 * Tactical RTS Formations, Unit Stances, Control Groups & Hero t101s Ability Bar.
 *
 * Pure ES module with zero external dependencies — works seamlessly in both
 * 2.5D HD-2D Canvas mode and 3D Three.js WebGL mode.
 */

import { WORLD_H, wrapX, wrapDX } from './constants.js';

export const FORMATIONS = {
  phalanx: {
    id: 'phalanx',
    label: 'Phalanx Wall',
    icon: '🛡️',
    desc: 'Heavy melee front rank (+22% defense), archers & benders sheltered behind',
    defenseBonus: 0.22,
    chargeBonus: 0.0,
  },
  wedge: {
    id: 'wedge',
    label: 'Cavalry Wedge',
    icon: '🐎',
    desc: 'V-shaped spearhead (+25% speed & knockback charge)',
    defenseBonus: 0.0,
    chargeBonus: 0.25,
  },
  loose: {
    id: 'loose',
    label: 'Loose Volley',
    icon: '🏹',
    desc: 'Wide staggered skirmish spread resisting enemy AoE slams',
    defenseBonus: 0.06,
    chargeBonus: 0.0,
  },
  ring_guard: {
    id: 'ring_guard',
    label: 'Ring Guard',
    icon: '💍',
    desc: 'Concentric protective guard ring around Hero t101s or target',
    defenseBonus: 0.15,
    chargeBonus: 0.10,
  },
};

export const STANCES = {
  aggressive: { id: 'aggressive', label: 'Aggressive', icon: '⚔️', aggroRange: 320 },
  defensive: { id: 'defensive', label: 'Defensive', icon: '🛡️', aggroRange: 145 },
  hold: { id: 'hold', label: 'Hold Ground', icon: '⚓', aggroRange: 0 },
};

const FORMATION_ORDER = ['phalanx', 'wedge', 'loose', 'ring_guard'];
const STANCE_ORDER = ['aggressive', 'defensive', 'hold'];

export class TacticalCommandEngine {
  constructor() {
    this.formation = 'phalanx';
    this.stance = 'aggressive';
    this.controlGroups = { 1: [], 2: [], 3: [], 4: [] };
    this.heroCooldowns = {
      blink: 0,
      earth: 0,
      tsunami: 0,
      dominion: 0,
      drake: 0,
    };
    this.heroMaxCooldowns = {
      blink: 6.0,
      earth: 8.0,
      tsunami: 8.5,
      dominion: 10.0,
      drake: 3.0,
    };
  }

  cycleFormation(game) {
    const idx = FORMATION_ORDER.indexOf(this.formation);
    this.formation = FORMATION_ORDER[(idx + 1) % FORMATION_ORDER.length];
    const spec = FORMATIONS[this.formation];
    // Re-arrange currently selected squad immediately around their centroid
    const squad = this.getSelectedUnits(game);
    if (squad.length > 1) {
      let avgY = 0;
      const refX = squad[0].x;
      let sumDX = 0;
      for (const u of squad) {
        sumDX += wrapDX(refX, u.x);
        avgY += u.y;
      }
      const cx = wrapX(refX + sumDX / squad.length);
      const cy = avgY / squad.length;
      this.assignFormationTargets(squad, cx, cy, 0, this.formation);
    }
    this.syncHUD(game);
    game?.sfx?.play?.('horn');
    game?.showBanner?.(spec.icon, `Formation: ${spec.label} — ${spec.desc}`);
    return this.formation;
  }

  setFormation(game, key) {
    if (!FORMATIONS[key]) return this.formation;
    this.formation = key;
    this.syncHUD(game);
    return this.formation;
  }

  cycleStance(game) {
    const idx = STANCE_ORDER.indexOf(this.stance);
    this.stance = STANCE_ORDER[(idx + 1) % STANCE_ORDER.length];
    const spec = STANCES[this.stance];
    const squad = this.getSelectedUnits(game);
    for (const u of squad) {
      u.stance = this.stance;
      if (this.stance === 'hold') {
        u.holdX = u.x;
        u.holdY = u.y;
      }
    }
    this.syncHUD(game);
    game?.showBanner?.(spec.icon, `Squad Stance: ${spec.label}`);
    return this.stance;
  }

  bindControlGroup(game, slot) {
    const s = Number(slot);
    if (s < 1 || s > 4 || !game) return 0;
    const ids = Array.isArray(game.selectedIds) ? [...game.selectedIds] : [];
    if (ids.length === 0) return 0;
    this.controlGroups[s] = ids.slice(0, 45);
    this.syncHUD(game);
    game.sfx?.play?.('kalimba');
    game.showBanner?.('🚩', `Bound ${ids.length} Unit(s) to Squad Group ${s} (Shift+${s} to recall)`);
    return ids.length;
  }

  recallControlGroup(game, slot) {
    const s = Number(slot);
    if (s < 1 || s > 4 || !game || !Array.isArray(game.villagers)) return 0;
    const aliveIds = (this.controlGroups[s] || []).filter((id) =>
      game.villagers.some((v) => v && v.id === id && (v.hp ?? 0) > 0)
    );
    this.controlGroups[s] = aliveIds;
    if (aliveIds.length === 0) {
      game.showBanner?.('🚩', `Squad Group ${s} is empty — select units & press Ctrl+${s} to bind!`);
      this.syncHUD(game);
      return 0;
    }
    game.selectedIds = [...aliveIds];
    const lead = game.villagers.find((v) => v.id === aliveIds[0]);
    if (lead && game.cam) {
      game.cam.targetX = lead.x;
      game.cam.targetY = lead.y;
    }
    game.updateInspector?.();
    game.sfx?.play?.('horn');
    this.syncHUD(game);
    return aliveIds.length;
  }

  getSelectedUnits(game) {
    if (!game || !Array.isArray(game.villagers)) return [];
    const sel = new Set(game.selectedIds || []);
    return game.villagers.filter((v) => v && (v.hp ?? 0) > 0 && sel.has(v.id));
  }

  /**
   * Compute crisp tactical formation slot positions for a squad moving to (cx, cy).
   */
  computeFormationSlots(units, cx, cy, heading = 0, formationKey = this.formation) {
    if (!Array.isArray(units) || units.length === 0) return [];
    if (units.length === 1) {
      return [{ unit: units[0], x: wrapX(cx), y: Math.max(1340, Math.min(WORLD_H - 180, cy)) }];
    }

    const cosH = Math.cos(heading);
    const sinH = Math.sin(heading);
    const toWorld = (fwd, right) => ({
      x: wrapX(cx + fwd * cosH - right * sinH),
      y: Math.max(1340, Math.min(WORLD_H - 180, cy + (fwd * sinH + right * cosH) * 0.65)),
    });

    const slots = [];
    if (formationKey === 'phalanx') {
      // Melee & tanks in front rank; Archers & Benders sheltered in back rank
      const front = [];
      const back = [];
      for (const u of units) {
        const isRanged = u.fightingStyle === 'archery' || u.isArcher || Boolean(u.bender);
        if (isRanged && !u.isT101s) back.push(u);
        else front.push(u);
      }
      const placeRank = (list, fwdOff, spacing) => {
        const half = (list.length - 1) * 0.5;
        for (let i = 0; i < list.length; i++) {
          const p = toWorld(fwdOff, (i - half) * spacing);
          slots.push({ unit: list[i], x: p.x, y: p.y });
        }
      };
      placeRank(front, 16, 26);
      placeRank(back, -26, 30);
    } else if (formationKey === 'wedge') {
      // Fastest / mounted units at the tip of an arrowhead V-formation
      const sorted = [...units].sort((a, b) => {
        const sa = (a.isT101s ? 3 : 0) + (a.mountType ? 2 : 0) + (a.fightingStyle === 'juggernaut' ? 1 : 0);
        const sb = (b.isT101s ? 3 : 0) + (b.mountType ? 2 : 0) + (b.fightingStyle === 'juggernaut' ? 1 : 0);
        return sb - sa;
      });
      for (let i = 0; i < sorted.length; i++) {
        const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
        const posInRow = i - (row * (row + 1)) / 2;
        const fwd = 26 - row * 28;
        const right = (posInRow - row * 0.5) * 30;
        const p = toWorld(fwd, right);
        slots.push({ unit: sorted[i], x: p.x, y: p.y });
      }
    } else if (formationKey === 'loose') {
      const cols = Math.max(2, Math.ceil(Math.sqrt(units.length * 1.4)));
      const rows = Math.ceil(units.length / cols);
      for (let i = 0; i < units.length; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const stagger = (r % 2) * 20;
        const p = toWorld((rows * 0.5 - r) * 42, (c - (cols - 1) * 0.5) * 48 + stagger);
        slots.push({ unit: units[i], x: p.x, y: p.y });
      }
    } else {
      // Ring-Guard: Hero t101s at center, others form protective concentric rings
      const heroIdx = units.findIndex((u) => u.isT101s || u.hasOneRing);
      let ringIdx = 0;
      const ringTotal = Math.max(1, heroIdx >= 0 ? units.length - 1 : units.length);
      for (let i = 0; i < units.length; i++) {
        if (i === heroIdx) {
          slots.push({ unit: units[i], x: wrapX(cx), y: Math.max(1340, Math.min(WORLD_H - 180, cy)) });
        } else {
          const ringLayer = Math.floor(ringIdx / 10);
          const ang = (ringIdx / Math.min(10, ringTotal)) * Math.PI * 2;
          const rad = 36 + ringLayer * 28;
          slots.push({
            unit: units[i],
            x: wrapX(cx + Math.cos(ang) * rad),
            y: Math.max(1340, Math.min(WORLD_H - 180, cy + Math.sin(ang) * rad * 0.62)),
          });
          ringIdx++;
        }
      }
    }
    return slots;
  }

  assignFormationTargets(units, cx, cy, heading = 0, formationKey = this.formation) {
    const slots = this.computeFormationSlots(units, cx, cy, heading, formationKey);
    const spec = FORMATIONS[formationKey] || FORMATIONS.phalanx;
    for (const sl of slots) {
      sl.unit.targetEntity = null;
      sl.unit.targetX = sl.x;
      sl.unit.targetY = sl.y;
      sl.unit.formation = formationKey;
      sl.unit._formationDefense = spec.defenseBonus;
      sl.unit._formationCharge = spec.chargeBonus;
      if (sl.unit.stance === 'hold') {
        sl.unit.holdX = sl.x;
        sl.unit.holdY = sl.y;
      }
    }
    return slots;
  }

  getHeroUnit(game) {
    if (!game || !Array.isArray(game.villagers)) return null;
    return (
      game.villagers.find((v) => v && v.isT101s && (v.hp ?? 0) > 0) ||
      game.villagers.find((v) => v && v.hasOneRing && (v.hp ?? 0) > 0) ||
      game.villagers[0] ||
      null
    );
  }

  castHeroAbility(game, abilityKey) {
    if (!game) return false;
    const hero = this.getHeroUnit(game);
    if (!hero) return false;
    if ((this.heroCooldowns[abilityKey] || 0) > 0.05) {
      game.showBanner?.('⏳', `Ability cooling down (${this.heroCooldowns[abilityKey].toFixed(1)}s)`);
      return false;
    }

    const pe = game._physicsEngine;
    const foes = (game.enemies || []).filter((e) => e && (e.hp ?? 0) > 0);
    let nearestFoe = null;
    let bestD = 420;
    for (const f of foes) {
      const d = Math.hypot(wrapDX(hero.x, f.x), f.y - hero.y);
      if (d < bestD) {
        bestD = d;
        nearestFoe = f;
      }
    }

    if (abilityKey === 'blink') {
      const dstX = nearestFoe ? wrapX(nearestFoe.x - Math.sign(wrapDX(hero.x, nearestFoe.x) || 1) * 26) : wrapX(hero.x + (hero.facing || 1) * 145);
      const dstY = nearestFoe ? nearestFoe.y : hero.y;
      for (let g = 0; g < 4; g++) {
        const t = g / 4;
        pe?.spawnAfterimage?.({ ...hero, x: wrapX(hero.x + wrapDX(hero.x, dstX) * t), y: hero.y + (dstY - hero.y) * t }, '#facc15');
      }
      hero.x = dstX;
      hero.y = Math.max(1340, Math.min(WORLD_H - 180, dstY));
      hero.swingAnim = 0.48;
      hero.comboStep = 2;
      pe?.addDirectionalShake?.(8.5, hero.facing || 1, 0, 0.042);
      pe?.spawnBlenderVfx?.('shield_shatter', hero.x, hero.y - 10, 1.1, 0.45);
      const blinkRad = game._rpgForge?.hasSkill?.('chain_blink') ? 155 : 110;
      for (const f of foes) {
        if (Math.hypot(wrapDX(hero.x, f.x), f.y - hero.y) < blinkRad && !f.invincible) {
          f.hp = Math.max(0, f.hp - 85);
          f.hitFlash = 0.22;
          game.applyKnockback?.(f, hero.x, hero.y, 240);
          game._renderer3d?.spawnDamagePopup3D?.(f.x, f.y, '-85 ⚡', '#facc15');
          if (f.hp <= 0) game.recordUnitKill?.(hero, f, 'Blink-Slashed by Hero t101s', true);
        }
      }
      game.sfx?.play?.('blink');
      game.spawnFloatText?.(hero.x, hero.y - 36, '⚡ BLINK SLASH!', '#facc15');
    } else if (abilityKey === 'earth') {
      const tx = nearestFoe ? nearestFoe.x : wrapX(hero.x + (hero.facing || 1) * 70);
      const ty = nearestFoe ? nearestFoe.y : hero.y;
      const isMagma = Boolean(game._rpgForge?.hasSkill?.('magma_fissure'));
      pe?.triggerEarthbenderSeismicStomp?.(game, { ...hero, x: tx, y: ty });
      if (isMagma) {
        pe?.spawnGroundDecal?.(tx, ty, 'scorch', 54);
        pe?.spawnSmokeOrSteam?.(tx, ty, 18, false, 14);
        for (const b of game.buildings || []) {
          if (b && !b._collapsed && b.owner === 'enemy' && Math.hypot(wrapDX(tx, b.x), b.y - ty) < 140) {
            game._siege?.igniteBuilding?.(game, b, 0.65);
          }
        }
      }
      const earthDmg = isMagma ? 105 : 75;
      for (const f of foes) {
        if (Math.hypot(wrapDX(tx, f.x), f.y - ty) < 130 && !f.invincible) {
          f.hp = Math.max(0, f.hp - earthDmg);
          f.hitFlash = 0.2;
          game.applyKnockback?.(f, tx, ty, 260);
          game._renderer3d?.spawnDamagePopup3D?.(f.x, f.y, `-${earthDmg} ${isMagma ? '🌋' : '🪨'}`, '#fb923c');
          if (f.hp <= 0) game.recordUnitKill?.(hero, f, isMagma ? 'Incinerated by Magma Fissure' : 'Crushed by Earth Pillar', true);
        }
      }
      game.sfx?.play?.('earth');
      game.spawnFloatText?.(tx, ty - 38, isMagma ? '🌋 MAGMA FISSURE!' : '🪨 EARTH PILLAR!', '#fb923c');
    } else if (abilityKey === 'tsunami') {
      const tx = nearestFoe ? nearestFoe.x : wrapX(hero.x + (hero.facing || 1) * 75);
      const ty = nearestFoe ? nearestFoe.y : hero.y;
      const isGlacial = Boolean(game._rpgForge?.hasSkill?.('glacial_surge'));
      pe?.spawnBlenderVfx?.('tsunami_wave', tx, ty, isGlacial ? 1.7 : 1.45, 0.65);
      pe?.spawnIcePatch?.(tx, ty, isGlacial ? 112 : 56);
      pe?.addDirectionalShake?.(6.5, hero.facing || 1, 0, 0.025);
      for (const f of foes) {
        if (Math.hypot(wrapDX(tx, f.x), f.y - ty) < 145 && !f.invincible) {
          f.hp = Math.max(0, f.hp - 62);
          f._wetTimer = 4.0;
          f.hitFlash = 0.2;
          game.applyKnockback?.(f, hero.x, hero.y, 230);
          game._renderer3d?.spawnDamagePopup3D?.(f.x, f.y, '-62 ❄️', '#38bdf8');
          if (f.hp <= 0) game.recordUnitKill?.(hero, f, 'Frozen by Tsunami Crest', true);
        }
      }
      game.sfx?.play?.('wave');
      game.spawnFloatText?.(tx, ty - 38, '🌊 TSUNAMI ICE!', '#38bdf8');
    } else if (abilityKey === 'dominion') {
      game.triggerOneRingDominion?.();
    } else if (abilityKey === 'drake') {
      if (hero.mountType === 'drake') {
        hero.mountType = null;
        if (!hero.hasOneRing) hero.skySoar = false;
        game.spawnFloatText?.(hero.x, hero.y - 34, '🐉 Dismounted Sky-Drake', '#fde047');
      } else {
        hero.mountType = 'drake';
        hero.skySoar = true;
        pe?.spawnLandingDust?.(hero.x, hero.y, 1.6);
        game.sfx?.play?.('horn');
        game.spawnFloatText?.(hero.x, hero.y - 36, '🐉 SKY-DRAKE SUMMONED!', '#fb7185');
      }
    } else {
      return false;
    }

    this.heroCooldowns[abilityKey] = this.heroMaxCooldowns[abilityKey] || 6.0;
    this.syncHUD(game);
    return true;
  }

  step(game, dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    let anyChanged = false;
    for (const k of Object.keys(this.heroCooldowns)) {
      if (this.heroCooldowns[k] > 0) {
        this.heroCooldowns[k] = Math.max(0, this.heroCooldowns[k] - safeDt);
        anyChanged = true;
      }
    }
    // Enforce Hold Ground stance so pinned archers/phalanx don't chase off formation
    if (game && Array.isArray(game.villagers)) {
      for (let i = 0; i < game.villagers.length; i++) {
        const u = game.villagers[i];
        if (!u || (u.hp ?? 0) <= 0 || u.stance !== 'hold') continue;
        if (typeof u.holdX === 'number' && typeof u.holdY === 'number') {
          const drift = Math.hypot(wrapDX(u.holdX, u.x), u.y - u.holdY);
          if (drift > 28) {
            u.targetX = u.holdX;
            u.targetY = u.holdY;
            u.targetEntity = null;
          }
        }
      }
    }
    if (anyChanged) this.syncHUD(game);
  }

  syncHUD(game) {
    if (typeof document === 'undefined') return;
    const fEl = document.getElementById('formationBtnText');
    if (fEl) {
      const f = FORMATIONS[this.formation];
      fEl.textContent = `${f.icon} ${f.label}`;
    }
    const sEl = document.getElementById('stanceBtnText');
    if (sEl) {
      const s = STANCES[this.stance];
      sEl.textContent = `${s.icon} ${s.label}`;
    }
    for (let g = 1; g <= 4; g++) {
      const gEl = document.getElementById(`ctrlGrp${g}Count`);
      if (gEl) gEl.textContent = String((this.controlGroups[g] || []).length);
    }
    for (const [k, cd] of Object.entries(this.heroCooldowns)) {
      const cdEl = document.getElementById(`heroCd_${k}`);
      if (cdEl) cdEl.textContent = cd > 0.1 ? `${Math.ceil(cd)}s` : '';
    }
  }
}
