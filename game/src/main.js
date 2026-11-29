// Tumbleworks — game controller: boot, title/play states, the main loop,
// toolbar wiring and the test hook (window.TumbleGame).
var Tumble = (typeof globalThis !== 'undefined' ? globalThis.Tumble : null) || (globalThis.Tumble = {});

Tumble.startGame = function startGame(canvas, options) {
  const opts = options || {};
  const ctx = canvas.getContext('2d');
  const cfg = Tumble.config;
  const rng = Tumble.makeRng(1337);
  const world = Tumble.createWorld(rng);
  const audio = Tumble.createAudio();
  const ui = { mode: 'title', tool: 'box', paused: false, toast: '', mouse: null, toastUntil: 0 };

  const game = {
    world: world,
    ui: ui,
    audio: audio,
    sceneId: 'tower',
    fps: 0,
    loadScene: function (id) {
      game.sceneId = id;
      Tumble.loadScene(world, id);
      ui.toast = '';
      syncSceneButtons();
    },
    shake: function () {
      Tumble.shakeWorld(world);
      audio.thud();
    },
    clear: function () {
      Tumble.clearWorld(world);
    }
  };

  world.onTumble = function () {
    ui.toast = 'Tumble! +25';
    ui.toastUntil = performance.now() + 1500;
    audio.tumble();
  };

  function syncToolButtons() {
    document.querySelectorAll('[data-tool]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tool === ui.tool);
    });
  }

  function syncSceneButtons() {
    document.querySelectorAll('[data-scene]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.scene === game.sceneId);
    });
  }

  function bindButtons() {
    document.querySelectorAll('[data-tool]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.tool = btn.dataset.tool;
        syncToolButtons();
        audio.click();
      });
    });
    document.querySelectorAll('[data-scene]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        game.loadScene(btn.dataset.scene);
        audio.click();
      });
    });
    const start = document.getElementById('start-btn');
    if (start) start.addEventListener('click', function () {
      ui.mode = 'play';
      audio.click();
      start.style.display = 'none';
    });
    const pause = document.getElementById('pause-btn');
    if (pause) pause.addEventListener('click', function () { ui.paused = !ui.paused; });
    const shake = document.getElementById('shake-btn');
    if (shake) shake.addEventListener('click', function () { game.shake(); });
    const reset = document.getElementById('reset-btn');
    if (reset) reset.addEventListener('click', function () { game.loadScene(game.sceneId); });
    const clear = document.getElementById('clear-btn');
    if (clear) clear.addEventListener('click', function () { game.clear(); });
  }

  Tumble.createInput(canvas, game);

  // Initial scene from ?scene=, default tower.
  const params = new URLSearchParams(window.location.search);
  const firstScene = params.get('scene') || 'tower';
  game.loadScene(firstScene);
  syncToolButtons();
  bindButtons();
  if (params.get('autostart') === '1') {
    ui.mode = 'play';
    const start = document.getElementById('start-btn');
    if (start) start.style.display = 'none';
  }

  let frames = 0;
  let fpsMark = performance.now();
  function loop(now) {
    if (ui.mode === 'play' && !ui.paused) {
      Tumble.stepWorld(world, cfg);
    }
    if (ui.toast && now > ui.toastUntil) ui.toast = '';
    Tumble.drawWorld(ctx, world);
    if (ui.mode === 'title') {
      Tumble.drawTitle(ctx);
    } else {
      Tumble.drawHud(ctx, world, ui);
    }
    frames += 1;
    if (now - fpsMark >= 1000) {
      game.fps = Math.round((frames * 1000) / (now - fpsMark));
      frames = 0;
      fpsMark = now;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Test hook: screenshots and smoke tests drive the game through this.
  if (typeof window !== 'undefined') {
    window.TumbleGame = game;
  }
  return game;
};
