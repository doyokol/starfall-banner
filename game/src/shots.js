// Deterministic screenshot scenes, reached with ?shot=<name>&seed=1.
// main.js interprets these presets against the real game state, so every
// screenshot shows genuine rendering of a reachable position — nothing is
// mocked up. The names match shots.json, which the dossier builder reads.

export const SHOT_PRESETS = {
  // Title screen with the banner flying.
  title: { screen: 'title' },

  // Chapter I mid-battle: the company has advanced to the ford, Sella the
  // Lancer is selected with her movement range lit, and a raider's threat
  // range is showing.
  battle: {
    screen: 'battle',
    chapter: 0,
    turn: 3,
    moves: [
      { name: 'Bram', x: 4, y: 3 },
      { name: 'Sella', x: 3, y: 4 },
      { name: 'Wren', x: 2, y: 5 },
      { name: 'Odile', x: 2, y: 2 },
      { name: 'Pell', x: 3, y: 3 },
    ],
    wounds: [
      { name: 'Bram', hp: 19 },
      { name: 'Raider', hp: 12 },
    ],
    select: 'Sella',
    threatFrom: 'Raider',
    log: [
      'Bram holds the ford against the raiders.',
      'Wren looses an arrow — 6 damage.',
      'Turn 3 — your phase. Sella can charge.',
    ],
  },

  // Chapter III: Odile lines up a fireball on the brute while the forecast
  // panel shows the exchange, Vex looming behind his guard.
  combat: {
    screen: 'battle',
    chapter: 2,
    turn: 5,
    moves: [
      { name: 'Bram', x: 6, y: 3 },
      { name: 'Sella', x: 5, y: 4 },
      { name: 'Wren', x: 4, y: 2 },
      { name: 'Odile', x: 6, y: 4 },
      { name: 'Pell', x: 5, y: 3 },
    ],
    wounds: [
      { name: 'Bram', hp: 14 },
      { name: 'Brute', hp: 21 },
      { name: 'Warlord Vex', hp: 36 },
    ],
    select: 'Odile',
    forecast: { attacker: 'Odile', defender: 'Brute' },
    log: [
      'Sella charges the river gate — 9 damage!',
      'The brute answers Bram for 6.',
      'Odile gathers fire. The splash will catch two.',
    ],
  },

  // Chapter I victory screen with stars and score.
  victory: {
    screen: 'victory',
    chapter: 0,
    turn: 5,
    kills: 5,
    losses: 0,
    wounds: [{ name: 'Bram', hp: 17 }],
  },
};

export function shotFromQuery(search) {
  const params = new URLSearchParams(search);
  const name = params.get('shot');
  if (!name || !SHOT_PRESETS[name]) return null;
  return { name, preset: SHOT_PRESETS[name], seed: Number(params.get('seed') || 1) };
}
