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

// Longer than the three frames an unfinished sheet can skip when the scene is busy.
const QUIET = 6;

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
    let reads = 0;
    const sheet: sheets.Sheet = [
      { at: '#lab-kit-ahead', flex: true, box: { direction: 'column' } },
      { at: '.reads', box: (element) => {
        reads++;
        return { minHeight: (drawnFor(element)?.rect()?.h ?? 0) > 0 ? 4 : 3 };
      } },
      { at: '.revised', box: { minHeight: 9 } },
    ];
    tree = new sheets.SheetTree(menu, sheet, 'ui', room);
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
    } else if (!canary) {
      // A pass spanning frames used to queue itself again even when nothing changed.
      let quiet = 0;
      for (let i = 0; i < 2 * FRAMES && quiet < QUIET; i++) {
        const before = reads;
        await lab.step(1);
        quiet = reads === before && !tree.unfinishedLayout ? quiet + 1 : 0;
      }
      if (quiet < QUIET) problems.push('ahead: the closed menu kept following unchanged rows');
      const first = menu.firstElementChild!;
      first.classList.add('revised');
      const before = reads;
      await lab.step(QUIET);
      if (reads === before || drawnFor(first)?.styled.minHeight !== 9) {
        problems.push('ahead: the closed menu missed a changed row');
      }
      lines.push(`built ahead: ${quiet} quiet frames, rows read again ${reads - before} times after a change`);
    }
  } finally {
    perfClock.now = now;
    passes.on = true;
    tree?.remove();
    menu.remove();
  }
}
