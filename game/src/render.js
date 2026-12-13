// All canvas art for Lantern Pond: dusk sky, bamboo, lanterns, the pond,
// the little black cat, ten hand-drawn fish species, HUD and overlays.
import { BAITS, GEAR, PHASE, SPOTS, VIEW, WATER_Y } from './config.js';
import { SPECIES } from './species.js';
import { bait, creelValue, dayFrac, lanternGlow, spot } from './world.js';

const W = VIEW.width, H = VIEW.height;
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}
// Sky keyframes across the day: dawn gold -> afternoon teal -> dusk ember -> night indigo.
const SKY = [
  { t: 0.0, top: '#7fb2c9', mid: '#f2c98a', low: '#f7e3b0', water: '#3d7d84', deep: '#1d4a52', sun: 0.16 },
  { t: 0.35, top: '#5f9db8', mid: '#a8cdb4', low: '#f2d492', water: '#35707c', deep: '#173f4a', sun: 0.05 },
  { t: 0.62, top: '#4a5a8f', mid: '#c96f4a', low: '#f2a65a', water: '#2c5568', deep: '#122e42', sun: 0.30 },
  { t: 0.85, top: '#1d2547', mid: '#3a3f6e', low: '#8a5a72', water: '#1c3a52', deep: '#0a1e30', sun: 1 },
  { t: 1.0, top: '#121a38', mid: '#26305c', low: '#4a4470', water: '#16304a', deep: '#071626', sun: 1 },
];
function skyAt(frac) {
  let i = 0;
  while (i < SKY.length - 2 && frac > SKY[i + 1].t) i++;
  const a = SKY[i], b = SKY[i + 1];
  const t = Math.max(0, Math.min(1, (frac - a.t) / (b.t - a.t)));
  return { top: mix(a.top, b.top, t), mid: mix(a.mid, b.mid, t), low: mix(a.low, b.low, t),
    water: mix(a.water, b.water, t), deep: mix(a.deep, b.deep, t), sun: lerp(a.sun, b.sun, t) };
}

export function draw(ctx, s) {
  const frac = dayFrac(s);
  const sky = skyAt(frac);
  drawSky(ctx, s, sky, frac);
  drawFarBank(ctx, s, sky, frac);
  drawWater(ctx, s, sky, frac);
  drawShadows(ctx, s);
  drawDockAndCat(ctx, s, frac);
  drawLineAndBobber(ctx, s);
  if (s.phase === PHASE.REEL && s.hooked) drawFightingFish(ctx, s);
  drawEffects(ctx, s);
  drawHud(ctx, s, frac);
  if (s.phase === PHASE.TITLE) drawTitle(ctx, s);
  if (s.phase === PHASE.CATCH && s.lastCatch) drawCatchCard(ctx, s);
  if (s.phase === PHASE.LOG) drawLog(ctx, s);
  if (s.phase === PHASE.DAYEND) drawDayEnd(ctx, s);
  if (s.paused) drawPaused(ctx);
}

function drawSky(ctx, s, sky, frac) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y + 30);
  g.addColorStop(0, sky.top); g.addColorStop(0.55, sky.mid); g.addColorStop(1, sky.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, WATER_Y + 30);
  // Stars fade in with the night.
  const night = Math.max(0, (frac - 0.6) / 0.4);
  if (night > 0) {
    ctx.fillStyle = `rgba(255,250,230,${0.85 * night})`;
    for (let i = 0; i < 90; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % 300;
      const tw = 0.5 + 0.5 * Math.sin(s.time * 2 + i * 1.7);
      ctx.globalAlpha = night * (0.35 + 0.65 * tw);
      ctx.fillRect(x, y, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }
  // Sun sinking, moon rising — one arc across the day.
  const sunX = lerp(180, 1080, frac), sunY = 300 - Math.sin(Math.min(1, frac * 1.15) * Math.PI) * 215;
  if (frac < 0.82) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    glow.addColorStop(0, 'rgba(255,214,130,0.85)'); glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 150, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, 7); ctx.fill();
  }
  if (frac > 0.45) {
    const mx = 1052, my = lerp(210, 92, Math.min(1, (frac - 0.45) / 0.45));
    const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 110);
    glow.addColorStop(0, `rgba(240,244,255,${0.5 * night + 0.15})`); glow.addColorStop(1, 'rgba(240,244,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(mx, my, 110, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4f1de'; ctx.beginPath(); ctx.arc(mx, my, 30, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(190,196,205,0.55)';
    ctx.beginPath(); ctx.arc(mx - 9, my - 6, 6, 0, 7); ctx.arc(mx + 10, my + 9, 4.5, 0, 7); ctx.fill();
  }
  // Drifting clouds.
  ctx.fillStyle = `rgba(255,246,235,${0.30 - night * 0.16})`;
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + s.time * (4 + i)) % (W + 320)) - 160;
    const cy = 52 + (i % 3) * 46;
    ellipse(ctx, cx, cy, 86, 17); ellipse(ctx, cx + 44, cy + 7, 58, 13); ellipse(ctx, cx - 48, cy + 8, 52, 12);
  }
}

function ellipse(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }

function bamboo(ctx, x, baseY, height, lean, colour, leafColour, sway) {
  ctx.strokeStyle = colour; ctx.lineWidth = 9; ctx.lineCap = 'round';
  const topX = x + lean + sway;
  ctx.beginPath(); ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + lean * 0.4, baseY - height * 0.55, topX, baseY - height); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    const t = i / 6, y = baseY - height * t, bx = x + lean * t * t + sway * t;
    ctx.beginPath(); ctx.moveTo(bx - 5, y); ctx.lineTo(bx + 5, y); ctx.stroke();
  }
  ctx.fillStyle = leafColour;
  for (let i = 0; i < 7; i++) {
    const t = 0.55 + i * 0.07;
    const lx = x + lean * t * t + sway * t, ly = baseY - height * t;
    const dir = i % 2 === 0 ? 1 : -1;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(dir * (0.5 + (i % 3) * 0.22) + sway * 0.004);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 34, -9, dir * 62, 4);
    ctx.quadraticCurveTo(dir * 30, 7, 0, 3); ctx.fill(); ctx.restore();
  }
}

function drawFarBank(ctx, s, sky, frac) {
  const night = Math.max(0, (frac - 0.6) / 0.4);
  // Layered hills.
  ctx.fillStyle = mix('#5d8577', '#232c4a', night);
  ctx.beginPath(); ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, WATER_Y - 66 - Math.sin(x * 0.006 + 2) * 38);
  ctx.lineTo(W, WATER_Y); ctx.fill();
  ctx.fillStyle = mix('#3f6b58', '#182038', night);
  ctx.beginPath(); ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, WATER_Y - 26 - Math.sin(x * 0.011) * 22);
  ctx.lineTo(W, WATER_Y); ctx.fill();
  // Far bamboo grove.
  for (let i = 0; i < 16; i++) {
    const x = 640 + i * 42 + (i % 3) * 9;
    bamboo(ctx, x, WATER_Y + 4, 150 + (i % 5) * 34, (i % 4 - 1.5) * 9,
      mix('#4a7a5c', '#1c2742', night), mix('#5d9468', '#243354', night), Math.sin(s.time * 0.7 + i) * 3);
  }
  // String of paper lanterns across the far bank — they light up at dusk.
  const lit = 0.25 + night * 0.75;
  ctx.strokeStyle = 'rgba(30,26,40,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(660, 196);
  ctx.quadraticCurveTo(960, 262, 1270, 182); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = lerp(660, 1270, t);
    const y = (1 - t) * (1 - t) * 196 + 2 * (1 - t) * t * 262 + t * t * 182 + 16;
    lantern(ctx, x, y, 13, ['#e86a4a', '#f2a65a', '#e8b64c', '#d95f6e'][i % 4], lit);
  }
  // Fireflies after dark.
  if (night > 0.1) {
    for (let i = 0; i < 26; i++) {
      const x = 380 + ((i * 211 + Math.sin(s.time * 0.4 + i * 2.3) * 60 + W) % 880);
      const y = 300 + ((i * 67) % 190) + Math.sin(s.time * 0.9 + i) * 14;
      const a = night * (0.35 + 0.65 * Math.abs(Math.sin(s.time * 1.3 + i * 1.9)));
      ctx.fillStyle = `rgba(255,236,160,${a})`;
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
    }
  }
}

function lantern(ctx, x, y, r, colour, lit) {
  if (lit > 0.3) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r * 3.4);
    g.addColorStop(0, `rgba(255,196,110,${0.5 * lit})`); g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = colour;
  ellipse(ctx, x, y, r * 0.82, r);
  ctx.strokeStyle = 'rgba(120,50,30,0.5)'; ctx.lineWidth = 1.2;
  for (const k of [-0.45, 0, 0.45]) { ctx.beginPath(); ctx.ellipse(x, y, r * 0.82 * Math.cos(k), r, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x - 4, y - r - 3, 8, 4); ctx.fillRect(x - 4, y + r - 1, 8, 4);
}

function drawWater(ctx, s, sky, frac) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, sky.water); g.addColorStop(1, sky.deep);
  ctx.fillStyle = g; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Sun/moon glitter path.
  const night = Math.max(0, (frac - 0.6) / 0.4);
  const glintX = frac > 0.55 ? 1052 : lerp(180, 1080, frac);
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 12 + i * 7;
    const spread = 26 + i * 3.4;
    const x = glintX + Math.sin(i * 12.9898) * spread + Math.sin(s.time * 1.6 + i * 2.1) * 7;
    ctx.strokeStyle = `rgba(255,${night > 0.4 ? '244,220' : '205,130'},${0.30 - i * 0.004})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x - 12 - i * 0.5, y); ctx.lineTo(x + 12 + i * 0.5, y); ctx.stroke();
  }
  // Gentle moving wavelets.
  ctx.strokeStyle = 'rgba(220,245,255,0.13)'; ctx.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const y = WATER_Y + 30 + row * 36;
    ctx.beginPath();
    for (let x = 330; x <= W; x += 26) {
      const yy = y + Math.sin(x * 0.02 + s.time * 1.4 + row * 1.7) * 2.6;
      x === 330 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Lily pads with lotus buds on the right shallows.
  const pads = [[880, 560, 44], [968, 612, 56], [1086, 552, 38], [1160, 636, 62], [792, 640, 34]];
  for (const [x, y, r] of pads) {
    const bob = Math.sin(s.time * 1.1 + x) * 2;
    ctx.fillStyle = mix('#4e8a5a', '#24404a', night);
    ctx.beginPath(); ctx.ellipse(x, y + bob, r, r * 0.36, 0, 0.35, Math.PI * 2 - 0.35); ctx.lineTo(x, y + bob); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(x, y + bob, r * 0.62, r * 0.22, 0, 0.4, Math.PI * 2 - 0.4); ctx.stroke();
  }
  lotus(ctx, 968, 596 + Math.sin(s.time * 1.1 + 968) * 2);
  lotus(ctx, 1160, 618 + Math.sin(s.time * 1.1 + 1160) * 2);
  // Reeds at the water's edge.
  for (let i = 0; i < 22; i++) {
    const x = 352 + i * 44 + (i % 3) * 8;
    if (x > 760 && x < 820) continue;
    const h = 34 + (i % 5) * 9, sway = Math.sin(s.time * 1.2 + i * 1.3) * 4;
    ctx.strokeStyle = mix('#4a7a52', '#1e3040', night); ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, WATER_Y + 16);
    ctx.quadraticCurveTo(x + sway * 0.4, WATER_Y + 16 - h * 0.6, x + sway, WATER_Y + 16 - h); ctx.stroke();
    if (i % 4 === 0) { ctx.fillStyle = '#8a5a3a'; ellipse(ctx, x + sway, WATER_Y + 12 - h, 4, 11); }
  }
}

function lotus(ctx, x, y) {
  ctx.fillStyle = '#f2a7bb';
  for (const [dx, rot] of [[-11, -0.7], [0, 0], [11, 0.7]]) {
    ctx.save(); ctx.translate(x + dx, y); ctx.rotate(rot);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-7, -14, 0, -24); ctx.quadraticCurveTo(7, -14, 0, 0); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = '#ffd968'; ctx.beginPath(); ctx.arc(x, y - 6, 4, 0, 7); ctx.fill();
}

// ---- fish portraits --------------------------------------------------------
// One painter for all ten species: shape, colours and pattern come from
// species.js, the tail beats with `swim`, and `shadow` renders the dark
// silhouette you see cruising under the surface.
export function drawFish(ctx, species, x, y, size, dir, swim, { shadow = false, alpha = 1 } = {}) {
  const L = 74 * size;                       // body length
  const depthRatio = { slim: 0.30, deep: 0.46, round: 0.52, long: 0.34, cat: 0.40, eel: 0.20, sturgeon: 0.34 }[species.shape];
  const D = L * depthRatio;
  const wag = Math.sin(swim) * 0.16;
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  const body = shadow ? 'rgba(10,26,38,0.55)' : species.body;
  const fin = shadow ? 'rgba(10,26,38,0.5)' : species.fin;
  const belly = shadow ? 'rgba(10,26,38,0.4)' : species.belly;

  // Tail fin, beating.
  ctx.fillStyle = fin;
  ctx.save(); ctx.translate(-L * 0.46, 0); ctx.rotate(wag);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.20, -D * 0.55, -L * 0.30, -D * 0.82);
  ctx.quadraticCurveTo(-L * 0.17, -D * 0.18, -L * 0.15, 0);
  ctx.quadraticCurveTo(-L * 0.17, D * 0.18, -L * 0.30, D * 0.82);
  ctx.quadraticCurveTo(-L * 0.20, D * 0.55, 0, 0); ctx.fill(); ctx.restore();
  // Dorsal fin.
  ctx.beginPath(); ctx.moveTo(-L * 0.18, -D * 0.42);
  ctx.quadraticCurveTo(L * 0.02, -D * 0.95, L * 0.22, -D * 0.40);
  ctx.quadraticCurveTo(0, -D * 0.30, -L * 0.18, -D * 0.42); ctx.fill();

  // Body: a smooth teardrop, deeper for round species, ribbon-thin for the eel.
  const bend = Math.sin(swim - 0.6) * D * 0.10;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(L * 0.52, bend * 0.3);
  ctx.bezierCurveTo(L * 0.30, -D * 0.62, -L * 0.18, -D * 0.58 + bend, -L * 0.48, bend);
  ctx.bezierCurveTo(-L * 0.18, D * 0.58 + bend, L * 0.30, D * 0.62, L * 0.52, bend * 0.3);
  ctx.fill();
  // Belly light.
  ctx.fillStyle = belly; ctx.globalAlpha = alpha * (shadow ? 0.5 : 0.85);
  ctx.beginPath();
  ctx.moveTo(L * 0.50, D * 0.10);
  ctx.bezierCurveTo(L * 0.26, D * 0.60, -L * 0.16, D * 0.56 + bend, -L * 0.44, bend + D * 0.06);
  ctx.bezierCurveTo(-L * 0.10, D * 0.26, L * 0.28, D * 0.24, L * 0.50, D * 0.10);
  ctx.fill();
  ctx.globalAlpha = alpha;

  if (!shadow) drawPattern(ctx, species, L, D, bend, swim);

  // Pectoral fin + gill curve + eye.
  ctx.fillStyle = fin;
  ctx.save(); ctx.translate(L * 0.16, D * 0.18); ctx.rotate(0.7 + Math.sin(swim * 1.4) * 0.25);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.20, D * 0.34, -L * 0.26, D * 0.52);
  ctx.quadraticCurveTo(-L * 0.06, D * 0.40, 0, 0); ctx.fill(); ctx.restore();
  ctx.strokeStyle = shadow ? 'rgba(0,0,0,0)' : 'rgba(30,40,50,0.35)'; ctx.lineWidth = Math.max(1.2, size * 1.6);
  ctx.beginPath(); ctx.arc(L * 0.30, 0, D * 0.42, -1.1, 1.1); ctx.stroke();
  if (!shadow) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.38, -D * 0.14, Math.max(2.4, D * 0.11), 0, 7); ctx.fill();
    ctx.fillStyle = '#1c2430'; ctx.beginPath(); ctx.arc(L * 0.40, -D * 0.14, Math.max(1.4, D * 0.06), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(30,40,50,0.5)'; ctx.lineWidth = Math.max(1.1, size * 1.4);
    ctx.beginPath(); ctx.arc(L * 0.50, D * 0.06, D * 0.10, 0.4, 2.2); ctx.stroke();
  }
  ctx.restore();
}

function drawPattern(ctx, species, L, D, bend, swim) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(L * 0.52, bend * 0.3);
  ctx.bezierCurveTo(L * 0.30, -D * 0.62, -L * 0.18, -D * 0.58 + bend, -L * 0.48, bend);
  ctx.bezierCurveTo(-L * 0.18, D * 0.58 + bend, L * 0.30, D * 0.62, L * 0.52, bend * 0.3);
  ctx.clip();
  const accent = species.fin;
  switch (species.pattern) {
    case 'stripe':
      ctx.fillStyle = accent; ctx.fillRect(-L * 0.5, -D * 0.10 + bend, L, D * 0.20); break;
    case 'bars':
      ctx.fillStyle = accent;
      for (let i = 0; i < 5; i++) ctx.fillRect(L * (0.28 - i * 0.17), -D, L * 0.07, D * 2);
      break;
    case 'cheek':
      ctx.fillStyle = '#2e4a73'; ctx.beginPath(); ctx.arc(L * 0.34, D * 0.05, D * 0.30, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let i = 0; i < 4; i++) ctx.fillRect(L * (0.1 - i * 0.16), -D, L * 0.05, D * 2);
      break;
    case 'scales': case 'plates': {
      ctx.strokeStyle = accent; ctx.lineWidth = 1.6;
      for (let row = -2; row <= 2; row++) for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(L * (0.36 - i * 0.15) + (row % 2) * 6, row * D * 0.24 + bend, D * 0.17, 0.3, Math.PI - 0.3);
        ctx.stroke();
      }
      break;
    }
    case 'patches':
      ctx.fillStyle = '#e07840';
      for (const [px, py, r] of [[0.24, -0.18, 0.30], [-0.05, 0.16, 0.36], [-0.32, -0.12, 0.26], [0.02, -0.34, 0.20]]) {
        ctx.beginPath(); ctx.ellipse(L * px, D * py + bend, L * r * 0.5, D * r, 0.4, 0, 7); ctx.fill();
      }
      break;
    case 'stars':
      ctx.fillStyle = '#ffe9a8';
      for (let i = 0; i < 16; i++) {
        const x = L * (0.42 - (i % 8) * 0.12), y = D * (-0.34 + Math.floor(i / 8) * 0.5 + (i % 3) * 0.12) + bend;
        star(ctx, x, y, 3.2);
      }
      ctx.fillStyle = 'rgba(242,150,140,0.55)'; ctx.fillRect(-L * 0.5, -D * 0.06 + bend, L, D * 0.13);
      break;
    case 'ribbon':
      ctx.strokeStyle = accent; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let x = -L * 0.48; x <= L * 0.5; x += 6) {
        const y = bend + Math.sin(x * 0.09 + swim) * D * 0.22;
        x === -L * 0.48 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    case 'bell':
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(L * 0.05, bend, D * 0.30, 0, 7); ctx.fill();
      ctx.fillStyle = '#d99a1f';
      ctx.beginPath(); ctx.arc(L * 0.05, bend + D * 0.08, D * 0.13, 0, 7); ctx.fill();
      break;
    default: break;
  }
  ctx.restore();
  if (species.pattern === 'whiskers') {
    ctx.strokeStyle = species.fin; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const dy of [-0.10, 0.16]) {
      ctx.beginPath(); ctx.moveTo(L * 0.50, D * dy);
      ctx.quadraticCurveTo(L * 0.72, D * (dy + 0.3), L * 0.86, D * (dy + 0.55)); ctx.stroke();
    }
  }
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

function drawShadows(ctx, s) {
  for (const f of s.shadows) {
    const species = SPECIES.find((sp) => sp.id === f.speciesId);
    drawFish(ctx, species, f.x, f.y, f.size, f.dir, f.phase * 2.2, { shadow: true, alpha: 0.8 });
  }
}

// ---- bank, dock, cat -------------------------------------------------------

function drawDockAndCat(ctx, s, frac) {
  const night = Math.max(0, (frac - 0.6) / 0.4);
  // Near bank sweeping in from the left.
  ctx.fillStyle = mix('#4a6b4e', '#16203a', night);
  ctx.beginPath(); ctx.moveTo(0, 330);
  ctx.quadraticCurveTo(240, 356, 430, WATER_Y + 26);
  ctx.quadraticCurveTo(300, 520, 190, H); ctx.lineTo(0, H); ctx.fill();
  ctx.fillStyle = mix('#5d8560', '#1c2a48', night);
  ctx.beginPath(); ctx.moveTo(0, 330);
  ctx.quadraticCurveTo(240, 356, 430, WATER_Y + 26);
  ctx.quadraticCurveTo(240, 430, 120, 470); ctx.lineTo(0, 470); ctx.fill();
  // Foreground bamboo framing the left edge.
  for (let i = 0; i < 5; i++) {
    bamboo(ctx, 16 + i * 30, H + 10, 560 + (i % 3) * 90, 26 + i * 12,
      mix('#3d6b4a', '#141f38', night), mix('#4f8a58', '#1c2c4c', night), Math.sin(s.time * 0.6 + i * 1.4) * 5);
  }
  // The three spots: dock planks, moon rocks, bamboo raft.
  drawDock(ctx, SPOTS[0], night);
  drawRocks(ctx, SPOTS[1], night);
  drawRaft(ctx, s, SPOTS[2], night);
  // Spot markers.
  SPOTS.forEach((sp, i) => {
    const active = i === s.spotIndex;
    ctx.fillStyle = active ? 'rgba(255,217,104,0.95)' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(sp.x, sp.deckY + 44, active ? 5 : 3.5, 0, 7); ctx.fill();
  });
  // Creel basket beside the cat, fuller as the day goes well.
  drawCreel(ctx, spot(s).x - 74, spot(s).deckY + 6, s.creel.length);
  // The cat's own lantern, brighter with better gear and darker skies.
  const lx = spot(s).x - 118, ly = spot(s).deckY - 26;
  lantern(ctx, lx, ly, 17, '#e86a4a', (0.35 + night * 0.65) * Math.min(1.4, lanternGlow(s) * 0.8));
  ctx.strokeStyle = 'rgba(40,30,24,0.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(lx, ly + 20); ctx.lineTo(lx, spot(s).deckY + 16); ctx.stroke();

  drawCat(ctx, s);
}

function drawDock(ctx, sp, night) {
  ctx.fillStyle = mix('#8a6544', '#3a3049', night);
  for (let i = 0; i < 6; i++) ctx.fillRect(sp.x - 96 + i * 34, sp.deckY + 8 + (i % 2) * 2, 30, 10);
  ctx.fillStyle = mix('#6e4f34', '#2c243c', night);
  ctx.fillRect(sp.x - 100, sp.deckY + 18, 212, 8);
  for (const dx of [-84, 78]) ctx.fillRect(sp.x + dx, sp.deckY + 18, 12, 74);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(sp.x, sp.deckY + 96, 120, 10, 0, 0, 7); ctx.stroke();
}

function drawRocks(ctx, sp, night) {
  const rock = mix('#7d8494', '#2c3350', night), dark = mix('#5d6474', '#212842', night);
  for (const [dx, dy, rx, ry] of [[-52, 26, 54, 28], [4, 12, 66, 38], [62, 30, 46, 25], [-4, -8, 44, 25]]) {
    ctx.fillStyle = rock; ellipse(ctx, sp.x + dx, sp.deckY + dy, rx, ry);
    ctx.fillStyle = dark; ellipse(ctx, sp.x + dx + rx * 0.25, sp.deckY + dy + ry * 0.35, rx * 0.7, ry * 0.55);
  }
  ctx.fillStyle = mix('#6f9a68', '#24354e', night);
  ellipse(ctx, sp.x - 30, sp.deckY - 30, 34, 10); ellipse(ctx, sp.x + 44, sp.deckY - 16, 26, 8);
}

function drawRaft(ctx, s, sp, night) {
  const bob = Math.sin(s.time * 1.2) * 3;
  ctx.fillStyle = mix('#a8845a', '#453a52', night);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.deckY + 16 + i * 11 + bob, 96 - i * 5, 9, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(70,48,28,0.6)'; ctx.lineWidth = 3;
  for (const dx of [-72, 72]) { ctx.beginPath(); ctx.moveTo(sp.x + dx, sp.deckY + 8 + bob); ctx.lineTo(sp.x + dx, sp.deckY + 58 + bob); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(sp.x, sp.deckY + 78 + bob, 128, 11, 0, 0, 7); ctx.stroke();
}

function drawCreel(ctx, x, y, count) {
  ctx.fillStyle = '#9a7448';
  ctx.beginPath(); ctx.moveTo(x - 26, y - 30); ctx.lineTo(x + 26, y - 30);
  ctx.lineTo(x + 19, y + 8); ctx.lineTo(x - 19, y + 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.65)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 25 + i * 2, y - 22 + i * 8); ctx.lineTo(x + 25 - i * 2, y - 22 + i * 8); ctx.stroke(); }
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(x, y - 30, 24, Math.PI, 0); ctx.stroke();
  // Tails poking out of a good day's creel.
  for (let i = 0; i < Math.min(3, count); i++) {
    ctx.fillStyle = ['#e8b64c', '#7fae5a', '#5a7fb8'][i];
    ctx.save(); ctx.translate(x - 12 + i * 12, y - 32); ctx.rotate(-0.5 + i * 0.45);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, -17); ctx.lineTo(3, -13); ctx.lineTo(10, -19); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// The little black cat: sitting, rod in paws, tail curled, red collar bell.
// Pose follows the phase — leaning back on a charge, straining on the reel.
function drawCat(ctx, s) {
  const sp = spot(s);
  const x = sp.x, y = sp.deckY + 8;
  const strain = s.phase === PHASE.REEL ? s.tension : s.phase === PHASE.CHARGE ? s.power * 0.5 : 0;
  const lean = -strain * 0.16 + Math.sin(s.time * 1.6) * 0.012;
  const excited = s.phase === PHASE.BITE || s.phase === PHASE.CATCH;
  ctx.save(); ctx.translate(x, y); ctx.rotate(lean);
  // Tail curling around, tip flicking.
  ctx.strokeStyle = '#22222c'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  const flick = Math.sin(s.time * (excited ? 7 : 2.2)) * (excited ? 9 : 4);
  ctx.beginPath(); ctx.moveTo(-16, -4);
  ctx.quadraticCurveTo(-52, 2, -58, -22 + flick * 0.4);
  ctx.quadraticCurveTo(-60, -40 + flick, -44, -46 + flick); ctx.stroke();
  // Body: a sitting pear.
  ctx.fillStyle = '#26262f';
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.bezierCurveTo(-38, -44, -26, -78, 0, -84);
  ctx.bezierCurveTo(28, -78, 36, -42, 30, 0);
  ctx.closePath(); ctx.fill();
  // Haunch + front legs + paws.
  ellipse(ctx, -20, -16, 19, 15);
  ctx.fillRect(6, -42, 11, 42); ctx.fillRect(20, -40, 11, 40);
  ellipse(ctx, 13, -2, 11, 6); ellipse(ctx, 27, -2, 11, 6);
  // Chest fluff catching lantern light.
  ctx.fillStyle = 'rgba(255,205,150,0.20)';
  ctx.beginPath(); ctx.moveTo(4, -80);
  ctx.quadraticCurveTo(24, -58, 16, -26); ctx.quadraticCurveTo(2, -48, 4, -80); ctx.fill();
  // Head with ears.
  const hy = -104 + (excited ? Math.sin(s.time * 9) * 2 : Math.sin(s.time * 1.6) * 1.2);
  ctx.fillStyle = '#26262f';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 8, hy - 16); ctx.lineTo(dir * 24, hy - 40); ctx.lineTo(dir * 30, hy - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5a68';
    ctx.beginPath();
    ctx.moveTo(dir * 14, hy - 17); ctx.lineTo(dir * 23, hy - 33); ctx.lineTo(dir * 26, hy - 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#26262f';
  }
  ctx.beginPath(); ctx.arc(2, hy, 27, 0, 7); ctx.fill();
  // Face: green eyes tracking the bobber, whiskers, tiny nose.
  const lookX = s.bobber ? Math.max(-3, Math.min(4, (s.bobber.x - x) * 0.01)) : 2;
  for (const dx of [-9, 13]) {
    ctx.fillStyle = '#a8e063';
    ctx.beginPath(); ctx.ellipse(2 + dx + lookX, hy - 3, excited ? 5.4 : 4.6, excited ? 6.4 : 5.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#14141c';
    ctx.beginPath(); ctx.ellipse(2 + dx + lookX, hy - 3, 1.7, 4.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(2 + dx + lookX + 1.6, hy - 6, 1.3, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#d98a9a';
  ctx.beginPath(); ctx.moveTo(0, hy + 6); ctx.lineTo(6, hy + 6); ctx.lineTo(3, hy + 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,245,0.75)'; ctx.lineWidth = 1.3;
  for (const dir of [-1, 1]) for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(3 + dir * 12, hy + 7 + i * 3);
    ctx.lineTo(3 + dir * (34 + i * 3), hy + 3 + i * 5); ctx.stroke();
  }
  // Red collar + brass bell.
  ctx.strokeStyle = '#c63a3a'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(2, hy + 22, 19, 0.25, Math.PI - 0.25); ctx.stroke();
  const bellSwing = Math.sin(s.time * (excited ? 8 : 2.4)) * 3;
  ctx.fillStyle = '#f2c53d';
  ctx.beginPath(); ctx.arc(3 + bellSwing, hy + 42, 6.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#b8860b'; ctx.fillRect(3 + bellSwing - 5, hy + 44, 10, 2);
  // Paws up on the rod handle.
  ctx.fillStyle = '#26262f';
  ellipse(ctx, 34, -58, 10, 8); ellipse(ctx, 46, -66, 10, 8);
  ctx.restore();

  drawRod(ctx, s, x, y, lean);
}

function rodTip(s) {
  const sp = spot(s);
  const bend = s.phase === PHASE.REEL ? 26 + s.tension * 74
    : s.phase === PHASE.BITE ? 58
    : s.phase === PHASE.CHARGE ? s.power * 34
    : s.phase === PHASE.WAIT ? 12 : 4;
  return { x: sp.x + 196 - bend * 0.55, y: sp.deckY - 168 + bend, bend };
}

function drawRod(ctx, s, catX, catY) {
  const tip = rodTip(s);
  const gripX = catX + 40, gripY = catY - 62;
  ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gripX - 16, gripY + 12); ctx.lineTo(gripX + 8, gripY - 8); ctx.stroke();
  ctx.strokeStyle = '#a8845a'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(gripX, gripY);
  ctx.quadraticCurveTo(catX + 150, catY - 176 + tip.bend * 0.35, tip.x, tip.y); ctx.stroke();
  // Reel drum.
  ctx.fillStyle = '#c9a24c'; ctx.beginPath(); ctx.arc(gripX + 12, gripY + 8, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a5a34'; ctx.beginPath(); ctx.arc(gripX + 12, gripY + 8, 3.4, 0, 7); ctx.fill();
}

function drawLineAndBobber(ctx, s) {
  const tip = rodTip(s);
  if (s.phase === PHASE.CHARGE) {
    // Aim arc preview while charging.
    const sp = spot(s);
    const reach = (sp.castMin + (sp.castMax - sp.castMin) * s.power);
    const tx = Math.min(W - 36, sp.x + reach * 0.72);
    ctx.strokeStyle = 'rgba(255,233,168,0.55)'; ctx.lineWidth = 2.4; ctx.setLineDash([3, 9]);
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = lerp(tip.x, tx, t);
      const y = lerp(tip.y, WATER_Y + 40, t) - Math.sin(t * Math.PI) * 150;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,233,168,0.8)';
    ctx.beginPath(); ctx.ellipse(tx, WATER_Y + 42, 22, 6, 0, 0, 7); ctx.stroke();
  }
  if (!s.bobber) {
    // Idle line dangling from the tip.
    ctx.strokeStyle = 'rgba(245,248,255,0.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 8, tip.y + 60, tip.x + 2, tip.y + 104); ctx.stroke();
    bobber(ctx, tip.x + 2, tip.y + 108, 0);
    return;
  }
  const b = s.bobber;
  const bobY = b.landed ? b.y + Math.sin(s.time * 2.2) * 2.4 - b.dip * 7 : b.y;
  ctx.strokeStyle = s.phase === PHASE.REEL && s.tension > 0.75 ? 'rgba(255,120,110,0.95)' : 'rgba(245,248,255,0.8)';
  ctx.lineWidth = s.phase === PHASE.REEL ? 2 : 1.6;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  const sag = s.phase === PHASE.REEL ? 6 : 46;
  ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.max(tip.y, bobY) + sag, b.x, bobY);
  ctx.stroke();
  bobber(ctx, b.x, bobY, b.dip);
  if (s.phase === PHASE.BITE) {
    // The bite reads across the whole frame: a bouncing gold "!".
    const bounce = Math.abs(Math.sin(s.time * 10)) * 14;
    ctx.font = '900 54px Georgia, serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(90,40,10,0.85)';
    ctx.strokeText('!', b.x, WATER_Y - 34 - bounce);
    ctx.fillStyle = '#ffd968'; ctx.fillText('!', b.x, WATER_Y - 34 - bounce);
    ctx.strokeStyle = 'rgba(255,217,104,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(b.x, WATER_Y + 16, 34 + Math.sin(s.time * 10) * 6, 9, 0, 0, 7); ctx.stroke();
  }
}

function bobber(ctx, x, y, dip) {
  ctx.fillStyle = '#e84a4a';
  ctx.beginPath(); ctx.arc(x, y, 7.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f7f3e8';
  ctx.beginPath(); ctx.arc(x, y, 7.5, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,30,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, 7.5, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffd968'; ctx.fillRect(x - 1.4, y - 15 - dip * 2, 2.8, 9);
}

function drawFightingFish(ctx, s) {
  const fish = s.hooked;
  const size = 0.85 + (fish.weight / fish.species.weight[1]) * 0.9;
  const leapY = fish.leap > 0 ? Math.sin(fish.leap * Math.PI) * 92 : 0;
  const y = Math.min(fish.y, WATER_Y + 44) - leapY;
  const dir = s.fishRun > 0.4 ? 1 : -1;
  ctx.save();
  if (leapY > 4) { ctx.translate(fish.x, y); ctx.rotate(dir * -0.5); ctx.translate(-fish.x, -y); }
  drawFish(ctx, fish.species, fish.x, y, size, dir, s.time * 13);
  ctx.restore();
  if (leapY <= 4) { // half-submerged thrash
    ctx.fillStyle = 'rgba(220,245,255,0.35)';
    ellipse(ctx, fish.x, WATER_Y + 18, 52 * size, 9);
  }
}

function drawEffects(ctx, s) {
  for (const r of s.ripples) {
    ctx.strokeStyle = `rgba(225,246,255,${0.5 * (1 - r.age / 1.6)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.30, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.19, 0, 0, 7); ctx.stroke();
  }
  for (const p of s.particles) {
    ctx.fillStyle = p.colour; ctx.globalAlpha = 1 - p.age / p.life;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '700 21px Georgia, serif'; ctx.textAlign = 'center';
  for (const f of s.floaters) {
    ctx.globalAlpha = 1 - f.age / 1.8;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,26,10,0.8)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.colour; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD & overlays --------------------------------------------------------

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const INK = '#f7ecd2', GOLD = '#ffd968', DIM = 'rgba(247,236,210,0.72)';

function drawHud(ctx, s, frac) {
  if (s.phase === PHASE.TITLE) return;
  // Top bar: day clock, coins, creel, bait, spot.
  ctx.fillStyle = 'rgba(14,20,34,0.62)';
  panel(ctx, 18, 14, 700, 52, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,104,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = INK;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`Day ${s.day}`, 36, 48);
  // Day dial: a little arc from dawn to night with a moving sun/moon dot.
  ctx.strokeStyle = 'rgba(247,236,210,0.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(150, 52, 30, Math.PI, 0); ctx.stroke();
  const a = Math.PI - frac * Math.PI;
  ctx.fillStyle = frac > 0.72 ? '#e8ecff' : '#ffd968';
  ctx.beginPath(); ctx.arc(150 + Math.cos(a) * 30, 52 - Math.sin(a) * 30, 6, 0, 7); ctx.fill();
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = DIM;
  ctx.fillText(frac < 0.3 ? 'morning' : frac < 0.58 ? 'afternoon' : frac < 0.8 ? 'dusk' : 'night', 192, 48);
  ctx.font = '700 19px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText(`◉ ${s.coins}`, 292, 48);
  ctx.fillStyle = INK;
  ctx.fillText(`Creel ${s.creel.length} · ${creelValue(s)}c`, 382, 48);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = DIM;
  const stock = s.baitStock[bait(s).id];
  ctx.fillText(`${bait(s).name}${stock === Infinity ? '' : ` ×${stock}`}  [B]`, 560, 48);
  // Caught counter, top right.
  ctx.fillStyle = 'rgba(14,20,34,0.62)';
  panel(ctx, W - 268, 14, 250, 52, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,104,0.4)'; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`Caught today: ${s.creel.length}`, W - 143, 48);
  // Spot + controls hint, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(14,20,34,0.55)';
  panel(ctx, 18, H - 58, 560, 42, 12); ctx.fill();
  ctx.fillStyle = INK; ctx.font = '700 16px Georgia, serif';
  ctx.fillText(`${spot(s).name} · ${spot(s).depth}`, 34, H - 31);
  ctx.fillStyle = DIM; ctx.font = '14px Georgia, serif';
  ctx.fillText('1/2/3 spot · L log & shop · P pause · M mute', 300, H - 31);

  // Context meters.
  if (s.phase === PHASE.CHARGE) meter(ctx, W / 2 - 190, H - 108, 380, 22, s.power, 'CAST POWER', '#f2a65a');
  if (s.phase === PHASE.REEL) {
    meter(ctx, W / 2 - 190, H - 140, 380, 22, Math.min(1, s.tension), 'LINE TENSION — ease off when it runs!', s.tension > 0.75 ? '#ff6a5e' : '#7fc97f');
    const progress = 1 - Math.max(0, s.distance) / Math.max(1, s.distanceMax);
    meter(ctx, W / 2 - 190, H - 104, 380, 16, progress, 'REELING IN', '#6ab8d8');
  }
  if (s.phase === PHASE.BITE) {
    meter(ctx, W / 2 - 150, H - 108, 300, 18, s.biteWindow / s.biteWindowMax, 'HOOK IT NOW!', '#ffd968');
  }
  if (s.messageTimer > 0 && s.message) {
    ctx.font = 'italic 600 21px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(s.message).width + 44;
    ctx.fillStyle = 'rgba(14,20,34,0.66)';
    panel(ctx, W / 2 - w / 2, 84, w, 42, 21); ctx.fill();
    ctx.fillStyle = INK; ctx.fillText(s.message, W / 2, 112);
  }
  // Phase prompt, bottom centre.
  const prompt = {
    [PHASE.IDLE]: 'Hold mouse / Space to charge your cast',
    [PHASE.CHARGE]: 'Release to cast!',
    [PHASE.CAST]: '…',
    [PHASE.WAIT]: 'Watch the bobber…',
    [PHASE.BITE]: 'CLICK / SPACE — HOOK IT!',
    [PHASE.REEL]: 'Hold to reel · release when it surges',
    [PHASE.CATCH]: 'Click to keep fishing',
  }[s.phase];
  if (prompt) {
    ctx.font = '700 20px Georgia, serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,16,28,0.75)';
    ctx.strokeText(prompt, W / 2, H - 66);
    ctx.fillStyle = '#fff6dd'; ctx.fillText(prompt, W / 2, H - 66);
  }
}

function meter(ctx, x, y, w, h, frac, label, colour) {
  ctx.fillStyle = 'rgba(10,16,28,0.72)';
  panel(ctx, x - 8, y - 26, w + 16, h + 38, 12); ctx.fill();
  ctx.fillStyle = INK; ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  panel(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) { panel(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill(); }
  if (label.startsWith('LINE')) { // danger zone
    ctx.fillStyle = 'rgba(255,80,70,0.5)';
    ctx.fillRect(x + w * 0.82, y, w * 0.18, h);
  }
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(10,16,32,0.34)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 76px Georgia, serif';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(30,24,16,0.8)';
  ctx.strokeText('Lantern Pond', W / 2, 150);
  const g = ctx.createLinearGradient(0, 84, 0, 156);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(1, '#f2a65a');
  ctx.fillStyle = g; ctx.fillText('Lantern Pond', W / 2, 150);
  ctx.font = 'italic 600 27px Georgia, serif'; ctx.fillStyle = '#f7ecd2';
  ctx.fillText('— the little black cat goes fishing —', W / 2, 192);
  const lines = [
    'Hold to charge a cast, release to throw. Watch the bobber:',
    'nibbles tease, the gold ! is the bite — hook it fast!',
    'Then reel with care: hold to pull, ease off when the fish surges,',
    'or the line will snap. Sell the creel, upgrade rod, line and lantern,',
    'and fill the almanac before the deep night ends the day.',
  ];
  ctx.font = '19px Georgia, serif'; ctx.fillStyle = 'rgba(247,236,210,0.92)';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 244 + i * 27));
  const pulse = 0.72 + Math.sin(s.time * 3.2) * 0.28;
  ctx.font = '800 27px Georgia, serif';
  ctx.fillStyle = `rgba(255,217,104,${pulse})`;
  ctx.fillText('Click or press Space to start Day 1', W / 2, 428);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = DIM;
  ctx.fillText('Mouse / Space cast & reel · 1/2/3 fishing spot · B bait · L log & shop · P pause · M mute', W / 2, 462);
}

function stars(ctx, x, y, n) {
  ctx.fillStyle = '#ffd968';
  for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = i < n ? 1 : 0.22;
    star(ctx, x + i * 21, y, 8.5);
  }
  ctx.globalAlpha = 1;
}

function drawCatchCard(ctx, s) {
  const c = s.lastCatch;
  const t = Math.min(1, s.catchTimer * 3);
  const pop = 1 + Math.sin(t * Math.PI) * 0.06;
  ctx.save();
  ctx.translate(W / 2 + 170, 300); ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(16,24,40,0.88)';
  panel(ctx, -230, -168, 460, 336, 22); ctx.fill();
  ctx.strokeStyle = c.species.rarity >= 4 ? '#ffd968' : 'rgba(255,217,104,0.55)';
  ctx.lineWidth = c.species.rarity >= 4 ? 3.4 : 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '800 21px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText(c.isNew ? '★ NEW SPECIES! ★' : 'CAUGHT!', 0, -128);
  // The fish itself, leaping across the card.
  const leap = Math.sin(Math.min(1, s.catchTimer * 1.6) * Math.PI) * 26;
  drawFish(ctx, c.species, 0, -52 - leap, 1.9, 1, s.time * 9);
  ctx.font = '900 37px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText(c.species.name, 0, 34);
  stars(ctx, -52, 62, c.species.rarity);
  ctx.font = '700 23px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText(`${c.weight.toFixed(2)} kg · worth ${c.value} coins${c.perfect ? ' (perfect hook +25%)' : ''}`, 0, 102);
  ctx.font = 'italic 17px Georgia, serif'; ctx.fillStyle = DIM;
  ctx.fillText(c.species.blurb, 0, 132);
  ctx.restore();
}

export const LOG_BUTTONS = []; // filled by drawLog, hit-tested by main.js

function drawLog(ctx, s) {
  LOG_BUTTONS.length = 0;
  ctx.fillStyle = 'rgba(8,12,24,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(20,28,46,0.96)';
  panel(ctx, 90, 46, W - 180, H - 92, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,104,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '900 34px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText("Fisherman's Log & Shop", 128, 102);
  ctx.font = '700 20px Georgia, serif'; ctx.fillStyle = GOLD; ctx.textAlign = 'right';
  ctx.fillText(`◉ ${s.coins} coins`, W - 128, 102);
  ctx.textAlign = 'left';
  const known = Object.keys(s.log).length;
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = DIM;
  ctx.fillText(`Almanac: ${known} of ${SPECIES.length} species · caught ${s.totals.caught} fish all-time · best: ${s.totals.bestName || '—'}`, 128, 130);

  // Almanac grid, two columns of five.
  SPECIES.forEach((species, i) => {
    const col = Math.floor(i / 5), row = i % 5;
    const x = 128 + col * 372, y = 158 + row * 82;
    const entry = s.log[species.id];
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    panel(ctx, x, y, 356, 72, 12); ctx.fill();
    if (entry) drawFish(ctx, species, x + 62, y + 38, 0.92, 1, s.time * 5 + i);
    else drawFish(ctx, species, x + 62, y + 38, 0.92, 1, 0, { shadow: true });
    ctx.font = '700 18px Georgia, serif';
    ctx.fillStyle = entry ? INK : 'rgba(247,236,210,0.4)';
    ctx.fillText(entry ? species.name : '???', x + 128, y + 30);
    ctx.font = '14px Georgia, serif'; ctx.fillStyle = DIM;
    ctx.fillText(entry ? `×${entry.count} · best ${entry.best.toFixed(2)} kg` : 'not caught yet', x + 128, y + 54);
    stars(ctx, x + 246, y + 24, species.rarity);
  });

  // Shop column on the right.
  const sx = 896;
  ctx.font = '800 22px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText('Shop', sx, 176);
  let y = 192;
  const button = (id, label, sub, cost, enabled) => {
    ctx.fillStyle = enabled ? 'rgba(255,217,104,0.16)' : 'rgba(255,255,255,0.05)';
    panel(ctx, sx, y, 256, 52, 12); ctx.fill();
    ctx.strokeStyle = enabled ? 'rgba(255,217,104,0.6)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.font = '700 16px Georgia, serif';
    ctx.fillStyle = enabled ? INK : 'rgba(247,236,210,0.42)';
    ctx.fillText(label, sx + 14, y + 23);
    ctx.font = '13px Georgia, serif'; ctx.fillStyle = DIM;
    ctx.fillText(sub, sx + 14, y + 42);
    if (cost !== null) {
      ctx.textAlign = 'right'; ctx.font = '800 16px Georgia, serif';
      ctx.fillStyle = enabled ? GOLD : 'rgba(255,217,104,0.4)';
      ctx.fillText(`${cost}c`, sx + 242, y + 32); ctx.textAlign = 'left';
    }
    if (enabled) LOG_BUTTONS.push({ id, x: sx, y, w: 256, h: 52 });
    y += 62;
  };
  button('sell', `Sell creel (${s.creel.length} fish)`, `worth ${creelValue(s)} coins`, null, s.creel.length > 0);
  for (const b of BAITS.slice(1)) {
    button(`bait:${b.id}`, `${b.name} ×3`, `stock ${s.baitStock[b.id]} · ${b.note}`, b.cost, s.coins >= b.cost);
  }
  for (const gear of GEAR) {
    const level = s.gear[gear.id];
    const next = gear.levels[level + 1];
    button(`gear:${gear.id}`, next ? `${gear.name}: ${next.name}` : `${gear.name}: ${gear.levels[level].name}`,
      next ? `now ${gear.levels[level].name}` : 'best there is', next ? next.cost : null, !!next && s.coins >= next.cost);
  }
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = DIM;
  ctx.fillText('Press L or Esc to return to the pond', 128, H - 76);
}

function drawDayEnd(ctx, s) {
  ctx.fillStyle = 'rgba(8,12,24,0.66)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(20,28,46,0.95)';
  panel(ctx, W / 2 - 300, 120, 600, 440, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,104,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 42px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText(`Day ${s.day} — the pond sleeps`, W / 2, 196);
  const rows = [
    ['Fish in the creel', `${s.creel.length}`],
    ['Creel value', `${creelValue(s)} coins`],
    ['Coins in purse', `${s.coins}`],
    ['Species in almanac', `${Object.keys(s.log).length} / ${SPECIES.length}`],
    ['Best catch ever', s.totals.bestName ? `${s.totals.bestName} (${s.totals.bestValue}c)` : '—'],
  ];
  ctx.font = '21px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const y = 262 + i * 44;
    ctx.textAlign = 'left'; ctx.fillStyle = DIM; ctx.fillText(label, W / 2 - 230, y);
    ctx.textAlign = 'right'; ctx.fillStyle = INK; ctx.fillText(value, W / 2 + 230, y);
  });
  ctx.textAlign = 'center';
  ctx.font = '800 24px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText('Press Enter for the next day (creel sells at dawn)', W / 2, 516);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,24,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 52px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText('Paused', W / 2, H / 2 - 10);
  ctx.font = '19px Georgia, serif'; ctx.fillStyle = DIM;
  ctx.fillText('P or Esc to resume · R restart day', W / 2, H / 2 + 34);
}
