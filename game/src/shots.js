// The screenshot scenes behind ?shot=start|play|collapse|vehicle. Each one
// builds a real scene from the same presets a player uses, then plays the
// physics forward a fixed number of steps, so the frame is what a short
// session really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { addWrecker, loadPreset, stepWorld } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function runSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names are the title scene.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // A bridge with a wrecking ball already swinging into it.
    loadPreset(world, 'bridge');
    runSeconds(world, 2.6);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'collapse') {
    // A tower, mid-collapse after a wrecking ball smashes in from the side.
    // Hook at (640,100), directly above the tower, ball at (470,580): the
    // pendulum swings down and through the tower's left side at mid-height.
    // No kick — the swing alone smashes the planks apart.
    loadPreset(world, 'tower');
    addWrecker(world, 640, 100, 470, 580);
    runSeconds(world, 3.4);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'vehicle') {
    // The car, launched off its ramp and mid-flight. It cruises at ~216 px/s,
    // reaches the ramp at ~1.1 s and leaves its lip at ~1.9 s; 2.2 s catches
    // it in the air just past the ramp, before it lands on the boxes.
    loadPreset(world, 'car');
    runSeconds(world, 2.2);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Title: a settled tower behind the title panel.
  loadPreset(world, 'tower');
  runSeconds(world, 5);
  return { screen: SCREEN_TITLE, best: 0 };
}
