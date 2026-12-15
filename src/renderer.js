/**
 * Big Al's Burger Run — High-DPI Canvas 2D Renderer
 * Draws 4 smoothly interpolating Coast-to-Coast biomes, aligned horizon & road,
 * roadside scenery, detailed obstacles/burgers, expressive Big Al, and juice effects.
 */

import {
  BIOMES,
  HORIZON_RATIO,
  PLAYER_DEPTH,
  clamp,
  getBiomeProgress,
  getComboMultiplier,
  laneX,
  mix,
  objectScale,
  roadHalfWidth,
  roadY,
} from './engine.js';

const BALL_SPOTS = [
  [0.6, 0.5, 0.62],
  [-0.7, 0.2, 0.68],
  [0.1, -0.8, 0.59],
  [-0.3, 0.6, -0.74],
  [0.5, -0.3, -0.81],
  [-0.4, -0.7, -0.59],
];

const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 73.13 + 17) % 100) / 100,
  y: ((i * 41.7 + 7) % 100) / 100,
  r: 0.9 + (i % 3) * 0.6,
  phase: i * 1.7,
}));

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpHex(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const r = Math.round(mix(ar, br, t));
  const g = Math.round(mix(ag, bg, t));
  const bl = Math.round(mix(ab, bb, t));
  return `rgb(${r},${g},${bl})`;
}

function getPalette(miles) {
  const { idx, nextIdx, blend } = getBiomeProgress(miles);
  const a = BIOMES[idx];
  const b = BIOMES[nextIdx];
  return {
    idx,
    propKind: blend > 0.5 ? b.propKind : a.propKind,
    skyTop: lerpHex(a.skyTop, b.skyTop, blend),
    skyMid: lerpHex(a.skyMid, b.skyMid, blend),
    skyBottom: lerpHex(a.skyBottom, b.skyBottom, blend),
    sunColor: lerpHex(a.sunColor, b.sunColor, blend),
    mountainFar: lerpHex(a.mountainFar, b.mountainFar, blend),
    mountainNear: lerpHex(a.mountainNear, b.mountainNear, blend),
    groundTop: lerpHex(a.groundTop, b.groundTop, blend),
    groundBottom: lerpHex(a.groundBottom, b.groundBottom, blend),
    road: lerpHex(a.road, b.road, blend),
    roadStripe: lerpHex(a.roadStripe, b.roadStripe, blend),
    dash: lerpHex(a.dash, b.dash, blend),
    shoulder: lerpHex(a.shoulder, b.shoulder, blend),
    rumbleA: lerpHex(a.rumbleA, b.rumbleA, blend),
    rumbleB: lerpHex(a.rumbleB, b.rumbleB, blend),
    stars: mix(a.stars, b.stars, blend),
    isNight: (blend > 0.5 ? b.id : a.id) === 'neon',
  };
}

function drawSkyAndBackdrop(ctx, state, pal, W, H) {
  const hy = H * HORIZON_RATIO;

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, hy + 20);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.58, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, hy + 24);

  // Twinkling stars in dusk / night biomes
  if (pal.stars > 0.02) {
    ctx.save();
    for (const s of STARS) {
      const twinkle = 0.45 + 0.55 * Math.sin(state.time * 2.8 + s.phase);
      ctx.globalAlpha = pal.stars * twinkle * 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * hy * 0.85, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sun / Moon with soft glow halo
  const sunX = W * 0.78;
  const sunY = hy * (pal.isNight ? 0.36 : 0.45);
  const sunR = clamp(Math.min(W, H) * 0.058, 28, 52);

  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 3.1);
  halo.addColorStop(0, pal.isNight ? 'rgba(170, 210, 255, 0.36)' : 'rgba(255, 226, 130, 0.42)');
  halo.addColorStop(1, 'rgba(255, 226, 130, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 3.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.sunColor;
  if (pal.isNight) {
    // True vector crescent moon (two intersecting arcs)
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0.25 * Math.PI, 1.75 * Math.PI, false);
    ctx.arc(sunX + sunR * 0.42, sunY - sunR * 0.06, sunR * 0.82, 1.58 * Math.PI, 0.42 * Math.PI, true);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting stylized clouds (softly translucent)
  ctx.save();
  ctx.globalAlpha = pal.isNight ? 0.1 : 0.24;
  ctx.fillStyle = '#fff8e7';
  const cloudDrift = (state.time * 9) % (W + 320);
  for (let i = 0; i < 4; i++) {
    const cx = ((i * (W * 0.33) + cloudDrift) % (W + 320)) - 160;
    const cy = hy * (0.2 + (i % 2) * 0.22);
    const cw = 72 + (i % 3) * 26;
    ctx.beginPath();
    ctx.roundRect(cx - cw / 2, cy, cw, 16, 8);
    ctx.roundRect(cx - cw * 0.28, cy - 11, cw * 0.56, 18, 9);
    ctx.fill();
  }
  ctx.restore();

  // Far mountain / skyline silhouettes grounded cleanly on horizonY
  ctx.fillStyle = pal.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, hy + 2);
  const segW = 140;
  const count = Math.ceil(W / segW) + 3;
  if (pal.isNight) {
    // Distant city skyline
    for (let i = 0; i < count; i++) {
      const bx = i * 74 - 20;
      const bh = 28 + ((i * 53) % 68);
      ctx.lineTo(bx, hy + 2);
      ctx.lineTo(bx, hy - bh);
      ctx.lineTo(bx + 54, hy - bh);
      ctx.lineTo(bx + 54, hy + 2);
    }
  } else {
    // Layered Southwestern mesas & peaks
    for (let i = -1; i < count; i++) {
      const base = i * segW;
      const peakH = 42 + ((i * 37 + 19) % 44);
      ctx.lineTo(base + segW * 0.25, hy - peakH * 0.92);
      ctx.lineTo(base + segW * 0.52, hy - peakH);
      ctx.lineTo(base + segW * 0.78, hy - peakH * 0.42);
      ctx.lineTo(base + segW, hy + 2);
    }
  }
  ctx.lineTo(W, hy + 2);
  ctx.closePath();
  ctx.fill();

  // Nearer ridge / mesa silhouette
  ctx.fillStyle = pal.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, hy + 2);
  for (let i = -1; i < count; i++) {
    const base = i * 175 + 40;
    const h = 24 + ((i * 43 + 11) % 34);
    ctx.lineTo(base + 30, hy - h);
    ctx.lineTo(base + 86, hy - h);
    ctx.lineTo(base + 126, hy - h * 0.35);
    ctx.lineTo(base + 175, hy + 2);
  }
  ctx.lineTo(W, hy + 2);
  ctx.closePath();
  ctx.fill();

  // Ground plane
  const groundGrad = ctx.createLinearGradient(0, hy, 0, H);
  groundGrad.addColorStop(0, pal.groundTop);
  groundGrad.addColorStop(1, pal.groundBottom);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, hy, W, H - hy + 4);
}

function drawRoad(ctx, state, pal, W, H) {
  const hy = H * HORIZON_RATIO;
  const topHalf = roadHalfWidth(0, W);
  const botHalf = roadHalfWidth(1, W);

  // Outer dirt / shoulder shadow apron
  ctx.fillStyle = 'rgba(7, 24, 39, 0.25)';
  ctx.beginPath();
  ctx.moveTo(W / 2 - topHalf * 1.12, hy);
  ctx.lineTo(W / 2 + topHalf * 1.12, hy);
  ctx.lineTo(W / 2 + botHalf * 1.12, H * 1.04);
  ctx.lineTo(W / 2 - botHalf * 1.12, H * 1.04);
  ctx.closePath();
  ctx.fill();

  // Main asphalt trapezoid
  ctx.fillStyle = pal.road;
  ctx.beginPath();
  ctx.moveTo(W / 2 - topHalf, hy);
  ctx.lineTo(W / 2 + topHalf, hy);
  ctx.lineTo(W / 2 + botHalf, H * 1.04);
  ctx.lineTo(W / 2 - botHalf, H * 1.04);
  ctx.closePath();
  ctx.fill();

  // Alternating perspective asphalt speed bands & rumble strips
  const segments = 14;
  for (let i = 0; i < segments; i++) {
    const d0 = clamp((i / segments + state.scroll / segments * 2) % 1, 0, 1);
    const d1 = clamp(d0 + 0.5 / segments, 0, 1);
    if (d1 <= d0 + 0.002) continue;

    const y0 = roadY(d0, H);
    const y1 = roadY(d1, H);
    const hw0 = roadHalfWidth(d0, W);
    const hw1 = roadHalfWidth(d1, W);

    // Subtle asphalt band
    ctx.fillStyle = pal.roadStripe;
    ctx.beginPath();
    ctx.moveTo(W / 2 - hw0, y0);
    ctx.lineTo(W / 2 + hw0, y0);
    ctx.lineTo(W / 2 + hw1, y1);
    ctx.lineTo(W / 2 - hw1, y1);
    ctx.closePath();
    ctx.fill();

    // Alternating rumble strip curbs along left and right edges
    const curbColor = i % 2 === 0 ? pal.rumbleA : pal.rumbleB;
    const curb0 = Math.max(2, hw0 * 0.055);
    const curb1 = Math.max(2, hw1 * 0.055);
    ctx.fillStyle = curbColor;

    // Left curb
    ctx.beginPath();
    ctx.moveTo(W / 2 - hw0 - curb0, y0);
    ctx.lineTo(W / 2 - hw0, y0);
    ctx.lineTo(W / 2 - hw1, y1);
    ctx.lineTo(W / 2 - hw1 - curb1, y1);
    ctx.closePath();
    ctx.fill();

    // Right curb
    ctx.beginPath();
    ctx.moveTo(W / 2 + hw0, y0);
    ctx.lineTo(W / 2 + hw0 + curb0, y0);
    ctx.lineTo(W / 2 + hw1 + curb1, y1);
    ctx.lineTo(W / 2 + hw1, y1);
    ctx.closePath();
    ctx.fill();
  }

  // Solid outer shoulder lines
  ctx.strokeStyle = pal.shoulder;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 - topHalf * 0.96, hy);
  ctx.lineTo(W / 2 - botHalf * 0.96, H * 1.04);
  ctx.moveTo(W / 2 + topHalf * 0.96, hy);
  ctx.lineTo(W / 2 + botHalf * 0.96, H * 1.04);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Scrolling dashed lane dividers (at lane 0.5 and 1.5)
  ctx.strokeStyle = pal.dash;
  ctx.lineCap = 'round';
  for (const divider of [0.5, 1.5]) {
    for (let i = 0; i < 9; i++) {
      const d0 = (i / 9 + state.scroll) % 1;
      const d1 = Math.min(1, d0 + 0.052);
      if (d1 <= d0 + 0.004) continue;
      ctx.lineWidth = mix(1.2, 7.5, d0);
      ctx.beginPath();
      ctx.moveTo(laneX(divider, d0, W), roadY(d0, H));
      ctx.lineTo(laneX(divider, d1, W), roadY(d1, H));
      ctx.stroke();
    }
  }

  // Soft horizon atmosphere haze so distant road/objects blend naturally
  const haze = ctx.createLinearGradient(0, hy - 14, 0, hy + 46);
  haze.addColorStop(0, 'rgba(255, 240, 200, 0)');
  haze.addColorStop(0.35, pal.isNight ? 'rgba(45, 40, 88, 0.55)' : 'rgba(255, 232, 178, 0.48)');
  haze.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, hy - 14, W, 60);
}

function drawRoadsideProp(ctx, prop, pal, W, H) {
  if (prop.d < 0.02 || prop.d > 1.15) return;
  const hw = roadHalfWidth(prop.d, W);
  const px = W / 2 + prop.side * hw * prop.offset;
  const py = roadY(prop.d, H);
  const s = objectScale(prop.d) * prop.scale;
  const alpha = clamp((prop.d - 0.02) * 5.5, 0, 1);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(px, py);
  ctx.scale(s, s);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(7, 24, 39, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pal.propKind === 'cactus') {
    if (prop.variant === 5) {
      // Occasional Highway 66 milepost sign
      ctx.fillStyle = '#5a4a3f';
      ctx.fillRect(-3, -52, 6, 52);
      ctx.fillStyle = '#fff5d9';
      ctx.strokeStyle = '#21313c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-18, -72, 36, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e6432e';
      ctx.fillRect(-14, -67, 28, 7);
      ctx.fillStyle = '#21313c';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('66', 0, -46);
    } else if (prop.variant >= 3) {
      // Desert sagebrush & sandstone boulder
      ctx.fillStyle = '#9d5e43';
      ctx.beginPath();
      ctx.ellipse(-6, -9, 15, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a8a4b';
      ctx.beginPath();
      ctx.arc(8, -14, 12, 0, Math.PI * 2);
      ctx.arc(-2, -12, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Saguaro cactus
      ctx.fillStyle = '#3f7d49';
      ctx.beginPath();
      ctx.roundRect(-8, -74, 16, 74, 8);
      ctx.fill();
      // Left arm
      ctx.beginPath();
      ctx.roundRect(-24, -52, 16, 10, 5);
      ctx.roundRect(-24, -68, 10, 24, 5);
      ctx.fill();
      // Right arm
      if (prop.variant === 0 || prop.variant === 2) {
        ctx.beginPath();
        ctx.roundRect(8, -42, 16, 10, 5);
        ctx.roundRect(14, -62, 10, 28, 5);
        ctx.fill();
      }
      // Sun highlight
      ctx.fillStyle = '#5ea35c';
      ctx.beginPath();
      ctx.roundRect(-4, -70, 4, 62, 2);
      ctx.fill();
    }
  } else if (pal.propKind === 'mesaRock') {
    // Red canyon hoodoo / spire
    ctx.fillStyle = '#7e2f2d';
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(-16, -54);
    ctx.lineTo(-22, -62);
    ctx.lineTo(18, -62);
    ctx.lineTo(14, -50);
    ctx.lineTo(24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b4483a';
    ctx.beginPath();
    ctx.moveTo(-16, -54);
    ctx.lineTo(0, -54);
    ctx.lineTo(4, 0);
    ctx.lineTo(-24, 0);
    ctx.closePath();
    ctx.fill();
  } else if (pal.propKind === 'lamp') {
    // Neon Highway streetlamp
    const dir = -prop.side;
    ctx.fillStyle = '#556788';
    ctx.fillRect(-3.5, -102, 7, 102);
    ctx.fillRect(dir > 0 ? -3 : -28, -102, 31, 5);
    const lx = dir * 24;
    // Glowing lamp head
    ctx.fillStyle = '#8ef5ff';
    ctx.beginPath();
    ctx.ellipse(lx, -95, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Soft light cone
    const cone = ctx.createRadialGradient(lx, -92, 4, lx, -36, 70);
    cone.addColorStop(0, 'rgba(127, 243, 255, 0.36)');
    cone.addColorStop(1, 'rgba(127, 243, 255, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 8, -94);
    ctx.lineTo(lx + 8, -94);
    ctx.lineTo(lx + 42, 0);
    ctx.lineTo(lx - 42, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    // Pacific Coast Palm Tree
    const lean = prop.side * 10;
    ctx.strokeStyle = '#7d563c';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(lean * 0.4, -46, lean, -88);
    ctx.stroke();

    ctx.translate(lean, -88);
    ctx.fillStyle = '#2d8f58';
    const fronds = [-2.5, -1.7, -0.7, 0.2, 1.0, 2.2];
    for (const a of fronds) {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(18, 0, 22, 6, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawBurgerSprite(ctx, px, py, scale, isGolden, time) {
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(scale, scale);

  // Glowing halo behind burger
  const pulse = 1 + Math.sin(time * 8) * 0.1;
  const glowR = (isGolden ? 44 : 32) * pulse;
  const glow = ctx.createRadialGradient(0, 4, 6, 0, 4, glowR);
  if (isGolden) {
    glow.addColorStop(0, 'rgba(255, 242, 128, 0.85)');
    glow.addColorStop(0.55, 'rgba(255, 174, 36, 0.38)');
    glow.addColorStop(1, 'rgba(255, 174, 36, 0)');
  } else {
    glow.addColorStop(0, 'rgba(255, 214, 102, 0.42)');
    glow.addColorStop(1, 'rgba(255, 214, 102, 0)');
  }
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 4, glowR, 0, Math.PI * 2);
  ctx.fill();

  const bunTop = isGolden ? '#ffe052' : '#f4b342';
  const bunShade = isGolden ? '#e59a12' : '#d68923';
  const pattyColor = isGolden ? '#7d3b1e' : '#5e2c1d';

  // Bottom bun
  ctx.fillStyle = bunShade;
  ctx.beginPath();
  ctx.roundRect(-21, 14, 42, 10, [3, 3, 7, 7]);
  ctx.fill();

  // Lettuce ruffle
  ctx.fillStyle = '#5cc947';
  ctx.beginPath();
  ctx.roundRect(-23, 8, 46, 7, 4);
  ctx.fill();

  // Tomato slice
  ctx.fillStyle = '#e6432e';
  ctx.beginPath();
  ctx.roundRect(-19, 4, 38, 5, 2);
  ctx.fill();

  // Juicy patty
  ctx.fillStyle = pattyColor;
  ctx.beginPath();
  ctx.roundRect(-22, -4, 44, 10, 4);
  ctx.fill();

  // Melted cheddar cheese drip
  ctx.fillStyle = '#ffd633';
  ctx.beginPath();
  ctx.moveTo(-21, -3);
  ctx.lineTo(21, -3);
  ctx.lineTo(14, 7);
  ctx.lineTo(4, 1);
  ctx.lineTo(-6, 9);
  ctx.lineTo(-16, 1);
  ctx.closePath();
  ctx.fill();

  // Extra layer for Golden Double-Decker!
  if (isGolden) {
    ctx.fillStyle = pattyColor;
    ctx.beginPath();
    ctx.roundRect(-21, -13, 42, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#fff08a';
    ctx.beginPath();
    ctx.moveTo(-20, -12);
    ctx.lineTo(20, -12);
    ctx.lineTo(8, -4);
    ctx.lineTo(-8, -4);
    ctx.closePath();
    ctx.fill();
  }

  // Top sesame bun dome
  const domeY = isGolden ? -13 : -4;
  ctx.fillStyle = bunTop;
  ctx.beginPath();
  ctx.arc(0, domeY, 21, Math.PI, 0);
  ctx.lineTo(21, domeY + 2);
  ctx.lineTo(-21, domeY + 2);
  ctx.closePath();
  ctx.fill();

  // Bun highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.beginPath();
  ctx.ellipse(-7, domeY - 11, 7, 3.2, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Sesame seeds
  ctx.fillStyle = '#fff6d6';
  for (const [sx, sy] of [[-9, -9], [0, -14], [9, -10], [-3, -5], [7, -4]]) {
    ctx.beginPath();
    ctx.ellipse(sx, domeY + sy, 2.2, 1.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbiting star glints for Golden Burger
  if (isGolden) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) {
      const a = time * 4 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 28;
      const sy = Math.sin(a) * 18 - 4;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawObject(ctx, o, state, W, H) {
  if (o.d < -0.02 || o.d > 1.25) return;
  const px = laneX(o.lanePos, o.d, W);
  const py = roadY(o.d, H);
  const s = objectScale(o.d);
  const alpha = clamp((o.d + 0.02) * 5.2, 0, 1);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Ground shadow directly on the lane
  const liftScale = clamp(1 - (o.arcHeight || 0) / 240, 0.35, 1);
  ctx.fillStyle = 'rgba(7, 24, 39, 0.34)';
  ctx.beginPath();
  const shadowW = o.kind === 'rail' ? 42 : o.kind === 'tire' ? 28 : 22;
  ctx.ellipse(px, py, shadowW * s * liftScale, 7 * s * liftScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const heightScale = clamp(H / 800, 0.7, 1.2);
  const liftPx = (o.arcHeight || 0) * heightScale * s;

  if (o.kind === 'burger' || o.kind === 'golden') {
    const bob = Math.sin(state.time * 7 + o.bob) * 5 * s;
    const burgerScale = s * (o.kind === 'golden' ? 0.88 : 0.76);
    drawBurgerSprite(ctx, px, py - 28 * s - liftPx + bob, burgerScale, o.kind === 'golden', state.time);
    ctx.restore();
    return;
  }

  ctx.translate(px, py - liftPx);
  ctx.scale(s, s);
  if (o.deflected) {
    ctx.rotate(o.spin);
  }

  if (o.kind === 'cone') {
    // Rubber base
    ctx.fillStyle = '#2b2d34';
    ctx.beginPath();
    ctx.roundRect(-21, -6, 42, 7, 3);
    ctx.fill();

    // Cone body
    ctx.fillStyle = '#f25724';
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.lineTo(-5, -54);
    ctx.lineTo(5, -54);
    ctx.lineTo(16, -4);
    ctx.closePath();
    ctx.fill();

    // Shaded right half for 3D depth
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.lineTo(5, -54);
    ctx.lineTo(16, -4);
    ctx.lineTo(0, -4);
    ctx.closePath();
    ctx.fill();

    // Reflective white stripes
    ctx.fillStyle = '#fff5dc';
    ctx.beginPath();
    ctx.moveTo(-11.5, -24);
    ctx.lineTo(11.5, -24);
    ctx.lineTo(9.5, -34);
    ctx.lineTo(-9.5, -34);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-8, -41);
    ctx.lineTo(8, -41);
    ctx.lineTo(6.8, -47);
    ctx.lineTo(-6.8, -47);
    ctx.closePath();
    ctx.fill();
  } else if (o.kind === 'rail') {
    // Steel A-frame legs
    ctx.fillStyle = '#3b4856';
    ctx.fillRect(-33, -48, 7, 48);
    ctx.fillRect(26, -48, 7, 48);
    ctx.fillStyle = '#222b34';
    ctx.fillRect(-36, -5, 13, 5);
    ctx.fillRect(23, -5, 13, 5);

    // Hazard plank with diagonal red/white stripes
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-40, -50, 80, 22, 4);
    ctx.fillStyle = '#fff3d6';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#e6432e';
    for (let sx = -56; sx < 64; sx += 22) {
      ctx.beginPath();
      ctx.moveTo(sx, -50);
      ctx.lineTo(sx + 11, -50);
      ctx.lineTo(sx + 2, -28);
      ctx.lineTo(sx - 9, -28);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Plank border
    ctx.strokeStyle = '#21313c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-40, -50, 80, 22, 4);
    ctx.stroke();

    // Blinking amber warning beacons
    const blink = Math.sin(state.time * 12) > 0;
    for (const bx of [-29, 29]) {
      ctx.fillStyle = '#2b3440';
      ctx.fillRect(bx - 5, -55, 10, 6);
      ctx.fillStyle = blink ? '#ffcf33' : '#b85c14';
      ctx.beginPath();
      ctx.arc(bx, -58, 5.5, 0, Math.PI * 2);
      ctx.fill();
      if (blink) {
        ctx.fillStyle = 'rgba(255, 207, 51, 0.36)';
        ctx.beginPath();
        ctx.arc(bx, -58, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (o.kind === 'tire') {
    const bounce = Math.abs(Math.sin(o.spin * 1.4)) * 5;
    ctx.translate(0, -34 - bounce);
    ctx.rotate(o.spin);

    // Outer rubber rim
    ctx.fillStyle = '#1b2028';
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();

    // Tread notches
    ctx.strokeStyle = '#39424f';
    ctx.lineWidth = 5;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bright warning sidewall stripe so tire pops cleanly against dark asphalt
    ctx.strokeStyle = '#ff7a1a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();

    // Alloy rim
    ctx.fillStyle = '#d9e0e8';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    // Spokes
    ctx.strokeStyle = '#4c5766';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.stroke();
    }

    // Golden center hubcap
    ctx.fillStyle = '#ffd34f';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPlayer(ctx, state, W, H) {
  const { al } = state;
  const px = laneX(al.lanePos, PLAYER_DEPTH, W);
  const groundY = roadY(PLAYER_DEPTH, H);
  const scale = clamp(Math.min(H / 800, W / 540), 0.64, 1.1);
  const jumpPx = al.jump * scale;

  // Ground shadow
  const shadowFactor = clamp(1 - al.jump / 260, 0.36, 1);
  ctx.save();
  ctx.globalAlpha = 0.34 * shadowFactor;
  ctx.fillStyle = '#071827';
  ctx.beginPath();
  ctx.ellipse(px, groundY, 54 * scale * shadowFactor, 12 * scale * shadowFactor, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Blink during brief post-shield invulnerability
  const blinkAlpha =
    state.invulnTimer > 0 && Math.floor(state.time * 18) % 2 === 0 ? 0.45 : 1;

  ctx.save();
  ctx.globalAlpha = blinkAlpha;
  ctx.translate(px, groundY - 56 * scale - jumpPx);

  // Squash & stretch around bottom contact point
  const sx = 1 - al.squash * 0.72;
  const sy = 1 + al.squash;
  ctx.translate(0, 56 * scale);
  ctx.scale(scale * sx, scale * sy);
  ctx.translate(0, -56);
  ctx.rotate(al.lean);

  // Active Magnet field rings
  if (state.magnetTimer > 0) {
    ctx.save();
    const wave = (state.time * 2.5) % 1;
    ctx.strokeStyle = `rgba(92, 242, 255, ${(1 - wave) * 0.75})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -10, 66 + (1 - wave) * 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Active Belly Shield golden halo
  if (state.shield) {
    ctx.save();
    const shieldPulse = 1 + Math.sin(state.time * 7) * 0.04;
    const shieldGrad = ctx.createRadialGradient(0, -14, 52, 0, -14, 82 * shieldPulse);
    shieldGrad.addColorStop(0, 'rgba(255, 224, 102, 0.05)');
    shieldGrad.addColorStop(0.75, 'rgba(255, 224, 102, 0.25)');
    shieldGrad.addColorStop(1, 'rgba(255, 244, 168, 0.72)');
    ctx.fillStyle = shieldGrad;
    ctx.beginPath();
    ctx.arc(0, -14, 80 * shieldPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -14, 80 * shieldPulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // === BIG AL'S ICONIC ROLLING RED BALL ===
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fillStyle = '#e6432e';
  ctx.fill();
  ctx.clip();

  // Rolling 3D cream racing stripes
  for (let k = 0; k < 2; k++) {
    const a = al.roll + (k * Math.PI) / 2;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const dir = sa < 0 ? -1 : 1;
    ctx.globalAlpha = Math.min(1, Math.abs(sa) * 3) * blinkAlpha;
    ctx.strokeStyle = '#fff1cc';
    ctx.lineWidth = 13;
    ctx.beginPath();
    for (let t = 0; t <= 16; t++) {
      const u = (t / 16) * Math.PI;
      ctx.lineTo(56 * Math.cos(u), 56 * Math.sin(u) * ca * dir);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = blinkAlpha;

  // 3D projected yellow polka spots
  const cs = Math.cos(al.spin);
  const ss = Math.sin(al.spin);
  const cr = Math.cos(al.roll);
  const sr = Math.sin(al.roll);
  ctx.fillStyle = '#ffd34f';
  for (const [bx, by, bz] of BALL_SPOTS) {
    const qx = bx * cs + bz * ss;
    const qz = -bx * ss + bz * cs;
    const qy = by * cr - qz * sr;
    const z = by * sr + qz * cr;
    if (z <= 0) continue;
    ctx.beginPath();
    ctx.ellipse(qx * 56, qy * 56, 8.8 * Math.max(z, 0.16), 8.8, Math.atan2(qy, qx), 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy 3D sphere shading
  const shade = ctx.createRadialGradient(-20, -22, 6, 0, 0, 62);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  shade.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(1, 'rgba(42, 4, 4, 0.44)');
  ctx.fillStyle = shade;
  ctx.fillRect(-60, -60, 120, 120);
  ctx.restore();

  // Crisp subtle outline around ball
  ctx.strokeStyle = 'rgba(40, 10, 10, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();

  // === BIG AL RIDING ON TOP ===
  const bob = Math.abs(Math.sin(al.roll)) * 3.5;
  ctx.translate(0, -bob);

  // Little balancing hands gripping the ball sides
  const handWave = al.jump > 5 ? -10 : Math.sin(al.roll * 2) * 2.5;
  ctx.fillStyle = '#dda06d';
  ctx.beginPath();
  ctx.arc(-34, -36 + handWave, 8.5, 0, Math.PI * 2);
  ctx.arc(34, -36 - handWave, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Collar / diner scarf accent
  ctx.fillStyle = '#fff1cc';
  ctx.beginPath();
  ctx.ellipse(0, -34, 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#e2a675';
  ctx.beginPath();
  ctx.arc(0, -58, 32, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(230, 67, 46, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-16, -52, 6, 3.6, 0, 0, Math.PI * 2);
  ctx.ellipse(16, -52, 6, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair + retro red diner cap
  ctx.fillStyle = '#5a3629';
  ctx.beginPath();
  ctx.arc(0, -66, 33, Math.PI * 0.96, Math.PI * 2.04);
  ctx.fill();

  ctx.fillStyle = '#e6432e';
  ctx.beginPath();
  ctx.arc(0, -72, 29, Math.PI, Math.PI * 2);
  ctx.fill();
  // Cap cream front patch
  ctx.fillStyle = '#fff1cc';
  ctx.beginPath();
  ctx.roundRect(-10, -88, 20, 12, 4);
  ctx.fill();
  // Cap brim
  ctx.fillStyle = '#b52b1e';
  ctx.beginPath();
  ctx.roundRect(-24, -74, 48, 7, 4);
  ctx.fill();

  // Expressive Eyes & Mouth
  if (al.dizzy) {
    // X-eyes on crash
    ctx.strokeStyle = '#071827';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const ex of [-11, 11]) {
      ctx.beginPath();
      ctx.moveTo(ex - 4, -62);
      ctx.lineTo(ex + 4, -54);
      ctx.moveTo(ex + 4, -62);
      ctx.lineTo(ex - 4, -54);
      ctx.stroke();
    }
    // Wobbly stunned mouth
    ctx.beginPath();
    ctx.arc(0, -45, 6, 0, Math.PI * 2);
    ctx.stroke();

    // Spinning dizzy stars above Al's cap
    ctx.fillStyle = '#ffd34f';
    for (let i = 0; i < 3; i++) {
      const a = state.time * 5 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 26, -104 + Math.sin(a) * 7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Bright expressive eyes
    ctx.fillStyle = '#071827';
    ctx.beginPath();
    ctx.arc(-11, -59, 3.6, 0, Math.PI * 2);
    ctx.arc(11, -59, 3.6, 0, Math.PI * 2);
    ctx.fill();
    // Eye shine
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-12.2, -60.3, 1.3, 0, Math.PI * 2);
    ctx.arc(9.8, -60.3, 1.3, 0, Math.PI * 2);
    ctx.fill();

    if (al.chompTimer > 0) {
      // Big happy burger chomp!
      ctx.fillStyle = '#731d19';
      ctx.beginPath();
      ctx.arc(0, -48, 9.5, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#ff8a80';
      ctx.beginPath();
      ctx.arc(0, -42, 4.5, Math.PI, Math.PI * 2);
      ctx.fill();
    } else if (al.jump > 8) {
      // Excited airborne grin
      ctx.fillStyle = '#731d19';
      ctx.beginPath();
      ctx.ellipse(0, -46, 6.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Friendly confident smile
      ctx.strokeStyle = '#5a261d';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -51, 9, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawParticlesAndPopups(ctx, state, W, H) {
  // Particles
  for (const p of state.particles) {
    const px = laneX(p.lanePos, p.d, W) + p.xOff;
    const py = roadY(p.d, H) + p.yOff;
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    if (p.kind === 'dust') {
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.translate(px, py);
      ctx.rotate(p.life * 8);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    }
    ctx.restore();
  }

  // Floating score / powerup popups
  for (const pop of state.popups) {
    const px = laneX(pop.lanePos, pop.d, W);
    const py = roadY(pop.d, H) + pop.yOff;
    const alpha = clamp((pop.life / pop.maxLife) * 1.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(24 * pop.scale)}px "Archivo Black", Impact, sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(7, 24, 39, 0.85)';
    ctx.strokeText(pop.text, px, py);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, px, py);

    if (pop.subtext) {
      ctx.font = '900 13px "Barlow Condensed", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(pop.subtext, px, py + 17);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pop.subtext, px, py + 17);
    }
    ctx.restore();
  }
}

function drawSpeedLinesAndBanner(ctx, state, W, H) {
  // Subtle anime-arcade speed lines at high speed or hot combo streaks
  const mult = getComboMultiplier(state.combo);
  const speedRatio = clamp((state.speed - 10) / 6.5, 0, 1);
  const intensity = state.phase === 'play' ? Math.max(speedRatio * 0.35, mult >= 3 ? 0.25 : 0) : 0;

  if (intensity > 0.02) {
    ctx.save();
    ctx.strokeStyle = mult >= 3 ? `rgba(255, 224, 102, ${intensity})` : `rgba(255, 246, 220, ${intensity})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? 0 : 1;
      const x = side === 0 ? (i * 19) % (W * 0.14) : W - ((i * 23) % (W * 0.14));
      const y = ((state.time * 950 + i * 137) % (H + 140)) - 70;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (side === 0 ? -8 : 8), y + 68);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Biome / Milestone highway sign banner
  if (state.banner && state.phase === 'play') {
    const b = state.banner;
    const progress = 1 - b.timer / b.duration;
    const alpha =
      progress < 0.15
        ? progress / 0.15
        : progress > 0.8
          ? (1 - progress) / 0.2
          : 1;
    const slideY = progress < 0.15 ? mix(-18, 0, progress / 0.15) : 0;

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(W / 2, H * 0.2 + slideY);

    ctx.font = '900 22px "Archivo Black", Impact, sans-serif';
    const tw = Math.max(210, ctx.measureText(b.text).width + 44);
    ctx.transform(1, 0, -0.1, 1, 0, 0);
    ctx.fillStyle = 'rgba(7, 24, 39, 0.84)';
    ctx.fillRect(-tw / 2, -26, tw, 52);
    ctx.fillStyle = '#e6432e';
    ctx.fillRect(-tw / 2, 22, tw, 4);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff1cc';
    ctx.fillText(b.text, 0, 0);

    if (b.subtext) {
      ctx.font = '900 13px "Barlow Condensed", sans-serif';
      ctx.fillStyle = '#ffc84a';
      ctx.fillText(b.subtext.toUpperCase(), 0, 17);
    }
    ctx.restore();
  }

  // Impact flash on shield bounce or crash
  if (state.hitFlash > 0) {
    ctx.save();
    ctx.fillStyle =
      state.phase === 'over'
        ? `rgba(230, 67, 46, ${state.hitFlash * 0.38})`
        : `rgba(255, 232, 128, ${state.hitFlash * 0.3})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

export function renderGame(ctx, state, W, H) {
  ctx.save();

  // Camera screen shake on impact / slam
  if (state.shakeTimer > 0) {
    const mag = state.shakeIntensity * clamp(state.shakeTimer / 0.3, 0, 1);
    const ox = (Math.sin(state.time * 75) + Math.cos(state.time * 113)) * mag * 0.5;
    const oy = (Math.cos(state.time * 88) - Math.sin(state.time * 97)) * mag * 0.5;
    ctx.translate(ox, oy);
  }

  const pal = getPalette(state.miles);

  drawSkyAndBackdrop(ctx, state, pal, W, H);
  drawRoad(ctx, state, pal, W, H);

  // Combine props and road objects sorted back-to-front, split cleanly around PLAYER_DEPTH!
  const sortedProps = state.props.slice().sort((a, b) => a.d - b.d);
  const sortedThings = state.things.slice().sort((a, b) => a.d - b.d);

  // Behind player
  for (const prop of sortedProps) {
    if (prop.d < PLAYER_DEPTH) drawRoadsideProp(ctx, prop, pal, W, H);
  }
  for (const o of sortedThings) {
    if (o.d < PLAYER_DEPTH) drawObject(ctx, o, state, W, H);
  }

  // Big Al
  drawPlayer(ctx, state, W, H);

  // In front of player (things passed or jumped over!)
  for (const o of sortedThings) {
    if (o.d >= PLAYER_DEPTH) drawObject(ctx, o, state, W, H);
  }
  for (const prop of sortedProps) {
    if (prop.d >= PLAYER_DEPTH) drawRoadsideProp(ctx, prop, pal, W, H);
  }

  drawParticlesAndPopups(ctx, state, W, H);
  drawSpeedLinesAndBanner(ctx, state, W, H);

  ctx.restore();
}
