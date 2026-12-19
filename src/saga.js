/**
 * Sovereign Saga Campaign Quests, Coordinated Warlord AI Doctrines & Victory Progression.
 *
 * Works smoothly alongside Sandbox play — players earn milestone gold/weapon rewards
 * and unlock the Sovereign Victory Chronicle without ever forcing a game-over stop.
 */

import { RIVER_Y, wrapX } from './constants.js';

function clampDryLandY(y, minY = 1480, maxY = 2850, riverBuffer = 86) {
  const clamped = Math.max(minY, Math.min(maxY, y));
  if (Math.abs(clamped - RIVER_Y) < riverBuffer) {
    return clamped < RIVER_Y ? RIVER_Y - riverBuffer : RIVER_Y + riverBuffer;
  }
  return clamped;
}

export const WARLORD_DOCTRINES = {
  1: { id: 'cavalry_wedge', name: 'Golden Cavalry Wedge', icon: '🐎', mount: 'warhorse', bender: null, style: 'juggernaut', count: 3 },
  2: { id: 'fire_blitz', name: 'Agni Firebender Blitz', icon: '🔥', mount: null, bender: 'fire', style: 'berserker', count: 3 },
  3: { id: 'lotus_mystic', name: 'Jade Lotus Mystic Strike', icon: '🌀', mount: null, bender: 'air', style: 'kungfu', count: 3 },
  4: { id: 'frost_siege', name: 'Frost-Tusk Mammoth Siege', icon: '❄️', mount: 'mammoth', bender: 'water', style: 'phalanx', count: 2 },
  5: { id: 'crimson_horde', name: 'Crimson Combined-Arms Horde', icon: '💀', mount: null, bender: null, style: 'archery', count: 4 },
};

const isPlayerBuilding = (b) => Boolean(b && !b._collapsed && (b.owner === undefined || b.owner === null || b.owner === 0 || b.owner === 'player'));

export const SAGA_QUESTS = [
  {
    id: 'citadel_core',
    chapter: 'Chapter I',
    title: 'Found the Imperial Core',
    goalText: 'Construct 4 player buildings in Aethelgard',
    rewardGold: 120,
    check: (g) => (g.buildings || []).filter(isPlayerBuilding).length >= 4,
  },
  {
    id: 'arm_vanguard',
    chapter: 'Chapter II',
    title: 'Arm the Vanguard',
    goalText: 'Stockpile 35+ Weapons or advance to Age II',
    rewardGold: 160,
    check: (g) => (g.resources?.weapons || 0) >= 35 || (g.ageLevel || 0) >= 1,
  },
  {
    id: 'ring_blooding',
    chapter: 'Chapter III',
    title: 'Trial of the One Ring',
    goalText: 'Hold the One Ring & slay 5 hostile foes',
    rewardGold: 220,
    check: (g) => Boolean(g.getFriendlyRingBearer?.()) && (g.totalEnemyKills || 0) >= 5,
  },
  {
    id: 'titan_slayer',
    chapter: 'Chapter IV',
    title: 'Slayer of Prehistoric Titans',
    goalText: 'Slay or subdue any Prehistoric World Boss',
    rewardGold: 360,
    check: (g) => (g.worldBosses || []).some((b) => !b || (b.hp ?? 0) <= 0 || b.controlledByRing),
  },
  {
    id: 'six_continents',
    chapter: 'Chapter V',
    title: 'Master of the Six Continents',
    goalText: 'Ally, vassalize, or conquer 3 rival AI Kingdoms',
    rewardGold: 500,
    check: (g) =>
      (g.aiPlayers || []).filter((a) => a && (a.stance === 'allied' || a.stance === 'vassal' || a.fallen)).length >= 3,
  },
  {
    id: 'sovereign_wonder',
    chapter: 'Finale',
    title: 'Crown of the Sovereign Wonder',
    goalText: 'Construct a Sovereign Wonder or unite all 5 Kingdoms',
    rewardGold: 1000,
    check: (g) =>
      (g.buildings || []).some((b) => isPlayerBuilding(b) && b.type === 'wonder') ||
      (g.aiPlayers || []).filter((a) => a && (a.stance === 'allied' || a.stance === 'vassal' || a.fallen)).length >= 5,
  },
];

export class SovereignSagaEngine {
  constructor() {
    this.completedIds = new Set();
    this.victoryAchieved = false;
    this._checkTimer = 0.5;
    this._doctrineTimer = 24.0;
    this.lastRaidAlert = null;
  }

  getActiveQuest() {
    for (const q of SAGA_QUESTS) {
      if (!this.completedIds.has(q.id)) return q;
    }
    return null;
  }

  getProgressSummary() {
    return {
      completed: this.completedIds.size,
      total: SAGA_QUESTS.length,
      victory: this.victoryAchieved,
      activeQuest: this.getActiveQuest(),
    };
  }

  step(game, dt) {
    if (!game) return;
    const safeDt = Math.min(0.05, Math.max(0, dt || 0.016));

    // 1. Evaluate Sovereign Saga Quest Milestones
    this._checkTimer -= safeDt;
    if (this._checkTimer <= 0) {
      this._checkTimer = 1.0;
      let updated = false;
      for (const q of SAGA_QUESTS) {
        if (this.completedIds.has(q.id)) continue;
        let done = false;
        try { done = Boolean(q.check(game)); } catch (_e) {}
        if (done) {
          this.completedIds.add(q.id);
          updated = true;
          if (game.resources) game.resources.gold = (game.resources.gold || 0) + q.rewardGold;
          game.sfx?.play?.('ring');
          game.addChronicle?.('empires', `Saga Complete: ${q.title}`, `Completed ${q.chapter} (${q.title}) and earned +${q.rewardGold}🪙 Imperial Gold!`);
          game.showBanner?.('🏆', `SAGA COMPLETE — ${q.title} (+${q.rewardGold}🪙)!`);
          if (this.completedIds.size >= SAGA_QUESTS.length && !this.victoryAchieved) {
            this.victoryAchieved = true;
            game.sfx?.play?.('horn');
            game.showBanner?.('👑', 'SOVEREIGN VICTORY ACHIEVED! You have unified the Six Continents (Sandbox continues!)');
          }
          break; // Award one chapter cleanly per tick
        }
      }
      if (updated || this._lastSyncedCount !== this.completedIds.size) {
        this._lastSyncedCount = this.completedIds.size;
        this.syncHUD(game);
      }
    }

    // 2. Coordinated Warlord AI Doctrine Raids
    this._doctrineTimer -= safeDt;
    if (this._doctrineTimer <= 0) {
      this._doctrineTimer = 34 + Math.random() * 14;
      this.dispatchCoordinatedWarlordRaid(game);
    }
  }

  dispatchCoordinatedWarlordRaid(game, forcedAi = null) {
    if (!game || !Array.isArray(game.aiPlayers) || (game.enemies?.length || 0) >= 48) return null;
    const hostiles = game.aiPlayers.filter((a) => a && !a.fallen && a.stance === 'hostile');
    const warlord = forcedAi || (hostiles.length > 0 ? hostiles[Math.floor(Math.random() * hostiles.length)] : null);
    if (!warlord) return null;

    const doc = WARLORD_DOCTRINES[warlord.id] || WARLORD_DOCTRINES[5];
    const targetX = 820;
    const targetY = 2320;
    const spawned = [];

    for (let i = 0; i < doc.count; i++) {
      if ((game.enemies?.length || 0) >= 52) break;
      const sx = wrapX(warlord.x + (i - (doc.count - 1) * 0.5) * 38);
      const sy = clampDryLandY(warlord.y + 65 + (i % 2) * 28, 1520, 2850);
      const unit = game.createEnemyRaider?.(sx, sy, `${warlord.tribe} ${doc.name.split(' ')[0]}`, false, warlord.id);
      if (!unit) continue;
      unit.fightingStyle = i === doc.count - 1 ? 'archery' : doc.style;
      if (doc.bender && i < 2) unit.bender = doc.bender;
      if (doc.mount && i === 0) unit.mountType = doc.mount;
      unit.targetX = targetX;
      unit.targetY = targetY;
      unit.attack += (warlord.ageLevel || 1) * 6;
      unit.maxHp += (warlord.ageLevel || 1) * 55;
      unit.hp = unit.maxHp;
      unit._doctrineTag = doc.id;
      game.enemies.push(unit);
      spawned.push(unit);
    }

    if (spawned.length > 0) {
      this.lastRaidAlert = { warlord: warlord.name, tribe: warlord.tribe, doctrine: doc.name, icon: doc.icon, count: spawned.length, time: game.time || 0 };
      game.sfx?.play?.('horn');
      game.showBanner?.(doc.icon, `WARLORD ASSAULT: ${warlord.name} launched a ${doc.name} (${spawned.length} elite troops)!`);
    }
    return this.lastRaidAlert;
  }

  syncHUD(game) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('sagaQuestText');
    if (!el) return;
    const q = this.getActiveQuest();
    if (q) {
      el.textContent = `${q.chapter}: ${q.title} — ${q.goalText} (+${q.rewardGold}🪙)`;
    } else {
      el.textContent = `👑 Sovereign Victory Complete (${SAGA_QUESTS.length}/${SAGA_QUESTS.length}) — Sandbox Eternal`;
    }
  }
}
