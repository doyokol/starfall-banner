// Canvas rendering for Starfall Banner. Everything is drawn with vector
// shapes and gradients — no image assets — at a fixed logical 1280x800 that
// main.js scales to fit the window.

import { BOARD_W, BOARD_H, CLASSES, CHAPTERS } from './config.js';
import { terrainAt, objectiveText, starsFor, scoreFor, living } from './state.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TILE = 76;
export const BOARD_X = 28;
export const BOARD_Y = 96;
export const PANEL_X = 892;

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}

export function tileAt(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

// Stable per-tile pseudo-random for decoration that never flickers.
function hash2(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color) {
  ctx.font = `500 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, size, color, 'left', '500');
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) text(ctx, line, x, cy, size, color, 'left', '500');
  return cy + lineHeight;
}

const TERRAIN_COLORS = {
  '.': ['#3d5a3a', '#46663f'],
  'f': ['#2c4a30', '#33543a'],
  'h': ['#6b5b3e', '#78684a'],
  'F': ['#5d5a6e', '#6a6780'],
  '~': ['#24506e', '#2b5d82'],
  '^': ['#4c4c58', '#5a5a68'],
};

function drawTerrainTile(ctx, battle, x, y, time) {
  const ch = battle.map[y][x];
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const [c1, c2] = TERRAIN_COLORS[ch];
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, (x + y) % 2 ? c1 : c2);
  grad.addColorStop(1, (x + y) % 2 ? c2 : c1);
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);

  if (ch === '.') {
    ctx.strokeStyle = 'rgba(180,230,160,0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const gx = px + 10 + hash2(x, y, i) * (TILE - 20);
      const gy = py + 14 + hash2(y, x, i + 9) * (TILE - 24);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx + 4, gy);
      ctx.lineTo(gx + 6, gy - 8);
      ctx.stroke();
    }
  } else if (ch === 'f') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 16 + hash2(x, y, i + 20) * (TILE - 32);
      const ty = py + 20 + hash2(y, x, i + 30) * (TILE - 34);
      const s = 11 + hash2(x, y, i + 40) * 6;
      ctx.fillStyle = '#5a4028';
      ctx.fillRect(tx - 2, ty + s * 0.55, 4, 8);
      ctx.fillStyle = i % 2 ? '#1f3d26' : '#26502f';
      ctx.beginPath();
      ctx.moveTo(tx, ty - s);
      ctx.lineTo(tx - s * 0.75, ty + s * 0.7);
      ctx.lineTo(tx + s * 0.75, ty + s * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(140,220,150,0.35)';
      ctx.beginPath();
      ctx.moveTo(tx, ty - s);
      ctx.lineTo(tx - s * 0.34, ty - s * 0.1);
      ctx.lineTo(tx + s * 0.1, ty - s * 0.1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (ch === 'h') {
    ctx.fillStyle = 'rgba(255,230,180,0.16)';
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2, py + TILE * 0.62, TILE * 0.36, TILE * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,44,24,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 14, py + TILE - 16);
    ctx.lineTo(px + TILE / 2, py + 20);
    ctx.lineTo(px + TILE - 14, py + TILE - 16);
    ctx.stroke();
  } else if (ch === 'F') {
    ctx.fillStyle = '#7c7890';
    roundRect(ctx, px + 12, py + 16, TILE - 24, TILE - 28, 5);
    ctx.fill();
    ctx.fillStyle = '#918da6';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 14 + i * 13, py + 10, 9, 10);
    ctx.fillStyle = '#3a3750';
    roundRect(ctx, px + TILE / 2 - 7, py + TILE - 34, 14, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + 30, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(170,225,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 18 + i * 20;
      const wob = Math.sin(time / 700 + x + i * 1.7) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 10 + wob, wy);
      ctx.quadraticCurveTo(px + TILE / 2, wy - 6, px + TILE - 10 - wob, wy);
      ctx.stroke();
    }
  } else if (ch === '^') {
    ctx.fillStyle = '#6d6d7d';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 10);
    ctx.lineTo(px + TILE / 2, py + 8);
    ctx.lineTo(px + TILE - 8, py + TILE - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eef2f8';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 11, py + 26);
    ctx.lineTo(px + TILE / 2, py + 8);
    ctx.lineTo(px + TILE / 2 + 11, py + 26);
    ctx.lineTo(px + TILE / 2 + 4, py + 21);
    ctx.lineTo(px + TILE / 2 - 3, py + 27);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(10,14,20,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawUnit(ctx, unit, px, py, ui, time) {
  const cls = CLASSES[unit.cls];
  const bob = unit.side === 'player' && !unit.acted && ui.screen === 'battle'
    ? Math.sin(time / 420 + unit.id) * 2
    : 0;
  const cy = py + bob;
  const dim = unit.acted && unit.side === 'player';

  // Shadow and side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(px, py + 26, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = unit.side === 'player' ? '#2f7fd0' : '#c23b4e';
  ctx.beginPath();
  ctx.ellipse(px, py + 23, 25, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body token.
  const bodyGrad = ctx.createRadialGradient(px - 8, cy - 14, 6, px, cy, 30);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.25, cls.color);
  bodyGrad.addColorStop(1, shade(cls.color, -55));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(px, cy, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = dim ? 'rgba(30,34,44,0.85)' : '#141a26';
  ctx.stroke();

  // Class glyph and a tiny weapon mark.
  text(ctx, cls.glyph, px, cy + 1, 26, '#141a26', 'center', '800');
  if (unit.boss) {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(px - 12, cy - 26);
    ctx.lineTo(px - 12, cy - 36);
    ctx.lineTo(px - 4, cy - 29);
    ctx.lineTo(px, cy - 39);
    ctx.lineTo(px + 5, cy - 29);
    ctx.lineTo(px + 12, cy - 36);
    ctx.lineTo(px + 12, cy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a6a1c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  if (dim) {
    ctx.fillStyle = 'rgba(16,20,30,0.45)';
    ctx.beginPath();
    ctx.arc(px, cy, 25, 0, Math.PI * 2);
    ctx.fill();
  }

  // HP bar.
  const w = 52;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,14,20,0.75)';
  roundRect(ctx, px - w / 2, py + 29, w, 8, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#6fe07a' : frac > 0.25 ? '#ffc94d' : '#ff5a5a';
  if (frac > 0) {
    roundRect(ctx, px - w / 2 + 1, py + 30, (w - 2) * frac, 6, 3);
    ctx.fill();
  }
  text(ctx, `${unit.hp}`, px + w / 2 + 4, py + 33, 12, '#eef3fa', 'left', '700');
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount);
  const g = clamp(((n >> 8) & 0xff) + amount);
  const b = clamp((n & 0xff) + amount);
  return `rgb(${r},${g},${b})`;
}

function drawButton(ctx, btn, ui) {
  const hover = ui.hoverButton === btn.id;
  const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
  if (!btn.enabled) {
    grad.addColorStop(0, '#39404f');
    grad.addColorStop(1, '#2b303c');
  } else if (btn.primary) {
    grad.addColorStop(0, hover ? '#ffc94d' : '#f2b63c');
    grad.addColorStop(1, hover ? '#e89b2e' : '#d98a24');
  } else {
    grad.addColorStop(0, hover ? '#4b5a75' : '#3d4a63');
    grad.addColorStop(1, hover ? '#3a4763' : '#2f3a52');
  }
  ctx.fillStyle = grad;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, btn.size || 19,
    btn.primary && btn.enabled ? '#2a1c05' : btn.enabled ? '#f2f6fc' : '#8b94a5', 'center', '700');
}

function drawButtons(ctx, ui) {
  for (const btn of ui.buttons) drawButton(ctx, btn, ui);
}

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(22,28,42,0.92)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,220,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (title) text(ctx, title, x + 16, y + 22, 15, '#9fb6d8', 'left', '700');
}

function drawUnitCard(ctx, battle, unit, x, y, w) {
  const cls = CLASSES[unit.cls];
  panelBox(ctx, x, y, w, 168, unit.side === 'player' ? 'YOUR UNIT' : 'ENEMY');
  ctx.fillStyle = cls.color;
  ctx.beginPath();
  ctx.arc(x + 40, y + 66, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#141a26';
  ctx.stroke();
  text(ctx, cls.glyph, x + 40, y + 67, 24, '#141a26', 'center', '800');
  text(ctx, unit.name, x + 76, y + 52, 23, '#f2f6fc', 'left', '800');
  text(ctx, cls.name + (unit.boss ? ' · Leader' : ''), x + 76, y + 78, 15, '#9fb6d8');
  const ground = terrainAt(battle, unit.x, unit.y);
  const range = cls.range[0] === cls.range[1] ? `${cls.range[0]}` : `${cls.range[0]}–${cls.range[1]}`;
  const stats = [
    ['HP', `${unit.hp}/${unit.maxHp}`],
    ['ATK', `${cls.atk}`],
    ['DEF', `${cls.def}${ground.def ? ` +${ground.def}` : ''}`],
    ['MOV', `${cls.mov}`],
    ['RNG', range],
    ['Ground', ground.name],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + 18 + (i % 3) * ((w - 30) / 3);
    const sy = y + 112 + Math.floor(i / 3) * 30;
    text(ctx, label, sx, sy, 12, '#7e92b4', 'left', '700');
    text(ctx, value, sx + 52, sy, 16, '#eef3fa', 'left', '700');
  });
}

function drawForecast(ctx, battle, ui, x, y, w) {
  const f = ui.forecast;
  if (!f) return;
  panelBox(ctx, x, y, w, 118, 'COMBAT FORECAST');
  const a = f.attacker;
  const d = f.defender;
  text(ctx, `${a.name} → ${d.name}`, x + 16, y + 48, 18, '#f2f6fc', 'left', '700');
  const kill = f.hit.damage >= d.hp;
  text(ctx, `${f.hit.damage} dmg · ${f.hit.hit}% hit · ${f.hit.crit}% crit${f.hit.charge ? ' · CHARGE' : ''}`,
    x + 16, y + 74, 16, kill ? '#ffd76a' : '#cfe0f4', 'left', '600');
  if (kill) text(ctx, 'Lethal if it lands!', x + w - 16, y + 74, 15, '#ffd76a', 'right', '700');
  if (f.counter) {
    text(ctx, `Counter: ${f.counter.damage} dmg · ${f.counter.hit}% hit`,
      x + 16, y + 98, 15, '#f0a8b4', 'left', '600');
  } else {
    text(ctx, 'No counterattack.', x + 16, y + 98, 15, '#8fe3a8', 'left', '600');
  }
}

function drawBattle(ctx, battle, ui, time) {
  // Backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#131b2e');
  bg.addColorStop(1, '#0d1322');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Header.
  text(ctx, 'STARFALL BANNER', 28, 34, 26, '#ffd76a', 'left', '800');
  text(ctx, battle.chapter.title, 28, 64, 16, '#9fb6d8', 'left', '600');
  const phaseLabel = battle.phase === 'player'
    ? `Turn ${battle.turn} — Your phase`
    : battle.phase === 'enemy' ? `Turn ${battle.turn} — Enemy phase` : '';
  text(ctx, phaseLabel, 560, 34, 21, battle.phase === 'player' ? '#8fe3a8' : '#f0a8b4', 'center', '800');
  text(ctx, objectiveText(battle.chapter), 560, 62, 15, '#9fb6d8', 'center', '600');
  text(ctx, `Foes left: ${living(battle, 'enemy').length} · Company: ${living(battle, 'player').length}/5`,
    1252, 34, 16, '#cfe0f4', 'right', '700');

  // Board frame.
  ctx.fillStyle = '#0a0f1c';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, BOARD_W * TILE + 16, BOARD_H * TILE + 16, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  if (ui.shake > 0) {
    ctx.translate((Math.random() - 0.5) * ui.shake, (Math.random() - 0.5) * ui.shake);
  }
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) drawTerrainTile(ctx, battle, x, y, time);
  }

  // Threat overlay (enemy danger) under move highlights.
  if (ui.threat) {
    ctx.fillStyle = 'rgba(255,70,90,0.20)';
    for (const key of ui.threat) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // Reachable tiles.
  if (ui.reachable) {
    for (const node of ui.reachable.values()) {
      const px = BOARD_X + node.x * TILE;
      const py = BOARD_Y + node.y * TILE;
      ctx.fillStyle = 'rgba(80,170,255,0.34)';
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(160,215,255,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
    }
  }
  // Targetable tiles.
  if (ui.targetTiles) {
    for (const t of ui.targetTiles) {
      const px = BOARD_X + t.x * TILE;
      const py = BOARD_Y + t.y * TILE;
      ctx.strokeStyle = ui.mode === 'target-heal' ? '#7dffb0' : '#ff5a6e';
      ctx.lineWidth = 3.5;
      roundRect(ctx, px + 5, py + 5, TILE - 10, TILE - 10, 10);
      ctx.stroke();
    }
  }
  // Hover / cursor.
  const focus = ui.hoverTile || ui.cursor;
  if (focus) {
    const px = BOARD_X + focus.x * TILE;
    const py = BOARD_Y + focus.y * TILE;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    roundRect(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8);
    ctx.stroke();
  }
  if (ui.selected) {
    const { px, py } = tileCenter(ui.selected.x, ui.selected.y);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 32 + Math.sin(time / 200) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Units, back row first.
  const sorted = [...battle.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const pos = ui.renderPos.get(unit.id);
    const { px, py } = pos || tileCenter(unit.x, unit.y);
    drawUnit(ctx, unit, px, py, ui, time);
  }

  // Particles and floating numbers.
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 500));
    text(ctx, f.str, f.x, f.y, f.size, f.color, 'center', '800');
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Side panel.
  const focusUnit = ui.forecast?.defender || ui.hoverUnit || ui.selected;
  if (focusUnit && focusUnit.alive) {
    drawUnitCard(ctx, battle, focusUnit, PANEL_X, 96, 360);
  } else {
    panelBox(ctx, PANEL_X, 96, 360, 168, 'ORDERS');
    wrapText(ctx, ui.hint || 'Select a blue-ringed unit to move it. Hover any unit to inspect it; hover an enemy to see its threat range.',
      PANEL_X + 16, 140, 328, 24, 16, '#cfe0f4');
  }
  if (ui.forecast) drawForecast(ctx, battle, ui, PANEL_X, 276, 360);

  // Battle log.
  const logY = ui.forecast ? 406 : 276;
  panelBox(ctx, PANEL_X, logY, 360, 196, 'BATTLE LOG');
  const lines = battle.log.slice(-6);
  lines.forEach((line, i) => {
    wrapText(ctx, line, PANEL_X + 16, logY + 48 + i * 25, 330, 25, 14.5, i === lines.length - 1 ? '#eef3fa' : '#93a8c8');
  });

  drawButtons(ctx, ui);

  // Phase banner.
  if (ui.banner && ui.bannerUntil > time) {
    const remain = ui.bannerUntil - time;
    const alpha = Math.min(1, remain / 350, (1400 - remain) / 250 + 0.2);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    ctx.fillRect(0, 330, 892, 92);
    text(ctx, ui.banner, 446, 376, 44, ui.bannerColor || '#ffd76a', 'center', '800');
    ctx.globalAlpha = 1;
  }

  // Footer hints.
  text(ctx, 'Click: select / move / confirm · Right-click or Esc: cancel · E: end turn · N: next unit · H: help · M: mute',
    28, 752, 14.5, '#7e92b4', 'left', '500');
  if (ui.muted) text(ctx, 'Muted', 1252, 752, 14.5, '#f0a8b4', 'right', '700');
}

function drawSky(ctx, time) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#0b1026');
  bg.addColorStop(0.55, '#1a2447');
  bg.addColorStop(1, '#2c3a5e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 130; i++) {
    const x = hash2(i, 7) * VIEW_W;
    const y = hash2(i, 13) * 520;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time / 900 + i));
    ctx.globalAlpha = tw * 0.9;
    ctx.fillStyle = '#e8f0ff';
    ctx.beginPath();
    ctx.arc(x, y, hash2(i, 29) * 1.8 + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Falling star.
  const sx = ((time / 14) % 1600) - 200;
  const sy = 60 + ((time / 14) % 1600) * 0.22;
  const grad = ctx.createLinearGradient(sx, sy, sx - 130, sy - 42);
  grad.addColorStop(0, 'rgba(255,240,200,0.95)');
  grad.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx - 130, sy - 42);
  ctx.stroke();
  // Hills silhouette.
  ctx.fillStyle = '#141d33';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= VIEW_W; x += 80) {
    ctx.lineTo(x, 610 + Math.sin(x / 190) * 46 + hash2(x, 3) * 18);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0d1425';
  ctx.beginPath();
  ctx.moveTo(0, 710);
  for (let x = 0; x <= VIEW_W; x += 80) {
    ctx.lineTo(x, 690 + Math.cos(x / 230) * 30 + hash2(x, 5) * 14);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawBannerFlag(ctx, cx, cy, time) {
  const wave = Math.sin(time / 380) * 7;
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 150, cy + 150);
  ctx.lineTo(cx - 150, cy - 150);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(cx - 150, cy - 158, 10, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(cx - 150, cy - 140, cx + 170, cy - 20);
  grad.addColorStop(0, '#b02a44');
  grad.addColorStop(1, '#7e1d36');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - 146, cy - 142);
  ctx.quadraticCurveTo(cx, cy - 158 + wave, cx + 168, cy - 118 + wave * 1.6);
  ctx.lineTo(cx + 128, cy - 62 + wave);
  ctx.lineTo(cx + 168, cy - 8 + wave * 1.4);
  ctx.quadraticCurveTo(cx, cy - 34 - wave, cx - 146, cy - 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Star emblem.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  const ex = cx - 30;
  const ey = cy - 78 + wave * 0.4;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 17 : 40;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const x = ex + Math.cos(a) * r;
    const y = ey + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawTitle(ctx, ui, time) {
  drawSky(ctx, time);
  drawBannerFlag(ctx, 640, 345, time);
  text(ctx, 'STARFALL BANNER', 640, 104, 84, '#ffd76a', 'center', '800');
  text(ctx, 'A turn-based tactics tale in three chapters', 640, 158, 24, '#cfe0f4', 'center', '600');
  wrapText(ctx, 'Lead five companions across ford, hill and river gate. Mind the forests, hold the forts, and bring the stolen banner home.',
    400, 512, 480, 27, 18, '#a9bedd');
  text(ctx, 'Chapters', 963, 564, 15, '#9fb6d8', 'center', '700');
  if (ui.progress > 0) {
    text(ctx, `Campaign progress: chapter ${Math.min(ui.progress + 1, 3)} unlocked · best score ${ui.bestScore}`,
      640, 560, 16, '#8fe3a8', 'center', '700');
  }
  drawButtons(ctx, ui);
  text(ctx, 'Mouse, touch or keyboard · sound on first click · M to mute', 640, 762, 15, '#7e92b4', 'center', '500');
}

function drawIntro(ctx, battle, ui, time) {
  drawSky(ctx, time);
  panelBox(ctx, 290, 180, 700, 400, '');
  text(ctx, battle.chapter.title, 640, 248, 40, '#ffd76a', 'center', '800');
  wrapText(ctx, battle.chapter.intro, 370, 312, 540, 30, 20, '#e6eefb');
  text(ctx, `Objective: ${objectiveText(battle.chapter)}`, 640, 402, 20, '#8fe3a8', 'center', '700');
  text(ctx, `Par ${battle.chapter.par} turns for the speed star · lose nobody for the flawless star`,
    640, 438, 16, '#9fb6d8', 'center', '600');
  const roster = battle.units.filter((u) => u.side === 'enemy')
    .map((u) => CLASSES[u.cls].name).join(' · ');
  wrapText(ctx, `Enemy: ${roster}`, 370, 482, 540, 25, 15, '#f0a8b4');
  drawButtons(ctx, ui);
}

function drawEnd(ctx, battle, ui, time) {
  drawBattle(ctx, battle, {
    ...ui, buttons: [], banner: null, cursor: null, hoverTile: null,
    hoverUnit: null, selected: null, reachable: null, threat: null,
    targetTiles: null, forecast: null,
  }, time);
  ctx.fillStyle = 'rgba(8,11,20,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panelBox(ctx, 340, 150, 600, 470, '');
  if (ui.screen === 'victory' || ui.screen === 'campaign') {
    text(ctx, ui.screen === 'campaign' ? 'THE BANNER IS HOME' : 'VICTORY', 640, 216, 52, '#ffd76a', 'center', '800');
    const stars = starsFor(battle);
    for (let i = 0; i < 3; i++) {
      text(ctx, i < stars ? '★' : '☆', 580 + i * 60, 282, 54, i < stars ? '#ffd76a' : '#5a6a86', 'center', '800');
    }
    text(ctx, `Turns ${battle.turn} (par ${battle.chapter.par}) · Foes felled ${battle.kills} · Company lost ${battle.losses}`,
      640, 336, 19, '#e6eefb', 'center', '600');
    text(ctx, `Chapter score ${scoreFor(battle)} · Campaign score ${ui.campaignScore}`,
      640, 372, 19, '#8fe3a8', 'center', '700');
    if (ui.screen === 'campaign') {
      wrapText(ctx, 'Vex is beaten and the starfall banner flies over the river gate again. The company rests — until the next horn sounds.',
        420, 420, 440, 27, 17, '#cfe0f4');
    }
  } else {
    text(ctx, 'THE COMPANY FALLS', 640, 226, 46, '#f0a8b4', 'center', '800');
    wrapText(ctx, 'The banner slips into the river mist. Regroup, rethink the ground, and try the chapter again — the ford will keep.',
      420, 300, 440, 28, 18, '#cfe0f4');
    text(ctx, `Survived to turn ${battle.turn} · Foes felled ${battle.kills}`, 640, 392, 18, '#9fb6d8', 'center', '600');
  }
  drawButtons(ctx, ui);
}

function drawHelp(ctx, ui, time) {
  drawSky(ctx, time);
  panelBox(ctx, 240, 70, 800, 660, '');
  text(ctx, 'HOW TO PLAY', 640, 122, 40, '#ffd76a', 'center', '800');
  const lines = [
    ['Goal', 'Win each chapter objective: rout the enemy, or fell their leader. Lose all five companions and the chapter is lost.'],
    ['Your phase', 'Click a unit, then a blue tile to move. After moving choose Attack, an ability, or Wait. Right-click/Esc undoes a move before you act. Press E or End Turn when everyone has acted.'],
    ['Combat', 'The forecast is exact: damage, hit chance and crit chance. Defenders counter if you stand inside their range — archers cannot counter up close.'],
    ['Ground', 'Forest: +2 defence, attackers −20% hit, slow to cross. Hill: +1 defence and +1 range for ranged units. Fort: +2 defence and heals 4 HP each turn. River: impassable. Mountain: +3 defence, very slow.'],
    ['Company', 'Bram the Knight anchors the line. Sella the Lancer charges for +3 after moving 3+ tiles. Wren the Archer shoots 2–3 tiles. Odile the Mage lobs a fireball that splashes neighbours. Pell the Cleric mends 10 HP.'],
    ['Enemy', 'Foes hunt soft targets, finish wounded units and prefer cover. Hover an enemy to see every tile it threatens next phase.'],
    ['Stars', 'One for victory, one for beating par, one for losing nobody. Score carries across the campaign.'],
    ['Keys', 'Arrows/WASD move the cursor, Enter confirms, Esc cancels, N next unit, E end turn, H help, M mute.'],
  ];
  let y = 172;
  for (const [head, body] of lines) {
    text(ctx, head, 292, y, 18, '#ffd76a', 'left', '800');
    y = wrapText(ctx, body, 420, y, 560, 24, 16.5, '#e6eefb') + 12;
  }
  drawButtons(ctx, ui);
}

export function draw(ctx, battle, ui, time) {
  if (ui.screen === 'title') drawTitle(ctx, ui, time);
  else if (ui.screen === 'help') drawHelp(ctx, ui, time);
  else if (ui.screen === 'intro') drawIntro(ctx, battle, ui, time);
  else if (ui.screen === 'victory' || ui.screen === 'defeat' || ui.screen === 'campaign') drawEnd(ctx, battle, ui, time);
  else drawBattle(ctx, battle, ui, time);
}

export { CHAPTERS };
