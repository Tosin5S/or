import { WORLD_W, RIVER_Y, wrapX, wrapDX } from './constants.js';
import { blenderAssets } from './blender_assets.js';

const BUILDING_SPECS = {
  town_hall: { halfW: 44, halfH: 22, wallH: 36, roofH: 22, chimney: true, banner: true, isStone: true },
  citadel: { halfW: 44, halfH: 22, wallH: 36, roofH: 22, chimney: true, banner: true, isStone: true },
  house: { halfW: 26, halfH: 13, wallH: 20, roofH: 17, chimney: true, banner: false, isStone: false },
  hut: { halfW: 26, halfH: 13, wallH: 20, roofH: 17, chimney: false, banner: false, isStone: false },
  barracks: { halfW: 36, halfH: 18, wallH: 25, roofH: 16, chimney: false, banner: true, isStone: true },
  archery_range: { halfW: 34, halfH: 17, wallH: 22, roofH: 15, chimney: false, banner: true, isStone: false },
  stable: { halfW: 36, halfH: 18, wallH: 22, roofH: 16, chimney: false, banner: true, isStone: false },
  siege_workshop: { halfW: 38, halfH: 19, wallH: 26, roofH: 15, chimney: true, banner: true, isStone: true },
  forge: { halfW: 32, halfH: 16, wallH: 24, roofH: 14, chimney: true, banner: true, isStone: true },
  lumber_camp: { halfW: 32, halfH: 16, wallH: 20, roofH: 15, chimney: false, banner: true, isStone: false },
  sawmill: { halfW: 32, halfH: 16, wallH: 20, roofH: 15, chimney: false, banner: true, isStone: false },
  mining_camp: { halfW: 32, halfH: 16, wallH: 21, roofH: 14, chimney: true, banner: false, isStone: true },
  tower: { halfW: 20, halfH: 10, wallH: 42, roofH: 16, chimney: false, banner: true, isStone: true },
  farm: { halfW: 34, halfH: 17, wallH: 6, roofH: 4, chimney: false, banner: false, isStone: false },
  town_center: { halfW: 44, halfH: 22, wallH: 36, roofH: 22, chimney: true, banner: true, isStone: true },
  quarry: { halfW: 32, halfH: 16, wallH: 21, roofH: 14, chimney: true, banner: false, isStone: true },
  kitchen: { halfW: 28, halfH: 14, wallH: 20, roofH: 16, chimney: true, banner: false, isStone: false },
  shrine: { halfW: 30, halfH: 15, wallH: 28, roofH: 22, chimney: false, banner: true, isStone: true },
  wonder: { halfW: 46, halfH: 23, wallH: 40, roofH: 26, chimney: false, banner: true, isStone: true },
  stables: { halfW: 36, halfH: 18, wallH: 22, roofH: 16, chimney: false, banner: true, isStone: false },
  market: { halfW: 34, halfH: 17, wallH: 20, roofH: 16, chimney: false, banner: true, isStone: false },
  shipyard: { halfW: 36, halfH: 18, wallH: 20, roofH: 15, chimney: false, banner: true, isStone: false },
  gatehouse: { halfW: 34, halfH: 17, wallH: 28, roofH: 14, chimney: false, banner: true, isStone: true },
  wall: { halfW: 22, halfH: 11, wallH: 24, roofH: 4, chimney: false, banner: false, isStone: true },
};

function traceIsoDiamond(ctx, cx, cy, halfW, halfH) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
}

function drawIsoBox(ctx, cx, baseY, halfW, halfH, height, colors) {
  ctx.fillStyle = colors.left;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, baseY);
  ctx.lineTo(cx, baseY + halfH);
  ctx.lineTo(cx, baseY + halfH - height);
  ctx.lineTo(cx - halfW, baseY - height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = colors.outline || 'rgba(20, 16, 12, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = colors.right;
  ctx.beginPath();
  ctx.moveTo(cx, baseY + halfH);
  ctx.lineTo(cx + halfW, baseY);
  ctx.lineTo(cx + halfW, baseY - height);
  ctx.lineTo(cx, baseY + halfH - height);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (colors.top) {
    ctx.fillStyle = colors.top;
    traceIsoDiamond(ctx, cx, baseY - height, halfW, halfH);
    ctx.fill();
    ctx.stroke();
  }
}

function drawIsoRoof(ctx, cx, wallTopY, halfW, halfH, ridgeHeight, colors) {
  const overhang = 4;
  const hw = halfW + overhang;
  const hh = halfH + overhang * 0.5;
  const ridgeY = wallTopY - ridgeHeight;

  ctx.fillStyle = colors.left;
  ctx.strokeStyle = colors.outline || 'rgba(25, 16, 10, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - hw, wallTopY);
  ctx.lineTo(cx, wallTopY + hh);
  ctx.lineTo(cx + halfW * 0.35, ridgeY);
  ctx.lineTo(cx - halfW * 0.35, ridgeY - halfH * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = colors.right;
  ctx.beginPath();
  ctx.moveTo(cx, wallTopY + hh);
  ctx.lineTo(cx + hw, wallTopY);
  ctx.lineTo(cx + halfW * 0.35, ridgeY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function renderBuildingStage(ctx, cx, baseY, type, stage, factionColor) {
  const spec = BUILDING_SPECS[type] || BUILDING_SPECS.house;
  const { halfW, halfH, wallH, roofH, isStone } = spec;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 18, 0.30)';
  const shadowScale = stage === 0 ? 1.0 : stage === 1 ? 1.12 : 1.22;
  traceIsoDiamond(ctx, cx + (stage === 0 ? 2 : 9), baseY + (stage === 0 ? 1 : 4), halfW * shadowScale, halfH * shadowScale);
  ctx.fill();
  ctx.restore();

  if (type === 'farm' && stage === 2) {
    ctx.save();
    ctx.fillStyle = '#6e5233';
    ctx.strokeStyle = '#47331d';
    traceIsoDiamond(ctx, cx, baseY, halfW + 4, halfH + 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#d4a937';
    ctx.lineWidth = 2;
    for (let i = -halfW + 6; i < halfW - 4; i += 6) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 0.5, baseY - halfH * 0.5 + i * 0.25);
      ctx.lineTo(cx + i * 0.5 - 10, baseY + i * 0.25 + 5);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.fillStyle = isStone ? '#7b7872' : '#7a6348';
  ctx.strokeStyle = 'rgba(38, 28, 18, 0.5)';
  ctx.lineWidth = 1;
  traceIsoDiamond(ctx, cx, baseY, halfW + 4, halfH + 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (stage === 0) {
    ctx.strokeStyle = '#5c3f26';
    ctx.lineWidth = 2;
    const corners = [
      [cx, baseY - halfH],
      [cx + halfW, baseY],
      [cx, baseY + halfH],
      [cx - halfW, baseY],
    ];
    for (const [px, py] of corners) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - 9);
      ctx.stroke();
    }
    ctx.strokeStyle = '#cbb38a';
    ctx.lineWidth = 1;
    traceIsoDiamond(ctx, cx, baseY - 6, halfW, halfH);
    ctx.stroke();
    return;
  }

  if (stage === 1) {
    drawIsoBox(ctx, cx, baseY, halfW, halfH, wallH * 0.58, {
      left: '#b89f7d',
      right: '#8c7456',
      top: '#d4be9c',
    });

    ctx.strokeStyle = '#684729';
    ctx.lineWidth = 2.2;
    const poles = [
      [cx - halfW + 2, baseY + 1],
      [cx, baseY + halfH + 2],
      [cx + halfW + 2, baseY + 1],
      [cx, baseY - halfH - 1],
    ];
    for (const [px, py] of poles) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - wallH - 4);
      ctx.stroke();
    }
    return;
  }

  const wallColors = isStone
    ? { left: '#a4a098', right: '#7d7a73', top: '#bebbb3' }
    : { left: '#ab8b62', right: '#826543', top: '#c2a176' };

  drawIsoBox(ctx, cx, baseY, halfW, halfH, wallH, wallColors);

  if (spec.banner && factionColor) {
    ctx.save();
    ctx.fillStyle = factionColor;
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.65, baseY - wallH * 0.55);
    ctx.lineTo(cx, baseY + halfH * 0.35 - wallH * 0.55);
    ctx.lineTo(cx, baseY + halfH * 0.35 - wallH * 0.32);
    ctx.lineTo(cx - halfW * 0.65, baseY - wallH * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.fillStyle = '#3a2514';
  const doorW = 8;
  const doorH = 14;
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.4, baseY - halfH * 0.2);
  ctx.lineTo(cx - halfW * 0.4 + doorW, baseY - halfH * 0.2 + doorW * 0.5);
  ctx.lineTo(cx - halfW * 0.4 + doorW, baseY - halfH * 0.2 + doorW * 0.5 - doorH);
  ctx.lineTo(cx - halfW * 0.4, baseY - halfH * 0.2 - doorH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const wallTopY = baseY - wallH;
  const roofColors = isStone
    ? { left: '#4a5b6e', right: '#334252', top: '#63778d' }
    : { left: '#9e3b2b', right: '#78281c', top: '#ba4836' };

  drawIsoRoof(ctx, cx, wallTopY, halfW, halfH, roofH, roofColors);

  if (spec.chimney) {
    const chX = cx + halfW * 0.35;
    const chY = wallTopY - roofH * 0.4;
    drawIsoBox(ctx, chX, chY, 5, 3, 11, {
      left: '#615d58',
      right: '#474440',
      top: '#78746e',
    });
  }

  if (type === 'town_hall' || type === 'citadel' || type === 'town_center' || type === 'wonder') {
    const topBaseY = wallTopY - roofH + 4;
    drawIsoBox(ctx, cx, topBaseY, halfW * 0.45, halfH * 0.45, 16, {
      left: '#b0ab9f',
      right: '#858075',
      top: '#c7c2b5',
    });
    drawIsoRoof(ctx, cx, topBaseY - 16, halfW * 0.45, halfH * 0.45, 12, {
      left: '#ba4836',
      right: '#802b1d',
      top: '#d45642',
    });
  }
}

function renderTree(ctx, cx, baseY, variant) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 18, 0.30)';
  ctx.beginPath();
  ctx.ellipse(cx + 9, baseY + 2, 16, 7.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const trunkGrad = ctx.createLinearGradient(cx - 4, baseY - 24, cx + 4, baseY);
  trunkGrad.addColorStop(0, '#785436');
  trunkGrad.addColorStop(1, '#432c19');
  ctx.fillStyle = trunkGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 4.5, baseY + 1);
  ctx.lineTo(cx - 2.5, baseY - 24);
  ctx.lineTo(cx + 2.5, baseY - 24);
  ctx.lineTo(cx + 5, baseY + 1);
  ctx.closePath();
  ctx.fill();

  if (variant === 'pine') {
    const tiers = [
      { y: baseY - 16, w: 18, h: 18 },
      { y: baseY - 28, w: 14, h: 16 },
      { y: baseY - 39, w: 10, h: 14 },
    ];
    for (const tier of tiers) {
      ctx.fillStyle = '#3b7341';
      ctx.beginPath();
      ctx.moveTo(cx, tier.y - tier.h);
      ctx.lineTo(cx - tier.w, tier.y);
      ctx.lineTo(cx, tier.y + 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#234a28';
      ctx.beginPath();
      ctx.moveTo(cx, tier.y - tier.h);
      ctx.lineTo(cx + tier.w, tier.y);
      ctx.lineTo(cx, tier.y + 4);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const puffs = [
      { dx: 5, dy: -26, r: 12, c: '#29542d' },
      { dx: -6, dy: -25, r: 12, c: '#3d783d' },
      { dx: 0, dy: -35, r: 13, c: '#488c44' },
      { dx: -4, dy: -38, r: 8, c: '#65ab57' },
    ];
    for (const p of puffs) {
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(cx + p.dx, baseY + p.dy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export class EnvironmentSpriteBank {
  constructor() {
    this.buildingCache = new Map();
    this.treeCache = new Map();
  }

  getBuildingCanvas(type = 'house', stage = 2, factionColor = '#2e6fd9') {
    const key = `${type}:${stage}:${factionColor.toLowerCase()}`;
    if (this.buildingCache.has(key)) return this.buildingCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    renderBuildingStage(ctx, 64, 98, type, stage, factionColor);

    this.buildingCache.set(key, canvas);
    return canvas;
  }

  getTreeCanvas(variant = 'oak') {
    if (this.treeCache.has(variant)) return this.treeCache.get(variant);

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 76;
    const ctx = canvas.getContext('2d');
    renderTree(ctx, 29, 64, variant);

    this.treeCache.set(variant, canvas);
    return canvas;
  }

  drawGameBuilding(ctx, building, dx, sy, invTilt = 1, timeSec = 0, showBadges = false) {
    const type = building.type || 'house';
    const progress = Math.min(building.progress ?? 1.0, building.constructionProgress ?? 1.0);
    const isEnemyOwner = building.owner === 'enemy' || (typeof building.owner === 'number' && building.owner !== 0);
    const factionColor = building.customColor || building.color || (isEnemyOwner ? '#c93b2b' : '#2e6fd9');
    const stage = progress < 0.35 ? 0 : progress < 1.0 ? 1 : 2;
    const bBlender = blenderAssets.getBuildingSprite(type, stage, factionColor);
    const sprite = bBlender ? null : this.getBuildingCanvas(type, stage, factionColor);

    ctx.save();
    ctx.translate(dx, sy);
    ctx.scale(1, invTilt);

    if (bBlender) {
      ctx.drawImage(bBlender.image, bBlender.drawX, bBlender.drawY, bBlender.drawWidth, bBlender.drawHeight);
    } else {
      ctx.drawImage(sprite, -64, -102, 128, 120);
    }

    const spec = BUILDING_SPECS[type] || BUILDING_SPECS.house;

    if (stage < 2) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(-24, -52, 48, 6);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-23, -51, Math.round(46 * progress), 4);
    } else {
      if (spec.chimney) {
        const chimX = spec.halfW * 0.25;
        const chimY = -(spec.wallH + spec.roofH * 0.45 + 12);
        for (let i = 0; i < 4; i++) {
          const life = (timeSec * 0.45 + i * 0.25) % 1;
          const px = chimX + Math.sin(life * 5 + i) * 4 + life * 6;
          const py = chimY - life * 24;
          const radius = 2.5 + life * 5.5;
          ctx.fillStyle = `rgba(225, 225, 230, ${(1 - life) * 0.38})`;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (spec.banner) {
        const poleX = -spec.halfW * 0.35;
        const poleTopY = -(spec.wallH + spec.roofH + (type === 'town_hall' || type === 'citadel' ? 24 : 6));
        ctx.strokeStyle = '#4a3520';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(poleX, poleTopY + 14);
        ctx.lineTo(poleX, poleTopY);
        ctx.stroke();

        const wave = Math.sin(timeSec * 5 + (building.x || 0) * 0.05) * 2.5;
        ctx.fillStyle = factionColor;
        ctx.beginPath();
        ctx.moveTo(poleX, poleTopY);
        ctx.quadraticCurveTo(poleX + 7, poleTopY + 2 + wave, poleX + 13, poleTopY + 4 - wave * 0.5);
        ctx.lineTo(poleX, poleTopY + 8);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (building.hp < building.maxHp) {
      const hpRatio = Math.max(0, Math.min(1, (building.hp || 1) / (building.maxHp || 1)));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-26, -spec.wallH - spec.roofH - 18, 52, 5);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-25, -spec.wallH - spec.roofH - 17, Math.round(50 * hpRatio), 3);
    }

    if (showBadges && building.name) {
      ctx.font = '600 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(building.name, 0, -spec.wallH - spec.roofH - 22);
    }

    ctx.restore();
  }

  drawGameResourceNode(ctx, node, dx, sy, invTilt = 1, timeSec = 0) {
    ctx.save();
    ctx.translate(dx, sy);
    ctx.scale(1, invTilt);

    if (node.type === 'tree') {
      const variant = (node.id || Math.round(node.x)) % 3 === 0 ? 'pine' : 'oak';
      const bTree = blenderAssets.getPropSprite(variant === 'pine' ? 'tree_pine' : 'tree_oak');
      const sway = Math.sin(timeSec * 1.8 + node.x * 0.03 + node.y * 0.02) * 0.022;
      ctx.transform(1, 0, sway, 1, 0, 0);
      if (bTree) {
        ctx.drawImage(bTree.image, bTree.drawX, bTree.drawY, bTree.drawWidth, bTree.drawHeight);
      } else {
        const sprite = this.getTreeCanvas(variant);
        ctx.drawImage(sprite, -29, -64, 64, 76);
      }
    } else {
      const isGold = node.type === 'gold';
      const bOre = blenderAssets.getPropSprite(isGold ? 'ore_gold' : 'ore_stone');
      if (bOre) {
        ctx.drawImage(bOre.image, bOre.drawX, bOre.drawY, bOre.drawWidth, bOre.drawHeight);
        ctx.restore();
        return;
      }
      ctx.fillStyle = 'rgba(10, 14, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(2, 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isGold ? '#d4a024' : '#7d858c';
      ctx.strokeStyle = isGold ? '#6b4c0b' : '#3d4347';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(-9, -12);
      ctx.lineTo(3, -15);
      ctx.lineTo(13, -5);
      ctx.lineTo(11, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isGold ? '#f7d35c' : '#a6b0b8';
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-8, -11);
      ctx.lineTo(2, -13);
      ctx.lineTo(-2, 1);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  drawIsometricBridge(ctx, bx, rY, invTilt = 1, timeSec = 0, hasHeavyLoad = false) {
    ctx.save();
    const sagAmount = hasHeavyLoad ? (2.6 + Math.sin(timeSec * 6.5) * 1.1) : 0;
    ctx.translate(bx, rY + sagAmount * 0.45);

    const halfW = 44;
    const halfH = 64;

    ctx.fillStyle = 'rgba(8, 15, 26, 0.38)';
    ctx.fillRect(-halfW - 6, -halfH + 4, (halfW + 6) * 2, halfH * 2);

    const pierYs = [-halfH + 8, -18, 18, halfH - 12];
    for (const py of pierYs) {
      const ripple = Math.sin(timeSec * 2.6 + py * 0.1) * 2 + (hasHeavyLoad ? 2.5 : 0);
      ctx.strokeStyle = hasHeavyLoad ? 'rgba(224, 242, 254, 0.55)' : 'rgba(186, 230, 253, 0.35)';
      ctx.lineWidth = hasHeavyLoad ? 1.6 : 1.2;
      ctx.beginPath();
      ctx.ellipse(-halfW - 2, py + 4, 8 + ripple, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(halfW + 2, py + 4, 8 + ripple, 4, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.fillRect(-halfW - 6, py - 4, 8, 10);
      ctx.strokeRect(-halfW - 6, py - 4, 8, 10);
      ctx.fillRect(halfW - 2, py - 4, 8, 10);
      ctx.strokeRect(halfW - 2, py - 4, 8, 10);
    }

    const rampGradN = ctx.createLinearGradient(0, -halfH - 10, 0, -halfH + 14);
    rampGradN.addColorStop(0, '#78716c');
    rampGradN.addColorStop(1, '#57534e');
    ctx.fillStyle = rampGradN;
    ctx.beginPath();
    ctx.moveTo(-halfW + 4, -halfH - 8);
    ctx.lineTo(halfW - 4, -halfH - 8);
    ctx.lineTo(halfW, -halfH + 12);
    ctx.lineTo(-halfW, -halfH + 12);
    ctx.closePath();
    ctx.fill();

    const rampGradS = ctx.createLinearGradient(0, halfH - 12, 0, halfH + 10);
    rampGradS.addColorStop(0, '#57534e');
    rampGradS.addColorStop(1, '#78716c');
    ctx.fillStyle = rampGradS;
    ctx.beginPath();
    ctx.moveTo(-halfW, halfH - 12);
    ctx.lineTo(halfW, halfH - 12);
    ctx.lineTo(halfW - 4, halfH + 8);
    ctx.lineTo(-halfW + 4, halfH + 8);
    ctx.closePath();
    ctx.fill();

    const deckGrad = ctx.createLinearGradient(-halfW, 0, halfW, 0);
    deckGrad.addColorStop(0, '#854d0e');
    deckGrad.addColorStop(0.5, '#a16207');
    deckGrad.addColorStop(1, '#713f12');
    ctx.fillStyle = deckGrad;
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-halfW, -halfH + 8, halfW * 2, (halfH - 8) * 2);
    ctx.strokeRect(-halfW, -halfH + 8, halfW * 2, (halfH - 8) * 2);

    ctx.strokeStyle = 'rgba(42, 20, 5, 0.55)';
    ctx.lineWidth = 1;
    for (let py = -halfH + 13; py <= halfH - 10; py += 6) {
      const spanT = 1 - Math.abs(py) / Math.max(1, halfH - 8);
      const plankDip = sagAmount * spanT * 1.15;
      ctx.beginPath();
      ctx.moveTo(-halfW + 2, py);
      ctx.quadraticCurveTo(0, py + plankDip, halfW - 2, py);
      ctx.stroke();
    }
    if (hasHeavyLoad) {
      const dustPhase = (timeSec * 4.2) % 1;
      ctx.fillStyle = `rgba(214, 195, 165, ${((1 - dustPhase) * 0.42).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(-halfW + 6, 4 + dustPhase * 8, 3 + dustPhase * 5, 0, Math.PI * 2);
      ctx.arc(halfW - 6, -4 + dustPhase * 8, 3 + dustPhase * 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(120, 113, 108, 0.28)';
    ctx.fillRect(-16, -halfH + 8, 32, (halfH - 8) * 2);

    const postHeight = 10 * invTilt;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.4;

    ctx.beginPath();
    ctx.moveTo(-halfW + 2, -halfH + 8 - postHeight);
    ctx.lineTo(-halfW + 2, halfH - 8 - postHeight);
    ctx.moveTo(halfW - 2, -halfH + 8 - postHeight);
    ctx.lineTo(halfW - 2, halfH - 8 - postHeight);
    ctx.stroke();

    for (let py = -halfH + 10; py <= halfH - 10; py += 22) {
      ctx.fillStyle = '#5c2d0c';
      ctx.fillRect(-halfW, py - postHeight, 4, postHeight + 2);
      ctx.fillRect(halfW - 4, py - postHeight, 4, postHeight + 2);

      if (Math.abs(py) > 35) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(-halfW + 2, py - postHeight - 2, 2.5, 0, Math.PI * 2);
        ctx.arc(halfW - 2, py - postHeight - 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawIsometricWarGalley(ctx, g, gx, gy, invTilt = 1, timeSec = 0, showBadges = true) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(1, invTilt);

    const dir = (g.vx || 0) < 0 ? -1 : 1;
    const speed = Math.abs(g.vx || 30);
    const phase = timeSec * 4.5 + (g.id || 0) * 1.3;
    const bob = Math.sin(phase * 0.7) * 1.6;

    ctx.save();
    // Kelvin 19.5° V-wake chevron arms & trailing crests
    const wakeLen = 58 + Math.min(34, speed * 0.7);
    const wakeSpread = wakeLen * 0.35;
    for (let arm = -1; arm <= 1; arm += 2) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.48)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(dir * 32, 6);
      ctx.quadraticCurveTo(
        -dir * wakeLen * 0.35,
        6 + arm * wakeSpread * 0.48 + Math.sin(timeSec * 7 + arm) * 1.4,
        -dir * wakeLen,
        6 + arm * wakeSpread
      );
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dir * 20, 6);
      ctx.lineTo(-dir * (wakeLen * 0.85), 6 + arm * wakeSpread * 0.62);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const wakeT = (timeSec * 1.4 + i * 0.25) % 1;
      const wx = -dir * (24 + wakeT * (wakeLen * 0.72));
      const spread = 5 + wakeT * (wakeSpread * 0.55);
      const alpha = (1 - wakeT) * 0.44;
      ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(wx, 6, 7 + wakeT * 9, spread * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(dir * 34, 5 + bob * 0.4, 7.5, dir > 0 ? -0.85 : Math.PI - 0.85, dir > 0 ? 0.85 : Math.PI + 0.85);
    ctx.stroke();
    ctx.restore();

    ctx.translate(0, bob);

    const bGalley = blenderAssets.getPropSprite('war_galley');
    if (bGalley) {
      ctx.save();
      ctx.scale(dir, 1);
      ctx.drawImage(bGalley.image, bGalley.drawX, bGalley.drawY, bGalley.drawWidth, bGalley.drawHeight);
      ctx.restore();
      if (showBadges) {
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 8.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(g.name || '🐉 WAR GALLEY', 0, -49);
      }
      ctx.restore();
      return;
    }

    ctx.fillStyle = 'rgba(7, 16, 30, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 38, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    const oarCount = 5;
    const oarSwing = Math.sin(phase * (speed > 2 ? 1.4 : 0.4)) * 6 * dir;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < oarCount; i++) {
      const ox = -18 + i * 9;
      ctx.beginPath();
      ctx.moveTo(ox, -2);
      ctx.lineTo(ox - oarSwing, -9);
      ctx.stroke();
    }

    const hullGrad = ctx.createLinearGradient(0, -10, 0, 12);
    hullGrad.addColorStop(0, '#92400e');
    hullGrad.addColorStop(0.55, '#78350f');
    hullGrad.addColorStop(1, '#451a03');

    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#271203';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-36 * dir, -6);
    ctx.lineTo(-28 * dir, -2);
    ctx.lineTo(28 * dir, -2);
    ctx.lineTo(38 * dir, -7);
    ctx.lineTo(29 * dir, 9);
    ctx.lineTo(-29 * dir, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-34 * dir, -4);
    ctx.lineTo(35 * dir, -5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(40, 18, 4, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-30 * dir, 3);
    ctx.lineTo(31 * dir, 3);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const sx = -20 + i * 8;
      ctx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#d97706';
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, -1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    for (let i = 0; i < oarCount; i++) {
      const ox = -18 + i * 9;
      const bladeX = ox + oarSwing;
      const bladeY = 13 + Math.cos(phase) * 1.8;

      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(ox, 1);
      ctx.lineTo(bladeX, bladeY);
      ctx.stroke();

      ctx.fillStyle = 'rgba(224, 242, 254, 0.7)';
      ctx.beginPath();
      ctx.ellipse(bladeX, bladeY + 1, 3.2, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const prowX = 38 * dir;
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(29 * dir, 5);
    ctx.lineTo(43 * dir, 7);
    ctx.lineTo(29 * dir, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(33 * dir, -5);
    ctx.quadraticCurveTo(39 * dir, -16, 44 * dir, -14);
    ctx.lineTo(41 * dir, -9);
    ctx.lineTo(36 * dir, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(40 * dir, -13, 1.3, 0, Math.PI * 2);
    ctx.fill();

    const fireCycle = (timeSec * 0.9 + (g.id || 0) * 0.37) % 1;
    if ((g.shootTimer && g.shootTimer > 0) || fireCycle < 0.28) {
      for (let f = 0; f < 4; f++) {
        const fx = prowX + dir * (6 + f * 4.5 + fireCycle * 8);
        const fy = -12 + Math.sin(timeSec * 18 + f) * 2.5;
        ctx.fillStyle = f % 2 === 0 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(253, 224, 71, 0.85)';
        ctx.beginPath();
        ctx.arc(fx, fy, 4.2 - f * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -44);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(214, 211, 209, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-28 * dir, -3);
    ctx.lineTo(0, -40);
    ctx.lineTo(28 * dir, -4);
    ctx.stroke();

    const billow = (7 + Math.sin(phase * 0.8) * 2.2) * dir;
    const sailGrad = ctx.createLinearGradient(-16, -38, 16, -12);
    sailGrad.addColorStop(0, '#dc2626');
    sailGrad.addColorStop(0.5, '#991b1b');
    sailGrad.addColorStop(1, '#7f1d1d');

    ctx.fillStyle = sailGrad;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-16, -38);
    ctx.quadraticCurveTo(0, -39, 16, -38);
    ctx.quadraticCurveTo(16 + billow, -24, 15, -11);
    ctx.quadraticCurveTo(0, -10, -15, -11);
    ctx.quadraticCurveTo(-16 + billow * 0.75, -24, -16, -38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(billow * 0.45, -24, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(billow * 0.45 + 1.5 * dir, -25, 3.2, 0, Math.PI * 2);
    ctx.fill();

    const wave = Math.sin(timeSec * 6 + (g.id || 0)) * 2.5;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.quadraticCurveTo(8 * dir, -43 + wave, 16 * dir, -41 - wave * 0.5);
    ctx.lineTo(0, -39);
    ctx.closePath();
    ctx.fill();

    if (showBadges) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(g.name || '🐉 WAR GALLEY', 0, -49);
    }

    ctx.restore();
  }

  drawGameSiegeEngine(ctx, s, sx, sy, invTilt = 1, timeSec = 0, showBadges = true) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1, invTilt);

    const name = (s.name || s.type || '').toLowerCase();
    const isRam = name.includes('ram') || name.includes('mammoth') || s.type === 'battering_ram';
    const facing = (s.vx || 0) < -0.05 ? -1 : 1;
    const bSiege = blenderAssets.getPropSprite(isRam ? 'battering_ram' : 'trebuchet');
    if (bSiege) {
      ctx.save();
      ctx.scale(facing, 1);
      ctx.drawImage(bSiege.image, bSiege.drawX, bSiege.drawY, bSiege.drawWidth, bSiege.drawHeight);
      ctx.restore();
      if (s.hp < s.maxHp) {
        const hpRatio = Math.max(0, Math.min(1, (s.hp || 1) / (s.maxHp || 1)));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(-20, -48, 40, 4.5);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-19, -47, Math.round(38 * hpRatio), 2.5);
      }
      if (showBadges && s.name) {
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 8.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(typeof s.ammo === 'number' ? `${s.name} • 🪨:${s.ammo}/${s.maxAmmo || 6}` : s.name, 0, -52);
      }
      ctx.restore();
      return;
    }

    ctx.fillStyle = 'rgba(10, 14, 18, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawWheel = (wx, wy, r = 7.5) => {
      const spin = ((s.x || 0) + (s.y || 0)) * 0.08;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -r, Math.sin(a) * -r);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();
    };

    if (isRam) {
      drawWheel(-15, -4, 7);
      drawWheel(15, -4, 7);

      drawIsoBox(ctx, 0, -2, 24, 11, 6, {
        left: '#78350f',
        right: '#451a03',
        top: '#92400e',
      });

      const swing = Math.sin(timeSec * 5 + (s.id || 0)) * 3.5 * facing;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-10, -24);
      ctx.lineTo(-8 + swing, -12);
      ctx.moveTo(10, -24);
      ctx.lineTo(8 + swing, -12);
      ctx.stroke();

      ctx.fillStyle = '#5c2d0c';
      ctx.strokeStyle = '#271203';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-18 + swing, -15, 36, 6);
      ctx.strokeRect(-18 + swing, -15, 36, 6);

      drawIsoRoof(ctx, 0, -18, 22, 10, 12, {
        left: '#a16207',
        right: '#713f12',
        outline: '#422006',
      });

      const skullX = (19 + swing) * facing;
      ctx.fillStyle = '#e7e5e4';
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(skullX, -12, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(skullX, -10);
      ctx.quadraticCurveTo(skullX + 9 * facing, -8, skullX + 12 * facing, -16);
      ctx.stroke();
    } else {
      drawWheel(-16, -3, 6.5);
      drawWheel(16, -3, 6.5);

      drawIsoBox(ctx, 0, -2, 24, 11, 5, {
        left: '#92400e',
        right: '#5c2d0c',
        top: '#b45309',
      });

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(0, -34);
      ctx.lineTo(14, -6);
      ctx.stroke();

      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-9, -16);
      ctx.lineTo(9, -16);
      ctx.stroke();

      const cooldown = s.shootTimer ?? s.attackCooldown ?? 0;
      const armAngle =
        cooldown > 0.5
          ? -0.55 * facing
          : (-0.25 + Math.sin(timeSec * 2.2 + (s.id || 0)) * 0.18) * facing;

      ctx.save();
      ctx.translate(0, -32);
      ctx.rotate(armAngle);

      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-12 * facing, 0);
      ctx.lineTo(26 * facing, 0);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-16 * facing, 0);
      ctx.lineTo(-8 * facing, 0);
      ctx.lineTo(-9 * facing, 11);
      ctx.lineTo(-15 * facing, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(26 * facing, 0);
      ctx.lineTo(29 * facing, 10);
      ctx.stroke();

      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.arc(29 * facing, 11, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(0, -32, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (s.hp < s.maxHp) {
      const hpRatio = Math.max(0, Math.min(1, (s.hp || 1) / (s.maxHp || 1)));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-20, -48, 40, 4.5);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-19, -47, Math.round(38 * hpRatio), 2.5);
    }

    if (showBadges && s.name) {
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 8.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(typeof s.ammo === 'number' ? `${s.name} • 🪨:${s.ammo}/${s.maxAmmo || 6}` : s.name, 0, -52);
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 6. CONSTANT-ALPHA OFFSCREEN FOOTPATH COMPOSITOR
 * ========================================================================== */

export class PlanetaryFootpathOverlay {
  constructor({ cellSize = 28 } = {}) {
    this.cellSize = cellSize;
    this.cells = new Map();
  }

  getWearAt(x, y) {
    const col = Math.floor(wrapX(x, WORLD_W) / this.cellSize);
    const row = Math.floor(y / this.cellSize);
    return this.cells.get(`${col}:${row}`) || 0;
  }

  updateTraffic(villagers, dt = 1 / 60) {
    if (!villagers) return;
    const gain = 0.045 * dt * 10;
    for (let i = 0; i < villagers.length; i++) {
      const u = villagers[i];
      if (Math.hypot(u.vx || 0, u.vy || 0) < 2) continue;
      const col = Math.floor(wrapX(u.x, WORLD_W) / this.cellSize);
      const row = Math.floor(u.y / this.cellSize);
      const key = `${col}:${row}`;
      const prev = this.cells.get(key) || 0;
      if (prev < 1) {
        this.cells.set(key, Math.min(1, prev + gain));
      }
    }
  }

  stampBuilding(x, y, radius = 44) {
    if (typeof y !== 'number') return;
    const totalCols = Math.ceil(WORLD_W / this.cellSize);
    const c0 = Math.floor(wrapX(x, WORLD_W) / this.cellSize);
    const r0 = Math.floor(y / this.cellSize);
    const rad = Math.ceil(radius / this.cellSize);
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        const d = Math.hypot(dc, dr) / Math.max(1, rad);
        if (d <= 1) {
          const wc = (((c0 + dc) % totalCols) + totalCols) % totalCols;
          const key = `${wc}:${r0 + dr}`;
          const val = 0.55 * (1 - d * 0.45);
          if (val > (this.cells.get(key) || 0)) {
            this.cells.set(key, val);
          }
        }
      }
    }
  }

  drawVisiblePaths(ctx, cam, canvasWidth, canvasHeight) {
    if (!ctx || !cam || this.cells.size === 0) return;
    if (typeof Path2D === 'undefined') return;
    const halfW = (canvasWidth * 0.65) / Math.max(0.05, cam.zoom);
    const halfH = (canvasHeight * 0.65) / (Math.max(0.05, cam.zoom) * (cam.tiltScale || 1));
    const totalCols = Math.ceil(WORLD_W / this.cellSize);

    const dirtPath = new Path2D();
    const cobblePath = new Path2D();
    let hasDirt = false;
    let hasCobble = false;

    const neighbors = [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ];

    for (const [key, wear] of this.cells) {
      if (!wear || wear < 0.14) continue;
      const sep = key.indexOf(':');
      if (sep <= 0) continue;
      const c = parseInt(key.slice(0, sep), 10);
      const r = parseInt(key.slice(sep + 1), 10);
      const wx = wrapDX(cam.x, (c + 0.5) * this.cellSize);
      const wy = (r + 0.5) * this.cellSize - cam.y;
      if (Math.abs(wx) > halfW + this.cellSize || Math.abs(wy) > halfH + this.cellSize) continue;

      for (const [dc, dr] of neighbors) {
        const nc = (((c + dc) % totalCols) + totalCols) % totalCols;
        const nw = this.cells.get(`${nc}:${r + dr}`);
        if (nw && nw >= 0.14) {
          const nx = wx + dc * this.cellSize;
          const ny = wy + dr * this.cellSize;
          dirtPath.moveTo(wx, wy);
          dirtPath.lineTo(nx, ny);
          hasDirt = true;

          if (wear >= 0.68 && nw >= 0.68) {
            cobblePath.moveTo(wx, wy);
            cobblePath.lineTo(nx, ny);
            hasCobble = true;
          }
        }
      }
    }

    if (!hasDirt && !hasCobble) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (hasDirt) {
      ctx.strokeStyle = 'rgba(139, 108, 74, 0.34)';
      ctx.lineWidth = this.cellSize * 0.95;
      ctx.stroke(dirtPath);
    }

    if (hasCobble) {
      ctx.strokeStyle = 'rgba(168, 162, 158, 0.36)';
      ctx.lineWidth = this.cellSize * 0.55;
      ctx.stroke(cobblePath);
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 7. ONE-LINE INSTALLER FOR PrehistoricPlanetaryGame
 * ========================================================================== */
