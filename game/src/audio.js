// Tiny WebAudio sounds, synthesized — no audio files. Everything is lazy:
// the context only starts after a real user gesture, so headless screenshots
// and quiet browsers stay silent and error-free.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx || muted) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      muted = true;
      return null;
    }
    ctx = new AC();
  } catch {
    muted = true;
    return null;
  }
  return ctx;
}

function blip(freq, dur, type, gain) {
  const c = ensure();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.08, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Sound is decoration: never let it break the game.
  }
}

/** A low thud for a hard impact; `depth` is how deep the collision was. */
export function thud(depth) {
  const v = Math.min(0.22, 0.03 + depth * 0.012);
  blip(70 + Math.min(60, depth * 2), 0.16, 'sine', v);
  blip(140, 0.08, 'triangle', v * 0.5);
}

/** A click when a tool is picked or a part is placed. */
export function click() {
  blip(620, 0.06, 'square', 0.03);
}

/** A pop when a preset scene drops in. */
export function pop() {
  blip(320, 0.1, 'sine', 0.07);
  setTimeout(() => blip(520, 0.12, 'sine', 0.06), 70);
}

/** A little rising chime when a structure tumbles. */
export function tumble() {
  blip(440, 0.12, 'triangle', 0.06);
  setTimeout(() => blip(660, 0.16, 'triangle', 0.06), 90);
}
