// Tumbleworks — small seeded random number generator (mulberry32) plus
// helpers. Scenes use a fixed seed so a fresh load looks the same every time.
var Tumble = (typeof globalThis !== 'undefined' ? globalThis.Tumble : null) || (globalThis.Tumble = {});

// Create a generator from a 32-bit seed. Returns a function giving [0, 1).
Tumble.makeRng = function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Uniform float in [min, max).
Tumble.randRange = function randRange(rng, min, max) {
  return min + rng() * (max - min);
};

// Uniform integer in [min, max].
Tumble.randInt = function randInt(rng, min, max) {
  return Math.floor(Tumble.randRange(rng, min, max + 1));
};

// Pick one element of an array.
Tumble.pick = function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
};

// A fixed palette of cheerful part colours, picked per part.
Tumble.PART_COLORS = ['#e07840', '#4da3ff', '#57c785', '#e8b23f', '#c96ddb', '#ef6a6a'];

Tumble.partColor = function partColor(rng) {
  return Tumble.pick(rng, Tumble.PART_COLORS);
};
