![competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)
![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rushifapratama/physics-sandbox/rank.svg)
![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rushifapratama/physics-sandbox/reward.svg)

# Tumbleworks — a build-and-smash physics sandbox

Build it. Smash it. Watch it tumble.

Tumbleworks is a 2D physics sandbox with a hand-written verlet engine
(no physics library). Place beams, boxes, balls, wheels, ropes, pins and
wreckers on the field, then shake the world and watch structures collapse.
A part is worth **+10**; a structure that rested and then suddenly moves
fast is a **tumble**, worth **+25**.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser.

- **Tools (keys 1–8):** Beam, Box, Ball, Wheel, Rope, Pin, Wrecker, Erase.
  Drag to place beams, boxes and ropes; click to drop balls, wheels, pins
  and wreckers; click a part with Erase to remove it. Drag any loose part
  to move it around.
- **Scenes:** Tower, Bridge, Dominoes, Car, Catapult.
- **Space** pauses, **S** shakes the world, **R** reloads the scene,
  **C** clears the field.

## Layout

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with `buildDossier` from
  `vendor/makefun-game.ts`. Run `node main.ts --check` to verify every
  required file, `node main.ts --summary` for a build report.
- `serve.ts` — tiny static server for local play.
- `game/index.html` — the page: toolbar, scene bar, canvas.
- `game/src/config.js` — field, physics constants, tools, scenes.
- `game/src/random.js` — seeded RNG so scenes load the same every time.
- `game/src/physics.js` — the verlet engine: particles, links, collisions.
- `game/src/world.js` — parts, preset scenes, scoring, tumble detection.
- `game/src/render.js` — canvas drawing: field, parts, HUD, title screen.
- `game/src/audio.js` — tiny WebAudio bleeps, no audio files.
- `game/src/input.js` — mouse, touch and keyboard input.
- `game/src/main.js` — game controller: boot, loop, toolbar wiring.
- `screenshots/` — four renders of the game itself (1280×720).

## Entry

Made for the Make Fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
($100). License: MIT.
