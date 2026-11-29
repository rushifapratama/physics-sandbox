// Tumbleworks — tiny WebAudio bleeps. No audio files: every sound is a
// short oscillator envelope. Silent when there is no AudioContext.
var Tumble = (typeof globalThis !== 'undefined' ? globalThis.Tumble : null) || (globalThis.Tumble = {});

Tumble.createAudio = function createAudio() {
  const audio = { ctx: null, enabled: true };
  audio.ensure = function ensure() {
    if (audio.ctx) return audio.ctx;
    try {
      const AC = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || null;
      if (!AC) return null;
      audio.ctx = new AC();
    } catch (e) {
      audio.ctx = null;
    }
    return audio.ctx;
  };
  audio.tone = function tone(freq, dur, type, gain) {
    if (!audio.enabled) return;
    const ctx = audio.ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (e) {
      // Sound is decoration; never break the game for it.
    }
  };
  audio.click = function click() { audio.tone(660, 0.06, 'triangle', 0.05); };
  audio.place = function place() { audio.tone(440, 0.08, 'square', 0.04); };
  audio.thud = function thud() { audio.tone(120, 0.12, 'sine', 0.1); };
  audio.tumble = function tumble() {
    audio.tone(523, 0.09, 'triangle', 0.07);
    setTimeout(function () { audio.tone(784, 0.12, 'triangle', 0.07); }, 90);
  };
  return audio;
};
