// Tumbleworks — canvas rendering: field, parts, HUD and title screen.
var Tumble = (typeof globalThis !== 'undefined' ? globalThis.Tumble : null) || (globalThis.Tumble = {});

function drawBackground(ctx, cfg) {
  const f = cfg.FIELD;
  ctx.fillStyle = cfg.COLORS.background;
  ctx.fillRect(0, 0, f.width, f.height);
  ctx.strokeStyle = cfg.COLORS.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= f.width; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, f.floor); ctx.stroke();
  }
  for (let y = 0; y <= f.floor; y += 80) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(f.width, y); ctx.stroke();
  }
  // Floor slab.
  ctx.fillStyle = cfg.COLORS.floor;
  ctx.fillRect(0, f.floor, f.width, f.height - f.floor);
  ctx.fillStyle = cfg.COLORS.floorTop;
  ctx.fillRect(0, f.floor, f.width, 6);
}

function drawBox(ctx, body) {
  const p = body.particles;
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i += 1) ctx.lineTo(p[i].x, p[i].y);
  ctx.closePath();
  ctx.fillStyle = body.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // A small bolt in the middle so boxes read as parts.
  const cx = (p[0].x + p[2].x) / 2;
  const cy = (p[0].y + p[2].y) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
}

function drawBall(ctx, body) {
  const p = body.particles[0];
  ctx.beginPath();
  ctx.arc(p.x, p.y, body.r, 0, Math.PI * 2);
  ctx.fillStyle = body.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(p.x - body.r * 0.3, p.y - body.r * 0.3, body.r * 0.25, 0, Math.PI * 2); ctx.fill();
}

function drawBeam(ctx, body) {
  const a = body.particles[0];
  const b = body.particles[body.particles.length - 1];
  ctx.strokeStyle = body.color;
  ctx.lineWidth = body.thick || 12;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}

function drawWheel(ctx, body) {
  const p = body.particles[0];
  ctx.beginPath();
  ctx.arc(p.x, p.y, body.r, 0, Math.PI * 2);
  ctx.fillStyle = body.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Spokes, so rolling is visible.
  ctx.strokeStyle = Tumble.config.COLORS.wheelHub;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = (body.angle || 0) + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * (body.r - 3), p.y + Math.sin(a) * (body.r - 3));
    ctx.stroke();
  }
}

function drawRope(ctx, body) {
  const pts = body.particles;
  ctx.strokeStyle = body.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

function drawPin(ctx, body) {
  const p = body.particles[0];
  ctx.fillStyle = body.color;
  ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawBody(ctx, body) {
  if (body.kind === 'box') drawBox(ctx, body);
  else if (body.kind === 'ball') drawBall(ctx, body);
  else if (body.kind === 'beam') drawBeam(ctx, body);
  else if (body.kind === 'wheel') drawWheel(ctx, body);
  else if (body.kind === 'rope') drawRope(ctx, body);
  else if (body.kind === 'pin') drawPin(ctx, body);
}

Tumble.drawWorld = function drawWorld(ctx, world) {
  const cfg = Tumble.config;
  drawBackground(ctx, cfg);
  for (const body of world.engine.bodies) drawBody(ctx, body);
};

Tumble.drawHud = function drawHud(ctx, world, ui) {
  const cfg = Tumble.config;
  ctx.fillStyle = 'rgba(10,12,20,0.72)';
  ctx.fillRect(12, 12, 330, 92);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.strokeRect(12, 12, 330, 92);
  ctx.fillStyle = cfg.COLORS.text;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Score ' + world.score, 26, 44);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = cfg.COLORS.muted;
  ctx.fillText('Parts ' + world.built + '   Tumbles ' + world.tumbles, 26, 70);
  const tool = cfg.TOOLS.find(function (t) { return t.id === ui.tool; });
  ctx.fillStyle = cfg.COLORS.accent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Tool: ' + (tool ? tool.label : ui.tool), 26, 94);
  if (ui.toast) {
    ctx.fillStyle = cfg.COLORS.accent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ui.toast, cfg.FIELD.width / 2, 60);
    ctx.textAlign = 'left';
  }
  if (ui.paused) {
    ctx.fillStyle = 'rgba(10,12,20,0.6)';
    ctx.fillRect(0, 0, cfg.FIELD.width, cfg.FIELD.height);
    ctx.fillStyle = cfg.COLORS.text;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused — Space to resume', cfg.FIELD.width / 2, cfg.FIELD.height / 2);
    ctx.textAlign = 'left';
  }
};

Tumble.drawTitle = function drawTitle(ctx) {
  const cfg = Tumble.config;
  ctx.fillStyle = 'rgba(10,12,20,0.68)';
  ctx.fillRect(0, 0, cfg.FIELD.width, cfg.FIELD.height);
  ctx.fillStyle = cfg.COLORS.accent;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TUMBLEWORKS', cfg.FIELD.width / 2, 250);
  ctx.fillStyle = cfg.COLORS.text;
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Build it. Smash it. Watch it tumble.', cfg.FIELD.width / 2, 300);
  ctx.fillStyle = cfg.COLORS.muted;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Pick a tool, drag parts onto the field, press S to shake.', cfg.FIELD.width / 2, 340);
  ctx.fillText('Scenes: Tower · Bridge · Dominoes · Car · Catapult', cfg.FIELD.width / 2, 372);
  ctx.fillStyle = cfg.COLORS.accent;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Click Start to play', cfg.FIELD.width / 2, 440);
  ctx.textAlign = 'left';
};
