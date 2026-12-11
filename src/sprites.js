import { WORLD_W, RIVER_Y, hash2D, wrapX, wrapDX } from './constants.js';
import { blenderAssets } from './blender_assets.js';

const _orbGlowCache = new Map();
function getCachedOrbGlow(key, c0, c1, c2) {
  if (_orbGlowCache.has(key)) return _orbGlowCache.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const gctx = c.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(8, 8, 0.5, 8, 8, 7.5);
    grad.addColorStop(0, c0);
    grad.addColorStop(0.45, c1);
    grad.addColorStop(1, c2);
    gctx.fillStyle = grad;
    gctx.beginPath();
    gctx.arc(8, 8, 7.5, 0, Math.PI * 2);
    gctx.fill();
  }
  _orbGlowCache.set(key, c);
  return c;
}

function shadeHex(hex, amount) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return '#2e6fd9';
  const clean = hex.replace('#', '');
  const num = parseInt(
    clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean,
    16
  );
  if (Number.isNaN(num)) return hex;
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + Math.round(255 * amount)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round(255 * amount)));
  const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round(255 * amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

const UNIT_STATES = {
  idle: { frames: 4, fps: 4 },
  walk: { frames: 8, fps: 12 },
  chop: { frames: 6, fps: 10 },
  build: { frames: 6, fps: 11 },
  attack: { frames: 6, fps: 13 },
  dodge: { frames: 4, fps: 14 },
  block: { frames: 4, fps: 10 },
  bend_cast: { frames: 6, fps: 11 },
  swim: { frames: 6, fps: 10 },       // Freestyle front-crawl swimming + flutter kick
  water_surf: { frames: 6, fps: 12 }, // Waterbender hydro-wave surfing stance
  earth_stomp: { frames: 6, fps: 11 }, // Hung-Gar Stomp -> Boulder Lift -> Palm Thrust
  air_levitate: { frames: 6, fps: 9 },
  air_flight: { frames: 6, fps: 12 },
  fire_kata: { frames: 6, fps: 12 },
  fire_jet: { frames: 6, fps: 13 },
};

const DIRECTIONS = ['SE', 'SW', 'NE', 'NW'];

function isUnitInWater(unit) {
  return Boolean(unit._inRiverWater || unit.inWater || unit.waterBendingSurf);
}

function mapUnitStateToAnim(unit) {
  if ((unit.dodgeAnim || 0) > 0.04) return 'dodge';
  if ((unit.blockAnim || 0) > 0.04) return 'block';

  const inWater = isUnitInWater(unit);
  if (inWater && !unit.skySoar && (unit.z || 0) < 6) {
    if (unit.bender === 'water' || unit.waterBendingSurf) return 'water_surf';
    return 'swim';
  }

  if (unit.bender === 'earth' && ((unit.swingAnim || 0) > 0.05 || unit.state === 'attack' || unit.state === 'fight')) {
    return 'earth_stomp';
  }
  if (unit.bender === 'air' || (unit.skySoar && !unit.mountType)) {
    const spd = Math.hypot(unit.vx || 0, unit.vy || 0);
return spd > 8 || (unit.swingAnim || 0) > 0.05 || unit.state === 'attack' || unit.state === 'fight' || unit.state === 'move'
  ? 'air_flight'
  : 'air_levitate';
  }
  if (unit.bender === 'fire') {
    const spd = Math.hypot(unit.vx || 0, unit.vy || 0);
    if ((unit.swingAnim || 0) > 0.05 || (unit.kataTimer || 0) > 0 || unit.state === 'attack' || unit.state === 'fight') {
      return 'fire_kata';
    }
    if (spd > 8 && (unit.subElement || unit.skySoar)) {
      return 'fire_jet';
    }
  }
  
  if (unit.bender && ((unit.swingAnim || 0) > 0.05 || unit.state === 'attack' || unit.state === 'fight')) {
    return ((Math.floor((unit.animTime || 0) * 1.8) + (unit.id || 0)) % 2 === 0) ? 'bend_cast' : 'attack';
  }
  if ((unit.swingAnim || 0) > 0.05) return 'attack';

  switch (unit.state) {
    case 'chop':
    case 'gather':
    case 'mine':
      return 'chop';
    case 'build':
      return 'build';
    case 'attack':
    case 'fight':
      return 'attack';
    case 'move':
    case 'flee':
    case 'wander':
      return 'walk';
    default:
      return Math.hypot(unit.vx || 0, unit.vy || 0) > 2 ? 'walk' : 'idle';
  }
}

function drawLimb(ctx, x1, y1, x2, y2, width, baseColor, highlightColor) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = baseColor;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.lineWidth = Math.max(1, width * 0.35);
  ctx.strokeStyle = highlightColor;
  ctx.beginPath();
  ctx.moveTo(x1 - 0.5, y1 - 0.5);
  ctx.lineTo(x2 - 0.5, y2 - 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawArticulatedLimb(ctx, x1, y1, jx, jy, x2, y2, width, baseColor, highlightColor) {
  drawLimb(ctx, x1, y1, jx, jy, width, baseColor, highlightColor);
  drawLimb(ctx, jx, jy, x2, y2, width * 0.9, baseColor, highlightColor);
}

function drawTool(ctx, tool, handX, handY, angle, facingRight) {
  if (!tool) return;
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);

  if (tool === 'axe') {
    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -14);
    ctx.stroke();

    const dir = facingRight ? 1 : -1;
    ctx.fillStyle = '#aeb9c4';
    ctx.strokeStyle = '#4a5562';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.quadraticCurveTo(7 * dir, -15, 7 * dir, -9);
    ctx.quadraticCurveTo(4 * dir, -8, 0, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tool === 'hammer') {
    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -12);
    ctx.stroke();

    ctx.fillStyle = '#7f8c98';
    ctx.strokeStyle = '#3c4650';
    ctx.lineWidth = 1;
    ctx.fillRect(-4.5, -15, 9, 4.5);
    ctx.strokeRect(-4.5, -15, 9, 4.5);
  } else if (tool === 'sword') {
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3.5, -2);
    ctx.lineTo(3.5, -2);
    ctx.stroke();

    ctx.fillStyle = '#dce5ee';
    ctx.strokeStyle = '#5d6b78';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1.8, -2);
    ctx.lineTo(0, -18);
    ctx.lineTo(1.8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders a dedicated 6-frame horizontal freestyle front-crawl swimming frame
 * with rotating arms, flutter-kick legs, and translucent waterline immersion.
 */
function renderSwimFrame(ctx, cx, groundY, opts) {
  const { frameIndex, frameCount, dir, palette } = opts;
  const t = frameIndex / frameCount;
  const tau = Math.PI * 2;
  const facingRight = dir === 'SE' || dir === 'NE';
  const facingBack = dir === 'NE' || dir === 'NW';
  const s = facingRight ? 1 : -1;

  const strokePhase = t * tau;
  const bob = Math.sin(strokePhase) * 1.4;
  const waterY = groundY - 4;
  const shoulderX = cx + 6 * s;
  const shoulderY = waterY - 4 + bob;
  const hipX = cx - 7 * s;
  const hipY = waterY - 1 - bob * 0.5;

  // 1. Waterline meniscus ellipse
  ctx.save();
  ctx.fillStyle = 'rgba(14, 116, 144, 0.36)';
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, waterY, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 2. Flutter-kicking legs trailing behind in the water
  const kick1 = Math.sin(strokePhase * 2) * 3.5;
  const kick2 = -kick1;
  drawLimb(ctx, hipX, hipY, hipX - 10 * s, hipY + kick1, 3.6, '#274659', '#3b647d');
  drawLimb(ctx, hipX, hipY + 1, hipX - 11 * s, hipY + kick2, 3.6, '#213a4a', '#355a70');

  // 3. Back arm executing underwater pull / overhead recovery
  const backArmA = strokePhase + Math.PI;
  const backHandX = shoulderX + Math.cos(backArmA) * 9.5 * s;
  const backHandY = shoulderY + Math.sin(backArmA) * 6.5;
  drawLimb(ctx, shoulderX, shoulderY, backHandX, backHandY, 3.4, palette.tunicDark, palette.tunic);

  // 4. Horizontal pitched torso
  ctx.save();
  ctx.fillStyle = palette.tunic;
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse((shoulderX + hipX) * 0.5, (shoulderY + hipY) * 0.5, 9.5, 4.8, facingRight ? -0.18 : 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 5. Head lifted above the waterline
  const headX = shoulderX + 5.5 * s;
  const headY = shoulderY - 3.5;
  ctx.save();
  ctx.fillStyle = '#e4b796';
  ctx.strokeStyle = '#2b1e16';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(headX, headY, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.hair;
  ctx.beginPath();
  ctx.arc(headX - 0.5 * s, headY - 1.0, 4.9, Math.PI * 0.9, Math.PI * 2.1);
  ctx.closePath();
  ctx.fill();

  if (!facingBack) {
    ctx.fillStyle = '#1f1916';
    ctx.fillRect(headX + 1.5 * s, headY - 0.5, 1.2, 1.2);
  }
  ctx.restore();

  // 6. Front arm executing circular freestyle crawl stroke
  const frontHandX = shoulderX + Math.cos(strokePhase) * 10.5 * s;
  const frontHandY = shoulderY + Math.sin(strokePhase) * 7.2;
  drawLimb(ctx, shoulderX, shoulderY, frontHandX, frontHandY, 3.6, palette.tunic, palette.tunicLight);
  ctx.fillStyle = '#e4b796';
  ctx.beginPath();
  ctx.arc(frontHandX, frontHandY, 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Splash foam where hand enters the water
  if (Math.sin(strokePhase) > 0.3) {
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.beginPath();
    ctx.arc(frontHandX + 2 * s, waterY - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Renders a dedicated 6-frame Waterbender hydro-wave surfing stance
 * balanced on a cresting turquoise wave with sea-foam spray.
 */
function renderWaterSurfFrame(ctx, cx, groundY, opts) {
  const { frameIndex, frameCount, dir, palette } = opts;
  const t = frameIndex / frameCount;
  const tau = Math.PI * 2;
  const facingRight = dir === 'SE' || dir === 'NE';
  const facingBack = dir === 'NE' || dir === 'NW';
  const s = facingRight ? 1 : -1;
  const waveBob = Math.sin(t * tau) * 2.2;

  // 1. Cresting Turquoise Hydro-Wave underneath feet
  ctx.save();
  const waveY = groundY - 3 + waveBob * 0.4;
  const waveGrad = ctx.createLinearGradient(cx - 18, waveY - 10, cx + 18, waveY + 4);
  waveGrad.addColorStop(0, '#0284c7');
  waveGrad.addColorStop(0.5, '#38bdf8');
  waveGrad.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = waveGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 17 * s, waveY + 4);
  ctx.quadraticCurveTo(cx - 4 * s, waveY - 10, cx + 16 * s, waveY - 6);
  ctx.quadraticCurveTo(cx + 12 * s, waveY + 2, cx + 18 * s, waveY + 4);
  ctx.closePath();
  ctx.fill();

  // White curling sea-foam crest
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.9)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(cx - 12 * s, waveY + 1);
  ctx.quadraticCurveTo(cx + 2 * s, waveY - 8, cx + 15 * s, waveY - 5);
  ctx.stroke();
  ctx.restore();

  // 2. Low-stance balanced surfer pose
  const hipY = groundY - 13 + waveBob;
  const shoulderY = hipY - 10;
  const headY = shoulderY - 6;

  drawArticulatedLimb(ctx, cx - 2 * s, hipY, cx - 5 * s, hipY + 4, cx - 7 * s, groundY - 5 + waveBob, 3.8, '#3b2f26', '#5c4a3c');
  drawArticulatedLimb(ctx, cx + 2 * s, hipY, cx + 6 * s, hipY + 3, cx + 7 * s, groundY - 6 + waveBob, 3.8, '#4a3b30', '#6d5848');

  // Arms outstretched for hydro-balance
  drawLimb(ctx, cx - 4 * s, shoulderY + 2, cx - 13 * s, shoulderY - 1, 3.4, palette.tunicDark, palette.tunic);

  ctx.save();
  ctx.fillStyle = palette.tunic;
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx - 5, shoulderY);
  ctx.lineTo(cx + 5, shoulderY);
  ctx.lineTo(cx + 6.2, hipY + 2);
  ctx.lineTo(cx - 6.2, hipY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#e4b796';
  ctx.strokeStyle = '#2b1e16';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(cx + 1 * s, headY, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = palette.hair;
  ctx.beginPath();
  ctx.arc(cx + 0.5 * s, headY - 1, 5.3, Math.PI * 0.9, Math.PI * 2.1);
  ctx.closePath();
  ctx.fill();
  if (!facingBack) {
    ctx.fillStyle = '#1f1916';
    ctx.fillRect(cx + 2 * s, headY - 0.5, 1.3, 1.3);
  }
  ctx.restore();

  drawLimb(ctx, cx + 4 * s, shoulderY + 2, cx + 13 * s, shoulderY - 2, 3.6, palette.tunic, palette.tunicLight);
}

function renderEarthStompFrame(ctx, cx, groundY, opts) {
  const { frameIndex, dir, palette } = opts;
  const facingRight = dir === 'SE' || dir === 'NE';
  const facingBack = dir === 'NE' || dir === 'NW';
  const s = facingRight ? 1 : -1;

  const isChamber = frameIndex <= 1;
  const isStompImpact = frameIndex === 2;
  const isPalmThrust = frameIndex >= 3;

  const bobY = isChamber ? -1.5 : isStompImpact ? 3.4 : 2.6;
  const leanX = isPalmThrust ? 3.4 * s : isStompImpact ? 0.8 * s : -1.5 * s;

  const hipY = groundY - 9 + bobY;
  const shoulderY = hipY - 11;
  const headY = shoulderY - 6.5;

  if (frameIndex >= 2) {
    ctx.save();
    const ringScale = (frameIndex - 1) / 4;
    ctx.strokeStyle = `rgba(163, 230, 53, ${(0.85 - ringScale * 0.5).toFixed(3)})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(cx + 4 * s, groundY, 10 + ringScale * 12, 4.5 + ringScale * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(10, 14, 18, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, groundY, 11.5, 5.0, 0, 0, Math.PI * 2);
  ctx.fill();

  const leftKneeX = cx - 5.5 * s;
  const leftKneeY = groundY - 5.5;
  const leftFootX = cx - 6.2 * s;
  const leftFootY = groundY - 1.2;

  let rightKneeX = cx + 6.0 * s;
  let rightKneeY = groundY - 5.5;
  let rightFootX = cx + 6.8 * s;
  let rightFootY = groundY - 1.0;

  if (isChamber) {
    rightKneeX = cx + 6.5 * s;
    rightKneeY = groundY - 15.5;
    rightFootX = cx + 5.8 * s;
    rightFootY = groundY - 9.5;
  }

  drawArticulatedLimb(ctx, cx - 2.6 * s, hipY, leftKneeX, leftKneeY, leftFootX, leftFootY, 4.2, '#3b2f26', '#5c4a3c');
  drawArticulatedLimb(ctx, cx + 2.6 * s, hipY, rightKneeX, rightKneeY, rightFootX, rightFootY, 4.2, '#4a3b30', '#6d5848');

  const backShoulderX = cx - 4 * s + leanX * 0.6;
  const backHandX = isPalmThrust ? cx + 11 * s : isStompImpact ? cx - 9 * s : cx - 2 * s;
  const backHandY = isPalmThrust ? shoulderY + 1 : isStompImpact ? shoulderY + 8 : shoulderY - 5;
  drawLimb(ctx, backShoulderX, shoulderY + 2, backHandX, backHandY, 3.8, palette.tunicDark, palette.tunic);

  ctx.save();
  const torsoGrad = ctx.createLinearGradient(cx - 8, shoulderY, cx + 8, hipY + 3);
  torsoGrad.addColorStop(0, palette.tunicLight);
  torsoGrad.addColorStop(0.55, palette.tunic);
  torsoGrad.addColorStop(1, palette.tunicDark);
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 1.1;

  ctx.beginPath();
  ctx.moveTo(cx - 5.8 + leanX * 0.8, shoulderY);
  ctx.lineTo(cx + 5.8 + leanX * 0.8, shoulderY);
  ctx.lineTo(cx + 7.2 + leanX * 0.2, hipY + 2);
  ctx.quadraticCurveTo(cx + leanX * 0.2, hipY + 4.5, cx - 7.2 + leanX * 0.2, hipY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#365314';
  ctx.fillRect(cx - 6.5 + leanX * 0.35, hipY - 2.4, 13.0, 2.6);
  ctx.fillStyle = '#a3e635';
  ctx.fillRect(cx + 1.5 * s + leanX * 0.35, hipY - 2.4, 2.5, 2.6);
  ctx.restore();

  ctx.save();
  const headX = cx + leanX;
  const skinGrad = ctx.createRadialGradient(headX - 1.8, headY - 2, 1, headX, headY, 6.2);
  skinGrad.addColorStop(0, '#f3cfb3');
  skinGrad.addColorStop(0.7, '#d9a784');
  skinGrad.addColorStop(1, '#a97454');

  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = '#2b1e16';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(headX, headY, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.hair;
  ctx.beginPath();
  if (facingBack) {
    ctx.arc(headX, headY - 0.5, 5.7, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineTo(headX + 4.5, headY + 3.5);
    ctx.lineTo(headX - 4.5, headY + 3.5);
  } else {
    ctx.arc(headX - 0.4 * s, headY - 1.2, 5.5, Math.PI * 0.95, Math.PI * 2.05);
  }
  ctx.closePath();
  ctx.fill();

  if (!facingBack) {
    ctx.fillStyle = '#1f1916';
    ctx.fillRect(headX + 1.2 * s, headY - 0.4, 1.3, 1.4);
    ctx.fillRect(headX + 3.4 * s, headY - 0.4, 1.2, 1.3);
  }
  ctx.restore();

  const frontShoulderX = cx + 4.2 * s + leanX * 0.7;
  const frontHandX = isPalmThrust ? cx + 14.5 * s : isStompImpact ? cx + 9.5 * s : cx + 3.5 * s;
  const frontHandY = isPalmThrust ? shoulderY + 1 : isStompImpact ? shoulderY + 9 : shoulderY - 6;

  drawLimb(ctx, frontShoulderX, shoulderY + 2, frontHandX, frontHandY, 4.0, palette.tunic, palette.tunicLight);

  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = '#a3e635';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(frontHandX, frontHandY, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
function renderAirLevitateFrame(ctx, cx, groundY, opts) {
  const { frameIndex, frameCount, dir, palette } = opts;
  const t = frameIndex / frameCount, tau = Math.PI * 2;
  const facingRight = dir === 'SE' || dir === 'NE', facingBack = dir === 'NE' || dir === 'NW', s = facingRight ? 1 : -1;
  const bob = Math.sin(t * tau) * 2.4;
  ctx.save();
  for (let r = 0; r < 3; r++) {
    const ry = groundY - 3 - r * 3.2 + bob * 0.4, rx = 7 + r * 3.5 + Math.sin(t * tau + r) * 1.2;
    ctx.strokeStyle = r === 2 ? 'rgba(186, 230, 253, 0.85)' : 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(cx, ry, rx, rx * 0.38, 0, 0, tau); ctx.stroke();
  }
  ctx.restore();
  const hipY = groundY - 12 + bob, shoulderY = hipY - 10.5, headY = shoulderY - 6.2;
  drawArticulatedLimb(ctx, cx - 2.5 * s, hipY, cx - 7.5 * s, hipY + 2.5, cx + 1.5 * s, hipY + 3.2, 3.8, '#3b2f26', '#5c4a3c');
  drawArticulatedLimb(ctx, cx + 2.5 * s, hipY, cx + 7.5 * s, hipY + 2.5, cx - 1.5 * s, hipY + 3.2, 3.8, '#4a3b30', '#6d5848');
  ctx.save();
  ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(cx - 5 * s, shoulderY + 1);
  ctx.quadraticCurveTo(cx - 13 * s, shoulderY - 3 + Math.sin(t * tau) * 3, cx - 16 * s, shoulderY + 4); ctx.stroke();
  ctx.fillStyle = palette.tunic; ctx.strokeStyle = '#1e1b18'; ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.moveTo(cx - 5.4, shoulderY); ctx.lineTo(cx + 5.4, shoulderY); ctx.lineTo(cx + 6.4, hipY + 2); ctx.lineTo(cx - 6.4, hipY + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e4b796'; ctx.beginPath(); ctx.arc(cx, headY, 5.3, 0, tau); ctx.fill(); ctx.stroke();
  if (!facingBack) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(cx + 0.8 * s, headY - 4.2); ctx.lineTo(cx + 2.6 * s, headY - 1.5); ctx.lineTo(cx - 0.8 * s, headY - 1.5); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  drawLimb(ctx, cx - 4.5 * s, shoulderY + 2, cx + 2.5 * s, shoulderY + 6.5, 3.5, palette.tunicDark, '#fbbf24');
  drawLimb(ctx, cx + 4.5 * s, shoulderY + 2, cx + 4.5 * s, shoulderY + 6.5, 3.5, palette.tunic, '#fde047');
  ctx.save(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)'; ctx.fillStyle = 'rgba(224, 242, 254, 0.65)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx + 3.8 * s, shoulderY + 5.2, 3.2, 0, tau); ctx.fill(); ctx.stroke(); ctx.restore();
}
function renderAirFlightFrame(ctx, cx, groundY, opts) {
  const { frameIndex, frameCount, dir, palette } = opts;
  const t = frameIndex / frameCount, tau = Math.PI * 2;
  const facingRight = dir === 'SE' || dir === 'NE', facingBack = dir === 'NE' || dir === 'NW', s = facingRight ? 1 : -1;
  const bankWave = Math.sin(t * tau) * 2.0, leanX = 4.2 * s, scooterY = groundY - 6 + bankWave * 0.5;
  ctx.save();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.45)'; ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, scooterY, 8.5, 0, tau); ctx.fill(); ctx.stroke();
  ctx.restore();
  const hipY = groundY - 11 + bankWave, shoulderY = hipY - 10.5, headY = shoulderY - 6.0;
  drawArticulatedLimb(ctx, cx - 2 * s, hipY, cx - 7 * s, hipY + 3, cx - 12 * s, groundY - 4 + bankWave, 3.8, '#3b2f26', '#5c4a3c');
  drawArticulatedLimb(ctx, cx + 2 * s, hipY, cx + 4 * s, hipY + 2, cx + 1 * s, groundY - 5 + bankWave, 3.8, '#4a3b30', '#6d5848');
  drawLimb(ctx, cx - 3.5 * s + leanX * 0.6, shoulderY + 2, cx - 12 * s, shoulderY + 5, 3.5, palette.tunicDark, '#fbbf24');
  ctx.save();
  ctx.fillStyle = palette.tunic; ctx.strokeStyle = '#1e1b18'; ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.moveTo(cx - 5 + leanX * 0.8, shoulderY); ctx.lineTo(cx + 5.5 + leanX * 0.8, shoulderY); ctx.lineTo(cx + 5.8 + leanX * 0.2, hipY + 2); ctx.lineTo(cx - 5.8 + leanX * 0.2, hipY + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  const headX = cx + leanX;
  ctx.fillStyle = '#e4b796'; ctx.beginPath(); ctx.arc(headX, headY, 5.2, 0, tau); ctx.fill(); ctx.stroke();
  if (!facingBack) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(headX + 1.0 * s, headY - 4.2); ctx.lineTo(headX + 2.8 * s, headY - 1.4); ctx.lineTo(headX - 0.6 * s, headY - 1.4); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const frontHandX = cx + 13.5 * s, frontHandY = shoulderY + 1 + bankWave * 0.4;
  drawLimb(ctx, cx + 4 * s + leanX * 0.7, shoulderY + 2, frontHandX, frontHandY, 3.6, palette.tunic, '#fde047');
}
function renderFireKataFrame(ctx, cx, groundY, opts) {
  const { frameIndex, dir } = opts;
  const facingRight = dir === 'SE' || dir === 'NE', facingBack = dir === 'NE' || dir === 'NW', s = facingRight ? 1 : -1;
  const isBlazeKick = frameIndex === 2 || frameIndex === 3, isLightningPoint = frameIndex >= 4;
  const bobY = isBlazeKick ? -4.5 : isLightningPoint ? 2.2 : 1.8, leanX = (isBlazeKick ? -2.4 : isLightningPoint ? 2.8 : 3.6) * s;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 18, 0.36)'; ctx.beginPath(); ctx.ellipse(cx + 1.5, groundY, 11.5, 4.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = isLightningPoint ? 'rgba(56, 189, 248, 0.85)' : 'rgba(249, 115, 22, 0.82)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(cx + 2 * s, groundY, 12.5, 5.2, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  const hipY = groundY - 9 + bobY, shoulderY = hipY - 11, headY = shoulderY - 6.5;
  const rightKneeX = isBlazeKick ? cx + 7.2 * s : cx + 5.8 * s, rightKneeY = isBlazeKick ? groundY - 15.5 : groundY - 5.5;
  const rightFootX = isBlazeKick ? cx + 14.5 * s : cx + 7.2 * s, rightFootY = isBlazeKick ? groundY - 19.5 : groundY - 1.0;
  drawArticulatedLimb(ctx, cx - 2.6 * s, hipY, cx - 4.8 * s, groundY - 5.5, cx - 5.8 * s, groundY - 1.2, 4.0, '#450a0a', '#7f1d1d');
  drawArticulatedLimb(ctx, cx + 2.6 * s, hipY, rightKneeX, rightKneeY, rightFootX, rightFootY, 4.0, '#7f1d1d', '#b91c1c');
  if (isBlazeKick) {
    ctx.save(); ctx.strokeStyle = '#f97316'; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.arc(cx + 2 * s, hipY - 3, 14.5, facingRight ? -1.05 : Math.PI + 0.1, facingRight ? 0.05 : Math.PI + 1.05); ctx.stroke();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore();
  }
  drawLimb(ctx, cx - 4 * s + leanX * 0.6, shoulderY + 2, isLightningPoint ? cx - 8 * s : cx + 9.5 * s, isLightningPoint ? shoulderY - 4 : shoulderY + 1.5, 3.6, '#450a0a', '#dc2626');
  ctx.save();
  ctx.fillStyle = '#991b1b'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(cx - 5.8 + leanX * 0.8, shoulderY); ctx.lineTo(cx + 5.8 + leanX * 0.8, shoulderY); ctx.lineTo(cx + 6.8 + leanX * 0.2, hipY + 2); ctx.lineTo(cx - 6.8 + leanX * 0.2, hipY + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  const headX = cx + leanX;
  ctx.fillStyle = '#e4b796'; ctx.beginPath(); ctx.arc(headX, headY, 5.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(headX - 2, headY - 6); ctx.lineTo(headX, headY - 10); ctx.lineTo(headX + 2, headY - 6); ctx.closePath(); ctx.fill();
  if (!facingBack) { ctx.fillStyle = '#1f1916'; ctx.fillRect(headX + 1.2 * s, headY - 0.4, 1.3, 1.3); }
  ctx.restore();
  const frontHandX = cx + 14.5 * s, frontHandY = shoulderY + 0.5;
  drawLimb(ctx, cx + 4.2 * s + leanX * 0.7, shoulderY + 2, frontHandX, frontHandY, 3.8, '#b91c1c', '#fbbf24');
  ctx.save();
  if (isLightningPoint) {
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(frontHandX, frontHandY); ctx.lineTo(frontHandX + 5 * s, frontHandY - 3); ctx.lineTo(frontHandX + 9 * s, frontHandY + 2); ctx.lineTo(frontHandX + 14 * s, frontHandY - 2); ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(frontHandX + 1 * s, frontHandY, 2.8, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(frontHandX + 2 * s, frontHandY, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(frontHandX + 1.5 * s, frontHandY, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function renderFireJetFrame(ctx, cx, groundY, opts) {
  const { frameIndex, frameCount, dir } = opts;
  const t = frameIndex / frameCount, tau = Math.PI * 2;
  const facingRight = dir === 'SE' || dir === 'NE', s = facingRight ? 1 : -1;
  const jetPulse = Math.sin(t * tau * 2) * 2.2, leanX = 4.6 * s;
  const hipY = groundY - 12 + jetPulse * 0.4, shoulderY = hipY - 10.5, headY = shoulderY - 6.0;
  ctx.save();
  for (const footOffY of [0, 3]) {
    const fx = cx - 8 * s, fy = groundY - 5 + footOffY;
    ctx.fillStyle = 'rgba(249, 115, 22, 0.88)';
    ctx.beginPath(); ctx.moveTo(fx, fy - 2.5); ctx.lineTo(fx - (13 + jetPulse) * s, fy + 2); ctx.lineTo(fx, fy + 2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(fx - 2 * s, fy, 2.4, 0, tau); ctx.fill();
  }
  ctx.restore();
  drawArticulatedLimb(ctx, cx - 2 * s, hipY, cx - 5 * s, hipY + 3, cx - 8 * s, groundY - 5, 3.8, '#450a0a', '#7f1d1d');
  drawArticulatedLimb(ctx, cx + 2 * s, hipY, cx - 3 * s, hipY + 4, cx - 7 * s, groundY - 2, 3.8, '#7f1d1d', '#b91c1c');
  drawLimb(ctx, cx + leanX * 0.6, shoulderY + 2, cx - 9 * s, shoulderY + 6, 3.6, '#991b1b', '#fbbf24');
  ctx.save();
  ctx.fillStyle = '#991b1b'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.moveTo(cx - 5 + leanX * 0.8, shoulderY); ctx.lineTo(cx + 5.5 + leanX * 0.8, shoulderY); ctx.lineTo(cx + 5.8 + leanX * 0.2, hipY + 2); ctx.lineTo(cx - 5.8 + leanX * 0.2, hipY + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e4b796'; ctx.beginPath(); ctx.arc(cx + leanX, headY, 5.2, 0, tau); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function renderVillagerFrame(ctx, cx, groundY, opts) {
  if (opts.state === 'fire_kata') return renderFireKataFrame(ctx, cx, groundY, opts);
  if (opts.state === 'fire_jet') return renderFireJetFrame(ctx, cx, groundY, opts);
  if (opts.state === 'air_levitate') return renderAirLevitateFrame(ctx, cx, groundY, opts);
  if (opts.state === 'air_flight') return renderAirFlightFrame(ctx, cx, groundY, opts);
  if (opts.state === 'earth_stomp') {
    renderEarthStompFrame(ctx, cx, groundY, opts);
    return;
  }
  if (opts.state === 'swim') {
    renderSwimFrame(ctx, cx, groundY, opts);
    return;
  }
  if (opts.state === 'water_surf') {
    renderWaterSurfFrame(ctx, cx, groundY, opts);
    return;
  }

  const { state, frameIndex, frameCount, dir, palette } = opts;
  const t = frameIndex / frameCount;
  const tau = Math.PI * 2;
  const facingRight = dir === 'SE' || dir === 'NE';
  const facingBack = dir === 'NE' || dir === 'NW';
  const sideSign = facingRight ? 1 : -1;

  let bobY = 0;
  let leanX = 0;
  let leftFootX = cx - 2.8 * sideSign;
  let leftFootY = groundY - 1.5;
  let leftKneeX = cx - 2.6 * sideSign;
  let leftKneeY = groundY - 5.5;

  let rightFootX = cx + 2.8 * sideSign;
  let rightFootY = groundY - 1.0;
  let rightKneeX = cx + 2.6 * sideSign;
  let rightKneeY = groundY - 5.0;

  let frontArmAngle = 0.25 * sideSign;
  let backArmAngle = -0.2 * sideSign;
  let frontElbowBend = 0.2;
  let tool = null;
  let toolAngle = 0;
  let isRoundhouseKick = false;
  let isBlockingPose = false;

  if (state === 'idle') {
    bobY = Math.sin(t * tau) * 0.9;
    frontArmAngle = (0.22 + Math.sin(t * tau) * 0.06) * sideSign;
    backArmAngle = (-0.18 - Math.sin(t * tau) * 0.06) * sideSign;
  } else if (state === 'walk') {
    const stride = Math.sin(t * tau);
    const liftL = Math.max(0, Math.cos(t * tau)) * 2.5;
    const liftR = Math.max(0, -Math.cos(t * tau)) * 2.5;
    bobY = -Math.abs(stride) * 2.1;
    leanX = 1.3 * sideSign;
    leftFootX += stride * 5.4;
    leftFootY -= liftL;
    leftKneeX = (cx - 2.6 * sideSign + leftFootX) * 0.5 + 1.2 * sideSign;
    leftKneeY = (groundY - 9 + leftFootY) * 0.5 - liftL * 0.6;

    rightFootX -= stride * 5.4;
    rightFootY -= liftR;
    rightKneeX = (cx + 2.6 * sideSign + rightFootX) * 0.5 + 1.2 * sideSign;
    rightKneeY = (groundY - 9 + rightFootY) * 0.5 - liftR * 0.6;

    frontArmAngle = (-stride * 0.68 + 0.15) * sideSign;
    backArmAngle = (stride * 0.68 - 0.15) * sideSign;
  } else if (state === 'chop') {
    tool = 'axe';
    const swing =
      t < 0.45
        ? -1.25 * (t / 0.45)
        : t < 0.7
        ? -1.25 + 2.35 * ((t - 0.45) / 0.25)
        : 1.1 * (1 - (t - 0.7) / 0.3);
    bobY = t >= 0.6 && t <= 0.78 ? 1.5 : -0.5;
    leanX = (t >= 0.55 && t <= 0.75 ? 2.5 : -0.8) * sideSign;
    frontArmAngle = swing * sideSign;
    backArmAngle = (swing * 0.7 - 0.2) * sideSign;
    toolAngle = (swing + 0.35) * sideSign;
  } else if (state === 'build') {
    tool = 'hammer';
    const strike = Math.sin(t * tau);
    bobY = strike > 0.5 ? 1.0 : 0;
    leanX = 1.4 * sideSign;
    frontArmAngle = (-0.65 + strike * 0.85) * sideSign;
    backArmAngle = -0.35 * sideSign;
    toolAngle = (-0.5 + strike * 1.1) * sideSign;
  } else if (state === 'attack') {
    if (frameIndex === 2 || frameIndex === 3) {
      isRoundhouseKick = true;
      const kickExt = frameIndex === 2 ? 0.75 : 1.0;
      bobY = -2.2;
      leanX = -2.6 * sideSign;
      leftFootX = cx - 2.0 * sideSign;
      leftFootY = groundY - 1.0;
      rightKneeX = cx + 6.5 * sideSign;
      rightKneeY = groundY - 14;
      rightFootX = cx + 13.5 * kickExt * sideSign;
      rightFootY = groundY - 17.5 * kickExt;
      frontArmAngle = -0.75 * sideSign;
      backArmAngle = 0.95 * sideSign;
    } else if (frameIndex === 4) {
      tool = 'sword';
      bobY = -3.8;
      leanX = 3.2 * sideSign;
      rightKneeX = cx + 6.0 * sideSign;
      rightKneeY = groundY - 12;
      rightFootX = cx + 3.5 * sideSign;
      rightFootY = groundY - 7;
      frontArmAngle = 1.35 * sideSign;
      backArmAngle = -0.85 * sideSign;
      toolAngle = 1.55 * sideSign;
    } else {
      tool = 'sword';
      const lunge = frameIndex === 1 ? 1.0 : -0.4;
      leanX = (frameIndex === 1 ? 3.8 : -1.0) * sideSign;
      bobY = frameIndex === 1 ? 1.6 : -0.8;
      leftFootX = cx - 5.2 * sideSign;
      rightFootX = cx + 6.4 * sideSign;
      rightKneeX = cx + 5.2 * sideSign;
      frontArmAngle = lunge * 1.15 * sideSign;
      backArmAngle = -0.65 * sideSign;
      toolAngle = (lunge * 1.25 + 0.35) * sideSign;
    }
  } else if (state === 'dodge') {
    bobY = 3.8;
    leanX = -4.2 * sideSign;
    leftFootX = cx - 6.5 * sideSign;
    rightFootX = cx + 2.5 * sideSign;
    leftKneeY = groundY - 4;
    rightKneeY = groundY - 4;
    frontArmAngle = -1.1 * sideSign;
    backArmAngle = -1.3 * sideSign;
  } else if (state === 'block') {
    isBlockingPose = true;
    bobY = 1.8;
    leanX = -1.8 * sideSign;
    leftFootX = cx - 5.5 * sideSign;
    rightFootX = cx + 4.8 * sideSign;
    frontArmAngle = 0.45 * sideSign;
    backArmAngle = 0.65 * sideSign;
    frontElbowBend = -0.85;
  } else if (state === 'bend_cast') {
    const formPhase = Math.sin(t * tau);
    bobY = 2.6;
    leanX = formPhase * 2.8 * sideSign;
    leftFootX = cx - 6.2 * sideSign;
    rightFootX = cx + 6.2 * sideSign;
    leftKneeX = cx - 5.8 * sideSign;
    rightKneeX = cx + 5.8 * sideSign;
    frontArmAngle = (1.45 + formPhase * 0.25) * sideSign;
    backArmAngle = (1.15 - formPhase * 0.35) * sideSign;
  }

  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 18, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, groundY, 10.5, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const hipY = groundY - 9 + bobY;
  const shoulderY = hipY - 11;
  const headY = shoulderY - 6.5;

  const backShoulderX = cx - 4 * sideSign + leanX * 0.6;
  const backHandX = backShoulderX + Math.sin(backArmAngle) * 8.8;
  const backHandY = shoulderY + 2 + Math.cos(backArmAngle) * 8.8;
  drawLimb(ctx, backShoulderX, shoulderY + 2, backHandX, backHandY, 3.6, palette.tunicDark, palette.tunic);

  drawArticulatedLimb(ctx, cx - 2.6 * sideSign + leanX * 0.2, hipY, leftKneeX, leftKneeY, leftFootX, leftFootY, 4.0, '#3b2f26', '#5c4a3c');
  drawArticulatedLimb(ctx, cx + 2.6 * sideSign + leanX * 0.2, hipY, rightKneeX, rightKneeY, rightFootX, rightFootY, 4.0, '#4a3b30', '#6d5848');

  if (isRoundhouseKick) {
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx + 2 * sideSign, hipY - 3, 13.5, facingRight ? -0.95 : Math.PI + 0.15, facingRight ? -0.15 : Math.PI + 0.95);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  const torsoGrad = ctx.createLinearGradient(cx - 8, shoulderY, cx + 8, hipY + 3);
  torsoGrad.addColorStop(0, palette.tunicLight);
  torsoGrad.addColorStop(0.55, palette.tunic);
  torsoGrad.addColorStop(1, palette.tunicDark);
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 1.1;

  ctx.beginPath();
  ctx.moveTo(cx - 5.5 + leanX * 0.8, shoulderY);
  ctx.lineTo(cx + 5.5 + leanX * 0.8, shoulderY);
  ctx.lineTo(cx + 6.8 + leanX * 0.2, hipY + 2);
  ctx.quadraticCurveTo(cx + leanX * 0.2, hipY + 4.5, cx - 6.8 + leanX * 0.2, hipY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3b281c';
  ctx.fillRect(cx - 6.2 + leanX * 0.35, hipY - 2.2, 12.4, 2.4);
  ctx.fillStyle = '#d4af37';
  ctx.fillRect(cx + 1.5 * sideSign + leanX * 0.35, hipY - 2.2, 2.2, 2.4);
  ctx.restore();

  ctx.save();
  const headX = cx + leanX;
  const skinGrad = ctx.createRadialGradient(headX - 1.8, headY - 2, 1, headX, headY, 6.2);
  skinGrad.addColorStop(0, '#f3cfb3');
  skinGrad.addColorStop(0.7, '#d9a784');
  skinGrad.addColorStop(1, '#a97454');

  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = '#2b1e16';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(headX, headY, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.hair;
  ctx.beginPath();
  if (facingBack) {
    ctx.arc(headX, headY - 0.5, 5.7, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineTo(headX + 4.5, headY + 3.5);
    ctx.lineTo(headX - 4.5, headY + 3.5);
  } else {
    ctx.arc(headX - 0.4 * sideSign, headY - 1.2, 5.5, Math.PI * 0.95, Math.PI * 2.05);
  }
  ctx.closePath();
  ctx.fill();

  if (!facingBack) {
    ctx.fillStyle = '#1f1916';
    ctx.fillRect(headX + 1.2 * sideSign, headY - 0.4, 1.3, 1.4);
    ctx.fillRect(headX + 3.4 * sideSign, headY - 0.4, 1.2, 1.3);
  }
  ctx.restore();

  const frontShoulderX = cx + 4.2 * sideSign + leanX * 0.7;
  const frontHandX = frontShoulderX + Math.sin(frontArmAngle) * 8.8;
  const frontHandY =
    isBlockingPose
      ? shoulderY - 3
      : shoulderY + 2 + Math.cos(frontArmAngle + frontElbowBend * 0.2) * 8.8;

  drawTool(ctx, tool, frontHandX, frontHandY, toolAngle, facingRight);
  drawLimb(ctx, frontShoulderX, shoulderY + 2, frontHandX, frontHandY, 3.8, palette.tunic, palette.tunicLight);

  ctx.fillStyle = '#e4b796';
  ctx.beginPath();
  ctx.arc(frontHandX, frontHandY, 2.1, 0, Math.PI * 2);
  ctx.fill();

  if (isBlockingPose) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(frontHandX + 3 * sideSign, frontHandY, 6.5, facingRight ? -1.0 : Math.PI - 1.0, facingRight ? 1.0 : Math.PI + 1.0);
    ctx.stroke();
  }
}

function drawCarriedResource(ctx, x, y, carryItem, facingRight) {
  if (!carryItem) return;
  const offset = facingRight ? 6 : -6;
  ctx.save();
  ctx.translate(x + offset, y - 14);
  if (carryItem === 'wood') {
    ctx.fillStyle = '#7a5230';
    ctx.strokeStyle = '#3b2412';
    ctx.lineWidth = 1;
    ctx.fillRect(-5, -2.5, 10, 5);
    ctx.strokeRect(-5, -2.5, 10, 5);
  } else if (carryItem === 'stone') {
    ctx.fillStyle = '#9aa3ab';
    ctx.strokeStyle = '#49525a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (carryItem === 'gold' || carryItem === 'food') {
    ctx.fillStyle = carryItem === 'gold' ? '#f2c144' : '#e0533c';
    ctx.strokeStyle = '#6e4f10';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders live Swimming Wakes, Tai-Chi Waterbending Ribbons & Tidal Whips,
 * Martial Arts Blocking Shields, Dodge Afterimages, and Sovereign God-Power Auras.
 */
export function drawIsometricRockMonolith(ctx, x, baseY, width, height, isLava = false) {
  if (height <= 1) return;
  const hw = width * 0.5;
  const topY = baseY - height;
  const bevel = hw * 0.45;

  ctx.save();
  // Left shaded face
  ctx.fillStyle = isLava ? '#451a03' : '#57534e';
  ctx.beginPath();
  ctx.moveTo(x - hw, baseY);
  ctx.lineTo(x, baseY + bevel);
  ctx.lineTo(x, topY + bevel);
  ctx.lineTo(x - hw * 0.85, topY);
  ctx.closePath();
  ctx.fill();

  // Right lit face
  ctx.fillStyle = isLava ? '#7c2d12' : '#78716c';
  ctx.beginPath();
  ctx.moveTo(x + hw, baseY);
  ctx.lineTo(x, baseY + bevel);
  ctx.lineTo(x, topY + bevel);
  ctx.lineTo(x + hw * 0.85, topY);
  ctx.closePath();
  ctx.fill();

  // Top facet
  ctx.fillStyle = isLava ? '#ea580c' : '#a8a29e';
  ctx.beginPath();
  ctx.moveTo(x, topY - bevel * 0.6);
  ctx.lineTo(x + hw * 0.85, topY);
  ctx.lineTo(x, topY + bevel);
  ctx.lineTo(x - hw * 0.85, topY);
  ctx.closePath();
  ctx.fill();

  // Rim & fissure highlight
  ctx.strokeStyle = isLava ? 'rgba(251, 146, 60, 0.9)' : 'rgba(163, 230, 53, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - hw * 0.85, topY);
  ctx.lineTo(x, topY - bevel * 0.6);
  ctx.lineTo(x + hw * 0.85, topY);
  ctx.moveTo(x, topY + bevel);
  ctx.lineTo(x, baseY + bevel);
  ctx.stroke();
  ctx.restore();
}

function drawUnitCombatAndBendingFX(ctx, unit, facingRight, scale, gameTime) {
  const f = facingRight ? 1 : -1;
  const phase = gameTime * 4.5 + (unit.id || 0) * 0.9;
  const swing = unit.swingAnim || 0;
  const kata = unit.kataTimer || 0;
  const blockAnim = unit.blockAnim || 0;
  const dodgeAnim = unit.dodgeAnim || 0;
  const inWater = isUnitInWater(unit);

  // 00. Swimming V-Wake, Foam Ripples & Air Bubbles (`inWater`)
  if (inWater && !unit.skySoar && (unit.z || 0) < 6) {
    ctx.save();
    const speed = Math.hypot(unit.vx || 0, unit.vy || 0);
    if (unit.bender === 'water' || unit.waterBendingSurf) {
      // Surfer hydro-wake spray behind wave
      for (let w = 0; w < 3; w++) {
        const wt = ((gameTime * 2.2 + w * 0.33) % 1);
        const wx = -f * (14 + wt * 22) * scale;
        ctx.strokeStyle = `rgba(186, 230, 253, ${((1 - wt) * 0.72).toFixed(3)})`;
        ctx.lineWidth = 2.0 * scale;
        ctx.beginPath();
        ctx.arc(wx, 1, (5 + wt * 8) * scale, f > 0 ? Math.PI - 0.8 : -0.8, f > 0 ? Math.PI + 0.8 : 0.8);
        ctx.stroke();
      }
    } else if (speed > 4) {
      // Swimmer V-wake trailing behind kicking feet
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-f * 10 * scale, -2);
      ctx.lineTo(-f * 26 * scale, -8 * scale);
      ctx.moveTo(-f * 10 * scale, 2);
      ctx.lineTo(-f * 26 * scale, 8 * scale);
      ctx.stroke();

      // Trailing bubbles
      for (let b = 0; b < 3; b++) {
        const bt = ((gameTime * 2.5 + b * 0.33 + (unit.id || 0) * 0.1) % 1);
        ctx.fillStyle = `rgba(224, 242, 254, ${((1 - bt) * 0.7).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(-f * (10 + bt * 18) * scale, Math.sin(gameTime * 10 + b) * 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Treading water concentric ripples
      const rr = 12 + Math.sin(gameTime * 5 + (unit.id || 0)) * 3;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, rr, rr * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 0. Active Block / Parry Deflection Shield (`unit.blockAnim > 0`)
  if (blockAnim > 0.02) {
    ctx.save();
    const shieldAlpha = Math.min(0.92, blockAnim * 2.2);
    const shieldX = 11 * f * scale;
    const shieldY = -17 * scale;

    ctx.strokeStyle =
      unit.bender === 'water'
        ? `rgba(56, 189, 248, ${shieldAlpha})`
        : unit.fightingStyle === 'phalanx'
        ? `rgba(56, 189, 248, ${shieldAlpha})`
        : `rgba(250, 204, 21, ${shieldAlpha})`;
    ctx.lineWidth = 3.4 * scale;
    ctx.beginPath();
    ctx.arc(shieldX * 0.4, shieldY, 14 * scale, f > 0 ? -1.15 : Math.PI - 1.15, f > 0 ? 1.15 : Math.PI + 1.15);
    ctx.stroke();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    for (let s = 0; s < 4; s++) {
      const sa = (f > 0 ? 0 : Math.PI) + (s - 1.5) * 0.55 + Math.sin(gameTime * 30 + s) * 0.2;
      const r1 = 10 * scale;
      const r2 = (16 + blockAnim * 12) * scale;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * r1, shieldY + Math.sin(sa) * r1);
      ctx.lineTo(Math.cos(sa) * r2, shieldY + Math.sin(sa) * r2);
      ctx.stroke();
    }
    if (unit.bender === 'earth') {
      const wallH = Math.min(1, blockAnim * 4.5) * 24 * scale;
      drawIsometricRockMonolith(ctx, f * 13 * scale, 2, 14 * scale, wallH, Boolean(unit.subElement));
    }
    ctx.restore();
  }

  // 0b. Evasive Dodge Wind-Streak Lines (`unit.dodgeAnim > 0`)
  if (dodgeAnim > 0.02) {
    ctx.save();
    ctx.strokeStyle = `rgba(226, 232, 240, ${Math.min(0.85, dodgeAnim * 1.8).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    for (let w = 0; w < 3; w++) {
      const wy = (-8 - w * 8) * scale;
      ctx.beginPath();
      ctx.moveTo(-f * (6 + w * 4) * scale, wy);
      ctx.lineTo(-f * (22 + w * 5) * scale, wy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 1. Sovereign Hero / Ring-Wraith Flowing Cape & Fellbeast Wings
  if (unit.isT101s || unit.isWraith || unit.skySoar) {
    const flap = Math.sin(gameTime * 7 + (unit.id || 0)) * 5;
    if ((unit.isWraith || unit.skySoar) && unit.mountType !== 'drake') {
      ctx.save();
      ctx.fillStyle = unit.isWraith ? 'rgba(30, 27, 75, 0.78)' : 'rgba(251, 191, 36, 0.38)';
      ctx.strokeStyle = unit.isWraith ? '#818cf8' : '#fde047';
      ctx.lineWidth = 1.3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -22 * scale);
        ctx.quadraticCurveTo(
          side * 22 * scale,
          (-38 + flap) * scale,
          side * 30 * scale,
          (-18 + flap * 1.3) * scale
        );
        ctx.quadraticCurveTo(side * 16 * scale, -14 * scale, 0, -14 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    if (unit.isT101s) {
      const capeWave = Math.sin(gameTime * 6) * 3;
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.moveTo(-4 * f * scale, -24 * scale);
      ctx.lineTo(-14 * f * scale, (-6 + capeWave) * scale);
      ctx.lineTo(-4 * f * scale, -7 * scale);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-5 * scale, -34 * scale);
      ctx.lineTo(-4 * scale, -39 * scale);
      ctx.lineTo(0, -36 * scale);
      ctx.lineTo(0, -40 * scale);
      ctx.lineTo(4 * scale, -39 * scale);
      ctx.lineTo(5 * scale, -34 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // 2. Fighting Style Weapons & Martial Arts Gear
  const style = unit.fightingStyle;
  if (style === 'kungfu') {
    const tailWave = Math.sin(gameTime * 9 + (unit.id || 0)) * 3.5;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-4 * f * scale, -29 * scale);
    ctx.quadraticCurveTo(-11 * f * scale, (-28 + tailWave) * scale, -17 * f * scale, (-24 - tailWave * 0.6) * scale);
    ctx.stroke();

    if (swing > 0.04 || kata > 0) {
      const punchExt = (10 + Math.sin(gameTime * 28) * 5) * f * scale;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.78)';
      ctx.beginPath();
      ctx.arc(punchExt, -16 * scale, 4.8 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else if (style === 'phalanx') {
    const thrust = swing > 0.05 ? Math.sin(swing * Math.PI) * 10 * f : 0;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8 * f + thrust, -16);
    ctx.lineTo(20 * f + thrust, -20);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(20 * f + thrust, -22);
    ctx.lineTo(26 * f + thrust, -20);
    ctx.lineTo(20 * f + thrust, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(5 * f, -14, 5.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'archery') {
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(6 * f, -16, 9, f > 0 ? -1.1 : Math.PI - 1.1, f > 0 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6 * f, -24);
    ctx.lineTo(6 * f, -8);
    ctx.stroke();
  } else if (style === 'juggernaut') {
    const smash = swing > 0.05 ? Math.sin(swing * Math.PI) * 1.1 : -0.35;
    ctx.save();
    ctx.translate(6 * f, -16);
    ctx.rotate(smash * f);
    ctx.strokeStyle = '#5c2d0c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -18);
    ctx.stroke();
    ctx.fillStyle = '#57534e';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-6, -23, 12, 7);
    ctx.strokeRect(-6, -23, 12, 7);
    ctx.restore();
  } else if (style === 'berserker') {
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(7 * f, -14);
    ctx.lineTo(15 * f, -21);
    ctx.moveTo(-5 * f, -13);
    ctx.lineTo(-12 * f, -19);
    ctx.stroke();
  } else if (style === 'onering' || unit.hasOneRing) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -42 * scale, 8, 3.2, Math.sin(gameTime * 3) * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Martial Kata 360-Degree Dragon Spiral
  if (kata > 0) {
    ctx.save();
    const kataSpin = gameTime * 16;
    for (let k = 0; k < 2; k++) {
      const a = kataSpin + k * Math.PI;
      ctx.strokeStyle = k === 0 ? 'rgba(251, 191, 36, 0.88)' : 'rgba(56, 189, 248, 0.82)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, -18 * scale, 22 * scale, a, a + 1.9);
      ctx.stroke();
    }
    const ringR = 14 + ((gameTime * 28) % 22);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 2, ringR, ringR * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Choreographed Elemental & Sub-Elemental Bending
  const bender = unit.bender;
  const isActivelyBending = swing > 0.04 || unit.state === 'attack' || unit.state === 'fight' || kata > 0;
  if (bender) {
    ctx.save();
    const handX = 11 * f * scale;
    const handY = -16 * scale;

     if (bender === 'fire') {
      const hasLightningMastery = Boolean(unit.subElement);
      for (let d = 0; d < 2; d++) {
        ctx.strokeStyle = d === 0 ? (hasLightningMastery ? 'rgba(56, 189, 248, 0.86)' : 'rgba(249, 115, 22, 0.88)') : 'rgba(254, 240, 138, 0.85)';
        ctx.lineWidth = (3.4 - d * 1.1) * scale;
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const t = i / 14, ang = phase * 1.6 + t * Math.PI * 2.4 + d * Math.PI;
          const rx = Math.cos(ang) * (18 - t * 5) * scale, ry = (2 - t * 32) * scale + Math.sin(ang) * 4 * scale;
          if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
      }
      const fireOrb = getCachedOrbGlow('fireOrb', '#ffffff', '#fef08a', 'rgba(220, 38, 38, 0)');
      const blueOrb = hasLightningMastery ? getCachedOrbGlow('blueOrb', '#ffffff', '#38bdf8', 'rgba(2, 132, 199, 0)') : fireOrb;
      for (let i = 0; i < 3; i++) {
        const a = phase + (i * Math.PI * 2) / 3, ox = Math.cos(a) * 18 * scale, oy = -16 * scale + Math.sin(a) * 7.5 * scale;
        const stamp = (hasLightningMastery && i === 0) ? blueOrb : fireOrb;
        if (stamp) {
          ctx.drawImage(stamp, ox - 6.5, oy - 6.5, 13, 13);
        } else {
          ctx.fillStyle = hasLightningMastery && i === 0 ? '#38bdf8' : '#fef08a';
          ctx.beginPath(); ctx.arc(ox, oy, 5.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (isActivelyBending) {
        for (let p = 0; p < 6; p++) {
          const dist = (6 + p * 6.5 + ((gameTime * 45) % 6)) * scale;
          const fx = handX + f * dist, fy = handY + Math.sin(gameTime * 20 + p) * 4.0 * scale, r = (3.8 + p * 1.5) * scale;
          ctx.fillStyle = p < 2 ? 'rgba(254, 240, 138, 0.92)' : hasLightningMastery && p >= 4 ? 'rgba(56, 189, 248, 0.78)' : 'rgba(249, 115, 22, 0.78)';
          ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (hasLightningMastery || swing > 0.06 || isActivelyBending) {
        const chiA = (gameTime * 10) % (Math.PI * 2);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)'; ctx.lineWidth = 1.6 * scale;
        ctx.beginPath(); ctx.arc(0, -16 * scale, 13 * scale, chiA, chiA + 2.2); ctx.stroke();
        for (let b = 0; b < (isActivelyBending ? 2 : 1); b++) {
          let lx = handX, ly = handY + (b - 0.5) * 3 * scale;
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = (2.8 - b * 0.7) * scale;
          ctx.beginPath(); ctx.moveTo(lx, ly);
          for (let s = 0; s < 6; s++) {
            lx += f * 7.2 * scale; ly += (Math.sin(gameTime * 52 + s * 2.7 + b * 4) - 0.15) * 6.5 * scale;
            ctx.lineTo(lx, ly);
          }
          ctx.stroke();
          ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 1.1 * scale; ctx.stroke();
        }
      }
    } else if (bender === 'water') {
      // === HIGH-END TAI-CHI WATERBENDING RIBBON & CRASHING TIDAL WHIP ===
      // Multi-layered sinuous figure-8 water stream orbiting the bender
      const reach = isActivelyBending ? 26 : 19;
      ctx.lineCap = 'round';

      // Outer deep cerulean stream
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.72)';
      ctx.lineWidth = 5.2 * scale;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const wt = (i / 20) * Math.PI * 2;
        const wx = Math.sin(wt + phase * 0.8) * reach * scale;
        const wy = -17 * scale + Math.sin(wt * 2 + phase * 1.2) * 8.5 * scale;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Inner bright cyan core + white foam crest
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)';
      ctx.lineWidth = 2.4 * scale;
      ctx.stroke();

      // Crashing Tidal Water-Whip lashing forward during attacks!
      if (isActivelyBending) {
        const whipReach = 34 * scale;
        const whipTipX = handX + f * whipReach;
        const whipTipY = handY + Math.sin(gameTime * 16) * 8 * scale;

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
        ctx.lineWidth = 4.0 * scale;
        ctx.beginPath();
        ctx.moveTo(handX, handY);
        ctx.bezierCurveTo(
          handX + f * 12 * scale,
          handY - 14 * scale,
          handX + f * 22 * scale,
          handY + 10 * scale,
          whipTipX,
          whipTipY
        );
        ctx.stroke();

        // White foam highlight + water droplets at whip tip
        ctx.strokeStyle = '#f0f9ff';
        ctx.lineWidth = 1.6 * scale;
        ctx.stroke();

        for (let d = 0; d < 3; d++) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
          ctx.beginPath();
          ctx.arc(
            whipTipX + f * (d * 4) + Math.cos(gameTime * 20 + d) * 3,
            whipTipY + Math.sin(gameTime * 20 + d) * 4,
            2.1 * scale,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }

      // Cryo-Prison Sub-Element: Faceted Floating Ice Spears
      if (unit.subElement) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.92)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.0;
        for (let i = 0; i < 4; i++) {
          const ia = -phase * 0.9 + (i * Math.PI * 2) / 4;
          const ix = Math.cos(ia) * 21 * scale;
          const iy = -18 * scale + Math.sin(ia) * 8 * scale;
          ctx.beginPath();
          ctx.moveTo(ix, iy - 6.5);
          ctx.lineTo(ix + 3.5, iy);
          ctx.lineTo(ix, iy + 6.5);
          ctx.lineTo(ix - 3.5, iy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (bender === 'earth') {
      const isLava = Boolean(unit.subElement);
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(gameTime * 4.5);
      ctx.strokeStyle = isLava ? `rgba(249, 115, 22, ${(0.28 + pulse * 0.25).toFixed(3)})` : `rgba(163, 230, 53, ${(0.25 + pulse * 0.25).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.ellipse(0, 1, (16 + pulse * 5) * scale, (7 + pulse * 2.2) * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < 3; i++) {
        const a = phase * 0.8 + (i * Math.PI * 2) / 3;
        const rx = Math.cos(a) * 18 * scale;
        const ry = -14 * scale + Math.sin(a) * 7 * scale;
        const r = 4.6 * scale;
        ctx.fillStyle = isLava ? '#7c2d12' : '#78716c';
        ctx.strokeStyle = isLava ? '#f97316' : '#44403c';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(rx, ry - r);
        ctx.lineTo(rx + r * 0.9, ry - r * 0.2);
        ctx.lineTo(rx + r * 0.65, ry + r * 0.85);
        ctx.lineTo(rx - r * 0.7, ry + r * 0.75);
        ctx.lineTo(rx - r * 0.95, ry - r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isLava ? 'rgba(251, 146, 60, 0.75)' : 'rgba(214, 211, 209, 0.55)';
        ctx.beginPath();
        ctx.moveTo(rx, ry - r);
        ctx.lineTo(rx + r * 0.9, ry - r * 0.2);
        ctx.lineTo(rx, ry + r * 0.1);
        ctx.closePath();
        ctx.fill();
      }

      if (isLava) {
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(0, 1.5, 19 * scale, 8.2 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (isActivelyBending) {
        for (let sIdx = 0; sIdx < 3; sIdx++) {
          const seq = Math.max(0, Math.min(1, Math.sin(gameTime * 10 - sIdx * 0.7) * 0.5 + 0.65));
          const px = f * (16 + sIdx * 10) * scale;
          const py = 2 + (sIdx % 2 === 0 ? 1 : -1) * 2 * scale;
          const pillarH = (10 + sIdx * 5) * seq * scale;
          drawIsometricRockMonolith(ctx, px, py, (9 + sIdx * 1.5) * scale, pillarH, isLava);
        }
      }
    } else if (bender === 'air') {
      const airSpeed = Math.hypot(unit.vx || 0, unit.vy || 0);
      const isGliding = airSpeed > 8 || Boolean(unit.subElement) || Boolean(unit.skySoar);
      for (let r = 0; r < 4; r++) {
        const ringY = (10 - r * 6.5) * scale, ringRX = (6 + r * 4.5 + Math.sin(gameTime * 7 + r) * 1.5) * scale;
        const startA = (phase * 2.2 + r * 1.35) % (Math.PI * 2);
        ctx.strokeStyle = r >= 2 ? 'rgba(125, 211, 252, 0.82)' : 'rgba(226, 232, 240, 0.65)';
        ctx.lineWidth = (1.5 + r * 0.25) * scale;
        ctx.beginPath(); ctx.ellipse(0, ringY, ringRX, ringRX * 0.42, 0, startA, startA + 4.2); ctx.stroke();
      }
      if (isGliding && unit.mountType !== 'drake') {
        const bank = Math.sin(gameTime * 6 + (unit.id || 0)) * 3.5;
        ctx.save(); ctx.translate(0, (-24 + bank * 0.3) * scale);
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4 * scale;
        ctx.beginPath(); ctx.moveTo(-22 * f * scale, 2 * scale); ctx.lineTo(18 * f * scale, -2 * scale); ctx.stroke();
        for (const side of [-1, 1]) {
          ctx.fillStyle = 'rgba(220, 38, 38, 0.86)'; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(4 * f * scale, 0);
          ctx.quadraticCurveTo(side * 16 * scale, (-16 + bank * side * 0.4) * scale, (-16 * f + side * 18) * scale, (-6 + bank * 0.5) * scale);
          ctx.lineTo(-10 * f * scale, 2 * scale); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
      if (isActivelyBending || airSpeed > 12) {
        const gustDist = (16 + ((gameTime * 55) % 24)) * f * scale;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.92)'; ctx.lineWidth = 2.5 * scale;
        ctx.beginPath(); ctx.arc(gustDist, -16 * scale, 11 * scale, f > 0 ? -0.9 : Math.PI - 0.9, f > 0 ? 0.9 : Math.PI + 0.9); ctx.stroke();
      }
      
    } else if (bender === 'avatar') {
      const ringColors = ['#f97316', '#38bdf8', '#a3e635', '#f8fafc'];
      for (let r = 0; r < 4; r++) {
        ctx.save();
        ctx.translate(0, -18 * scale);
        ctx.rotate((r * Math.PI) / 4 + Math.sin(gameTime * 1.5 + r) * 0.35);
        ctx.strokeStyle = ringColors[r];
        ctx.lineWidth = 2.0;
        const startA = (gameTime * (3.5 + r * 0.6)) % (Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(0, 0, 22 * scale, 7.5 * scale, 0, startA, startA + 4.4);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 5. Invincibility Sacred Geometry Dome
  if (unit.invincible && !unit.isShadowClone) {
    ctx.save();
    const pulse = 0.45 + Math.sin(gameTime * 6) * 0.15;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse.toFixed(3)})`;
    ctx.fillStyle = `rgba(250, 204, 21, ${(pulse * 0.18).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = gameTime * 1.5 + (i * Math.PI) / 3;
      const hx = Math.cos(a) * 19 * scale;
      const hy = -18 * scale + Math.sin(a) * 21 * scale;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 6. Lightning Speed Bio-Electric Crackles
  if (unit.lightningSpeed) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    for (let b = 0; b < 2; b++) {
      const seed = Math.floor(gameTime * 24) + b * 7 + (unit.id || 0);
      const sx = (hash2D(seed, 1) - 0.5) * 18 * scale;
      const sy = (-6 - hash2D(seed, 2) * 24) * scale;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (hash2D(seed, 3) - 0.5) * 12, sy - 6);
      ctx.lineTo(sx + (hash2D(seed, 4) - 0.5) * 12, sy - 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Tapered Multi-Layered Slash Arc
  if (swing > 0.05) {
    ctx.save();
    const swingColor =
      bender === 'fire'
        ? '#f97316'
        : bender === 'water'
        ? '#38bdf8'
        : bender === 'earth'
        ? '#a3e635'
        : bender === 'avatar'
        ? '#fde047'
        : unit.isT101s
        ? '#f43f5e'
        : '#f8fafc';

    ctx.globalAlpha = Math.min(1, swing * 1.6);
    const arcCenterY = -16 * scale;
    const startA = f > 0 ? -1.15 : Math.PI - 0.75;
    const endA = f > 0 ? 0.75 : Math.PI + 1.15;

    ctx.strokeStyle = swingColor;
    ctx.lineWidth = 5.0 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(f * 7 * scale, arcCenterY, 17 * scale, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0 * scale;
    ctx.beginPath();
    ctx.arc(f * 7 * scale, arcCenterY, 16.5 * scale, startA + 0.15, endA - 0.15);
    ctx.stroke();
    ctx.restore();
  }
}

export class VillagerSpriteBank {
  constructor({ cellWidth = 48, cellHeight = 56 } = {}) {
    this.cellWidth = cellWidth;
    this.cellHeight = cellHeight;
    this.cache = new Map();
    this.rows = [];
    this.rowIndex = new Map();
    this.maxFrames = 0;

    for (const [stateName, cfg] of Object.entries(UNIT_STATES)) {
      this.maxFrames = Math.max(this.maxFrames, cfg.frames);
      for (const dir of DIRECTIONS) {
        const key = `${stateName}:${dir}`;
        this.rowIndex.set(key, this.rows.length);
        this.rows.push({ state: stateName, dir, frames: cfg.frames });
      }
    }
  }

  getAtlas(factionColor = '#2e6fd9') {
    const key = (factionColor || '#2e6fd9').toLowerCase();
    if (this.cache.has(key)) return this.cache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = this.maxFrames * this.cellWidth;
    canvas.height = this.rows.length * this.cellHeight;
    const ctx = canvas.getContext('2d');

    const palette = {
      tunic: key,
      tunicLight: shadeHex(key, 0.16),
      tunicDark: shadeHex(key, -0.2),
      hair: '#3a281d',
    };

    for (let r = 0; r < this.rows.length; r++) {
      const { state, dir, frames } = this.rows[r];
      for (let f = 0; f < frames; f++) {
        const cx = f * this.cellWidth + this.cellWidth * 0.5;
        const groundY = (r + 1) * this.cellHeight - 8;
        renderVillagerFrame(ctx, cx, groundY, {
          state,
          frameIndex: f,
          frameCount: frames,
          dir,
          palette,
        });
      }
    }
    this.cache.set(key, canvas);
    return canvas;
  }

  static vectorToDirection(vx, vy, fallback = 'SE') {
    if (Math.abs(vx || 0) < 0.05 && Math.abs(vy || 0) < 0.05) return fallback;
    if (vy >= 0) return vx >= 0 ? 'SE' : 'SW';
    return vx >= 0 ? 'NE' : 'NW';
  }

  drawPrehistoricMount(ctx, unit, facingRight, scale, gameTime) {
    const f = facingRight ? 1 : -1;
    const walkSpeed = Math.hypot(unit.vx || 0, unit.vy || 0) > 2 ? 9.5 : 2.2;
    const phase = gameTime * walkSpeed + (unit.id || 0);
    const stride = Math.sin(phase) * (walkSpeed > 4 ? 5.5 : 1.0);
    const bob = Math.abs(Math.cos(phase)) * (walkSpeed > 4 ? 2.2 : 0.6);
    const mType = unit.mountType;

    // Prefer Blender HD-2D animated mount spritesheet (Warhorse & Crimson Sky-Drake) when baked
    const bMount = blenderAssets.getMountSheet(mType);
    if (bMount) {
      const dir = VillagerSpriteBank.vectorToDirection(unit.vx, unit.vy, unit._lastIsoDir || 'SE');
      const dIdx = Math.max(0, bMount.directions.indexOf(dir));
      const fIdx = Math.floor(gameTime * bMount.fps + (unit.id || 0)) % Math.max(1, bMount.frames);
      const dw = bMount.drawWidth * scale;
      const dh = bMount.drawHeight * scale;
      ctx.save();
      ctx.drawImage(
        bMount.image,
        fIdx * bMount.cellWidth,
        dIdx * bMount.cellHeight,
        bMount.cellWidth,
        bMount.cellHeight,
        -dw * 0.5,
        -dh * 0.72,
        dw,
        dh
      );
      ctx.restore();
      return (mType === 'drake' ? -18 : -16) * scale - bob;
    }

    ctx.save();
    if (mType === 'warhorse') {
      ctx.fillStyle = 'rgba(10, 14, 18, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 19 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      drawLimb(ctx, -10 * f * scale, (-11 - bob) * scale, (-11 * f - stride) * scale, 2, 3.6 * scale, '#3e2723', '#5d4037');
      drawLimb(ctx, 10 * f * scale, (-11 - bob) * scale, (11 * f + stride) * scale, 2, 3.6 * scale, '#4e342e', '#6d4c41');
      ctx.fillStyle = '#4e342e';
      ctx.strokeStyle = '#1b0f0d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, (-13 - bob) * scale, 16 * scale, 8.2 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Steel caparison & neck
      ctx.fillStyle = unit.isT101s ? '#991b1b' : '#1d4ed8';
      ctx.fillRect(-9 * scale, (-20 - bob) * scale, 18 * scale, 9 * scale);
      ctx.fillStyle = '#5d4037';
      ctx.beginPath();
      ctx.arc(14 * f * scale, (-22 - bob) * scale, 5.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return -16 * scale - bob;
    }
    if (mType === 'mammoth') {
      ctx.fillStyle = 'rgba(10, 14, 18, 0.38)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 24 * scale, 10 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const legPairs = [
        [-11 * f, -3, stride * 0.7, '#3e2723'],
        [9 * f, -3, -stride * 0.7, '#3e2723'],
        [-9 * f, 2, -stride, '#4e342e'],
        [11 * f, 2, stride, '#4e342e'],
      ];
      for (const [lx, ly, lStride, col] of legPairs) {
        drawLimb(ctx, lx * scale, (ly - 14 - bob) * scale, (lx + lStride) * scale, ly * scale, 6.2 * scale, col, '#6d4c41');
      }

      const bodyGrad = ctx.createLinearGradient(0, -32 * scale, 0, -4 * scale);
      bodyGrad.addColorStop(0, '#795548');
      bodyGrad.addColorStop(0.6, '#4e342e');
      bodyGrad.addColorStop(1, '#271815');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#1b0f0d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, (-16 - bob) * scale, 21 * scale, 13.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = unit.isT101s ? '#991b1b' : '#1e3a8a';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-9 * scale, (-27 - bob) * scale, 18 * scale, 11 * scale);
      ctx.strokeRect(-9 * scale, (-27 - bob) * scale, 18 * scale, 11 * scale);

      const headX = 18 * f * scale;
      const headY = (-20 - bob) * scale;
      ctx.fillStyle = '#5d4037';
      ctx.beginPath();
      ctx.arc(headX, headY, 9.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const trunkSwing = Math.sin(gameTime * 3.5 + (unit.id || 0)) * 4 * f;
      ctx.strokeStyle = '#4e342e';
      ctx.lineWidth = 4.5 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX + 5 * f * scale, headY);
      ctx.quadraticCurveTo(
        headX + (14 + trunkSwing) * f * scale,
        headY + 12 * scale,
        headX + (9 + trunkSwing) * f * scale,
        headY + 16 * scale
      );
      ctx.stroke();

      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 3.0 * scale;
      ctx.beginPath();
      ctx.moveTo(headX + 3 * f * scale, headY + 4 * scale);
      ctx.quadraticCurveTo(headX + 18 * f * scale, headY + 9 * scale, headX + 23 * f * scale, headY - 4 * scale);
      ctx.stroke();

      ctx.restore();
      return -20 * scale - bob;
    }

    if (mType === 'sabre') {
      ctx.fillStyle = 'rgba(10, 14, 18, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 19 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      drawLimb(ctx, -11 * f * scale, (-10 - bob) * scale, (-13 * f - stride) * scale, 2, 4.0 * scale, '#b45309', '#f59e0b');
      drawLimb(ctx, 10 * f * scale, (-10 - bob) * scale, (12 * f + stride) * scale, 2, 4.0 * scale, '#d97706', '#fbbf24');

      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2.8 * scale;
      ctx.beginPath();
      ctx.moveTo(-14 * f * scale, (-12 - bob) * scale);
      ctx.quadraticCurveTo(-24 * f * scale, (-18 + Math.sin(gameTime * 8) * 5) * scale, -27 * f * scale, (-14 - bob) * scale);
      ctx.stroke();

      const catGrad = ctx.createLinearGradient(-15 * scale, -20 * scale, 15 * scale, -4 * scale);
      catGrad.addColorStop(0, '#fbbf24');
      catGrad.addColorStop(0.6, '#d97706');
      catGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = catGrad;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, (-11 - bob) * scale, 16 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.4;
      for (let st = -6; st <= 4; st += 5) {
        ctx.beginPath();
        ctx.moveTo(st * scale, (-17 - bob) * scale);
        ctx.lineTo((st - 1.5) * scale, (-9 - bob) * scale);
        ctx.stroke();
      }

      const hx = 15 * f * scale;
      const hy = (-15 - bob) * scale;
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(hx, hy, 6.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(hx + 3 * f * scale, hy + 2 * scale);
      ctx.lineTo(hx + 4.5 * f * scale, hy + 10 * scale);
      ctx.lineTo(hx + 6 * f * scale, hy + 2 * scale);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      return -13 * scale - bob;
    }

    const flap = Math.sin(gameTime * 9.5 + (unit.id || 0)) * 12;
    ctx.fillStyle = 'rgba(136, 19, 55, 0.82)';
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-2 * f * scale, -16 * scale);
    ctx.quadraticCurveTo(-18 * f * scale, (-38 + flap) * scale, -28 * f * scale, (-20 + flap) * scale);
    ctx.lineTo(-6 * f * scale, -10 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 4.2 * scale;
    ctx.beginPath();
    ctx.moveTo(-14 * f * scale, -11 * scale);
    ctx.quadraticCurveTo(-28 * f * scale, (-6 + Math.sin(gameTime * 6) * 5) * scale, -36 * f * scale, -14 * scale);
    ctx.stroke();

    const drakeGrad = ctx.createLinearGradient(-16 * scale, -20 * scale, 16 * scale, -4 * scale);
    drakeGrad.addColorStop(0, '#f43f5e');
    drakeGrad.addColorStop(0.5, '#be123c');
    drakeGrad.addColorStop(1, '#4c0519');
    ctx.fillStyle = drakeGrad;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -12 * scale, 17 * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const dhx = 18 * f * scale;
    const dhy = -20 * scale;
    drawLimb(ctx, 11 * f * scale, -14 * scale, dhx, dhy, 6 * scale, '#9f1239', '#f43f5e');
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.ellipse(dhx + 3 * f * scale, dhy, 7 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(dhx, dhy - 2 * scale);
    ctx.lineTo(dhx - 8 * f * scale, dhy - 8 * scale);
    ctx.stroke();

    ctx.fillStyle = 'rgba(190, 18, 60, 0.85)';
    ctx.strokeStyle = '#fecdd3';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2 * f * scale, -14 * scale);
    ctx.quadraticCurveTo(14 * f * scale, (-36 + flap) * scale, -18 * f * scale, (-28 + flap) * scale);
    ctx.lineTo(-6 * f * scale, -10 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return -15 * scale;
  }

  drawWorldBoss(ctx, boss, dx, sy, invTilt = 1, gameTime = 0) {
    const name = boss.name || 'World Boss';
    const f = (boss.vx || 0) < -0.05 ? -1 : boss.facing || -1;
    const phase = gameTime * 3.2 + (boss.id || 0);
    const bob = Math.sin(phase) * 3.0;
    const swing = (boss.swingAnim || 0) > 0.05 ? Math.sin(boss.swingAnim * Math.PI) * 10 * f : 0;

    ctx.save();
    ctx.translate(dx, sy);
    ctx.scale(1, invTilt);

    const auraR = 42 + Math.sin(gameTime * 4) * 4;
    const auraGrad = ctx.createRadialGradient(0, 2, auraR * 0.2, 0, 2, auraR);
    auraGrad.addColorStop(0, 'rgba(244, 63, 94, 0.32)');
    auraGrad.addColorStop(0.7, 'rgba(245, 158, 11, 0.18)');
    auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, auraR, auraR * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    const bBoss = blenderAssets.getBossSheet(name);
    if (bBoss) {
      const bDir = VillagerSpriteBank.vectorToDirection(boss.vx, boss.vy, f > 0 ? 'SE' : 'SW');
      const dIdx = Math.max(0, bBoss.directions.indexOf(bDir));
      const bFrame = Math.floor(gameTime * bBoss.fps + (boss.id || 0)) % bBoss.frames;
      ctx.save();
      ctx.translate(swing * 0.45, bob * 0.85);
      ctx.drawImage(
        bBoss.image,
        bFrame * bBoss.cellWidth,
        dIdx * bBoss.cellHeight,
        bBoss.cellWidth,
        bBoss.cellHeight,
        Math.round(-bBoss.drawWidth * 0.5),
        Math.round(-bBoss.drawHeight + 16),
        bBoss.drawWidth,
        bBoss.drawHeight
      );
      ctx.restore();
    } else if (name.includes('Mammoth')) {
      this.drawPrehistoricMount(ctx, { ...boss, mountType: 'mammoth', isT101s: true }, f > 0, 1.85, gameTime);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(28 * f, -32);
      ctx.quadraticCurveTo(54 * f, -22, 62 * f, -44);
      ctx.stroke();
    } else if (name.includes('Magma') || name.includes('Behemoth')) {
      const stride = Math.sin(phase) * 7;
      drawLimb(ctx, -14 * f, -18 + bob, -16 * f + stride, 4, 11, '#292524', '#ea580c');
      drawLimb(ctx, 14 * f, -18 + bob, 16 * f - stride, 4, 11, '#1c1917', '#f97316');

      const bodyGrad = ctx.createLinearGradient(-28, -64 + bob, 28, -14 + bob);
      bodyGrad.addColorStop(0, '#44403c');
      bodyGrad.addColorStop(0.5, '#1c1917');
      bodyGrad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-26, -54 + bob);
      ctx.lineTo(0, -64 + bob);
      ctx.lineTo(26, -54 + bob);
      ctx.lineTo(20, -16 + bob);
      ctx.lineTo(-20, -16 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -56 + bob);
      ctx.lineTo(-8, -38 + bob);
      ctx.lineTo(6, -28 + bob);
      ctx.moveTo(0, -44 + bob);
      ctx.lineTo(12, -34 + bob);
      ctx.stroke();

      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(4 * f, -66 + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(6 * f, -68 + bob, 4, 3);

      drawLimb(ctx, 22 * f, -48 + bob, 34 * f + swing, -24 + bob, 10, '#292524', '#f97316');
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(34 * f + swing, -22 + bob, 7.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (name.includes('Leviathan')) {
      for (let w = 0; w < 3; w++) {
        const wr = 18 + w * 12 + Math.sin(gameTime * 4 + w) * 3;
        ctx.strokeStyle = w === 0 ? '#e0f2fe' : '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 2, wr, wr * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let seg = 6; seg >= 0; seg--) {
        const t = seg / 6;
        const sx = Math.sin(phase + seg * 0.75) * 22 * (1 - t * 0.3) - seg * 4 * f;
        const sySeg = -10 - seg * 8.5 + Math.cos(phase + seg * 0.6) * 3;
        const rad = 13 - seg * 0.9;

        const segGrad = ctx.createRadialGradient(sx - 3, sySeg - 3, 1, sx, sySeg, rad);
        segGrad.addColorStop(0, '#67e8f9');
        segGrad.addColorStop(0.55, '#0284c7');
        segGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = segGrad;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sySeg, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const hx = Math.sin(phase) * 18 + 8 * f + swing;
      const hy = -64 + bob;
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(hx + 5 * f, hy - 2, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const hoverY = -28 + bob * 1.6;
      const wingFlap = Math.sin(gameTime * 8.5) * 22;

      for (const side of [-1, 1]) {
        const wingGrad = ctx.createLinearGradient(0, hoverY, side * 48, hoverY - 24 + wingFlap);
        wingGrad.addColorStop(0, '#f59e0b');
        wingGrad.addColorStop(0.6, '#fde047');
        wingGrad.addColorStop(1, '#38bdf8');
        ctx.fillStyle = wingGrad;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, hoverY);
        ctx.quadraticCurveTo(side * 28, hoverY - 32 + wingFlap, side * 48, hoverY - 12 + wingFlap);
        ctx.quadraticCurveTo(side * 24, hoverY + 8, 0, hoverY + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, hoverY, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(8 * f, hoverY - 12);
      ctx.lineTo(20 * f, hoverY - 8);
      ctx.lineTo(8 * f, hoverY - 4);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-28, hoverY - 8 + wingFlap * 0.5);
      ctx.lineTo(0, hoverY + 18);
      ctx.lineTo(28, hoverY - 8 + wingFlap * 0.5);
      ctx.stroke();
    }

    const hpRatio = Math.max(0, Math.min(1, (boss.hp ?? 1650) / (boss.maxHp || 1650)));
    const barW = 68;
    const barY = -84;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-barW * 0.5, barY, barW, 7);
    ctx.strokeRect(-barW * 0.5, barY, barW, 7);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-barW * 0.5 + 1, barY + 1, Math.round((barW - 2) * hpRatio), 5);

    ctx.font = 'bold 10.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`${name} (${Math.ceil(boss.hp || 0)} HP)`, 0, barY - 4);

    ctx.restore();
  }

  drawGameUnit(ctx, unit, dx, sy, invTilt = 1, isEnemy = false, gameTime = 0, showBadges = true, lightingMode = 0) {
    if (unit.isBoss) {
      this.drawWorldBoss(ctx, unit, dx, sy, invTilt, gameTime);
      return;
    }
    const factionColor = unit.isWraith
      ? '#312e81'
      : unit.isShadowClone
      ? '#7c3aed'
      : isEnemy
      ? '#c93b2b'
      : unit.hasOneRing
      ? '#d97706'
      : unit.color || unit.tribeColor || '#2e6fd9';

    const animState = mapUnitStateToAnim(unit);
    const dir = VillagerSpriteBank.vectorToDirection(unit.vx, unit.vy, unit._lastIsoDir || 'SE');
    unit._lastIsoDir = dir;
    const facingRight = dir === 'SE' || dir === 'NE';

    // Per-action stateTime reset on transitions + paused during hit-stop freeze
    const prevTime = typeof unit._lastAnimGameTime === 'number' ? unit._lastAnimGameTime : gameTime;
    const frameDt = Math.max(0, Math.min(0.1, gameTime - prevTime));
    unit._lastAnimGameTime = gameTime;
    if (unit._animState !== animState) {
      unit._animState = animState;
      unit._stateTime = 0;
    } else if (!((unit._hitStopTimer || 0) > 0)) {
      unit._stateTime = (unit._stateTime || 0) + frameDt;
    }

    // Spring-back squash & stretch (landing squash / jump stretch)
    const targetSqX = (unit.vz || 0) > 65 ? 0.86 : 1.0;
    const targetSqY = (unit.vz || 0) > 65 ? 1.16 : 1.0;
    unit._squashX = (unit._squashX ?? 1.0) + (targetSqX - (unit._squashX ?? 1.0)) * Math.min(1, frameDt * 12);
    unit._squashY = (unit._squashY ?? 1.0) + (targetSqY - (unit._squashY ?? 1.0)) * Math.min(1, frameDt * 12);

    const isHitStopped = (unit._hitStopTimer || 0) > 0;
    const jitterX = isHitStopped ? (Math.sin(gameTime * 160 + (unit.id || 0)) * 1.6) : 0;

    const animTime = (animState === 'idle' || animState === 'walk')
      ? ((unit._stateTime || 0) + (unit.id || 0) * 0.17)
      : (unit._stateTime || 0);
    const baseScale = (unit.hasOneRing ? 1.28 : unit.isWraith ? 1.22 : 1.0) * (unit.childScale || 1.0);
    const cfg = UNIT_STATES[animState] || UNIT_STATES.idle;
    const rawFrame = Math.floor(animTime * cfg.fps);

    // Prefer archetype-specific Blender combat rig (Hero t101s, Archer, Fire/Mystic Bender) when baked
    const archStateMap = {
      chop: 'attack',
      build: 'attack',
      earth_stomp: 'bend_cast',
      fire_kata: 'bend_cast',
      fire_jet: 'walk',
      air_levitate: 'idle',
      air_flight: 'walk',
      water_surf: 'walk',
      swim: 'walk',
    };
    const archAtlas = blenderAssets.getArchetypeAtlas(unit, factionColor);
    const archState = archStateMap[animState] || animState;
    const archRowInfo = archAtlas ? archAtlas.rowIndex.get(`${archState}:${dir}`) : undefined;

    const bAtlas = archRowInfo ? archAtlas : blenderAssets.getUnitAtlas(factionColor);
    const bRow = archRowInfo ? archRowInfo.idx : (bAtlas ? bAtlas.rowIndex.get(`${animState}:${dir}`) : undefined);
    const useBlenderUnit = Boolean(bAtlas && typeof bRow === 'number');
    const effFrames = archRowInfo ? archRowInfo.frames : cfg.frames;
    const frameIndex = (animState === 'attack' || animState === 'dodge' || animState === 'earth_stomp')
      ? Math.min(effFrames - 1, rawFrame)
      : (rawFrame % effFrames);
    const row = useBlenderUnit ? bRow : (this.rowIndex.get(`${animState}:${dir}`) ?? 0);
    const atlas = useBlenderUnit ? bAtlas.canvas : this.getAtlas(factionColor);
    const srcCellW = useBlenderUnit ? bAtlas.cellWidth : this.cellWidth;
    const srcCellH = useBlenderUnit ? bAtlas.cellHeight : this.cellHeight;
    const footOffY = useBlenderUnit ? bAtlas.footOffsetY : 8;

    const physZ = Math.max(0, unit.z || 0);
    const hoverOffset =
      -physZ +
      (unit.skySoar || unit.isWraith || unit.mountType === 'drake' || unit.bender === 'air'
        ? -18 + Math.sin(gameTime * 4 + (unit.id || 0)) * 4
        : (unit.kataTimer || 0) > 0
        ? -Math.abs(Math.sin(gameTime * 10)) * 16
        : 0);

    ctx.save();
    ctx.translate(dx + jitterX, sy);
    ctx.scale(1, invTilt);

    if (unit.isShadowClone) {
      ctx.globalAlpha = 0.68 + Math.sin(gameTime * 12 + (unit.id || 0)) * 0.15;
    }

    // Subtle water reflection & Kelvin V-wake ripples beneath swimming / surfing units
    if (unit._inRiverWater || unit.inWater) {
      const swimSpd = Math.hypot(unit.vx || 0, unit.vy || 0);
      if (swimSpd > 8) {
        const heading = Math.atan2(unit.vy || 0, unit.vx || 1);
        const wakeLen = Math.min(26, 10 + swimSpd * 0.14) * baseScale;
        ctx.save();
        ctx.rotate(heading);
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.52)';
        ctx.lineWidth = 1.4;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(4 * baseScale, 0);
          ctx.lineTo(-wakeLen, side * wakeLen * 0.36);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 0.20;
      ctx.scale(1, -0.42);
      ctx.fillStyle = factionColor;
      ctx.beginPath();
      ctx.ellipse(0, -14 * baseScale, 7.5 * baseScale, 11 * baseScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sun-angle stretched ground shadow synchronized with lightingMode (0=Noon, 1=Sunset, 2=Night, 3=Blood Moon)
    let sunShiftX = Math.cos(gameTime * 0.08) * 3.5 * baseScale;
    let shadowStretchX = 1.0;
    let shadowAlphaBase = 0.28;
    if (lightingMode === 1) {
      sunShiftX = -7.5 * baseScale;
      shadowStretchX = 1.48;
      shadowAlphaBase = 0.34;
    } else if (lightingMode === 2 || lightingMode === 3) {
      sunShiftX = 5.5 * baseScale;
      shadowStretchX = 1.28;
      shadowAlphaBase = 0.24;
    }
    const shadowShrink = Math.max(0.32, 1 - Math.abs(Math.min(0, hoverOffset)) / 95);
    ctx.fillStyle = `rgba(10, 14, 18, ${(shadowAlphaBase * shadowShrink).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(sunShiftX, 2.5, 11.5 * baseScale * shadowShrink * shadowStretchX, 4.8 * baseScale * shadowShrink, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, hoverOffset);

    // BPM-driven idle breathing + slope/acceleration lean + 3-phase attack windup/recoil
    const bpm = Math.max(48, Math.min(180, unit.heartRate || 72));
    const breathPhase = Math.sin(gameTime * (bpm / 60) * Math.PI * 2 + (unit.id || 0) * 0.7);
    const breathAmp = animState === 'idle' ? 0.034 : 0.015;
    const breathX = 1 - breathPhase * breathAmp * 0.45;
    const breathY = 1 + breathPhase * breathAmp;

    const baseLean = typeof unit._accelLean === 'number'
      ? unit._accelLean
      : Math.max(-0.12, Math.min(0.12, ((unit.vx || 0) / 360)));
    const fSign = facingRight ? 1 : -1;
    const windupLean = (unit._attackWindup || 0) > 0 ? -(unit._attackWindup / 0.14) * 0.22 * fSign : 0;
    const followLean = (unit.swingAnim || 0) > 0.22 && !windupLean ? 0.14 * fSign : 0;
    const totalLean = Math.max(-0.32, Math.min(0.32, baseLean + windupLean + followLean));
    const tumbleRot = (unit.z || 0) > 2 ? (unit._tumbleAngle || 0) : (unit._tumbleAngle || 0) * 0.25;
    ctx.rotate(totalLean + tumbleRot);
    ctx.scale(unit._squashX * breathX, unit._squashY * breathY);

    // Verlet flowing cloak / archer scarf ribbon behind Ring-bearer, Elemental Benders & Archers
    if ((unit.hasOneRing || unit.bender || unit.fightingStyle === 'archery' || unit.isArcher) && Array.isArray(unit._cloakNodes) && unit._cloakNodes.length >= 3) {
      const isScarfOnly = !unit.hasOneRing && !unit.bender;
      const cloakColor = unit.hasOneRing
        ? 'rgba(185, 28, 28, 0.85)'
        : unit.bender === 'fire'
        ? 'rgba(234, 88, 12, 0.78)'
        : unit.bender === 'water'
        ? 'rgba(14, 116, 144, 0.78)'
        : unit.bender === 'earth'
        ? 'rgba(77, 124, 15, 0.78)'
        : isScarfOnly
        ? 'rgba(22, 101, 52, 0.82)'
        : 'rgba(148, 163, 184, 0.75)';
      ctx.save();
      ctx.fillStyle = cloakColor;
      ctx.strokeStyle = unit.hasOneRing ? '#facc15' : 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1.1;
      const nodes = unit._cloakNodes;
      const widthScale = isScarfOnly ? 0.55 : 1.0;
      ctx.beginPath();
      ctx.moveTo(-4 * widthScale * baseScale, -22 * baseScale);
      for (let ci = 1; ci < nodes.length; ci++) {
        const cx = wrapDX(unit.x, nodes[ci].x) * 0.9;
        const cy = -22 * baseScale + (nodes[ci].y - unit.y) * 0.65 + ci * 5.2 * baseScale;
        ctx.lineTo(cx - (3 + ci * 1.1) * widthScale * baseScale, cy);
      }
      for (let ci = nodes.length - 1; ci >= 1; ci--) {
        const cx = wrapDX(unit.x, nodes[ci].x) * 0.9;
        const cy = -22 * baseScale + (nodes[ci].y - unit.y) * 0.65 + ci * 5.2 * baseScale;
        ctx.lineTo(cx + (3 + ci * 1.1) * widthScale * baseScale, cy);
      }
      ctx.lineTo(4 * widthScale * baseScale, -22 * baseScale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (unit.mountType) {
      const saddleOffsetY = this.drawPrehistoricMount(ctx, unit, facingRight, baseScale, gameTime);
      ctx.translate(0, saddleOffsetY);
    }

    const dw = (useBlenderUnit ? bAtlas.drawWidth : this.cellWidth) * baseScale;
    const dh = (useBlenderUnit ? bAtlas.drawHeight : this.cellHeight) * baseScale;

    if ((unit.dodgeAnim || 0) > 0.04) {
      const f = facingRight ? 1 : -1;
      for (let g = 2; g >= 1; g--) {
        ctx.save();
        ctx.globalAlpha = 0.22 * (3 - g);
        ctx.drawImage(
          atlas,
          frameIndex * srcCellW,
          row * srcCellH,
          srcCellW,
          srcCellH,
          Math.round(-dw * 0.5 - f * g * 11 * baseScale),
          Math.round(-dh + footOffY * baseScale),
          dw,
          dh
        );
        ctx.restore();
      }
    }

    if (unit.hasOneRing) {
      ctx.save();
      ctx.strokeStyle = isEnemy ? 'rgba(244, 63, 94, 0.92)' : 'rgba(251, 191, 36, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 1, 16, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (unit.controlledByRing) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 1, 14, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const isTumblingAir = Boolean(unit._isThrownProjectile) || ((unit.z || 0) > 10 && Math.hypot(unit.kx || 0, unit.ky || 0) > 65);
    const isLimping = (unit._legCrippleTimer || 0) > 0 && Math.hypot(unit.vx || 0, unit.vy || 0) > 2;
    const hasBodyRot = (unit.kataTimer || 0) > 0 || (unit._knockdownTimer || 0) > 0 || (unit._rollRecoveryTimer || 0) > 0 || isTumblingAir || isLimping;
    if (hasBodyRot) {
      ctx.save();
      const signF = facingRight ? 1 : -1;
      let bodyAngle = 0;
      if ((unit._knockdownTimer || 0) > 0) {
        bodyAngle = -signF * Math.PI * 0.46;
        ctx.translate(0, -dh * 0.18);
      } else if ((unit._rollRecoveryTimer || 0) > 0) {
        bodyAngle = (unit._rollRecoveryTimer / 0.75) * Math.PI * 2 * signF;
        ctx.translate(0, -dh * 0.42);
      } else if (isTumblingAir) {
        bodyAngle = (gameTime * 16 + (unit.id || 0)) * signF;
        ctx.translate(0, -dh * 0.45);
      } else if (isLimping) {
        const stepPhase = Math.sin(gameTime * 8.5 + (unit.id || 0));
        bodyAngle = stepPhase > 0 ? 0.22 * signF : -0.06 * signF;
        const limpDrop = stepPhase > 0 ? 4.2 * baseScale : 0;
        ctx.translate(0, -dh * 0.35 + limpDrop);
      } else {
        bodyAngle = gameTime * 14 * signF;
        ctx.translate(0, -dh * 0.45);
      }
      ctx.rotate(bodyAngle);
      ctx.drawImage(
        atlas,
        frameIndex * srcCellW,
        row * srcCellH,
        srcCellW,
        srcCellH,
        Math.round(-dw * 0.5),
        Math.round(-dh * 0.55 + footOffY * baseScale),
        dw,
        dh
      );
      ctx.restore();
    } else {
      ctx.drawImage(
        atlas,
        frameIndex * srcCellW,
        row * srcCellH,
        srcCellW,
        srcCellH,
        Math.round(-dw * 0.5),
        Math.round(-dh + footOffY * baseScale),
        dw,
        dh
      );
    }

    if ((unit.carryAmount || 0) > 0 && unit.gatherType) {
      drawCarriedResource(ctx, 0, 0, unit.gatherType, facingRight);
    }

    drawUnitCombatAndBendingFX(ctx, unit, facingRight, baseScale, gameTime);

    // Wet dripping droplets for ~3.2s after wading out of the river
    if ((unit._wetTimer || 0) > 0 && !unit._inRiverWater && !unit.inWater) {
      const wetAlpha = Math.min(0.82, (unit._wetTimer || 0) / 1.5);
      ctx.save();
      ctx.fillStyle = `rgba(125, 211, 252, ${wetAlpha.toFixed(3)})`;
      for (let dIdx = 0; dIdx < 3; dIdx++) {
        const dropCycle = ((gameTime * 2.8 + (unit.id || 0) * 0.37 + dIdx * 0.33) % 1);
        const dropX = (dIdx - 1) * 5.2 * baseScale;
        const dropY = (-24 + dropCycle * 26) * baseScale;
        ctx.beginPath();
        ctx.arc(dropX, dropY, 1.45 * baseScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (unit.hp < unit.maxHp || unit.hasOneRing) {
      const hpRatio = Math.max(0, Math.min(1, (unit.hp || 1) / (unit.maxHp || 1)));
      const bw = unit.hasOneRing ? 30 : 24;
      const by = -dh + 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-bw * 0.5, by, bw, 4.5);
      ctx.fillStyle = isEnemy ? '#ef4444' : unit.hasOneRing ? '#fbbf24' : '#22c55e';
      ctx.fillRect(-bw * 0.5 + 0.5, by + 0.5, (bw - 1) * hpRatio, 3.5);
    }

    if (isHitStopped) {
      ctx.save();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -18 * baseScale, 15 * baseScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (showBadges && (unit.hasOneRing || unit.isWraith) && unit.name) {
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = unit.isWraith ? '#c7d2fe' : '#fde68a';
      ctx.fillText(`${unit.hasOneRing ? '💍 ' : ''}${unit.name}`, 0, -dh - 6);
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 2. 2.5D RIGID-BODY, MARTIAL REFLEXES & ENVIRONMENTAL PHYSICS ENGINE
 * ========================================================================== */

