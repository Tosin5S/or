import {
  WORLD_W,
  WORLD_H,
  RIVER_Y,
  EARTH_SURFACE_STATS,
  hash2D,
  getEarthTerrainAt,
  wrapX,
  wrapDX,
} from './constants.js';
import { blenderAssets } from './blender_assets.js';

export class EarthBiomeRenderer {
  constructor() {
    this.peakCache = new Map();
    this.biomeStampCache = new Map();
  }
  getBiomeStampCanvas(key) {
    const bTile = blenderAssets.getBiomeTile(key);
    if (bTile) return bTile;
    if (this.biomeStampCache.has(key)) return this.biomeStampCache.get(key);
    const size = 256;
    const half = size * 0.5;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    let grad;
    if (key === 'coastalSea') {
      grad = ctx.createRadialGradient(half, half, half * 0.15, half, half, half);
      grad.addColorStop(0, 'rgba(3, 105, 161, 0.88)');
      grad.addColorStop(0.7, 'rgba(2, 132, 199, 0.68)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
    } else if (key === 'deepOcean') {
      grad = ctx.createRadialGradient(half, half, half * 0.15, half, half, half);
      grad.addColorStop(0, 'rgba(12, 74, 110, 0.94)');
      grad.addColorStop(0.75, 'rgba(3, 105, 161, 0.75)');
      grad.addColorStop(1, 'rgba(3, 105, 161, 0.0)');
    } else {
      const biomePalette = {
        forest: ['rgba(20, 62, 32, 0.58)', 'rgba(30, 86, 49, 0.28)', 'rgba(30, 86, 49, 0.0)'],
        grassland: ['rgba(107, 142, 35, 0.45)', 'rgba(132, 169, 66, 0.20)', 'rgba(132, 169, 66, 0.0)'],
        desert: ['rgba(212, 163, 106, 0.72)', 'rgba(194, 162, 107, 0.38)', 'rgba(194, 162, 107, 0.0)'],
        agriUrban: ['rgba(132, 169, 66, 0.38)', 'rgba(180, 148, 72, 0.18)', 'rgba(180, 148, 72, 0.0)'],
        iceTundra: ['rgba(226, 232, 240, 0.82)', 'rgba(203, 213, 225, 0.45)', 'rgba(203, 213, 225, 0.0)'],
      };
      const stops = biomePalette[key] || biomePalette.grassland;
      grad = ctx.createRadialGradient(half, half, half * 0.12, half, half, half);
      grad.addColorStop(0, stops[0]);
      grad.addColorStop(0.65, stops[1]);
      grad.addColorStop(1, stops[2]);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    this.biomeStampCache.set(key, c);
    return c;
  }


  getMountainPeakCanvas(biomeType = 'grassland') {
    const bPeak = blenderAssets.getMountainPeak(biomeType);
    if (bPeak) return bPeak;
    if (this.peakCache.has(biomeType)) return this.peakCache.get(biomeType);

    const w = 140;
    const h = 110;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const cx = w * 0.5;
    const baseY = h - 14;

    ctx.fillStyle = 'rgba(10, 14, 20, 0.26)';
    ctx.beginPath();
    ctx.ellipse(cx + 12, baseY + 2, 54, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    const palettes = {
      iceTundra: { left: '#cbd5e1', right: '#64748b', cap: '#f8fafc', ridge: '#e2e8f0' },
      desert: { left: '#d6a868', right: '#8c5e2a', cap: '#e7cba0', ridge: '#b47d3c' },
      forest: { left: '#57534e', right: '#292524', cap: '#cbd5e1', ridge: '#78716c' },
      agriUrban: { left: '#78716c', right: '#44403c', cap: '#e2e8f0', ridge: '#a8a29e' },
      grassland: { left: '#64748b', right: '#334155', cap: '#f1f5f9', ridge: '#94a3b8' },
    };
    const pal = palettes[biomeType] || palettes.grassland;

    ctx.fillStyle = pal.left;
    ctx.beginPath();
    ctx.moveTo(cx, 14);
    ctx.lineTo(cx - 54, baseY);
    ctx.lineTo(cx - 4, baseY + 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.right;
    ctx.beginPath();
    ctx.moveTo(cx, 14);
    ctx.lineTo(cx - 4, baseY + 6);
    ctx.lineTo(cx + 56, baseY - 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.cap;
    ctx.beginPath();
    ctx.moveTo(cx, 14);
    ctx.lineTo(cx - 21, 46);
    ctx.lineTo(cx - 8, 42);
    ctx.lineTo(cx - 2, 49);
    ctx.lineTo(cx + 9, 43);
    ctx.lineTo(cx + 22, 46);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.left;
    ctx.beginPath();
    ctx.moveTo(cx + 28, 38);
    ctx.lineTo(cx + 4, baseY + 4);
    ctx.lineTo(cx + 26, baseY + 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.right;
    ctx.beginPath();
    ctx.moveTo(cx + 28, 38);
    ctx.lineTo(cx + 26, baseY + 6);
    ctx.lineTo(cx + 62, baseY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.ridge;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, 14);
    ctx.lineTo(cx - 4, 52);
    ctx.lineTo(cx - 4, baseY + 6);
    ctx.stroke();

    this.peakCache.set(biomeType, c);
    return c;
  }

  drawEarthBiomesInViewport(ctx, cam, canvasWidth, canvasHeight, invTilt = 1, timeSec = 0) {
    if (typeof getEarthTerrainAt !== 'function') return;

    const viewHalfW = (canvasWidth * 0.65) / cam.zoom;
    const viewHalfH = (canvasHeight * 0.65) / (cam.zoom * (cam.tiltScale || 1));
    const tCell = cam.zoom < 0.22 ? 1200 : cam.zoom < 0.65 ? 520 : 260;

    const minCol = Math.floor((cam.x - viewHalfW - tCell) / tCell);
    const maxCol = Math.ceil((cam.x + viewHalfW + tCell) / tCell);
    const minRow = Math.floor(Math.max(1714, cam.y - viewHalfH - tCell) / tCell);
    const maxRow = Math.ceil(Math.min(WORLD_H - 120, cam.y + viewHalfH + tCell) / tCell);

    ctx.save();

    for (let tr = minRow; tr <= maxRow; tr++) {
      const wy = tr * tCell + tCell * 0.5;
      if (Math.abs(wy - RIVER_Y) < 115) continue;
      const ty = tr * tCell - cam.y;

      for (let tc = minCol; tc <= maxCol; tc++) {
        const wx = wrapX(tc * tCell + tCell * 0.5, WORLD_W);
        const terr = getEarthTerrainAt(wx, wy);
        if (!terr) continue;

        const tx = wrapDX(cam.x, tc * tCell);
        const cx = tx + tCell * 0.5;
        const cy = ty + tCell * 0.5;
        const h = hash2D(tc, tr);

        if (terr.isOcean) {
          const radius = tCell * 0.78;
          const stamp = this.getBiomeStampCanvas(terr.label === 'Coastal Sea' ? 'coastalSea' : 'deepOcean');
          ctx.drawImage(stamp, cx - radius, cy - radius, radius * 2, radius * 2);

          if (cam.zoom >= 0.25 && h > 0.35) {
            const waveOffset = Math.sin(timeSec * 2.0 + tc * 0.7 + tr * 0.5) * 6;
            ctx.strokeStyle =
              terr.label === 'Coastal Sea'
                ? 'rgba(186, 230, 253, 0.42)'
                : 'rgba(125, 211, 252, 0.25)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(cx - 24 + waveOffset, cy);
            ctx.quadraticCurveTo(cx + waveOffset, cy - 5, cx + 24 + waveOffset, cy);
            ctx.stroke();
          }
          continue;
        }

        const radius = tCell * 0.82;
        const stamp = this.getBiomeStampCanvas(terr.type || 'grassland');
        ctx.drawImage(stamp, cx - radius, cy - radius, radius * 2, radius * 2);

        if (cam.zoom >= 0.32) {
          if (terr.type === 'agriUrban' && h > 0.35) {
            ctx.strokeStyle = 'rgba(217, 169, 56, 0.26)';
            ctx.lineWidth = 1.4;
            for (let f = -18; f <= 18; f += 9) {
              ctx.beginPath();
              ctx.moveTo(cx - 24, cy + f);
              ctx.lineTo(cx + 24, cy + f - 6);
              ctx.stroke();
            }
          } else if (terr.type === 'desert' && h > 0.3) {
            ctx.strokeStyle = 'rgba(161, 98, 7, 0.32)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(cx, cy + 8, 22, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
          } else if (terr.type === 'forest' && h > 0.3) {
            ctx.fillStyle = 'rgba(22, 101, 52, 0.32)';
            ctx.beginPath();
            ctx.ellipse(cx - 12, cy + 4, 16, 8, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + 14, cy - 6, 14, 7, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (terr.type === 'iceTundra' && h > 0.35) {
            ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(cx - 18, cy - 4);
            ctx.lineTo(cx + 18, cy + 6);
            ctx.stroke();
          }
        }

        if (terr.isMountain && cam.zoom >= 0.2) {
          const peakCanvas = this.getMountainPeakCanvas(terr.type);
          const scale = tCell / 260;
          const pw = peakCanvas.width * scale;
          const ph = peakCanvas.height * scale * invTilt;
          ctx.drawImage(peakCanvas, cx - pw * 0.5, cy - ph * 0.72, pw, ph);
        }
      }
    }

    ctx.restore();
  }

  drawGlobeEarthBreakdownHUD(ctx, canvasWidth, canvasHeight) {
    const cardW = 310;
    const cardH = 212;
    const x = 18;
    const y = Math.max(84, canvasHeight - cardH - 86);

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🌍 EARTH SURFACE BREAKDOWN (71% WATER / 29% LAND)', x + 12, y + 20);

    const barX = x + 12;
    const barY = y + 28;
    const barW = cardW - 24;
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(barX, barY, Math.round(barW * 0.71), 10);
    ctx.fillStyle = '#4d7c0f';
    ctx.fillRect(barX + Math.round(barW * 0.71), barY, Math.round(barW * 0.29), 10);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 9.5px Inter, sans-serif';
    ctx.fillText('🌊 Oceans & Seas: 71%', barX + 4, barY + 21);
    ctx.fillText('⛰️ Land: 29% (24% Mountains)', barX + 148, barY + 21);

    const rows = [
      { icon: '🌲', name: 'Forests & Woodlands', land: '31%', earth: '9.0%', color: '#2e7d32' },
      { icon: '🌾', name: 'Grasslands & Savannas', land: '26%', earth: '7.5%', color: '#84cc16' },
      { icon: '🏜️', name: 'Deserts & Barren Land', land: '19%', earth: '5.5%', color: '#d97706' },
      { icon: '🏠', name: 'Agricultural & Urban', land: '14%', earth: '4.1%', color: '#eab308' },
      { icon: '❄️', name: 'Ice, Glaciers & Tundra', land: '10%', earth: '2.9%', color: '#cbd5e1' },
    ];

    let ry = barY + 38;
    for (const r of rows) {
      ctx.fillStyle = r.color;
      ctx.fillRect(barX, ry - 7, 8, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '500 10px Inter, sans-serif';
      ctx.fillText(`${r.icon} ${r.name}`, barX + 13, ry);
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(`${r.land} land (${r.earth} Earth)`, x + cardW - 12, ry);
      ctx.textAlign = 'left';
      ry += 22;
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 5. ENVIRONMENT SPRITE BANK (Buildings, Trees, Bridges, Siege, War Galleys)
 * ========================================================================== */

