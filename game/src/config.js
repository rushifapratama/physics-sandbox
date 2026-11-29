// Tumbleworks — shared configuration: field, physics constants, tools, scenes.
// A build-and-smash physics sandbox: place parts, watch them tumble.
var Tumble = (typeof globalThis !== 'undefined' ? globalThis.Tumble : null) || (globalThis.Tumble = {});

Tumble.config = {
  // Play field in canvas pixels. The floor is a strip at the bottom.
  FIELD: { width: 1280, height: 720, floor: 660, wall: 12 },
  // Verlet integration: substeps per animation frame and link solver passes.
  SUBSTEPS: 8,
  LINK_PASSES: 8,
  GRAVITY: 0.45,
  DAMPING: 0.998,
  // A body counts as resting when its fastest particle stays under this
  // speed (px per substep) for REST_FRAMES steps in a row.
  REST_SPEED: 0.25,
  REST_FRAMES: 25,
  // Sleep sooner than the tumble rest window: a body that has sat quiet
  // for this many frames freezes in place, so a settled stack stands
  // instead of creeping apart before it can rest. Woken by a hit, a
  // shake, or a new part.
  SLEEP_FRAMES: 5,
  // A rested body that suddenly moves faster than this has tumbled.
  TUMBLE_SPEED: 3.2,
  // Scoring.
  POINTS_PER_PART: 10,
  POINTS_PER_TUMBLE: 25,
  // Car motor: cruising speed in px per substep, applied after the solver.
  CAR_CRUISE: 1.2,
  // Wrecker ball: heavy, so it smashes through stacks (inverse mass).
  WRECKER_INV_MASS: 0.25,
  NORMAL_INV_MASS: 1.0,
  PIN_INV_MASS: 0,
  // Colours.
  COLORS: {
    background: '#14161f',
    grid: '#1e2230',
    floor: '#2a2f42',
    floorTop: '#3a415c',
    beam: '#c98f4e',
    box: '#e07840',
    ball: '#4da3ff',
    wheel: '#2b2f3a',
    wheelHub: '#ffd23f',
    rope: '#d8c690',
    pin: '#ffd23f',
    wrecker: '#8a8f98',
    text: '#f2f3f7',
    muted: '#9aa3b8',
    accent: '#ffd23f',
    danger: '#ff5d5d'
  },
  // Tools in toolbar order, with keyboard shortcuts.
  TOOLS: [
    { id: 'beam', label: 'Beam', key: '1', hint: 'drag between two points' },
    { id: 'box', label: 'Box', key: '2', hint: 'drag to size it' },
    { id: 'ball', label: 'Ball', key: '3', hint: 'click to drop' },
    { id: 'wheel', label: 'Wheel', key: '4', hint: 'click to drop' },
    { id: 'rope', label: 'Rope', key: '5', hint: 'drag from a pin' },
    { id: 'pin', label: 'Pin', key: '6', hint: 'click to anchor' },
    { id: 'wrecker', label: 'Wrecker', key: '7', hint: 'click to hang a ball' },
    { id: 'erase', label: 'Erase', key: '8', hint: 'click a part to remove it' }
  ],
  // Preset scenes in scene-bar order.
  SCENES: [
    { id: 'tower', label: 'Tower' },
    { id: 'bridge', label: 'Bridge' },
    { id: 'domino', label: 'Dominoes' },
    { id: 'car', label: 'Car' },
    { id: 'catapult', label: 'Catapult' }
  ]
};
