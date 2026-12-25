// render: bright top-down Frostbell Valley on canvas. Big readable type, white cards,
// saturated ground — the first screen must read at a glance: place, job, danger, goal.

import {
  BREACH_HOUR, DELIVERY_ORDER, FORESTS, LANDMARKS, MILL, RIVER, ROADS, SUBTITLE, TERRACES, TITLE, VILLAGES, WORLD,
} from './config.js';
import { crackFraction, dangerLine, floodSchedule, waterLevel } from './iceDam.js';
import { drynessLabel } from './grainDryness.js';
import { PART_LABELS, CART_PARTS } from './cartDamage.js';
import { oxLabel } from './oxStamina.js';
import { GRADE_WORDS } from './deliveryGrade.js';
import { REFITS } from './refitCatalog.js';
import { seasonSummary } from './seasonLog.js';
import { formatHour } from './roadRecorder.js';
import { contextPrompt, objectiveText, targetPlace } from './world.js';
import { makeRng, clamp } from './random.js';

export const VIEW = { w: 1280, h: 800 };
const INK = '#16324f';
const PAPER = 'rgba(255,253,246,0.94)';
const ACCENT = '#e86a17';
const GOOD = '#2e9e5b';
const BAD = '#d63a2f';
const WATER = '#3d9bd6';

const decoRng = makeRng(1234);
const TUFTS = Array.from({ length: 260 }, () => ({
  x: decoRng() * WORLD.width, y: decoRng() * WORLD.height, s: 0.6 + decoRng(), hue: decoRng(),
}));
const TREES = [];
for (const f of FORESTS) {
  const n = Math.floor(f.r / 9);
  for (let i = 0; i < n; i++) {
    const a = decoRng() * Math.PI * 2, d = Math.sqrt(decoRng()) * (f.r - 18);
    TREES.push({ x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d, s: 0.75 + decoRng() * 0.7 });
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = PAPER) {
  ctx.save();
  ctx.shadowColor = 'rgba(22,50,79,0.25)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 14);
  ctx.strokeStyle = 'rgba(22,50,79,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}
function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function bar(ctx, x, y, w, h, frac, color) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(22,50,79,0.16)';
  ctx.fill();
  if (frac > 0.01) {
    rr(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}
function wrap(ctx, str, x, y, maxWidth, size, color = INK, weight = 600, lineHeight = size * 1.3) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, yy, size, color, 'left', weight);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', weight);
  return yy + lineHeight;
}

// ---------- world drawing (world coordinates, caller sets transform) ----------
function drawGround(ctx, state) {
  ctx.fillStyle = '#93d17c';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // meadow patches
  for (const t of TUFTS) {
    ctx.fillStyle = t.hue > 0.82 ? 'rgba(255,240,170,0.5)' : 'rgba(70,150,70,0.20)';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, 26 * t.s, 12 * t.s, t.hue * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // sun terraces
  ctx.save();
  ctx.beginPath();
  ctx.rect(TERRACES.x0, TERRACES.y0, TERRACES.x1 - TERRACES.x0, TERRACES.y1 - TERRACES.y0);
  ctx.clip();
  const bands = ['#b7dd7e', '#e6d489', '#a3d97b', '#eeda9a', '#b7dd7e', '#e6d489'];
  bands.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(TERRACES.x0, TERRACES.y0 + i * 36, TERRACES.x1 - TERRACES.x0, 36);
  });
  ctx.restore();
  // high ground shading east + west edges
  const grad = ctx.createLinearGradient(0, 0, WORLD.width, 0);
  grad.addColorStop(0, 'rgba(120,90,40,0.16)');
  grad.addColorStop(0.25, 'rgba(120,90,40,0)');
  grad.addColorStop(0.75, 'rgba(120,90,40,0)');
  grad.addColorStop(1, 'rgba(120,90,40,0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
}

function strokePath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
}

function drawRiver(ctx, state) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  strokePath(ctx, RIVER.points);
  ctx.strokeStyle = '#e9dcb4'; // sandy banks
  ctx.lineWidth = RIVER.halfWidth * 2 + 34;
  ctx.stroke();
  strokePath(ctx, RIVER.points);
  const wl = waterLevel(state.hour);
  ctx.strokeStyle = wl > 0.72 ? '#2b7fc2' : WATER;
  ctx.lineWidth = RIVER.halfWidth * 2 * (0.82 + wl * 0.3);
  ctx.stroke();
  // current streaks
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 5;
  ctx.setLineDash([46, 60]);
  ctx.lineDashOffset = -state.t * 60;
  strokePath(ctx, RIVER.points);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoads(ctx, state) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const road of ROADS) {
    const flooded = road.kind === 'low' && state.hour >= road.floodHour;
    strokePath(ctx, road.points);
    ctx.strokeStyle = road.kind === 'ridge' ? '#b39b78' : '#c9a86a';
    ctx.lineWidth = 62;
    ctx.stroke();
    strokePath(ctx, road.points);
    ctx.strokeStyle = flooded ? '#4aa3dc' : road.kind === 'ridge' ? '#e2d2b8' : '#f0dcab';
    ctx.lineWidth = 52;
    ctx.stroke();
    if (flooded) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 5;
      ctx.setLineDash([30, 42]);
      ctx.lineDashOffset = -state.t * 40;
      strokePath(ctx, road.points);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (road.kind === 'low') {
      // puddle warning sheen as flood hour nears
      const near = 1 - clamp((road.floodHour - state.hour) / 10, 0, 1);
      if (near > 0) {
        strokePath(ctx, road.points);
        ctx.strokeStyle = `rgba(61,155,214,${0.12 + near * 0.3})`;
        ctx.lineWidth = 40;
        ctx.stroke();
      }
    }
  }
  // ford stepping stones
  ctx.fillStyle = '#9aa5ad';
  for (let i = 0; i < 7; i++) {
    const x = 1215 + i * 26, y = 1065 + Math.sin(i * 1.7) * 16;
    ctx.beginPath();
    ctx.ellipse(x, y, 15, 10, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // stone bridge
  ctx.fillStyle = '#cfc4ae';
  ctx.fillRect(1170, 366, 290, 68);
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = 5;
  ctx.strokeRect(1170, 366, 290, 68);
  ctx.beginPath();
  for (let i = 1; i < 6; i++) { ctx.moveTo(1170 + i * 48, 366); ctx.lineTo(1170 + i * 48, 434); }
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawIceDam(ctx, state) {
  const x = 1285, y = 150;
  // melt pool behind the dam
  ctx.fillStyle = '#7cc4ea';
  ctx.beginPath();
  ctx.ellipse(x, y - 95, 150, 78, 0, 0, Math.PI * 2);
  ctx.fill();
  // ice blocks
  const rng = makeRng(99);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      const bx = x - 150 + i * 48 + (row % 2) * 22, by = y - 42 + row * 40;
      ctx.fillStyle = ['#eaf7ff', '#d3ecff', '#ffffff'][(i + row) % 3];
      rr(ctx, bx, by, 52, 44, 8);
      ctx.fill();
      ctx.strokeStyle = '#8fc3e8';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  // the crack — grows with the season
  const crack = crackFraction(state.hour);
  ctx.strokeStyle = '#1c5d8f';
  ctx.lineWidth = 3 + crack * 7;
  ctx.beginPath();
  let cx = x - 90, cy = y - 48;
  ctx.moveTo(cx, cy);
  const segs = 3 + Math.floor(crack * 6);
  for (let i = 0; i < segs; i++) {
    cx += 26 + rng() * 22;
    cy += 12 + rng() * 16;
    ctx.lineTo(cx, cy);
  }
  ctx.stroke();
  // spray where water escapes
  if (crack > 0.35) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 10; i++) {
      const sx = x + 30 + Math.sin(state.t * 6 + i * 2.1) * 26;
      const sy = y + 52 + ((state.t * 90 + i * 17) % 60);
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + (i % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHouse(ctx, x, y, s, roof) {
  ctx.fillStyle = 'rgba(22,50,79,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 20 * s, 34 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  rr(ctx, x - 26 * s, y - 14 * s, 52 * s, 36 * s, 4);
  ctx.fill();
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - 33 * s, y - 12 * s);
  ctx.lineTo(x, y - 40 * s);
  ctx.lineTo(x + 33 * s, y - 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(x - 6 * s, y + 2 * s, 12 * s, 20 * s);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x - 19 * s, y - 4 * s, 9 * s, 9 * s);
  ctx.fillRect(x + 10 * s, y - 4 * s, 9 * s, 9 * s);
}

function drawPlace(ctx, state, place) {
  const { x, y } = place;
  if (place.kind === 'mill') {
    drawHouse(ctx, x, y, 1.5, '#b5533c');
    // waterwheel
    ctx.save();
    ctx.translate(x + 58, y + 16);
    ctx.rotate(state.t * 0.7);
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
      ctx.stroke();
    }
    ctx.restore();
    // grain sacks waiting
    ctx.fillStyle = '#e8c97a';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(x - 62 + (i % 3) * 24, y + 34 + Math.floor(i / 3) * 18, 13, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (place.kind === 'market') {
    const roofs = ['#e86a17', '#2e9e5b', '#3d9bd6', '#d63a2f', '#e8b93c'];
    roofs.forEach((roof, i) => {
      const sx = x - 84 + i * 42, sy = y + (i % 2) * 44 - 10;
      ctx.fillStyle = '#fff6e0';
      ctx.fillRect(sx - 18, sy, 36, 26);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(sx - 23, sy);
      ctx.lineTo(sx, sy - 22);
      ctx.lineTo(sx + 23, sy);
      ctx.closePath();
      ctx.fill();
    });
    drawHouse(ctx, x, y - 62, 1.05, '#8a5a2b');
  } else {
    const rng = makeRng(place.x * 7 + place.y);
    const roofs = ['#b5533c', '#c96f2e', '#a34a3a', '#8a5a2b'];
    for (let i = 0; i < 5; i++) {
      const hx = x + (rng() - 0.5) * 150, hy = y + (rng() - 0.5) * 96;
      drawHouse(ctx, hx, hy, 0.85 + rng() * 0.45, roofs[i % roofs.length]);
    }
    if (place.smith) {
      // smithy chimney with smoke
      ctx.fillStyle = '#6b6f75';
      ctx.fillRect(x + 52, y - 58, 14, 34);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i++) {
        const sy = y - 70 - ((state.t * 14 + i * 16) % 44);
        ctx.beginPath();
        ctx.arc(x + 59 + Math.sin(state.t + i) * 5, sy, 7 + i * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawBellTower(ctx) {
  const x = 1080, y = 640;
  ctx.fillStyle = '#e8ddc4';
  rr(ctx, x - 22, y - 78, 44, 96, 5);
  ctx.fill();
  ctx.strokeStyle = '#a08c5f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#3d7ea6';
  ctx.beginPath();
  ctx.moveTo(x - 30, y - 76);
  ctx.lineTo(x, y - 118);
  ctx.lineTo(x + 30, y - 76);
  ctx.closePath();
  ctx.fill();
  // the Frostbell itself
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 44);
  ctx.quadraticCurveTo(x, y - 72, x + 13, y - 44);
  ctx.lineTo(x + 16, y - 36);
  ctx.lineTo(x - 16, y - 36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawTrees(ctx) {
  for (const t of TREES) {
    ctx.fillStyle = '#5d3d1e';
    ctx.fillRect(t.x - 3, t.y + 8 * t.s, 6, 12 * t.s);
    ctx.fillStyle = '#2f7d46';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 34 * t.s);
    ctx.lineTo(t.x - 17 * t.s, t.y + 12 * t.s);
    ctx.lineTo(t.x + 17 * t.s, t.y + 12 * t.s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3c9a58';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 34 * t.s);
    ctx.lineTo(t.x - 11 * t.s, t.y - 2 * t.s);
    ctx.lineTo(t.x + 11 * t.s, t.y - 2 * t.s);
    ctx.closePath();
    ctx.fill();
  }
}

function placeLabel(ctx, str, x, y, size = 25, color = INK) {
  ctx.font = `800 ${size}px "Segoe UI", system-ui, sans-serif`;
  const w = ctx.measureText(str).width + 22;
  rr(ctx, x - w / 2, y - size * 0.72, w, size * 1.44, size * 0.7);
  ctx.fillStyle = 'rgba(255,253,246,0.88)';
  ctx.fill();
  text(ctx, str, x, y + 1, size, color, 'center', 800);
}

function drawLabels(ctx, state, scale) {
  const size = clamp(25 / Math.max(scale, 0.45), 24, 46);
  placeLabel(ctx, 'THE ICE DAM — CRACKING', 1285, 262, size, BAD);
  placeLabel(ctx, MILL.name, MILL.x, MILL.y - 86, size);
  for (const v of VILLAGES) {
    const done = state.log.entries.some((e) => e.villageName === v.name);
    placeLabel(ctx, done ? `${v.name} ✓` : v.name, v.x, v.y - 92, size, done ? GOOD : INK);
  }
  placeLabel(ctx, 'Stone Bridge', 1310, 322, size * 0.85);
  placeLabel(ctx, 'Shallows Ford', 1290, 1168, size * 0.85);
  placeLabel(ctx, 'Frostbell Tower', 1080, 690, size * 0.8);
  placeLabel(ctx, 'Pinewood', 520, 300, size * 0.8);
  placeLabel(ctx, 'Sun Terraces', 1920, 688, size * 0.8);
}

function drawGuidance(ctx, state) {
  if (!state.guidance.length || state.screen === 'title') return;
  const pts = [{ x: state.cartPos.x, y: state.cartPos.y }, ...state.guidance.filter(
    (p) => Math.hypot(p.x - state.cartPos.x, p.y - state.cartPos.y) > 60,
  )];
  if (pts.length < 2) return;
  ctx.strokeStyle = 'rgba(232,106,23,0.85)';
  ctx.lineWidth = 6;
  ctx.setLineDash([4, 26]);
  ctx.lineCap = 'round';
  ctx.lineDashOffset = -state.t * 70;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const target = targetPlace(state);
  if (target) {
    const pulse = 1 + Math.sin(state.t * 4) * 0.12;
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(target.x, target.y, 62 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, '▼', target.x, target.y - 128 - Math.sin(state.t * 4) * 8, 44, ACCENT, 'center', 900);
  }
}

function drawCartAndOx(ctx, state) {
  const { x, y, angle } = state.cartPos;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // shadow
  ctx.fillStyle = 'rgba(22,50,79,0.22)';
  ctx.beginPath();
  ctx.ellipse(6, 16, 74, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  // ox (ahead, +x)
  const tired = state.ox.stamina < 30;
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.ellipse(62, 0, 34, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a06a3a';
  ctx.beginPath();
  ctx.ellipse(94, 0, 16, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8ddc4';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(88, -12); ctx.quadraticCurveTo(98, -24, 108, -22);
  ctx.moveTo(88, 12); ctx.quadraticCurveTo(98, 24, 108, 22);
  ctx.stroke();
  ctx.fillStyle = '#6e4525';
  for (const [lx, ly] of [[44, -14], [44, 14], [78, -14], [78, 14]]) {
    ctx.fillRect(lx - 4, ly - 4, 9, 9);
  }
  if (state.cart.refits.brassBell) {
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(82, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // shafts
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(6, -16); ctx.lineTo(52, -10);
  ctx.moveTo(6, 16); ctx.lineTo(52, 10);
  ctx.stroke();
  // cart bed
  ctx.fillStyle = '#b07a3f';
  rr(ctx, -52, -30, 66, 60, 7);
  ctx.fill();
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,74,33,0.55)';
  ctx.lineWidth = 3;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-52 + i * 16, -30);
    ctx.lineTo(-52 + i * 16, 30);
    ctx.stroke();
  }
  // seed sacks
  const sacks = Math.min(state.grain.sacks, 12);
  for (let i = 0; i < sacks; i++) {
    const sx = -42 + (i % 4) * 16, sy = -19 + Math.floor(i / 4) * 19;
    const wet = clamp(state.grain.moisture / 70, 0, 1);
    ctx.fillStyle = state.cart.refits.oiledSacks ? '#7d9b57' : `rgb(${232 - wet * 70},${201 - wet * 60},${122 - wet * 40})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 10, 8.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,74,33,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // wheels
  for (const wy of [-36, 36]) {
    ctx.fillStyle = state.cart.refits.ironRims ? '#4a4f55' : '#7a4a21';
    ctx.beginPath();
    ctx.arc(-18, wy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8ddc4';
    ctx.beginPath();
    ctx.arc(-18, wy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // driver
  if (state.player.mode === 'cart') {
    ctx.fillStyle = '#2e6da4';
    ctx.beginPath();
    ctx.arc(2, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath();
    ctx.arc(4, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e86a17';
    ctx.beginPath();
    ctx.ellipse(4, 0, 10, 10, 0, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fill();
  }
  ctx.restore();
  if (tired) text(ctx, '💤', x + 70, y - 44, 26, INK, 'center');
}

function drawPlayer(ctx, state) {
  if (state.player.mode === 'cart') return;
  const { x, y, facing } = state.player;
  ctx.fillStyle = 'rgba(22,50,79,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6da4';
  rr(ctx, x - 10, y - 8, 20, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(x, y - 16, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e86a17';
  ctx.beginPath();
  ctx.ellipse(x + facing * 2, y - 21, 12, 6, 0, Math.PI, Math.PI * 2);
  ctx.fill();
}

export function drawWorld(ctx, state, scale) {
  drawGround(ctx, state);
  drawRoads(ctx, state);
  drawRiver(ctx, state);
  // bridge deck above water
  ctx.fillStyle = '#d8cbb0';
  ctx.fillRect(1170, 366, 290, 68);
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = 5;
  ctx.strokeRect(1170, 366, 290, 68);
  drawIceDam(ctx, state);
  drawTrees(ctx);
  drawBellTower(ctx);
  drawPlace(ctx, state, MILL);
  for (const v of VILLAGES) drawPlace(ctx, state, v);
  drawGuidance(ctx, state);
  drawCartAndOx(ctx, state);
  drawPlayer(ctx, state);
  drawLabels(ctx, state, scale);
}

// ---------- HUD ----------
function drawMinimap(ctx, state, x, y, w) {
  const h = (w * WORLD.height) / WORLD.width;
  panel(ctx, x - 8, y - 8, w + 16, h + 16);
  const sx = (wx) => x + (wx / WORLD.width) * w;
  const sy = (wy) => y + (wy / WORLD.height) * h;
  ctx.save();
  rr(ctx, x, y, w, h, 8);
  ctx.clip();
  ctx.fillStyle = '#a8dc92';
  ctx.fillRect(x, y, w, h);
  ctx.lineCap = 'round';
  for (const road of ROADS) {
    const flooded = road.kind === 'low' && state.hour >= road.floodHour;
    ctx.beginPath();
    road.points.forEach(([px, py], i) => (i ? ctx.lineTo(sx(px), sy(py)) : ctx.moveTo(sx(px), sy(py))));
    ctx.strokeStyle = flooded ? '#2b7fc2' : '#e8d3a2';
    ctx.lineWidth = flooded ? 5 : 4;
    ctx.stroke();
  }
  ctx.beginPath();
  RIVER.points.forEach(([px, py], i) => (i ? ctx.lineTo(sx(px), sy(py)) : ctx.moveTo(sx(px), sy(py))));
  ctx.strokeStyle = WATER;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx(1285) - 9, sy(150) - 5, 18, 10);
  ctx.strokeStyle = BAD;
  ctx.lineWidth = 2;
  ctx.strokeRect(sx(1285) - 9, sy(150) - 5, 18, 10);
  for (const p of [MILL, ...VILLAGES]) {
    ctx.fillStyle = '#b5533c';
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const target = targetPlace(state);
  if (target) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx(target.x), sy(target.y), 9 + Math.sin(state.t * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(sx(state.cartPos.x), sy(state.cartPos.y), 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(sx(state.cartPos.x), sy(state.cartPos.y), 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state) {
  // top-left: clock + dam
  panel(ctx, 16, 14, 392, 104);
  text(ctx, formatHour(state.hour), 34, 40, 30, INK, 'left', 900);
  text(ctx, `🪙 ${state.coins}   🌾 hay ${state.hay}`, 34, 72, 21, INK, 'left', 800);
  text(ctx, 'ICE DAM', 250, 32, 16, BAD, 'left', 900);
  bar(ctx, 250, 46, 140, 14, state.hour / BREACH_HOUR, state.hour > 44 ? BAD : ACCENT);
  text(ctx, `breaks in ${(BREACH_HOUR - state.hour).toFixed(1)}h`, 250, 76, 17, BAD, 'left', 800);
  text(ctx, dangerLine(state.hour), 34, 100, 16.5, '#8a4a00', 'left', 700);

  // top-center objective
  const obj = objectiveText(state);
  ctx.font = '800 21px "Segoe UI", system-ui, sans-serif';
  const ow = ctx.measureText(obj).width + 44;
  const ox = Math.max(422, VIEW.w / 2 - ow / 2);
  panel(ctx, ox, 14, ow, 48, 'rgba(255,244,214,0.96)');
  text(ctx, `🎯 ${obj}`, ox + ow / 2, 39, 21, INK, 'center', 800);

  // right status stack
  const x = VIEW.w - 316, y = 14, w = 300;
  panel(ctx, x, y, w, 252);
  text(ctx, 'SEED GRAIN', x + 18, y + 26, 17, INK, 'left', 900);
  if (state.grain.sacks > 0) {
    const m = state.grain.moisture;
    bar(ctx, x + 18, y + 42, w - 36, 18, m / 100, m < 25 ? GOOD : m < 45 ? '#e8b93c' : BAD);
    text(ctx, `${state.grain.sacks} sacks · moisture ${Math.round(m)} (${drynessLabel(m)})`, x + 18, y + 78, 18, INK, 'left', 700);
  } else {
    text(ctx, 'cart empty — load at the mill', x + 18, y + 54, 18, '#5a6b7a', 'left', 700);
  }
  text(ctx, 'CART', x + 18, y + 108, 17, INK, 'left', 900);
  CART_PARTS.forEach((part, i) => {
    const yy = y + 128 + i * 26;
    text(ctx, PART_LABELS[part], x + 18, yy, 16.5, INK, 'left', 700);
    const d = state.cart.damage[part];
    bar(ctx, x + 96, yy - 8, w - 160, 15, d / 100, d < 35 ? GOOD : d < 65 ? '#e8b93c' : BAD);
    text(ctx, `${Math.round(d)}`, x + w - 18, yy, 16.5, INK, 'right', 800);
  });
  text(ctx, `BRAMBLE THE OX — ${oxLabel(state.ox)}`, x + 18, y + 214, 17, INK, 'left', 900);
  bar(ctx, x + 18, y + 228, w - 36, 16, state.ox.stamina / 100,
    state.ox.stamina > 30 ? GOOD : state.ox.stamina > 12 ? '#e8b93c' : BAD);

  drawMinimap(ctx, state, VIEW.w - 252, VIEW.h - 178, 236);

  // bottom-left controls + context
  panel(ctx, 16, VIEW.h - 96, 560, 82);
  const prompt = contextPrompt(state);
  text(ctx, prompt || (state.player.mode === 'cart' ? 'Driving the ox-cart' : 'On foot — E climbs onto the cart'),
    34, VIEW.h - 70, 20, ACCENT, 'left', 900);
  text(ctx, 'WASD/arrows move · E interact · F feed hay · R rest 2h · B refits · M map',
    34, VIEW.h - 38, 16.5, INK, 'left', 600);

  if (state.message && state.t < state.messageUntilT) {
    ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
    const mw = ctx.measureText(state.message).width + 48;
    panel(ctx, VIEW.w / 2 - mw / 2, VIEW.h - 158, mw, 46, 'rgba(22,50,79,0.92)');
    text(ctx, state.message, VIEW.w / 2, VIEW.h - 134, 20, '#ffffff', 'center', 800);
  }
}

// ---------- screens ----------
function drawTitle(ctx, state) {
  ctx.fillStyle = '#a8dc92';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // map on the right
  const mapW = 700, mapH = (mapW * WORLD.height) / WORLD.width;
  const mapX = VIEW.w - mapW - 24, mapY = 92;
  panel(ctx, mapX - 10, mapY - 10, mapW + 20, mapH + 20);
  ctx.save();
  rr(ctx, mapX, mapY, mapW, mapH, 10);
  ctx.clip();
  ctx.translate(mapX, mapY);
  const scale = mapW / WORLD.width;
  ctx.scale(scale, scale);
  const savedScreen = state.screen;
  state.screen = 'title';
  drawWorld(ctx, state, scale);
  state.screen = savedScreen;
  ctx.restore();
  text(ctx, 'Flooded low road turns blue · orange ring = your goal', mapX + mapW / 2, mapY + mapH + 34, 17, INK, 'center', 700);

  // left column
  const x = 36;
  text(ctx, TITLE, x, 58, 52, INK, 'left', 900);
  text(ctx, 'the seed-grain road', x, 100, 26, ACCENT, 'left', 800);
  let y = wrap(ctx, SUBTITLE, x, 140, 470, 20, INK, 650, 27);
  y += 8;
  const bullets = [
    '🚜 Drive the ox-cart (or walk) — WASD / arrows, E to load, deliver, mount.',
    '🌊 The ice dam cracks every hour. Low road floods, then the ford is gone.',
    '🛤️ Every crossing: fast wet ford vs slow dry ridge bridge — prices shown.',
    '🌾 Wet grain grades down. Worn cart slows. Tired ox stops. All interlocked.',
    '🪙 Earn coins, fit refits (B at mill/market), repair at village smiths.',
    '⏰ Sow all 5 villages before the dam breaks at hour 66.',
  ];
  for (const b of bullets) y = wrap(ctx, b, x, y + 4, 478, 18.5, INK, 600, 24) + 6;

  // flood schedule + season log
  y += 4;
  panel(ctx, x, y, 486, 118);
  text(ctx, 'FLOOD CLOCK', x + 18, y + 24, 17, BAD, 'left', 900);
  floodSchedule(state.hour).forEach((s, i) => {
    text(ctx, `${s.flooded ? '🌊' : '🕐'} ${s.name}: ${s.flooded ? 'FLOODED' : `floods in ${s.hoursLeft.toFixed(1)}h`}`,
      x + 18, y + 52 + i * 26, 17.5, s.flooded ? BAD : INK, 'left', 700);
  });
  const sum = seasonSummary(state.log, state.log.entries.length, DELIVERY_ORDER.length);
  text(ctx, `Season: ${sum.delivered}/${sum.target} delivered · grades ${sum.grades} · earned ${sum.earned} coins`,
    x + 18, y + 104, 16.5, INK, 'left', 700);

  const blink = Math.sin(state.t * 3.2) > -0.25;
  if (blink) {
    panel(ctx, x, VIEW.h - 74, 486, 54, 'rgba(22,50,79,0.94)');
    text(ctx, state.log.entries.length === 0 ? 'Press ENTER to start the season' : 'Press ENTER to return to the road',
      x + 243, VIEW.h - 47, 22, '#ffffff', 'center', 900);
  }
}

function drawChoice(ctx, state) {
  ctx.fillStyle = 'rgba(22,50,79,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const card = state.choiceCard;
  if (!card) return;
  const w = 880, x = (VIEW.w - w) / 2;
  const optionH = 144;
  const h = 128 + card.options.length * (optionH + 14) + 30;
  const y = (VIEW.h - h) / 2;
  panel(ctx, x, y, w, h);
  text(ctx, card.title, VIEW.w / 2, y + 42, 34, INK, 'center', 900);
  text(ctx, card.warning, VIEW.w / 2, y + 82, 19, '#8a4a00', 'center', 700);
  text(ctx, `${formatHour(state.hour)} · dam breaks in ${(BREACH_HOUR - state.hour).toFixed(1)}h · moisture ${Math.round(state.grain.moisture)} · Bramble ${Math.round(state.ox.stamina)}`,
    VIEW.w / 2, y + 110, 17, INK, 'center', 700);
  card.options.forEach((option, i) => {
    const oy = y + 128 + i * (optionH + 14);
    const fill = option.disabled ? 'rgba(220,224,228,0.95)' : i === 0 ? 'rgba(214,240,255,0.97)' : i === 1 ? 'rgba(255,241,214,0.97)' : 'rgba(226,246,226,0.97)';
    panel(ctx, x + 28, oy, w - 56, optionH, fill);
    text(ctx, `${i + 1}`, x + 66, oy + optionH / 2, 44, option.disabled ? '#8a949c' : ACCENT, 'center', 900);
    text(ctx, option.name, x + 104, oy + 30, 23, option.disabled ? '#8a949c' : INK, 'left', 900);
    option.lines.forEach((line, li) => {
      text(ctx, `• ${line}`, x + 104, oy + 60 + li * 23, 18.5,
        line.startsWith('WARNING') ? BAD : INK, 'left', 650);
    });
  });
  text(ctx, 'Press 1, 2 or 3', VIEW.w / 2, y + h - 24, 18, INK, 'center', 800);
}

function drawRefitGrid(ctx, state, x, y, w) {
  text(ctx, 'REFITS — press number to fit (mill & market work)', x, y, 19, INK, 'left', 900);
  const colW = (w - 16) / 2;
  REFITS.forEach((item, i) => {
    const cx = x + (i % 2) * (colW + 16);
    const cy = y + 22 + Math.floor(i / 2) * 74;
    const owned = state.cart.refits[item.id];
    const afford = state.coins >= item.price;
    panel(ctx, cx, cy, colW, 64, owned ? 'rgba(214,245,220,0.97)' : afford ? PAPER : 'rgba(238,238,238,0.9)');
    text(ctx, `${i + 1}. ${item.name}`, cx + 14, cy + 20, 18, owned ? GOOD : INK, 'left', 900);
    text(ctx, owned ? 'FITTED ✓' : `${item.price} coins`, cx + colW - 14, cy + 20, 17,
      owned ? GOOD : afford ? ACCENT : BAD, 'right', 900);
    wrap(ctx, item.effect, cx + 14, cy + 44, colW - 28, 15, '#41566b', 600, 18);
  });
  return y + 22 + 3 * 74;
}

function drawSettlement(ctx, state) {
  ctx.fillStyle = 'rgba(22,50,79,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 960, x = (VIEW.w - w) / 2, y = 22, h = VIEW.h - 44;
  panel(ctx, x, y, w, h);
  if (state.screen === 'shop') {
    text(ctx, '🛠️ REFIT SHOP', VIEW.w / 2, y + 48, 36, INK, 'center', 900);
    text(ctx, `Coins: ${state.coins} · gear changes the systems, not just the paint`, VIEW.w / 2, y + 90, 19, INK, 'center', 700);
    drawRefitGrid(ctx, state, x + 40, y + 150, w - 80);
    text(ctx, 'Press ENTER to head back out', VIEW.w / 2, y + h - 40, 21, ACCENT, 'center', 900);
    return;
  }
  const s = state.lastSettlement;
  if (!s) return;
  text(ctx, `DELIVERED TO ${s.village.name.toUpperCase()}`, VIEW.w / 2, y + 40, 32, INK, 'center', 900);
  // grade badge
  ctx.fillStyle = { S: '#f2c14e', A: GOOD, B: '#3d9bd6', C: '#e8b93c', D: BAD }[s.grade];
  ctx.beginPath();
  ctx.arc(x + 118, y + 138, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(22,50,79,0.4)';
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, s.grade, x + 118, y + 140, 66, '#ffffff', 'center', 900);
  text(ctx, `score ${s.score}/100`, x + 118, y + 216, 18, INK, 'center', 800);
  let yy = wrap(ctx, GRADE_WORDS[s.grade], x + 204, y + 104, w - 250, 21, INK, 700, 28);
  text(ctx, `Paid ${s.pay} coins · moisture ${Math.round(s.moisture)} (${drynessLabel(s.moisture)}) · ${s.hoursOnRoad.toFixed(1)}h on the road · coins now ${state.coins}`,
    x + 204, yy + 8, 19, ACCENT, 'left', 900);
  // score parts
  const parts = [['Dryness', s.parts.dryness, 62], ['Speed', s.parts.time, 26], ['Cart intact', s.parts.cart, 12]];
  parts.forEach(([label, value, max], i) => {
    const py = y + 196 + i * 30;
    text(ctx, label, x + 204, py, 17, INK, 'left', 700);
    bar(ctx, x + 330, py - 9, 300, 17, value / max, GOOD);
    text(ctx, `${value}/${max}`, x + 648, py, 17, INK, 'left', 800);
  });
  // road recorder
  const ry = y + 292;
  text(ctx, 'ROAD RECORDER — this trip', x + 40, ry, 18, INK, 'left', 900);
  const events = s.events.slice(-5);
  events.forEach((e, i) => {
    text(ctx, `${formatHour(e.hour)}  ${e.text}`, x + 40, ry + 28 + i * 24, 16.5, '#41566b', 'left', 600);
  });
  drawRefitGrid(ctx, state, x + 40, ry + 156, w - 80);
  const done = state.phase === 'done';
  text(ctx, done ? 'All villages sown! Press ENTER for the season verdict' : 'Press ENTER — back to the mill for the next load',
    VIEW.w / 2, y + h - 30, 21, ACCENT, 'center', 900);
}

function drawSeasonEnd(ctx, state) {
  ctx.fillStyle = 'rgba(22,50,79,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 820, x = (VIEW.w - w) / 2, y = 110, h = 560;
  panel(ctx, x, y, w, h);
  const r = state.seasonResult || { won: false, delivered: 0, target: 5, coins: 0, earned: 0 };
  text(ctx, r.won ? '🌱 THE VALLEY WILL SOW' : '🌊 THE DAM HAS BROKEN', VIEW.w / 2, y + 64, 42,
    r.won ? GOOD : BAD, 'center', 900);
  wrap(ctx, r.won
    ? 'Every village has dry seed in the barn before the meltwater took the low road. Frostbell rings over green fields.'
    : 'The ice dam gave way and the low road is a river. The villages that got seed will sow; the rest wait for the water to fall.',
  x + 60, y + 122, w - 120, 20, INK, 650, 28);
  const sum = seasonSummary(state.log, r.delivered, r.target);
  const lines = [
    `Delivered: ${r.delivered} of ${r.target} villages`,
    `Grades: ${sum.grades}`,
    `Coins earned: ${r.earned} · coins in purse: ${r.coins}`,
    `Distance driven: ${Math.round(state.stats.distance)} paces · fordings: ${state.stats.fordings} · flood-road hours: ${state.stats.floodHours.toFixed(1)}`,
    `Rests: ${state.stats.rests} · smith repairs: ${state.stats.repairs}`,
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW.w / 2, y + 238 + i * 36, 21, INK, 'center', 750));
  state.log.entries.forEach((e, i) => {
    text(ctx, `${e.villageName}: grade ${e.grade} (${e.score}) — ${e.pay} coins, moisture ${e.moisture}`,
      VIEW.w / 2, y + 436 + i * 28, 17.5, '#41566b', 'center', 650);
  });
  text(ctx, 'Reload the page to play another thaw season', VIEW.w / 2, y + h - 36, 18, ACCENT, 'center', 800);
}

export function render(ctx, state) {
  ctx.fillStyle = '#7fb8e8';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  // camera follows the cart (or player on foot)
  const focus = state.player.mode === 'cart' ? state.cartPos : state.player;
  const scale = 1.12;
  const camX = clamp(focus.x - VIEW.w / scale / 2, 0, WORLD.width - VIEW.w / scale);
  const camY = clamp(focus.y - VIEW.h / scale / 2, 0, WORLD.height - VIEW.h / scale);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-camX, -camY);
  drawWorld(ctx, state, scale);
  ctx.restore();
  drawHud(ctx, state);
  if (state.screen === 'choice') drawChoice(ctx, state);
  if (state.screen === 'settlement' || state.screen === 'shop') drawSettlement(ctx, state);
  if (state.screen === 'seasonEnd') drawSeasonEnd(ctx, state);
}
