import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

// Isometric voxel diorama, Crossy-Road style: flat-shaded cubes, bright palette.
// Painter's algorithm: row-major with BOTH axes ascending (each tile is overdrawn
// only by its nearer right/front neighbors). Imperative API: castOut() /
// reveal(emoji, color) / settle().

const W = 680;
const H = 440;
const TILE = 50;         // top-face width of one grid tile
const TH = TILE / 2;     // top-face height (2:1 iso)
const HS = 14;           // pixels per unit of block height
const COLS = 11;
const ROWS = 11;
const CX = W / 2;
const CY = 96;

const BOB_TILE = { gx: 2.8, gz: 6.3 };  // where the bobber floats
const PIER = { gzBack: 7, gzFront: 8, gxFrom: 7 }; // 2-row wooden pier from the right
const ANGLER = { gx: 7.75, gz: 8 };     // stands on the front row, pier end

function iso(gx, gz, h = 0) {
  return {
    x: CX + (gx - gz) * (TILE / 2),
    y: CY + (gx + gz) * (TH / 2) - h * HS,
  };
}

// One flat-shaded voxel cube. (x,y) = north corner of the top diamond.
function cube(ctx, x, y, s, d, top, left, right) {
  const hw = s / 2;
  const hh = s / 4;
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + hw, y + hh);
  ctx.lineTo(x, y + hh * 2);
  ctx.lineTo(x - hw, y + hh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = left;
  ctx.beginPath();
  ctx.moveTo(x - hw, y + hh);
  ctx.lineTo(x, y + hh * 2);
  ctx.lineTo(x, y + hh * 2 + d);
  ctx.lineTo(x - hw, y + hh + d);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = right;
  ctx.beginPath();
  ctx.moveTo(x + hw, y + hh);
  ctx.lineTo(x, y + hh * 2);
  ctx.lineTo(x, y + hh * 2 + d);
  ctx.lineTo(x + hw, y + hh + d);
  ctx.closePath();
  ctx.fill();
}

const WATER_A = { top: '#48c4ec', left: '#2d9dc6', right: '#3bb0da' };
const WATER_B = { top: '#3fb9e2', left: '#2894bd', right: '#34a6cf' };
const WOOD = { top: '#cf8f4e', left: '#8f5a2b', right: '#a96f38' };
const WOOD_B = { top: '#c48446', left: '#855226', right: '#9e6631' };
const GRASS_A = { top: '#8fd14f', left: '#5d9a30', right: '#72b83c' };
const GRASS_B = { top: '#84c845', left: '#578f2c', right: '#6aad38' };

function waveH(gx, gz, t) {
  return Math.sin(t * 1.7 + (gx + gz) * 0.7) * 0.16 + Math.sin(t * 1.1 + gx * 1.3) * 0.1;
}

const VoxelScene = forwardRef(function VoxelScene(_, ref) {
  const canvasRef = useRef(null);
  const scene = useRef({
    phase: 'idle', // idle | casting | reveal
    castStart: 0,
    reveal: null,
    particles: [],
    ripples: [],
    lastRipple: 0,
  });

  useImperativeHandle(ref, () => ({
    castOut() {
      scene.current.phase = 'casting';
      scene.current.castStart = performance.now();
      scene.current.reveal = null;
    },
    reveal(emoji, color) {
      const s = scene.current;
      const b = iso(BOB_TILE.gx, BOB_TILE.gz, 0);
      s.phase = 'reveal';
      s.reveal = { emoji, color, at: performance.now() };
      for (let i = 0; i < 24; i++) {
        s.particles.push({
          x: b.x + (Math.random() - 0.5) * 12,
          y: b.y + 10,
          vx: (Math.random() - 0.5) * 5,
          vy: -(2.5 + Math.random() * 3.5),
          s: 3 + Math.random() * 5,
          life: 1,
          color: Math.random() < 0.35 ? '#ffffff' : color,
        });
      }
    },
    settle() {
      scene.current.phase = 'idle';
      scene.current.reveal = null;
    },
  }), []);

  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d');
    let raf;

    function drawAngler(px, py, t) {
      const bob = Math.sin(t * 2.2) * 1.4;
      cube(ctx, px, py - 14, 19, 14, '#3b4a6b', '#242f47', '#2f3c59');            // legs
      cube(ctx, px, py - 31 + bob * 0.3, 23, 18, '#ff7757', '#c24f36', '#e06345'); // torso
      cube(ctx, px - 12, py - 26 + bob * 0.5, 9, 12, '#ffd9a6', '#d0a473', '#ecbf8c'); // rod arm
      cube(ctx, px, py - 46 + bob * 0.6, 18, 14, '#ffd9a6', '#d0a473', '#ecbf8c'); // head
      cube(ctx, px, py - 51 + bob * 0.6, 28, 5, '#f6cf5e', '#b8933a', '#dcb44c');  // hat brim
      cube(ctx, px, py - 59 + bob * 0.6, 16, 8, '#f6cf5e', '#b8933a', '#dcb44c');  // hat crown
    }

    function drawTree(gx, gz, baseH) {
      const p = iso(gx, gz, baseH);
      cube(ctx, p.x, p.y - 16, 13, 16, '#a9713a', '#71481f', '#8c5c2b');
      cube(ctx, p.x, p.y - 40, 34, 24, '#6dbb45', '#43862a', '#59a336');
      cube(ctx, p.x, p.y - 56, 22, 16, '#7ecb52', '#4f9430', '#68b13f');
    }

    function drawDuck(x, y, t) {
      const bob = Math.sin(t * 2.6) * 1.6;
      cube(ctx, x, y + bob, 15, 8, '#ffffff', '#c9ccd4', '#e4e7ec');        // body
      cube(ctx, x + 6, y - 7 + bob, 9, 8, '#ffffff', '#c9ccd4', '#e4e7ec'); // head
      cube(ctx, x + 12, y - 4 + bob, 6, 3, '#ffa53c', '#c47a20', '#e0912c'); // bill
    }

    function draw(now) {
      const t = now / 1000;
      const s = scene.current;

      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#b5e6f5');
      sky.addColorStop(1, '#8fd2ea');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // drifting blocky clouds
      for (const [seed, y, sp] of [[40, 40, 8], [330, 70, 5.5]]) {
        const cx = ((seed + t * sp) % (W + 220)) - 110;
        cube(ctx, cx, y, 52, 16, '#ffffff', '#dbe6ec', '#edf3f7');
        cube(ctx, cx + 32, y + 6, 36, 12, '#ffffff', '#dbe6ec', '#edf3f7');
        cube(ctx, cx - 30, y + 8, 30, 10, '#ffffff', '#dbe6ec', '#edf3f7');
      }

      // bobber position (computed before the tile loop; drawn mid-loop for occlusion)
      const bobBase = iso(BOB_TILE.gx, BOB_TILE.gz, 0);
      const bobWave = waveH(BOB_TILE.gx, BOB_TILE.gz, t) * HS;
      let bobX = bobBase.x;
      let bobY = bobBase.y + bobWave - 2;
      let bobberInWater = true;

      const anglerBase = iso(ANGLER.gx, ANGLER.gz, 1.6);
      const rodTip = { x: anglerBase.x - 30, y: anglerBase.y - 102 };

      if (s.phase === 'casting') {
        const p = Math.min(1, (now - s.castStart) / 620);
        bobX = rodTip.x + (bobBase.x - rodTip.x) * p;
        bobY = rodTip.y + (bobBase.y + bobWave - rodTip.y) * p - Math.sin(p * Math.PI) * 64;
        bobberInWater = false;
        if (p >= 1) {
          s.phase = 'waiting';
          bobberInWater = true;
          s.ripples.push({ r: 4, life: 1 });
        }
      }
      if ((s.phase === 'waiting' || s.phase === 'idle') && now - s.lastRipple > 1700) {
        s.lastRipple = now;
        s.ripples.push({ r: 4, life: 1 });
      }

      const bobTileX = Math.round(BOB_TILE.gx);
      const bobTileZ = Math.round(BOB_TILE.gz);
      const duckGx = 7.2 + Math.sin(t * 0.4) * 1.4;
      const duckTile = { gx: Math.round(duckGx), gz: 2 };

      // tiles: row-major, both axes ascending == correct painter order
      for (let gz = 0; gz < ROWS; gz++) {
        for (let gx = 0; gx < COLS; gx++) {
          const isIsland = gx <= 2 && gz <= 2;
          const isPier = (gz === PIER.gzBack || gz === PIER.gzFront) && gx >= PIER.gxFrom;

          if (isIsland) {
            const p = iso(gx, gz, 0.7);
            const c = (gx + gz) % 2 === 0 ? GRASS_A : GRASS_B;
            cube(ctx, p.x, p.y, TILE, HS * 2.4, c.top, c.left, c.right);
            if (gx === 1 && gz === 1) drawTree(1, 1, 0.7);
            if (gx === 2 && gz === 2) cube(ctx, p.x + 10, p.y - 5, 11, 7, '#c7cdd6', '#8f97a3', '#aab1bc');
          } else if (isPier) {
            const p = iso(gx, gz, 1.6);
            const c = (gx + gz) % 2 === 0 ? WOOD : WOOD_B;
            cube(ctx, p.x, p.y, TILE, HS * 3.4, c.top, c.left, c.right);
            if (gz === PIER.gzBack && gx === 10) cube(ctx, p.x, p.y - 14, 22, 15, '#dfa75f', '#9c6c33', '#c08a45'); // crate
            if (gz === PIER.gzBack && gx === 8) cube(ctx, p.x + 6, p.y - 8, 12, 9, '#e8574d', '#a83a32', '#cc4840'); // bucket
            if (gz === PIER.gzFront && gx === Math.round(ANGLER.gx)) {
              drawAngler(anglerBase.x - 6, anglerBase.y + 10, t);
            }
          } else {
            const h = waveH(gx, gz, t);
            const p = iso(gx, gz, h);
            const c = (gx + gz) % 2 === 0 ? WATER_A : WATER_B;
            cube(ctx, p.x, p.y, TILE, HS * 1.7, c.top, c.left, c.right);
            if (gx === 8 && gz === 4) cube(ctx, p.x, p.y - 3, 22, 3, '#79c94e', '#4f9430', '#63b23e'); // lily pad
            if (gx === duckTile.gx && gz === duckTile.gz) {
              const dp = iso(duckGx, 2, waveH(duckGx, 2, t));
              drawDuck(dp.x, dp.y - 4, t);
            }
          }

          if (bobberInWater && gx === bobTileX && gz === bobTileZ) {
            for (const r of s.ripples) {
              ctx.strokeStyle = `rgba(255, 255, 255, ${r.life * 0.55})`;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.ellipse(bobBase.x, bobBase.y + bobWave + 12, r.r, r.r * 0.5, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            cube(ctx, bobX, bobY, 10, 6, '#ff5a4e', '#b83a32', '#d94940');
            cube(ctx, bobX, bobY - 5, 8, 5, '#ffffff', '#c9ccd4', '#e4e7ec');
          }
        }
      }

      s.ripples = s.ripples.filter((r) => r.life > 0);
      for (const r of s.ripples) { r.r += 0.45; r.life -= 0.016; }

      // rod + line, over everything
      ctx.strokeStyle = '#4a3018';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(anglerBase.x - 16, anglerBase.y - 28);
      ctx.lineTo(rodTip.x, rodTip.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rodTip.x, rodTip.y);
      ctx.quadraticCurveTo(
        (rodTip.x + bobX) / 2,
        Math.max(rodTip.y, bobY) + (bobberInWater ? 30 : -16),
        bobX, bobY - 3
      );
      ctx.stroke();

      if (!bobberInWater) {
        cube(ctx, bobX, bobY, 10, 6, '#ff5a4e', '#b83a32', '#d94940');
        cube(ctx, bobX, bobY - 5, 8, 5, '#ffffff', '#c9ccd4', '#e4e7ec');
      }

      // reveal: the catch jumps out
      if (s.reveal) {
        const p = (now - s.reveal.at) / 1300;
        if (p >= 1) {
          s.reveal = null;
          if (s.phase === 'reveal') s.phase = 'idle';
        } else {
          const jump = Math.sin(Math.min(1, p * 1.1) * Math.PI);
          ctx.save();
          ctx.globalAlpha = p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2;
          ctx.font = '38px serif';
          ctx.textAlign = 'center';
          ctx.fillText(s.reveal.emoji, bobBase.x, bobBase.y + bobWave - 20 - jump * 76);
          ctx.restore();
        }
      }

      // splash particles: tiny voxel cubes
      s.particles = s.particles.filter((pt) => pt.life > 0);
      for (const pt of s.particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.22;
        pt.life -= 0.024;
        ctx.globalAlpha = Math.max(0, pt.life);
        cube(ctx, pt.x, pt.y, pt.s, pt.s * 0.6, pt.color, pt.color, pt.color);
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(draw);
    }

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} width={W} height={H} />;
});

export default VoxelScene;
