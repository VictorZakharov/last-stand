// `lab kit`'s closed menu built ahead: a sheet laid out unseen in steps while it's closed (`SheetTree.prepareHidden`),
// its first rows reading their own boxes, on a clock that moves within a frame as a player's does (the lab's stands
// still, and any menu is built in one frame there). It must be built within `FRAMES`. Each step began from the top and
// was spent on those first rows, followed again for the boxes they read, so the pause menu was still being built 25 s
// into the village, and Escape made the rest of it in one frame (231 ms in Chrome). The canary follows them again so
// (`PASSES_MADE` off).
import type { Lab } from './lab';
import { perfClock } from '../../../src/core/perfClock';
import type { Panel } from '../../../src/ui/kit/panel';
import { drawnFor } from '../../../src/ui/kit/press';
import * as sheets from '../../../src/ui/kit/sheet';

/** the rows of the menu, and those at its top that read their box */
const ROWS = 120;
const READING = 24;
/** the frames it's built within: at least 8 rows a step, a step every fourth frame at most */
const FRAMES = 100;
/** how far the clock moves each time it's asked (ms) */
const CLOCK_STEP = 0.3;

const SHEET: sheets.Sheet = [
  { at: '#lab-kit-ahead', flex: true, box: { direction: 'column' } },
  { at: '.reads', box: (element) => ({ minHeight: (drawnFor(element)?.rect()?.h ?? 0) > 0 ? 4 : 3 }) },
];

/** The closed menu built in `room`; what's wrong in `problems`. */
export async function builtAhead(lab: Lab, room: Panel, canary: boolean, lines: string[],
  problems: string[]): Promise<void> {
  const menu = document.createElement('div');
  menu.id = 'lab-kit-ahead';
  menu.className = 'kit-mirror hidden';
  for (let row = 0; row < ROWS; row++) {
    const line = document.createElement('p');
    if (row < READING) line.className = 'reads';
    line.textContent = `Row ${row}`;
    menu.append(line);
  }
  document.body.append(menu);
  // (a commit without it is judged as it stands)
  const passes = 'PASSES_MADE' in sheets ? sheets.PASSES_MADE : { on: true };
  passes.on = !canary;
  const now = perfClock.now;
  let at = now();
  let tree: sheets.SheetTree | null = null;
  try {
    tree = new sheets.SheetTree(menu, SHEET, 'ui', room);
    perfClock.now = () => (at += CLOCK_STEP);
    tree.prepareHidden();
    const last = menu.lastElementChild!;
    let frames = 0;
    do {
      await lab.step(1);
      frames++;
    } while (frames < FRAMES && !drawnFor(last)?.rect()?.h);
    const made = [...menu.children].filter((line) => drawnFor(line)?.rect()?.h).length;
    lines.push(`built ahead: ${made} of the closed menu's ${ROWS} rows laid out in ${frames} frames`);
    if (made < ROWS) {
      problems.push(`ahead: ${ROWS - made} of a closed menu's ${ROWS} rows not laid out after ${FRAMES} frames`);
    }
  } finally {
    perfClock.now = now;
    passes.on = true;
    tree?.remove();
    menu.remove();
  }
}
