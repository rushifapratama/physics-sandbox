// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between three screens: title, play, paused.
//
// ?seed=N fixes the preset colours. ?shot=start|play|collapse|vehicle (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, loadPreset, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { click, pop, thud, tumble } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const ctx = canvas.getContext('2d');

const state = {
  world,
  tool: 'beam',
  drag: null,
  grab: null,
  fps: 60,
  message: '',
  messageAt: 0,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function showMessage(text) {
  state.message = text;
  state.messageAt = world.time;
  if (status) status.textContent = text;
}

const api = {
  state,
  setTool(id) {
    state.tool = id;
    showMessage(`Tool: ${id} — click and drag in the field to build`);
    click();
  },
  control(id) {
    if (id === 'pause') {
      screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
      showMessage(screen === SCREEN_PAUSED ? 'Paused' : 'Back to building');
    } else if (id === 'clear') {
      loadPreset(world, 'tower');
      world.score = 0;
      world.built = 0;
      showMessage('Cleared — a fresh tower to smash');
      pop();
    } else if (id === 'shake') {
      world.shakeAt = world.time + 0.01;
      showMessage('Shake!');
    } else if (id === 'wind') {
      world.windOn = !world.windOn;
      showMessage(world.windOn ? 'Wind on — watch the light parts fly' : 'Wind off');
    }
    click();
  },
  onSpawn() {
    click();
  },
  message: showMessage,
};

let screen = SCREEN_TITLE;
let best = readBest();
let lastTumbles = 0;
let lastThudAt = 0;

function drawDragPreview() {
  const d = state.drag;
  if (!d) return;
  ctx.save();
  ctx.strokeStyle = d.tool === 'rope' ? '#8a6d3b' : '#f3a712';
  ctx.lineWidth = d.tool === 'rope' ? 3 : 10;
  ctx.lineCap = 'round';
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(d.x1, d.y1);
  ctx.lineTo(d.x2, d.y2);
  ctx.stroke();
  ctx.restore();
}

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(state, screen, scene.best);
    drawDragPreview();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotState = {
        shot: name,
        score: world.score,
        parts: world.engine.bodies.length,
        tumbles: world.tumbles,
      };
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  createInput(canvas, api);
  loadPreset(world, 'tower');
  let accumulator = 0;
  let last = performance.now();
  let frames = 0;
  let fpsAt = last;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > MAX_FRAME) dt = MAX_FRAME;
    frames += 1;
    if (now - fpsAt >= 500) {
      state.fps = Math.round((frames * 1000) / (now - fpsAt));
      frames = 0;
      fpsAt = now;
    }
    if (world.time - state.messageAt > 4) state.message = '';
    if (screen === SCREEN_TITLE) {
      if (state.message === '') showMessage('Click anywhere to play');
    }
    if (screen !== SCREEN_PAUSED) {
      accumulator += dt;
      while (accumulator >= STEP) {
        const loud = stepWorld(world, STEP);
        accumulator -= STEP;
        if (loud > 8 && world.time - lastThudAt > 0.12) {
          thud(loud);
          lastThudAt = world.time;
        }
        if (world.tumbles > lastTumbles) {
          lastTumbles = world.tumbles;
          tumble();
          showMessage(`Tumble! +25 — ${world.tumbles} structure${world.tumbles === 1 ? '' : 's'} down`);
        }
      }
    }
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    renderer.draw(state, screen, best);
    drawDragPreview();
  }

  canvas.addEventListener('pointerdown', () => {
    if (screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      showMessage('Build something — then smash it!');
      pop();
    }
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
