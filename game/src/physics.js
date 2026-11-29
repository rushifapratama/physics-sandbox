// Tumbleworks physics: a small verlet engine written for this game, no library.
// A body is a few point masses (particles) held together by distance links.
// Boxes and beams are rigid because their corner particles are cross-braced;
// ropes are chains of loose links; wheels and balls are single heavy particles.
// Collisions are circle-vs-circle between particles, circle-vs-segment against
// every rigid edge, and particle-vs-ground/walls, with a little friction so
// things stack instead of sliding forever.
import { FIELD, GRAVITY, DRAG, SUBSTEPS, ITERATIONS } from './config.js';

let nextId = 1;

export function createParticle(x, y, radius, mass) {
  return {
    id: nextId++,
    x,
    y,
    ox: x,
    oy: y,
    r: radius,
    inv: mass > 0 ? 1 / mass : 0, // 0 inverse mass = pinned in place
    body: null,
  };
}

/** A distance link between two particles. `stiff` 1 is rigid; lower is springy. `slack` means it only pulls when stretched (a rope). `surface` marks links that act as collision surfaces; the box diagonals are bracing only. */
export function createLink(a, b, stiff, slack) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy), stiff, slack: Boolean(slack), surface: true };
}

export function createEngine() {
  return {
    particles: [],
    links: [],
    bodies: [],
    gravity: GRAVITY,
    wind: 0, // px/s^2 sideways push; 0 is calm air
    time: 0,
  };
}

export function addBody(engine, body) {
  body.id = nextId++;
  for (const p of body.particles) {
    p.body = body;
    engine.particles.push(p);
  }
  for (const l of body.links) engine.links.push(l);
  engine.bodies.push(body);
  return body;
}

export function removeBody(engine, body) {
  engine.bodies = engine.bodies.filter((b) => b !== body);
  const keep = new Set();
  for (const b of engine.bodies) for (const p of b.particles) keep.add(p);
  engine.particles = engine.particles.filter((p) => keep.has(p));
  engine.links = engine.links.filter((l) => keep.has(l.a) && keep.has(l.b));
}

/** The rigid rectangle a box or plank is made of: 4 corner particles, 4 edges and 2 diagonals. */
export function boxParticles(cx, cy, w, h, cornerRadius, mass, angle) {
  const hw = w / 2;
  const hh = h / 2;
  const cos = Math.cos(angle || 0);
  const sin = Math.sin(angle || 0);
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([lx, ly]) => createParticle(cx + lx * cos - ly * sin, cy + lx * sin + ly * cos, cornerRadius, mass / 4));
  const links = [];
  // Four edges plus two diagonals: the diagonals brace the box against
  // shearing. They are NOT collision surfaces (see below): a diagonal runs
  // at 45 degrees through the box, and its push has a large sideways
  // component that feeds a rocking stack.
  const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  for (const [i, j] of pairs) links.push(createLink(corners[i], corners[j], 1, false));
  links[4].surface = false;
  links[5].surface = false;
  return { particles: corners, links };
}

/** A beam: two end particles joined by one rigid link, drawn as a thick plank. */
export function beamParticles(x1, y1, x2, y2, mass) {
  const a = createParticle(x1, y1, 7, mass / 2);
  const b = createParticle(x2, y2, 7, mass / 2);
  return { particles: [a, b], links: [createLink(a, b, 1, false)] };
}

function solveLink(link) {
  const { a, b } = link;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  if (link.slack && dist <= link.rest) return; // a rope never pushes
  const diff = ((dist - link.rest) / dist) * link.stiff;
  const total = a.inv + b.inv;
  if (total === 0) return;
  const fa = (a.inv / total) * diff;
  const fb = (b.inv / total) * diff;
  a.x += dx * fa;
  a.y += dy * fa;
  b.x -= dx * fb;
  b.y -= dy * fb;
}

function collideGround(p) {
  const floor = FIELD.floor;
  if (p.y + p.r > floor) {
    p.y = floor - p.r;
    // Land, don't bounce: kill most of the downward speed and bleed off the
    // sideways slide, or a stack of boxes shivers forever on its own feet.
    const vy = p.y - p.oy;
    p.oy = p.y + vy * 0.15;
    const vx = (p.x - p.ox) * 0.8;
    p.ox = p.x - vx;
  }
  if (p.y - p.r < 0) {
    p.y = p.r;
    p.oy = p.y + (p.y - p.oy) * -0.3;
  }
  if (p.x - p.r < 0) {
    p.x = p.r;
    p.ox = p.x + (p.x - p.ox) * -0.4;
  }
  if (p.x + p.r > FIELD.width) {
    p.x = FIELD.width - p.r;
    p.ox = p.x + (p.x - p.ox) * -0.4;
  }
}

function collidePair(a, b) {
  // Pinned anchors (inv 0) are fixed points for links, not physical
  // obstacles: a wheel rolling past a ramp pin must not be launched by it.
  if (a.inv === 0 || b.inv === 0) return 0;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return 0;
  const dist = Math.sqrt(d2);
  const total = a.inv + b.inv;
  if (total === 0) return 0;
  // Damp the approach: a pure position correction feeds energy into a
  // stack every pass, so killing the closing velocity makes the contact
  // dead instead of springy. (Killing the post-push velocity too made the
  // bridge's swinging wrecker go wild, so only the approach is damped.)
  const nx = dx / dist;
  const ny = dy / dist;
  const rvx = (b.x - b.ox) - (a.x - a.ox);
  const rvy = (b.y - b.oy) - (a.y - a.oy);
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const j = -vn / total;
    a.ox += nx * j * a.inv;
    a.oy += ny * j * a.inv;
    b.ox -= nx * j * b.inv;
    b.oy -= ny * j * b.inv;
  }
  const push = (min - dist) / dist;
  const fa = (a.inv / total) * push;
  const fb = (b.inv / total) * push;
  a.x -= dx * fa;
  a.y -= dy * fa;
  b.x += dx * fb;
  b.y += dy * fb;
  return min - dist; // how deep the overlap was, for the thud sound
}

/** Push a particle out of a rigid edge (a box side or a beam) treated as a capsule. */
function collideSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  if (len2 === 0) return 0;
  let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  const dx = p.x - cx;
  const dy = p.y - cy;
  // The edge is the line between two corner particles of radius 7, so its
  // surface sits 7 px off the line: a particle of radius r rests with its
  // centre r + 7 px from the line. (r + 4 let boxes sink 3 px into each
  // other, so a stack rested on two round corner particles — a ball on a
  // ball — and any sideways nudge grew until the stack exploded.)
  const min = p.r + 7;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return 0;
  const dist = Math.sqrt(d2);
  // Damp the approach, as in collidePair.
  const nx = dx / dist;
  const ny = dy / dist;
  const evx = (a.x - a.ox) * (1 - t) + (b.x - b.ox) * t;
  const evy = (a.y - a.oy) * (1 - t) + (b.y - b.oy) * t;
  const vn = (p.x - p.ox - evx) * nx + (p.y - p.oy - evy) * ny;
  if (vn < 0) {
    p.ox += nx * vn;
    p.oy += ny * vn;
  }
  const push = (min - dist) / dist;
  p.x += dx * push;
  p.y += dy * push;
  return min - dist;
}

/** Advance the world by `dt` seconds (fixed 1/60 s from the game loop). */
export function stepEngine(engine, dt, onImpact) {
  const h = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s += 1) {
    const g = engine.gravity * h * h;
    const w = engine.wind * h * h;
    for (const p of engine.particles) {
      if (p.inv === 0) continue;
      const vx = (p.x - p.ox) * DRAG;
      const vy = (p.y - p.oy) * DRAG;
      p.ox = p.x;
      p.oy = p.y;
      p.x += vx + w;
      p.y += vy + g;
    }
    for (let i = 0; i < ITERATIONS; i += 1) {
      for (const l of engine.links) solveLink(l);
      for (const p of engine.particles) collideGround(p);
      const ps = engine.particles;
      for (let a = 0; a < ps.length; a += 1) {
        for (let b = a + 1; b < ps.length; b += 1) {
          const depth = collidePair(ps[a], ps[b]);
          if (depth > 6 && onImpact) onImpact(depth, (ps[a].x + ps[b].x) / 2, (ps[a].y + ps[b].y) / 2);
        }
      }
      // Rigid edges push stray particles out so boxes stack instead of sinking.
      // Pinned particles (pin anchors) are skipped: they sit exactly on the
      // bodies they hold and must never be shoved out of them.
      for (const body of engine.bodies) {
        if (body.kind !== 'box' && body.kind !== 'beam') continue;
        for (const l of body.links) {
          if (l.stiff !== 1 || !l.surface) continue;
          for (const p of engine.particles) {
            if (p.body === body || p.inv === 0) continue;
            collideSegment(p, l.a, l.b);
          }
        }
      }
    }
    engine.time += h;
  }
}

/** Speed of a particle in px/s, for tumble scoring. The displacement is per
 *  substep, so the factor is 60 frames/s times SUBSTEPS substeps/frame. */
export function particleSpeed(p) {
  const vx = (p.x - p.ox) * 60 * SUBSTEPS;
  const vy = (p.y - p.oy) * 60 * SUBSTEPS;
  return Math.hypot(vx, vy);
}

/** Centre of a body, for labels and the score. */
export function bodyCentre(body) {
  let x = 0;
  let y = 0;
  for (const p of body.particles) {
    x += p.x;
    y += p.y;
  }
  return { x: x / body.particles.length, y: y / body.particles.length };
}
