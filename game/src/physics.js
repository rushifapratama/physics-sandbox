// Tumbleworks — hand-written verlet physics engine. No library.
// Particles carry a position and their previous position; velocity is
// implicit (position minus previous position). Links are distance
// constraints solved by relaxation. Bodies are groups of particles.
var Tumble = (typeof globalThis !== 'undefined' ? globalThis.Tumble : null) || (globalThis.Tumble = {});

Tumble.createEngine = function createEngine() {
  return { particles: [], links: [], bodies: [] };
};

Tumble.createParticle = function createParticle(engine, x, y, radius, invMass) {
  const p = { x: x, y: y, px: x, py: y, r: radius, inv: invMass };
  engine.particles.push(p);
  return p;
};

Tumble.createLink = function createLink(engine, a, b, stiffness) {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  const link = { a: a, b: b, rest: rest, stiff: stiffness };
  engine.links.push(link);
  return link;
};

Tumble.addBody = function addBody(engine, body) {
  engine.bodies.push(body);
  body.sleeping = false;
  body.particles.forEach(function (p) { p.body = body; });
  // A new part wakes the scene, so it can land on — and disturb — a
  // settled stack instead of hovering over frozen bodies.
  for (const other of engine.bodies) {
    if (other !== body) other.sleeping = false;
  }
  return body;
};

Tumble.removeBody = function removeBody(engine, body) {
  engine.bodies = engine.bodies.filter(function (b) { return b !== body; });
  const keep = new Set();
  engine.bodies.forEach(function (b) { b.particles.forEach(function (p) { keep.add(p); }); });
  engine.particles = engine.particles.filter(function (p) { return keep.has(p); });
  engine.links = engine.links.filter(function (l) { return keep.has(l.a) && keep.has(l.b); });
};

// Speed of one particle in px per substep.
Tumble.particleSpeed = function particleSpeed(p) {
  return Math.hypot(p.x - p.px, p.y - p.py);
};

// Fastest particle speed of a body.
Tumble.bodySpeed = function bodySpeed(body) {
  let top = 0;
  for (const p of body.particles) {
    const s = Tumble.particleSpeed(p);
    if (s > top) top = s;
  }
  return top;
};

function integrate(engine, cfg) {
  for (const p of engine.particles) {
    if (p.inv === 0) continue;
    // Sleeping bodies are frozen: they settled and stay put until woken
    // by a hit, a shake, or a new part. This is what keeps a stack of
    // boxes standing in an engine with no static friction.
    if (p.body && p.body.sleeping) continue;
    const vx = (p.x - p.px) * cfg.DAMPING;
    const vy = (p.y - p.py) * cfg.DAMPING;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + cfg.GRAVITY;
  }
}

// Wake a sleeping body when an awake particle hits it, so a dropped
// ball or a falling domino sets a settled stack moving again. The
// threshold sits just above REST_SPEED: a tipping domino moves slowly,
// but a merely creeping stack stays below it and stays asleep.
function wakeOnHit(a, b) {
  if (a.body && a.body.sleeping && b.body && !b.body.sleeping && Tumble.particleSpeed(b) > 1) {
    a.body.sleeping = false;
  }
  if (b.body && b.body.sleeping && a.body && !a.body.sleeping && Tumble.particleSpeed(a) > 1) {
    b.body.sleeping = false;
  }
}

function solveLinks(engine) {
  for (const l of engine.links) {
    const dx = l.b.x - l.a.x;
    const dy = l.b.y - l.a.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) continue;
    // A sleeping endpoint does not move: the awake one takes the whole
    // correction, and a link between two sleeping bodies is already at
    // rest. Otherwise the solver drifts sleeping particles apart from
    // their previous positions, which becomes a huge velocity on wake.
    const aSleep = !!(l.a.body && l.a.body.sleeping);
    const bSleep = !!(l.b.body && l.b.body.sleeping);
    if (aSleep && bSleep) continue;
    const total = l.a.inv + l.b.inv;
    if (total === 0) continue;
    const diff = ((dist - l.rest) / dist) * l.stiff;
    let wa = l.a.inv / total;
    let wb = l.b.inv / total;
    if (aSleep) { wa = 0; wb = 1; }
    if (bSleep) { wa = 1; wb = 0; }
    l.a.x += dx * diff * wa;
    l.a.y += dy * diff * wa;
    l.b.x -= dx * diff * wb;
    l.b.y -= dy * diff * wb;
  }
}

function collideBounds(engine, cfg) {
  const f = cfg.FIELD;
  for (const p of engine.particles) {
    if (p.inv === 0) continue;
    // Sleeping particles stay where they are; moving them here would
    // stale their previous position and launch them on wake.
    if (p.body && p.body.sleeping) continue;
    // Floor: rest on it, lose a touch of horizontal speed to friction.
    if (p.y + p.r > f.floor) {
      p.y = f.floor - p.r;
      p.px = p.x - (p.x - p.px) * 0.97;
    }
    // Ceiling.
    if (p.y - p.r < 0) p.y = p.r;
    // Side walls.
    if (p.x - p.r < f.wall) {
      p.x = f.wall + p.r;
      p.px = p.x;
    }
    if (p.x + p.r > f.width - f.wall) {
      p.x = f.width - f.wall - p.r;
      p.px = p.x;
    }
  }
}

function collideParticles(engine) {
  const ps = engine.particles;
  for (let i = 0; i < ps.length; i += 1) {
    for (let j = i + 1; j < ps.length; j += 1) {
      const a = ps[i];
      const b = ps[j];
      const total = a.inv + b.inv;
      if (total === 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const dist = Math.sqrt(d2);
      // A sleeping body only moves for a real hit; a slow resting
      // contact leaves it frozen and the other side takes the whole
      // correction, so no velocity is stored up for its wake.
      wakeOnHit(a, b);
      let wa = a.inv / total;
      let wb = b.inv / total;
      if (a.body && a.body.sleeping) { wa = 0; wb = 1; }
      if (b.body && b.body.sleeping) { wa = 1; wb = 0; }
      if (a.body && a.body.sleeping && b.body && b.body.sleeping) continue;
      const push = (min - dist) / dist;
      a.x -= dx * push * wa;
      a.y -= dy * push * wa;
      b.x += dx * push * wb;
      b.y += dy * push * wb;
      // Friction: damp the relative tangential velocity so stacked boxes
      // grip instead of creeping sideways. In verlet, velocity is
      // (pos - prev), so the previous positions are adjusted. Capped by
      // mu * |normal velocity| plus a small static term, so a resting
      // contact holds and a fast slide still slides.
      const rvx = (a.x - a.px) - (b.x - b.px);
      const rvy = (a.y - a.py) - (b.y - b.py);
      const nx = dx / dist;
      const ny = dy / dist;
      const vn = rvx * nx + rvy * ny;
      let tx = rvx - vn * nx;
      let ty = rvy - vn * ny;
      const jt = Math.hypot(tx, ty);
      if (jt > 1e-6) {
        const maxF = 0.4 * Math.abs(vn) + 0.08;
        const f = Math.min(jt, maxF) / jt;
        tx *= f;
        ty *= f;
        a.px += tx * wa;
        a.py += ty * wa;
        b.px -= tx * wb;
        b.py -= ty * wb;
      }
    }
  }
}

// A particle resting on a link's edge: without this, a particle falls
// between the two corner particles of a box top, so decks slip off pillars
// and stacked boxes sink through each other's edges. Push the particle
// out of the capsule around the segment (its own link endpoints skipped).
function collideSegments(engine) {
  for (const l of engine.links) {
    const ax = l.a.x;
    const ay = l.a.y;
    const dx = l.b.x - ax;
    const dy = l.b.y - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    for (const p of engine.particles) {
      if (p === l.a || p === l.b || p.inv === 0) continue;
      let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const qx = ax + dx * t;
      const qy = ay + dy * t;
      const nx = p.x - qx;
      const ny = p.y - qy;
      const dist = Math.hypot(nx, ny);
      const min = p.r + 2;
      if (dist >= min || dist === 0) continue;
      // A sleeping particle only moves for a real hit; otherwise the
      // edge is treated as static and the particle stays frozen.
      wakeOnHit(p, l.a);
      wakeOnHit(p, l.b);
      if (p.body && p.body.sleeping) continue;
      const push = (min - dist) / dist;
      p.x += nx * push;
      p.y += ny * push;
      // Friction against the edge: damp the particle's velocity along
      // the edge, relative to the edge's own motion, so things resting
      // on an edge grip instead of sliding off it.
      const evx = ((l.a.x - l.a.px) + (l.b.x - l.b.px)) / 2;
      const evy = ((l.a.y - l.a.py) + (l.b.y - l.b.py)) / 2;
      const rvx = (p.x - p.px) - evx;
      const rvy = (p.y - p.py) - evy;
      const unx = nx / dist;
      const uny = ny / dist;
      const vn = rvx * unx + rvy * uny;
      const ex = dx / Math.sqrt(len2);
      const ey = dy / Math.sqrt(len2);
      const vt = rvx * ex + rvy * ey;
      const f = Math.min(Math.abs(vt), 0.4 * Math.abs(vn) + 0.08);
      const sgn = vt >= 0 ? 1 : -1;
      p.px += ex * sgn * f;
      p.py += ey * sgn * f;
    }
  }
}

// Advance the engine by one substep. Collisions run three passes: a stack
// of boxes needs the contact corrections to propagate — one pass lets
// each layer sink a little into the one below, and the tower creeps
// apart over seconds. Three passes keep the contacts stiff.
Tumble.stepEngine = function stepEngine(engine, cfg) {
  integrate(engine, cfg);
  for (let i = 0; i < cfg.LINK_PASSES; i += 1) solveLinks(engine);
  collideBounds(engine, cfg);
  for (let i = 0; i < 3; i += 1) {
    collideParticles(engine);
    collideSegments(engine);
  }
};
