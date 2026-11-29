// Tumbleworks — the world: parts, preset scenes, scoring and tumbles.
// A part is a body in the verlet engine. Building one is worth 10 points.
// A body that rested and then suddenly moves fast has tumbled: +25, once.
var Tumble = (typeof globalThis !== 'undefined' ? globalThis.Tumble : null) || (globalThis.Tumble = {});

Tumble.createWorld = function createWorld(rng) {
  return {
    engine: Tumble.createEngine(),
    rng: rng,
    score: 0,
    built: 0,
    tumbles: 0,
    time: 0,
    driving: 0,
    cars: [],
    restedFrames: new Map(),
    // Bodies that have rested for REST_FRAMES in a row. Sticky: once a
    // body has rested, it stays rested until it tumbles, so a slow tip
    // still counts when it picks up speed.
    rested: new Set(),
    tumbled: new Set(),
    onTumble: null,
    // A preset may set this: run once after the scene settles, e.g. to
    // release a ball or start the car, so the action happens in front of
    // the player instead of during the settle.
    afterSettle: null
  };
};

function registerPart(world, body) {
  world.built += 1;
  world.score += Tumble.config.POINTS_PER_PART;
  return body;
}

// A box: four corner particles, edge links and both diagonals.
// inv overrides the corner inverse mass: a stack stays up when the lower
// boxes are heavier, because a contact correction is split by inverse
// mass — a light upper box is pushed up while its heavy support barely
// moves down. Default 1 (NORMAL_INV_MASS).
Tumble.addBox = function addBox(world, x, y, w, h, angle, inv) {
  const a = angle || 0;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const hw = w / 2;
  const hh = h / 2;
  const mass = inv === undefined ? Tumble.config.NORMAL_INV_MASS : inv;
  const corners = [
    [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]
  ].map(function (c) {
    const rx = c[0] * cos - c[1] * sin;
    const ry = c[0] * sin + c[1] * cos;
    return Tumble.createParticle(world.engine, x + rx, y + ry, 7, mass);
  });
  const links = [];
  const link = function (i, j, stiff) {
    links.push(Tumble.createLink(world.engine, corners[i], corners[j], stiff));
  };
  link(0, 1, 1); link(1, 2, 1); link(2, 3, 1); link(3, 0, 1);
  link(0, 2, 1); link(1, 3, 1);
  const body = { kind: 'box', particles: corners, links: links, color: Tumble.partColor(world.rng), w: w, h: h };
  Tumble.addBody(world.engine, body);
  return registerPart(world, body);
};

// A ball: a single heavy-ish particle.
Tumble.addBall = function addBall(world, x, y, radius, heavy) {
  const inv = heavy ? Tumble.config.WRECKER_INV_MASS : Tumble.config.NORMAL_INV_MASS;
  const p = Tumble.createParticle(world.engine, x, y, radius, inv);
  const body = { kind: 'ball', particles: [p], links: [], color: heavy ? Tumble.config.COLORS.wrecker : Tumble.partColor(world.rng), r: radius };
  Tumble.addBody(world.engine, body);
  return registerPart(world, body);
};

// A beam between two points: two particles, one stiff link.
Tumble.addBeam = function addBeam(world, x1, y1, x2, y2) {
  const a = Tumble.createParticle(world.engine, x1, y1, 6, Tumble.config.NORMAL_INV_MASS);
  const b = Tumble.createParticle(world.engine, x2, y2, 6, Tumble.config.NORMAL_INV_MASS);
  const link = Tumble.createLink(world.engine, a, b, 1);
  const body = { kind: 'beam', particles: [a, b], links: [link], color: Tumble.config.COLORS.beam, thick: 12 };
  Tumble.addBody(world.engine, body);
  return registerPart(world, body);
};

// A wheel: one particle that rolls, with a spoke angle for drawing.
Tumble.addWheel = function addWheel(world, x, y, radius) {
  const p = Tumble.createParticle(world.engine, x, y, radius, Tumble.config.NORMAL_INV_MASS);
  const body = { kind: 'wheel', particles: [p], links: [], color: Tumble.config.COLORS.wheel, r: radius, angle: 0 };
  Tumble.addBody(world.engine, body);
  return registerPart(world, body);
};

// A rope: a chain of small particles. The first is pinned (an anchor).
Tumble.addRope = function addRope(world, x1, y1, x2, y2, segments) {
  const n = segments || 8;
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const inv = i === 0 ? Tumble.config.PIN_INV_MASS : Tumble.config.NORMAL_INV_MASS;
    pts.push(Tumble.createParticle(world.engine, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 4, inv));
  }
  const links = [];
  for (let i = 0; i < n; i += 1) links.push(Tumble.createLink(world.engine, pts[i], pts[i + 1], 1));
  const body = { kind: 'rope', particles: pts, links: links, color: Tumble.config.COLORS.rope };
  Tumble.addBody(world.engine, body);
  return registerPart(world, body);
};

// A pin: one anchored particle. Other parts can hang from it.
Tumble.addPin = function addPin(world, x, y) {
  const p = Tumble.createParticle(world.engine, x, y, 6, Tumble.config.PIN_INV_MASS);
  const body = { kind: 'pin', particles: [p], links: [], color: Tumble.config.COLORS.pin };
  Tumble.addBody(world.engine, body);
  return registerPart(world, body);
};

// A wrecker: a rope hung from a pivot with a heavy ball at the end.
Tumble.addWrecker = function addWrecker(world, x, y, drop, radius) {
  const rope = Tumble.addRope(world, x, y, x, y + drop, 7);
  const end = rope.particles[rope.particles.length - 1];
  const ball = Tumble.addBall(world, x, y + drop + radius, radius, true);
  const tie = Tumble.createLink(world.engine, end, ball.particles[0], 1);
  world.engine.links.push(tie);
  ball.links.push(tie);
  return { rope: rope, ball: ball };
};

// A car: a wooden chassis on two rigidly linked wheels, motorised.
// Heavy chassis (inv 0.3): a light chassis bounces on its wheel links
// when it settles and the bounce couples into a sideways launch.
Tumble.addCar = function addCar(world, x, y) {
  const chassis = Tumble.addBox(world, x, y - 18, 96, 26, 0, 0.3);
  chassis.kind = 'box';
  chassis.car = true;
  chassis.color = '#e4572e';
  const front = Tumble.addWheel(world, x + 48, y + 8, 15);
  const back = Tumble.addWheel(world, x - 48, y + 8, 15);
  const stiff = function (a, b) {
    const l = Tumble.createLink(world.engine, a, b, 1);
    chassis.links.push(l);
    return l;
  };
  stiff(chassis.particles[2], front.particles[0]);
  stiff(chassis.particles[3], back.particles[0]);
  const car = { chassis: chassis, front: front, back: back };
  world.cars.push(car);
  return car;
};

// A shallow ramp: a beam pinned at both ends.
Tumble.addRamp = function addRamp(world, x, y) {
  const beam = Tumble.addBeam(world, x - 130, y + 20, x + 130, y - 20);
  Tumble.addPin(world, x - 130, y + 20);
  Tumble.addPin(world, x + 130, y - 20);
  return beam;
};

Tumble.clearWorld = function clearWorld(world) {
  world.engine = Tumble.createEngine();
  world.score = 0;
  world.built = 0;
  world.tumbles = 0;
  world.time = 0;
  world.driving = 0;
  world.cars = [];
  world.restedFrames = new Map();
  world.rested = new Set();
  world.tumbled = new Set();
  world.afterSettle = null;
};

Tumble.removeOne = function removeOne(world, body) {
  if (!body) return;
  Tumble.removeBody(world.engine, body);
  Tumble.wakeAll(world);
  world.score = Math.max(0, world.score - 5);
  world.cars = world.cars.filter(function (c) { return c.chassis !== body && c.front !== body && c.back !== body; });
};

// The body whose nearest particle is within radius of (x, y).
Tumble.bodyAt = function bodyAt(world, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const body of world.engine.bodies) {
    for (const p of body.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = body; }
    }
  }
  return best;
};

// The particle nearest (x, y), for dragging a part around.
Tumble.particleAt = function particleAt(world, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const p of world.engine.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
};

// Wake every body (shake, new part, scene start).
Tumble.wakeAll = function wakeAll(world) {
  for (const body of world.engine.bodies) body.sleeping = false;
};

// The car motor: after the solver, drive the wheels AND the chassis to
// the cruising speed so the car rolls right instead of accelerating
// without bound. Both move at the same speed, so the car rolls as one
// unit: driving the wheels alone cannot drag the heavy chassis, and
// driving the chassis alone let it outrun the floor-slowed wheels.
function driveCars(world, cfg) {
  if (!world.driving) return;
  for (const car of world.cars) {
    const parts = car.front.particles.concat(car.back.particles);
    for (const p of parts) {
      if (p.inv === 0) continue;
      // Driving wakes the car: a settled car must roll when told to.
      if (p.body) p.body.sleeping = false;
      p.px = p.x - cfg.CAR_CRUISE;
    }
    // Drive the chassis at the same cruise speed so the whole car rolls
    // together; wake it too so it is not frozen while its wheels roll.
    if (car.chassis) {
      car.chassis.sleeping = false;
      for (const p of car.chassis.particles) {
        p.px = p.x - cfg.CAR_CRUISE;
      }
    }
  }
}

// Resting / tumble bookkeeping, once per frame.
function trackTumbles(world, cfg) {
  for (const body of world.engine.bodies) {
    if (body.kind === 'pin') continue;
    const speed = Tumble.bodySpeed(body);
    // Rest is sticky: once a body has sat quiet for REST_FRAMES in a row
    // it counts as rested until it tumbles, so a slow tip still counts
    // when it picks up speed.
    if (speed < cfg.REST_SPEED) {
      const frames = (world.restedFrames.get(body) || 0) + 1;
      world.restedFrames.set(body, frames);
      if (frames >= cfg.REST_FRAMES) {
        world.rested.add(body);
      }
      // Sleep sooner than the tumble rest window: freeze in place so a
      // settled stack stands instead of creeping apart. Woken by a hit,
      // a shake, or a new part.
      if (frames >= cfg.SLEEP_FRAMES) {
        body.sleeping = true;
      }
    } else {
      world.restedFrames.set(body, 0);
    }
    if (world.rested.has(body) && !world.tumbled.has(body) && speed > cfg.TUMBLE_SPEED) {
      world.rested.delete(body);
      world.tumbled.add(body);
      world.tumbles += 1;
      world.score += cfg.POINTS_PER_TUMBLE;
      if (world.onTumble) world.onTumble(body);
    }
    // Spin wheels by how far they rolled.
    if (body.kind === 'wheel') {
      const p = body.particles[0];
      body.angle += (p.x - p.px) / Math.max(1, body.r);
    }
  }
}

// Advance the world one animation frame.
Tumble.stepWorld = function stepWorld(world, cfg) {
  for (let i = 0; i < cfg.SUBSTEPS; i += 1) {
    Tumble.stepEngine(world.engine, cfg);
    driveCars(world, cfg);
  }
  world.time += 1;
  trackTumbles(world, cfg);
};

// A sharp jolt: fling every loose particle sideways to collapse structures.
Tumble.shakeWorld = function shakeWorld(world) {
  Tumble.wakeAll(world);
  for (const p of world.engine.particles) {
    if (p.inv === 0) continue;
    p.px = p.x - (world.rng() * 14 - 7);
    p.py = p.y - (world.rng() * 6 - 3);
  }
};

// ---- preset scenes ----

function presetTower(world) {
  const cfg = Tumble.config;
  const cx = cfg.FIELD.width / 2;
  const floor = cfg.FIELD.floor;
  // One wide slab per row, rows 56 apart, heavier base (inv 0.3/0.6/1):
  // two narrow columns unzip sideways in this engine — their facing
  // corner particles overlap and the cap loads the outer corners — while
  // a single wide slab rests across its whole top edge and stands.
  // The capstone's corners land on the top slab's top edge; the ball
  // rests on the capstone.
  const rowInv = [0.3, 0.6, 1];
  for (let row = 0; row < 3; row += 1) {
    const y = floor - 28 - row * 56;
    Tumble.addBox(world, cx, y, 200, 42, 0, rowInv[row]);
  }
  Tumble.addBox(world, cx, floor - 28 - 3 * 56, 82, 42, 0);
  // Ball 2 px higher than the naive rest spot: at floor-236 it lands just
  // wrong and the stack unzips; at floor-238 it lands softly and the
  // tower stands for 900+ frames. (Verlet stacks are knife-edge; the
  // exact drop matters.)
  Tumble.addBall(world, cx, floor - 238, 16, false);
}

function presetBridge(world) {
  const cfg = Tumble.config;
  const floor = cfg.FIELD.floor;
  Tumble.addBox(world, 300, floor - 67, 60, 120, 0);
  Tumble.addBox(world, 980, floor - 67, 60, 120, 0);
  // One rigid deck box spanning both pillars: a joint-chain deck sags
  // because a verlet link chain is a mechanism, not a beam. A single box
  // is rigid (diagonal links) and its bottom corners rest on the pillar
  // tops. Balls rest on the deck's top edge.
  Tumble.addBox(world, 640, floor - 151, 700, 20, 0);
  Tumble.addBall(world, 560, floor - 182, 18, false);
  Tumble.addBall(world, 700, floor - 178, 14, false);
  const wrecker = Tumble.addWrecker(world, 640, 60, 200, 26);
  wrecker.ball.particles[0].px -= 4; // a push, so it swings from the start
}

function presetDomino(world) {
  const cfg = Tumble.config;
  const floor = cfg.FIELD.floor;
  // Lean a touch to the right (0.06 rad): a floor-rolling ball strikes
  // below a domino's centre, which would tip it back toward the ball.
  // The lean makes gravity finish the tip forward, so the chain runs.
  for (let i = 0; i < 12; i += 1) {
    Tumble.addBox(world, 300 + i * 62, floor - 34, 16, 68, 0.06);
  }
  const ball = Tumble.addBall(world, 210, floor - 20, 20, false);
  // Kick it only after the scene settles, so the chain falls in view.
  world.afterSettle = function () { ball.particles[0].px -= 6; };
}

function presetCar(world) {
  const cfg = Tumble.config;
  const floor = cfg.FIELD.floor;
  Tumble.addRamp(world, 880, floor - 37);
  Tumble.addCar(world, 560, floor - 23);
  Tumble.addBox(world, 1150, floor - 29, 90, 44, 0);
  Tumble.addBox(world, 1150, floor - 87, 70, 44, 0);
  // Start driving only after the scene settles, so the car sets off in view.
  world.afterSettle = function () { world.driving = 1; };
}

function presetCatapult(world) {
  const cfg = Tumble.config;
  const floor = cfg.FIELD.floor;
  // A lever arm of two beams sharing a middle particle, pinned at the
  // middle to a fulcrum post: a real catapult. A heavy ball drops on the
  // short end and flings the light ball off the long end.
  const post = Tumble.addBeam(world, 550, floor, 550, floor - 140);
  Tumble.addPin(world, 550, floor);
  Tumble.addPin(world, 550, floor - 140);
  const left = Tumble.createParticle(world.engine, 420, floor - 90, 7, 1.5);
  const mid = Tumble.createParticle(world.engine, 550, floor - 140, 7, 1.5);
  const right = Tumble.createParticle(world.engine, 680, floor - 190, 7, 1.5);
  const arm = {
    kind: 'beam', particles: [left, mid, right],
    links: [
      Tumble.createLink(world.engine, left, mid, 1),
      Tumble.createLink(world.engine, mid, right, 1),
      Tumble.createLink(world.engine, left, right, 1)
    ],
    color: Tumble.config.COLORS.beam, thick: 12
  };
  Tumble.addBody(world.engine, arm);
  world.built += 1;
  world.score += Tumble.config.POINTS_PER_PART;
  Tumble.addBall(world, 680, floor - 216, 14, false);
  const weight = Tumble.addBall(world, 420, floor - 170, 22, true);
  // Hold the weight up until the scene settles, then drop it on the lever.
  const wp = weight.particles[0];
  wp.inv = 0;
  world.afterSettle = function () {
    wp.inv = Tumble.config.WRECKER_INV_MASS;
    wp.py -= 2;
  };
  void post;
}

const PRESETS = {
  tower: presetTower,
  bridge: presetBridge,
  domino: presetDomino,
  car: presetCar,
  catapult: presetCatapult
};

Tumble.loadScene = function loadScene(world, sceneId) {
  Tumble.clearWorld(world);
  const build = PRESETS[sceneId] || PRESETS.tower;
  build(world);
  // Let the scene settle so the first frame looks built, not falling, and
  // so parts count as rested before anything is set in motion.
  for (let i = 0; i < 30; i += 1) Tumble.stepWorld(world, Tumble.config);
  if (world.afterSettle) world.afterSettle();
  // Start awake: the settle may have put bodies to sleep, but the scene's
  // own action (domino kick, car start, catapult drop) must run.
  Tumble.wakeAll(world);
  world.time = 0;
};
