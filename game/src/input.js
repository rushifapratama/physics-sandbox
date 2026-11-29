// Tumbleworks input: pointer and keyboard, translated into world actions.
// The toolbar and top bar are canvas-drawn, so clicks there are hit-tested
// against the renderer's layout; everywhere else is the build field.
import { FIELD, TOOLS } from './config.js';
import { hitUI } from './render.js';
import { addBall, addBeam, addBox, addRope, addWheel, addWrecker, bodyAt, loadPreset, particleAt, removeOne } from './world.js';

function toCanvas(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
    y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
  };
}

/**
 * `api` is the game shell: { state, setTool, control, message }.
 * state holds the world, the current tool and the drag/grab in progress.
 */
export function createInput(canvas, api) {
  const state = api.state;

  function pressAt(x, y, button) {
    const ui = hitUI(x, y);
    if (ui) {
      if (ui.type === 'tool') api.setTool(ui.id);
      else if (ui.type === 'preset') {
        loadPreset(state.world, ui.id);
        api.message(`Built a ${ui.id} — now knock it down!`);
      } else if (ui.type === 'control') api.control(ui.id);
      return;
    }
    if (button === 2) {
      const body = bodyAt(state.world, x, y, 34);
      if (body) {
        removeOne(state.world, body);
        api.message('Removed a part');
      }
      return;
    }
    const tool = state.tool;
    if (tool === 'eraser') {
      const body = bodyAt(state.world, x, y, 34);
      if (body) removeOne(state.world, body);
      return;
    }
    if (tool === 'beam' || tool === 'rope') {
      state.drag = { tool, x1: x, y1: y, x2: x, y2: y };
      return;
    }
    // Try to grab a part first; if nothing is near, spawn the tool's part.
    const p = particleAt(state.world, x, y, 34);
    if (p) {
      state.grab = p;
      return;
    }
    spawn(tool, x, y);
  }

  function spawn(tool, x, y) {
    const world = state.world;
    if (tool === 'ball') addBall(world, x, y, 18, false);
    else if (tool === 'box') addBox(world, x, y, 62, 46, 0);
    else if (tool === 'wheel') addWheel(world, x, y, 16);
    else if (tool === 'wrecker') addWrecker(world, x, 70, x, Math.max(y, 200));
    api.onSpawn(tool);
  }

  function moveAt(x, y) {
    if (state.drag) {
      state.drag.x2 = x;
      state.drag.y2 = y;
    }
    if (state.grab) {
      const p = state.grab;
      // Drag the particle toward the pointer; the verlet step keeps its momentum.
      p.x += (x - p.x) * 0.45;
      p.y += (y - p.y) * 0.45;
      p.ox = p.x;
      p.oy = p.y;
    }
  }

  function releaseAt(x, y) {
    if (state.drag) {
      const d = state.drag;
      state.drag = null;
      const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
      if (len < 24) return; // a tap, not a drag: nothing to build
      if (d.tool === 'beam') addBeam(state.world, d.x1, d.y1, d.x2, d.y2);
      else addRope(state.world, d.x1, d.y1, d.x2, d.y2);
      api.onSpawn(d.tool);
    }
    state.grab = null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const { x, y } = toCanvas(canvas, event);
    canvas.setPointerCapture(event.pointerId);
    pressAt(x, y, event.button);
  });
  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toCanvas(canvas, event);
    moveAt(x, y);
  });
  canvas.addEventListener('pointerup', (event) => {
    const { x, y } = toCanvas(canvas, event);
    releaseAt(x, y);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) {
      api.setTool(tool.id);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      api.control('pause');
    } else if (event.key === 'c' || event.key === 'C') api.control('clear');
    else if (event.key === 's' || event.key === 'S') api.control('shake');
    else if (event.key === 'w' || event.key === 'W') api.control('wind');
    else if (event.key === 'ArrowLeft') state.world.driving = -1;
    else if (event.key === 'ArrowRight') state.world.driving = 1;
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') state.world.driving = 0;
  });

  return { pressAt, moveAt, releaseAt };
}
