// `lab insights`'s read of the lit book's outline as the player sees it (#964): from the PC Manager, of a picture
// from above, "the outline is hard to see from the top view at that size... readable at a player's distance on
// desktop and on a phone, without adding glow". Two frames drawn at one moment, with the outline and without, and the
// pixels it changed are the line: how wide it stands on the screen (css px, the narrower of its runs across and down
// at each of its pixels, their middle) and how much it lifts what's under it.
import type { Lab } from './lab';
import { drawFrame, type Canvas } from './light';
import { holdAdaptation } from '../../../src/core/renderer';
import { TUNE } from '../../../src/engine/globals';
import { outline } from '../../../src/ui/overlay/outline';
import { outlineForEngine } from '../../../src/engine/outlined';
import { uiScales } from '../../../src/ui/scale';

/** by how much of white a channel moves for a pixel to be the line's (its soft glow past it moves less) */
const LINE = 0.15;
/** the draws before one is read: the engine's first after a change isn't its steady one */
const STEADY_DRAWS = 2;
/** the narrowest a line may stand on the screen (css px), and the least it lifts what's under it (of white) */
export const OUTLINE_LEAST = { wide: 2, lift: 0.3 };

/** `--canary`: the outline drawn at a tenth of the HUD's scale (its line under a css px), which must read as hard to
 *  see */
export const outlinePlant = { thin: false };
/** the HUD's scale the canary's thin line is drawn at, as a share of the one it's at */
const THIN = 0.1;

/** What the outline read: its pixels, its width on the screen (css px) and how much it lifts what's under it. */
export interface OutlineSeen { pixels: number; wide: number; lift: number }

/** The frame drawn steady at this moment of the game. */
function steadyFrame(lab: Lab): Canvas {
  for (let draw = 0; draw < STEADY_DRAWS; draw++) drawFrame(lab);
  return drawFrame(lab);
}

/** How far a run of marked pixels goes from `pixel` by `step` and back (the pixel's own counted once). */
function runThrough(marks: Uint8Array, width: number, pixel: number, along: 'x' | 'y'): number {
  const height = marks.length / width;
  const x = pixel % width;
  const y = Math.floor(pixel / width);
  let run = 1;
  for (let k = 1; along === 'x' ? x + k < width : y + k < height; k++) {
    if (!marks[along === 'x' ? pixel + k : pixel + k * width]) break;
    run++;
  }
  for (let k = 1; along === 'x' ? x - k >= 0 : y - k >= 0; k++) {
    if (!marks[along === 'x' ? pixel - k : pixel - k * width]) break;
    run++;
  }
  return run;
}

/** The line in `lined` against `plain` (the same moment drawn without it). */
export function lineOf(lined: Canvas, plain: Canvas, ratio: number): OutlineSeen {
  const count = lined.width * lined.height;
  const marks = new Uint8Array(count);
  let pixels = 0;
  let lift = 0;
  for (let pixel = 0; pixel < count; pixel++) {
    const at = pixel * 4;
    let most = 0;
    for (let channel = 0; channel < 3; channel++) {
      most = Math.max(most, lined.pixels[at + channel] - plain.pixels[at + channel]);
    }
    if (most <= LINE) continue;
    marks[pixel] = 1;
    pixels++;
    lift += most;
  }
  const widths: number[] = [];
  for (let pixel = 0; pixel < count; pixel++) {
    if (!marks[pixel]) continue;
    widths.push(Math.min(runThrough(marks, lined.width, pixel, 'x'), runThrough(marks, lined.width, pixel, 'y')));
  }
  widths.sort((a, b) => a - b);
  const middle = widths.length ? widths[Math.floor(widths.length / 2)] : 0;
  return { pixels, wide: middle / ratio, lift: pixels ? lift / pixels : 0 };
}

/** The lit book's outline read as drawn now (the study outlines it every frame), the sun's shadows, the bloom and
 *  the eye's adaptation held; its line said and held to `OUTLINE_LEAST`. */
export function outlineRead(lab: Lab, where: string, lines: string[], problems: string[]): OutlineSeen {
  const shadows = TUNE.shadows;
  const bloom = TUNE.bloom;
  const hud = uiScales.hud;
  if (outlinePlant.thin) uiScales.hud = hud * THIN;
  TUNE.shadows = 0;
  TUNE.bloom = 0;
  holdAdaptation(true);
  let seen: OutlineSeen;
  try {
    const lined = steadyFrame(lab);
    outline(null);
    outlineForEngine(null);
    const plain = steadyFrame(lab);
    seen = lineOf(lined, plain, devicePixelRatio);
  } finally {
    holdAdaptation(false);
    uiScales.hud = hud;
    TUNE.shadows = shadows;
    TUNE.bloom = bloom;
  }
  lines.push(`the lit book's outline ${where}: ${seen.pixels} pixels, ${seen.wide.toFixed(1)} css px wide, lifting `
    + `what's under it by ${seen.lift.toFixed(2)} of white`);
  if (!seen.pixels) problems.push(`the lit book's outline ${where}: none drawn`);
  else if (seen.wide < OUTLINE_LEAST.wide || seen.lift < OUTLINE_LEAST.lift) {
    problems.push(`the lit book's outline ${where} is hard to see: ${seen.wide.toFixed(1)} css px wide (at least `
      + `${OUTLINE_LEAST.wide}), lifting ${seen.lift.toFixed(2)} (at least ${OUTLINE_LEAST.lift})`);
  }
  return seen;
}
