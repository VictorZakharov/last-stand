// `lab trialzoom --spots`' second reading: the light the air sends on from the lamps and the place's point lights
// (`AIR.lamps`, src/engine/air.ts; Bulwark's `points_at` in volume.wgsl), read as the frame with it against without,
// in blocks of the frame, the brightest block kept. A point light read as 1 / d^2 close to its place made a ball of
// light in the air a hundred times its strength, with nothing there to give it: the Trials' fill light over the way
// up, 6 m over the floor, seen from above at the steps' foot (from play: "this whitespot seems like a glitch").
import type { Lab } from './lab';
import { holdAdaptation } from '../../../src/core/renderer';
import { AIR } from '../../../src/engine/air';
import { shownPointLights } from '../../../src/core/webgpu';
import { drawFrame, pixelLight, type Canvas, type CanvasBox } from './light';

/** a block of the frame, pixels a side: about the size of the ball as play pictured it */
const BLOCK = 24;
/** a box of a pixel: a frame drawn and left unread, so the next shows what's changed now */
const UNREAD: CanvasBox = { left: 0, bottom: 0, width: 1, height: 1 };
/** how much stronger the canary makes the place's lights (its strongest the ball's) */
const CANARY_STRENGTH = 60;

/** The frame after one drawn and left unread. */
function settledFrame(lab: Lab): Canvas {
  drawFrame(lab, UNREAD);
  return drawFrame(lab);
}

/** The mean light of the block whose bottom left is (left, bottom) in `canvas`. */
function blockLight(canvas: Canvas, left: number, bottom: number): number {
  let sum = 0;
  for (let y = bottom; y < bottom + BLOCK; y++) {
    for (let x = left; x < left + BLOCK; x++) sum += pixelLight(canvas, (y * canvas.width + x) * 4);
  }
  return sum / (BLOCK * BLOCK);
}

/** The most light (a share of white) the air's lamps add to any block of the frame. */
export function airBrightest(lab: Lab): number {
  const lamps = AIR.lamps;
  holdAdaptation(true);
  try {
    const lit = settledFrame(lab);
    AIR.lamps = 0;
    const unlit = settledFrame(lab);
    let most = 0;
    for (let bottom = 0; bottom + BLOCK <= lit.height; bottom += BLOCK) {
      for (let left = 0; left + BLOCK <= lit.width; left += BLOCK) {
        most = Math.max(most, blockLight(lit, left, bottom) - blockLight(unlit, left, bottom));
      }
    }
    return most;
  } finally {
    AIR.lamps = lamps;
    holdAdaptation(false);
  }
}

/** The canary: the place's point lights made `CANARY_STRENGTH` times stronger, so the air round each makes a ball;
 *  returns what puts them back. */
export function airCanary(): () => void {
  const lights = shownPointLights();
  const colours = lights.map((light) => light.color.clone());
  for (const light of lights) light.color.multiplyScalar(CANARY_STRENGTH);
  return () => lights.forEach((light, index) => light.color.copy(colours[index]));
}
