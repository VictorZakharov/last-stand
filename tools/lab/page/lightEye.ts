// How much of an ordinary frame's light the eye's adaptation takes (tools/lab `light --eye`): the frame drawn as
// the game
// draws it, and again with the adaptation held off. Its targets sit just over each view's ordinary scenes, which
// they leave
// alone (core/renderer.ts `ADAPT`): with no effect on screen, a frame it dims is one pressed into grey, as
// Highwarden in the
// sun was through his eyes and wasn't over his shoulder.
import type { Lab, Pictured } from './lab';
import * as renderer from '../../../src/core/renderer';
import { drawFrame, lightOf } from './light';

/** the share of an ordinary frame's light the adaptation may take */
const TAKEN_MOST = 0.15;
/** the frames it's drawn before it's read: the grade reads the last frame's areas */
const DRAWS = 6;

/** The frame's mean light, a few draws of this moment in. */
function meanLight(lab: Lab): number {
  for (let draw = 1; draw < DRAWS; draw++) drawFrame(lab);
  return lightOf(drawFrame(lab)).mean;
}

/** What the adaptation takes of this moment's light (0 to 1). */
function takenNow(lab: Lab): number {
  const shown = meanLight(lab);
  renderer.holdAdaptation(true);
  const whole = meanLight(lab);
  renderer.holdAdaptation(false);
  return 1 - shown / whole;
}

/** What the adaptation takes of the frame `name` names, a problem past `TAKEN_MOST`; with `canary` the eyes'
 * targets are a night's
 *  whatever the hour, which must be found. */
export async function eyeRound(lab: Lab, name: string, canary: boolean):
Promise<{ lines: string[]; problems: string[]; moments: Pictured[] }> {
  const taken = takenNow(lab);
  const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;
  const lines = [`  the eye's adaptation takes ${percent(taken)} of its light`];
  const problems: string[] = [];
  if (taken > TAKEN_MOST) problems.push(`${name}: the eye's adaptation takes ${percent(
    taken)} of an ordinary frame's light`);
  if (canary) {
    renderer.setAdaptScale(1, 0);
    const planted = takenNow(lab);
    lines.push(`  canary, the eyes' targets a night's: it takes ${percent(planted)}`);
    if (planted <= TAKEN_MOST) problems.push(`${name}: the canary's night targets went unseen`);
  }
  return { lines, problems, moments: [] };
}
