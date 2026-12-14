// Starfall Banner — game controller. Owns the screen state machine, player
// input, animation sequencing and the enemy phase; rules live in state.js
// and drawing in render.js.

import { CLASSES, CHAPTERS } from './config.js';
import {
  createBattle, reachable, pathTo, threatTiles, forecast, counterForecast,
  exchange, healAlly, fireball, beginPhase, checkEnd, planEnemyMove,
  canHitFrom, unitAt, living, scoreFor, terrainAt,
} from './state.js';
import { draw, tileAt, tileCenter, VIEW_W, VIEW_H, PANEL_X } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { actionForKey, toLogical } from './input.js';
import { shotFromQuery } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const SAVE_KEY = 'starfall-banner-save-v1';
const save = loadSave();

const ui = {
  screen: 'title',
  mode: 'idle', // idle | selected | menu | target-attack | target-heal | target-fire
  buttons: [],
  hoverButton: null,
  hoverTile: null,
  hoverUnit: null,
  cursor: { x: 0, y: 3 },
  selected: null,
  reachable: null,
  threat: null,
  targetTiles: null,
  forecast: null,
  hint: null,
  floaters: [],
  particles: [],
  renderPos: new Map(),
  banner: null,
  bannerColor: '#ffd76a',
  bannerUntil: 0,
  shake: 0,
  muted: false,
  progress: save.progress,
  bestScore: save.bestScore,
  campaignScore: 0,
};

let battle = null;
let chapterIndex = 0;
let busy = false;
let origin = null; // selected unit's tile before its move, for undo
let shotMode = false;
let shotTime = 1600;

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { progress: 0, bestScore: 0, ...JSON.parse(raw) };
  } catch { /* private mode etc. — play without saving */ }
  return { progress: 0, bestScore: 0 };
}

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ progress: save.progress, bestScore: save.bestScore }));
  } catch { /* ignore */ }
  ui.progress = save.progress;
  ui.bestScore = save.bestScore;
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function logLine(msg) {
  battle.log.push(msg);
  announce(msg);
}

function showBanner(text, color = '#ffd76a') {
  ui.banner = text;
  ui.bannerColor = color;
  ui.bannerUntil = performance.now() + 1400;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, shotMode ? 0 : ms));

// --- Battle lifecycle -------------------------------------------------------

function startChapter(index, { intro = true, seed = 1 } = {}) {
  chapterIndex = index;
  battle = createBattle(index, seed + index * 31);
  ui.selected = null;
  ui.reachable = null;
  ui.threat = null;
  ui.targetTiles = null;
  ui.forecast = null;
  ui.mode = 'idle';
  ui.floaters = [];
  ui.particles = [];
  ui.renderPos.clear();
  ui.hint = null;
  origin = null;
  ui.screen = intro ? 'intro' : 'battle';
  announce(`${battle.chapter.title}. ${battle.chapter.intro}`);
  refreshButtons();
}

function finishBattle(result) {
  ui.selected = null;
  ui.reachable = null;
  ui.targetTiles = null;
  ui.forecast = null;
  ui.mode = 'idle';
  if (result === 'won') {
    const gained = scoreFor(battle);
    ui.campaignScore += gained;
    if (chapterIndex + 1 > save.progress) save.progress = chapterIndex + 1;
    if (ui.campaignScore > save.bestScore) save.bestScore = ui.campaignScore;
    persist();
    ui.screen = chapterIndex === CHAPTERS.length - 1 ? 'campaign' : 'victory';
    sfx.victory();
    announce(`Victory! Chapter score ${gained}.`);
  } else {
    ui.screen = 'defeat';
    sfx.defeat();
    announce('The company falls. Try the chapter again.');
  }
  refreshButtons();
}

// --- Animation helpers ------------------------------------------------------

async function animateMove(unit, path) {
  if (path.length < 2) return;
  sfx.move();
  const perTile = shotMode ? 0 : 150;
  for (let i = 1; i < path.length; i++) {
    const from = tileCenter(path[i - 1].x, path[i - 1].y);
    const to = tileCenter(path[i].x, path[i].y);
    const start = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const t = perTile === 0 ? 1 : Math.min(1, (now - start) / perTile);
        ui.renderPos.set(unit.id, {
          px: from.px + (to.px - from.px) * t,
          py: from.py + (to.py - from.py) * t - Math.sin(t * Math.PI) * 7,
        });
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }
  ui.renderPos.delete(unit.id);
}

async function animateLunge(attacker, defender) {
  const a = tileCenter(attacker.x, attacker.y);
  const d = tileCenter(defender.x, defender.y);
  const dx = Math.sign(d.px - a.px) * 20;
  const dy = Math.sign(d.py - a.py) * 20;
  ui.renderPos.set(attacker.id, { px: a.px + dx, py: a.py + dy });
  await sleep(130);
  ui.renderPos.delete(attacker.id);
  await sleep(90);
}

function burst(x, y, color, count = 16, speed = 130) {
  const { px, py } = tileCenter(x, y);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.75);
    ui.particles.push({
      x: px, y: py,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 50,
      r: 2 + Math.random() * 3.5,
      color, life: 620, maxLife: 620,
    });
  }
}

function floater(unit, str, color, size = 26) {
  const { px, py } = tileCenter(unit.x, unit.y);
  ui.floaters.push({ x: px, y: py - 42, str, color, size, life: 1150 });
}

async function playEvents(events) {
  for (const ev of events) {
    const target = ev.defender;
    if (ev.type === 'miss') {
      floater(target, 'MISS', '#cfe0f4', 22);
      sfx.miss();
      logLine(`${ev.attacker.name} swings at ${target.name} — missed!`);
    } else if (ev.type === 'heal') {
      floater(target, `+${-ev.damage}`, '#7dffb0');
      burst(target.x, target.y, '#7dffb0', 12, 80);
      sfx.heal();
      if (ev.attacker.id !== target.id) {
        logLine(`${ev.attacker.name} mends ${target.name} for ${-ev.damage} HP.`);
      }
    } else if (ev.type === 'fire') {
      floater(target, `${ev.damage}`, '#ffb04d', 28);
      burst(target.x, target.y, '#ff8a3c', 22, 170);
      logLine(`Fireball sears ${target.name} for ${ev.damage}.`);
    } else {
      floater(target, ev.crit ? `${ev.damage}!` : `${ev.damage}`, ev.crit ? '#ffd76a' : '#ffffff', ev.crit ? 34 : 27);
      burst(target.x, target.y, ev.crit ? '#ffd76a' : '#e0655a', ev.crit ? 24 : 15);
      ui.shake = ev.crit ? 9 : 5;
      if (ev.crit) sfx.crit(); else sfx.hit();
      logLine(`${ev.attacker.name} hits ${target.name} for ${ev.damage}${ev.crit ? ' — critical!' : '.'}`);
    }
    if (ev.died) {
      burst(target.x, target.y, CLASSES[target.cls].color, 30, 190);
      floater(target, 'FALLEN', '#f0a8b4', 24);
      sfx.death();
      logLine(`${target.name} has fallen.`);
    }
    await sleep(ev.type === 'fire' ? 260 : 430);
  }
  ui.shake = 0;
}

// --- Player actions ---------------------------------------------------------

function selectUnit(unit) {
  ui.selected = unit;
  ui.mode = 'selected';
  ui.reachable = reachable(battle, unit);
  ui.targetTiles = null;
  ui.forecast = null;
  ui.threat = null;
  ui.cursor = { x: unit.x, y: unit.y };
  ui.hint = `${unit.name} the ${CLASSES[unit.cls].name}. ${CLASSES[unit.cls].blurb} Choose a blue tile to move.`;
  sfx.select();
  refreshButtons();
}

function deselect() {
  ui.selected = null;
  ui.mode = 'idle';
  ui.reachable = null;
  ui.targetTiles = null;
  ui.forecast = null;
  ui.hint = null;
  origin = null;
  refreshButtons();
}

async function moveSelectedTo(node) {
  const unit = ui.selected;
  origin = { x: unit.x, y: unit.y };
  const path = pathTo(node);
  unit.movedTiles = node.cost;
  unit.x = node.x;
  unit.y = node.y;
  ui.reachable = null;
  ui.mode = 'menu';
  busy = true;
  await animateMove(unit, path);
  busy = false;
  ui.hint = `${unit.name} has moved. Attack, use an ability, wait — or undo the move.`;
  refreshButtons();
}

function attackTargets(unit) {
  return living(battle, 'enemy')
    .filter((e) => canHitFrom(battle, unit, unit.x, unit.y, e))
    .map((e) => ({ x: e.x, y: e.y, unit: e }));
}

function healTargets(unit) {
  return living(battle, 'player')
    .filter((a) => a.hp < a.maxHp && Math.abs(a.x - unit.x) + Math.abs(a.y - unit.y) <= 2)
    .map((a) => ({ x: a.x, y: a.y, unit: a }));
}

function fireTiles(unit) {
  const tiles = [];
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < 1 || d > 2) continue;
      const x = unit.x + dx;
      const y = unit.y + dy;
      if (x < 0 || y < 0 || x > 10 || y > 7) continue;
      const splash = living(battle, 'enemy')
        .some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1);
      if (splash) tiles.push({ x, y });
    }
  }
  return tiles;
}

async function endUnitTurn(unit) {
  unit.acted = true;
  deselect();
  const result = checkEnd(battle);
  if (result) {
    finishBattle(result);
    return;
  }
  if (living(battle, 'player').every((u) => u.acted)) {
    await enemyPhase();
  } else {
    refreshButtons();
  }
}

async function playerAttack(defender) {
  const attacker = ui.selected;
  busy = true;
  ui.targetTiles = null;
  ui.forecast = null;
  await animateLunge(attacker, defender);
  await playEvents(exchange(battle, attacker, defender));
  busy = false;
  await endUnitTurn(attacker);
}

async function playerHeal(ally) {
  const cleric = ui.selected;
  busy = true;
  ui.targetTiles = null;
  await playEvents([healAlly(battle, cleric, ally)]);
  busy = false;
  await endUnitTurn(cleric);
}

async function playerFireball(tile) {
  const mage = ui.selected;
  busy = true;
  ui.targetTiles = null;
  ui.forecast = null;
  sfx.fire();
  burst(tile.x, tile.y, '#ffb04d', 34, 230);
  ui.shake = 8;
  await sleep(200);
  await playEvents(fireball(battle, mage, tile.x, tile.y));
  ui.shake = 0;
  busy = false;
  await endUnitTurn(mage);
}

// --- Enemy phase ------------------------------------------------------------

async function enemyPhase() {
  if (checkEnd(battle)) {
    finishBattle(battle.phase);
    return;
  }
  battle.phase = 'enemy';
  deselect();
  showBanner('ENEMY PHASE', '#f0a8b4');
  sfx.enemyTurn();
  logLine(`Turn ${battle.turn} — the enemy moves.`);
  refreshButtons();
  await sleep(750);
  await playEvents(beginPhase(battle, 'enemy'));

  for (const enemy of living(battle, 'enemy')) {
    if (!enemy.alive || battle.phase !== 'enemy') continue;
    const plan = planEnemyMove(battle, enemy);
    const path = pathTo(plan.node);
    enemy.movedTiles = plan.node.cost;
    enemy.x = plan.node.x;
    enemy.y = plan.node.y;
    ui.cursor = { x: enemy.x, y: enemy.y };
    busy = true;
    await animateMove(enemy, path);
    if (plan.target && plan.target.alive
      && canHitFrom(battle, enemy, enemy.x, enemy.y, plan.target)) {
      await animateLunge(enemy, plan.target);
      await playEvents(exchange(battle, enemy, plan.target));
    }
    enemy.acted = true;
    busy = false;
    const result = checkEnd(battle);
    if (result) {
      finishBattle(result);
      return;
    }
    await sleep(160);
  }

  battle.turn++;
  battle.phase = 'player';
  showBanner(`TURN ${battle.turn}`, '#8fe3a8');
  sfx.turn();
  logLine(`Turn ${battle.turn} — your phase.`);
  await playEvents(beginPhase(battle, 'player'));
  const first = living(battle, 'player').find((u) => !u.acted);
  if (first) ui.cursor = { x: first.x, y: first.y };
  refreshButtons();
}

// --- Buttons ----------------------------------------------------------------

function refreshButtons() {
  const b = [];
  const add = (id, label, x, y, w, h, opts = {}) => {
    b.push({ id, label, x, y, w, h, enabled: opts.enabled !== false, primary: !!opts.primary, size: opts.size });
  };

  if (ui.screen === 'title') {
    add('start', save.progress > 0 ? 'New Campaign — Chapter I' : 'Begin Chapter I', 490, 586, 300, 56, { primary: true });
    if (save.progress > 0 && save.progress < CHAPTERS.length) {
      add('continue', `Continue — Chapter ${save.progress + 1}`, 490, 654, 300, 50);
    }
    add('help', 'How to Play', save.progress > 0 && save.progress < CHAPTERS.length ? 490 : 490,
      save.progress > 0 && save.progress < CHAPTERS.length ? 716 : 654, 300, 46);
    for (let i = 0; i < CHAPTERS.length; i++) {
      add(`chapter-${i}`, `${i + 1}`, 880 + i * 62, 586, 52, 52, { enabled: i <= save.progress, size: 22 });
    }
    if (save.progress > 0) {
      // chapter select label drawn via hint text position; keep buttons only
    }
  } else if (ui.screen === 'help') {
    add('back-title', 'Back', 540, 664, 200, 50, { primary: true });
  } else if (ui.screen === 'intro') {
    add('to-battle', 'To Battle', 520, 612, 240, 56, { primary: true });
    add('back-title', 'Back', 520, 680, 240, 44);
  } else if (ui.screen === 'victory') {
    add('next-chapter', `On to Chapter ${chapterIndex + 2}`, 490, 452, 300, 56, { primary: true });
    add('replay', 'Replay Chapter', 490, 520, 300, 46);
    add('back-title', 'Title', 490, 578, 300, 46);
  } else if (ui.screen === 'campaign') {
    add('back-title', 'Return to Title', 490, 492, 300, 56, { primary: true });
    add('replay', 'Replay Final Chapter', 490, 560, 300, 46);
  } else if (ui.screen === 'defeat') {
    add('retry', 'Try the Chapter Again', 480, 452, 320, 56, { primary: true });
    add('back-title', 'Title', 520, 522, 240, 46);
  } else if (ui.screen === 'battle') {
    const playerTurn = battle.phase === 'player' && !busy;
    add('end-turn', 'End Turn (E)', PANEL_X, 612, 360, 52, { primary: true, enabled: playerTurn });
    add('help-battle', 'Help', PANEL_X, 676, 112, 44, { enabled: !busy });
    add('restart', 'Restart', PANEL_X + 124, 676, 112, 44, { enabled: playerTurn });
    add('mute', ui.muted ? 'Unmute' : 'Mute', PANEL_X + 248, 676, 112, 44);

    if (ui.mode === 'menu' && ui.selected) {
      const unit = ui.selected;
      const cls = CLASSES[unit.cls];
      let y = 428;
      add('act-attack', `Attack (${attackTargets(unit).length})`, 28, y, 230, 48,
        { primary: true, enabled: attackTargets(unit).length > 0 });
      y += 56;
      if (cls.ability === 'heal') {
        add('act-heal', `Mend (${healTargets(unit).length})`, 28, y, 230, 48,
          { enabled: healTargets(unit).length > 0 });
        y += 56;
      }
      if (cls.ability === 'fireball') {
        add('act-fire', 'Fireball', 28, y, 230, 48, { enabled: fireTiles(unit).length > 0 });
        y += 56;
      }
      add('act-wait', 'Wait', 28, y, 230, 48);
      y += 56;
      add('act-undo', 'Undo Move', 28, y, 230, 48);
    }
    if (ui.mode.startsWith('target-')) {
      add('act-cancel', 'Cancel', 28, 652, 230, 48);
    }
  }
  ui.buttons = b;
}

async function onButton(id) {
  if (busy && ui.screen === 'battle') return;
  if (id === 'start') {
    ui.campaignScore = 0;
    sfx.confirm();
    startChapter(0);
  } else if (id === 'continue') {
    sfx.confirm();
    startChapter(Math.min(save.progress, CHAPTERS.length - 1));
  } else if (id.startsWith('chapter-')) {
    sfx.confirm();
    startChapter(Number(id.slice(8)));
  } else if (id === 'help' || id === 'help-battle') {
    ui.returnScreen = ui.screen;
    ui.screen = 'help';
    sfx.select();
    refreshButtons();
  } else if (id === 'back-title') {
    if (ui.returnScreen === 'battle' && battle && battle.phase === 'player') {
      ui.screen = 'battle';
    } else {
      ui.screen = 'title';
    }
    ui.returnScreen = null;
    sfx.cancel();
    refreshButtons();
  } else if (id === 'to-battle') {
    ui.screen = 'battle';
    showBanner('YOUR PHASE', '#8fe3a8');
    sfx.turn();
    refreshButtons();
  } else if (id === 'next-chapter') {
    sfx.confirm();
    startChapter(chapterIndex + 1);
  } else if (id === 'replay' || id === 'retry') {
    sfx.confirm();
    startChapter(chapterIndex);
  } else if (id === 'restart') {
    sfx.cancel();
    startChapter(chapterIndex, { intro: false });
  } else if (id === 'mute') {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
    refreshButtons();
  } else if (id === 'end-turn') {
    if (battle.phase !== 'player') return;
    deselect();
    await enemyPhase();
  } else if (id === 'act-attack') {
    ui.mode = 'target-attack';
    ui.targetTiles = attackTargets(ui.selected);
    ui.hint = 'Choose a highlighted enemy. The forecast shows exact odds.';
    sfx.select();
    refreshButtons();
  } else if (id === 'act-heal') {
    ui.mode = 'target-heal';
    ui.targetTiles = healTargets(ui.selected);
    ui.hint = 'Choose a wounded ally to mend for 10 HP.';
    sfx.select();
    refreshButtons();
  } else if (id === 'act-fire') {
    ui.mode = 'target-fire';
    ui.targetTiles = fireTiles(ui.selected);
    ui.hint = 'Choose where the fireball lands — it splashes every foe beside that tile.';
    sfx.select();
    refreshButtons();
  } else if (id === 'act-wait') {
    sfx.confirm();
    await endUnitTurn(ui.selected);
  } else if (id === 'act-undo') {
    const unit = ui.selected;
    if (origin) {
      unit.x = origin.x;
      unit.y = origin.y;
      unit.movedTiles = 0;
    }
    sfx.cancel();
    selectUnit(unit);
  } else if (id === 'act-cancel') {
    ui.mode = 'menu';
    ui.targetTiles = null;
    ui.forecast = null;
    sfx.cancel();
    refreshButtons();
  }
}

// --- Pointer and keyboard ---------------------------------------------------

function buttonAt(px, py) {
  return ui.buttons.find((btn) => btn.enabled
    && px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) || null;
}

async function onTileClick(tile) {
  if (!battle || ui.screen !== 'battle' || busy || battle.phase !== 'player') return;
  const occupant = unitAt(battle, tile.x, tile.y);

  if (ui.mode === 'idle') {
    if (occupant && occupant.side === 'player' && !occupant.acted) selectUnit(occupant);
    return;
  }
  if (ui.mode === 'selected') {
    if (occupant && occupant.side === 'player' && !occupant.acted && occupant.id !== ui.selected.id) {
      selectUnit(occupant);
      return;
    }
    const node = ui.reachable.get(`${tile.x},${tile.y}`);
    if (node) await moveSelectedTo(node);
    else if (tile.x === ui.selected.x && tile.y === ui.selected.y) {
      origin = { x: tile.x, y: tile.y };
      ui.selected.movedTiles = 0;
      ui.reachable = null;
      ui.mode = 'menu';
      refreshButtons();
    } else {
      deselect();
    }
    return;
  }
  if (ui.mode === 'target-attack') {
    const target = ui.targetTiles.find((t) => t.x === tile.x && t.y === tile.y);
    if (target) await playerAttack(target.unit);
    return;
  }
  if (ui.mode === 'target-heal') {
    const target = ui.targetTiles.find((t) => t.x === tile.x && t.y === tile.y);
    if (target) await playerHeal(target.unit);
    return;
  }
  if (ui.mode === 'target-fire') {
    const target = ui.targetTiles.find((t) => t.x === tile.x && t.y === tile.y);
    if (target) await playerFireball(target);
  }
}

function onCancel() {
  if (ui.screen === 'help') {
    onButton('back-title');
    return;
  }
  if (ui.screen !== 'battle' || busy) return;
  if (ui.mode.startsWith('target-')) {
    ui.mode = 'menu';
    ui.targetTiles = null;
    ui.forecast = null;
    refreshButtons();
  } else if (ui.mode === 'menu') {
    onButton('act-undo');
  } else if (ui.mode === 'selected') {
    deselect();
  }
}

canvas.addEventListener('pointermove', (event) => {
  const { x, y } = toLogical(canvas, event, VIEW_W, VIEW_H);
  const btn = buttonAt(x, y);
  ui.hoverButton = btn ? btn.id : null;
  canvas.style.cursor = btn ? 'pointer' : 'default';
  if (ui.screen !== 'battle' || !battle) return;
  const tile = tileAt(x, y);
  ui.hoverTile = tile;
  ui.hoverUnit = tile ? unitAt(battle, tile.x, tile.y) : null;
  if (tile) ui.cursor = tile;

  // Enemy threat preview when not mid-action.
  if ((ui.mode === 'idle' || ui.mode === 'selected')
    && ui.hoverUnit && ui.hoverUnit.side === 'enemy') {
    ui.threat = threatTiles(battle, ui.hoverUnit);
  } else if (ui.mode === 'idle' || ui.mode === 'selected') {
    ui.threat = null;
  }

  // Live forecast while choosing an attack target.
  if (ui.mode === 'target-attack' && ui.hoverUnit && ui.hoverUnit.side === 'enemy'
    && ui.targetTiles?.some((t) => t.unit.id === ui.hoverUnit.id)) {
    ui.forecast = {
      attacker: ui.selected,
      defender: ui.hoverUnit,
      hit: forecast(battle, ui.selected, ui.hoverUnit),
      counter: counterForecast(battle, ui.selected, ui.hoverUnit),
    };
  } else if (ui.mode === 'target-attack') {
    ui.forecast = null;
  }
});

canvas.addEventListener('pointerdown', async (event) => {
  const { x, y } = toLogical(canvas, event, VIEW_W, VIEW_H);
  if (event.button === 2) {
    onCancel();
    return;
  }
  const btn = buttonAt(x, y);
  if (btn) {
    await onButton(btn.id);
    return;
  }
  const tile = tileAt(x, y);
  if (tile) await onTileClick(tile);
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', async (event) => {
  const action = actionForKey(event.key);
  if (!action) return;
  if (action === 'mute') {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
    refreshButtons();
    return;
  }
  if (action === 'help') {
    if (ui.screen === 'help') onButton('back-title');
    else onButton(ui.screen === 'battle' ? 'help-battle' : 'help');
    return;
  }
  if (action === 'cancel') {
    onCancel();
    return;
  }
  if (ui.screen !== 'battle' || !battle) {
    if (action === 'confirm') {
      const primary = ui.buttons.find((btn) => btn.primary && btn.enabled);
      if (primary) await onButton(primary.id);
    }
    return;
  }
  if (busy || battle.phase !== 'player') return;
  const moves = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  if (moves[action]) {
    event.preventDefault();
    ui.cursor = {
      x: Math.max(0, Math.min(10, ui.cursor.x + moves[action][0])),
      y: Math.max(0, Math.min(7, ui.cursor.y + moves[action][1])),
    };
    ui.hoverTile = ui.cursor;
    ui.hoverUnit = unitAt(battle, ui.cursor.x, ui.cursor.y);
    if (ui.hoverUnit && ui.hoverUnit.side === 'enemy' && (ui.mode === 'idle' || ui.mode === 'selected')) {
      ui.threat = threatTiles(battle, ui.hoverUnit);
    } else if (ui.mode === 'idle' || ui.mode === 'selected') {
      ui.threat = null;
    }
  } else if (action === 'confirm') {
    event.preventDefault();
    await onTileClick(ui.cursor);
  } else if (action === 'endTurn') {
    await onButton('end-turn');
  } else if (action === 'nextUnit') {
    event.preventDefault();
    const ready = living(battle, 'player').filter((u) => !u.acted);
    if (!ready.length) return;
    const idx = ui.selected ? ready.findIndex((u) => u.id === ui.selected.id) : -1;
    selectUnit(ready[(idx + 1) % ready.length]);
  }
});

// --- Screenshot scenes --------------------------------------------------------

function applyShot(shot) {
  shotMode = true;
  const { preset } = shot;
  if (preset.screen === 'title') {
    ui.screen = 'title';
    refreshButtons();
    return;
  }
  startChapter(preset.chapter, { intro: false, seed: shot.seed });
  battle.turn = preset.turn || 1;
  for (const move of preset.moves || []) {
    const unit = battle.units.find((u) => u.name === move.name && u.alive);
    if (unit) {
      unit.x = move.x;
      unit.y = move.y;
    }
  }
  for (const wound of preset.wounds || []) {
    const unit = battle.units.find((u) => u.name === wound.name && u.alive);
    if (unit) unit.hp = wound.hp;
  }
  if (preset.log) battle.log = preset.log;
  if (preset.screen === 'victory') {
    for (const foe of battle.units) if (foe.side === 'enemy') foe.alive = false;
    battle.kills = preset.kills || 0;
    battle.losses = preset.losses || 0;
    battle.phase = 'won';
    ui.campaignScore = scoreFor(battle);
    ui.screen = 'victory';
    refreshButtons();
    return;
  }
  ui.screen = 'battle';
  if (preset.select) {
    const unit = battle.units.find((u) => u.name === preset.select);
    if (unit) selectUnit(unit);
  }
  if (preset.threatFrom) {
    const foe = battle.units.find((u) => u.name === preset.threatFrom && u.side === 'enemy');
    if (foe) {
      ui.threat = threatTiles(battle, foe);
      ui.hoverUnit = foe;
    }
  }
  if (preset.forecast) {
    const attacker = battle.units.find((u) => u.name === preset.forecast.attacker);
    const defender = battle.units.find((u) => u.name === preset.forecast.defender);
    if (attacker && defender) {
      ui.mode = 'target-fire';
      ui.reachable = null;
      ui.targetTiles = fireTiles(attacker);
      ui.forecast = {
        attacker,
        defender,
        hit: forecast(battle, attacker, defender),
        counter: counterForecast(battle, attacker, defender),
      };
      ui.hint = 'Odile lines up a fireball — the splash catches the brute and whoever stands beside him.';
    }
  }
  refreshButtons();
}

// --- Main loop ----------------------------------------------------------------

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  canvas.style.width = `${VIEW_W}px`;
  canvas.style.height = `${VIEW_H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;
  for (const f of ui.floaters) {
    f.y -= dt * 0.045;
    f.life -= dt;
  }
  ui.floaters = ui.floaters.filter((f) => f.life > 0);
  for (const p of ui.particles) {
    p.x += (p.vx * dt) / 1000;
    p.y += (p.vy * dt) / 1000;
    p.vy += (320 * dt) / 1000;
    p.life -= dt;
  }
  ui.particles = ui.particles.filter((p) => p.life > 0);
  draw(ctx, battle, ui, shotMode ? shotTime : now);
  requestAnimationFrame(frame);
}

const shot = shotFromQuery(window.location.search);
if (shot) applyShot(shot);
else refreshButtons();
resize();
window.addEventListener('resize', resize);
requestAnimationFrame(frame);

// Exposed for the headless test harness and curious players.
window.__starfall = { ui, get battle() { return battle; }, startChapter, terrainAt };
