// Tumbleworks world: the bodies a player builds, the preset scenes, and the score.
// A body is a small record the renderer draws and the engine moves; everything
// a body is made of lives in physics.js (particles + links).
import { FIELD } from './config.js';
import {
  addBody,
  beamParticles,
  bodyCentre,
  boxParticles,
  createEngine,
  createLink,
  createParticle,
  particleSpeed,
  removeBody,
  stepEngine,
} from './physics.js';
import { pick } from './random.js';

const PALETTE = ['#e4572e', '#f3a712', '#2e86ab', '#7fb069', '#a06cd5', '#ef476f', '#118ab2'];
const WOOD = ['#b07d4f', '#9c6b3f', '#c08a54'];

export function createWorld(rng) {
  return {
    engine: createEngine(),
    rng,
    score: 0,
    built: 0,
    tumbles: 0,
    smashes: 0,
    paused: false,
    windOn: false,
    gravity: 1,
    shakeAt: -1,
    driving: 0, // -1, 0, 1: the car preset's motor
    tumbledIds: new Set(),
    resting: new Map(), // body id -> seconds its particles have been slow
    time: 0,
  };
}

function colour(rng, list) {
  return pick(rng, list || PALETTE);
}

export function addBall(world, x, y, r, heavy) {
  const p = createParticle(x, y, r, heavy ? 14 : 2.2);
  const body = { kind: 'ball', particles: [p], links: [], color: heavy ? '#3a3f4a' : colour(world.rng, PALETTE), heavy: Boolean(heavy), spin: 0 };
  addBody(world.engine, body);
  world.built += 1;
  world.score += 10;
  return body;
}

export function addBox(world, cx, cy, w, h, angle) {
  const { particles, links } = boxParticles(cx, cy, w, h, 7, 4, angle || 0);
  const body = { kind: 'box', particles, links, color: colour(world.rng, WOOD), w, h };
  addBody(world.engine, body);
  world.built += 1;
  world.score += 10;
  return body;
}

export function addBeam(world, x1, y1, x2, y2) {
  const { particles, links } = beamParticles(x1, y1, x2, y2, 3);
  const body = { kind: 'beam', particles, links, color: colour(world.rng, WOOD), thick: 12 };
  addBody(world.engine, body);
  world.built += 1;
  world.score += 10;
  return body;
}

export function addWheel(world, x, y, r) {
  const p = createParticle(x, y, r, 3);
  const body = { kind: 'wheel', particles: [p], links: [], color: '#2b2d33', r, spin: 0 };
  addBody(world.engine, body);
  world.built += 1;
  world.score += 10;
  return body;
}

/** A rope from (x1, y1) to (x2, y2): a chain of small particles, slack links. */
export function addRope(world, x1, y1, x2, y2) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(2, Math.min(14, Math.round(length / 26)));
  const particles = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    particles.push(createParticle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3.5, 0.5));
  }
  const links = [];
  for (let i = 0; i < n; i += 1) links.push(createLink(particles[i], particles[i + 1], 0.95, true));
  const body = { kind: 'rope', particles, links, color: '#8a6d3b' };
  addBody(world.engine, body);
  world.built += 1;
  world.score += 10;
  return body;
}

/** Pin a particle to a fixed point in the world (a hinge, a crane hook, a ramp). */
export function addPin(world, x, y, target) {
  const anchor = createParticle(x, y, 4, 0); // inverse mass 0: never moves
  const body = { kind: 'pin', particles: [anchor], links: target ? [createLink(anchor, target, 1, false)] : [], color: '#555', target: target || null };
  addBody(world.engine, body);
  return body;
}

/** A wrecking ball: a heavy steel ball on a rope from a crane hook above. */
export function addWrecker(world, hookX, hookY, ballX, ballY) {
  const rope = addRope(world, hookX, hookY, ballX, ballY);
  const ball = addBall(world, ballX, ballY, 26, true);
  addPin(world, hookX, hookY, rope.particles[0]);
  // Tie the rope's tail to the ball so the swing carries it.
  const tie = createLink(rope.particles[rope.particles.length - 1], ball.particles[0], 1, false);
  world.engine.links.push(tie);
  ball.links.push(tie);
  return { rope, ball };
}

/** A little car: a wooden chassis on two wheels, held by rigid links, motorised. */
export function addCar(world, x, y) {
  const { particles, links } = boxParticles(x, y - 18, 96, 26, 7, 5, 0);
  const chassis = { kind: 'box', particles, links, color: '#e4572e', w: 96, h: 26, car: true };
  addBody(world.engine, chassis);
  const front = addWheel(world, x + 30, y + 25, 15);
  const back = addWheel(world, x - 30, y + 25, 15);
  // Rigid links, not soft ones: soft links are springs, and a motor driving
  // spring-mounted wheels is a driven oscillator — the wheels bunch up,
  // the links snap the chassis forward, and the car launches itself.
  // (0.9 was tried as suspension for the spawn bounce; it did not help,
  // so the struts stay fully rigid.)
  const rigid = (a, b) => createLink(a, b, 1, false);
  const strutF = rigid(particles[2], front.particles[0]);
  const strutB = rigid(particles[3], back.particles[0]);
  strutF.surface = false; // internal struts, not collision surfaces
  strutB.surface = false;
  world.engine.links.push(strutF, strutB);
  chassis.links.push(strutF, strutB);
  world.built += 1;
  world.score += 10;
  return { chassis, front, back };
}

/** A ramp of pinned beams the car can launch off. Kept shallow (40 px rise
    over 260 px, ~9 deg): a steep ramp pitched the car up to near-vertical
    at the lip and it backflipped instead of launching cleanly. */
export function addRamp(world, x, y) {
  const beam = addBeam(world, x - 130, y + 20, x + 130, y - 20);
  addPin(world, x - 130, y + 20, beam.particles[0]);
  addPin(world, x + 130, y - 20, beam.particles[1]);
  return beam;
}

export function clearWorld(world) {
  world.engine = createEngine();
  world.score = 0;
  world.built = 0;
  world.tumbles = 0;
  world.smashes = 0;
  world.tumbledIds = new Set();
  world.resting = new Map();
  world.time = 0;
  world.driving = 0;
}

export function removeOne(world, body) {
  if (!body) return;
  removeBody(world.engine, body);
  world.score = Math.max(0, world.score - 5);
}

/** Find the body whose nearest particle is within `radius` of (x, y). */
export function bodyAt(world, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const body of world.engine.bodies) {
    for (const p of body.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = body;
      }
    }
  }
  return best;
}

/** The particle of a body nearest (x, y), for dragging a part around. */
export function particleAt(world, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const p of world.engine.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// ---- presets ----

function presetTower(world) {
  const cx = FIELD.width / 2;
  const floor = FIELD.floor;
  // A straight stack of eight identical planks, a Jenga tower, crowned by
  // a ball. Planks stack: a beam is two particles and one link, exactly
  // constrained, so a stack of them settles and stays. A stack of
  // cross-braced boxes does not — the box-on-box contact rocks harder every
  // step until the stack explodes on its own (see work/dbg9.mjs). Stepped
  // planks (each shorter than the one below) also grow unstable past six
  // layers, while identical planks stay put (see work/dbg11.mjs). A beam's
  // particles are 7 px, so a resting beam's centre sits 7 px above what it
  // rests on and layers sit 14 px apart for an exact rest.
  for (let i = 0; i < 8; i += 1) {
    const y = floor - 7 - i * 14;
    addBeam(world, cx - 80, y, cx + 80, y);
  }
  addBall(world, cx, floor - 7 - 7 * 14 - 7 - 16, 16, false);
}

/** A beam body from two existing particles (a bridge deck shares its joints). */
function beamBetween(world, a, b) {
  const body = { kind: 'beam', particles: [a, b], links: [createLink(a, b, 1, false)], color: colour(world.rng, WOOD), thick: 12 };
  addBody(world.engine, body);
  world.built += 1;
  world.score += 10;
  return body;
}

function presetBridge(world) {
  const floor = FIELD.floor;
  // Pillars 120 px tall: half-height 60 plus a 7 px corner particle, so the
  // centre sits 67 px above the floor and the top surface is at floor - 134.
  addBox(world, 300, floor - 67, 60, 120, 0);
  addBox(world, 980, floor - 67, 60, 120, 0);
  // One long beam for the deck, resting on both pillars. A chain of short
  // beams sharing joints sags and slides off the pillars (the joints are
  // hinges, and triangulation did not save it); a single rigid beam cannot
  // bend, so it stays put. A beam particle is 7 px, so its centre sits 7 px
  // above the pillar top.
  addBeam(world, 300, floor - 141, 980, floor - 141);
  addBall(world, 560, floor - 166, 18, false);
  addBall(world, 700, floor - 166, 14, false);
  addWrecker(world, 640, 60, 520, 260);
}

function presetDomino(world) {
  const floor = FIELD.floor;
  for (let i = 0; i < 12; i += 1) {
    addBox(world, 300 + i * 62, floor - 41, 16, 68, 0);
  }
  const ball = addBall(world, 210, floor - 20, 20, false);
  ball.particles[0].ox -= 9; // rolling start toward the first domino
}

function presetCar(world) {
  // The car's wheels sit at y + 25: 30 px below the chassis bottom edge,
  // 8 px clear of the segment-collision distance, so the wheels never touch
  // the chassis at spawn. Closer than that, the segment push fights the
  // floor clamp and the car launches itself. y = floor - 40 puts the wheel
  // centres 15 px above the floor, resting on it.
  addRamp(world, 880, FIELD.floor - 27);
  addCar(world, 650, FIELD.floor - 40);
  // Boxes 44 px tall: half-height 22 plus a 7 px corner particle, so the
  // bottom one rests at floor - 29 and the one on top of it at floor - 87.
  addBox(world, 1150, FIELD.floor - 29, 90, 44, 0);
  addBox(world, 1150, FIELD.floor - 87, 70, 44, 0);
  world.driving = 1;
}

function presetCatapult(world) {
  const floor = FIELD.floor;
  // A lever arm of two beams sharing a middle particle, pinned at the middle
  // to a fulcrum post: a real catapult. A heavy ball drops on the short end.
  const left = createParticle(420, floor - 90, 7, 1.5);
  const mid = createParticle(550, floor - 140, 7, 1.5);
  const right = createParticle(680, floor - 190, 7, 1.5);
  const arm = {
    kind: 'beam',
    particles: [left, mid, right],
    links: [createLink(left, mid, 1, false), createLink(mid, right, 1, false), createLink(left, right, 1, false)],
    color: '#b07d4f',
    thick: 12,
  };
  addBody(world.engine, arm);
  world.built += 1;
  world.score += 10;
  addPin(world, 550, floor - 140, mid); // the fulcrum, exactly on the arm
  addBall(world, 660, floor - 215, 15, false); // the payload on the long end
  addBall(world, 420, floor - 330, 22, true); // the hammer ball, falls straight onto the short end
}

export const PRESET_BUILDERS = {
  tower: presetTower,
  bridge: presetBridge,
  domino: presetDomino,
  car: presetCar,
  catapult: presetCatapult,
};

export function loadPreset(world, id) {
  clearWorld(world);
  const build = PRESET_BUILDERS[id];
  if (build) build(world);
}

/** One fixed step of the world: engine, car motor, tumble scoring, shake. */
export function stepWorld(world, dt) {
  const engine = world.engine;
  engine.gravity = 1400 * world.gravity;
  engine.wind = world.windOn ? 260 * Math.sin(world.time * 0.7) : 0;
  if (world.shakeAt >= 0 && world.time >= world.shakeAt) {
    for (const p of engine.particles) {
      if (p.inv === 0) continue;
      p.ox -= (world.rng() - 0.5) * 26;
      p.oy -= world.rng() * 18;
    }
    world.shakeAt = -1;
  }
  let loud = 0;
  stepEngine(engine, dt, (depth) => {
    if (depth > loud) loud = depth;
  });
  world.time += dt;
  // The car motor, applied AFTER the solver: it sets the wheels' horizontal
  // velocity to a cruising speed outright. Setting it before the solver let
  // the link corrections add velocity on top of the cap, and the diagonal
  // struts turned the chassis weight into thrust, so the car accelerated
  // to 900 px/s on flat ground and launched itself off the ramp.
  if (world.driving !== 0) {
    for (const body of engine.bodies) {
      if (body.kind === 'wheel' || body.car) {
        // Drive every particle of the car, chassis included: the wheels
        // alone could not drag the heavy chassis through the diagonal
        // struts without the struts turning the chassis weight into
        // horizontal thrust, and the car launched itself.
        for (const p of body.particles) p.ox = p.x - world.driving * 2.0; // px per substep, ~240 px/s
      }
    }
  }
  // Tumble scoring: a built body that rested, then suddenly moves fast, counts once.
  // "Rested" means under 80 px/s: a stack of boxes always shivers a little.
  for (const body of engine.bodies) {
    if (body.kind === 'pin' || body.kind === 'rope') continue;
    let fastest = 0;
    for (const p of body.particles) fastest = Math.max(fastest, particleSpeed(p));
    const rest = world.resting.get(body.id) || 0;
    if (fastest < 80) {
      world.resting.set(body.id, rest + dt);
    } else if (rest > 1 && fastest > 250 && !world.tumbledIds.has(body.id)) {
      world.tumbledIds.add(body.id);
      world.tumbles += 1;
      world.score += 25;
      const c = bodyCentre(body);
      if (c.y > FIELD.floor - 120) world.smashes += 1;
    }
    // Note: rest is deliberately NOT reset when a body moves without
    // tumbling. Resetting it meant a graze (80–250 px/s) zeroed the timer
    // and the body could never re-accumulate a second of rest while it was
    // still moving — so the real smash that followed counted nothing.
    // A body counts once ever (tumbledIds), so no reset is needed.
  }
  // Wheel spin follows rolling.
  for (const body of engine.bodies) {
    if (body.kind === 'wheel') {
      const p = body.particles[0];
      body.spin += ((p.x - p.ox) / Math.max(1, body.r)) * 0.9;
    }
  }
  return loud;
}
