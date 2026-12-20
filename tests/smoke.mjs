/**
 * Cross-runtime headless smoke & regression test suite for One Ring (Tosin5S/or).
 * Runs with zero dependencies on Node.js 18+ (`node tests/smoke.mjs`)
 * and SpiderMonkey GJS (`gjs -m tests/smoke.mjs`).
 */

const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);
const log = (...args) => {
  if (typeof print === 'function' && !isNode) print(args.join(' '));
  else console.log(...args);
};

async function readTextRelative(relPath) {
  if (isNode) {
    const fs = await import('node:fs');
    return fs.readFileSync(new URL(relPath, import.meta.url), 'utf8');
  }
  const GLib = (await import('gi://GLib')).default;
  const selfPath = decodeURIComponent(import.meta.url.replace(/^file:\/\//, ''));
  const dir = selfPath.slice(0, selfPath.lastIndexOf('/'));
  const resolved = relPath.startsWith('../')
    ? `${dir.slice(0, dir.lastIndexOf('/'))}/${relPath.slice(3)}`
    : `${dir}/${relPath}`;
  const [, bytes] = GLib.file_get_contents(resolved);
  return new TextDecoder().decode(bytes);
}

let passed = 0;
let failed = 0;
function assert(cond, msg) {
  if (cond) {
    passed++;
    log(`  PASS: ${msg}`);
  } else {
    failed++;
    log(`  FAIL: ${msg}`);
  }
}

const htmlText = await readTextRelative('../index.html');

// 1. HTML integrity checks
{
  const ids = [...htmlText.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]);
  const dupIds = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert(dupIds.length === 0, `index.html has zero duplicate IDs (${ids.length} unique)`);
  const headOpens = (htmlText.match(/<head\b/gi) || []).length;
  const headCloses = (htmlText.match(/<\/head\s*>/gi) || []).length;
  assert(headOpens === 1 && headCloses === 1, 'index.html has balanced <head> tags');
}

// Lightweight DOM & instrumented Canvas2D shim
const domById = new Map();
let canvasNaNs = 0;

class MockGrad {
  addColorStop(offset) {
    if (typeof offset !== 'number' || !Number.isFinite(offset) || offset < 0 || offset > 1) canvasNaNs++;
  }
}
class MockCtx {
  constructor() { this._depth = 0; this.globalCompositeOperation = 'source-over'; }
  _chk(args) {
    for (let i = 0; i < args.length; i++) {
      if (typeof args[i] === 'number' && !Number.isFinite(args[i])) canvasNaNs++;
    }
  }
  save() { this._depth++; }
  restore() { this._depth--; if (this._depth < 0) canvasNaNs++; }
  translate(...a) { this._chk(a); }
  scale(...a) { this._chk(a); }
  rotate(...a) { this._chk(a); }
  transform(...a) { this._chk(a); }
  setTransform(...a) { this._chk(a); }
  resetTransform() {}
  clearRect(...a) { this._chk(a); }
  fillRect(...a) { this._chk(a); }
  strokeRect(...a) { this._chk(a); }
  beginPath() {}
  closePath() {}
  moveTo(...a) { this._chk(a); }
  lineTo(...a) { this._chk(a); }
  quadraticCurveTo(...a) { this._chk(a); }
  bezierCurveTo(...a) { this._chk(a); }
  arc(...a) { this._chk(a); if (a[2] < 0) canvasNaNs++; }
  ellipse(...a) { this._chk(a); if (a[2] < 0 || a[3] < 0) canvasNaNs++; }
  rect(...a) { this._chk(a); }
  roundRect(...a) { this._chk(a); }
  arcTo(...a) { this._chk(a); }
  fill() {}
  stroke() {}
  clip() {}
  setLineDash() {}
  getLineDash() { return []; }
  fillText(_t, ...a) { this._chk(a); }
  strokeText(_t, ...a) { this._chk(a); }
  measureText(t) { return { width: String(t || '').length * 6 }; }
  drawImage(_i, ...a) { this._chk(a); }
  createLinearGradient(...a) { this._chk(a); return new MockGrad(); }
  createRadialGradient(...a) { this._chk(a); if (a[2] < 0 || a[5] < 0) canvasNaNs++; return new MockGrad(); }
  createPattern() { return {}; }
}
class MockClassList {
  constructor() { this._s = new Set(); }
  add(...c) { c.forEach(x => this._s.add(x)); }
  remove(...c) { c.forEach(x => this._s.delete(x)); }
  toggle(c, force) {
    if (force === undefined) {
      if (this._s.has(c)) { this._s.delete(c); return false; }
      this._s.add(c); return true;
    }
    if (force) this._s.add(c); else this._s.delete(c);
    return !!force;
  }
  contains(c) { return this._s.has(c); }
}
class MockElement {
  constructor(tag = 'div', id = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.className = '';
    this.classList = new MockClassList();
    this.style = { setProperty() {} };
    this.dataset = {};
    this.children = [];
    this.textContent = '';
    this._innerHTML = '';
    this.value = '';
    this.width = tag === 'canvas' ? 1280 : 0;
    this.height = tag === 'canvas' ? 720 : 0;
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) {
    this._innerHTML = String(v);
    for (const m of this._innerHTML.matchAll(/\bid=["']([^"']+)["']/g)) {
      if (!domById.has(m[1])) domById.set(m[1], new MockElement('div', m[1]));
    }
  }
  getContext() { return (this._ctx ||= new MockCtx()); }
  appendChild(e) { if (e) { this.children.push(e); if (e.id) domById.set(e.id, e); } return e; }
  prepend(...es) { for (const e of es) if (e && e.id) domById.set(e.id, e); }
  append(...es) { for (const e of es) this.appendChild(e); }
  remove() {}
  insertAdjacentHTML() {}
  addEventListener() {}
  removeEventListener() {}
  setAttribute(k, v) { if (k === 'id') { this.id = v; domById.set(v, this); } }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.width || 1280, height: this.height || 720 }; }
  querySelector(sel) { return sel?.startsWith('#') ? (domById.get(sel.slice(1)) || null) : new MockElement('div'); }
  querySelectorAll() { return []; }
}

for (const m of htmlText.matchAll(/<([a-zA-Z0-9]+)([^>]*\bid=["']([^"']+)["'][^>]*)>/g)) {
  const el = new MockElement(m[1].toLowerCase(), m[3]);
  const clsMatch = m[2].match(/\bclass=["']([^"']+)["']/);
  if (clsMatch) {
    for (const token of clsMatch[1].trim().split(/\s+/)) {
      if (token) el.classList.add(token);
    }
  }
  if (m[3] === 'minimapCanvas') { el.width = 420; el.height = 22; }
  if (m[3] === 'zoomRangeSlider') { el.value = '104'; }
  domById.set(m[3], el);
}

const storage = new Map();
if (typeof globalThis.window === 'undefined') globalThis.window = globalThis;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
if (!globalThis.performance) globalThis.performance = { now: () => Date.now() };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
globalThis.localStorage = {
  getItem: k => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: k => storage.delete(k),
  clear: () => storage.clear(),
};
if (typeof globalThis.navigator === 'undefined') globalThis.navigator = { userAgent: 'OneRing-CI' };
globalThis.document = {
  head: new MockElement('head'),
  body: new MockElement('body'),
  documentElement: new MockElement('html'),
  title: 'One Ring',
  getElementById: id => domById.get(id) || null,
  createElement: tag => new MockElement(tag),
  querySelector: sel => (sel?.startsWith('#') ? (domById.get(sel.slice(1)) || null) : new MockElement('div')),
  querySelectorAll: () => [],
  addEventListener: () => {},
  removeEventListener: () => {},
};
globalThis.Path2D = class { moveTo() {} lineTo() {} };
if (typeof globalThis.Blob === 'undefined') globalThis.Blob = class { constructor(parts) { this.parts = parts; } };
if (!globalThis.URL?.createObjectURL) globalThis.URL = { ...globalThis.URL, createObjectURL: () => 'blob:ci', revokeObjectURL: () => {} };

let oscCreated = 0;
globalThis.AudioContext = class {
  constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; }
  resume() { return Promise.reject(new Error('Autoplay blocked')); }
  createOscillator() {
    oscCreated++;
    return { type: 'sine', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} };
  }
  createGain() {
    return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
  }
};

const {
  SpatialGrid, WORLD_W, RIVER_Y, wrapDX, getContinuousElevationAt
} = await import('../src/constants.js');
const { TribalAudioEngine } = await import('../src/audio.js');
const { PrehistoricPlanetaryGame } = await import('../src/simulation.js');
const {
  installIsometricGraphicsUpgrade,
  SovereignPhysicsEngine
} = await import('../src/isometric_upgrade.js');

// 2. Audio autoplay guard
const sfx = new TribalAudioEngine();
sfx.play('ring');
sfx.play('invalid');
assert(oscCreated === 0, 'AudioContext suspended/invalid calls queue 0 oscillators');

// 3. Seamless noise wrap seam at x=0 / WORLD_W across latitudes
let maxSeamJump = 0;
for (let y = 2000; y <= 90000; y += 4000) {
  const eLeft = getContinuousElevationAt(WORLD_W - 0.5, y);
  const eRight = getContinuousElevationAt(0.5, y);
  maxSeamJump = Math.max(maxSeamJump, Math.abs(eLeft - eRight));
}
assert(maxSeamJump <= 1, `Terrain elevation wraps seamlessly at x=0/WORLD_W across latitudes (max jump=${maxSeamJump})`);

// 4. SpatialGrid wrap seam query
const sg = new SpatialGrid(260);
const westEnt = { id: 1, x: 575860, y: 2300 };
sg.insert(westEnt);
assert(sg.query(10, 2300, 187.2).includes(westEnt), 'SpatialGrid.query finds entity across x=0/WORLD_W wrap seam');

// 5. Double-install guard
installIsometricGraphicsUpgrade(PrehistoricPlanetaryGame);
const firstUpdate = PrehistoricPlanetaryGame.prototype.update;
installIsometricGraphicsUpgrade(PrehistoricPlanetaryGame);
assert(PrehistoricPlanetaryGame.prototype.update === firstUpdate, 'installIsometricGraphicsUpgrade double-install guard works');

// 6. Instantiate & check every index.html game.<method>() handler
const game = new PrehistoricPlanetaryGame();
globalThis.game = game;
const htmlMethods = new Set([...htmlText.matchAll(/\bgame\.([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g)].map(m => m[1]));
const missingMethods = [...htmlMethods].filter(fn => typeof game[fn] !== 'function');
assert(missingMethods.length === 0, `All ${htmlMethods.size} index.html game.<method>() bindings exist`);

// 7. Step 300 ticks + periodic renders (check NaNs & balance)
canvasNaNs = 0;
for (let i = 0; i < 300; i++) {
  game.update(0.05);
  if (i % 10 === 0) {
    game.ctx._depth = 0;
    game.render();
    if (game.ctx._depth !== 0) canvasNaNs++;
  }
}
assert(canvasNaNs === 0, `300 ticks + 30 renders produced 0 Canvas NaNs/imbalances (got ${canvasNaNs})`);
assert(game.villagers.every(v => Number.isFinite(v.energy) && Number.isFinite(v.x) && Number.isFinite(v.y)), 'All villagers have finite coords & energy');

// 8. 3D Globe mode render
canvasNaNs = 0;
game.globeMode = true;
game.ctx._depth = 0;
game.render();
game.globeMode = false;
assert(canvasNaNs === 0 && game.ctx._depth === 0, '3D Globe mode renders cleanly with 0 NaNs');

// 9. Pause mode (simSpeed === 0)
game.simSpeed = 0;
game.cam.targetX = 1400;
const tBefore = game.time;
const camBefore = game.cam.x;
game.update(0.05);
assert(game.time === tBefore && game.cam.x !== camBefore && Number.isFinite(game.cam.x), 'Pause mode freezes sim time while keeping camera responsive');
game.simSpeed = 1;

// 10. o2Breath regeneration
const hero = game.villagers[0];
hero.o2Breath = 10;
for (let i = 0; i < 20; i++) game.update(0.05);
assert(hero.o2Breath > 15, `o2Breath regenerates over time (${hero.o2Breath.toFixed(1)})`);

// 11. Player building persistence + dist===0 collision safety
game.resources.wood = 500;
game.resources.stone = 500;
const bBefore = game.buildings.length;
game.constructBuilding('hut');
const builtHut = game.buildings[game.buildings.length - 1];
const addedHut = game.buildings.length === bBefore + 1 && builtHut?.type === 'hut';
for (let i = 0; i < 10; i++) game.update(0.05);
assert(addedHut && game.buildings.includes(builtHut), 'Player-constructed building persists across frames');

const b0 = game.buildings[0];
const uTest = game.villagers.find(v => !v.isT101s) || game.villagers[0];
uTest.skySoar = false; uTest.z = 0; uTest.x = b0.x; uTest.y = b0.y;
game._worldOrder.enforceSolidBuildingCollisions(game, 0.016);
const pDist = Math.hypot(wrapDX(b0.x, uTest.x), uTest.y - b0.y);
assert(pDist > 20 && pDist < 120, `dist===0 building collision pushes safely outside radius (${pDist.toFixed(1)}px)`);

// 12. Circular ref save/load & validation
const e0 = game.enemies[0];
if (hero && e0) {
  hero.targetEntity = e0;
  e0._trialTarget = hero;
  hero._attackBuildingTarget = b0;
}
const jsonStr = JSON.stringify(game.serializeWorldState());
assert(jsonStr.length > 100, 'serializeWorldState strips circular entity refs');
assert(game.applyWorldState({}) === false && game.applyWorldState([]) === false, 'applyWorldState rejects invalid save payloads');
game.applyWorldState({ ageLevel: 999, resources: { food: 100, wood: 100, stone: 100, gold: 100, weapons: 5 } });
assert(game.ageLevel === 3, 'applyWorldState clamps out-of-range ageLevel');

// 13. Shadow clone expiry drops One Ring (spawned away from village crowd so no bystander immediately re-equips it)
const clone = game.createVillager(28000, 2400, 'Clone-CI', false);
clone.isShadowClone = true;
clone.cloneLife = 0.01;
game.villagers.push(clone);
game.equipOneRing(clone, 'CI test');
game.update(0.05);
assert(game.oneRing.dropped === true && game.oneRing.bearerId === null, 'Expiring Shadow Clone drops One Ring cleanly');

// 14. Diplomacy-aware hostility + ranged kill rewards + old-age boss hp=0
const alliedAi = game.aiPlayers.find(a => a.stance === 'allied');
if (alliedAi) {
  const alliedGuard = game.createEnemyRaider(900, 2300, 'Allied Guard', false, alliedAi.id);
  assert(game.isEnemyHostileToPlayer(alliedGuard) === false, 'Allied AI guard is not hostile to player');
}
const hostileRaider = game.createEnemyRaider(920, 2300, 'Hostile Raider', false, null);
assert(game.isEnemyHostileToPlayer(hostileRaider) === true, 'Unowned/hostile raider is hostile to player');
const archer = game.villagers[0];
const kBefore = archer.kills || 0;
hostileRaider.hp = 10;
game.enemies.push(hostileRaider);
game.recordUnitKill(archer, hostileRaider, 'CI arrow kill', true);
assert(archer.kills === kBefore + 1 && hostileRaider.hp === 0, 'recordUnitKill awards kills and sets victim hp=0');

const boss = game.worldBosses[0];
if (boss) {
  boss.age = (boss.maxAge || 140) + 5;
  game.update(0.05);
  assert(boss.hp === 0, 'World Boss dying of old age has hp===0');
}

// 15. Blueprint tools, Sky-Drake dismount, non-swimmer bridge routing
const oldAtk = archer.attack;
game.selectedIds = [archer.id];
game.freeBuildMode = true;
game.buildFromBlueprint('bp_sunblade');
assert(archer.attack > oldAtk, 'Blueprint tool increases unit.attack');

const rider = game.villagers.find(v => !v.hasOneRing && !v.isWraith);
if (rider) {
  rider.mountType = 'drake';
  rider.skySoar = true;
  game.selectedIds = [rider.id];
  game.toggleMountForSelected();
  assert(rider.mountType === null && rider.skySoar === false, 'Dismounting Sky-Drake clears skySoar');
}

const walker = game.createVillager(1200, 2200, 'BridgeTest', false);
walker.canSwim = false; walker.bender = null; walker.skySoar = false;
let crossed = false;
for (let step = 0; step < 240; step++) {
  const st = game.computeSteeredVelocity(walker, 900, 1800, 110);
  const nx = (walker.x + st.vx * 0.05 + WORLD_W) % WORLD_W;
  const ny = walker.y + st.vy * 0.05;
  if (!game.canSafelyEnter(walker, nx, ny)) break;
  walker.x = nx; walker.y = ny;
  if (walker.y < RIVER_Y - 58) { crossed = true; break; }
}
assert(crossed, 'Non-swimmer crosses bridge smoothly without side-edge abort');

// 16. Earthbender stomp direction & friendly fire
const phys = new SovereignPhysicsEngine();
const bender = game.villagers[0];
const ally = game.villagers[1];
const foe = game.enemies.find(e => e.hp > 0);
if (bender && ally && foe) {
  bender.x = 800; bender.y = 2300;
  ally.x = 830; ally.y = 2300; ally.kx = 0; ally.invincible = false;
  foe.x = 840; foe.y = 2300; foe.kx = 0; foe.invincible = false;
  game.spatialGrid.clear();
  game.spatialGrid.insert(bender); game.spatialGrid.insert(ally); game.spatialGrid.insert(foe);
  phys.triggerEarthbenderSeismicStomp(game, bender);
  assert(ally.kx === 0 && foe.kx > 0, 'Earthbender stomp spares allies and knocks enemies away');
}

// 17. XSS escaping + Ring Lineage view + HUD drawer & hotkeys modal
document.getElementById('chronicleCustomInput').value = '<img src=x onerror=alert(1)>';
game.selectChronicleBook('ring');
game.inscribeCustomChronicle();
const chronHtml = document.getElementById('chronicleEntries').innerHTML;
assert(!chronHtml.includes('<img') && chronHtml.includes('&lt;img') && chronHtml.includes('ONE RING LINEAGE CHAIN'), 'Chronicle escapes XSS and renders One Ring Lineage chain');

game.toggleSandboxDrawer();
assert(document.getElementById('sandboxToolbarRow').classList.contains('hidden'), 'HUD drawer toggles secondary toolbar');
game.toggleSandboxDrawer();
game.toggleControlsHelpPanel();
assert(!document.getElementById('controlsHelpPanel').classList.contains('hidden'), 'Controls help modal opens cleanly');

// 18. Low-zoom footpath perf
game.cam.zoom = 0.08;
const t0 = Date.now();
game.render();
assert(Date.now() - t0 < 250, 'Low-zoom (0.08) render completes quickly without footpath freeze');
game.cam.zoom = 1.04;

// 19. Spring-damper reactive trees + drifting leaves
{
  const pe = game._physicsEngine;
  const tree = game.resourcesNodes.find(n => n && (n.type === 'wood' || n.type === 'tree' || n.kind === 'tree'));
  if (tree) {
    game.cam.x = tree.x;
    game.cam.y = tree.y;
    tree._springAngle = 0;
    tree._springVel = 0;
    const leavesBefore = pe.leafParticles.length;
    pe.impulseTreesRadial(game, tree.x - 25, tree.y, 160, 2.0);
    pe.spawnTreeLeaves(tree.x, tree.y - 24, 15, 2);
    pe.stepSpringTrees(game, 0.016, game.villagers);
    const displaced = Math.abs(tree._springAngle || 0);
    for (let s = 0; s < 40; s++) pe.stepSpringTrees(game, 0.016, game.villagers);
    assert(
      displaced > 0.01 && Number.isFinite(tree._springAngle) && pe.leafParticles.length > leavesBefore,
      `Spring-damper trees deflect (${displaced.toFixed(3)} rad), oscillate stably, and shed leaves`
    );
  }
}

// 20. Airbending vortex physically curves arrows mid-flight
{
  const pe = new SovereignPhysicsEngine();
  const airUnit = game.createVillager(1000, 2300, 'AirMaster', false);
  airUnit.bender = 'air';
  pe.spawnAirVortex(game, airUnit);
  const arrow = { x: 1050, y: 2300, z: 20, vx: -180, vy: 0, vz: 20, angle: Math.PI, owner: 'enemy', trail: [] };
  const savedProj = game.projectiles;
  game.projectiles = [arrow];
  const vyBefore = arrow.vy;
  for (let s = 0; s < 8; s++) pe.stepWorldPhysics(game, 0.016, null);
  game.projectiles = savedProj;
  assert(
    Math.abs(arrow.vy - vyBefore) > 5 && Number.isFinite(arrow.vx) && Number.isFinite(arrow.vy),
    `Airbending vortex curves incoming parabolic arrow (Δvy=${(arrow.vy - vyBefore).toFixed(1)})`
  );
}

// 21. Earthbending 3D ballistic rock boulder shatter + ground crack decal
{
  const pe = new SovereignPhysicsEngine();
  const ebUnit = game.createVillager(1100, 2320, 'EarthMaster', false);
  ebUnit.bender = 'earth';
  pe.triggerEarthbenderSeismicStomp(game, ebUnit);
  const spawnedBoulder = pe.earthBoulders.length > 0;
  for (let s = 0; s < 90 && pe.earthBoulders.length > 0; s++) pe.stepWorldPhysics(game, 0.02, null);
  const hasCrack = pe.groundDecals.some(d => d.type === 'crack');
  assert(
    spawnedBoulder && pe.rockDebris.length > 0 && hasCrack,
    'Earthbending boulder launches in 3D and shatters into rock debris + crack decal'
  );
}

// 22. Water+Fire -> Steam, Hydro-Shield Arrow->Ice deflection, Wet+Lightning -> Chain shock
{
  const pe = new SovereignPhysicsEngine();
  const wb = game.createVillager(1200, RIVER_Y + 90, 'WaterMaster', false);
  wb.bender = 'water';
  wb.facing = 1;
  pe.spawnGroundDecal(1225, RIVER_Y + 90, 'scorch', 22);
  pe.spawnWaterSourceStream(game, wb);
  const hasStream = pe.waterStreams.length > 0;
  const hasSteam = pe.smokePuffs.some(p => p.isSteam);
  assert(hasStream && hasSteam, 'Waterbending source stream extinguishes scorch decal into rising steam clouds');

  // Hydro-shield arrow -> ice shards deflection
  wb.blockAnim = 0.6;
  const savedVillagers = game.villagers;
  const savedProj = game.projectiles;
  game.villagers = [wb];
  game.projectiles = [{ x: wb.x + 12, y: wb.y, z: 16, vx: -140, vy: 0, vz: 0, owner: 'enemy', trail: [] }];
  pe.stepWorldPhysics(game, 0.016, null);
  const deflected = game.projectiles.length === 0 && pe.iceShards.length >= 4;
  game.villagers = savedVillagers;
  game.projectiles = savedProj;
  assert(deflected, 'Waterbender hydro-shield shatters incoming hostile arrow into ice shards');

  // Wet + Lightning mastery chain electrocution
  const fb = game.createVillager(1300, 2300, 'FireMaster', false);
  fb.bender = 'fire';
  fb.subElement = 'lightning';
  const wetFoe = game.createEnemyRaider(1350, 2300, 'WetRaider', false, null);
  wetFoe._wetTimer = 2.8;
  wetFoe.invincible = false;
  const hpBefore = wetFoe.hp;
  game.enemies.push(wetFoe);
  game.spatialGrid.clear();
  game.spatialGrid.insert(fb);
  game.spatialGrid.insert(wetFoe);
  pe.spawnFireConvection(game, fb);
  assert(
    pe.chainLightningArcs.length > 0 && wetFoe.hp < hpBefore,
    `Fire/Lightning + Wet foe chains electrocution arc (HP ${hpBefore} -> ${wetFoe.hp})`
  );
  game.enemies = game.enemies.filter(e => e !== wetFoe);
}

// 23. 5-point Verlet stick-ragdoll death physics
{
  const victim = game.createEnemyRaider(960, 2300, 'RagdollTest', false, null);
  victim.kx = 150; victim.ky = -35; victim.z = 12;
  const prevCount = game.dyingUnits.length;
  game.handleUnitDeath(victim, 'Verlet test', null, true);
  const rag = game.dyingUnits[game.dyingUnits.length - 1];
  const hasNodes = game.dyingUnits.length > prevCount && Array.isArray(rag?.nodes) && rag.nodes.length === 5;
  for (let s = 0; s < 25; s++) game.update(0.02);
  const nodesFinite = hasNodes && rag.nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z) && n.z >= 0);
  assert(hasNodes && nodesFinite, '5-point Verlet stick-ragdoll simulates and settles with finite node coordinates');
}

// 24. Wall-slam knockback reflection, stone chips & impact damage
{
  const bWall = game.buildings[0];
  const slammer = game.createEnemyRaider(bWall.x + (bWall.radius || 32) + 4, bWall.y, 'WallSlamTest', false, null);
  slammer.skySoar = false; slammer.z = 0; slammer.invincible = false;
  slammer.kx = -210; slammer.ky = 0;
  slammer.hp = 120;
  const hpBefore = slammer.hp;
  const chipsBefore = game._physicsEngine.rockDebris.length;
  game.enemies.push(slammer);
  game.spatialGrid.clear();
  bWall._isBuilding = true;
  game.spatialGrid.insert(bWall);
  game._worldOrder.enforceSolidBuildingCollisions(game, 0.016);
  const reflected = slammer.kx > 0;
  const damaged = slammer.hp < hpBefore;
  const chipped = game._physicsEngine.rockDebris.length > chipsBefore;
  game.enemies = game.enemies.filter(e => e !== slammer);
  assert(
    reflected && damaged && chipped && (bWall._hitShake || 0) > 0,
    `Wall-slam reflects knockback (kx=${slammer.kx.toFixed(1)}), shakes building, spawns chips & deals impact damage`
  );
}

// 25. Multi-piece 3D building collapse debris
{
  const dummyBldg = { id: 999001, type: 'hut', name: 'Test Hut', x: 920, y: 2340, radius: 30, hp: 0, maxHp: 400 };
  game.buildings.push(dummyBldg);
  const debBefore = game._worldOrder.collapseDebris.length;
  game._worldOrder.triggerStructureCollapse(game, dummyBldg, 'SiegeTest');
  const spawnedPieces = game._worldOrder.collapseDebris.length - debBefore;
  for (let s = 0; s < 20; s++) game._worldOrder.stepWorldOrderAndLifecycle(game, 0.02);
  const allFinite = game._worldOrder.collapseDebris.every(d => Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(d.z) && d.z >= 0);
  assert(spawnedPieces >= 10 && allFinite, `Building collapse spawns ${spawnedPieces} tumbling 3D debris pieces with finite physics`);
}

// 26. Directional camera recoil, zoom-punch & nighttime dynamic light-pool mask across all lighting modes
{
  const pe = game._physicsEngine;
  pe.addDirectionalShake(10, 1, 0, 0.05);
  const punchStart = pe.camZoomPunch;
  for (let s = 0; s < 35; s++) pe.stepWorldPhysics(game, 0.016, null);
  assert(punchStart > 0.04 && Math.abs(pe.camZoomPunch) < punchStart, 'Directional camera shake + zoom-punch springs and decays cleanly');

  // Ensure heavy load on bridge + visible War Galley + firebender + scorch decal + dropped ring during night renders
  if (game.stoneBridges.length > 0 && game.villagers[0]) {
    const br = game.stoneBridges[0];
    game.cam.x = br.x;
    game.cam.y = RIVER_Y;
    game.villagers[0].x = br.x;
    game.villagers[0].y = RIVER_Y;
    game.villagers[0].bender = 'fire';
    game.villagers[0].mountType = 'mammoth';
    game.villagers[0]._wetTimer = 2.4;
    pe.spawnGroundDecal(br.x + 20, RIVER_Y + 60, 'scorch', 24);
  }
  canvasNaNs = 0;
  let maskCanvasRef = null;
  let maskReused = true;
  const modes = [
    [0, 'day'],
    [1, 'dusk'],
    [2, 'night'],
    [3, 'night'],
  ];
  for (const [lm, woLm] of modes) {
    game.lightingMode = lm;
    game._worldOrder.lightingMode = woLm;
    game.ctx._depth = 0;
    if (game._lightCtx) game._lightCtx._depth = 0;
    game.render();
    if (game.ctx._depth !== 0) canvasNaNs++;
    if (game._lightCtx && game._lightCtx._depth !== 0) canvasNaNs++;
    if (game._lightCanvas) {
      if (!maskCanvasRef) maskCanvasRef = game._lightCanvas;
      else if (maskCanvasRef !== game._lightCanvas) maskReused = false;
    }
  }
  game.lightingMode = 0;
  game._worldOrder.lightingMode = 'day';
  assert(
    canvasNaNs === 0 && maskCanvasRef !== null && maskReused,
    `Night/dusk dynamic light pools, bridge flex & wakes render cleanly across all 4 lighting modes with 0 NaNs and cached mask reuse`
  );
}

// 27. Blender HD-2D Asset Pack: graceful fallback + faction-mask compositing + full render pass
{
  const ba = game._blenderAssets;
  assert(ba && ba.getUnitAtlas('#2e6fd9') === null, 'BlenderAssetPack falls back cleanly to procedural art when no pack is baked');

  const mkMockImg = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.naturalWidth = w;
    c.naturalHeight = h;
    c.complete = true;
    return c;
  };
  const states = ['idle', 'walk', 'chop', 'build', 'attack', 'dodge', 'block', 'bend_cast', 'swim', 'water_surf', 'earth_stomp', 'air_levitate', 'air_flight', 'fire_kata', 'fire_jet'];
  const dirs = ['SE', 'SW', 'NE', 'NW'];
  const rows = [];
  for (const st of states) for (const d of dirs) rows.push({ state: st, dir: d, frames: 6 });

  const mockManifest = {
    version: 1,
    units: { base: 'units/base.png', mask: 'units/mask.png', cellWidth: 128, cellHeight: 128, drawWidth: 58, drawHeight: 58, footOffsetY: 9, rows },
    archetypes: {
      hero_t101s: { base: 'units/arch_hero_t101s_base.png', mask: 'units/arch_hero_t101s_mask.png', normal: 'units/arch_hero_t101s_normal.png', cellWidth: 128, cellHeight: 128, drawWidth: 62, drawHeight: 62, footOffsetY: 9, rows: rows.slice(0, 24) },
      archer: { base: 'units/arch_archer_base.png', mask: 'units/arch_archer_mask.png', normal: 'units/arch_archer_normal.png', cellWidth: 128, cellHeight: 128, drawWidth: 58, drawHeight: 58, footOffsetY: 9, rows: rows.slice(0, 24) },
      fire_bender: { base: 'units/arch_fire_bender_base.png', mask: 'units/arch_fire_bender_mask.png', normal: 'units/arch_fire_bender_normal.png', cellWidth: 128, cellHeight: 128, drawWidth: 58, drawHeight: 58, footOffsetY: 9, rows: rows.slice(0, 24) },
      mystic_bender: { base: 'units/arch_mystic_bender_base.png', mask: 'units/arch_mystic_bender_mask.png', normal: 'units/arch_mystic_bender_normal.png', cellWidth: 128, cellHeight: 128, drawWidth: 58, drawHeight: 58, footOffsetY: 9, rows: rows.slice(0, 24) },
    },
    bosses: {
      mammoth: { file: 'bosses/mammoth.png', cellWidth: 192, cellHeight: 192, drawWidth: 134, drawHeight: 134, frames: 6, fps: 8, directions: dirs },
      magma_behemoth: { file: 'bosses/magma.png', cellWidth: 192, cellHeight: 192, drawWidth: 134, drawHeight: 134, frames: 6, fps: 8, directions: dirs },
      leviathan: { file: 'bosses/lev.png', cellWidth: 192, cellHeight: 192, drawWidth: 134, drawHeight: 134, frames: 6, fps: 8, directions: dirs },
      thunder_roc: { file: 'bosses/roc.png', cellWidth: 192, cellHeight: 192, drawWidth: 134, drawHeight: 134, frames: 6, fps: 8, directions: dirs },
    },
    mounts: {
      warhorse: { file: 'mounts/warhorse_base.png', normal: 'mounts/warhorse_normal.png', cellWidth: 160, cellHeight: 160, drawWidth: 86, drawHeight: 86, frames: 6, fps: 10, directions: dirs },
      drake: { file: 'mounts/drake_base.png', normal: 'mounts/drake_normal.png', cellWidth: 160, cellHeight: 160, drawWidth: 106, drawHeight: 106, frames: 6, fps: 10, directions: dirs },
    },
    buildings: {
      town_center: { file: 'buildings/tc.png', mask: 'buildings/tc_mask.png', drawX: -64, drawY: -102, drawWidth: 128, drawHeight: 120 },
      hut: { file: 'buildings/hut.png', mask: 'buildings/hut_mask.png', drawX: -64, drawY: -102, drawWidth: 128, drawHeight: 120 },
    },
    collapses: {
      stone: { file: 'collapses/stone.png', frames: 12, cellWidth: 160, cellHeight: 160, drawWidth: 144, drawHeight: 144 },
    },
    props: {
      tree_oak: { file: 'props/oak.png', drawX: -32, drawY: -68, drawWidth: 64, drawHeight: 76 },
      tree_pine: { file: 'props/pine.png', drawX: -32, drawY: -68, drawWidth: 64, drawHeight: 76 },
      ore_stone: { file: 'props/stone.png', drawX: -22, drawY: -26, drawWidth: 44, drawHeight: 34 },
      ore_gold: { file: 'props/gold.png', drawX: -22, drawY: -26, drawWidth: 44, drawHeight: 34 },
      war_galley: { file: 'props/galley.png', drawX: -54, drawY: -56, drawWidth: 108, drawHeight: 72 },
      trebuchet: { file: 'props/treb.png', drawX: -40, drawY: -56, drawWidth: 80, drawHeight: 64 },
      battering_ram: { file: 'props/ram.png', drawX: -40, drawY: -54, drawWidth: 80, drawHeight: 62 },
    },
    biomes: { grassland: { file: 'biomes/grass.png' }, forest: { file: 'biomes/forest.png' } },
    mountains: { grassland: { file: 'mountains/grass.png' } },
    vfx: {
      fire_burst: { file: 'vfx/fire.png', cols: 4, rows: 4, frames: 16, cellWidth: 128, cellHeight: 128 },
      ring_shockwave: { file: 'vfx/ring.png', cols: 4, rows: 4, frames: 16, cellWidth: 128, cellHeight: 128 },
      earth_pillar: { file: 'vfx/earth_pillar.png', cols: 4, rows: 4, frames: 16, cellWidth: 128, cellHeight: 128 },
      tsunami_wave: { file: 'vfx/tsunami_wave.png', cols: 4, rows: 4, frames: 16, cellWidth: 128, cellHeight: 128 },
      shield_shatter: { file: 'vfx/shield_shatter.png', cols: 4, rows: 4, frames: 16, cellWidth: 128, cellHeight: 128 },
    },
  };
  const preloaded = {
    'units:base': mkMockImg(1024, 7680),
    'units:mask': mkMockImg(1024, 7680),
    'arch:hero_t101s:base': mkMockImg(768, 3072),
    'arch:hero_t101s:mask': mkMockImg(768, 3072),
    'arch:archer:base': mkMockImg(768, 3072),
    'arch:archer:mask': mkMockImg(768, 3072),
    'arch:fire_bender:base': mkMockImg(768, 3072),
    'arch:fire_bender:mask': mkMockImg(768, 3072),
    'arch:mystic_bender:base': mkMockImg(768, 3072),
    'arch:mystic_bender:mask': mkMockImg(768, 3072),
    'boss:mammoth': mkMockImg(1152, 768),
    'boss:magma_behemoth': mkMockImg(1152, 768),
    'boss:leviathan': mkMockImg(1152, 768),
    'boss:thunder_roc': mkMockImg(1152, 768),
    'mount:warhorse': mkMockImg(960, 640),
    'mount:drake': mkMockImg(960, 640),
    'bldg:town_center': mkMockImg(256, 240),
    'bldg_mask:town_center': mkMockImg(256, 240),
    'bldg:hut': mkMockImg(256, 240),
    'bldg_mask:hut': mkMockImg(256, 240),
    'collapse:stone': mkMockImg(1920, 160),
    'prop:tree_oak': mkMockImg(128, 152),
    'prop:tree_pine': mkMockImg(128, 152),
    'prop:ore_stone': mkMockImg(128, 104),
    'prop:ore_gold': mkMockImg(128, 104),
    'prop:war_galley': mkMockImg(220, 160),
    'prop:trebuchet': mkMockImg(220, 160),
    'prop:battering_ram': mkMockImg(220, 160),
    'biome:grassland': mkMockImg(256, 256),
    'biome:forest': mkMockImg(256, 256),
    'mountain:grassland': mkMockImg(280, 220),
    'vfx:fire_burst': mkMockImg(512, 512),
    'vfx:ring_shockwave': mkMockImg(512, 512),
    'vfx:earth_pillar': mkMockImg(512, 512),
    'vfx:tsunami_wave': mkMockImg(512, 512),
    'vfx:shield_shatter': mkMockImg(512, 512),
  };

  ba.registerManifest(mockManifest, false, preloaded);
  const blueAtlas = ba.getUnitAtlas('#2e6fd9');
  const redAtlas = ba.getUnitAtlas('#c93b2b');
  const heroAtlas = ba.getArchetypeAtlas({ isT101s: true }, '#2e6fd9');
  const archerAtlas = ba.getArchetypeAtlas({ fightingStyle: 'archery' }, '#2e6fd9');
  const fireAtlas = ba.getArchetypeAtlas({ bender: 'fire' }, '#c93b2b');
  const mysticAtlas = ba.getArchetypeAtlas({ bender: 'water' }, '#2e6fd9');
  const tcSprite = ba.getBuildingSprite('town_center', 2, '#2e6fd9');
  const houseAlias = ba.getBuildingSprite('house', 2, '#c93b2b');
  const bossSheet = ba.getBossSheet('🦖 Elder Titan Mammoth');
  const warhorseSheet = ba.getMountSheet('warhorse');
  const drakeSheet = ba.getMountSheet('drake');
  const collapseStrip = ba.getCollapseStrip(true);
  const vfxBook = ba.getVfxFlipbook('ring_shockwave');
  const pillarBook = ba.getVfxFlipbook('earth_pillar');
  const tsunamiBook = ba.getVfxFlipbook('tsunami_wave');
  const shatterBook = ba.getVfxFlipbook('shield_shatter');

  assert(
    blueAtlas && redAtlas && blueAtlas.canvas !== redAtlas.canvas &&
    heroAtlas?.archKey === 'hero_t101s' && archerAtlas?.archKey === 'archer' &&
    fireAtlas?.archKey === 'fire_bender' && mysticAtlas?.archKey === 'mystic_bender' &&
    warhorseSheet?.mountKey === 'warhorse' && drakeSheet?.mountKey === 'drake' &&
    tcSprite && houseAlias && bossSheet && collapseStrip && vfxBook && pillarBook && tsunamiBook && shatterBook,
    'BlenderAssetPack resolves tinted unit/archetype/building atlases, mounts, aliases, World Bosses, collapse strips & heavy VFX flipbooks'
  );

  // Full render pass exercising all Blender hooks (archetypes, mounts, units, boss, buildings, collapse, galley, siege, biomes, VFX)
  if (game.villagers[1]) { game.villagers[1].fightingStyle = 'archery'; game.villagers[1].mountType = 'warhorse'; }
  if (game.villagers[2]) { game.villagers[2].bender = 'water'; game.villagers[2].mountType = 'drake'; }
  game.parryRings.push({ x: game.cam.x, y: game.cam.y, radius: 14, maxRadius: 240, color: '#f43f5e', life: 0.5 });
  game._worldOrder.collapsingStructures.push({ x: game.cam.x + 40, y: game.cam.y, radius: 32, type: 'tower', name: 'BlenderTower', maxHp: 500, life: 0.8, maxLife: 1.45 });
  if (game.worldBosses[0]) {
    game.worldBosses[0].hp = 1000;
    game.worldBosses[0].x = game.cam.x - 40;
    game.worldBosses[0].y = game.cam.y;
  }
  canvasNaNs = 0;
  game.ctx._depth = 0;
  game.render();
  if (game.ctx._depth !== 0) canvasNaNs++;
  ba.registerManifest(null);
  ba.images.clear();
  assert(canvasNaNs === 0, 'Full HD-2D Blender asset render pass completes with 0 Canvas NaNs and balanced ctx depth');
}

// 28. Real-Time 3D Blender WebGL Mode (Three3DWorldRenderer + mock THREE/GLTFLoader)
{
  let threeRenderCalls = 0;
  let composerRenderCalls = 0;
  let threeNaNs = 0;
  const chkNum = (n) => { if (typeof n === 'number' && !Number.isFinite(n)) threeNaNs++; };

  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { chkNum(x); chkNum(y); chkNum(z); this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { return this.set(s, s, s); }
    normalize() {
      const l = Math.hypot(this.x, this.y, this.z) || 1;
      this.x /= l; this.y /= l; this.z /= l;
      return this;
    }
    project() { this.set(0, 0, 0); return this; }
  }
  class Vec2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    set(x, y) { this.x = x; this.y = y; return this; }
  }
  class Color {
    constructor(c = 0xffffff) { this.val = c; this.r = 1; this.g = 1; this.b = 1; }
    setHex(h) { this.val = h; return this; }
    set(v) { this.val = v; return this; }
    copy(other) { this.val = other.val; return this; }
  }
  class Mat {
    constructor(p = {}) {
      this.name = p.name || '';
      this.color = new Color(p.color ?? 0xffffff);
      this.emissive = new Color(0x000000);
      this.opacity = p.opacity ?? 1;
      this.transparent = Boolean(p.transparent);
      this.uniforms = p.uniforms || null;
      this.size = p.size ?? 1;
    }
    clone() { return new Mat({ name: this.name, color: this.color.val, opacity: this.opacity, transparent: this.transparent }); }
  }
  class Obj3D {
    constructor(name = '') {
      this.name = name;
      this.position = new Vec3();
      this.rotation = new Vec3();
      this.scale = new Vec3(1, 1, 1);
      this.children = [];
      this.visible = true;
      this.castShadow = false;
      this.receiveShadow = false;
    }
    add(...objs) { for (const o of objs) if (o) this.children.push(o); return this; }
    remove(o) { const i = this.children.indexOf(o); if (i !== -1) this.children.splice(i, 1); }
    lookAt(x, y, z) { chkNum(x); chkNum(y); chkNum(z); }
    traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); }
    getObjectByName(n) {
      if (this.name === n) return this;
      for (const c of this.children) { const f = c.getObjectByName(n); if (f) return f; }
      return null;
    }
    clone(deep = true) {
      const copy = new Obj3D(this.name);
      copy.isMesh = this.isMesh;
      copy.material = this.material;
      if (deep) for (const c of this.children) copy.add(c.clone(true));
      return copy;
    }
  }
  class Geo {
    constructor(count = 16) {
      const arr = new Float32Array(count * 3);
      this.attributes = {
        position: {
          count,
          array: arr,
          getX: (i) => arr[i * 3],
          getY: (i) => arr[i * 3 + 1],
          getZ: (i) => arr[i * 3 + 2],
          setY: (i, v) => { chkNum(v); arr[i * 3 + 1] = v; },
        },
      };
    }
    rotateX() {}
    translate() {}
    setAttribute(k, attr) { this.attributes[k] = attr; }
    setDrawRange() {}
    computeVertexNormals() {}
  }
  class Mesh extends Obj3D {
    constructor(geo, mat, name = '') {
      super(name);
      this.isMesh = true;
      this.geometry = geo;
      this.material = mat || new Mat();
    }
  }
  class InstancedMesh extends Mesh {
    constructor(geo, mat, max) {
      super(geo, mat, 'Instanced');
      this.max = max;
      this.count = 0;
      this.instanceMatrix = { needsUpdate: false };
      this.instanceColor = { needsUpdate: false };
    }
    setMatrixAt() {}
    setColorAt() {}
  }
  const MockTHREE = {
    DoubleSide: 2,
    BackSide: 1,
    PCFSoftShadowMap: 2,
    ACESFilmicToneMapping: 4,
    Vector3: Vec3,
    Vector2: Vec2,
    Color,
    Euler: class { set(x, y, z) { chkNum(x); chkNum(y); chkNum(z); return this; } },
    Quaternion: class { setFromEuler() { return this; } },
    Matrix4: class { compose() { return this; } },
    FogExp2: class { constructor(c, d) { this.color = new Color(c); this.density = d; } },
    Scene: class extends Obj3D { constructor() { super('Scene'); this.background = new Color(); this.environment = null; this.environmentIntensity = 1; } },
    Group: class extends Obj3D {},
    Mesh,
    InstancedMesh,
    Points: class extends Obj3D { constructor(geo, mat) { super('Points'); this.geometry = geo; this.material = mat; } },
    MeshStandardMaterial: Mat,
    MeshBasicMaterial: Mat,
    ShaderMaterial: Mat,
    PointsMaterial: Mat,
    BufferGeometry: class extends Geo {},
    PlaneGeometry: class extends Geo { constructor(_w, _h, sx = 4, sy = 4) { super((sx + 1) * (sy + 1)); } },
    RingGeometry: class extends Geo {},
    SphereGeometry: class extends Geo {},
    BoxGeometry: class extends Geo {},
    CylinderGeometry: class extends Geo {},
    ConeGeometry: class extends Geo {},
    TorusGeometry: class extends Geo {},
    PMREMGenerator: class { fromScene() { return { texture: { isTexture: true } }; } dispose() {} },
    AnimationMixer: class {
      constructor() { this.updated = 0; }
      clipAction() { return { play() { return this; }, reset() { return this; }, fadeIn() { return this; }, fadeOut() { return this; } }; }
      update() { this.updated++; }
    },
    BufferAttribute: class {
      constructor(arr, itemSize) { this.array = arr; this.itemSize = itemSize; this.count = arr.length / itemSize; }
      setXYZ(i, x, y, z) { chkNum(x); chkNum(y); chkNum(z); this.array[i * 3] = x; this.array[i * 3 + 1] = y; this.array[i * 3 + 2] = z; }
    },
    PerspectiveCamera: class extends Obj3D {
      constructor(fov, aspect) { super('Cam'); this.fov = fov; this.aspect = aspect; }
      updateProjectionMatrix() {}
    },
    HemisphereLight: class extends Obj3D { constructor() { super('Hemi'); this.intensity = 1; } },
    DirectionalLight: class extends Obj3D {
      constructor() {
        super('Sun');
        this.color = new Color();
        this.intensity = 1;
        this.target = new Obj3D('SunTarget');
        this.shadow = { mapSize: { width: 0, height: 0 }, camera: {}, bias: 0 };
      }
    },
    PointLight: class extends Obj3D { constructor() { super('Point'); this.color = new Color(); this.intensity = 0; } },
    Plane: class { constructor(n, c) { this.normal = n; this.constant = c; } },
    Raycaster: class {
      constructor() { this.ray = { intersectPlane: (_p, out) => { out.set(1, 0, 1); return out; } }; }
      setFromCamera() {}
    },
    WebGLRenderer: class {
      constructor() { this.shadowMap = { enabled: false }; }
      setPixelRatio() {}
      setSize() {}
      render() { threeRenderCalls++; }
    },
  };
  class MockGLTFLoader {
    load(url, onLoad) {
      const root = new Obj3D('GLBRoot');
      if (url.includes('warrior.glb') || url.includes('arch_')) {
        for (const jn of ['RootPelvis', 'Torso', 'HeadJoint', 'ShoulderR', 'SwordJoint', 'ShoulderL', 'HipR', 'HipL', 'CapeJoint']) {
          root.add(new Obj3D(jn));
        }
        root.add(new Mesh(new Geo(4), new Mat({ name: 'FactionTunic' }), 'Surcoat'));
      } else if (url.includes('mount_')) {
        for (const jn of ['BodyRoot', 'NeckJoint', 'WingR', 'WingL', 'TailJoint', 'LegFR', 'LegFL', 'LegBR', 'LegBL']) {
          root.add(new Obj3D(jn));
        }
        root.add(new Mesh(new Geo(4), new Mat({ name: 'FactionTunic' }), 'Caparison'));
      } else {
        root.add(new Mesh(new Geo(4), new Mat({ name: 'FactionRoof' }), 'Body'));
      }
      const animations = (url.includes('warrior.glb') || url.includes('arch_'))
        ? [{ name: 'Idle' }, { name: 'Walk' }, { name: 'Attack' }]
        : [];
      onLoad({ scene: root, animations });
    }
  }

  const MockComposer = class {
    constructor() { this.passes = []; }
    setSize() {}
    addPass(p) { this.passes.push(p); }
    render() { composerRenderCalls++; }
  };
  const MockRenderPass = class {};
  const MockBloomPass = class { constructor(_res, str, rad, thr) { this.strength = str; this.radius = rad; this.threshold = thr; } };
  const MockOutputPass = class {};
  const MockRoomEnv = class {};

  const ok3d = await game.toggle3DMode({
    THREE: MockTHREE,
    GLTFLoader: MockGLTFLoader,
    EffectComposer: MockComposer,
    RenderPass: MockRenderPass,
    UnrealBloomPass: MockBloomPass,
    OutputPass: MockOutputPass,
    RoomEnvironment: MockRoomEnv,
  });
  const r3d = game._renderer3d;
  assert(
    ok3d && game.mode3D === true && r3d.modelsLoadedCount === 27 && r3d.skyDome && r3d.waterFX && r3d.grassSystem && r3d.weatherSparks && r3d.composer && r3d.envTexture,
    `3D Three.js Next-Gen mode activates with ${r3d.modelsLoadedCount}/27 GLBs, SkyDome, GLSL Water, Instanced Grass, GPU Weather/Sparks, IBL & HDR Bloom`
  );

  // Trigger combat slash, mounts (Warhorse & Sky-Drake), weather rain, sparks, ice/vfx bursts & marquee/order pings
  if (game.villagers[0]) {
    game.villagers[0].swingAnim = 0.25;
    game.villagers[0].comboStep = 2;
    game.villagers[0].bender = 'fire';
    game.villagers[0].mountType = 'warhorse';
    game.villagers[0].hitFlash = 0.12;
  }
  if (game.villagers[1]) {
    game.villagers[1].mountType = 'drake';
    game.villagers[1].z = 16;
    game.villagers[1]._tumbleAngle = 1.4;
  }
  game.weatherMode = 1;
  game.clashSparks.push({ x: game.cam.x, y: game.cam.y, color: '#facc15', life: 0.3 });
  game._physicsEngine.spawnIcePatch(game.cam.x, game.cam.y, 38);
  game._physicsEngine.spawnBlenderVfx('earth_pillar', game.cam.x + 20, game.cam.y, 1.1);
  game._physicsEngine.spawnBlenderVfx('tsunami_wave', game.cam.x - 20, game.cam.y, 1.1);
  game.keysDown.add('q');
  game.keysDown.add('r');
  game.lightingMode = 2; // Starlit Night with HDR Bloom & Stars
  game.render();
  const bloomBoostedAtNight = r3d.bloomPass.strength > 0.6 && r3d.skyDome.uniforms.uStarIntensity.value > 0.8;
  const grassCount = r3d.grassSystem.mesh.count;
  const weatherVis = r3d.weatherSparks.weatherPoints.visible;
  // Toggle Bloom OFF -> falls back to direct renderer.render, plus test Solar Cycle, Damage Popups, Photo Mode, 3D marquee & order ping
  game.toggle3DBloom();
  game.toggle3DSolarCycle();
  game.toggle3DDuelPreset();
  r3d.spawnDamagePopup3D(game.cam.x, game.cam.y, '-85 ⚡', '#facc15');
  game.lightingMode = 0;
  game.render();
  const solarMoved = r3d._solarPhase !== 0.25 && r3d.damagePopups3D.length > 0;
  game.toggle3DSolarCycle();
  game.toggle3DBloom(); // back ON
  game.weatherMode = 0;
  game.keysDown.clear();
  r3d.handle3DClick(640, 360, true);
  const marqueePicked = r3d.selectUnitsInMarquee(0, 0, 1280, 720);
  const photoOn = game.togglePhotoMode();
  const photoOff = !game.togglePhotoMode();

  const exited3d = !(await game.toggle3DMode());
  assert(
    composerRenderCalls >= 1 && threeRenderCalls >= 1 && bloomBoostedAtNight && solarMoved && grassCount > 0 && weatherVis && r3d.orderPings3D.length > 0 && marqueePicked > 0 && photoOn && photoOff && threeNaNs === 0 && exited3d && game.mode3D === false,
    `3D Next-Gen mode rendered Bloom+Direct+Mixer+Solar+Popups+Photo (grass=${grassCount}, marquee=${marqueePicked}) with 0 NaNs and toggled cleanly back to 2.5D`
  );
}

// 29. Combat Juice, Cloth & Elemental Terrain Physics (Sword-Clash Slow-Mo, Afterimages, Tumble/Skid, Ice Friction, Rainstorm, Banners, Grass Waves)
{
  const pe = game._physicsEngine;
  const f1 = game.createVillager(1020, 2320, 'DuelistA', false);
  const f2 = game.createEnemyRaider(1045, 2320, 'DuelistB', false, null);
  f1.kx = 0; f2.kx = 0;

  // Sword-clash parry activates slow-mo time dilation, dual pushback, sparks & shatter VFX
  pe.triggerSwordClash(game, f1, f2);
  const slowed = pe.getTimeScale() < 0.3 && f1.kx < -50 && f2.kx > 50 && pe.blenderVfxBursts.some(b => b.key === 'shield_shatter');
  for (let s = 0; s < 12; s++) pe.stepTimeDilation(0.02);
  assert(slowed && pe.getTimeScale() === 1.0, 'Sword-clash parry triggers 0.22x time dilation, dual skid & recovers cleanly to 1.0x');

  // Afterimage ghosts + heavy launch tumble + bounce skid marks
  pe.spawnAfterimage(f1, '#facc15');
  f2.z = 22; f2.vz = -180; f2.kx = 160; f2._tumbleVel = 10;
  game.enemies.push(f2);
  for (let s = 0; s < 14; s++) pe.stepWorldPhysics(game, 0.016, null);
  assert(pe.afterimageGhosts.length > 0 && pe.skidMarks.length > 0, 'Afterimage trails and airborne ground-bounce skid marks simulate cleanly');

  // Low-friction ice patch reduces knockback decay vs normal ground
  const skater = game.createVillager(1260, 2320, 'IceSkater', false);
  const walkerNormal = game.createVillager(1460, 2320, 'DirtWalker', false);
  pe.spawnIcePatch(1260, 2320, 48);
  skater.kx = 180; walkerNormal.kx = 180;
  skater.vx = 0; walkerNormal.vx = 0;
  game.villagers.push(skater, walkerNormal);
  for (let s = 0; s < 12; s++) pe.stepWorldPhysics(game, 0.016, null);
  assert(skater._onIce === true && skater.kx > walkerNormal.kx * 1.4, `Low-friction ice patch sustains slide velocity (ice kx=${skater.kx.toFixed(1)} > normal ${walkerNormal.kx.toFixed(1)})`);

  // Dynamic rainstorm physics (wets units, quenches scorches into steam, bounces rain splashes) + Banners + Grass waves
  const prevWeather = game.weatherMode;
  game.weatherMode = 1;
  game.cam.x = 1020; game.cam.y = 2320; game.cam.zoom = 1.0;
  pe.spawnGroundDecal(1020, 2320, 'scorch', 22);
  const prevSteam = pe.smokePuffs.filter(p => p.isSteam).length;
  for (let s = 0; s < 40; s++) pe.stepWorldPhysics(game, 0.02, null);
  const hasBanners = game.buildings.some(b => Array.isArray(b._bannerNodes) && b._bannerNodes.length === 4);
  const hasGrass = pe.grassTufts.size > 0;
  const rainWorked = (skater._wetTimer || 0) > 0 && pe.rainSplashes.length > 0;
  canvasNaNs = 0;
  game.ctx._depth = 0;
  game.render();
  if (game.ctx._depth !== 0) canvasNaNs++;
  game.weatherMode = prevWeather;
  game.villagers = game.villagers.filter(v => v !== skater && v !== walkerNormal);
  game.enemies = game.enemies.filter(e => e !== f2);
  assert(hasBanners && hasGrass && rainWorked && canvasNaNs === 0, `Verlet citadel banners, parted grass waves (${pe.grassTufts.size} tufts), and rainstorm physics render with 0 Canvas NaNs (steam Δ=${pe.smokePuffs.filter(p => p.isSteam).length - prevSteam})`);
}

// 30. Tactical RTS Formations, Stances, Control Groups & Hero t101s Ability Bar
{
  const squad = game.villagers.slice(0, 6);
  game.selectedIds = squad.map(u => u.id);
  const bound = game._tactics.bindControlGroup(game, 1);
  game.selectedIds = [];
  const recalled = game.recallControlGroup(1);
  const f1 = game.cycleFormation();
  const s1 = game.cycleStance();
  const slotsWedge = game._tactics.computeFormationSlots(squad, 900, 2320, 0, 'wedge');
  const slotsPhalanx = game._tactics.computeFormationSlots(squad, 900, 2320, 0, 'phalanx');
  const slotsLoose = game._tactics.computeFormationSlots(squad, 900, 2320, 0, 'loose');
  const slotsRing = game._tactics.computeFormationSlots(squad, 900, 2320, 0, 'ring_guard');
  const allSlotsFinite = [...slotsWedge, ...slotsPhalanx, ...slotsLoose, ...slotsRing].every(sl => Number.isFinite(sl.x) && Number.isFinite(sl.y));

  const blinkOk = game.castHeroAbility('blink');
  const earthOk = game.castHeroAbility('earth');
  const waveOk = game.castHeroAbility('tsunami');
  const drakeOk = game.castHeroAbility('drake');
  assert(
    bound === squad.length && recalled === squad.length && f1 === 'wedge' && s1 === 'defensive' && allSlotsFinite && blinkOk && earthOk && waveOk && drakeOk,
    `Tactical RTS formations (4 layouts), stances, control groups (${recalled} units) & Hero t101s abilities work cleanly`
  );
}

// 31. Adaptive Web Audio Combat Intensity & Slow-Mo Low-Pass Filter
{
  const prevMusic = game.musicEnabled;
  game.musicEnabled = true;
  if (game.villagers[0]) game.villagers[0].swingAnim = 0.35;
  game._physicsEngine.timeDilationTimer = 0.15;
  game._physicsEngine.timeDilationScale = 0.22;
  game.sfx.updateAdaptiveAudio(game, 0.05);
  const muffledHz = game.sfx._lastFilterHz;
  const intensityHigh = game.sfx.combatIntensity > 0;
  game._physicsEngine.timeDilationTimer = 0;
  game._physicsEngine.timeDilationScale = 1.0;
  game.sfx.updateAdaptiveAudio(game, 0.05);
  const restoredHz = game.sfx._lastFilterHz;
  game.musicEnabled = prevMusic;
  assert(
    intensityHigh && muffledHz < 1000 && restoredHz >= 15000,
    `Adaptive Web Audio tracks combat intensity & sweeps slow-mo low-pass filter (${muffledHz}Hz -> ${restoredHz}Hz)`
  );
}

// 32. Sovereign Saga Quests & Coordinated Warlord AI Doctrines
{
  const goldBefore = game.resources.gold;
  const doneBefore = game._saga.completedIds.size;
  game.totalEnemyKills = Math.max(game.totalEnemyKills || 0, 10);
  if (game.villagers[0]) game.equipOneRing(game.villagers[0], 'Saga test', true);
  game._saga._checkTimer = 0;
  game._saga.step(game, 0.05);
  const completedCount = game._saga.completedIds.size;
  const raidInfo = game._saga.dispatchCoordinatedWarlordRaid(game);
  assert(
    completedCount > doneBefore && game.resources.gold > goldBefore && raidInfo && raidInfo.count >= 2,
    `Sovereign Saga awards quest chapter rewards (${completedCount} done, +${game.resources.gold - goldBefore}g) & dispatches Warlord ${raidInfo?.doctrine}`
  );
}

// 33. Playable 3rd-Person Hero Control ("Possess Hero t101s")
{
  const hero = game._heroControl.getHero(game);
  const on = game.togglePossessHero();
  const startX = hero.x;
  game.keysDown.add('d');
  for (let s = 0; s < 10; s++) game._heroControl.step(game, 0.03);
  game.keysDown.delete('d');
  const movedX = Math.abs(hero.x - startX) > 25;

  const dummyFoe = game.createEnemyRaider(hero.x + 36, hero.y, 'Duel Dummy', false, null);
  dummyFoe.hp = 500; dummyFoe.maxHp = 500;
  game.enemies.push(dummyFoe);
  game._heroControl.attackCd = 0;
  game._heroControl.performDirectAttack(game);
  const hit1 = dummyFoe.hp < 500;
  const dodged = game._heroControl.performDirectDodge(game);
  const hasIframes = (hero._iframeTimer || 0) > 0.2;
  dummyFoe.swingAnim = 0.25;
  game._heroControl.blockCd = 0;
  const parried = game._heroControl.performDirectBlock(game);
  const off = !game.togglePossessHero();
  game.enemies = game.enemies.filter(e => e !== dummyFoe);
  assert(
    on && movedX && hit1 && dodged && hasIframes && parried && off,
    `3rd-Person Direct Hero Control moves via WASD, executes combo hits, dodge-roll i-frames & active Sword-Clash parry`
  );
}

// 34. True Siege Warfare (Garrison Ramparts, Gatehouse Seal, Wall Breaches, Spreading/Extinguishable Roof Fire)
{
  const fort = game.buildings.find(b => b && !b._collapsed && (b.type === 'tower' || b.type === 'town_center' || b.type === 'wall' || b.type === 'gatehouse')) || game.buildings[0];
  const prevType = fort.type;
  fort.type = 'tower';
  fort.owner = 'player';
  const def = game.createVillager(fort.x + 15, fort.y + 10, 'RampartArcher', false);
  def.fightingStyle = 'archery';
  game.villagers.push(def);
  game.selectedIds = [def.id];
  const garCount = game.garrisonSelected();
  const raider = game.createEnemyRaider(fort.x + 240, fort.y, 'SiegeRaider', false, null);
  game.enemies.push(raider);
  const projBefore = game.projectiles.length;
  for (let s = 0; s < 16; s++) game._siege.step(game, 0.05);
  const firedVolley = game.projectiles.length > projBefore;

  const sealed = game.toggleGatehouses();
  game._siege.createWallBreach(game, fort.x + 60, fort.y, 38);
  game._siege.igniteBuilding(game, fort, 0.8);
  const ignited = (fort._fireIntensity || 0) >= 0.7;
  // Quench roof fire with a Rainstorm into steam!
  const prevWeather = game.weatherMode;
  game.weatherMode = 1;
  for (let s = 0; s < 80; s++) game._siege.step(game, 0.05);
  const quenched = (fort._fireIntensity || 0) <= 0.02;
  game.weatherMode = prevWeather;
  game.toggleGatehouses();
  const released = game.ungarrisonAll();
  fort.type = prevType;
  game.villagers = game.villagers.filter(v => v !== def);
  game.enemies = game.enemies.filter(e => e !== raider);
  assert(
    garCount >= 1 && firedVolley && sealed && ignited && quenched && released >= 1 && game._siege.wallBreaches.length > 0,
    `Siege Warfare garrisons ramparts (${garCount}), fires +45% volleys, seals gates, breaches walls & quenches roof fire in rain`
  );
}

// 35. Hero Skill Tree & Boss-Trophy Ancient Relic Forge
{
  game.resources.gold = Math.max(game.resources.gold, 1200);
  const hero = game._tactics.getHeroUnit(game);
  const baseAtk = hero.attack;
  const baseHp = hero.maxHp;
  const trophyKey = game._rpgForge.awardBossTrophy(game, '🌋 Volcanic Magma Behemoth');
  const s1 = game.unlockHeroSkill('triple_meteor');
  const s2 = game.unlockHeroSkill('exec_cleave');
  const s3 = game.unlockHeroSkill('glacial_surge');
  const a1 = game.forgeLegendaryArtifact('magma_greatsword');
  const a2 = game.forgeLegendaryArtifact('titan_aegis');
  const meteorsBefore = game.fallingMeteors.length;
  game.selectedIds = [hero.id];
  game.triggerMeteorDrop();
  const tripleSpawned = game.fallingMeteors.length - meteorsBefore === 3;
  assert(
    trophyKey === 'magma_heart' && s1 && s2 && s3 && a1 && a2 && hero.attack > baseAtk && hero.maxHp > baseHp && tripleSpawned,
    `RPG Skill Tree & Boss-Trophy Forge award trophies, unlock Triple Meteor/Cleave/Glacial Surge & forge Legendary Artifacts`
  );
}

// 36. Toggleable Fog of War, Discoverable Ancient Ruins & Minimap Overlay
{
  const fogOn = game.toggleFogOfWar();
  const hero = game._tactics.getHeroUnit(game);
  const exploredAtHero = game._fogRuins.isExplored(hero.x, hero.y);
  const ruin = game._fogRuins.ruins.find(r => !r.discovered);
  const goldBefore = game.resources.gold;
  const scout = game.createVillager(ruin.x + 12, ruin.y, 'RuinScout', false);
  game.villagers.push(scout);
  game._fogRuins._scanTimer = 0;
  game._fogRuins.step(game, 0.05);
  canvasNaNs = 0;
  game.ctx._depth = 0;
  game.render();
  if (game.ctx._depth !== 0) canvasNaNs++;
  const fogOff = !game.toggleFogOfWar();
  game.villagers = game.villagers.filter(v => v !== scout);
  assert(
    fogOn && fogOff && exploredAtHero && ruin.discovered && game.resources.gold > goldBefore && canvasNaNs === 0,
    `Fog of War reveals vision, discovers Ancient Ruins (+${game.resources.gold - goldBefore}g) & renders 2.5D + minimap with 0 Canvas NaNs`
  );
}

// 37. Custom Battle Arena & World Map Biome Presets
{
  const iceOk = game.applyMapPreset('frozen_north');
  const iceModeOk = game.weatherMode === 3;
  const lavaOk = game.applyMapPreset('ashlands');
  const lavaModeOk = game.lightingMode === 3 && game.weatherMode === 2;
  const res = game.launchArenaScenario('hero_vs_titans');
  const customRes = game.launchCustomArena();
  assert(
    iceOk && iceModeOk && lavaOk && lavaModeOk && res && res.bosses === 2 && customRes && customRes.scenario === 'custom',
    `World Map Presets (Frozen North, Volcanic Mordor) & Battle Arena Scenarios launch cleanly`
  );
}

log(`\n=== SMOKE SUITE: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  if (isNode) process.exit(1);
  throw new Error(`${failed} smoke tests failed`);
}
