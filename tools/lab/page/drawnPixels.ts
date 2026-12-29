// Which of the frame's pixels a thing is drawn in, whatever stands before it: the frame drawn at one moment with the
// thing shown and with it hidden. A ray to the thing says it's there, not that the player sees it, and what stands
// before it may be a wall thinned to a ghost, through which he does.
import type { Lab } from './lab';
import { drawFrame, type Canvas } from './light';
import { holdAdaptation } from '../../../src/core/renderer';
import { AIR } from '../../../src/engine/air';
import { TUNE } from '../../../src/engine/globals';
import type { Node } from './sceneApi.ts';

/** by how much of white a channel moves as the thing is hidden, for a pixel to be the thing's */
const SAME = 0.04;
/** the draws made before one is read: the engine's first after a change isn't its steady one */
const STEADY_DRAWS = 2;

/** The pixels a thing is drawn in: whether the one under a point of the page (css px) is. */
export type Drawn = (x: number, y: number) => boolean;

function steadyFrame(lab: Lab): Canvas {
  for (let draw = 0; draw < STEADY_DRAWS; draw++) drawFrame(lab);
  return drawFrame(lab);
}

/** Whether any channel of the pixel at `at` differs between two frames. */
function isMoved({ pixels }: Canvas, other: Canvas, at: number): boolean {
  for (let channel = 0; channel < 3; channel++) {
    if (Math.abs(pixels[at + channel] - other.pixels[at + channel]) > SAME) return true;
  }
  return false;
}

/** Where each of `things` (each its nodes) is drawn in the frame as it stands. The shadows, the air's contact shade,
 *  the bloom and the eye's adaptation are held: a thing hidden takes its own of each with it. */
export function drawnPixels(lab: Lab, things: readonly Node[][]): Drawn[] {
  const { shadows, bloom } = TUNE;
  const { occlusion } = AIR;
  TUNE.shadows = 0;
  TUNE.bloom = 0;
  AIR.occlusion = 0;
  holdAdaptation(true);
  try {
    const whole = steadyFrame(lab);
    return things.map((nodes) => {
      const shown = nodes.map((node) => node.visible);
      for (const node of nodes) node.visible = false;
      const without = steadyFrame(lab);
      nodes.forEach((node, index) => { node.visible = shown[index]; });
      return (x, y) => {
        const column = Math.floor((x / innerWidth) * whole.width);
        // (the canvas is read from its bottom row up)
        const row = whole.height - 1 - Math.floor((y / innerHeight) * whole.height);
        if (column < 0 || row < 0 || column >= whole.width || row >= whole.height) return false;
        return isMoved(whole, without, (row * whole.width + column) * 4);
      };
    });
  } finally {
    holdAdaptation(false);
    TUNE.shadows = shadows;
    TUNE.bloom = bloom;
    AIR.occlusion = occlusion;
  }
}
