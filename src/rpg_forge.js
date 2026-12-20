/**
 * Hero t101s & Champion RPG Skill Tree + Boss-Trophy Ancient Relic Forge.
 *
 * 3 Skill Branches (9 skills) + 4 Named Legendary Artifacts forged from
 * Prehistoric World Boss Trophies & Imperial Gold.
 */

export const SKILL_TREE = [
  // Branch 1: Sovereign Blade
  { id: 'chain_blink', branch: 'Sovereign Blade', icon: '⚡', name: 'Chain-Blink Mastery', costGold: 120, desc: '-40% Blink Slash cooldown & wider golden shockwave' },
  { id: 'exec_cleave', branch: 'Sovereign Blade', icon: '🗡️', name: "Executioner's Cleave", costGold: 160, desc: '+35% Hero melee attack damage & heavy knockback' },
  { id: 'immortal_parry', branch: 'Sovereign Blade', icon: '🛡️', name: 'Immortal Parry', costGold: 200, desc: 'Active Sword-Clash Parries heal +80 HP & stagger foes' },
  // Branch 2: Elemental Avatar
  { id: 'triple_meteor', branch: 'Elemental Avatar', icon: '☄️', name: 'Triple Meteor Barrage', costGold: 180, desc: 'Meteor Drop rains 3 blazing meteors across the target zone' },
  { id: 'magma_fissure', branch: 'Elemental Avatar', icon: '🌋', name: 'Magma Fissure', costGold: 160, desc: 'Earth Pillar ignites ground & spawns volcanic lava spires' },
  { id: 'glacial_surge', branch: 'Elemental Avatar', icon: '❄️', name: 'Glacial Surge', costGold: 150, desc: 'Tsunami freezes double-radius low-friction ice sheets' },
  // Branch 3: Supreme Commander
  { id: 'imperial_warcry', branch: 'Supreme Commander', icon: '📯', name: 'Imperial Warcry', costGold: 140, desc: '+20% attack damage & +15% move speed for all friendly units' },
  { id: 'fortified_bastions', branch: 'Supreme Commander', icon: '🏰', name: 'Fortified Bastions', costGold: 150, desc: '+30% max HP on player buildings & faster garrison volleys' },
  { id: 'ring_tribute', branch: 'Supreme Commander', icon: '🪙', name: 'Sovereign Tribute', costGold: 140, desc: '+50% gold bounty on every slain raider & boss' },
];

export const LEGENDARY_ARTIFACTS = [
  {
    id: 'magma_greatsword',
    name: 'Magma-Heart Greatsword',
    icon: '🔥',
    trophyKey: 'magma_heart',
    trophyLabel: 'Magma Heart',
    costGold: 180,
    desc: '+48 Hero ATK & ignites enemy buildings on siege strikes',
    apply: (hero) => { hero.attack = (hero.attack || 42) + 48; hero._artifactAura = '#f97316'; },
  },
  {
    id: 'titan_aegis',
    name: 'Titan-Ivory Aegis',
    icon: '🦣',
    trophyKey: 'titan_ivory',
    trophyLabel: 'Titan Ivory',
    costGold: 180,
    desc: '+340 Hero Max HP & +25% permanent damage mitigation',
    apply: (hero) => { hero.maxHp = (hero.maxHp || 980) + 340; hero.hp = hero.maxHp; hero._formationDefense = Math.max(hero._formationDefense || 0, 0.25); },
  },
  {
    id: 'leviathan_mantle',
    name: 'Leviathan-Scale Mantle',
    icon: '🌊',
    trophyKey: 'leviathan_scale',
    trophyLabel: 'Leviathan Scale',
    costGold: 180,
    desc: '+30% Hero speed, water-walk mastery & ice immunity',
    apply: (hero) => { hero.canSwim = true; hero.waterBendingSurf = true; hero._artifactSpeed = 1.30; },
  },
  {
    id: 'storm_crown',
    name: 'Storm-Pinion Crown',
    icon: '⚡',
    trophyKey: 'storm_pinion',
    trophyLabel: 'Storm Pinion',
    costGold: 200,
    desc: '-35% Hero ability cooldowns & lightning sub-element mastery',
    apply: (hero) => { hero.subElement = 'lightning'; hero._artifactCdMult = 0.65; },
  },
];

export class RpgSkillForgeEngine {
  constructor() {
    this.unlockedSkills = new Set();
    this.forgedArtifacts = new Set();
    this.trophies = {
      titan_ivory: 1, // Start with 1 Ancient Relic Shard so players can test forging right away!
      magma_heart: 0,
      leviathan_scale: 0,
      storm_pinion: 0,
    };
  }

  hasSkill(id) {
    return this.unlockedSkills.has(id);
  }

  getHeroAttackMultiplier() {
    return (this.unlockedSkills.has('exec_cleave') ? 1.35 : 1.0) * (this.unlockedSkills.has('imperial_warcry') ? 1.20 : 1.0);
  }

  getHeroSpeedMultiplier() {
    return (this.unlockedSkills.has('imperial_warcry') ? 1.15 : 1.0) * (this.forgedArtifacts.has('leviathan_mantle') ? 1.30 : 1.0);
  }

  awardBossTrophy(game, bossName = '') {
    const lower = String(bossName || '').toLowerCase();
    const key = lower.includes('mammoth')
      ? 'titan_ivory'
      : lower.includes('magma') || lower.includes('behemoth')
      ? 'magma_heart'
      : lower.includes('leviathan')
      ? 'leviathan_scale'
      : 'storm_pinion';
    this.trophies[key] = (this.trophies[key] || 0) + 1;
    game?.showBanner?.('🏆', `Boss Trophy Claimed: ${key.replace('_', ' ').toUpperCase()} — Forge a Legendary Artifact in Skills & Forge!`);
    this.renderPanel(game);
    return key;
  }

  unlockSkill(game, skillId) {
    const spec = SKILL_TREE.find((s) => s.id === skillId);
    if (!spec || this.unlockedSkills.has(skillId) || !game) return false;
    if ((game.resources?.gold || 0) < spec.costGold) {
      game.showBanner?.('⚠️', `Need ${spec.costGold}🪙 Gold to unlock ${spec.name}!`);
      return false;
    }
    game.resources.gold -= spec.costGold;
    this.unlockedSkills.add(skillId);

    // Apply immediate passive effects across Hero, Army & Bastions
    if (skillId === 'chain_blink' && game._tactics) {
      game._tactics.heroMaxCooldowns.blink = 3.5;
    } else if (skillId === 'imperial_warcry') {
      for (const u of game.villagers || []) {
        if (u) u.attack = Math.round((u.attack || 16) * 1.2);
      }
    } else if (skillId === 'fortified_bastions') {
      for (const b of game.buildings || []) {
        if (b && (b.owner === undefined || b.owner === null || b.owner === 0 || b.owner === 'player')) {
          b.maxHp = Math.round((b.maxHp || 500) * 1.3);
          b.hp = Math.min(b.maxHp, Math.round((b.hp || 500) * 1.3));
        }
      }
    }

    game.sfx?.play?.('ring');
    game.addChronicle?.('heroes', `Skill Unlocked: ${spec.name}`, `Hero t101s mastered ${spec.name} (${spec.branch}) in Year ${game.worldYear || 1}.`);
    game.showBanner?.(spec.icon, `Unlocked Skill: ${spec.name}!`);
    game.updateHUD?.();
    this.renderPanel(game);
    return true;
  }

  forgeArtifact(game, artifactId) {
    const art = LEGENDARY_ARTIFACTS.find((a) => a.id === artifactId);
    if (!art || this.forgedArtifacts.has(artifactId) || !game) return false;
    if ((this.trophies[art.trophyKey] || 0) < 1) {
      game.showBanner?.('⚠️', `Need 1× ${art.trophyLabel} Trophy (slay World Boss or discover Ancient Ruins)!`);
      return false;
    }
    if ((game.resources?.gold || 0) < art.costGold) {
      game.showBanner?.('⚠️', `Need ${art.costGold}🪙 Gold to forge ${art.name}!`);
      return false;
    }
    this.trophies[art.trophyKey] -= 1;
    game.resources.gold -= art.costGold;
    this.forgedArtifacts.add(artifactId);

    const hero = game._tactics?.getHeroUnit?.(game) || game.villagers?.[0];
    if (hero) {
      art.apply(hero);
      if (artifactId === 'storm_crown' && game._tactics) {
        for (const k of Object.keys(game._tactics.heroMaxCooldowns)) {
          game._tactics.heroMaxCooldowns[k] = +(game._tactics.heroMaxCooldowns[k] * 0.65).toFixed(2);
        }
      }
    }
    game.sfx?.play?.('ring');
    game.addChronicle?.('heroes', `Forged Legendary: ${art.name}`, `In Year ${game.worldYear || 1}, the Ancient Forge birthed ${art.name} from a ${art.trophyLabel}!`);
    game.showBanner?.(art.icon, `LEGENDARY FORGED: ${art.name} equipped on Hero t101s!`);
    game.updateHUD?.();
    game.updateInspector?.();
    this.renderPanel(game);
    return true;
  }

  renderPanel(game) {
    if (typeof document === 'undefined' || !game) return;
    const skillsEl = document.getElementById('rpgSkillsGrid');
    const forgeEl = document.getElementById('rpgArtifactsGrid');
    const trophyEl = document.getElementById('rpgTrophySummary');
    if (trophyEl) {
      trophyEl.textContent = `Trophies: 🦣 Ivory:${this.trophies.titan_ivory} • 🔥 Magma:${this.trophies.magma_heart} • 🌊 Scale:${this.trophies.leviathan_scale} • ⚡ Pinion:${this.trophies.storm_pinion}`;
    }
    if (skillsEl) {
      skillsEl.innerHTML = SKILL_TREE.map((s) => {
        const done = this.unlockedSkills.has(s.id);
        return `<div class="bg-stone-900/80 border ${done ? 'border-emerald-400' : 'border-stone-700'} rounded-lg p-2 flex flex-col justify-between gap-1">
          <div class="text-[11px] font-bold ${done ? 'text-emerald-300' : 'text-amber-200'}">${s.icon} ${s.name}</div>
          <div class="text-[9px] text-stone-400">${s.branch} — ${s.desc}</div>
          <button onclick="game.unlockHeroSkill('${s.id}')" class="${done ? 'wood-btn' : 'ring-btn'} px-2 py-0.5 rounded text-[10px] font-bold mt-1">${done ? '✓ Mastered' : `Unlock (${s.costGold}🪙)`}</button>
        </div>`;
      }).join('');
    }
    if (forgeEl) {
      forgeEl.innerHTML = LEGENDARY_ARTIFACTS.map((a) => {
        const done = this.forgedArtifacts.has(a.id);
        const have = this.trophies[a.trophyKey] || 0;
        return `<div class="bg-stone-900/80 border ${done ? 'border-yellow-400' : 'border-amber-700/50'} rounded-lg p-2 flex flex-col justify-between gap-1">
          <div class="text-[11px] font-bold text-yellow-300">${a.icon} ${a.name}</div>
          <div class="text-[9px] text-stone-300">${a.desc}</div>
          <button onclick="game.forgeLegendaryArtifact('${a.id}')" class="${done ? 'wood-btn' : 'imperial-btn'} px-2 py-0.5 rounded text-[10px] font-bold mt-1">${done ? '👑 Equipped' : `Forge (${a.costGold}🪙 + 1 ${a.trophyLabel} [${have}])`}</button>
        </div>`;
      }).join('');
    }
  }
}
