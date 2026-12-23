// The kit's texts of a state of `lab ui`, each drawn, and drawn sharp: one with no slot of the atlas is a blank on
// the screen, and one taller than any slot is painted at fewer pixels than the screen has (`textsSoftened`). The
// guide's tip on Odo's curios, one paragraph of 7,300 characters, was a blank page, and no state read it.
import * as panels from '../../../src/ui/kit/panel';
import type { Lab } from './lab';
import type { Found } from './uiKit';

/** the most frames waited for the texts still in turn to be painted */
const PAINTED_WITHIN = 60;
/** a canary's tallest slot (px): every text of the state is taller */
const NO_SLOT = 1;
const NAMED = 3;

/** The first few of `texts`, a little of each. */
function named(texts: string[]): string {
  return texts.slice(0, NAMED).map((text) => JSON.stringify(text.slice(0, 40))).join(', ');
}

/** The texts of `state` drawn blank or soft, once those waiting have been painted; the `canary` takes every text for
 *  one taller than its slot. */
export async function textsWhole(lab: Lab, state: string, canary: boolean): Promise<Found> {
  for (let frame = 0; frame < PAINTED_WITHIN && panels.textsUnpainted().length > 0; frame++) await lab.step(1);
  const blank = panels.textsUnpainted();
  const soft = panels.textsSoftened?.(canary ? NO_SLOT : undefined) ?? [];
  const problems: string[] = [];
  if (blank.length) problems.push(`${state}: ${blank.length} texts drawn blank: ${named(blank)}`);
  if (soft.length) problems.push(`${state}: ${soft.length} texts too tall to draw sharp: ${named(soft)}`);
  return { lines: [`  texts: ${blank.length} blank, ${soft.length} too tall to draw sharp`], problems };
}
