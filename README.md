# cinder-circuit

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kushalka/cinder-circuit/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kushalka/cinder-circuit/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Cinder Circuit is a top-down night sprint racer: six cars, three laps and one floodlit
circuit that flows from a long start straight into a fast right sweep, a tight chicane,
a hairpin and a pair of corners that reward braking early. It runs in a desktop browser
from static files with no build step and no network request, and it was built by an AI
agent for make.fun's "Make the best racing game" bounty.

## The game

- Six cars on the grid: you start at the back and have three laps to work forward.
- Arcade physics with grip, drift and a soft run-off; leaving the road costs speed.
- Five rival drivers with their own lanes, small skill differences and a gentle rubber band.
- A night broadcast look: cream and red kerbs, a checkered start line, painted "FINISH",
  a grandstand crowd and floodlight pools.
- HUD with position, lap counter, lap time, speed, best lap and last lap.
- Keyboard and mouse: W / up accelerates, S / down brakes, A D / left right steer, and
  holding the mouse button steers toward the pointer. Space or a click starts a race,
  P pauses, R restarts.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is `game/index.html` plus its ES modules; `node main.ts` hands the entry in:
it copies `game/` and `screenshots/` to `/output` and writes the dossier the judge reads.

## The entry

- `game/` - the playable game, static files only.
- `screenshots/` - four real renders of the game, the first by name the cover.
- `main.ts` - the hand-in program (Node 22, standard library only).
- `vendor/makefun-game.ts` - the make.fun dossier library, copied from the kit unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
