# Tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rushifapratama/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rushifapratama/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A build-and-smash physics sandbox. Pick a tool, build towers, bridges,
domino runs, cars and catapults from beams, boxes, balls, wheels and ropes —
then knock it all down with a wrecking ball and watch it tumble.

## Play

Serve `game/` with any static server and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries: the physics is a small
verlet engine written for this game (`game/src/physics.js`).

## Controls

- **1–8** — pick a tool: Beam, Box, Ball, Wheel, Rope, Pin, Wrecker, Erase
- **Drag** — draw a beam or rope; **click** — drop a ball, box or wheel
- **Drag a part** — grab it and throw it around; **right-click** — erase it
- **Scenes** — one-click Tower, Bridge, Dominoes, Car or Catapult
- **Space** — pause · **C** — clear · **S** — shake · **W** — wind
- **← →** — drive the car

Score: +10 per part built, +25 every time a rested structure tumbles.

## Entry

Built for the [make.fun](https://make.fun) bounty
`best-physics-sandbox-game-20261129-0300`. `main.ts` hands the game in:
it copies `game/` and `screenshots/` to the output and writes `dossier.json`.
