// Core rules for Starfall Banner: battle setup, movement, combat maths and the
// enemy AI's decisions. No DOM in here — main.js drives presentation, and the
// test script imports this file directly in Node.

import {
  BOARD_W, BOARD_H, TERRAIN, CLASSES, COMPANY, CHAPTERS,
  HEAL_AMOUNT, FIREBALL_DAMAGE, CRIT_CHANCE, BASE_HIT,
} from './config.js';
import { makeRng } from './random.js';

let nextId = 1;

export function makeUnit(cls, name, side, x, y, boss = false) {
  const c = CLASSES[cls];
  return {
    id: nextId++,
    cls, name, side, x, y,
    boss: boss || !!c.boss,
    hp: c.hp, maxHp: c.hp,
    acted: false, movedTiles: 0, alive: true,
  };
}

export function createBattle(chapterIndex, seed = 1) {
  const chapter = CHAPTERS[chapterIndex];
  const units = [];
  COMPANY.forEach((member, i) => {
    const [x, y] = chapter.deploy[i];
    units.push(makeUnit(member.cls, member.name, 'player', x, y));
  });
  for (const e of chapter.enemies) {
    units.push(makeUnit(e.cls, e.name, 'enemy', e.x, e.y, e.boss));
  }
  return {
    chapterIndex,
    chapter,
    map: chapter.map,
    units,
    turn: 1,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    rng: makeRng(seed * 7919 + chapterIndex * 104729 + 13),
    log: [`${chapter.title} — ${objectiveText(chapter)}`],
    kills: 0,
    losses: 0,
  };
}

export function objectiveText(chapter) {
  return chapter.objective === 'boss'
    ? 'Defeat the enemy leader.'
    : 'Rout every enemy on the field.';
}

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;
}

export function terrainAt(battle, x, y) {
  return TERRAIN[battle.map[y][x]];
}

export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function living(battle, side) {
  return battle.units.filter((u) => u.alive && u.side === side);
}

export function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Effective [min, max] attack range for a unit standing on its current tile.
// Hills extend the reach of ranged classes only.
export function rangeOf(battle, unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = hi >= 2 ? (terrainAt(battle, unit.x, unit.y).rangeBonus || 0) : 0;
  return [lo, hi + bonus];
}

export function canHitFrom(battle, unit, fromX, fromY, target) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = hi >= 2 ? (terrainAt(battle, fromX, fromY).rangeBonus || 0) : 0;
  const d = Math.abs(fromX - target.x) + Math.abs(fromY - target.y);
  return d >= lo && d <= hi + bonus;
}

// Dijkstra over terrain costs. Returns a Map keyed "x,y" with
// { x, y, cost, prev } for every tile the unit may end its move on.
// Allies can be passed through; enemies block the path entirely.
export function reachable(battle, unit) {
  const mov = CLASSES[unit.cls].mov;
  const best = new Map();
  const startKey = `${unit.x},${unit.y}`;
  best.set(startKey, { x: unit.x, y: unit.y, cost: 0, prev: null });
  const queue = [best.get(startKey)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(battle, nx, ny).cost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(battle, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > mov) continue;
      const key = `${nx},${ny}`;
      const known = best.get(key);
      if (known && known.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, prev: cur };
      best.set(key, node);
      queue.push(node);
    }
  }
  // Tiles occupied by allies are pass-through only, never a stopping place.
  for (const [key, node] of [...best]) {
    const occupant = unitAt(battle, node.x, node.y);
    if (occupant && occupant.id !== unit.id) best.delete(key);
  }
  return best;
}

export function pathTo(node) {
  const path = [];
  let cur = node;
  while (cur) {
    path.unshift({ x: cur.x, y: cur.y });
    cur = cur.prev;
  }
  return path;
}

// Tiles a unit could attack after moving (union over its reachable tiles),
// used for the red danger overlay.
export function threatTiles(battle, unit) {
  const tiles = new Set();
  const [lo, hi] = CLASSES[unit.cls].range;
  for (const node of reachable(battle, unit).values()) {
    const bonus = hi >= 2 ? (terrainAt(battle, node.x, node.y).rangeBonus || 0) : 0;
    for (let dx = -(hi + bonus); dx <= hi + bonus; dx++) {
      for (let dy = -(hi + bonus); dy <= hi + bonus; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < lo || d > hi + bonus) continue;
        const x = node.x + dx;
        const y = node.y + dy;
        if (inBounds(x, y)) tiles.add(`${x},${y}`);
      }
    }
  }
  return tiles;
}

// Combat forecast: what one strike from attacker to defender would do,
// before any dice are rolled. The UI shows exactly these numbers.
export function forecast(battle, attacker, defender, movedTiles = attacker.movedTiles) {
  const a = CLASSES[attacker.cls];
  const d = CLASSES[defender.cls];
  const ground = terrainAt(battle, defender.x, defender.y);
  let atk = a.atk;
  if (a.charge && movedTiles >= 3) atk += a.charge;
  const damage = Math.max(1, atk - d.def - ground.def);
  const hit = Math.max(30, Math.min(100, BASE_HIT - ground.avoid));
  return { damage, hit, crit: CRIT_CHANCE, charge: !!(a.charge && movedTiles >= 3) };
}

export function counterForecast(battle, attacker, defender) {
  if (!canHitFrom(battle, defender, defender.x, defender.y, attacker)) return null;
  return forecast(battle, defender, attacker, 0);
}

// Resolve one strike. Returns an event describing what happened so the
// presentation layer can animate it; mutates HP and alive flags.
export function strike(battle, attacker, defender) {
  const f = forecast(battle, attacker, defender);
  const roll = battle.rng() * 100;
  if (roll >= f.hit) {
    return { type: 'miss', attacker, defender, damage: 0, crit: false };
  }
  const crit = battle.rng() * 100 < f.crit;
  const damage = crit ? Math.ceil(f.damage * 1.5) : f.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  const died = defender.hp <= 0 && defender.alive;
  if (died) {
    defender.alive = false;
    if (defender.side === 'enemy') battle.kills++;
    else battle.losses++;
  }
  return { type: 'hit', attacker, defender, damage, crit, died };
}

// A full exchange: attacker strikes, defender counters if still standing
// and the attacker is inside the defender's range.
export function exchange(battle, attacker, defender) {
  const events = [strike(battle, attacker, defender)];
  if (defender.alive && canHitFrom(battle, defender, defender.x, defender.y, attacker)) {
    events.push(strike(battle, defender, attacker));
  }
  return events;
}

export function healAlly(battle, cleric, ally) {
  const amount = Math.min(HEAL_AMOUNT, ally.maxHp - ally.hp);
  ally.hp += amount;
  return { type: 'heal', attacker: cleric, defender: ally, damage: -amount, crit: false };
}

// Fireball: fixed damage to every enemy on or beside the target tile.
// No hit roll and no counter — that reliability is the point of the spell.
export function fireball(battle, mage, tx, ty) {
  const events = [];
  for (const unit of battle.units) {
    if (!unit.alive || unit.side === mage.side) continue;
    if (Math.abs(unit.x - tx) + Math.abs(unit.y - ty) > 1) continue;
    unit.hp = Math.max(0, unit.hp - FIREBALL_DAMAGE);
    const died = unit.hp <= 0 && unit.alive;
    if (died) {
      unit.alive = false;
      if (unit.side === 'enemy') battle.kills++;
      else battle.losses++;
    }
    events.push({ type: 'fire', attacker: mage, defender: unit, damage: FIREBALL_DAMAGE, crit: false, died });
  }
  return events;
}

// Start-of-turn upkeep for one side: fort healing, reset action flags.
export function beginPhase(battle, side) {
  const events = [];
  for (const unit of living(battle, side)) {
    unit.acted = false;
    unit.movedTiles = 0;
    const heal = terrainAt(battle, unit.x, unit.y).heal || 0;
    if (heal && unit.hp < unit.maxHp) {
      const amount = Math.min(heal, unit.maxHp - unit.hp);
      unit.hp += amount;
      events.push({ type: 'heal', attacker: unit, defender: unit, damage: -amount, crit: false });
    }
  }
  return events;
}

export function checkEnd(battle) {
  if (living(battle, 'player').length === 0) {
    battle.phase = 'lost';
    return 'lost';
  }
  const enemies = living(battle, 'enemy');
  if (enemies.length === 0) {
    battle.phase = 'won';
    return 'won';
  }
  if (battle.chapter.objective === 'boss' && !enemies.some((u) => u.boss)) {
    battle.phase = 'won';
    return 'won';
  }
  return null;
}

export function starsFor(battle) {
  let stars = 1;
  if (battle.turn <= battle.chapter.par) stars++;
  if (battle.losses === 0) stars++;
  return stars;
}

export function scoreFor(battle) {
  const base = battle.kills * 100;
  const speed = Math.max(0, (battle.chapter.par + 4 - battle.turn)) * 40;
  const flawless = battle.losses === 0 ? 250 : 0;
  const survivors = living(battle, 'player').reduce((sum, u) => sum + u.hp, 0) * 2;
  return base + speed + flawless + survivors;
}

// --- Enemy AI -------------------------------------------------------------
// For one enemy, pick the move + action with the best expected value:
// expected damage dealt, a large bonus for a kill, a small pull toward the
// nearest player when nothing is in reach, and a penalty for ending the
// move inside several players' threat range. Deterministic given the board.

function expectedValue(battle, enemy, node, target) {
  const moved = node.cost;
  const probe = { ...enemy, x: node.x, y: node.y, movedTiles: moved };
  const f = forecast(battle, probe, target, moved);
  let value = (f.damage * f.hit) / 100;
  if (f.damage >= target.hp) value += 14; // finishing a unit is worth a lot
  if (target.cls === 'cleric' || target.cls === 'mage') value += 1.5; // hunt the soft back line
  const counter = counterForecast(battle, probe, target);
  if (counter) value -= (counter.damage * counter.hit) / 160;
  return value;
}

function dangerAt(battle, enemy, x, y) {
  let danger = 0;
  for (const p of living(battle, 'player')) {
    if (canHitFrom(battle, p, p.x, p.y, { x, y })) {
      danger += CLASSES[p.cls].atk / 6;
    }
  }
  return danger;
}

export function planEnemyMove(battle, enemy) {
  const nodes = [...reachable(battle, enemy).values()];
  const targets = living(battle, 'player');
  let best = null;

  for (const node of nodes) {
    for (const target of targets) {
      if (!canHitFrom(battle, enemy, node.x, node.y, target)) continue;
      const value = expectedValue(battle, enemy, node, target)
        - dangerAt(battle, enemy, node.x, node.y) * 0.35
        + terrainAt(battle, node.x, node.y).def * 0.4;
      if (!best || value > best.value) {
        best = { node, target, value };
      }
    }
  }
  if (best) return { node: best.node, target: best.target };

  // Nothing in reach: advance toward the nearest player, preferring cover.
  let bestNode = nodes[0];
  let bestScore = -Infinity;
  for (const node of nodes) {
    const nearest = Math.min(...targets.map((t) => Math.abs(t.x - node.x) + Math.abs(t.y - node.y)));
    const score = -nearest * 2 + terrainAt(battle, node.x, node.y).def - dangerAt(battle, enemy, node.x, node.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      bestNode = node;
    }
  }
  return { node: bestNode, target: null };
}
