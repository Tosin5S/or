import {
    WORLD_W, WORLD_H, RIVER_Y, CONTINENTS, AGE_EPOCHS,
    FIGHTING_STYLES, BENDING_SPECS, ARMY_FORMATIONS, BUILDING_SPECS,
    wrapX, wrapDX, wrappedDist, SpatialGrid, getEarthTerrainAt,
    getContinuousElevationAt, getTerrainSlopeAt
} from './constants.js';
import { TribalAudioEngine } from './audio.js';
import { TacticalCommandEngine } from './tactics.js';
import { SovereignSagaEngine } from './saga.js';
import { HeroDirectController } from './hero_control.js';
import { SiegeWarfareEngine } from './siege_warfare.js';
import { RpgSkillForgeEngine } from './rpg_forge.js';
import { FogAndRuinsEngine } from './fog_and_ruins.js';
import { ArenaAndMapsEngine } from './arena_and_maps.js';
import { uiMethods } from './ui.js';
import { rendererMethods } from './renderer.js';

function clampDryLandY(y, minY = 1480, maxY = 2850, riverBuffer = 86) {
  const clamped = Math.max(minY, Math.min(maxY, y));
  if (Math.abs(clamped - RIVER_Y) < riverBuffer) {
    return clamped < RIVER_Y ? RIVER_Y - riverBuffer : RIVER_Y + riverBuffer;
  }
  return clamped;
}

export class PrehistoricPlanetaryGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.minimapCanvas = document.getElementById('minimapCanvas');
        this.minimapCtx = this.minimapCanvas ? this.minimapCanvas.getContext('2d') : null;
        this.sfx = new TribalAudioEngine();
        this._tactics = new TacticalCommandEngine();
        this._saga = new SovereignSagaEngine();
        this._heroControl = new HeroDirectController();
        this._siege = new SiegeWarfareEngine();
        this._rpgForge = new RpgSkillForgeEngine();
        this._fogRuins = new FogAndRuinsEngine();
        this._arenaMaps = new ArenaAndMapsEngine();
        this.totalEnemyKills = 0;
        this.photoMode = false;
        this.autoSolarCycle = false;
        this.spatialGrid = new SpatialGrid(260);

        this.resources = { food: 520, wood: 460, stone: 380, gold: 320, weapons: 28 };
        this.housedRelics = 1;
        this.empirePopBillions = 1.45;
        this.ageLevel = 0;

        this.maxBrowserAgents = 500;
        this.taxRate = 0.20;
        this.totalTaxesCollected = 0;
        this.globalTaxTimer = 8.0;
        this.globalFreeWill = true;
        this.freeBuildMode = false;
        this.simSpeed = 1;
        this.blueprints = [
            { id: 'bp_treehouse', category: 'house', name: 'Treehouse Sanctuary', icon: '🌳', color: '#4ade80', components: ['timber', 'crystal'], builtCount: 0 },
            { id: 'bp_obelisk', category: 'structure', name: 'Crystal Obelisk', icon: '🔮', color: '#38bdf8', components: ['stone', 'crystal', 'gold'], builtCount: 0 },
            { id: 'bp_sunblade', category: 'tool', name: 'Obsidian Sunblade', icon: '🗡️', color: '#f59e0b', components: ['metal', 'crystal'], builtCount: 0 },
            { id: 'bp_phoenix', category: 'magic', name: 'Phoenix Nova', icon: '🔥', color: '#f43f5e', components: ['crystal', 'gold'], builtCount: 0 }
        ];
        try {
            const savedBps = localStorage.getItem('prehistoric_tribes_blueprints_v1');
            if (savedBps) {
                const parsed = JSON.parse(savedBps);
                if (Array.isArray(parsed) && parsed.length > 0) this.blueprints = parsed;
            }
        } catch (e) {}
        this.keysDown = new Set();
        this.musicEnabled = false;
        this.sfx.musicEnabled = false;
        this.musicBeatTimer = 0;

        this.cam = {
            x: 820,
            y: 2310,
            zoom: 1.04,
            targetX: 820,
            targetY: 2310,
            targetZoom: 1.04,
            minZoom: 0.08,
            maxZoom: 3.80,
            zoomPresetIndex: 1,
            followSelected: false,
            tiltScale: 0.82,
            tiltMode: 0,
            shakeTimer: 0,
            shakeIntensity: 0
        };
        this.globeMode = false;
        this.globeYaw = -0.6;
        this.globePitch = 0.22;
        this.duelCamActive = false;

        this.lightingMode = 0;
        this.hd2dEnabled = true;
        this.greatCometTimer = 0;
        this.globalTimeSlowTimer = 0;

        this.boxSelectMode = false;
        this.lassoRect = null;
        this.weatherMode = 0;
        this.weatherParticles = [];
        this.generationalBirthTimer = 11.0;
        this.totalTribesFounded = 0;
        this.totalTribeMigrations = 0;
        this.totemMonuments = [];
        this.worldYear = 1;
        this.oneRing = {
            bearerId: null,
            x: 780,
            y: 2320,
            dropped: false,
            history: []
        };
        this.chronicles = {
            ring: [],
            heroes: [],
            empires: []
        };
        this.activeChronicleBook = 'ring';
        this.autoSaveTimer = 60.0;

        this.ringControlSpareMode = true;
        this.heroTeleportOnTap = true;
        this.squadSelectActive = false;
        this.formationIndex = 0;
        this.selectedIds = [];
        this.selectedBuildingId = null;
        this.nextId = 1;

        this.heroArtifacts = {
            wraithCrown: true,
            twinRingBlades: true,
            shadowDrakeWings: true,
            eyeOfDominion: false
        };
        this.researchedTechs = {
            repeatingBows: false,
            mithrilPhalanx: false,
            subElemental: true,
            imperialTaxCarts: false
        };

        this.buildings = [];
        this.resourcesNodes = [];
        this.villagers = [];
        this.enemies = [];
        this.worldBosses = [];
        this.siegeEngines = [];
        this.warGalleys = [];
        this.aiPlayers = [];
        this.mithrilCaverns = [];
        this.stoneBridges = [];
        this.cliffRamps = [];
        this.biomeFeatures = [];

        this.projectiles = [];
        this.embeddedArrows = [];
        this.slashRibbons = [];
        this.clashSparks = [];
        this.afterimages = [];
        this.parryRings = [];
        this.sonicRings = [];
        this.fallingMeteors = [];
        this.blackHoles = [];
        this.dyingUnits = [];
        this.floatTexts = [];
        this.riverFish = [];
        this.windVx = 12;
        this.windVy = 4;

        this.time = 0;
        this.fps = 60;
        this._fpsFrames = 0;
        this._fpsAccum = 0;

        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.initFreshPlanet();
        this.bindInputEvents();
        this.updateHUD();
        this.updateInspector();
        this.updateZoomHUD();
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        if (this._renderer3d) {
            this._renderer3d.resize(this.canvas.width, this.canvas.height);
        }
    }

    getContinentAt(x) {
        const wx = wrapX(x);
        for (let i = 0; i < CONTINENTS.length; i++) {
            if (wx >= CONTINENTS[i].xStart && wx < CONTINENTS[i].xEnd) return CONTINENTS[i];
        }
        return CONTINENTS[0];
    }

    isPointOnBridge(x, y) {
        for (let i = 0; i < this.stoneBridges.length; i++) {
            const br = this.stoneBridges[i];
            if (Math.abs(wrapDX(br.x, x)) < 54 && Math.abs(y - RIVER_Y) < 62) return true;
        }
        return false;
    }

    isInWater(x, y) {
        if (this.isPointOnBridge(x, y)) return false;
        if (Math.abs(y - RIVER_Y) < 58) return true;
        return getEarthTerrainAt(x, y).isOcean;
    }

    getTerrainElevation(x, y) {
        if (this.isPointOnBridge(x, y)) return 10;
        return getContinuousElevationAt(x, y);
    }

    createVillager(x, y, name, isT101s = false) {
        const styles = ['berserker', 'phalanx', 'kungfu', 'archery', 'juggernaut'];
        const professions = [
            { title: 'Timber Lumberjack', wage: 6, icon: '🪓' },
            { title: 'Megalith Miner',    wage: 7, icon: '⛏️' },
            { title: 'Gold Prospector',   wage: 10,icon: '🪙' },
            { title: 'Sabre-Rib Hunter',  wage: 6, icon: '🍖' },
            { title: 'Master Blacksmith', wage: 9, icon: '⚒️' },
            { title: 'Caravan Merchant',  wage: 11,icon: '⚖️' },
            { title: 'Imperial Guard',    wage: 8, icon: '🛡️' }
        ];
        const archetypes = [
            { id: 'defender', name: '🦁 Valiant Defender' },
            { id: 'tycoon',   name: '💎 Merchant Tycoon' },
            { id: 'explorer', name: '🧭 Curious Explorer' },
            { id: 'social',   name: '🤝 Social Harmonizer' },
            { id: 'artisan',  name: '🔨 Master Artisan' },
            { id: 'zealot',   name: '🔥 Martial Zealot' }
        ];
        const prof = isT101s
            ? { title: 'Sovereign Ring-Lord', wage: 45, icon: '💍' }
            : professions[Math.floor(Math.random() * professions.length)];
        const arch = isT101s
            ? { id: 'sovereign', name: '👑 Ring Sovereign' }
            : archetypes[Math.floor(Math.random() * archetypes.length)];

        return {
            id: this.nextId++,
            name: name || `Citizen-${this.nextId}`,
            x: wrapX(x),
            y: Math.max(1320, Math.min(WORLD_H - 180, y)),
            vx: 0,
            vy: 0,
            facing: 1,
            isT101s,
            isWraith: false,
            isShadowClone: false,
            cloneLife: 0,
            hp: isT101s ? 280 : 210,
            maxHp: isT101s ? 280 : 210,
            attack: isT101s ? 30 : 24,
            fightingStyle: isT101s ? 'berserker' : styles[Math.floor(Math.random() * styles.length)],
            bender: isT101s ? 'fire' : (Math.random() < 0.28 ? ['fire', 'water', 'earth', 'air'][Math.floor(Math.random() * 4)] : null),
            skySoar: false,
            invincible: false,
            lightningSpeed: false,
            mountType: null,
            age: isT101s ? 26 : (18 + Math.floor(Math.random() * 14)),
            maxAge: isT101s ? 115 : (72 + Math.floor(Math.random() * 24)),
            kills: 0,
            hasOneRing: false,
            canSwim: isT101s ? true : (Math.random() < 0.55),
            childScale: 1.0,
            profession: prof.title,
            wage: prof.wage,
            profIcon: prof.icon,
            walletGold: isT101s ? 500 : Math.floor(25 + Math.random() * 55),
            taxPaidTotal: 0,
            gearLevel: isT101s ? 5 : 1,
            econTimer: 2 + Math.random() * 4,
            archetype: arch,
            mindDesire: isT101s ? '👑 Expanding Ring Dominion' : `${prof.icon} Working as ${prof.title}`,
            thoughtBubble: isT101s ? '💍 One Ring Eternal!' : `${prof.icon} Ready!`,
            thoughtTimer: 3.5,
            hunger: Math.random() * 35,
            energy: isT101s ? 100 : 82,
            o2Breath: 100,
            socialNeed: Math.random() * 40,
            joy: isT101s ? 100 : Math.floor(68 + Math.random() * 28),
            anger: isT101s ? 0 : Math.floor(Math.random() * 18),
            loyalty: isT101s ? 100 : Math.floor(72 + Math.random() * 26),
            ambition: isT101s ? 100 : Math.floor(35 + Math.random() * 62),
            fear: 0,
            emotionIcon: isT101s ? '👑' : '😄',
            emotionLabel: isT101s ? 'Sovereign' : 'Joyful',
            tribeId: 'player',
            tribeName: 'Aethelgard Empire',
            tribeColor: '#0f766e',
            partnerName: null,
            directOrderTimer: 0,
            mindTimer: 1.5 + Math.random() * 3.5,
            targetX: null,
            targetY: null,
            targetEntity: null,
            attackCooldown: 0,
            comboStep: 0,
            swingAnim: 0,
            dodgeAnim: 0,
            dodgeType: 'backflip',
            blockAnim: 0,
            walkPhase: Math.random() * 10
        };
    }

    createEnemyRaider(x, y, name, isBoss = false, aiOwnerId = null) {
        const styles = ['berserker', 'phalanx', 'kungfu', 'archery', 'juggernaut'];
        return {
            id: this.nextId++,
            name: name || 'Ashland Raider',
            x: wrapX(x),
            y,
            facing: -1,
            isBoss,
            aiOwnerId,
            age: isBoss ? 48 : (20 + Math.floor(Math.random() * 16)),
            maxAge: isBoss ? 140 : (70 + Math.floor(Math.random() * 20)),
            kills: 0,
            hasOneRing: false,
            canSwim: isBoss ? true : (Math.random() < 0.45),
            childScale: 1.0,
            hp: isBoss ? 1650 : 190,
            maxHp: isBoss ? 1650 : 190,
            attack: isBoss ? 52 : 19,
            fightingStyle: styles[Math.floor(Math.random() * styles.length)],
            bender: Math.random() < 0.35 ? ['fire', 'earth', 'water', 'air'][Math.floor(Math.random() * 4)] : null,
            controlledByRing: false,
            walkPhase: Math.random() * 10,
            attackCooldown: 0,
            swingAnim: 0,
            hitFlash: 0
        };
    }

    initFreshPlanet() {
        // Player Home Buildings
        const homeBuildings = [
            { type: 'town_center', x: 780,  y: 2320 },
            { type: 'hut',         x: 640,  y: 2240 },
            { type: 'hut',         x: 690,  y: 2420 },
            { type: 'sawmill',     x: 560,  y: 2330 },
            { type: 'quarry',      x: 520,  y: 2190 },
            { type: 'kitchen',     x: 880,  y: 2410 },
            { type: 'forge',       x: 920,  y: 2250 },
            { type: 'barracks',    x: 990,  y: 2340 },
            { type: 'shrine',      x: 770,  y: 2170 },
            { type: 'tower',       x: 1090, y: 2260 },
            { type: 'tower',       x: 1090, y: 2410 },
            { type: 'gatehouse',   x: 1140, y: 2335 },
            { type: 'shipyard',    x: 820,  y: 2108 },
            { type: 'market',      x: 680,  y: 2330 }
        ];
        homeBuildings.forEach(b => {
            const spec = BUILDING_SPECS[b.type];
            this.buildings.push({
                id: this.nextId++,
                type: b.type,
                name: spec.name,
                icon: spec.icon,
                x: b.x,
                y: b.y,
                hp: spec.hp,
                maxHp: spec.hp,
                radius: spec.radius,
                owner: 'player',
                shootTimer: 0
            });
        });

        // Bridges, Cliff Ramps & Mithril Caverns across all 6 Ultra-Massive Continents (576,000 x 96,000)
        for (let c = 0; c < CONTINENTS.length; c++) {
            const base = CONTINENTS[c].xStart;
            for (let b = 0; b < 12; b++) {
                this.stoneBridges.push({ x: base + 1200 + b * 8000, y: RIVER_Y });
            }
            for (let r = 0; r < 10; r++) {
                this.cliffRamps.push({ x: base + 1500 + r * 9500, y: 1680 });
            }
            this.mithrilCaverns.push({
                id: this.nextId++,
                name: `${CONTINENTS[c].name} Mithril Cavern`,
                x: base + 1400,
                y: 1540,
                mithrilReserve: 450
            });
            this.biomeFeatures.push({
                x: base + 3200,
                y: 3600,
                biome: CONTINENTS[c].biome
            });

            // Starter resource cluster near each continent's capital
            for (let s = 0; s < 16; s++) {
                const rType = s % 3 === 0 ? 'gold' : (s % 2 === 0 ? 'stone' : 'tree');
                this.resourcesNodes.push({
                    id: this.nextId++,
                    type: rType,
                    x: base + 320 + (s * 137) % 1600,
                    y: 2120 + (s * 193) % 900,
                    amount: 350
                });
            }

            // Wilderness Forests, Stone & Gold Veins across the 96,000 x 94,000 continent
            for (let n = 0; n < 104; n++) {
                const rType = n % 3 === 0 ? 'gold' : (n % 2 === 0 ? 'stone' : 'tree');
                this.resourcesNodes.push({
                    id: this.nextId++,
                    type: rType,
                    x: base + 400 + (n * 7919) % 95000,
                    y: 1460 + (n * 12497) % 90000,
                    amount: 350
                });
            }
        }

        // Hero t101s + 119 Autonomous Citizens (120 Total Starting Population)
        const hero = this.createVillager(840, 2330, 't101s', true);
        this.villagers.push(hero);
        this.selectedIds = [hero.id];
        this.equipOneRing(hero, 'Forged & claimed at the dawn of Aethelgard', true);
        this.addChronicle('heroes', 'Rise of Sovereign t101s', 't101s rose in the Cradle of Aethelgard, bearing the One Ring. Yet even heroes are mortal — should t101s fall, a new legend will begin.');
        this.addChronicle('empires', 'Founding of Aethelgard Empire', 'The Aethelgard Empire united 120 pioneers along the Sacred River, surrounded by rival tribes across 6 continents.');

        const firstNames = [
            'Ayla', 'Torak', 'Kael', 'Zuko', 'Korra', 'Toph', 'Sokka', 'Katara',
            'Bolin', 'Mako', 'Lin', 'Suyin', 'Kyoshi', 'Roku', 'Aang', 'Tenzin',
            'arok', 'Bryn', 'Vael', 'Dax', 'Nia', 'Orin', 'Sora', 'Kira'
        ];
        for (let i = 1; i < 120; i++) {
            const homeCluster = i < 72;
            const vx = homeCluster
                ? 540 + (i * 37) % 620
                : ((i * 193) % WORLD_W);
            const vy = homeCluster
                ? 2140 + (i * 53) % 440
                : 1520 + (i * 89) % 1280;
            const nm = `${firstNames[i % firstNames.length]}-${i}`;
            const v = this.createVillager(vx, vy, nm, false);
            if (i % 7 === 0) v.partnerName = `${firstNames[(i + 1) % firstNames.length]}-${i + 1}`;
            this.villagers.push(v);
        }

        // Siege Engines & Naval War Galleys
        this.siegeEngines.push({
            id: this.nextId++,
            type: 'trebuchet',
            name: 'Counterweight Trebuchet',
            x: 1035,
            y: 2300,
            shootTimer: 0
        });
        this.siegeEngines.push({
            id: this.nextId++,
            type: 'ram',
            name: 'Mammoth-Skull Battering Ram',
            x: 1055,
            y: 2375,
            shootTimer: 0
        });
        this.warGalleys.push({
            id: this.nextId++,
            name: 'Dragon-Fire War Galley I',
            x: 840,
            y: RIVER_Y,
            vx: 38,
            shootTimer: 0
        });
        this.warGalleys.push({
            id: this.nextId++,
            name: 'Dragon-Fire War Galley II',
            x: 2450,
            y: RIVER_Y,
            vx: -34,
            shootTimer: 0
        });

        // River Fish & Weather Particles
        for (let f = 0; f < 40; f++) {
            this.riverFish.push({
                x: Math.random() * WORLD_W,
                y: RIVER_Y + (Math.random() - 0.5) * 48,
                speed: 22 + Math.random() * 28
            });
        }
        for (let wp = 0; wp < 95; wp++) {
            this.weatherParticles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                speedX: -60 - Math.random() * 40,
                speedY: 260 + Math.random() * 140,
                size: 1.5 + Math.random() * 2.5
            });
        }

        // 5 Autonomous AI Players Across Continents 1-5
        const aiSpecs = [
            { id: 1, name: 'Emperor Sundiata', tribe: 'Sun-Spear Dynasty',   cont: 1, stance: 'neutral', color: '#facc15', icon: '☀️' },
            { id: 2, name: 'Fire-Lord Ozaius', tribe: 'Ashland Fire Nation', cont: 2, stance: 'hostile', color: '#f97316', icon: '🔥' },
            { id: 3, name: 'Grandmaster Mei',  tribe: 'Jade Lotus Order',    cont: 3, stance: 'allied',  color: '#34d399', icon: '🥋' },
            { id: 4, name: 'Chieftain Ymir',   tribe: 'Frost-Tusk Clan',     cont: 4, stance: 'neutral', color: '#38bdf8', icon: '❄️' },
            { id: 5, name: 'Warlord Skarr',    tribe: 'Crimson Skull Horde', cont: 5, stance: 'hostile', color: '#f43f5e', icon: '💀' }
        ];
        aiSpecs.forEach(ai => {
            const capX = CONTINENTS[ai.cont].xStart + 820;
            const capY = 2320;
            this.aiPlayers.push({
                ...ai,
                x: capX,
                y: capY,
                ageLevel: 1,
                gold: 260,
                tributeTimer: 12,
                devTimer: 9 + ai.cont * 2,
                crusadeTimer: 16 + ai.cont * 3,
                diplomacyTimer: 18 + ai.cont * 3,
                relationScore: ai.stance === 'allied' ? 55 : (ai.stance === 'hostile' ? -60 : 5),
                diplomacyReason: ai.stance === 'allied' ? 'Ancient Pact' : (ai.stance === 'hostile' ? 'Covets the One Ring' : 'Cautious Independence'),
                warGoal: ai.stance === 'hostile' ? 'Seize the One Ring' : 'Develop Realm',
                fallen: false
            });
            this.buildings.push({
                id: this.nextId++,
                type: 'town_center',
                name: `${ai.tribe} Capital`,
                icon: ai.icon,
                x: capX,
                y: capY,
                hp: 2100,
                maxHp: 2100,
                radius: 52,
                owner: ai.id,
                shootTimer: 0
            });
            for (let r = 0; r < 5; r++) {
                this.enemies.push(this.createEnemyRaider(
                    capX + (r - 2) * 45,
                    capY + 75,
                    `${ai.tribe} Guard`,
                    false,
                    ai.id
                ));
            }
        });

        // Immediate Ashland Vanguard Raiders near Player Watchtower for instant action
        for (let r = 0; r < 6; r++) {
            this.enemies.push(this.createEnemyRaider(
                1240 + r * 36,
                2290 + (r % 3) * 44,
                `Ashland Vanguard #${r + 1}`,
                false,
                2
            ));
        }

        // 4 Colossal Prehistoric World Bosses
        const bossSpecs = [
            { name: '🦖 Elder Titan Mammoth',     x: 125000, y: 18000 },
            { name: '🌋 Ashland Magma Behemoth',  x: 242000, y: 32000 },
            { name: '🐉 Abyssal River Leviathan', x: 348000, y: RIVER_Y },
            { name: '🦅 Celestial Thunder-Roc',   x: 464000, y: 1620 }
        ];
        bossSpecs.forEach(b => {
            const boss = this.createEnemyRaider(b.x, b.y, b.name, true, null);
            this.worldBosses.push(boss);
            this.enemies.push(boss);
        });
    }


    cycleWeather() {
        this.weatherMode = (this.weatherMode + 1) % 5;
        const names = ['Clear Sky', 'Monsoon Rain', 'Volcanic Ash', 'Boreal Blizzard', 'Ring Eclipse'];
        const descs = [
            '☀️ Clear Skies across the 6 Continents!',
            '🌧️ Monsoon Rainstorm! Waterbenders gain +35% Attack & Crops flourish!',
            '🌋 Volcanic Ash-Storm! Firebenders gain +35% Attack!',
            '❄️ Boreal Blizzard! Enemy Raiders slowed by 20%!',
            '🌑 Crimson One Ring Eclipse! Hero t101s & Bloodbending deal +50% Sovereign Damage!'
        ];
        const el = document.getElementById('weatherBtnText');
        if (el) el.textContent = names[this.weatherMode];
        this.showBanner('🌦️', descs[this.weatherMode]);
    }

    toggleMountForSelected() {
        const mounts = [null, 'warhorse', 'mammoth', 'sabre', 'drake'];
        const labels = ['On Foot', '🐎 Armored Warhorse', '🦣 War-Mammoth', '🐅 Armored Sabre-Cat', '🐉 Crimson Sky-Drake'];
        let changed = 0;
        const targets = this.selectedIds.length > 0
            ? this.villagers.filter(v => this.selectedIds.includes(v.id))
            : [];
        const resolvedTargets = targets.length > 0 ? targets : [this.getSelectedUnit()].filter(Boolean);
        let nextMount = 'mammoth';
        resolvedTargets.forEach((u, idx) => {
            if (idx === 0) {
                const curIdx = mounts.indexOf(u.mountType || null);
                nextMount = mounts[(curIdx + 1) % mounts.length];
            }
            const wasDrake = u.mountType === 'drake';
            u.mountType = nextMount;
            if (nextMount === 'drake') u.skySoar = true;
            else if (wasDrake && !u.hasOneRing && !u.isWraith) u.skySoar = false;
            changed++;
        });
        const labelName = labels[mounts.indexOf(nextMount)];
        this.sfx.play('horn');
        this.updateInspector();
        this.showBanner('🦣', `Equipped ${changed} Unit(s) with Mount: ${labelName}!`);
    }

    issueCitizenStimulus() {
        if (this.resources.gold < 60) {
            this.showBanner('⚠️', 'Need 60🪙 Imperial Gold to fund a Citizen Stimulus Grant!');
            return;
        }
        this.resources.gold -= 60;
        this.villagers.forEach(u => {
            u.walletGold = (u.walletGold || 0) + 15;
            u.thoughtBubble = '🏦 +15🪙 Stimulus!';
            u.thoughtTimer = 3.2;
        });
        this.sfx.play('ring');
        this.updateHUD();
        this.renderEconomyPanel();
        this.showBanner('🏦', 'Imperial Sovereign Bank distributed +15🪙 Gold to every Citizen Wallet!');
    }


    executeTeleportJump(u, destX, destY, label = '🌀 TELEPORT!') {
        const startX = u.x;
        const startY = u.y;
        for (let s = 0; s <= 5; s++) {
            const t = s / 5;
            this.afterimages.push({
                x: wrapX(startX + wrapDX(startX, destX) * t),
                y: startY + (destY - startY) * t,
                color: u.isT101s ? '#f43f5e' : '#38bdf8',
                alpha: 0.75,
                life: 0.45
            });
        }
        this.parryRings.push({ x: startX, y: startY, radius: 8, maxRadius: 52, color: '#facc15', life: 0.35 });
        u.x = wrapX(destX);
        u.y = Math.max(1320, Math.min(WORLD_H - 180, destY));
        this.parryRings.push({ x: u.x, y: u.y, radius: 10, maxRadius: 64, color: '#f43f5e', life: 0.45 });
        this.spawnFloatText(u.x, u.y - 36, label, '#fde047');
        this.sfx.play('ring');
    }

    getSelectedUnit() {
        return this.villagers.find(v => this.selectedIds.includes(v.id)) || this.villagers[0];
    }

    getFriendlyRingBearer() {
        const bearer = this.getRingBearer();
        if (bearer && this.villagers.includes(bearer)) return bearer;
        return null;
    }

    requireRingBearer(actionName = 'Ring power') {
        const bearer = this.getFriendlyRingBearer();
        if (!bearer) {
            this.showBanner('💍', `No human wears the One Ring! Reclaim & equip the Ring to use ${actionName}.`);
            return null;
        }
        return bearer;
    }

    focusHeroT101s() {
        const bearer = this.getRingBearer() || this.villagers.find(v => v.isT101s);
        this.globeMode = false;
        if (bearer) {
            if (this.villagers.includes(bearer)) this.selectedIds = [bearer.id];
            this.cam.targetX = bearer.x;
            this.cam.targetY = bearer.y;
            this.updateInspector();
            this.showBanner('💍', `Camera centered on Ring-Bearer ${bearer.name}!`);
        } else if (this.oneRing.dropped) {
            this.cam.targetX = this.oneRing.x;
            this.cam.targetY = this.oneRing.y;
            this.showBanner('💍', 'Camera centered on the unclaimed One Ring!');
        }
    }

    toggleSquadSelection() {
        const hero = this.getFriendlyRingBearer() || this.villagers.find(v => v.isT101s) || this.villagers[0];
        if (!hero) return;
        if (!this.squadSelectActive) {
            this.squadSelectActive = true;
            const nearby = this.villagers
                .filter(v => wrappedDist(v.x, v.y, hero.x, hero.y) < 520)
                .slice(0, 18)
                .map(v => v.id);
            this.selectedIds = nearby.length ? nearby : [hero.id];
            this.showBanner('🔲', `Selected Strike Squad (${this.selectedIds.length} Warriors) around ${hero.name}!`);
        } else {
            this.squadSelectActive = false;
            this.selectedIds = [hero.id];
            this.showBanner('💍', `Focused Selection on ${hero.name}.`);
        }
        const el = document.getElementById('squadBtnLabel');
        if (el) el.textContent = `Squad (${this.selectedIds.length})`;
        this.updateInspector();
    }

    toggleGlobalFreeWill() {
        this.globalFreeWill = !this.globalFreeWill;
        const el = document.getElementById('freeWillBtnLabel');
        if (el) el.textContent = `Free Will: ${this.globalFreeWill ? 'ON' : 'OFF'}`;
        this.showBanner('🧠', this.globalFreeWill
            ? 'Autonomous Free Will ON: All citizens think, work, socialize, train & build homes on their own!'
            : 'Direct Command Mode: Citizens await your direct tactical orders.');
    }

    toggleHeroTeleport() {
        this.heroTeleportOnTap = !this.heroTeleportOnTap;
        const el = document.getElementById('teleportBtnText');
        if (el) el.textContent = `Teleport: ${this.heroTeleportOnTap ? 'ON' : 'OFF'}`;
    }

    triggerHeroTeleport() {
        const hero = this.requireRingBearer('Flash Teleport');
        if (!hero) return;
        this.heroTeleportOnTap = !this.heroTeleportOnTap;
        const el = document.getElementById('teleportBtnText');
        if (el) el.textContent = `Teleport: ${this.heroTeleportOnTap ? 'ON' : 'OFF'}`;
        let nearest = null;
        let bestD = 999999;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (e.controlledByRing) continue;
            const d = wrappedDist(hero.x, hero.y, e.x, e.y);
            if (d < bestD) {
                bestD = d;
                nearest = e;
            }
        }
        if (nearest && bestD < 950) {
            this.executeTeleportJump(hero, nearest.x - 32, nearest.y, '⚡ FLASH TELEPORT AMBUSH!');
            this.performUnitAttack(hero, nearest);
        }
        this.updateInspector();
    }

    toggleHeroInvincibility() {
        const hero = this.requireRingBearer('Ring Invincibility');
        if (!hero) return;
        hero.invincible = !hero.invincible;
        if (hero.invincible) hero.hp = hero.maxHp;
        const el = document.getElementById('invincibleBtnText');
        if (el) el.textContent = `Invincible: ${hero.invincible ? 'ON' : 'OFF'}`;
        this.spawnFloatText(hero.x, hero.y - 38, hero.invincible ? '🛡️ ONE RING INVINCIBLE!' : '🛡️ MORTAL STANCE', '#fde047');
        this.updateInspector();
    }

    toggleHeroLightningSpeed() {
        const hero = this.requireRingBearer('Lightning Speed');
        if (!hero) return;
        hero.lightningSpeed = !hero.lightningSpeed;
        const el = document.getElementById('lightningSpdBtnText');
        if (el) el.textContent = `Lightning Spd: ${hero.lightningSpeed ? 'ON' : 'OFF'}`;
        this.spawnFloatText(hero.x, hero.y - 38, hero.lightningSpeed ? '⚡ HYPER-LIGHTNING SPEED!' : '⚡ NORMAL SPEED', '#38bdf8');
        this.updateInspector();
    }

    triggerOneRingTimeDome() {
        const hero = this.requireRingBearer('Time-Dilation');
        if (!hero) return;
        this.globalTimeSlowTimer = 14.0;
        this.parryRings.push({ x: hero.x, y: hero.y, radius: 15, maxRadius: 260, color: '#c084fc', life: 0.9 });
        this.spawnFloatText(hero.x, hero.y - 42, '⏳ WORLD TIME SLOWED (12% SPEED)!', '#e879f9');
        this.sfx.play('ring');
        this.showBanner('⏳', `${hero.name} unleashed One Ring Time-Dilation: enemies slowed to 12% speed for 14s!`);
    }

    triggerShadowCloneLegion() {
        const hero = this.requireRingBearer('Shadow-Clones');
        if (!hero) return;
        for (let c = 0; c < 6; c++) {
            const ang = (c / 6) * Math.PI * 2;
            const clone = this.createVillager(
                hero.x + Math.cos(ang) * 65,
                hero.y + Math.sin(ang) * 45,
                `${hero.name} Shadow-Clone #${c + 1}`,
                false
            );
            clone.isShadowClone = true;
            clone.cloneLife = 18.0;
            clone.fightingStyle = 'onering';
            clone.bender = 'avatar';
            clone.lightningSpeed = true;
            clone.invincible = true;
            clone.attack = 46;
            this.villagers.push(clone);
        }
        this.sfx.play('ring');
        this.showBanner('👥', `${hero.name} split into 6 Hyper-Speed Lightning Shadow-Clones for 18s!`);
    }

    triggerBlackHoleSingularity() {
        const hero = this.requireRingBearer('Black Hole Singularity');
        if (!hero) return;
        this.blackHoles.push({
            x: wrapX(hero.x + hero.facing * 140),
            y: hero.y,
            radius: 175,
            life: 6.5
        });
        this.sfx.play('ring');
        this.showBanner('🕳️', `${hero.name} unleashed a Gravitational Black Hole Singularity!`);
    }

    summonRingWraiths() {
        const hero = this.requireRingBearer('Ring-Wraiths');
        if (!hero) return;
        for (let w = 0; w < 3; w++) {
            const wraith = this.createVillager(
                hero.x + (w - 1) * 55,
                hero.y - 35,
                `Ring-Wraith Fellbeast #${w + 1}`,
                false
            );
            wraith.isWraith = true;
            wraith.skySoar = true;
            wraith.lightningSpeed = true;
            wraith.fightingStyle = 'berserker';
            wraith.attack = 48;
            wraith.maxHp = 460;
            wraith.hp = 460;
            this.villagers.push(wraith);
        }
        this.sfx.play('horn');
        this.updateHUD();
        this.showBanner('🐉', 'Summoned 3 Flying Ring-Wraith Fellbeast Knights!');
    }

    toggleHeroSkySoar() {
        const u = this.requireRingBearer('Sky-Soar');
        if (!u) return;
        u.skySoar = !u.skySoar;
        const el = document.getElementById('soarBtnText');
        if (el) el.textContent = u.skySoar ? 'Soaring' : 'Grounded';
        this.spawnFloatText(u.x, u.y - 34, u.skySoar ? '🪽 SKY-SOARING!' : '🦶 GROUNDED', '#fde047');
        this.updateInspector();
    }

    toggleRingControlMode() {
        this.ringControlSpareMode = !this.ringControlSpareMode;
        const el = document.getElementById('controlModeBtnText');
        if (el) el.textContent = this.ringControlSpareMode ? 'Control: Spare' : 'Control: Slay';
        this.showBanner('👑', this.ringControlSpareMode
            ? 'Non-Lethal Bloodbending Active: t101s spares & puppets enemy humans instead of killing them!'
            : 'Lethal Bloodbending Active: t101s crushes enemies with full force.');
    }

    triggerOneRingDominion() {
        const hero = this.requireRingBearer('One Ring Dominion');
        if (!hero) return;
        this.parryRings.push({ x: hero.x, y: hero.y, radius: 12, maxRadius: 280, color: '#f43f5e', life: 0.75 });
        this._physicsEngine?.addDirectionalShake(12, 0, -1, 0.052);
        this._physicsEngine?.impulseTreesRadial(this, hero.x, hero.y, 260, 2.5);
        let captured = 0;
        this.enemies.forEach(e => {
            if (!this.isEnemyHostileToPlayer(e)) return;
            if (wrappedDist(hero.x, hero.y, e.x, e.y) < 340) {
                if (this.ringControlSpareMode && !e.isBoss) {
                    e.controlledByRing = true;
                    e.hp = e.maxHp;
                    captured++;
                } else {
                    e.hp -= 140;
                    e.hitFlash = 0.25;
                    if (e.hp <= 0) this.recordUnitKill(hero, e, `Vanquished by ${hero.name}'s One Ring Dominion`, true);
                }
            }
        });
        this.sfx.play('ring');
        this.updateInspector();
        this.showBanner('🩸', captured > 0
            ? `One Ring Dominion captured ${captured} enemy warriors as Blood-Puppets! Click "🤝 Recruit" to convert them.`
            : 'Unleashed Crimson One Ring Dominion Shockwave!');
    }

    recruitControlledPuppets() {
        const puppets = this.enemies.filter(e => e.controlledByRing);
        if (puppets.length === 0) {
            this.showBanner('👑', 'Use t101s Bloodbending or "🩸 Dominion" on enemy raiders first to capture puppets!');
            return;
        }
        const recruitedIds = new Set();
        puppets.forEach(p => {
            if (this.villagers.length < this.maxBrowserAgents) {
                const v = this.createVillager(p.x, p.y, `Recruited ${p.name}`, false);
                v.fightingStyle = p.fightingStyle;
                v.bender = p.bender;
                v.thoughtBubble = '👑 Loyal to t101s!';
                v.thoughtTimer = 4.0;
                this.villagers.push(v);
                recruitedIds.add(p.id);
            }
        });
        this.enemies = this.enemies.filter(e => !recruitedIds.has(e.id));
        this.sfx.play('horn');
        this.updateHUD();
        this.updateInspector();
        this.showBanner('🤝', recruitedIds.size > 0
            ? `Permanently recruited ${recruitedIds.size} Blood-Controlled Warriors as tax-paying Citizens!`
            : `Citizen Cap (${this.maxBrowserAgents}) reached — could not recruit puppets right now.`);
    }

    triggerMeteorDrop() {
        const u = this.getSelectedUnit();
        if (!u) return;
        const tx = wrapX(u.x + u.facing * 180);
        const ty = u.y;
        const isTriple = Boolean(this._rpgForge?.hasSkill?.('triple_meteor'));
        const offsets = isTriple ? [[0, 0], [-95, -28], [95, 28]] : [[0, 0]];
        for (const [ox, oy] of offsets) {
            const mx = wrapX(tx + ox);
            const my = Math.max(1340, Math.min(WORLD_H - 180, ty + oy));
            this.fallingMeteors.push({
                x: mx - 140,
                y: my - 380,
                targetX: mx,
                targetY: my,
                progress: 0
            });
        }
        this.sfx.play('horn');
        this.showBanner('☄️', isTriple ? 'TRIPLE METEOR BARRAGE — 3 Blazing Asteroids Descending from Orbit!' : 'Pulled a Blazing Prehistoric Asteroid from Orbit!');
    }

    cycleSelectedFightingStyle() {
        const keys = Object.keys(FIGHTING_STYLES);
        const u = this.getSelectedUnit();
        if (!u) return;
        const idx = (keys.indexOf(u.fightingStyle) + 1) % keys.length;
        u.fightingStyle = keys[idx];
        this.spawnFloatText(u.x, u.y - 30, `${FIGHTING_STYLES[u.fightingStyle].icon} ${FIGHTING_STYLES[u.fightingStyle].name}`, '#38bdf8');
        this.updateInspector();
    }

    awakenSelectedBender() {
        const types = ['fire', 'water', 'earth', 'air', 'avatar'];
        const u = this.getSelectedUnit();
        if (!u) return;
        const cur = types.indexOf(u.bender);
        u.bender = types[(cur + 1) % types.length];
        const spec = BENDING_SPECS[u.bender];
        this.spawnFloatText(u.x, u.y - 34, `${spec.icon} ${spec.name}!`, spec.color);
        this.updateInspector();
    }

    triggerSkyVolley() {
        const archers = this.villagers.filter(v => v.fightingStyle === 'archery' || v.isT101s).slice(0, 18);
        archers.forEach((u, idx) => {
            const targetX = wrapX(u.x + u.facing * (240 + (idx % 5) * 32));
            const targetY = u.y + ((idx % 3) - 1) * 28;
            this.spawnParabolicArrow(u, targetX, targetY, idx % 2 === 0 ? 'phoenix' : 'gale');
        });
        this.sfx.play('bow');
        this.showBanner('🏹', `Synchronized Sky-Volley loosed ${archers.length} Parabolic Feathered Arrows!`);
    }

    spawnParabolicArrow(shooter, targetX, targetY, arrowKind = 'broadhead', targetEntity = null, overrideDamage = null) {
        const dx = wrapDX(shooter.x, targetX);
        const dy = targetY - shooter.y;
        const dist = Math.max(40, Math.hypot(dx, dy));
        const gravity = 360;
        const horizSpeed = arrowKind === 'phoenix' ? 305 : (arrowKind === 'gale' ? 385 : 340);
        const flightTime = Math.max(0.28, Math.min(2.1, dist / horizSpeed));
        const startElev = this.getTerrainElevation(shooter.x, shooter.y);
        const targetElev = this.getTerrainElevation(targetX, targetY);
        const z0 = 18 + (shooter.z || 0);
        const z1 = Math.max(0, targetElev - startElev);
        // True 3D ballistic initial velocities (vx, vy, vz) solving z(T) = z0 + vz*T - 0.5*g*T^2 = z1
        const vx = dx / flightTime;
        const vy = dy / flightTime;
        const vz = (z1 - z0 + 0.5 * gravity * flightTime * flightTime) / flightTime;
        const isEnemyShot = Boolean(shooter.aiOwnerId || (Array.isArray(this.enemies) && this.enemies.includes(shooter)));
        const finalDamage = typeof overrideDamage === 'number' && Number.isFinite(overrideDamage)
            ? overrideDamage
            : (shooter.attack || 18) * (arrowKind === 'phoenix' ? 1.45 : 1.15);
        this.projectiles.push({
            isArrow: true,
            kind: arrowKind,
            arrowKind,
            owner: isEnemyShot ? 'enemy' : 'player',
            shooterId: shooter.id || null,
            shooterName: shooter.name || null,
            startX: shooter.x,
            startY: shooter.y,
            startElev,
            x: shooter.x,
            y: shooter.y,
            z: z0,
            vx,
            vy,
            vz,
            gravity,
            age: 0,
            maxFlightTime: flightTime + 0.8,
            targetX: wrapX(targetX),
            targetY,
            targetEntity,
            progress: 0,
            speed: 1 / flightTime,
            arcHeight: Math.min(165, Math.max(48, dist * 0.34)),
            damage: finalDamage,
            angle: Math.atan2(vy - vz, vx),
            trail: []
        });
    }

    triggerMartialFlightShowcase() {
        const dodges = ['backflip', 'roll', 'sidestep', 'matrix_lean', 'air_spin'];
        this.villagers.slice(0, 24).forEach((u, i) => {
            u.dodgeType = dodges[i % dodges.length];
            u.dodgeAnim = 0.65;
            u.swingAnim = 0.6;
        });
        this.sfx.play('sword');
        this.showBanner('🥋', 'Tribe Martial Arts, 360° Backflips & Supersonic Flight Kata Showcase!');
    }

    cycleArmyFormation() {
        this.formationIndex = (this.formationIndex + 1) % ARMY_FORMATIONS.length;
        const f = ARMY_FORMATIONS[this.formationIndex];
        const el = document.getElementById('formationBtnLabel');
        if (el) el.textContent = `${f.icon} ${f.name}`;
        this.showBanner(f.icon, `Army Tactical Formation set to ${f.name}!`);
    }

    focusMithrilCavern() {
        if (this.mithrilCaverns.length === 0) return;
        this._cavIdx = ((this._cavIdx || 0) + 1) % this.mithrilCaverns.length;
        const cav = this.mithrilCaverns[this._cavIdx];
        this.globeMode = false;
        this.cam.targetX = cav.x;
        this.cam.targetY = cav.y;
        this.showBanner('💎', `Viewing ${cav.name} — Tap the glowing crystal portal to delve with t101s!`);
    }

    focusWorldBoss() {
        const alive = this.worldBosses.filter(b => b.hp > 0);
        if (alive.length === 0) {
            this.showBanner('🏆', 'All 4 Colossal Prehistoric World Bosses have been conquered!');
            return;
        }
        this._bossIdx = ((this._bossIdx || 0) + 1) % alive.length;
        const b = alive[this._bossIdx];
        this.globeMode = false;
        this.cam.targetX = b.x;
        this.cam.targetY = b.y;
        this.showBanner('🦖', `Targeted World Boss: ${b.name} (${Math.ceil(b.hp)} HP)!`);
    }

    triggerGreatComet() {
        this.greatCometTimer = 18.0;
        this.sfx.play('horn');
        this.showBanner('☄️', 'The Great Comet blazes across the planet! Firebending & One Ring Damage +250% for 18s!');
    }

    advanceAge() {
        if (this.ageLevel >= AGE_EPOCHS.length - 1) {
            this.showBanner('👑', 'Your Planetary Empire has reached the pinnacle: AGE IV IMPERIAL!');
            return;
        }
        const next = AGE_EPOCHS[this.ageLevel + 1];
        if (this.resources.gold < next.costGold) {
            this.showBanner('⚠️', `Need ${next.costGold}🪙 Imperial Gold to advance to ${next.title}! Collect taxes or mine gold.`);
            return;
        }
        this.resources.gold -= next.costGold;
        this.ageLevel++;
        this.sfx.play('horn');
        this.updateHUD();
        this.showBanner('🏛️', `Advanced to ${next.title}! All settlement architecture upgraded!`);
    }

    constructBuilding(type) {
        const spec = BUILDING_SPECS[type];
        if (!spec) return;
        if (!this.freeBuildMode) {
            if (this.resources.wood < spec.costWood || this.resources.stone < spec.costStone) {
                this.showBanner('⚠️', `Need ${spec.costWood}🪵 Wood & ${spec.costStone}🪨 Stone to build ${spec.name}!`);
                return;
            }
            this.resources.wood -= spec.costWood;
            this.resources.stone -= spec.costStone;
        }
        const u = this.getSelectedUnit();
        const bx = wrapX((u ? u.x : this.cam.x) + (Math.random() - 0.5) * 140);
        const by = Math.max(1450, Math.min(WORLD_H - 220, (u ? u.y : this.cam.y) + (Math.random() - 0.5) * 110));
        this.buildings.push({
            id: this.nextId++,
            type,
            name: spec.name,
            icon: spec.icon,
            x: bx,
            y: by,
            hp: spec.hp,
            maxHp: spec.hp,
            radius: spec.radius,
            owner: 'player',
            shootTimer: 0
        });
        if (type === 'shipyard') {
            this.warGalleys.push({
                id: this.nextId++,
                name: `Dragon-Fire Galley #${this.warGalleys.length + 1}`,
                x: bx,
                y: RIVER_Y,
                vx: 36,
                shootTimer: 0
            });
        }
        this.sfx.play('kalimba');
        this.updateHUD();
        this.showBanner('🏗️', `Constructed ${spec.icon} ${spec.name}!`);
    }

    trainSiegeEngine() {
        if (!this.freeBuildMode) {
            if (this.resources.wood < 60) {
                this.showBanner('⚠️', 'Need 60🪵 Hardwood Timber to construct a Siege Engine!');
                return;
            }
            this.resources.wood -= 60;
        }
        const u = this.getSelectedUnit();
        const isTreb = this.siegeEngines.length % 2 === 0;
        this.siegeEngines.push({
            id: this.nextId++,
            type: isTreb ? 'trebuchet' : 'ram',
            name: isTreb ? 'Counterweight Trebuchet' : 'Mammoth Battering Ram',
            x: wrapX((u ? u.x : 880) + 45),
            y: u ? u.y : 2330,
            shootTimer: 0
        });
        this.updateHUD();
        this.showBanner('🪨', `Deployed 2.5D ${isTreb ? 'Counterweight Trebuchet' : 'Mammoth-Skull Battering Ram'}!`);
    }

    designBlueprint({ category = 'house', name = 'Custom Blueprint', icon = '✨', color = '#38bdf8', components = ['timber'] } = {}) {
        const cleanComps = [...new Set((components && components.length) ? components : ['timber'])];
        const existing = this.blueprints.find(b => b.name.toLowerCase() === name.toLowerCase() && b.category === category);
        if (existing) {
            existing.icon = icon;
            existing.color = color;
            existing.components = cleanComps;
            try { localStorage.setItem('prehistoric_tribes_blueprints_v1', JSON.stringify(this.blueprints)); } catch (e) {}
            return existing;
        }
        const bp = {
            id: `bp_${Date.now()}_${Math.floor(Math.random() * 999)}`,
            category,
            name,
            icon,
            color,
            components: cleanComps,
            builtCount: 0
        };
        this.blueprints.unshift(bp);
        if (this.blueprints.length > 24) this.blueprints.length = 24;
        try { localStorage.setItem('prehistoric_tribes_blueprints_v1', JSON.stringify(this.blueprints)); } catch (e) {}
        return bp;
    }

    buildFromBlueprint(bpId, builderUnit = null) {
        const bp = this.blueprints.find(b => b.id === bpId);
        if (!bp) return;
        const comps = bp.components || ['timber'];
        const hasStone = comps.includes('stone');
        const hasMetal = comps.includes('metal');
        const hasGold = comps.includes('gold');
        const hasCrystal = comps.includes('crystal');
        const hasGears = comps.includes('gears');

        const u = builderUnit || this.getSelectedUnit();
        const tx = u ? u.x : this.cam.x;
        const ty = Math.max(1450, Math.min(WORLD_H - 220, u ? u.y : this.cam.y));

        if (bp.category === 'house' || bp.category === 'structure') {
            const bx = wrapX(tx + (Math.random() - 0.5) * 90);
           const by = clampDryLandY(ty + (Math.random() - 0.5) * 70, 1450, WORLD_H - 220); 
            const isStruct = bp.category === 'structure';
            const hpTotal = (isStruct ? 1200 : 580) + (hasStone ? 350 : 0) + (hasMetal ? 450 : 0);
            this.buildings.push({
                id: this.nextId++,
                type: isStruct ? 'wonder' : 'hut',
                name: bp.name,
                icon: bp.icon,
                x: bx,
                y: by,
                hp: hpTotal,
                maxHp: hpTotal,
                radius: isStruct ? 36 : 28,
                owner: (u && u.tribeId) ? u.tribeId : 'player',
                customColor: bp.color,
                auraColor: (hasCrystal || hasGold) ? bp.color : null,
                components: comps,
                blueprintId: bp.id,
                progress: this.freeBuildMode ? 1.0 : 0.15,
                shootTimer: 0
            });
            this.parryRings.push({ x: bx, y: by, radius: 10, maxRadius: 85, color: bp.color, life: 0.55 });
            this.spawnFloatText(bx, by - 42, `${bp.icon} ${bp.name}!`, bp.color);
            if (!builderUnit) {
                this.sfx.play('kalimba');
                this.showBanner(bp.icon, `Started Blueprint ${bp.name} (${comps.join(' + ')})!`);
            }
        } else if (bp.category === 'tool') {
            const selected = this.selectedIds.length > 0 ? this.villagers.filter(v => this.selectedIds.includes(v.id)) : [];
            const targets = builderUnit
                ? [builderUnit]
                : (selected.length > 0 ? selected : [u].filter(Boolean));
            const atkBonus = 12 + (hasMetal ? 14 : 0) + (hasCrystal ? 12 : 0) + (hasGears ? 8 : 0);
            targets.forEach(unit => {
                unit.customTool = { name: bp.name, icon: bp.icon, color: bp.color, components: comps };
                unit.gearLevel = (unit.gearLevel || unit.personalGearLevel || 1) + 1;
                unit.personalGearLevel = unit.gearLevel;
                unit.attack = (unit.attack || 20) + atkBonus;
                unit.thoughtBubble = `${bp.icon} Crafted ${bp.name}!`;
                unit.thoughtTimer = 3.5;
                this.spawnFloatText(unit.x, unit.y - 34, `${bp.icon} ${bp.name}`, bp.color);
            });
            if (!builderUnit) {
                this.sfx.play('ring');
                this.updateInspector();
                this.showBanner(bp.icon, `Crafted Blueprint Tool "${bp.name}" (+${atkBonus} ATK) for ${targets.length} human(s)!`);
            }
        } else if (bp.category === 'magic') {
            const selected = this.selectedIds.length > 0 ? this.villagers.filter(v => this.selectedIds.includes(v.id)) : [];
            const targets = builderUnit
                ? [builderUnit]
                : (selected.length > 0 ? selected : [u].filter(Boolean));
            const magicDmg = 100 + (hasCrystal ? 80 : 0) + (hasGold ? 45 : 0);
            targets.forEach(unit => {
                unit.customMagic = { name: bp.name, icon: bp.icon, color: bp.color, components: comps };
                unit.bender = unit.bender || 'avatar';
                unit.thoughtBubble = `${bp.icon} ${bp.name}!`;
                unit.thoughtTimer = 3.6;
            });
            this.parryRings.push({ x: tx, y: ty, radius: 14, maxRadius: 175, color: bp.color, life: 0.75 });
            for (let i = 0; i < 16; i++) {
                const ang = (i / 16) * Math.PI * 2;
                this.clashSparks.push({
                    x: wrapX(tx + Math.cos(ang) * 24),
                    y: ty + Math.sin(ang) * 18,
                    vx: Math.cos(ang) * 140,
                    vy: Math.sin(ang) * 100,
                    color: bp.color,
                    life: 0.55
                });
            }
            const casterUnit = targets[0] || u;
            this.enemies.forEach(e => {
                if (this.isEnemyHostileToPlayer(e) && wrappedDist(tx, ty, e.x, e.y) < 195) {
                    e.hp -= magicDmg;
                    e.hitFlash = 0.25;
                    if (e.hp <= 0) this.recordUnitKill(casterUnit, e, `Blasted by ${bp.name}`, true);
                }
            });
            this.villagers.forEach(v => {
                if (wrappedDist(tx, ty, v.x, v.y) < 195) {
                    v.hp = Math.min(v.maxHp, v.hp + 120);
                    v.joy = Math.min(100, v.joy + 15);
                }
            });
            this.spawnFloatText(tx, ty - 48, `${bp.icon} ${bp.name.toUpperCase()}!`, bp.color);
            if (!builderUnit) {
                this.sfx.play('ring');
                this.updateInspector();
                this.showBanner(bp.icon, `Cast Blueprint Magic "${bp.name}" (${magicDmg} DMG)!`);
            }
        } else if (bp.category === 'machine') {
            this.siegeEngines.push({
                id: this.nextId++,
                type: hasGears ? 'trebuchet' : 'ram',
                name: bp.name,
                icon: bp.icon,
                customColor: bp.color,
                x: wrapX(tx + 42),
                y: ty,
                shootTimer: 0
            });
            this.parryRings.push({ x: tx + 42, y: ty, radius: 10, maxRadius: 75, color: bp.color, life: 0.5 });
            this.spawnFloatText(tx + 42, ty - 34, `${bp.icon} ${bp.name}!`, bp.color);
            if (!builderUnit) {
                this.sfx.play('horn');
                this.showBanner(bp.icon, `Assembled Blueprint Machine: ${bp.name}!`);
            }
        }

        bp.builtCount = (bp.builtCount || 0) + 1;
        if (!builderUnit) {
            this.updateHUD();
            if (typeof this.renderBlueprintLibrary === 'function') this.renderBlueprintLibrary();
        }
    }

    createCustomEntity({ category = 'house', name = 'Custom Creation', icon = '✨', color = '#38bdf8', components = ['timber', 'stone'] } = {}) {
        const bp = this.designBlueprint({ category, name, icon, color, components });
        this.buildFromBlueprint(bp.id);
    }

    terraformingAction() {
        const u = this.getSelectedUnit();
        const tx = u ? u.x : this.cam.x;
        this.stoneBridges.push({ x: tx, y: RIVER_Y });
        this.cliffRamps.push({ x: tx, y: 1680 });
        this.sfx.play('horn');
        this.showBanner('🪨', 'Earthbending Terraforming raised a Stone River Causeway & Highland Staircase Ramp!');
    }

    // ECONOMY, PERSONAL WALLETS & TAXATION METHODS

    updateCharacterEmotionState(u) {
        if (u.isT101s) {
            u.emotionIcon = '👑';
            u.emotionLabel = 'Sovereign';
            return;
        }
        if (u.fear > 60) {
            u.emotionIcon = '😨';
            u.emotionLabel = 'Terrified';
        } else if (u.anger > 68 || u.loyalty < 28) {
            u.emotionIcon = '😡';
            u.emotionLabel = 'Rebellious';
        } else if (u.ambition > 82 && u.walletGold >= 50) {
            u.emotionIcon = '🤩';
            u.emotionLabel = 'Visionary';
        } else if (u.joy > 75) {
            u.emotionIcon = '😄';
            u.emotionLabel = 'Joyful';
        } else if (u.joy < 38 || u.hunger > 75) {
            u.emotionIcon = '😤';
            u.emotionLabel = 'Frustrated';
        } else if (u.partnerName) {
            u.emotionIcon = '❤️';
            u.emotionLabel = 'Devoted';
        } else {
            u.emotionIcon = '😌';
            u.emotionLabel = 'Content';
        }
    }

    hostGrandFestival() {
        if (this.resources.food < 50) {
            this.showBanner('⚠️', 'Need 50🍖 Sabre-Rib Food to host a Grand Tribal Festival!');
            return;
        }
        this.resources.food -= 50;
        this.villagers.forEach(u => {
            u.joy = Math.min(100, (u.joy || 70) + 32);
            u.loyalty = Math.min(100, (u.loyalty || 70) + 28);
            u.anger = Math.max(0, (u.anger || 0) - 35);
            u.hunger = 0;
            u.dodgeType = 'backflip';
            u.dodgeAnim = 0.6;
            u.thoughtBubble = '🎉 Grand Festival Joy!';
            u.thoughtTimer = 3.8;
            this.updateCharacterEmotionState(u);
        });
        this.sfx.play('horn');
        this.updateHUD();
        this.renderEmotionsPanel();
        this.showBanner('🎉', 'Hosted a Grand Tribal Festival! All citizens danced, feasted & gained +30% Joy and Loyalty!');
    }

    citizenFoundsNewTribe(founder) {
        if (!founder || founder.isT101s) {
            const candidate = this.villagers.find(v => !v.isT101s);
            if (!candidate) return;
            founder = candidate;
        }
        const clanAdjectives = ['Star-Fang', 'Golden-Sun', 'Emerald-Peak', 'Thunder-Tusk', 'Shadow-Lotus', 'Sky-Spear', 'Obsidian-Crown', 'Wild-River'];
        const clanNouns = ['Free Clan', 'Republic', 'Order', 'Brotherhood', 'Tribe', 'Dominion', 'Covenant'];
        const palette = ['#ec4899', '#8b5cf6', '#06b6d4', '#10b981', '#eab308', '#f97316'];
        const icons = ['🏕️', '🦅', '🐺', '🌟', '⚡', '🌺'];

        const newId = 100 + this.aiPlayers.length + 1;
        const adj = clanAdjectives[Math.floor(Math.random() * clanAdjectives.length)];
        const noun = clanNouns[Math.floor(Math.random() * clanNouns.length)];
        const tribeName = `${adj} ${noun}`;
        const color = palette[this.aiPlayers.length % palette.length];
        const icon = icons[this.aiPlayers.length % icons.length];

        const founderX = wrapX(founder.x + (Math.random() > 0.5 ? 280 : -280));
        const founderY = clampDryLandY(founder.y + (Math.random() - 0.5) * 180, 1520, 2580);

        const newTribe = {
            id: newId,
            name: `Chieftain ${founder.name.split('-')[0]}`,
            tribe: tribeName,
            cont: this.getContinentAt(founderX).id,
            stance: founder.anger > 65 ? 'hostile' : 'allied',
            relationScore: founder.anger > 65 ? -45 : 55,
            diplomacyReason: founder.anger > 65 ? 'Broke away in rebellion' : 'Friendly sister-tribe founded by citizen',
            color,
            icon,
            x: founderX,
            y: founderY,
            ageLevel: this.ageLevel,
            gold: Math.max(80, Math.round(founder.walletGold || 60)),
            tributeTimer: 12,
            isCitizenFounded: true
        };
        this.aiPlayers.push(newTribe);
        this.totalTribesFounded++;
        this.addChronicle('empires', `Rise of ${tribeName}`, `${founder.name} departed and founded ${tribeName} at (${Math.round(founderX)}, ${Math.round(founderY)}) in Year ${this.worldYear}.`);

        // Build the new Tribe's Capital Town Center & Watchtower
        this.buildings.push({
            id: this.nextId++,
            type: 'town_center',
            name: `${tribeName} Capital`,
            icon,
            x: founderX,
            y: founderY,
            hp: 1850,
            maxHp: 1850,
            radius: 50,
            owner: newId,
            customColor: color,
            shootTimer: 0
        });
        this.buildings.push({
            id: this.nextId++,
            type: 'hut',
            name: `${tribeName} Lodge`,
            icon: '🛖',
            x: wrapX(founderX + 68),
            y: clampDryLandY(founderY + 24, 1520, 2580),
            hp: 520,
            maxHp: 520,
            radius: 28,
            owner: newId,
            customColor: color,
            shootTimer: 0
        });

        founder.tribeId = newId;
        founder.tribeName = tribeName;
        founder.tribeColor = color;
        founder.x = founderX;
        founder.y = clampDryLandY(founderY + 38, 1520, 2580);
        founder.joy = 98;
        founder.ambition = 100;
        founder.anger = 0;
        founder.mindDesire = `👑 Founder Chieftain of ${tribeName}`;
        founder.thoughtBubble = `🏕️ I founded ${tribeName}!`;
        founder.thoughtTimer = 5.0;
        this.updateCharacterEmotionState(founder);

        // Invite 1-2 friends or spouse to join the newly founded tribe
        const followers = this.villagers
            .filter(v => !v.isT101s && v.id !== founder.id && (v.partnerName === founder.name || wrappedDist(v.x, v.y, founder.x, founder.y) < 260))
            .slice(0, 2);
        followers.forEach((f, idx) => {
            f.tribeId = newId;
            f.tribeName = tribeName;
            f.tribeColor = color;
            f.targetX = wrapX(founderX + (idx === 0 ? -42 : 42));
            f.targetY = clampDryLandY(founderY + 40, 1520, 2580);
            f.mindDesire = `${icon} Joined ${tribeName}`;
            f.thoughtBubble = `🏕️ Joining ${founder.name}'s Tribe!`;
            f.thoughtTimer = 4.2;
        });

        this.parryRings.push({ x: founderX, y: founderY, radius: 12, maxRadius: 140, color, life: 0.75 });
        this.spawnFloatText(founderX, founderY - 48, `🏕️ NEW TRIBE: ${tribeName.toUpperCase()}!`, color);
        this.sfx.play('horn');
        this.updateHUD();
        this.renderEmotionsPanel();
        this.renderDiplomacyPanel();
        this.showBanner('🏕️', `${founder.name} exercised Free Will and founded a brand-new civilization: ${icon} ${tribeName}!`);
    }

    citizenJoinsAnotherTribe(u, targetTribe = null) {
        if (!u || u.isT101s || this.aiPlayers.length === 0) return;
        const chosen = targetTribe || this.aiPlayers[Math.floor(Math.random() * this.aiPlayers.length)];
        if (!chosen) return;

        u.tribeId = chosen.id;
        u.tribeName = chosen.tribe;
        u.tribeColor = chosen.color;
        u.targetX = wrapX(chosen.x + (Math.random() - 0.5) * 90);
        u.targetY = chosen.y + 45;
        u.joy = Math.min(100, (u.joy || 60) + 25);
        u.anger = Math.max(0, (u.anger || 0) - 30);
        u.loyalty = 80;
        u.mindDesire = `🚶 Migrated to ${chosen.icon} ${chosen.tribe}`;
        u.thoughtBubble = `🚶 Joining ${chosen.tribe}!`;
        u.thoughtTimer = 4.5;
        this.totalTribeMigrations++;
        this.updateCharacterEmotionState(u);
        this.spawnFloatText(u.x, u.y - 36, `🚶 JOINED ${chosen.tribe.toUpperCase()}!`, chosen.color);
        this.updateHUD();
        this.renderEmotionsPanel();
        this.showBanner('🚶', `${u.name} decided to join ${chosen.icon} ${chosen.tribe} (${u.emotionLabel})!`);
    }

    commandSelectedToFoundTribe() {
        let u = this.getSelectedUnit();
        if (!u || u.isT101s) {
            u = this.villagers.find(v => !v.isT101s);
        }
        if (u) this.citizenFoundsNewTribe(u);
    }

    commandSelectedToJoinAnotherTribe() {
        let u = this.getSelectedUnit();
        if (!u || u.isT101s) {
            u = this.villagers.find(v => !v.isT101s);
        }
        if (u) this.citizenJoinsAnotherTribe(u);
    }

    triggerRandomFreeWillAction() {
        const candidates = this.villagers.filter(v => !v.isT101s);
        if (candidates.length === 0) return;
        const u = candidates[Math.floor(Math.random() * candidates.length)];
        const roll = Math.random();
        if (roll < 0.34) {
            this.citizenFoundsNewTribe(u);
        } else if (roll < 0.65) {
            this.citizenJoinsAnotherTribe(u);
        } else {
            this.totemMonuments.push({
                x: wrapX(u.x + 24),
                y: u.y,
                creator: u.name,
                color: u.tribeColor || '#facc15'
            });
            u.thoughtBubble = '🗿 Carved Spirit Totem!';
            u.thoughtTimer = 4.0;
            u.mindDesire = '🗿 Sculpted a Prehistoric Totem Monument';
            this.cam.targetX = u.x;
            this.cam.targetY = u.y;
            this.showBanner('🗿', `${u.name} spontaneously sculpted a Spirit Totem Monument!`);
        }
        this.renderEmotionsPanel();
    }


    serializeWorldState() {
        const cleanUnit = (u) => {
            const copy = { ...u };
            copy.targetEntityId = u.targetEntity ? u.targetEntity.id : null;
            delete copy.targetEntity;
            delete copy._deadHandled;
            delete copy._trialTarget;
            delete copy._attackBuildingTarget;
            delete copy._targetNodeRef;
            delete copy._cloakNodes;
            return copy;
        };
        const cleanBuilding = (b) => {
            const copy = { ...b };
            delete copy._isBuilding;
            delete copy._footprintStamped;
            delete copy._bannerNodes;
            return copy;
        };
        return {
            version: 2,
            savedAt: new Date().toISOString(),
            time: this.time,
            worldYear: this.worldYear,
            nextId: this.nextId,
            resources: { ...this.resources },
            ageLevel: this.ageLevel,
            taxRate: this.taxRate,
            totalTaxesCollected: this.totalTaxesCollected,
            empirePopBillions: this.empirePopBillions,
            housedRelics: this.housedRelics,
            totalTribesFounded: this.totalTribesFounded,
            totalTribeMigrations: this.totalTribeMigrations,
            oneRing: {
                bearerId: this.oneRing.bearerId,
                x: this.oneRing.x,
                y: this.oneRing.y,
                dropped: this.oneRing.dropped,
                history: (this.oneRing.history || []).slice(0, 60)
            },
            chronicles: {
                ring: (this.chronicles?.ring || []).slice(0, 80),
                heroes: (this.chronicles?.heroes || []).slice(0, 80),
                empires: (this.chronicles?.empires || []).slice(0, 80)
            },
            researchedTechs: { ...this.researchedTechs },
            heroArtifacts: { ...this.heroArtifacts },
            blueprints: this.blueprints || [],
            cam: {
                x: this.cam.x,
                y: this.cam.y,
                targetX: this.cam.targetX,
                targetY: this.cam.targetY,
                zoom: this.cam.zoom,
                targetZoom: this.cam.targetZoom
            },
            aiPlayers: this.aiPlayers.map(a => ({ ...a })),
            buildings: this.buildings.map(cleanBuilding),
            villagers: this.villagers.map(cleanUnit),
            enemies: this.enemies.map(cleanUnit),
            siegeEngines: this.siegeEngines.map(s => ({ ...s })),
            warGalleys: this.warGalleys.map(g => ({ ...g }))
        };
    }

    applyWorldState(data) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
        const hasKnownField = Boolean(data.resources || typeof data.ageLevel === 'number' || typeof data.version === 'number' || Array.isArray(data.villagers));
        if (!hasKnownField) return false;
        if (data.resources && typeof data.resources === 'object') this.resources = data.resources;
        if (typeof data.ageLevel === 'number' && Number.isFinite(data.ageLevel)) {
            this.ageLevel = Math.max(0, Math.min(AGE_EPOCHS.length - 1, Math.floor(data.ageLevel)));
        }
        if (typeof data.taxRate === 'number' && Number.isFinite(data.taxRate)) {
            this.taxRate = Math.max(0, Math.min(0.5, data.taxRate));
        }
        if (typeof data.totalTaxesCollected === 'number') this.totalTaxesCollected = data.totalTaxesCollected;
        if (typeof data.empirePopBillions === 'number') this.empirePopBillions = data.empirePopBillions;

        if (data.version >= 2) {
            if (typeof data.time === 'number') this.time = data.time;
            if (typeof data.worldYear === 'number') this.worldYear = data.worldYear;
            if (typeof data.nextId === 'number') this.nextId = data.nextId;
            if (typeof data.housedRelics === 'number') this.housedRelics = data.housedRelics;
            if (typeof data.totalTribesFounded === 'number') this.totalTribesFounded = data.totalTribesFounded;
            if (typeof data.totalTribeMigrations === 'number') this.totalTribeMigrations = data.totalTribeMigrations;
            if (data.oneRing && typeof data.oneRing === 'object') {
                this.oneRing = {
                    bearerId: data.oneRing.bearerId ?? null,
                    x: Number.isFinite(data.oneRing.x) ? data.oneRing.x : 820,
                    y: Number.isFinite(data.oneRing.y) ? data.oneRing.y : 2310,
                    dropped: Boolean(data.oneRing.dropped),
                    history: Array.isArray(data.oneRing.history) ? data.oneRing.history : []
                };
            }
            if (data.chronicles && typeof data.chronicles === 'object') {
                this.chronicles = {
                    ring: Array.isArray(data.chronicles.ring) ? data.chronicles.ring : [],
                    heroes: Array.isArray(data.chronicles.heroes) ? data.chronicles.heroes : [],
                    empires: Array.isArray(data.chronicles.empires) ? data.chronicles.empires : []
                };
            }
            if (data.researchedTechs && typeof data.researchedTechs === 'object') this.researchedTechs = data.researchedTechs;
            if (data.heroArtifacts && typeof data.heroArtifacts === 'object') this.heroArtifacts = data.heroArtifacts;
            if (Array.isArray(data.blueprints)) this.blueprints = data.blueprints;
            if (data.cam && typeof data.cam === 'object') {
                Object.assign(this.cam, data.cam);
            }
            if (Array.isArray(data.aiPlayers)) this.aiPlayers = data.aiPlayers;
            if (Array.isArray(data.buildings)) {
                this.buildings = data.buildings.map(b => (b && typeof b === 'object' ? { ...b, _authorized: true } : b)).filter(Boolean);
            }
            if (Array.isArray(data.villagers)) this.villagers = data.villagers;
            if (Array.isArray(data.enemies)) {
                this.enemies = data.enemies;
                this.worldBosses = this.enemies.filter(e => e.isBoss);
            }
            if (Array.isArray(data.siegeEngines)) this.siegeEngines = data.siegeEngines;
            if (Array.isArray(data.warGalleys)) this.warGalleys = data.warGalleys;

            const byId = new Map();
            this.villagers.forEach(u => byId.set(u.id, u));
            this.enemies.forEach(e => byId.set(e.id, e));
            for (const u of [...this.villagers, ...this.enemies]) {
                if (u.targetEntityId) {
                    u.targetEntity = byId.get(u.targetEntityId) || null;
                    delete u.targetEntityId;
                }
            }
            this.projectiles = [];
            this.fallingMeteors = [];
            this.dyingUnits = [];
            this.blackHoles = [];
            this.embeddedArrows = [];
            this.slashRibbons = [];
            this.clashSparks = [];
            this.afterimages = [];
            this.parryRings = [];
            this.floatTexts = [];
            this.selectedBuildingId = null;
            this.greatCometTimer = 0;
            this.globalTimeSlowTimer = 0;
            this.spatialGrid.clear();
            const bearer = this.getRingBearer();
            if (bearer && this.villagers.includes(bearer)) this.selectedIds = [bearer.id];
            else if (this.villagers[0]) this.selectedIds = [this.villagers[0].id];
            else this.selectedIds = [];
        }

        const lbl = document.getElementById('taxRateBtnLabel');
        if (lbl) lbl.textContent = Math.round(this.taxRate * 100) + '%';
        this.updateHUD();
        this.updateInspector();
        this.renderEconomyPanel();
        if (this.renderChronicleBook) this.renderChronicleBook();
        return true;
    }

    saveEmpireState(silent = false) {
        try {
            const data = this.serializeWorldState();
            localStorage.setItem('prehistoric_tribes_save_v2', JSON.stringify(data));
            if (!silent) {
                this.showBanner('💾', `Saved Full World (Year ${this.worldYear}, ${this.villagers.length} Citizens & Chronicles)!`);
            }
        } catch (e) {
            if (!silent) this.showBanner('⚠️', 'Could not save to browser storage — try ⬇️ Export!');
        }
    }

    loadEmpireState() {
        try {
            const raw = localStorage.getItem('prehistoric_tribes_save_v2')
                || localStorage.getItem('prehistoric_tribes_save_v1');
            if (!raw) {
                this.showBanner('📂', 'No saved world found yet — click 💾 Save or ⬆️ Import!');
                return;
            }
            const data = JSON.parse(raw);
            this.applyWorldState(data);
            this.showBanner('📂', `Restored World State (Year ${this.worldYear}, ${this.villagers.length} Citizens)!`);
        } catch (e) {
            this.showBanner('⚠️', 'Failed to load saved world!');
        }
    }

    exportSaveFile() {
        try {
            const data = this.serializeWorldState();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `aethelgard_year_${this.worldYear}.json`;
            a.click();
            URL.revokeObjectURL(url);
            this.showBanner('⬇️', `Exported aethelgard_year_${this.worldYear}.json!`);
        } catch (e) {}
    }

    importSaveFile(event) {
        const file = event?.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const data = JSON.parse(ev.target.result);
                if (!this.applyWorldState(data)) {
                    this.showBanner('⚠️', 'Invalid save file format!');
                    return;
                }
                this.showBanner('⬆️', `Imported World Save (Year ${this.worldYear})!`);
            } catch (err) {
                this.showBanner('⚠️', 'Invalid save file!');
            }
        };
        reader.readAsText(file);
        event.target.value = '';
    }


    evaluateAutonomousMind(u) {
        if (!this.globalFreeWill || u.directOrderTimer > 0) return;

        // Update Emotional Drivers based on Taxes, Hunger, Friends & Wealth
        if (!u.isT101s) {
            if (this.taxRate >= 0.35) {
                u.anger = Math.min(100, (u.anger || 0) + 6);
                u.loyalty = Math.max(5, (u.loyalty || 75) - 5);
                u.joy = Math.max(10, (u.joy || 70) - 4);
            } else if (this.taxRate <= 0.10) {
                u.joy = Math.min(100, (u.joy || 70) + 4);
                u.loyalty = Math.min(100, (u.loyalty || 75) + 3);
                u.anger = Math.max(0, (u.anger || 0) - 4);
            }
            if (u.hunger > 70) {
                u.joy = Math.max(5, (u.joy || 70) - 5);
                u.anger = Math.min(100, (u.anger || 0) + 4);
            }
            u.ambition = Math.min(100, (u.ambition || 50) + (Math.random() * 3 - 0.8));
            this.updateCharacterEmotionState(u);

            // EMERGENT FREE WILL 1: Start a Brand-New Tribe if Visionary/Ambitious or Rebellious
            if (((u.ambition > 86 && u.walletGold >= 65) || (u.anger > 78 && u.loyalty < 30)) && this.aiPlayers.length < 14 && Math.random() < 0.08) {
                this.citizenFoundsNewTribe(u);
                return;
            }

            // EMERGENT FREE WILL 2: Join Another Tribe if frustrated, curious, or drawn to another culture
            if (((u.loyalty < 42 && u.anger > 52) || (u.archetype?.id === 'explorer' && Math.random() < 0.09)) && Math.random() < 0.12) {
                this.citizenJoinsAnotherTribe(u);
                return;
            }

            // EMERGENT FREE WILL 3: Do Anything Sandbox (Build Private Hut, Carve Totem, Play Music, Caravan Trade)
            if (Math.random() < 0.14) {
                const sandboxChoice = Math.random();
                if (sandboxChoice < 0.25 && u.walletGold >= 55 && this.buildings.length < 75) {
                    u.walletGold -= 30;
                    const hx = wrapX(u.x + (Math.random() - 0.5) * 80);
                    const hy = clampDryLandY(u.y + (Math.random() - 0.5) * 65, 1450, 2620);
                    this.buildings.push({
                        id: this.nextId++,
                        type: 'hut',
                        name: `${u.name.split('-')[0]}'s Villa`,
                        icon: '🏡',
                        x: hx,
                        y: hy,
                        hp: 520,
                        maxHp: 520,
                        radius: 28,
                        owner: u.tribeId || 'player',
                        customColor: u.tribeColor,
                        shootTimer: 0
                    });
                    u.joy = Math.min(100, u.joy + 20);
                    u.mindDesire = '🏡 Built a Private Homestead Villa';
                    u.thoughtBubble = '🏡 Built My Own Home!';
                    u.thoughtTimer = 3.5;
                    return;
                } else if (sandboxChoice < 0.50 && this.totemMonuments.length < 36) {
                    this.totemMonuments.push({
                        x: wrapX(u.x + (Math.random() - 0.5) * 30),
                        y: u.y,
                        creator: u.name,
                        color: u.tribeColor || '#facc15'
                    });
                    u.joy = Math.min(100, u.joy + 14);
                    u.mindDesire = '🗿 Carved a Tribal Spirit Totem';
                    u.thoughtBubble = '🎨 Created Tribal Art!';
                    u.thoughtTimer = 3.2;
                    return;
                } else if (sandboxChoice < 0.72 && this.blueprints && this.blueprints.length > 0) {
                    const bp = this.blueprints[Math.floor(Math.random() * this.blueprints.length)];
                    if ((bp.category === 'house' || bp.category === 'structure') && this.buildings.length >= 160) return;
                    if (bp.category === 'machine' && this.siegeEngines.length >= 24) return;
                    this.buildFromBlueprint(bp.id, u);
                    u.joy = Math.min(100, u.joy + 16);
                    u.mindDesire = `${bp.icon} Building Blueprint: ${bp.name}`;
                    u.thoughtBubble = `${bp.icon} ${bp.name}!`;
                    u.thoughtTimer = 3.2;
                    return;
                } else if (sandboxChoice < 0.85) {
                    u.joy = Math.min(100, u.joy + 18);
                    u.dodgeType = 'backflip';
                    u.dodgeAnim = 0.55;
                    u.mindDesire = '🎶 Playing Tribal Flute & Dancing';
                    u.thoughtBubble = '🎶 Music & Dance!';
                    u.thoughtTimer = 3.0;
                    return;
                } else if (this.aiPlayers.length > 0) {
                    const tradePartner = this.aiPlayers[Math.floor(Math.random() * this.aiPlayers.length)];
                    u.targetX = tradePartner.x;
                    u.targetY = tradePartner.y + 35;
                    u.walletGold += 14;
                    u.mindDesire = `⚖️ Trading Caravan to ${tradePartner.tribe}`;
                    u.thoughtBubble = `⚖️ Trading with ${tradePartner.tribe}!`;
                    u.thoughtTimer = 3.4;
                    return;
                }
            }
        }

        // 1. Check nearby hostile raiders first (respecting diplomatic stances)
        let nearEnemy = null;
        let bestD = 320;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!this.isEnemyHostileToPlayer(e) || e.hp <= 0) continue;
            const d = wrappedDist(u.x, u.y, e.x, e.y);
            if (d < bestD) {
                bestD = d;
                nearEnemy = e;
            }
        }
        if (nearEnemy) {
            u.targetEntity = nearEnemy;
            u.mindDesire = `⚔️ Defending against ${nearEnemy.name}`;
            u.thoughtBubble = '⚔️ For the Tribe!';
            u.thoughtTimer = 2.0;
            return;
        }

        // 2. Hungry -> visit Sabre-Rib Kitchen
        if (u.hunger > 68) {
            const kitchen = this.buildings.find(b => b.type === 'kitchen');
            if (kitchen) {
                u.targetX = kitchen.x + (Math.random() - 0.5) * 35;
                u.targetY = kitchen.y + 22;
                u.hunger = 10;
                u.hp = Math.min(u.maxHp, u.hp + 35);
                u.mindDesire = '🍖 Feasting at Sabre-Rib Kitchen';
                u.thoughtBubble = '🍖 Tasty Sabre-Ribs!';
                u.thoughtTimer = 2.5;
                return;
            }
        }

        // 3. Wealthy Citizen (>85 Gold) -> Upgrade Personal Gear or Build Villa
        if (u.walletGold >= 85 && u.gearLevel < 5) {
            u.walletGold -= 40;
            u.personalGold = u.walletGold;
            u.gearLevel++;
            u.personalGearLevel = u.gearLevel;
            u.attack += 6;
            u.maxHp += 25;
            u.hp = u.maxHp;
            u.mindDesire = `⚒️ Forged Personal Gear Lv.${u.gearLevel}`;
            u.thoughtBubble = `⚒️ Upgraded Gear Lv.${u.gearLevel}!`;
            u.thoughtTimer = 3.0;
            return;
        }

        // 4. Socializing & Martial Sparring
        if (u.socialNeed > 65) {
            const friend = this.villagers[Math.floor(Math.random() * this.villagers.length)];
            if (friend && friend.id !== u.id) {
                u.targetX = friend.x + 22;
                u.targetY = friend.y;
                u.socialNeed = 10;
                const bothEligibleAdults = !u.isShadowClone && !friend.isShadowClone && (u.age ?? 20) >= 18 && (friend.age ?? 20) >= 18;
                if (bothEligibleAdults && !u.partnerName && Math.random() < 0.25) {
                    u.partnerName = friend.name;
                    u.mindDesire = `❤️ Bonded with ${friend.name}`;
                    u.thoughtBubble = `❤️ Family with ${friend.name}!`;
                } else {
                    u.mindDesire = `🥋 Sparring & Chatting with ${friend.name}`;
                    u.thoughtBubble = `🤝 Hail ${friend.name}!`;
                }
                u.thoughtTimer = 2.6;
                return;
            }
        }

        // 5. Default Autonomous Profession & Resource Gathering
        if (this.resourcesNodes.length > 0) {
            const node = this.resourcesNodes[Math.floor(Math.random() * this.resourcesNodes.length)];
            if (wrappedDist(u.x, u.y, node.x, node.y) < 520) {
                u.targetX = node.x + (Math.random() - 0.5) * 24;
                u.targetY = node.y + (Math.random() - 0.5) * 18;
                u.mindDesire = `${u.profIcon} Working as ${u.profession}`;
                return;
            }
        }
        u.targetX = wrapX(u.x + (Math.random() - 0.5) * 190);
        u.targetY = Math.max(1420, Math.min(2680, u.y + (Math.random() - 0.5) * 140));
    }

    isEnemyHostileToPlayer(e) {
        if (!e || e.controlledByRing) return false;
        if (e.isBoss || !e.aiOwnerId) return true;
        const ai = this.aiPlayers.find(a => a && a.id === e.aiOwnerId);
        if (!ai) return true;
        return ai.stance === 'hostile';
    }

    recordUnitKill(killer, victim, cause, isEnemyVictim = true) {
        if (!victim || victim._deadHandled) return;
        victim.hp = 0;
        if (isEnemyVictim) this.totalEnemyKills = (this.totalEnemyKills || 0) + 1;
        if (killer) {
            killer.kills = (killer.kills || 0) + 1;
            if (isEnemyVictim) {
                const tributeMult = this._rpgForge?.hasSkill?.('ring_tribute') ? 1.5 : 1.0;
                const bounty = Math.round((victim.isBoss ? 180 : 16) * tributeMult);
                killer.walletGold = (killer.walletGold || 0) + bounty;
                killer.personalGold = killer.walletGold;
                this.resources.gold += Math.round(bounty * 0.5);
                if (victim.isBoss) {
                    this.housedRelics++;
                    this._physicsEngine?.addDirectionalShake(11, 0, 1, 0.048);
                    this._physicsEngine?.impulseTreesRadial(this, victim.x, victim.y, 220, 2.2);
                    this.showBanner('🏆', `${killer.name} slew ${victim.name} & claimed an Ancient Relic (+${bounty}🪙)!`);
                    this.addChronicle('heroes', `${killer.name} Slew ${victim.name}`, `At age ${Math.floor(killer.age || 20)}, ${killer.name} vanquished the mighty ${victim.name} in single combat (Total kills: ${killer.kills}).`);
                    this._rpgForge?.awardBossTrophy?.(this, victim.name);
                } else if (killer.kills === 5 || killer.kills === 15) {
                    this.addChronicle('heroes', `Legend of ${killer.name}`, `${killer.name} (${killer.tribeName || 'Aethelgard'}) has felled ${killer.kills} foes in battle, earning renown across the continents.`);
                }
            }
        }
        this.handleUnitDeath(victim, cause || (killer ? `Slain by ${killer.name}` : 'Slain in combat'), killer || null, isEnemyVictim);
        this.updateHUD();
    }

    performUnitAttack(u, target) {
        if (!target || target.hp <= 0) return;
        u.attackCooldown = u.lightningSpeed ? 0.24 : 0.68;
        u.comboStep = ((u.comboStep || 0) + 1) % 3;
        u._attackWindup = 0.14;
        u.swingAnim = 0.48;
        u.facing = wrapDX(u.x, target.x) >= 0 ? 1 : -1;

        const highGroundBonus = this.getTerrainElevation(u.x, u.y) > this.getTerrainElevation(target.x, target.y) ? 1.25 : 1.0;
        const cometMult = this.greatCometTimer > 0 && (u.hasOneRing || u.bender === 'fire' || u.bender === 'avatar') ? 2.5 : 1.0;
        let weatherMult = 1.0;
        if (this.weatherMode === 1 && u.bender === 'water') weatherMult = 1.35;
        if (this.weatherMode === 2 && u.bender === 'fire') weatherMult = 1.35;
        if (this.weatherMode === 4 && u.hasOneRing) weatherMult = 1.5;

        const heroSkillMult = (u.isT101s || u.hasOneRing) ? (this._rpgForge?.getHeroAttackMultiplier?.() || 1.0) : 1.0;
        const dmg = u.attack * highGroundBonus * cometMult * weatherMult * heroSkillMult * (u.comboStep === 2 ? 1.45 : 1.0);
        if ((u.isT101s || u.hasOneRing) && this._rpgForge?.forgedArtifacts?.has?.('magma_greatsword') && this._siege) {
            for (const b of this.buildings || []) {
                if (b && !b._collapsed && b.owner === 'enemy' && wrappedDist(target.x, target.y, b.x, b.y) < 110) {
                    this._siege.igniteBuilding(this, b, 0.58);
                }
            }
        }

        if (u.fightingStyle === 'archery') {
            const kind = u.comboStep === 2 ? 'phoenix' : (u.comboStep === 1 ? 'gale' : 'broadhead');
            this.spawnParabolicArrow(u, target.x, target.y, kind, target, dmg);
            this.sfx.play('bow');
            return;
        }

        // 3-Phase Directional Tapered Crescent Smear Arc & Clash Sparks
        const attackAngle = Math.atan2(target.y - u.y, wrapDX(u.x, target.x));
        const isHeavyStrike = Boolean(u.hasOneRing || u.comboStep === 2);
        this.slashRibbons.push({
            x: wrapX(u.x + Math.cos(attackAngle) * 18),
            y: u.y + Math.sin(attackAngle) * 12 - 12,
            facing: u.facing,
            angle: attackAngle,
            radius: isHeavyStrike ? (u.hasOneRing ? 31 : 27) : 21,
            width: isHeavyStrike ? 8.5 : 5.5,
            comboStep: u.comboStep || 0,
            isHeavy: isHeavyStrike,
            color: u.hasOneRing ? '#f43f5e' : (FIGHTING_STYLES[u.fightingStyle]?.color || '#fbbf24'),
            life: 0.28,
            maxLife: 0.28
        });
        for (let s = 0; s < (isHeavyStrike ? 8 : 5); s++) {
            this.clashSparks.push({
                x: target.x,
                y: target.y - 14,
                vx: Math.cos(attackAngle) * 45 + (Math.random() - 0.5) * 145,
                vy: -40 - Math.random() * 95,
                color: isHeavyStrike ? '#fb923c' : '#fde047',
                life: 0.34
            });
        }

        // Non-Lethal Bloodbending Control for the Ring-Bearer
        if (u.hasOneRing && this.ringControlSpareMode && !target.isBoss && target.hp - dmg <= 35) {
            target.controlledByRing = true;
            target.hp = target.maxHp;
            u.targetEntity = null;
            this.spawnFloatText(target.x, target.y - 34, '👑 BLOOD-CONTROLLED PUPPET!', '#fde047');
            this.sfx.play('ring');
            this.updateInspector();
            return;
        }

        // Simultaneous Melee Sword-Clash Parry & Time-Dilation Slow-Mo!
        const bothMelee = u.fightingStyle !== 'archery' && target.fightingStyle !== 'archery';
        if (bothMelee && (target.swingAnim || 0) > 0.10 && !(u._clashCd > 0) && !(target._clashCd > 0)) {
            if (Math.random() < (u.hasOneRing || target.hasOneRing || target.isBoss ? 0.55 : 0.28)) {
                u._clashCd = 1.4;
                target._clashCd = 1.4;
                this._physicsEngine?.triggerSwordClash?.(this, u, target);
                return;
            }
        }

        const defMitigation = Math.max(0.55, 1 - (target._formationDefense || 0));
        const finalDmg = Math.max(1, Math.round(dmg * defMitigation));
        target.hp -= finalDmg;
        target.hitFlash = 0.18;
        if (this.mode3D && this._renderer3d && typeof this._renderer3d.spawnDamagePopup3D === 'function') {
            this._renderer3d.spawnDamagePopup3D(target.x, target.y, `-${finalDmg}`, u.hasOneRing ? '#facc15' : '#fda4af');
        }
        if (u.hasOneRing || u.comboStep === 2 || finalDmg >= 36) {
            u._hitStopTimer = Math.max(u._hitStopTimer || 0, 0.055);
            target._hitStopTimer = Math.max(target._hitStopTimer || 0, 0.062);
            if (u.comboStep === 2 || u.hasOneRing) {
                this._physicsEngine?.spawnAfterimage?.(u);
            }
            this._physicsEngine?.addDirectionalShake(
                u.hasOneRing ? 6.5 : 4.2,
                Math.cos(attackAngle),
                Math.sin(attackAngle),
                u.hasOneRing ? 0.026 : 0.015
            );
        }
        const chargeMult = 1 + (u._formationCharge || 0);
        const kbForce = (u.hasOneRing ? 240 : 145) * (u.comboStep === 2 ? 1.4 : 1.0) * chargeMult;
        this.applyKnockback(target, u.x, u.y, kbForce);

        if (target.hp <= 0) {
            this.recordUnitKill(u, target, `Slain by ${u.name}`, true);
        }
    }

    addChronicle(bookKey, title, story) {
        if (!this.chronicles[bookKey]) this.chronicles[bookKey] = [];
        this.chronicles[bookKey].unshift({
            year: this.worldYear || 1,
            title,
            story
        });
        if (this.chronicles[bookKey].length > 80) {
            this.chronicles[bookKey].length = 80;
        }
    }

    getRingBearer() {
        if (!this.oneRing || this.oneRing.bearerId === null) return null;
        return this.villagers.find(v => v.id === this.oneRing.bearerId)
            || this.enemies.find(e => e.id === this.oneRing.bearerId)
            || null;
    }

    equipOneRing(unit, reason = 'Claimed the One Ring', silent = false) {
        if (!unit || unit.hp <= 0) return;
        const prev = this.getRingBearer();
        if (prev && prev.id !== unit.id) {
            this.removeOneRing(`Passed to ${unit.name}`, true);
        }
        if (!unit._preRingStats) {
            unit._preRingStats = {
                attack: unit.attack || 20,
                maxHp: unit.maxHp || 200,
                fightingStyle: unit.fightingStyle || 'berserker',
                bender: unit.bender || null,
                lightningSpeed: false,
                skySoar: false
            };
        }
        unit.hasOneRing = true;
        unit.maxHp = Math.round(unit._preRingStats.maxHp * 2.8);
        unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(unit.maxHp * 0.45));
        unit.attack = Math.round(unit._preRingStats.attack * 2.8);
        unit.fightingStyle = 'onering';
        unit.bender = 'avatar';
        unit.lightningSpeed = true;
        unit.skySoar = true;
        this.oneRing.bearerId = unit.id;
        this.oneRing.dropped = false;
        this.oneRing.x = unit.x;
        this.oneRing.y = unit.y;
        this.oneRing.history.unshift({ year: this.worldYear, text: `${unit.name}: ${reason}` });
        this.addChronicle('ring', `${unit.name} Claims the One Ring`, `In Year ${this.worldYear}, ${unit.name} (${unit.tribeName || (unit.isBoss ? 'World Boss' : 'Rival Raider')}) placed the One Ring upon their hand (${reason}).`);
        if (unit.aiOwnerId) {
            const ai = this.aiPlayers.find(a => a.id === unit.aiOwnerId && !a.fallen);
            if (ai) {
                ai.gold += 300;
                if (ai.ageLevel < 3) ai.ageLevel++;
                ai.warGoal = 'Rule the World with the One Ring';
                this.addChronicle('empires', `${ai.tribe} Seizes the One Ring!`, `${ai.name} of ${ai.tribe} claimed the One Ring through ${unit.name}, advancing to ${AGE_EPOCHS[ai.ageLevel].title} to rule the world!`);
                this.showBanner('👑', `${ai.tribe} seized the One Ring and marches for World Dominion!`);
            }
        }
        if (!silent) {
            this.parryRings.push({ x: unit.x, y: unit.y, radius: 12, maxRadius: 110, color: '#facc15', life: 0.55 });
            this.spawnFloatText(unit.x, unit.y - 36, `💍 ${unit.name} CLAIMS THE ONE RING!`, '#fde047');
            this.showBanner('💍', `${unit.name} now wields the One Ring! (${reason})`);
            this.sfx.play('ring');
        }
        this.updateInspector();
    }

    removeOneRing(reason = 'Removed from hand', silent = false) {
        const bearer = this.getRingBearer();
        if (!bearer) return;
        if (bearer._preRingStats) {
            bearer.maxHp = bearer._preRingStats.maxHp;
            bearer.hp = Math.min(bearer.hp, bearer.maxHp);
            bearer.attack = bearer._preRingStats.attack;
            bearer.fightingStyle = bearer._preRingStats.fightingStyle;
            bearer.bender = bearer._preRingStats.bender;
            bearer.lightningSpeed = false;
            bearer.skySoar = false;
        }
        bearer.invincible = false;
        bearer.hasOneRing = false;
        this.oneRing.bearerId = null;
        this.oneRing.dropped = true;
        this.oneRing.x = bearer.x;
        this.oneRing.y = bearer.y;
        this.addChronicle('ring', `Ring Removed from ${bearer.name}`, `In Year ${this.worldYear}, the One Ring left ${bearer.name}'s hand (${reason}) and fell at (${Math.round(bearer.x)}, ${Math.round(bearer.y)}).`);
        if (!silent) {
            this.spawnFloatText(bearer.x, bearer.y - 30, '💍 Ring Dropped!', '#facc15');
            this.showBanner('💍', `The One Ring was removed from ${bearer.name} (${reason})!`);
        }
        this.updateInspector();
    }

    toggleRingOnSelected() {
        const u = this.getSelectedUnit();
        if (!u) {
            this.showBanner('💍', 'Select a living unit first to equip or remove the One Ring!');
            return;
        }
        if (u.hasOneRing) {
            this.removeOneRing('Voluntarily removed by Sovereign command');
        } else {
            this.equipOneRing(u, 'Bestowed upon a chosen bearer');
        }
    }

    handleUnitDeath(u, cause = 'Fell in battle', killer = null, isEnemy = false) {
        if (!u || u._deadHandled) return;
        u._deadHandled = true;
        // Spawn 5-point Verlet stick-ragdoll body (head, chest, hip, hand, foot)
        if (Array.isArray(this.dyingUnits)) {
            if (this.dyingUnits.length >= 40) this.dyingUnits.shift();
            const kvx = (u.kx || 0) * 0.85 + (u.vx || 0) * 0.35 + (Math.random() - 0.5) * 35;
            const kvy = (u.ky || 0) * 0.85 + (u.vy || 0) * 0.35 + (Math.random() - 0.5) * 20;
            const kvz = Math.max(95, Math.min(210, 95 + Math.hypot(kvx, kvy) * 0.45));
            const baseZ = Math.max(4, u.z || 4);
            const sc = (u.isBoss ? 1.7 : 1.0) * (u.childScale || 1.0);
            const fDir = u.facing || 1;
            const tumble = (kvx >= 0 ? 1 : -1) * (55 + Math.random() * 45);
            const nodes = [
                { x: fDir * 1.5 * sc, y: 0, z: baseZ + 18 * sc, vx: kvx + tumble * 0.9, vy: kvy + (Math.random() - 0.5) * 30, vz: kvz + 25 }, // 0: head
                { x: 0, y: 0, z: baseZ + 12 * sc, vx: kvx + tumble * 0.35, vy: kvy, vz: kvz + 10 },                                             // 1: chest
                { x: 0, y: 0, z: baseZ + 5 * sc, vx: kvx - tumble * 0.15, vy: kvy, vz: kvz },                                                  // 2: hip
                { x: fDir * 6 * sc, y: 1.5 * sc, z: baseZ + 11 * sc, vx: kvx + tumble * 1.15, vy: kvy + 24, vz: kvz + 18 },                    // 3: hand
                { x: -fDir * 3 * sc, y: -1 * sc, z: baseZ + 1 * sc, vx: kvx - tumble * 0.85, vy: kvy - 20, vz: kvz - 15 }                      // 4: foot
            ];
            this.dyingUnits.push({
                x: u.x,
                y: u.y,
                z: baseZ,
                vx: kvx,
                vy: kvy,
                vz: kvz,
                rot: 0,
                vRot: (kvx >= 0 ? 1 : -1) * (6 + Math.random() * 6),
                facing: fDir,
                color: u.tribeColor || u.color || '#0f766e',
                name: u.name,
                isEnemy,
                isBoss: Boolean(u.isBoss),
                childScale: u.childScale || 1.0,
                nodes,
                _waterSplashed: false,
                _splashRadius: 0,
                life: 5.0,
                maxLife: 5.0
            });
        }
        const hadOneRing = Boolean(u.hasOneRing);
        if (hadOneRing) {
            this.removeOneRing(cause, true);
            this.parryRings.push({ x: u.x, y: u.y, radius: 14, maxRadius: 130, color: '#facc15', life: 0.7 });
            this.showBanner('💀', `${u.name} fell (${cause}) — the One Ring lies unclaimed on the ground!`);
        }
        const ageStr = `${Math.floor(u.age || 20)} years`;
        if (u.isT101s) {
            this.addChronicle('heroes', `Fall of Hero t101s`, `After ${ageStr}, Sovereign t101s died (${cause}) with ${u.kills || 0} victories. Thus the true story of the Ring-Wars begins!`);
            this.showBanner('💀', `HERO FALLEN: t101s died (${cause})! The One Ring is up for grabs — a new legend begins!`);
        } else if (hadOneRing || (u.kills || 0) >= 3 || u.isBoss) {
            this.addChronicle('heroes', `Death of ${u.name}`, `${u.name} (${isEnemy ? 'Foe' : (u.tribeName || 'Aethelgard')}) perished at age ${ageStr} (${cause}) with ${u.kills || 0} kills.`);
        }
        if (!isEnemy && u.tribeId && u.tribeId !== 'player') {
            const remaining = this.villagers.filter(v => !v._deadHandled && v.tribeId === u.tribeId).length;
            if (remaining === 0) {
                this.addChronicle('empires', `Fall of ${u.tribeName}`, `The last citizen of ${u.tribeName} perished in Year ${this.worldYear}, passing into history.`);
            }
        }
    }

    applyKnockback(entity, fromX, fromY, force) {
        if (!entity) return;
        let dx = wrapDX(fromX, entity.x);
        let dy = entity.y - fromY;
        let d = Math.hypot(dx, dy);
        if (d < 1) {
            dx = 1;
            dy = 0;
            d = 1;
        }
        const scale = force / (entity.isBoss ? 2.4 : 1.0);
        entity.kx = (entity.kx || 0) + (dx / d) * scale;
        entity.ky = (entity.ky || 0) + (dy / d) * scale;
    }

    applyTerrainPhysics(u, dt, isEnemy = false) {
        const inWater = !u.skySoar && this.isInWater(u.x, u.y);
        u.inWater = inWater;
        u.waterBendingSurf = false;
        u.isSwimming = false;
        u.isDrowning = false;

        if (inWater) {
            if (u.bender === 'water' || u.bender === 'avatar') {
                u.waterBendingSurf = true;
                return 1.15;
            }
            if (u.canSwim) {
                u.isSwimming = true;
                return 0.56;
            }
            u.isDrowning = true;
            u.fear = Math.min(100, (u.fear || 0) + 45 * dt);
            if (!isEnemy && u.thoughtTimer <= 0) {
                u.thoughtBubble = '🌊 HELP! DROWNING!';
                u.thoughtTimer = 1.6;
            }
            if (!u.invincible) {
                u.hp -= 28 * dt;
                u.hitFlash = 0.1;
                if (u.hp <= 0) {
                    this.handleUnitDeath(u, 'Drowned in deep water', null, isEnemy);
                }
            }
            return 0.28;
        }

        u.fear = Math.max(0, (u.fear || 0) - 6 * dt);
        const terr = getEarthTerrainAt(u.x, u.y);
        const slope = getTerrainSlopeAt(u.x, u.y);
        let speedMult = 1.0;
        if (terr.isMountain) speedMult *= 0.82;
        if (terr.type === 'iceTundra') speedMult *= 1.08;
        // Continuous uphill slowdown / downhill acceleration along velocity direction
        const vMag = Math.hypot(u.vx || 0, u.vy || 0);
        if (vMag > 1 && slope.steepness > 0.01) {
            const climbDot = ((u.vx || 0) * slope.gx + (u.vy || 0) * slope.gy) / vMag;
            speedMult *= Math.max(0.65, Math.min(1.28, 1.0 - climbDot * 1.4));
        }
        // Downhill slide force for knocked-back or tumbling units on steep mountains
        if (slope.steepness > 0.06 && ((Math.hypot(u.kx || 0, u.ky || 0) > 25) || (u._knockdownTimer || 0) > 0)) {
            u.kx = (u.kx || 0) - slope.gx * 210 * dt;
            u.ky = (u.ky || 0) - slope.gy * 210 * dt;
        }
        return speedMult;
    }

    computeSteeredVelocity(u, targetX, targetY, spd) {
        let destX = targetX;
        let destY = targetY;
        // 1. Bridge-seeking waypoint routing so non-swimmers cross the Sacred River via stone bridges
        const cannotCrossWater = !u.skySoar && !u.canSwim && u.bender !== 'water' && u.bender !== 'avatar';
        if (cannotCrossWater && Array.isArray(this.stoneBridges) && this.stoneBridges.length > 0) {
            const uAbove = u.y < RIVER_Y - 52;
            const uBelow = u.y > RIVER_Y + 52;
            const tAbove = targetY < RIVER_Y - 52;
            const tBelow = targetY > RIVER_Y + 52;
            const uOnBridgeBand = !uAbove && !uBelow;
            const needCrossSouth = (uAbove || uOnBridgeBand) && tBelow;
            const needCrossNorth = (uBelow || uOnBridgeBand) && tAbove;
            if (needCrossSouth || needCrossNorth) {
                let bestBr = null;
                let bestDist = 4500;
                for (let i = 0; i < this.stoneBridges.length; i++) {
                    const br = this.stoneBridges[i];
                    const d = Math.abs(wrapDX(u.x, br.x));
                    if (d < bestDist) {
                        bestDist = d;
                        bestBr = br;
                    }
                }
                if (bestBr) {
                    const brDx = Math.abs(wrapDX(u.x, bestBr.x));
                    if (brDx > 26 && !uOnBridgeBand) {
                        destX = bestBr.x;
                        destY = uAbove ? RIVER_Y - 62 : RIVER_Y + 62;
                    } else {
                        destX = bestBr.x;
                        destY = needCrossSouth ? RIVER_Y + 64 : RIVER_Y - 64;
                    }
                }
            }
        }

        const dx = wrapDX(u.x, destX);
        const dy = destY - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.01) return { vx: 0, vy: 0, dist: 0 };
        let dirX = dx / dist;
        let dirY = dy / dist;

        // 2. Local context steering around solid buildings so units glide smoothly around fortresses
        if (!u.skySoar && this.spatialGrid) {
            const nearby = this.spatialGrid.query(u.x, u.y, 95);
            const uRad = u.radius || (u.isBoss ? 22 : 10);
            let steerX = 0;
            let steerY = 0;
            for (let i = 0; i < nearby.length; i++) {
                const other = nearby[i];
                if (!other || !other._isBuilding || other._collapsed) continue;
                const toBx = wrapDX(u.x, other.x);
                const toBy = other.y - u.y;
                const d = Math.hypot(toBx, toBy);
                const avoidR = (other.radius || 32) + uRad + 26;
                if (d < avoidR && d > 0.01) {
                    const fwdDot = (toBx / d) * dirX + (toBy / d) * dirY;
                    if (fwdDot > 0.05) {
                        const weight = ((avoidR - d) / avoidR) * fwdDot * 1.65;
                        const cross = dirX * toBy - dirY * toBx;
                        const side = cross >= 0 ? -1 : 1;
                        // Tangential steer around the obstacle
                        steerX += (-toBy / d) * side * weight;
                        steerY += (toBx / d) * side * weight;
                    }
                }
            }
            if (steerX !== 0 || steerY !== 0) {
                dirX += steerX;
                dirY += steerY;
                const sMag = Math.hypot(dirX, dirY) || 1;
                dirX /= sMag;
                dirY /= sMag;
            }
        }

        return { vx: dirX * spd, vy: dirY * spd, dist };
    }

    canSafelyEnter(u, nextX, nextY) {
        if (u.skySoar || u.canSwim || u.bender === 'water' || u.bender === 'avatar') return true;
        if (this.isInWater(u.x, u.y)) return true; // already in water, allow moving back out
        if (!this.isInWater(nextX, nextY)) return true;
        // Scared to die: refuse to step into deep water unless directly ordered or in extreme despair
        const desperate = (u.joy ?? 70) < 18 && (u.anger ?? 0) > 70;
        if ((u.directOrderTimer || 0) > 0 || desperate) return true;
        u.fear = Math.min(100, (u.fear || 0) + 18);
        u.thoughtBubble = '😱 Too deep! I cannot swim!';
        u.thoughtTimer = 2.4;
        return false;
    }

    resolveUnitPhysics(u, dt, isEnemy = false) {
        if ((u._hitStopTimer || 0) > 0) return;
        if (u.kx || u.ky) {
            u.x = wrapX(u.x + (u.kx || 0) * dt);
            u.y = Math.max(1320, Math.min(WORLD_H - 160, u.y + (u.ky || 0) * dt));
            const damp = Math.exp(-7.5 * dt);
            u.kx = Math.abs((u.kx || 0) * damp) < 1 ? 0 : u.kx * damp;
            u.ky = Math.abs((u.ky || 0) * damp) < 1 ? 0 : u.ky * damp;
        }

        const uRad = u.radius || (u.isBoss ? 22 : 10);
        const nearby = this.spatialGrid.query(u.x, u.y, 96);
        for (let j = 0; j < nearby.length; j++) {
            const other = nearby[j];
            if (other === u) continue;
            if (other._isBuilding) {
                if (u.skySoar || (u.z || 0) > 22 || other._collapsed) continue;
                const bRadius = (other.radius || 32) + uRad;
                const dx = wrapDX(other.x, u.x);
                const dy = u.y - other.y;
                const d = Math.hypot(dx, dy);
                if (d < bRadius) {
                    if (d < 0.01) {
                        u.y = Math.max(1320, Math.min(WORLD_H - 160, u.y + bRadius));
                    } else {
                        const nx = dx / d;
                        const ny = dy / d;
                        u.x = wrapX(other.x + nx * bRadius);
                        u.y = Math.max(1320, Math.min(WORLD_H - 160, other.y + ny * bRadius));
                        // Slide tangential velocity smoothly along building wall
                        const vn = (u.vx || 0) * nx + (u.vy || 0) * ny;
                        if (vn < 0) {
                            u.vx = (u.vx || 0) - vn * nx;
                            u.vy = (u.vy || 0) - vn * ny;
                        }
                    }
                }
            } else {
                const minDist = (u.isBoss || other.isBoss) ? 28 : 18;
                const dx = wrapDX(other.x, u.x);
                const dy = u.y - other.y;
                const d = Math.hypot(dx, dy);
                if (d > 0.01 && d < minDist) {
                    const push = (minDist - d) * 0.45;
                    u.x = wrapX(u.x + (dx / d) * push);
                    u.y = Math.max(1320, Math.min(WORLD_H - 160, u.y + (dy / d) * push));
                } else if (d <= 0.01) {
                    u.x = wrapX(u.x + (isEnemy ? -2 : 2));
                }
            }
        }
    }

    update(dt) {
        // Smooth WASD / Arrow camera panning (active even when simulation is paused, yielded during Direct Hero Control)
        if (this.keysDown && this.keysDown.size > 0 && !this._heroControl?.active) {
            let panX = 0;
            let panY = 0;
            if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) panX -= 1;
            if (this.keysDown.has('d') || this.keysDown.has('arrowright')) panX += 1;
            if (this.keysDown.has('w') || this.keysDown.has('arrowup')) panY -= 1;
            if (this.keysDown.has('s') || this.keysDown.has('arrowdown')) panY += 1;
            if (panX !== 0 || panY !== 0) {
                const boost = this.keysDown.has('shift') ? 2.0 : 1.0;
                if (this.globeMode) {
                    this.globeYaw -= panX * dt * 1.4 * boost;
                    this.globePitch = Math.max(-0.9, Math.min(0.9, this.globePitch + panY * dt * 1.1 * boost));
                } else {
                    if (this.cam.followSelected) {
                        this.cam.followSelected = false;
                        this.updateZoomHUD();
                    }
                    const spd = (680 / Math.max(0.25, this.cam.zoom)) * boost;
                    this.cam.targetX = wrapX(this.cam.targetX + panX * spd * dt);
                    this.cam.targetY = Math.max(1220, Math.min(WORLD_H - 180, this.cam.targetY + panY * spd * dt));
                }
            }
        }

        // Keep camera & globe interpolation responsive even while paused
        if (this.simSpeed === 0) {
            this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * Math.min(1, dt * 10);
            this.cam.x = wrapX(this.cam.x + wrapDX(this.cam.x, this.cam.targetX) * Math.min(1, dt * 10));
            this.cam.y += (this.cam.targetY - this.cam.y) * Math.min(1, dt * 10);
            return;
        }

        dt = Math.min(0.08, dt * this.simSpeed);
        this.time += dt;
        this.worldYear = Math.floor(1 + this.time / 12);
        this.autoSaveTimer = (this.autoSaveTimer ?? 60) - dt;
        if (this.autoSaveTimer <= 0) {
            this.autoSaveTimer = 60;
            this.saveEmpireState(true);
        }

        // Advance 3-stage construction progress for any blueprints under construction
        for (let i = 0; i < this.buildings.length; i++) {
            const b = this.buildings[i];
            if (b.progress !== undefined && b.progress < 1.0) {
                b.progress = Math.min(1.0, b.progress + dt * 0.22);
                b.constructionProgress = b.progress;
                if (b.progress >= 1.0 && !b._completedBanner) {
                    b._completedBanner = true;
                    this.spawnFloatText(b.x, b.y - 45, `${b.icon} ${b.name} Complete!`, '#4ade80');
                }
            }
        }
        if (this.greatCometTimer > 0) this.greatCometTimer = Math.max(0, this.greatCometTimer - dt);
        if (this.globalTimeSlowTimer > 0) this.globalTimeSlowTimer = Math.max(0, this.globalTimeSlowTimer - dt);
        const enemyTimeScale = this.globalTimeSlowTimer > 0 ? 0.12 : 1.0;

        // Populate SpatialGrid for O(N) unit separation & building push-out
        this.spatialGrid.clear();
        for (let i = 0; i < this.villagers.length; i++) this.spatialGrid.insert(this.villagers[i]);
        for (let i = 0; i < this.enemies.length; i++) this.spatialGrid.insert(this.enemies[i]);
        for (let i = 0; i < this.buildings.length; i++) {
            const b = this.buildings[i];
            b._isBuilding = true;
            this.spatialGrid.insert(b);
        }

        // Adaptive Web Audio Soundtrack, Spatial Ambience & Slow-Mo Audio Filter
        this.sfx.musicEnabled = this.musicEnabled;
        this.sfx.updateAdaptiveAudio(this, dt);

        // Tactical RTS Cooldowns/Stances, Sovereign Saga, 3rd-Person Hero Control, Siege Warfare & Fog/Ruins
        this._tactics?.step?.(this, dt);
        this._saga?.step?.(this, dt);
        this._heroControl?.step?.(this, dt);
        this._siege?.step?.(this, dt);
        this._fogRuins?.step?.(this, dt);

        // Periodic Imperial Tax Collection Every 8 Seconds
        this.globalTaxTimer -= dt;
        if (this.globalTaxTimer <= 0) {
            this.globalTaxTimer = 8.0;
            if (this.taxRate > 0) {
                let cycleTax = 0;
                for (let i = 0; i < this.villagers.length; i++) {
                    const u = this.villagers[i];
                    if ((u.walletGold || 0) > 4) {
                        const t = Math.max(1, Math.round(u.walletGold * this.taxRate * 0.35));
                        u.walletGold -= t;
                        u.taxPaidTotal = (u.taxPaidTotal || 0) + t;
                        cycleTax += t;
                    }
                }
                if (cycleTax > 0) {
                    this.resources.gold += cycleTax;
                    this.totalTaxesCollected += cycleTax;
                    this.updateHUD();
                }
            }
        }

        // Generational Dynasty Births: Married Citizen Couples Welcome Apprentice Heirs
        this.generationalBirthTimer -= dt;
        if (this.generationalBirthTimer <= 0) {
            this.generationalBirthTimer = 14.0;
            if (this.villagers.length < this.maxBrowserAgents) {
                const eligibleParents = this.villagers.filter(
                    v => !v.isT101s && !v.isShadowClone && (v.age ?? 20) >= 18 && v.partnerName && (v.walletGold || 0) >= 36
                );
                const parent = eligibleParents.length > 0
                    ? eligibleParents[(this._birthCursor = ((this._birthCursor || 0) + 1) % eligibleParents.length)]
                    : null;
                if (parent) {
                    parent.walletGold -= 14;
                    parent.personalGold = parent.walletGold;
                    const heir = this.createVillager(parent.x + 16, clampDryLandY(parent.y + 12, 1450, 2800), `${parent.name.split('-')[0]} Jr`, false);
                    heir.fightingStyle = parent.fightingStyle;
                    heir.bender = parent.bender;
                    heir.tribeId = parent.tribeId || 'player';
                    heir.tribeName = parent.tribeName || 'Aethelgard Empire';
                    heir.tribeColor = parent.tribeColor || '#0f766e';
                    heir.walletGold = 25;
                    heir.personalGold = 25;
                    heir.age = 0;
                    heir.childScale = 0.55;
                    heir.mindDesire = `👶 Apprentice Heir of ${parent.name}`;
                    heir.thoughtBubble = '👶 Born to the Tribe!';
                    heir.thoughtTimer = 4.0;
                    this.villagers.push(heir);
                    this.empirePopBillions = +(this.empirePopBillions + 0.04).toFixed(2);
                    this.updateHUD();
                }
            }
        }

        // Smooth Camera Follow & Interpolation
        const followedUnit = this.getSelectedUnit();
        if ((this.cam.followSelected || this.duelCamActive) && followedUnit && !this.globeMode) {
            this.cam.targetX = followedUnit.x;
            this.cam.targetY = followedUnit.y;
        }
        const dxCam = wrapDX(this.cam.x, this.cam.targetX);
        this.cam.x = wrapX(this.cam.x + dxCam * Math.min(1, dt * 8));
        this.cam.y += (this.cam.targetY - this.cam.y) * Math.min(1, dt * 8);
        this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * Math.min(1, dt * 8);

        // Update Citizens & Hero t101s
        for (let i = this.villagers.length - 1; i >= 0; i--) {
            const u = this.villagers[i];
            if (u.isShadowClone) {
                u.cloneLife -= dt;
                if (u.cloneLife <= 0) {
                    if (u.hasOneRing) this.removeOneRing('Shadow Clone dissipated', true);
                    if (Array.isArray(this.selectedIds)) {
                        const sIdx = this.selectedIds.indexOf(u.id);
                        if (sIdx !== -1) this.selectedIds.splice(sIdx, 1);
                    }
                    this.villagers.splice(i, 1);
                    continue;
                }
            }

            if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
            if (u.directOrderTimer > 0) u.directOrderTimer = Math.max(0, u.directOrderTimer - dt);
            if (u.thoughtTimer > 0) u.thoughtTimer = Math.max(0, u.thoughtTimer - dt);
            if (u.attackCooldown > 0) u.attackCooldown = Math.max(0, u.attackCooldown - dt);
            if (u.swingAnim > 0) u.swingAnim = Math.max(0, u.swingAnim - dt * 2.2);
            if ((u._attackWindup || 0) > 0) u._attackWindup = Math.max(0, u._attackWindup - dt);
            if (u.dodgeAnim > 0) u.dodgeAnim = Math.max(0, u.dodgeAnim - dt * 1.8);
            if (u.blockAnim > 0) u.blockAnim = Math.max(0, u.blockAnim - dt * 2.0);

            // Personal Needs, Aging, Child Growth & Natural/Combat Death
            u.age = (u.age ?? 20) + (dt / 12) * (u.hasOneRing ? 0.25 : 1.0);
            if (u.age < 18) {
                u.childScale = 0.55 + 0.45 * (u.age / 18);
            } else {
                u.childScale = 1.0;
            }
            if ((u.hp <= 0 && !u.invincible) || (!u.invincible && u.age >= (u.maxAge || 90))) {
                const cause = u.hp <= 0 ? 'Fell in battle' : 'Passed away peacefully of old age';
                u.hp = 0;
                this.handleUnitDeath(u, cause, null, false);
                if (Array.isArray(this.selectedIds)) {
                    const sIdx = this.selectedIds.indexOf(u.id);
                    if (sIdx !== -1) this.selectedIds.splice(sIdx, 1);
                }
                this.villagers.splice(i, 1);
                continue;
            }
            if (this.oneRing.dropped && u.age >= 12) {
                const ringDist = wrappedDist(u.x, u.y, this.oneRing.x, this.oneRing.y);
                if (ringDist < 28) {
                    this.equipOneRing(u, 'Recovered from the battlefield');
                } else if (ringDist < 420 && !u.targetEntity && u.directOrderTimer <= 0) {
                    u.targetX = this.oneRing.x;
                    u.targetY = this.oneRing.y;
                    u.mindDesire = '💍 Rushing to claim the One Ring!';
                }
            }
            u.hunger = Math.min(100, (u.hunger || 0) + dt * 0.8);
            u.socialNeed = Math.min(100, (u.socialNeed || 0) + dt * 0.9);
            u.econTimer = (u.econTimer || 3.0) - dt;
            if (u.econTimer <= 0) {
                u.econTimer = 4.5;
                const wageMult = this.researchedTechs.imperialTaxCarts ? 1.3 : 1.0;
                const earned = Math.round((u.wage || 6) * wageMult);
                u.walletGold = (u.walletGold || 0) + earned;
                this.resources.food += 0.4;
                this.resources.wood += 0.35;
                this.resources.stone += 0.25;
            }

            // Garrisoned Rampart Defenders remain atop fortress walls firing volleys
            if (u._garrisonedBuildingId) {
                continue;
            }
            // Directly possessed Hero t101s is steered exclusively by WASD / Gamepad input
            const isDirectHero = Boolean(this._heroControl?.active && u === this._heroControl.getHero(this));
            if (isDirectHero) {
                this.resolveUnitPhysics(u, dt, false);
                continue;
            }

            // Autonomous Mind Decision
            u.mindTimer -= dt;
            if (u.mindTimer <= 0) {
                u.mindTimer = 2.4 + Math.random() * 2.5;
                this.evaluateAutonomousMind(u);
            }

            // Combat Engagement
            if (u.targetEntity && (u.targetEntity.hp <= 0 || u.targetEntity.controlledByRing)) u.targetEntity = null;
            if (u.targetEntity) {
                const styleSpec = FIGHTING_STYLES[u.fightingStyle] || FIGHTING_STYLES.berserker;
                const d = wrappedDist(u.x, u.y, u.targetEntity.x, u.targetEntity.y);
                if (d <= styleSpec.range) {
                    if (u.attackCooldown <= 0) this.performUnitAttack(u, u.targetEntity);
                } else {
                    u.targetX = u.targetEntity.x;
                    u.targetY = u.targetEntity.y;
                }
            }

            // Movement & Speedster Afterimages + Terrain/Water Physics + Bridge/Obstacle Steering
            const terrainSpeedMult = this.applyTerrainPhysics(u, dt, false);
            if ((u._hitStopTimer || 0) > 0) {
                u._hitStopTimer = Math.max(0, u._hitStopTimer - dt);
                u.vx = 0;
                u.vy = 0;
            } else if (u.targetX !== null && u.targetY !== null) {
                const rawDist = wrappedDist(u.x, u.y, u.targetX, u.targetY);
                if (rawDist > 8) {
                    const baseSpd = FIGHTING_STYLES[u.fightingStyle]?.speed || 110;
                    const mountMult = u.mountType ? 1.32 : 1.0;
                    const spd = baseSpd * (u.lightningSpeed ? 3.2 : 1.0) * (u.skySoar ? 1.25 : 1.0) * mountMult * terrainSpeedMult;
                    const steered = this.computeSteeredVelocity(u, u.targetX, u.targetY, spd);
                    u.vx = steered.vx;
                    u.vy = steered.vy;
                    const nextX = wrapX(u.x + u.vx * dt);
                    const nextY = Math.max(1320, Math.min(WORLD_H - 160, u.y + u.vy * dt));
                    if (this.canSafelyEnter(u, nextX, nextY)) {
                        u.x = nextX;
                        u.y = nextY;
                        u.facing = u.vx >= 0 ? 1 : -1;
                        u.walkPhase += dt * (u.lightningSpeed ? 22 : 9);
                        if (u.lightningSpeed && Math.random() < 0.45) {
                            this.afterimages.push({
                                x: u.x,
                                y: u.y,
                                color: u.hasOneRing ? '#f43f5e' : '#38bdf8',
                                alpha: 0.55,
                                life: 0.25
                            });
                        }
                    } else {
                        u.vx = 0;
                        u.vy = 0;
                        u.targetX = null;
                        u.targetY = null;
                    }
                } else {
                    u.vx = 0;
                    u.vy = 0;
                    u.targetX = null;
                    u.targetY = null;
                }
            } else {
                u.vx = 0;
                u.vy = 0;
            }
            this.resolveUnitPhysics(u, dt, false);
        }

        // Update Hostile Raiders & Bosses
        const ringBearer = this.getRingBearer();
        const friendlyRingBearer = ringBearer && this.villagers.includes(ringBearer) ? ringBearer : null;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            e.age = (e.age ?? 24) + (dt * enemyTimeScale / 12) * (e.hasOneRing ? 0.25 : 1.0);
            if (e.hp <= 0 || e.age >= (e.maxAge || 85)) {
                const eCause = e.hp <= 0 ? 'Slain in combat' : 'Died of old age';
                e.hp = 0;
                this.handleUnitDeath(e, eCause, null, true);
                this.enemies.splice(i, 1);
                continue;
            }
            if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
            if ((e._hitStopTimer || 0) > 0) e._hitStopTimer = Math.max(0, e._hitStopTimer - dt);
            if ((e.swingAnim || 0) > 0) e.swingAnim = Math.max(0, e.swingAnim - dt * 2.2);
            if ((e._attackWindup || 0) > 0) e._attackWindup = Math.max(0, e._attackWindup - dt);
            if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt * enemyTimeScale);
            const eTerrMult = this.applyTerrainPhysics(e, dt * enemyTimeScale, true);
            if (this.oneRing.dropped && !e.controlledByRing) {
                const rd = wrappedDist(e.x, e.y, this.oneRing.x, this.oneRing.y);
                if (rd < 28) {
                    this.equipOneRing(e, 'Seized by a hostile warrior!');
                } else if (rd < 520) {
                    const dx = wrapDX(e.x, this.oneRing.x);
                    const dy = this.oneRing.y - e.y;
                    const spd = (e.speed || 90) * enemyTimeScale * eTerrMult;
                    e.facing = dx >= 0 ? 1 : -1;
                    const nextX = wrapX(e.x + (dx / rd) * spd * dt);
                    const nextY = Math.max(1320, Math.min(WORLD_H - 160, e.y + (dy / rd) * spd * dt));
                    if (this.canSafelyEnter(e, nextX, nextY)) {
                        e.x = nextX;
                        e.y = nextY;
                    }
                    this.resolveUnitPhysics(e, dt * enemyTimeScale, true);
                    continue;
                }
            }
            if (!e.controlledByRing && this.villagers.length > 0) {
                const hostileToPlayer = this.isEnemyHostileToPlayer(e);
                const ownerAi = e.aiOwnerId ? this.aiPlayers.find(a => a && a.id === e.aiOwnerId) : null;
                const isAlliedGuard = Boolean(ownerAi && (ownerAi.stance === 'allied' || ownerAi.stance === 'vassal'));
                const blizzardMult = this.weatherMode === 3 ? 0.8 : 1.0;
                let nearest = null;
                let nearestIsEnemy = false;
                let bestD = 360;
                const ringSeekRange = e.ringCrusader ? 999999 : 650;
                if (hostileToPlayer && friendlyRingBearer && friendlyRingBearer.hp > 0 && wrappedDist(e.x, e.y, friendlyRingBearer.x, friendlyRingBearer.y) < ringSeekRange) {
                    nearest = friendlyRingBearer;
                    bestD = wrappedDist(e.x, e.y, friendlyRingBearer.x, friendlyRingBearer.y);
                } else {
                    if (hostileToPlayer) {
                        for (let j = 0; j < this.villagers.length; j++) {
                            const v = this.villagers[j];
                            if (v.hp <= 0) continue;
                            const d = wrappedDist(e.x, e.y, v.x, v.y);
                            if (d < bestD) { bestD = d; nearest = v; }
                        }
                    }
                    // Rival Kingdoms can wage war on each other, and Allied/Vassal guards defend against Hostile raiders!
                    if (!nearest && e.aiOwnerId) {
                        for (let j = 0; j < this.enemies.length; j++) {
                            const other = this.enemies[j];
                            if (other === e || other.hp <= 0 || other.controlledByRing) continue;
                            if (isAlliedGuard) {
                                if (!this.isEnemyHostileToPlayer(other)) continue;
                            } else if (!other.aiOwnerId || other.aiOwnerId === e.aiOwnerId) {
                                continue;
                            }
                            const d = wrappedDist(e.x, e.y, other.x, other.y);
                            if (d < bestD) { bestD = d; nearest = other; nearestIsEnemy = true; }
                        }
                    }
                }
                if (nearest) {
                    const dx = wrapDX(e.x, nearest.x);
                    const dy = nearest.y - e.y;
                    e.facing = dx >= 0 ? 1 : -1;
                    const eRange = e.fightingStyle === 'archery' ? 230 : (e.bender ? 105 : 34);
                    if ((e._hitStopTimer || 0) > 0) {
                        e.vx = 0;
                        e.vy = 0;
                    } else if (bestD > eRange) {
                        const spd = ((e.hasOneRing ? 145 : (e.speed || 85))) * enemyTimeScale * eTerrMult * blizzardMult;
                        const steered = this.computeSteeredVelocity(e, nearest.x, nearest.y, spd);
                        e.vx = steered.vx;
                        e.vy = steered.vy;
                        const nextX = wrapX(e.x + e.vx * dt);
                        const nextY = Math.max(1320, Math.min(WORLD_H - 160, e.y + e.vy * dt));
                        if (this.canSafelyEnter(e, nextX, nextY)) {
                            e.x = nextX;
                            e.y = nextY;
                            e.walkPhase = (e.walkPhase || 0) + dt * 9;
                        }
                    } else if ((e.attackCooldown || 0) <= 0) {
                        e.vx = 0;
                        e.vy = 0;
                        e._attackWindup = 0.12;
                        e.swingAnim = 0.45;
                        e.attackCooldown = e.hasOneRing ? 0.65 : (e.fightingStyle === 'archery' ? 1.4 : 1.1);
                        const edmg = e.attack || 12;
                        if (e.fightingStyle === 'archery') {
                            this.spawnParabolicArrow(e, nearest.x, nearest.y, 'broadhead', nearest);
                        } else {
                            const eAng = Math.atan2(nearest.y - e.y, wrapDX(e.x, nearest.x));
                            this.slashRibbons.push({
                                x: wrapX(e.x + Math.cos(eAng) * 16),
                                y: e.y + Math.sin(eAng) * 10 - 12,
                                facing: e.facing || 1,
                                angle: eAng,
                                radius: e.isBoss ? 34 : 20,
                                width: e.isBoss ? 9 : 5,
                                isHeavy: Boolean(e.isBoss || e.hasOneRing),
                                color: e.isBoss ? '#f43f5e' : '#fb7185',
                                life: 0.24,
                                maxLife: 0.24
                            });
                            if (e.bender) {
                                const bColor = e.bender === 'fire' ? '#f97316' : (e.bender === 'water' ? '#38bdf8' : (e.bender === 'earth' ? '#a3e635' : '#e2e8f0'));
                                this.parryRings.push({ x: nearest.x, y: nearest.y, radius: 8, maxRadius: 48, color: bColor, life: 0.3 });
                                if (e.bender === 'fire' && this._siege) {
                                    for (let bi = 0; bi < this.buildings.length; bi++) {
                                        const b = this.buildings[bi];
                                        if (b && !b._collapsed && wrappedDist(e.x, e.y, b.x, b.y) < 95) {
                                            this._siege.igniteBuilding(this, b, 0.48);
                                            break;
                                        }
                                    }
                                }
                            }
                            if (!nearest.invincible && !((nearest._iframeTimer || 0) > 0)) {
                                const defMit = Math.max(0.55, 1 - (nearest._formationDefense || 0));
                                nearest.hp -= Math.max(1, Math.round(edmg * defMit));
                                nearest.hitFlash = 0.18;
                                if (nearest.hp <= 0) {
                                    e.kills = (e.kills || 0) + 1;
                                    this.handleUnitDeath(nearest, `Slain by ${e.name}`, e, nearestIsEnemy);
                                }
                            }
                            this.applyKnockback(nearest, e.x, e.y, e.isBoss || e.hasOneRing ? 220 : 120);
                        }
                    }
                }
            }
            this.resolveUnitPhysics(e, dt * enemyTimeScale, true);
        }

        // Update Watchtowers, Town Centers, Siege Engines & Naval War Galleys
        for (let i = 0; i < this.buildings.length; i++) {
            const b = this.buildings[i];
            if (b.owner === 'player' && (b.type === 'tower' || b.type === 'town_center' || b.type === 'gatehouse')) {
                b.shootTimer = (b.shootTimer || 0) - dt;
                if (b.shootTimer <= 0) {
                    const target = this.enemies.find(e => this.isEnemyHostileToPlayer(e) && wrappedDist(b.x, b.y, e.x, e.y) < 340);
                    if (target) {
                        b.shootTimer = 1.65;
                        this.spawnParabolicArrow({ id: b.id, name: b.name, x: b.x, y: b.y - 24, attack: 22 }, target.x, target.y, 'broadhead', target);
                    }
                }
            }
        }

        for (let i = 0; i < this.siegeEngines.length; i++) {
            const s = this.siegeEngines[i];
            s.shootTimer = (s.shootTimer || 0) - dt;
            if (s.shootTimer <= 0) {
                const target = this.enemies.find(e => this.isEnemyHostileToPlayer(e) && wrappedDist(s.x, s.y, e.x, e.y) < 420);
                if (target) {
                    s.shootTimer = 3.2;
                    this.spawnParabolicArrow({ id: s.id, name: 'Siege Engine', x: s.x, y: s.y - 18, attack: 55 }, target.x, target.y, 'phoenix', target);
                }
            }
        }

        for (let i = 0; i < this.warGalleys.length; i++) {
            const g = this.warGalleys[i];
            g.x = wrapX(g.x + g.vx * dt);
            g.shootTimer = (g.shootTimer || 0) - dt;
            if (g.shootTimer <= 0) {
                const target = this.enemies.find(e => this.isEnemyHostileToPlayer(e) && wrappedDist(g.x, g.y, e.x, e.y) < 360);
                if (target) {
                    g.shootTimer = 2.4;
                    this.spawnParabolicArrow({ id: g.id, name: 'War Galley', x: g.x, y: g.y - 12, attack: 38 }, target.x, target.y, 'phoenix', target);
                }
            }
        }

        // AI Kingdoms: Autonomous Development, Age Advancement, Ring-Crusades & Rival Wars
        for (let i = 0; i < this.aiPlayers.length; i++) {
            const ai = this.aiPlayers[i];
            if (ai.fallen) continue;

            // Check if Kingdom's Capital still stands
            const cap = this.buildings.find(b => b.owner === ai.id && b.type === 'town_center');
            if (!cap || cap.hp <= 0) {
                ai.fallen = true;
                ai.stance = 'fallen';
                ai.warGoal = 'Fallen Empire';
                this.resources.gold += 250;
                this.addChronicle('empires', `Fall of ${ai.tribe}`, `${ai.tribe} led by ${ai.name} collapsed in Year ${this.worldYear} when their capital fell!`);
                this.showBanner('🏚️', `KINGDOM FALLEN: ${ai.tribe} has collapsed (+250🪙 plunder)!`);
                this.updateHUD();
                continue;
            }

            // Kingdom Economy, Construction & Age Progression
            ai.devTimer = (ai.devTimer ?? 10) - dt;
            if (ai.devTimer <= 0) {
                ai.devTimer = 11 + Math.random() * 4;
                ai.gold = (ai.gold || 0) + 40 + (ai.ageLevel || 1) * 20;

                // Construct new Kingdom buildings up to 10 per tribe
                const aiBuildings = this.buildings.filter(b => b.owner === ai.id);
                if (ai.gold >= 130 && aiBuildings.length < 10) {
                    const buildPool = ['hut', 'barracks', 'tower', 'forge', 'shrine'];
                    const bType = buildPool[aiBuildings.length % buildPool.length];
                    const spec = BUILDING_SPECS[bType];
                    if (spec) {
                        ai.gold -= 110;
                        const ang = aiBuildings.length * 1.15;
                        const dist = 110 + (aiBuildings.length % 3) * 65;
                        this.buildings.push({
                            id: this.nextId++,
                            type: bType,
                            name: `${ai.tribe} ${spec.name}`,
                            icon: spec.icon,
                            x: wrapX(ai.x + Math.cos(ang) * dist),
                            y: clampDryLandY(ai.y + Math.sin(ang) * dist * 0.55, 1740, 2850),
                            hp: spec.hp,
                            maxHp: spec.hp,
                            radius: spec.radius,
                            owner: ai.id,
                            customColor: ai.color,
                            shootTimer: 0
                        });
                    }
                }

                // Advance Kingdom Age (Stone -> Tool -> Bronze -> Imperial)
                const nextAgeCost = 240 * ((ai.ageLevel || 1) + 1);
                if ((ai.ageLevel || 1) < 3 && ai.gold >= nextAgeCost) {
                    ai.gold -= nextAgeCost;
                    ai.ageLevel++;
                    this.addChronicle('empires', `${ai.tribe} Enters ${AGE_EPOCHS[ai.ageLevel].title}`, `${ai.name}'s ${ai.tribe} grew in might and reached ${AGE_EPOCHS[ai.ageLevel].title} in Year ${this.worldYear}.`);
                    this.showBanner(ai.icon || '👑', `${ai.tribe} advanced to ${AGE_EPOCHS[ai.ageLevel].title}!`);
                }

                // The One Ring tempts ambitious neutral Kingdoms into declaring Ring-Wars!
                if (ai.stance === 'neutral' && ai.gold >= 340 && (this.oneRing.dropped || Math.random() < 0.25)) {
                    ai.stance = 'hostile';
                    ai.relationScore = Math.min(ai.relationScore ?? 0, -50);
                    ai.diplomacyReason = 'Declared Ring-War for World Dominion';
                    ai.warGoal = 'Seize the One Ring';
                    this.addChronicle('empires', `${ai.tribe} Declares a Ring-War!`, `Tempted by the One Ring, ${ai.name} of ${ai.tribe} declared war to seize the Ring and rule the world!`);
                    this.showBanner('⚔️', `${ai.tribe} has declared a Ring-War for World Dominion!`);
                }
            }

            // Ring-Crusade Warbands & Tributary Income
            ai.tributeTimer = (ai.tributeTimer || 12) - dt;
            if (ai.tributeTimer <= 0) {
                ai.tributeTimer = 14;
                if (ai.stance === 'vassal') {
                    this.resources.gold += 30;
                    this.updateHUD();
                } else if (ai.stance === 'hostile' && this.enemies.length < 44) {
                    const raider = this.createEnemyRaider(ai.x + (Math.random() - 0.5) * 90, clampDryLandY(ai.y + 60, 1520, 2850), `${ai.tribe} Raider`, false, ai.id);
                    raider.attack += (ai.ageLevel || 1) * 5;
                    raider.maxHp += (ai.ageLevel || 1) * 45;
                    raider.hp = raider.maxHp;
                    this.enemies.push(raider);
                }
                // Rival tribe warriors can also defect & join your tribe if your tax rate is welcoming!
                if (this.taxRate <= 0.20 && this.villagers.length < this.maxBrowserAgents && Math.random() < 0.28) {
                    const defector = this.createVillager(ai.x + 30, ai.y + 30, `${ai.tribe.split(' ')[0]} Defector-${this.nextId}`, false);
                    defector.joy = 92;
                    defector.loyalty = 88;
                    defector.targetX = 820 + (Math.random() - 0.5) * 140;
                    defector.targetY = 2320 + (Math.random() - 0.5) * 90;
                    defector.mindDesire = `🤝 Defected from ${ai.tribe} to join Aethelgard!`;
                    defector.thoughtBubble = '🤝 Joining Aethelgard!';
                    defector.thoughtTimer = 4.5;
                    this.villagers.push(defector);
                    this.totalTribeMigrations++;
                    this.updateHUD();
                }
            }

            // Dynamic Diplomacy Shifts Driven by the One Ring, Taxes & Realm Ambition
            if (ai.stance !== 'vassal') {
                ai.diplomacyTimer = (ai.diplomacyTimer ?? 20) - dt;
                if (ai.diplomacyTimer <= 0) {
                    ai.diplomacyTimer = 20 + Math.random() * 8;
                    let delta = 0;
                    let reason = ai.diplomacyReason || 'Border Politics';
                    const friendlyBearer = this.getFriendlyRingBearer();
                    if (this.oneRing.dropped) {
                        delta -= 14;
                        reason = 'Covets the unclaimed One Ring';
                    } else if (friendlyBearer) {
                        delta -= (this.villagers.length > 105 || this.ageLevel >= 2) ? 14 : 8;
                        reason = 'Envious of Aethelgard’s One Ring';
                    }
                    if (this.taxRate <= 0.15) {
                        delta += 10;
                        if (delta > 0) reason = 'Welcoming trade & low Imperial taxes';
                    } else if (this.taxRate >= 0.40) {
                        delta -= 12;
                        reason = 'Resents harsh Imperial taxation';
                    }
                    if ((ai.gold || 0) >= 380 && (ai.ageLevel || 1) >= 2) {
                        delta -= 8;
                    } else if ((ai.gold || 0) < 150) {
                        delta += 10;
                        if (delta > 0) reason = 'Seeking peace to rebuild realm';
                    }

                    ai.relationScore = Math.max(-100, Math.min(100, (ai.relationScore ?? 0) + delta));
                    ai.diplomacyReason = reason;
                    const oldStance = ai.stance;
                    const newStance = ai.relationScore >= 40 ? 'allied' : (ai.relationScore <= -25 ? 'hostile' : 'neutral');
                    if (newStance !== oldStance) {
                        ai.stance = newStance;
                        ai.warGoal = newStance === 'hostile' ? 'Seize the One Ring' : (newStance === 'allied' ? 'Joint Pact' : 'Develop Realm');
                        this.addChronicle('empires', `${ai.tribe}: ${oldStance.toUpperCase()} → ${newStance.toUpperCase()}`, `In Year ${this.worldYear}, ${ai.name}'s ${ai.tribe} shifted from ${oldStance} to ${newStance} (${reason}).`);
                        this.showBanner(ai.icon || '📜', `Diplomacy Shift: ${ai.tribe} is now ${newStance.toUpperCase()} (${reason})!`);
                        this.renderDiplomacyPanel();
                    }
                }
            }

            // Launch Coordinated War-Army (Vanguard + Skilled Benders + Archers + War-Captain) to Seize the One Ring!
            ai.crusadeTimer = (ai.crusadeTimer ?? 20) - dt;
            if (ai.crusadeTimer <= 0) {
                ai.crusadeTimer = 28 + Math.random() * 10;
                if (ai.stance === 'hostile' && this.enemies.length < 85 && (ai.gold || 0) >= 90) {
                    const targetRing = this.getRingBearer() || (this.oneRing.dropped ? this.oneRing : null);
                    if (targetRing) {
                        const armySize = Math.min(11, 5 + (ai.ageLevel || 1) * 2);
                        ai.gold -= 80;
                        const shortName = ai.tribe.split(' ')[0];
                        const roles = ['phalanx', 'juggernaut', 'kungfu', 'archery', 'berserker'];
                        const elements = ['fire', 'water', 'earth', 'air'];
                        for (let k = 0; k < armySize; k++) {
                            const isCaptain = k === 0;
                            const role = isCaptain ? 'juggernaut' : roles[k % roles.length];
                            const elem = (k % 2 === 1 || isCaptain) ? elements[k % elements.length] : null;
                            const title = isCaptain ? `${shortName} War-Captain` : (elem ? `${shortName} ${elem.toUpperCase()}-Bender` : `${shortName} ${role}`);
                            const soldier = this.createEnemyRaider(
                                ai.x + ((k % 4) - 1.5) * 32,
                                ai.y + 65 + Math.floor(k / 4) * 26,
                                title,
                                false,
                                ai.id
                            );
                            soldier.fightingStyle = role;
                            soldier.bender = elem;
                            if (elem === 'water') soldier.canSwim = true;
                            soldier.ringCrusader = true;
                            soldier.speed = role === 'phalanx' || role === 'juggernaut' ? 96 : 114;
                            soldier.attack += (ai.ageLevel || 1) * 7 + (isCaptain ? 14 : 0);
                            soldier.maxHp += (ai.ageLevel || 1) * 75 + (isCaptain ? 220 : 0);
                            soldier.hp = soldier.maxHp;
                            this.enemies.push(soldier);
                        }
                        this.addChronicle('empires', `${ai.tribe} Launches ${armySize}-Warrior Ring-Army!`, `${ai.name} mustered ${armySize} skilled benders, phalanx & archers in Year ${this.worldYear} to seize the One Ring!`);
                        this.showBanner('⚔️', `${ai.tribe} mustered a ${armySize}-warrior War-Army (Benders & Archers) for the One Ring!`);
                    }
                }
            }
        }

        // Update True 3D Ballistic Arrows & Projectiles (Gravity + Wind + Swept Collision)
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            const prevX = p.x;
            const prevY = p.y;
            const prevScreenY = p.y - p.z;

            if (typeof p.vx === 'number' && typeof p.vz === 'number') {
                const g = p.gravity || 360;
                p.age = (p.age || 0) + dt;
                // Crosswind acceleration
                p.vx += (this.windVx || 0) * 0.45 * dt;
                p.vy += (this.windVy || 0) * 0.45 * dt;
                p.vz -= g * dt;
                p.x = wrapX(p.x + p.vx * dt);
                p.y = Math.max(1220, Math.min(WORLD_H - 120, p.y + p.vy * dt));
                p.z = p.z + p.vz * dt;
                p.progress = Math.min(1, p.progress + (p.speed || 1) * dt);
            } else {
                p.progress += p.speed * dt;
                const t = Math.min(1, p.progress);
                p.x = wrapX(p.startX + wrapDX(p.startX, p.targetX) * t);
                p.y = p.startY + (p.targetY - p.startY) * t;
                p.z = 4 * p.arcHeight * t * (1 - t) + (1 - t) * 16;
            }

            const screenY = p.y - p.z;
            p.angle = Math.atan2(screenY - prevScreenY, wrapDX(prevX, p.x));
            p.trail.push({ x: p.x, y: p.y, z: p.z });
            if (p.trail.length > 14) p.trail.shift();

            // Swept mid-flight collision against solid structures & units via SpatialGrid
            let impacted = false;
            let hitUnit = null;
            const localElev = this.getTerrainElevation(p.x, p.y);
            const relGroundZ = p.z - Math.max(0, localElev - (p.startElev || 0));
            if (this.spatialGrid && (p.age || 0) > 0.08 && relGroundZ <= 44) {
                const segMidX = wrapX(prevX + wrapDX(prevX, p.x) * 0.5);
                const segMidY = (prevY + p.y) * 0.5;
                const nearby = this.spatialGrid.query(segMidX, segMidY, 56);
                for (let j = 0; j < nearby.length; j++) {
                    const obj = nearby[j];
                    if (!obj || obj.id === p.shooterId) continue;
                    if (obj._isBuilding && !obj._collapsed && relGroundZ < 36) {
                        const bRad = (obj.radius || 32) * 0.85;
                        if (wrappedDist(p.x, p.y, obj.x, obj.y) < bRad) {
                            // Damage enemy/rival building on direct hit
                            if ((p.owner === 'player' && obj.owner !== 'player') || (p.owner === 'enemy' && obj.owner === 'player')) {
                                obj.hp = Math.max(0, (obj.hp ?? 500) - p.damage * 0.65);
                                obj._hitShake = 0.25;
                            }
                            impacted = true;
                            break;
                        }
                    } else if (!obj._isBuilding && obj.hp > 0 && relGroundZ < 30) {
                        const isFoe = p.owner === 'enemy'
                            ? this.villagers.includes(obj)
                            : (this.enemies.includes(obj) && this.isEnemyHostileToPlayer(obj));
                        if (isFoe && wrappedDist(p.x, p.y, obj.x, obj.y) < (obj.isBoss ? 28 : 18)) {
                            hitUnit = obj;
                            impacted = true;
                            break;
                        }
                    }
                }
            }

            const hitGround = relGroundZ <= 0 || (p.age && p.age >= (p.maxFlightTime || 3.5)) || (typeof p.vx !== 'number' && p.progress >= 1);
            if (impacted || hitGround) {
                const impactX = p.x;
                const impactY = p.y;
                const isSplash = p.kind === 'phoenix' || p.arrowKind === 'phoenix';
                const hitRadius = isSplash ? 95 : 42;
                const shooterUnit = p.shooterId
                    ? (p.owner === 'enemy' ? this.enemies : this.villagers).find(u => u.id === p.shooterId)
                    : null;
                const arrowCause = `Struck down by ${p.shooterName || (shooterUnit ? shooterUnit.name : 'Arrow Volley')}`;
                if (isSplash) {
                    this.parryRings.push({ x: impactX, y: impactY, radius: 10, maxRadius: 95, color: '#fb923c', life: 0.35 });
                    const victims = p.owner === 'enemy' ? this.villagers : this.enemies;
                    for (let j = 0; j < victims.length; j++) {
                        const e = victims[j];
                        if (p.owner !== 'enemy' && !this.isEnemyHostileToPlayer(e)) continue;
                        if (e.hp > 0 && !e.invincible && wrappedDist(impactX, impactY, e.x, e.y) <= hitRadius) {
                            e.hp -= p.damage;
                            e.hitFlash = 0.18;
                            this.applyKnockback(e, impactX, impactY, 170);
                            if (e.hp <= 0) this.recordUnitKill(shooterUnit, e, arrowCause, p.owner !== 'enemy');
                        }
                    }
                } else {
                    const victim = hitUnit || (p.targetEntity && p.targetEntity.hp > 0 && !(p.owner !== 'enemy' && !this.isEnemyHostileToPlayer(p.targetEntity)) && wrappedDist(impactX, impactY, p.targetEntity.x, p.targetEntity.y) <= hitRadius ? p.targetEntity : null);
                    if (victim && !victim.invincible) {
                        victim.hp -= p.damage;
                        victim.hitFlash = 0.18;
                        this.applyKnockback(victim, p.startX, p.startY, 95);
                        if (victim.hp <= 0) this.recordUnitKill(shooterUnit, victim, arrowCause, p.owner !== 'enemy');
                    }
                }
                this.embeddedArrows.push({
                    x: impactX,
                    y: impactY,
                    angle: p.angle,
                    life: 5.5
                });
                this.projectiles.splice(i, 1);
            }
        }

        // Update Falling Meteors
        for (let i = this.fallingMeteors.length - 1; i >= 0; i--) {
            const m = this.fallingMeteors[i];
            m.progress += dt * 1.35;
            if (m.progress >= 1) {
                this.parryRings.push({ x: m.targetX, y: m.targetY, radius: 14, maxRadius: 185, color: '#f97316', life: 0.65 });
                this._physicsEngine?.addDirectionalShake(14, 0, 1, 0.06);
                this._physicsEngine?.impulseTreesRadial(this, m.targetX, m.targetY, 260, 2.8);
                this._physicsEngine?.spawnGroundDecal(m.targetX, m.targetY, 'scorch', 42);
                this._physicsEngine?.spawnGroundDecal(m.targetX, m.targetY, 'crack', 36);
                for (let sp = 0; sp < 5; sp++) {
                    this._physicsEngine?.spawnSmokeOrSteam(m.targetX + (Math.random() - 0.5) * 32, m.targetY + (Math.random() - 0.5) * 18, 10, false, this._worldOrder?.windVx || 12);
                }
                const meteorCaster = this.getSelectedUnit() || this.getRingBearer();
                this.enemies.forEach(e => {
                    if (this.isEnemyHostileToPlayer(e) && wrappedDist(e.x, e.y, m.targetX, m.targetY) < 185) {
                        e.hp -= 240;
                        e.hitFlash = 0.25;
                        this.applyKnockback(e, m.targetX, m.targetY, 340);
                        if (e.hp <= 0) this.recordUnitKill(meteorCaster, e, 'Obliterated by Meteor Drop', true);
                    }
                });
                if (this._siege) {
                    for (let bi = 0; bi < this.buildings.length; bi++) {
                        const b = this.buildings[bi];
                        if (b && !b._collapsed && wrappedDist(b.x, b.y, m.targetX, m.targetY) < 175) {
                            this._siege.igniteBuilding(this, b, 0.68);
                        }
                    }
                }
                this.fallingMeteors.splice(i, 1);
            }
        }

        // Update 5-Point Verlet / PBD Ragdoll Death Bodies
        const ragDt = Math.min(0.05, Math.max(0.001, dt));
        for (let i = this.dyingUnits.length - 1; i >= 0; i--) {
            const d = this.dyingUnits[i];
            d.life -= dt;
            if (d.life <= 0) {
                this.dyingUnits.splice(i, 1);
                continue;
            }
            if (d._waterSplashed && (d._splashRadius || 0) < 34) {
                d._splashRadius = Math.min(34, (d._splashRadius || 4) + ragDt * 42);
            }
            if (Array.isArray(d.nodes) && d.nodes.length >= 5) {
                const sc = (d.isBoss ? 1.7 : 1.0) * (d.childScale || 1.0);
                const slope = getTerrainSlopeAt(d.x, d.y);
                const inRiver = Math.abs(d.y - RIVER_Y) < 52;
                const prePos = [];
                for (let nIdx = 0; nIdx < d.nodes.length; nIdx++) {
                    const n = d.nodes[nIdx];
                    n.vz -= 480 * ragDt;
                    if (n.z <= 1.2) {
                        n.vx -= (slope.gx || 0) * 90 * ragDt;
                        n.vy -= (slope.gy || 0) * 90 * ragDt;
                    }
                    n.x += n.vx * ragDt;
                    n.y += n.vy * ragDt;
                    n.z += n.vz * ragDt;
                    if (n.z <= 0) {
                        n.z = 0;
                        if (n.vz < -42) {
                            n.vz = Math.abs(n.vz) * (inRiver ? 0.14 : 0.30);
                            n.vx *= inRiver ? 0.45 : 0.62;
                            n.vy *= inRiver ? 0.45 : 0.62;
                        } else {
                            n.vz = 0;
                            const damp = Math.exp(-(inRiver ? 11 : 8) * ragDt);
                            n.vx *= damp;
                            n.vy *= damp;
                        }
                    }
                    prePos.push(n.x, n.y, n.z);
                }
                const bones = [
                    [0, 1, 6.2 * sc], // head-chest
                    [1, 2, 8.0 * sc], // chest-hip
                    [1, 3, 8.2 * sc], // chest-hand
                    [2, 4, 9.2 * sc]  // hip-foot
                ];
                for (let iter = 0; iter < 2; iter++) {
                    for (let bIdx = 0; bIdx < bones.length; bIdx++) {
                        const [ia, ib, rest] = bones[bIdx];
                        const a = d.nodes[ia];
                        const b = d.nodes[ib];
                        const bdx = b.x - a.x;
                        const bdy = b.y - a.y;
                        const bdz = b.z - a.z;
                        const dist = Math.hypot(bdx, bdy, bdz) || 0.001;
                        const corr = ((dist - rest) / dist) * 0.5;
                        a.x += bdx * corr;
                        a.y += bdy * corr;
                        a.z = Math.max(0, a.z + bdz * corr);
                        b.x -= bdx * corr;
                        b.y -= bdy * corr;
                        b.z = Math.max(0, b.z - bdz * corr);
                    }
                }
                const invDt = 0.5 / Math.max(0.008, ragDt);
                for (let nIdx = 0; nIdx < d.nodes.length; nIdx++) {
                    const n = d.nodes[nIdx];
                    n.vx = Math.max(-380, Math.min(380, n.vx + (n.x - prePos[nIdx * 3]) * invDt));
                    n.vy = Math.max(-380, Math.min(380, n.vy + (n.y - prePos[nIdx * 3 + 1]) * invDt));
                    n.vz = Math.max(-420, Math.min(420, n.vz + (n.z - prePos[nIdx * 3 + 2]) * invDt));
                }
                // Re-center ragdoll coordinates around hip node (index 2) into world (d.x, d.y)
                const hip = d.nodes[2];
                const shiftX = hip.x;
                const shiftY = hip.y;
                d.x = wrapX(d.x + shiftX);
                d.y = Math.max(1320, Math.min(WORLD_H - 160, d.y + shiftY));
                d.z = hip.z;
                for (let nIdx = 0; nIdx < d.nodes.length; nIdx++) {
                    d.nodes[nIdx].x -= shiftX;
                    d.nodes[nIdx].y -= shiftY;
                }
                if (!d._waterSplashed && inRiver && d.z <= 2.5) {
                    d._waterSplashed = true;
                    d._splashRadius = 4;
                    this._worldOrder?.spawnWaterSplash(d.x, d.y, '');
                }
            } else if (d.z > 0 || Math.abs(d.vz) > 1 || Math.hypot(d.vx, d.vy) > 2) {
                d.x = wrapX(d.x + d.vx * dt);
                d.y = Math.max(1320, Math.min(WORLD_H - 160, d.y + d.vy * dt));
                d.vz -= 460 * dt;
                d.z += d.vz * dt;
                d.rot += d.vRot * dt;
                if (d.z <= 0) {
                    d.z = 0;
                    if (Math.abs(d.vz) > 45) {
                        d.vz = Math.abs(d.vz) * 0.34;
                        d.vx *= 0.55;
                        d.vy *= 0.55;
                        d.vRot *= 0.45;
                    } else {
                        d.vz = 0;
                        d.vx *= Math.exp(-9 * dt);
                        d.vy *= Math.exp(-9 * dt);
                        d.vRot *= Math.exp(-10 * dt);
                        const restAngle = (d.facing >= 0 ? 1 : -1) * Math.PI * 0.48;
                        d.rot += (restAngle - d.rot) * Math.min(1, dt * 8);
                    }
                }
            }
        }

        // Decay VFX Lists & Singularities
        this.blackHoles = this.blackHoles.filter(bh => (bh.life -= dt) > 0);
        this.embeddedArrows = this.embeddedArrows.filter(a => (a.life -= dt) > 0);
        this.slashRibbons = this.slashRibbons.filter(s => (s.life -= dt) > 0);
        this.afterimages = this.afterimages.filter(a => (a.life -= dt) > 0);
        this.parryRings = this.parryRings.filter(r => (r.life -= dt) > 0);
        this.floatTexts = this.floatTexts.filter(f => {
            f.y -= 24 * dt;
            return (f.life -= dt) > 0;
        });
        for (let i = this.clashSparks.length - 1; i >= 0; i--) {
            const s = this.clashSparks[i];
            s.vx = Number.isFinite(s.vx) ? s.vx : 0;
            s.vy = Number.isFinite(s.vy) ? s.vy : 0;
            s.x = wrapX((Number.isFinite(s.x) ? s.x : 0) + s.vx * dt);
            s.y = (Number.isFinite(s.y) ? s.y : 0) + s.vy * dt;
            s.vy += 220 * dt;
            if ((s.life -= dt) <= 0) this.clashSparks.splice(i, 1);
        }

        for (let i = 0; i < this.riverFish.length; i++) {
            this.riverFish[i].x = wrapX(this.riverFish[i].x + this.riverFish[i].speed * dt);
        }
    }

}

Object.assign(PrehistoricPlanetaryGame.prototype, uiMethods, rendererMethods);
