// `lab ui --states pauseNews`: What's new's columns broken where the engine breaks them, at any height of the window.
// The game works out which line starts each column to put its date there (`whatsNewColumns.ts`), and the engine lays
// the columns out: let half a pixel past the list's foot, a column 0.35 px too tall was broken a line earlier by the
// engine, and it and the ten after it stood under no date, by nothing but the lines written that day. So the list is
// made as tall as one line of its first column needs, less or more by a hair each way. Its canary lets a line past
// the foot again (`FITS.short`).
import type { Lab } from './lab';
import type { Found } from './uiKit';
import { asked } from './uiKit';
import { boxOf } from './lab';
import { plantLayout } from './kitPlant';
import * as columnsKept from '../../../src/ui/whatsNewColumns';
import { WIDE } from '../../../src/ui/whatsNewSheet';

/** Planted layout fault for checking the fit of news columns. */
export const FITS_CANARY = {
  name: 'the list a hair too short',
  what: 'a line let half a pixel past the foot of What\'s new\'s list',
};
/** how much too short for the line the list is made (css px); under 0, too tall */
const SHORT_BY = [0.3, 0.05, 0, -0.05, -0.3];
/** the canary's: a line fits this far short of the foot (past it, as before) */
const AS_BEFORE = -0.5;
/** the least of the list's height the line it's fitted to reaches down, so its columns stay some lines tall */
const DOWN_AT_LEAST = 0.6;
/** how near the list must stand to the height it's given (css px): the engine's rounding of a box */
const FITTED_WITHIN = 0.02;
/** frames for the list to be laid out, its columns worked out, marked and laid out again */
const SETTLE_FRAMES = 12;

/** What the engine's first column takes, down to the first line past `DOWN_AT_LEAST` of the list that is not its day's
 *  first (that one has its date wherever it stands), and the list's own padding (css px). */
function heightFitting(list: Element, cells: Element[]): number {
  const box = boxOf(list);
  const column = cells.filter((cell) => boxOf(cell).left === boxOf(cells[0]).left);
  const last = boxOf(column[column.length - 1]);
  const heights = column.map((cell) => boxOf(cell).height);
  // (the column's lines stand apart by what's left of it: its first line's top and its last's foot are its own)
  const top = boxOf(cells[0]).top - box.top;
  const foot = box.bottom - last.bottom;
  let down = top;
  for (const [index, cell] of column.entries()) {
    down += heights[index];
    const dated = !!cell.querySelector(':scope > .wn-day:not(.again)');
    if (down > box.height * DOWN_AT_LEAST && !dated) return down + foot;
  }
  throw new Error('pause, news: no line of the first column to fit the list to');
}

/** The list made a hair too short and too tall for a line of its first column: every column still under a date
 *  (`undated` counts those that aren't). */
export async function columnsFit(lab: Lab, undated: () => number): Promise<Found> {
  const list = document.querySelector<HTMLElement>('#pause .pb-news .wn-list');
  const cells = [...(list?.querySelectorAll(':scope > .wn-cell') ?? [])];
  if (!list || cells.length === 0) return { lines: [], problems: ["pause, news: What's new has no lines"] };
  // (one column down a narrow window, scrolled as a page: none breaks at the list's foot. Fitted there all the same,
  // its lines ran thousands of px past the foot, the height came out negative and the list was read 0 px tall, 628x545)
  if (!WIDE()) return { lines: ['  news tab: one column, scrolled down: none broken at its foot'], problems: [] };
  const fits = 'FITS' in columnsKept ? columnsKept.FITS : { short: 0, gap: 0 };
  const short = fits.short;
  if (asked.canary) fits.short = AS_BEFORE;
  const problems: string[] = [];
  const height = heightFitting(list, cells);
  try {
    for (const by of SHORT_BY) {
      const unplant = await plantLayout(lab, list, { height: height - by });
      await lab.step(SETTLE_FRAMES);
      const stood = boxOf(list).height;
      const count = undated();
      if (Math.abs(stood - (height - by)) > FITTED_WITHIN) {
        problems.push(`pause, news: the list ${stood} px tall, not as fitted`);
      }
      if (count > 0) {
        problems.push(`pause, news: ${count} columns under no date with the list a hair too short (${by} px)`);
      }
      await unplant();
    }
  } finally {
    fits.short = short;
    await lab.step(SETTLE_FRAMES);
  }
  const lines = [`  news tab: the list fitted to a line within ${SHORT_BY[0]} px, ${SHORT_BY.length} ways: `
    + `${problems.length ? 'columns under no date' : 'every column under a date'}`];
  return { lines, problems };
}
