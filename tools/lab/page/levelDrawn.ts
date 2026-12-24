// A quality level put to use in play is not drawn at once: the engine draws on with the making of the level before
// (its lit shaders, and whether the scene goes straight onto the screen or into a frame of light the grade maps)
// until the new making's pipelines have compiled aside, and only then switches (src/engine/plainSet.ts). A measure
// that sets a level and reads a frame a few steps on reads the level before's making. `lab light` did: Very low,
// drawn straight onto the screen with no grade, read 0.078 of white in the canopy's third of the frame after a
// switch and 0.055 booted in it, by which level stood before and how many views had gone by.
//
// A level also changes what's baked: the lamps' light into the engine's light cache, a step a frame, the light of the
// level before read till its last (src/engine/lightCache.ts). Read before it was done, the village at midnight at Low
// was lit by High's lamps (0.034 of white, High's own light), and each row of `light --swap` by the row before's.
import type { Lab } from './lab';
import * as renderer from '../../../src/core/renderer';
import { RUST, rustSwitching } from '../../../src/engine';
import { PIPELINES } from '../../../src/engine/pipelinesAside';

/** how long the browser is given to compile a level's pipelines (ms of its own clock) */
const COMPILE_MS = 30000;

/** whether the still lights' bake of the level is under way */
const baking = (): boolean => Boolean(RUST.bridge?.lightCacheBaking());

/** whether the engine still waits on pipelines, compiling or a switch's own, or on its still lights' bake */
const waiting = (): boolean => PIPELINES.compiling > 0 || rustSwitching() || baking();

/**
 * The level and Resolution last set drawn by their own making: the frame drawn again, the browser let go between
 * draws, until the engine has switched to it and baked its still lights; returns whether it had either to wait for.
 * The game isn't stepped meanwhile: how long a compile takes is the browser's, and the game's clock must stand where
 * every run has it.
 * Throws where the engine never switches.
 */
export async function levelDrawn(lab: Lab): Promise<boolean> {
  const drawing = lab.drawing;
  // (drawn: the switch begins as a frame tells the engine the level)
  lab.drawing = true;
  let waited = false;
  try {
    renderer.render();
    // (and again: a level drawn before is switched to in that frame, and its still lights' bake begins in the next)
    renderer.render();
    const began = window.__labClock.realNow();
    while (waiting() && window.__labClock.realNow() - began < COMPILE_MS) {
      waited = true;
      await window.__labClock.realFrame();
      renderer.render();
    }
  } finally {
    lab.drawing = drawing;
  }
  if (rustSwitching()) throw new Error(`lab: the level's making was never switched to (${COMPILE_MS / 1000} s)`);
  if (baking()) throw new Error(`lab: the level's still lights were never baked (${COMPILE_MS / 1000} s)`);
  return waited;
}
