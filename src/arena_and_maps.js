/**
 * Custom Battle Arena & World Map Biome Presets.
 *
 * 4 World Map Presets (Six Continents, Shattered Archipelago, Volcanic Ashlands, Frozen North)
 * + 4 1-Click Arena Showdowns (Hero vs Titans, Fortress Siege, Cavalry Clash, Custom Army Builder).
 */

import { RIVER_Y, wrapX } from './constants.js';

export const MAP_PRESETS = {
  continents: {
    id: 'continents',
    name: 'Six Continents (Earth)',
    icon: '🌍',
    desc: 'Classic balanced continents, fertile river valleys & temperate weather',
    lightingMode: 0,
    weatherMode: 0,
  },
  archipelago: {
    id: 'archipelago',
    name: 'Shattered Archipelago',
    icon: '⛵',
    desc: 'Naval War Galley armadas & coastal island skirmishes along the Great Sea',
    lightingMode: 0,
    weatherMode: 1,
  },
  ashlands: {
    id: 'ashlands',
    name: 'Volcanic Mordor',
    icon: '🌋',
    desc: 'Blood Moon sky, volcanic ember storms, scorched craters & Agni Firebenders',
    lightingMode: 3,
    weatherMode: 2,
  },
  frozen_north: {
    id: 'frozen_north',
    name: 'Frozen North',
    icon: '❄️',
    desc: 'Blizzard snowstorms & expansive low-friction ice battlefields',
    lightingMode: 2,
    weatherMode: 3,
  },
};

export const ARENA_SCENARIOS = [
  {
    id: 'hero_vs_titans',
    name: 'Hero t101s vs. Prehistoric Titans',
    icon: '🦖',
    desc: 'Hero t101s + 6 Elemental Masters vs. 2 World Bosses & 12 Crimson Raiders!',
    allies: 6,
    enemies: 12,
    bosses: 2,
  },
  {
    id: 'siege_assault',
    name: 'Citadel Siege Defense',
    icon: '🏰',
    desc: 'Defend garrisoned Watchtowers & Walls against a blazing Firebender & Ram siege!',
    allies: 8,
    enemies: 14,
    bosses: 1,
  },
  {
    id: 'cavalry_clash',
    name: 'Cavalry Wedge on Ice',
    icon: '🐎',
    desc: 'Warhorse & Sky-Drake Squadron charges across a frozen low-friction arena!',
    allies: 8,
    enemies: 14,
    bosses: 0,
  },
];

export class ArenaAndMapsEngine {
  constructor() {
    this.activeMapPreset = 'continents';
    this.activeScenario = null;
  }

  applyMapPreset(game, presetId) {
    const p = MAP_PRESETS[presetId];
    if (!p || !game) return false;
    this.activeMapPreset = presetId;
    game.lightingMode = p.lightingMode;
    game.weatherMode = p.weatherMode;
    if (game._worldOrder) {
      game._worldOrder.lightingMode = p.lightingMode === 2 || p.lightingMode === 3 ? 'night' : 'day';
      game._worldOrder.weatherMode = p.weatherMode === 1 ? 'rain' : (p.weatherMode === 3 ? 'frost' : 'clear');
    }

    const pe = game._physicsEngine;
    const cx = game.cam?.x || 820;
    const cy = game.cam?.y || 2320;
    if (presetId === 'archipelago' && Array.isArray(game.warGalleys)) {
      for (let i = 0; i < 3 && game.warGalleys.length < 8; i++) {
        game.warGalleys.push({
          id: game.nextId++,
          name: `Armada Galley #${i + 1}`,
          x: wrapX(cx + (i - 1) * 180),
          y: RIVER_Y + (i % 2 === 0 ? -12 : 12),
          vx: i % 2 === 0 ? 48 : -48,
          hp: 650,
          maxHp: 650,
        });
      }
    } else if (presetId === 'ashlands' && pe) {
      for (let i = 0; i < 6; i++) {
        pe.spawnGroundDecal(wrapX(cx + (i - 2.5) * 95), cy + (i % 2) * 55, 'scorch', 34);
      }
    } else if (presetId === 'frozen_north' && pe) {
      for (let i = 0; i < 6; i++) {
        pe.spawnIcePatch(wrapX(cx + (i - 2.5) * 105), cy + (i % 2) * 60, 56);
      }
    }

    game.sfx?.play?.('horn');
    game.showBanner?.(p.icon, `World Preset Applied: ${p.name} — ${p.desc}`);
    return true;
  }

  launchArenaScenario(game, scenarioId, customOpts = null) {
    if (!game) return null;
    const sc = customOpts || ARENA_SCENARIOS.find((s) => s.id === scenarioId) || ARENA_SCENARIOS[0];
    this.activeScenario = sc.id || 'custom';

    const ax = 820;
    const ay = 2320;
    if (game.cam) {
      game.cam.targetX = ax;
      game.cam.targetY = ay;
      game.cam.targetZoom = 1.25;
      game.cam.followSelected = false;
    }

    // Center Hero t101s & assemble Ally Squad
    const hero = game._tactics?.getHeroUnit?.(game) || game.villagers?.[0];
    const allyIds = [];
    if (hero) {
      hero.x = ax - 90;
      hero.y = ay;
      hero.hp = hero.maxHp || 980;
      allyIds.push(hero.id);
    }

    const allyCount = Math.min(20, Math.max(1, Number(sc.allies) || 6));
    const elems = ['fire', 'water', 'earth', 'air'];
    for (let i = 0; i < allyCount && (game.villagers?.length || 0) < (game.maxBrowserAgents || 500); i++) {
      const u = game.createVillager(wrapX(ax - 135 + (i % 3) * 28), ay - 75 + i * 24, `Arena Champion-${i + 1}`, false);
      if (sc.id === 'cavalry_clash') {
        u.mountType = i < 2 ? 'drake' : 'warhorse';
        if (u.mountType === 'drake') u.skySoar = true;
      } else if (sc.id === 'siege_assault') {
        u.fightingStyle = i % 2 === 0 ? 'archery' : 'phalanx';
      } else {
        u.bender = elems[i % elems.length];
        u.fightingStyle = i % 3 === 0 ? 'archery' : 'berserker';
      }
      u.attack += 12;
      game.villagers.push(u);
      allyIds.push(u.id);
    }
    game.selectedIds = allyIds;

    // Spawn Hostile Arena Wave + Optional Prehistoric World Bosses
    const enemyCount = Math.min(28, Math.max(1, Number(sc.enemies) || 10));
    for (let i = 0; i < enemyCount && (game.enemies?.length || 0) < 64; i++) {
      const e = game.createEnemyRaider(wrapX(ax + 145 + (i % 4) * 32), ay - 95 + i * 18, `Arena Raider-${i + 1}`, false, null);
      if (sc.id === 'siege_assault' && i < 3) e.bender = 'fire';
      e.targetX = ax - 70;
      e.targetY = ay;
      game.enemies.push(e);
    }

    const bossCount = Math.min(3, Math.max(0, Number(sc.bosses) || 0));
    const bossNames = ['🌋 Volcanic Magma Behemoth', '🦖 Elder Titan Mammoth', '🦅 Sky-Piercer Thunder Roc'];
    for (let b = 0; b < bossCount; b++) {
      const boss = game.createEnemyRaider(wrapX(ax + 210), ay + (b - 0.5) * 90, bossNames[b % bossNames.length], true, null);
      boss.isBoss = true;
      boss.maxHp = 1800;
      boss.hp = 1800;
      boss.targetX = ax - 70;
      boss.targetY = ay;
      game.enemies.push(boss);
    }

    if (sc.id === 'cavalry_clash') {
      game._physicsEngine?.spawnIcePatch?.(ax, ay, 115);
    } else if (sc.id === 'siege_assault' && game._siege) {
      game._siege.garrisonSelectedUnits(game);
      if (game.buildings?.[0]) game._siege.igniteBuilding(game, game.buildings[0], 0.55);
    }

    game.sfx?.play?.('horn');
    game.updateHUD?.();
    game.showBanner?.(sc.icon || '⚔️', `ARENA BATTLE LIVE: ${sc.name || 'Custom Showdown'} (${allyCount} Allies vs ${enemyCount} Foes${bossCount ? ` + ${bossCount} Boss` : ''})!`);
    return { scenario: this.activeScenario, allies: allyCount, enemies: enemyCount, bosses: bossCount };
  }
}
