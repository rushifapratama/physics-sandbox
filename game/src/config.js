// Tumbleworks — a build-and-smash physics sandbox.
// One place for the numbers every module shares: the field, the physics
// step, the toolbar tools and the preset scenes.
export const FIELD = { width: 1280, height: 720, floor: 640 };
export const STEP = 1 / 60;
/** Verlet substeps per 1/60 s frame: smaller steps keep stiff structures stable. */
export const SUBSTEPS = 2;
/** Constraint-relaxation passes per substep. */
export const ITERATIONS = 8;
/** Gravity in px/s^2 (scaled inside the step; see physics.js). */
export const GRAVITY = 1400;
/** Air drag kept per step: 0.998 keeps things lively without endless sliding. */
export const DRAG = 0.998;
/** Toolbar tools, in the order they appear. */
export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1' },
  { id: 'box', label: 'Box', key: '2' },
  { id: 'ball', label: 'Ball', key: '3' },
  { id: 'wheel', label: 'Wheel', key: '4' },
  { id: 'rope', label: 'Rope', key: '5' },
  { id: 'pin', label: 'Pin', key: '6' },
  { id: 'wrecker', label: 'Wrecker', key: '7' },
  { id: 'eraser', label: 'Erase', key: '8' },
];
/** Preset scenes a player can drop in one click. */
export const PRESETS = [
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'domino', label: 'Dominoes' },
  { id: 'car', label: 'Car' },
  { id: 'catapult', label: 'Catapult' },
];
export const BEST_KEY = 'tumbleworks-best';
