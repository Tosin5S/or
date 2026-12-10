import { wrapX, wrapDX } from './constants.js';

export class CombatAndPowersVFXRenderer {
  drawEnhancedCombatVFX(ctx, game, invTilt = 1) {
    const timeSec = game.time || 0;
    const viewHalfW = (game.canvas.width * 0.65) / game.cam.zoom;
    const hero = Array.isArray(game.villagers) ? game.villagers.find((u) => u.isT101s) : null;

    if ((game.globalTimeSlowTimer || 0) > 0 && hero) {
      const hx = wrapDX(game.cam.x, hero.x);
      const hy = hero.y - game.cam.y;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(1, invTilt);

      const domeR = 260 + Math.sin(timeSec * 3) * 10;
      const grad = ctx.createRadialGradient(0, 0, domeR * 0.2, 0, 0, domeR);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.0)');
      grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.10)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0.32)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, domeR, domeR * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 12; i++) {
        const a = timeSec * 0.4 + (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (domeR - 12), Math.sin(a) * (domeR - 12) * 0.6);
        ctx.lineTo(Math.cos(a) * domeR, Math.sin(a) * domeR * 0.6);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (hero && (hero.bloodbendTarget || game.bloodbendActive)) {
      const hx = wrapDX(game.cam.x, hero.x);
      const hy = hero.y - game.cam.y;
      const targets = [];
      if (hero.bloodbendTarget && typeof hero.bloodbendTarget === 'object') {
        targets.push(hero.bloodbendTarget);
      } else if (Array.isArray(game.enemies)) {
        for (const e of game.enemies) {
          if (Math.abs(wrapDX(hero.x, e.x)) < 260 && Math.abs(hero.y - e.y) < 220) {
            targets.push(e);
            if (targets.length >= 4) break;
          }
        }
      }

      ctx.save();
      for (const t of targets) {
        const tx = wrapDX(game.cam.x, t.x);
        const ty = t.y - game.cam.y;
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.82)';
        ctx.lineWidth = 1.8;
        for (let strand = -1; strand <= 1; strand++) {
          ctx.beginPath();
          ctx.moveTo(hx, hy - 22 * invTilt);
          ctx.quadraticCurveTo(
            (hx + tx) * 0.5 + strand * 18,
            Math.min(hy, ty) - (42 + Math.sin(timeSec * 8 + strand) * 8) * invTilt,
            tx + strand * 5,
            ty - 16 * invTilt
          );
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
        ctx.beginPath();
        ctx.ellipse(tx, ty, 16, 7 * invTilt, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (Array.isArray(game.blackHoles)) {
      for (const bh of game.blackHoles) {
        const bx = wrapDX(game.cam.x, bh.x);
        if (Math.abs(bx) > viewHalfW + 180) continue;
        const by = bh.y - game.cam.y;
        const r = bh.radius || 52;

        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(1, invTilt);

        const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.65);
        halo.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
        halo.addColorStop(0.38, 'rgba(88, 28, 135, 0.85)');
        halo.addColorStop(0.68, 'rgba(217, 70, 239, 0.45)');
        halo.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
        ctx.fill();

        for (let arm = 0; arm < 4; arm++) {
          const startA = -timeSec * 5.5 + (arm * Math.PI) / 2;
          ctx.strokeStyle = arm % 2 === 0 ? 'rgba(244, 114, 182, 0.78)' : 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.15, r * 0.58, 0.25, startA, startA + 1.85);
          ctx.stroke();
        }

        ctx.fillStyle = '#020617';
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }
    }

    if (Array.isArray(game.fallingMeteors)) {
      for (const m of game.fallingMeteors) {
        const tx = wrapDX(game.cam.x, m.targetX ?? m.x);
        if (Math.abs(tx) > viewHalfW + 240) continue;
        const ty = (m.targetY ?? m.y) - game.cam.y;
        const prog = Math.max(0, Math.min(1, m.progress ?? 0.5));

        ctx.save();
        ctx.strokeStyle = `rgba(249, 115, 22, ${(0.35 + prog * 0.55).toFixed(3)})`;
        ctx.fillStyle = `rgba(220, 38, 38, ${(0.12 + prog * 0.22).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(tx, ty, 38 * (0.4 + prog * 0.6), 18 * (0.4 + prog * 0.6), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const curX = wrapX(m.x + wrapDX(m.x, m.targetX ?? m.x) * prog);
        const curY = m.y + ((m.targetY ?? m.y) - m.y) * prog;
        const mx = wrapDX(game.cam.x, curX);
        const my = curY - game.cam.y;

        const tailGrad = ctx.createLinearGradient(mx, my, mx - 55, my - 95 * invTilt);
        tailGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
        tailGrad.addColorStop(0.4, 'rgba(249, 115, 22, 0.75)');
        tailGrad.addColorStop(1, 'rgba(124, 45, 18, 0.0)');
        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - 55, my - 95 * invTilt);
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(mx, my, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(mx - 2, my - 2, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (Array.isArray(game.slashRibbons)) {
      for (const s of game.slashRibbons) {
        const sx = wrapDX(game.cam.x, s.x);
        if (Math.abs(sx) > viewHalfW + 80) continue;
        const sy = s.y - game.cam.y;
        const f = s.facing || 1;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(1, invTilt);

        ctx.strokeStyle = s.color || '#38bdf8';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(f * 6, -15, 19, f > 0 ? -1.05 : Math.PI - 0.85, f > 0 ? 0.85 : Math.PI + 1.05);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(f * 6, -15, 18.5, f > 0 ? -0.85 : Math.PI - 0.65, f > 0 ? 0.65 : Math.PI + 0.85);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

/* ============================================================================
 * 4. EARTH SURFACE BIOME & 24% MOUNTAIN RENDERER (71% Ocean / 29% Land)
 * ========================================================================== */

