// Starfall Banner — static game data: terrain, unit classes and the three chapters.
// Everything here is plain data so the rules in state.js stay easy to test headlessly.

export const BOARD_W = 11;
export const BOARD_H = 8;

// Terrain legend used by the chapter maps below.
// cost: movement points to enter (Infinity = impassable)
// def: flat damage reduction for a unit standing there
// avoid: hit-chance penalty for attackers shooting into the tile
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, def: 0, avoid: 0 },
  'f': { name: 'Forest', cost: 2, def: 2, avoid: 20 },
  'h': { name: 'Hill', cost: 2, def: 1, avoid: 10, rangeBonus: 1 },
  'F': { name: 'Fort', cost: 1, def: 2, avoid: 10, heal: 4 },
  '~': { name: 'River', cost: Infinity, def: 0, avoid: 0 },
  '^': { name: 'Mountain', cost: 3, def: 3, avoid: 15 },
};

// Unit classes. range is [min, max] in Manhattan tiles; a hill adds +1 to max
// for classes whose max range is 2 or more.
export const CLASSES = {
  knight: {
    name: 'Knight', glyph: 'K', hp: 27, atk: 9, def: 5, mov: 4, range: [1, 1],
    color: '#e8b34b', blurb: 'Armoured anchor. Shrugs off blows others cannot.',
  },
  lancer: {
    name: 'Lancer', glyph: 'L', hp: 22, atk: 10, def: 3, mov: 5, range: [1, 1],
    color: '#7fd4c1', charge: 3,
    blurb: 'Charge: +3 damage after moving 3 or more tiles.',
  },
  archer: {
    name: 'Archer', glyph: 'A', hp: 18, atk: 8, def: 2, mov: 4, range: [2, 3],
    color: '#9fe870', blurb: 'Longbow reach. Cannot counter up close.',
  },
  mage: {
    name: 'Mage', glyph: 'M', hp: 16, atk: 11, def: 1, mov: 4, range: [1, 2],
    color: '#c792ff', ability: 'fireball',
    blurb: 'Fireball: splash damage to a tile and its neighbours.',
  },
  cleric: {
    name: 'Cleric', glyph: 'C', hp: 18, atk: 5, def: 2, mov: 4, range: [1, 2],
    color: '#ffd9ec', ability: 'heal',
    blurb: 'Mend: restore 10 HP to an ally within 2 tiles.',
  },
  brigand: {
    name: 'Brigand', glyph: 'B', hp: 20, atk: 8, def: 2, mov: 4, range: [1, 1],
    color: '#e0655a', blurb: 'Raider with a notched axe.',
  },
  wolf: {
    name: 'Dire Wolf', glyph: 'W', hp: 15, atk: 8, def: 1, mov: 6, range: [1, 1],
    color: '#b8c4d4', blurb: 'Fast and hungry. Covers ground in a blink.',
  },
  darkarcher: {
    name: 'Dark Archer', glyph: 'D', hp: 16, atk: 8, def: 1, mov: 4, range: [2, 3],
    color: '#8a6fd6', blurb: 'Picks at your back line from the treeline.',
  },
  hexer: {
    name: 'Hexer', glyph: 'X', hp: 15, atk: 10, def: 1, mov: 4, range: [1, 2],
    color: '#e06fd0', blurb: 'Curses that ignore armour\'s comfort.',
  },
  brute: {
    name: 'Brute', glyph: 'O', hp: 32, atk: 11, def: 4, mov: 3, range: [1, 1],
    color: '#d98a4b', blurb: 'Slow, enormous, and very hard to move.',
  },
  warlord: {
    name: 'Warlord Vex', glyph: 'V', hp: 36, atk: 12, def: 5, mov: 4, range: [1, 1],
    color: '#ff4d6d', boss: true, blurb: 'The banner-thief himself. End him.',
  },
};

// The player's company, in deployment order. Names stick across chapters.
export const COMPANY = [
  { cls: 'knight', name: 'Bram' },
  { cls: 'lancer', name: 'Sella' },
  { cls: 'archer', name: 'Wren' },
  { cls: 'mage', name: 'Odile' },
  { cls: 'cleric', name: 'Pell' },
];

// Chapters: map rows top-to-bottom, deployment tiles for the company,
// enemy roster with tiles, and the objective. par is the turn count for 3 stars.
export const CHAPTERS = [
  {
    title: 'Chapter I — The Broken Ford',
    intro: 'Raiders hold the ford and the village beyond it. Drive them off before dusk.',
    objective: 'rout',
    par: 6,
    map: [
      '..f....f...',
      '.f...~~..f.',
      '....f~~....',
      '..h..~~.F..',
      '.....~~....',
      '.f...~~..h.',
      '....f......',
      '..F....f.f.',
    ],
    deploy: [[0, 3], [0, 4], [1, 5], [0, 2], [1, 3]],
    enemies: [
      { cls: 'brigand', name: 'Raider', x: 7, y: 3 },
      { cls: 'brigand', name: 'Raider', x: 8, y: 4 },
      { cls: 'wolf', name: 'Dire Wolf', x: 6, y: 5 },
      { cls: 'darkarcher', name: 'Dark Archer', x: 9, y: 2 },
      { cls: 'brigand', name: 'Raider', x: 9, y: 5 },
    ],
  },
  {
    title: 'Chapter II — Ashes on the Hill',
    intro: 'A hexer has claimed the old watch-fort. Take the high ground back.',
    objective: 'boss',
    par: 7,
    map: [
      '....^^.....',
      '.f..^h^.f..',
      '....hh.....',
      '..f.hFh.f..',
      '....hh.....',
      '.h..ff...h.',
      '....f..f...',
      '..F......F.',
    ],
    deploy: [[4, 7], [3, 7], [5, 7], [4, 6], [6, 7]],
    enemies: [
      { cls: 'hexer', name: 'Hexer Malach', x: 5, y: 3, boss: true },
      { cls: 'brigand', name: 'Cultist', x: 4, y: 2 },
      { cls: 'brigand', name: 'Cultist', x: 6, y: 2 },
      { cls: 'darkarcher', name: 'Dark Archer', x: 2, y: 3 },
      { cls: 'darkarcher', name: 'Dark Archer', x: 8, y: 3 },
      { cls: 'wolf', name: 'Dire Wolf', x: 1, y: 5 },
      { cls: 'wolf', name: 'Dire Wolf', x: 9, y: 5 },
    ],
  },
  {
    title: 'Chapter III — The Starfall Banner',
    intro: 'Vex has raised your stolen banner over the river gate. Take it back.',
    objective: 'boss',
    par: 8,
    map: [
      '.f....~..f.',
      '...h..~....',
      '..f...~.F..',
      '...........',
      '.F....~..h.',
      '....f.~....',
      '..h...~..f.',
      '.f....~....',
    ],
    deploy: [[0, 3], [0, 4], [1, 2], [0, 5], [1, 4]],
    enemies: [
      { cls: 'warlord', name: 'Warlord Vex', x: 9, y: 3, boss: true },
      { cls: 'brute', name: 'Brute', x: 8, y: 4 },
      { cls: 'hexer', name: 'Hexer', x: 9, y: 5 },
      { cls: 'darkarcher', name: 'Dark Archer', x: 8, y: 1 },
      { cls: 'brigand', name: 'Raider', x: 7, y: 3 },
      { cls: 'wolf', name: 'Dire Wolf', x: 7, y: 6 },
      { cls: 'wolf', name: 'Dire Wolf', x: 8, y: 6 },
    ],
  },
];

export const HEAL_AMOUNT = 10;
export const FIREBALL_DAMAGE = 6;
export const CRIT_CHANCE = 10;
export const BASE_HIT = 92;
