// Tumbleworks renderer: everything on one canvas — sky, ground, the bodies,
// the build toolbar, the HUD and the title screen. It also owns the UI layout,
// so input.js asks it where a click landed.
import { FIELD, TOOLS, PRESETS } from './config.js';
import { bodyCentre } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const TOOLBAR_W = 176;
const TOP_H = 48;
const TOOL_H = 40;
const TOOL_GAP = 6;

function toolRect(i) {
  return { x: 12, y: TOP_H + 34 + i * (TOOL_H + TOOL_GAP), w: TOOLBAR_W - 24, h: TOOL_H };
}
function presetRect(i) {
  const top = TOP_H + 34 + TOOLS.length * (TOOL_H + TOOL_GAP) + 30;
  return { x: 12, y: top + i * (30 + 5), w: TOOLBAR_W - 24, h: 30 };
}
const CONTROLS = [
  { id: 'pause', label: 'Pause' },
  { id: 'clear', label: 'Clear' },
  { id: 'shake', label: 'Shake' },
  { id: 'wind', label: 'Wind' },
];
function controlRect(i) {
  return { x: FIELD.width - 12 - (CONTROLS.length - i) * 78, y: 8, w: 70, h: 32 };
}

/** What UI element, if any, sits under (x, y) in canvas pixels. */
export function hitUI(x, y) {
  if (x < TOOLBAR_W) {
    for (let i = 0; i < TOOLS.length; i += 1) {
      const r = toolRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'tool', id: TOOLS[i].id };
    }
    for (let i = 0; i < PRESETS.length; i += 1) {
      const r = presetRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'preset', id: PRESETS[i].id };
    }
    return { type: 'toolbar' };
  }
  if (y < TOP_H) {
    for (let i = 0; i < CONTROLS.length; i += 1) {
      const r = controlRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'control', id: CONTROLS[i].id };
    }
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBody(ctx, body) {
  const ps = body.particles;
  if (body.kind === 'ball') {
    const p = ps[0];
    const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.1, p.x, p.y, p.r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, body.color);
    g.addColorStop(1, '#20242c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }
  if (body.kind === 'wheel') {
    const p = ps[0];
    ctx.fillStyle = '#2b2d33';
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#15161a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#d8dbe0';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = body.spin + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (body.r - 3), p.y + Math.sin(a) * (body.r - 3));
      ctx.stroke();
    }
    ctx.fillStyle = '#f3a712';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (body.kind === 'rope') {
    ctx.strokeStyle = body.color;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i += 1) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.stroke();
    return;
  }
  if (body.kind === 'pin') {
    const p = ps[0];
    ctx.fillStyle = '#f3f4f6';
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y);
    ctx.lineTo(p.x + 4, p.y);
    ctx.moveTo(p.x, p.y - 4);
    ctx.lineTo(p.x, p.y + 4);
    ctx.stroke();
    return;
  }
  if (body.kind === 'beam') {
    const a = ps[0];
    const b = ps[1];
    ctx.strokeStyle = body.color;
    ctx.lineWidth = body.thick;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    return;
  }
  if (body.kind === 'box') {
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.closePath();
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Wood grain: a line across the middle of the box.
    const c = bodyCentre(body);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo((ps[0].x + ps[3].x) / 2, (ps[0].y + ps[3].y) / 2);
    ctx.lineTo((ps[1].x + ps[2].x) / 2, (ps[1].y + ps[2].y) / 2);
    ctx.stroke();
    if (body.car) {
      ctx.fillStyle = '#dfe6ee';
      ctx.fillRect(c.x - 22, c.y - 8, 18, 10);
      ctx.fillRect(c.x + 4, c.y - 8, 18, 10);
    }
    return;
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const clouds = [];
  for (let i = 0; i < 6; i += 1) {
    clouds.push({ x: 220 + i * 210 + (i % 2) * 60, y: 60 + (i % 3) * 42, s: 0.7 + (i % 3) * 0.25, v: 4 + (i % 3) * 2 });
  }

  function drawSky(time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#7ec3ee');
    g.addColorStop(0.55, '#cfe8fa');
    g.addColorStop(1, '#f6e8c8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1120, 96, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.35)';
    ctx.beginPath();
    ctx.arc(1120, 96, 52, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const c of clouds) {
      const x = ((c.x + time * c.v) % (FIELD.width + 220)) - 110;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * c.s, c.y + 6, 36 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 34 * c.s, c.y + 7, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#a8cf8f';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.floor);
    ctx.quadraticCurveTo(320, 520, 640, FIELD.floor);
    ctx.quadraticCurveTo(980, 540, FIELD.width, FIELD.floor);
    ctx.lineTo(FIELD.width, FIELD.floor + 80);
    ctx.lineTo(0, FIELD.floor + 80);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    ctx.fillStyle = '#8a6b45';
    ctx.fillRect(0, FIELD.floor, FIELD.width, FIELD.height - FIELD.floor);
    ctx.fillStyle = '#6aa84f';
    ctx.fillRect(0, FIELD.floor, FIELD.width, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < FIELD.width; x += 90) ctx.fillRect(x + 30, FIELD.floor + 30, 46, 6);
  }

  function drawToolbar(state) {
    ctx.fillStyle = 'rgba(18,24,38,0.92)';
    ctx.fillRect(0, 0, TOOLBAR_W, FIELD.height);
    ctx.fillStyle = '#f3a712';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TOOLS', 14, TOP_H + 20);
    for (let i = 0; i < TOOLS.length; i += 1) {
      const r = toolRect(i);
      const selected = state.tool === TOOLS[i].id;
      ctx.fillStyle = selected ? '#f3a712' : '#2a3348';
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.fillStyle = selected ? '#1a2233' : '#e8edf5';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`${TOOLS[i].key}  ${TOOLS[i].label}`, r.x + 12, r.y + 26);
    }
    const sceneTop = TOP_H + 34 + TOOLS.length * (TOOL_H + TOOL_GAP) + 30;
    ctx.fillStyle = '#f3a712';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('SCENES', 14, sceneTop - 12);
    for (let i = 0; i < PRESETS.length; i += 1) {
      const r = presetRect(i);
      ctx.fillStyle = '#2a3348';
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.fillStyle = '#e8edf5';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(PRESETS[i].label, r.x + 12, r.y + 22);
    }
    ctx.fillStyle = '#9aa7bd';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('drag parts to move', 14, FIELD.height - 52);
    ctx.fillText('right-click erases', 14, FIELD.height - 34);
    ctx.fillText('Space pauses', 14, FIELD.height - 16);
  }

  function drawTopBar(world, fps, screen) {
    ctx.fillStyle = 'rgba(18,24,38,0.92)';
    ctx.fillRect(TOOLBAR_W, 0, FIELD.width - TOOLBAR_W, TOP_H);
    ctx.fillStyle = '#f3a712';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TUMBLEWORKS', TOOLBAR_W + 16, 31);
    ctx.fillStyle = '#e8edf5';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Score ${world.score}   Parts ${world.engine.bodies.length}   Tumbles ${world.tumbles}   ${fps} fps`, TOOLBAR_W + 210, 30);
    for (let i = 0; i < CONTROLS.length; i += 1) {
      const r = controlRect(i);
      const active = (CONTROLS[i].id === 'pause' && screen === SCREEN_PAUSED) || (CONTROLS[i].id === 'wind' && world.windOn);
      ctx.fillStyle = active ? '#f3a712' : '#2a3348';
      roundRect(ctx, r.x, r.y, r.w, r.h, 7);
      ctx.fill();
      ctx.fillStyle = active ? '#1a2233' : '#e8edf5';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(CONTROLS[i].label, r.x + r.w / 2, r.y + 21);
    }
    ctx.textAlign = 'left';
  }

  function drawHint(message) {
    if (!message) return;
    ctx.fillStyle = 'rgba(18,24,38,0.85)';
    const w = ctx.measureText(message).width + 28;
    roundRect(ctx, (FIELD.width - w) / 2, FIELD.height - 44, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(message, FIELD.width / 2, FIELD.height - 24);
    ctx.textAlign = 'left';
  }

  function drawTitle(best) {
    ctx.fillStyle = 'rgba(10,16,30,0.55)';
    ctx.fillRect(TOOLBAR_W, TOP_H, FIELD.width - TOOLBAR_W, FIELD.height - TOP_H);
    const cx = (TOOLBAR_W + FIELD.width) / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3a712';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('TUMBLEWORKS', cx, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Build it. Smash it. Watch it tumble.', cx, 292);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#dfe6ee';
    ctx.fillText('Beams, boxes, balls, wheels, ropes and wrecking balls —', cx, 340);
    ctx.fillText('a real physics sandbox. Pick a tool, build a tower, then knock it down.', cx, 364);
    if (best > 0) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, cx, 402);
    }
    ctx.fillStyle = '#f3a712';
    roundRect(ctx, cx - 110, 428, 220, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#1a2233';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Click to play', cx, 461);
    ctx.fillStyle = '#cdd6e4';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('1–8 tools  •  drag to build  •  Space pauses  •  C clears  •  S shakes', cx, 516);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,16,30,0.5)';
    ctx.fillRect(TOOLBAR_W, TOP_H, FIELD.width - TOOLBAR_W, FIELD.height - TOP_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('Paused', (TOOLBAR_W + FIELD.width) / 2, 350);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press Space or Pause to keep building', (TOOLBAR_W + FIELD.width) / 2, 384);
    ctx.textAlign = 'left';
  }

  return {
    draw(state, screen, best) {
      const { world } = state;
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      drawSky(world.time);
      drawGround();
      for (const body of world.engine.bodies) drawBody(ctx, body);
      drawToolbar(state);
      drawTopBar(world, state.fps, screen);
      drawHint(state.message);
      if (screen === SCREEN_TITLE) drawTitle(best);
      else if (screen === SCREEN_PAUSED) drawPaused();
    },
  };
}
