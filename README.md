# Northlight Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/giandraharfan11-crypto/northlight-curling-club/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/giandraharfan11-crypto/northlight-curling-club/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Built for the [make.fun best curling game bounty](https://make.fun/bounty/best-curling-game-20261228-2125).

A complete, original curling game that runs offline in a desktop browser
from its own static files. You skip **Amber** against the **Azure** rink:
eight stones a side, hammer throws last, guards protected in the
free-guard zone for the first five stones, and sweeping that visibly
bends the line and carries the stone farther.

## Play

Serve the `game/` folder with any static server, or from this repo:

```sh
node serve.ts
# open http://localhost:8080/
```

No build step, no network requests: every script, style and sound is a
file under `game/` or synthesised with WebAudio.

## Controls

- **Mouse** — aim (the dotted line previews the stone's curling path)
- **Hold SPACE / mouse, release** — charge weight and deliver
  (guard / draw / hack / takeout / peel zones on the meter)
- **Q / E** — in-turn or out-turn; a turning stone curls as it slows
- **Hold SPACE / mouse while the stone runs** — sweep: straighter, farther,
  with a brush trail on the ice and a stamina meter
- **← / →** — fine aim · **P** pause · **R** restart · **M** mute · **H** help

## The match

4, 6, 8 or 10 ends against a Club, Provincial or World opponent. The AI
skip plans draws, guards, freezes, come-arounds, takeouts and peels by
simulating each candidate on the real physics. Closest stone to the
button scores; a blank end keeps the hammer; a stone stopping short of
the hog line untouched is removed; a tied match goes to an extra end.
The scoreboard shows every end, the total, the hammer and stones left,
and a house-cam inset magnifies the rings.

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/config.js` — sheet geometry, teams, tuning
- `game/src/physics.js` — ice drag, curl, stone collisions
- `game/src/rules.js` — scoring, hammer, free-guard zone, hog line
- `game/src/ai.js` — the Azure skip's shot planning
- `game/src/render.js` — sheet, house, stones, brush trail, scoreboard
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — procedural WebAudio (rumble, brush, clicks)
- `game/src/main.js` — match flow and screenshot scenes (`?shot=cover`…)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`

## Screenshot scenes

`game/index.html?shot=cover`, `?shot=aim`, `?shot=house` and
`?shot=final` stage real match states (a swept draw mid-sheet, aiming
with the weight meter, a three-point end, the championship banner) —
the scenes in `screenshots/` were rendered from those URLs.

## License

MIT — see `LICENSE`.
