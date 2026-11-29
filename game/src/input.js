// Tumbleworks — mouse, touch and keyboard input: place parts with the
// toolbar tools, drag loose parts around, and drive the shortcuts.
var Tumble = (typeof globalThis !== 'undefined' ? globalThis.Tumble : null) || (globalThis.Tumble = {});

// game: { world, ui: { tool, paused, toast }, audio, loadScene(id),
//         shake(), clear(), sceneId } — wired up by main.js.
Tumble.createInput = function createInput(canvas, game) {
  const input = { dragStart: null, grabbed: null, grabbedInv: 1 };

  function toField(ev) {
    const rect = canvas.getBoundingClientRect();
    const sx = Tumble.config.FIELD.width / rect.width;
    const sy = Tumble.config.FIELD.height / rect.height;
    return { x: (ev.clientX - rect.left) * sx, y: (ev.clientY - rect.top) * sy };
  }

  function placeAt(tool, a, b) {
    const w = game.world;
    if (tool === 'beam') Tumble.addBeam(w, a.x, a.y, b.x, b.y);
    else if (tool === 'box') {
      const bw = Math.max(24, Math.abs(b.x - a.x));
      const bh = Math.max(24, Math.abs(b.y - a.y));
      Tumble.addBox(w, (a.x + b.x) / 2, (a.y + b.y) / 2, bw, bh, 0);
    } else if (tool === 'ball') Tumble.addBall(w, a.x, a.y, 18, false);
    else if (tool === 'wheel') Tumble.addWheel(w, a.x, a.y, 16);
    else if (tool === 'rope') Tumble.addRope(w, a.x, a.y, b.x, b.y, 8);
    else if (tool === 'pin') Tumble.addPin(w, a.x, a.y);
    else if (tool === 'wrecker') Tumble.addWrecker(w, a.x, a.y, 200, 26);
    else if (tool === 'erase') {
      const body = Tumble.bodyAt(w, a.x, a.y, 30);
      if (body) Tumble.removeOne(w, body);
    }
    game.audio.place();
  }

  canvas.addEventListener('pointerdown', function (ev) {
    if (game.ui.mode !== 'play') return;
    const p = toField(ev);
    // Grab a loose part first so parts can be dragged around.
    const near = Tumble.particleAt(game.world, p.x, p.y, 20);
    if (near && near.inv !== 0 && game.ui.tool !== 'erase') {
      input.grabbed = near;
      input.grabbedInv = near.inv;
      near.inv = 0;
      near.x = p.x; near.y = p.y; near.px = p.x; near.py = p.y;
      canvas.setPointerCapture(ev.pointerId);
      return;
    }
    input.dragStart = p;
    canvas.setPointerCapture(ev.pointerId);
  });

  canvas.addEventListener('pointermove', function (ev) {
    const p = toField(ev);
    game.ui.mouse = p;
    if (input.grabbed) {
      input.grabbed.x = p.x; input.grabbed.y = p.y;
      input.grabbed.px = p.x; input.grabbed.py = p.y;
    }
  });

  canvas.addEventListener('pointerup', function (ev) {
    if (input.grabbed) {
      input.grabbed.inv = input.grabbedInv;
      input.grabbed = null;
      return;
    }
    if (!input.dragStart) return;
    const p = toField(ev);
    const tool = game.ui.tool;
    const instant = tool === 'ball' || tool === 'wheel' || tool === 'pin' || tool === 'wrecker' || tool === 'erase';
    if (instant || Math.hypot(p.x - input.dragStart.x, p.y - input.dragStart.y) > 8) {
      placeAt(tool, input.dragStart, p);
    }
    input.dragStart = null;
  });

  function onKey(ev) {
    if (game.ui.mode !== 'play' && ev.code !== 'Enter') return;
    const cfg = Tumble.config;
    if (ev.code === 'Space') {
      ev.preventDefault();
      game.ui.paused = !game.ui.paused;
    } else if (ev.code === 'KeyS') {
      game.shake();
    } else if (ev.code === 'KeyR') {
      game.loadScene(game.sceneId);
    } else if (ev.code === 'KeyC') {
      game.clear();
    } else if (/^Digit[1-8]$/.test(ev.code)) {
      const tool = cfg.TOOLS[Number(ev.code.slice(5)) - 1];
      if (tool) game.ui.tool = tool.id;
    }
  }
  if (typeof window !== 'undefined') window.addEventListener('keydown', onKey);

  return input;
};
