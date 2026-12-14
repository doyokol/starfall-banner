# starfall-banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/doyokol/starfall-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/doyokol/starfall-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Starfall Banner** is a three-chapter turn-based tactics game that runs entirely
offline in the browser — no libraries, no assets, no network. A warlord has stolen
your company's banner; lead five companions across a broken ford, a haunted
watch-hill and a river gate to take it back.

## How it plays

- **Five companions, five jobs.** Bram the Knight anchors the line, Sella the
  Lancer charges for bonus damage after a long move, Wren the Archer shoots
  2–3 tiles, Odile the Mage lobs splash-damage fireballs, and Pell the Cleric
  mends wounds.
- **Ground matters.** Forests give cover and slow you down, hills extend a
  ranged unit's reach, forts heal the unit holding them, rivers block the way
  and mountains are slow, safe high ground.
- **Exact forecasts.** Before you commit to an attack you see damage, hit and
  crit chance, and whether the defender will counter — no hidden maths.
- **An enemy that thinks.** Foes hunt your soft back line, finish wounded
  units, prefer cover, and weigh counterattacks. Hover any enemy to see every
  tile it threatens next phase.
- **Stars and score.** Beat par, lose nobody, and carry your score across the
  campaign. Progress and best score persist in `localStorage`.
- **Fully synthesised presentation.** Every sprite is drawn with canvas vector
  shapes and every sound is generated with WebAudio — the whole game is a
  handful of text files.

Controls: mouse or touch to select, move and confirm; right-click or Esc to
cancel/undo; arrow keys or WASD plus Enter to play by keyboard; `N` next unit,
`E` end turn, `H` help, `M` mute.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. Node 22.18+ runs the
make.fun entrypoint, which assembles `game/`, `screenshots/` and `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the deterministic scenes in
`shots.json` (`?shot=battle|combat|title|victory&seed=1`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=g1dy45zy&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
