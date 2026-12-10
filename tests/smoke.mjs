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
  constructor() { this._depth = 0; }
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
for (let i = 0; i < 10; i++) game.update(0.05);
assert(game.buildings.length === bBefore + 1, 'Player-constructed building persists across frames');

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

// 13. Shadow clone expiry drops One Ring
const clone = game.createVillager(820, 2310, 'Clone-CI', false);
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

log(`\n=== SMOKE SUITE: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  if (isNode) process.exit(1);
  throw new Error(`${failed} smoke tests failed`);
}
