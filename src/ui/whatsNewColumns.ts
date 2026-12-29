// What's new's columns each open under a date (`whatsNew.ts`, `whatsNewSheet.ts`): the lines flow down a column and on
// into the next, and a day that runs on past a column's foot left the next column (a page's, too) starting mid-day,
// lines with no date over them (from the owner: "cannot leave part of page without a date like that"). Each cell holds
// its day's heading, shown on the day's first line and, again, over a line that starts a column (`.top`). The engine
// lays the columns out, so which line starts one is worked out here as its flex wraps them: each cell's drawn height,
// a heading's added where one shows, a column ended where the next cell would run past the list's foot. Worked out
// again only as the list's size, its lines or their heights change (a few reads a frame while the menu shows), and
// never while its words still wait to be painted: a line not measured yet has another height, and each working out
// marked other lines, every mark a frame of the sheet following the list (40 to 220 ms a frame as the tab first
// opened, `npm run stalls -- --scenario news`). The page is laid out with the menu, unseen behind its other tabs,
// so the marks are made before the tab is opened. The days, each with the columns it runs over and its count of
// lines, are the pager's dates (`whatsNewPager.ts`).
import { drawnFor, drawsItself } from './kit/press';
import { panelLaidGen, type Panel } from './kit/panel';
import { uiScales } from './scale';
import { cachedQuery } from './domCache';

/** the list's padding under its lines (px of the reference layout: `.wn-list` in `whatsNewSheet.ts`) */
const LIST_FOOT = 4;
/** how far short of the list's foot a cell must stay to fit (css px), past what the engine's rounding of a column's
 *  boxes adds up to, and what a cell that starts a column stands down from its top (px of the reference layout,
 *  `.wn-cell.top`'s margin). So the engine breaks where it's worked out here: a cell that fits here fits there, and
 *  one that doesn't is taller there by the gap. Given half a pixel past the foot, a column over by less was broken a
 *  line earlier by the engine, and it and all after it stood under no date: at one height of the window in four. */
export const FITS = { short: 0.1, gap: 1 };

/** `lab ui`'s hold (`pauseNews`'s canary): `byDrawn` keys the columns by where the last line is drawn too, as they
 *  were keyed when every frame of a glide worked them out again */
export const COLUMNS_KEY = { byDrawn: false };

/** what the columns were last worked out for ('' where none are) */
let laidFor = '';
/** Cached `.wn-list` element and last layout generation checked so idle frames skip DOM & panel scans. */
let checkedGen = -1;
let checkedCount = -1;
let checkedPanel: Panel | null = null;
/** A day of the list as laid out: its date (`2026-12-18`), the columns its first and last lines stand in (from 0,
 *  the newest), and how many lines it has. */
export interface DayLaid { day: string; first: number; last: number; lines: number }

/** the days, newest first, and how many columns there are, as last worked out */
let days: DayLaid[] = [];
let columnCount = 0;
/** counts each working out, so the pager knows its dates changed */
let revision = 0;
/** whether the columns wait for the list's words to be painted, as last asked (`headColumns`) */
let wordsWait = false;

/** Whether the columns still wait for the list's words: the shut menu's list is followed on till they're worked out. */
export const columnsWait = (): boolean => wordsWait;

/** The days and the count of columns as last worked out, and the count of workings out. */
export const columnsNow = (): { days: readonly DayLaid[]; columns: number; revision: number } =>
  ({ days, columns: columnCount, revision });

/** Each day's columns and lines, from the cells in order and the cells that start a column. */
function daysOf(cells: Element[], starts: Element[]): DayLaid[] {
  const laid: DayLaid[] = [];
  let column = -1;
  for (const cell of cells) {
    if (starts.includes(cell)) column++;
    const day = cell.querySelector<HTMLElement>(':scope > .wn-day')?.dataset.day ?? '';
    const last = laid[laid.length - 1];
    if (last && last.day === day) {
      last.last = column;
      last.lines++;
    } else {
      laid.push({ day, first: column, last: column, lines: 1 });
    }
  }
  return laid;
}

/** A cell's drawn height (css px), 0 where it isn't laid out. */
const heightOf = (element: Element): number => drawnFor(element)?.rect()?.h ?? 0;

/** Whether a cell is its day's first line, its heading always shown. */
const dayFirst = (cell: Element): boolean => cell.querySelector('.wn-day:not(.again)') !== null;

/** The cells that start each column, in order, as the list's flex wraps them: a column holds cells while the next
 *  fits. `gap` is what the first of a column stands down from its top (css px, `FITS`). */
function columnStarts(cells: Element[], room: number, heading: number, gap: number): Element[] {
  const starts: Element[] = [];
  let used = 0;
  for (const cell of cells) {
    const first = dayFirst(cell);
    const shown = first || cell.classList.contains('top');
    const bare = heightOf(cell) - (shown ? heading : 0);
    let height = bare + (first || used === 0 ? heading : 0);
    if (used > 0 && used + height > room - FITS.short) {
      used = 0;
      height = bare + heading;
    }
    if (used === 0) {
      starts.push(cell);
      used = gap;
    }
    used += height;
  }
  return starts;
}

/** No column marked: where the list is one column. */
function unmark(list: Element): void {
  checkedGen = -1;
  if (!laidFor) return;
  list.querySelectorAll('.wn-cell.top').forEach((cell) => cell.classList.remove('top'));
  laidFor = '';
  days = [];
  columnCount = 0;
  revision++;
}

/** The list's lines and its first day's heading, as found when it was last written. */
interface ListParts {
  cells: Element[];
  firstHeading: Element | null;
}
let partsKept: ListParts | null = null;
/** a watch on the list, its records saying it was written (`partsOf`) */
let listWatch: MutationObserver | null = null;

/** `list`'s lines and first heading, found again only after it was written (`whatsNew.ts` writes it as the menu's
 *  news change): found each frame, they were two queries a frame of every phase of play (#1568). The lines' own
 *  `top` marks, written here, are no change of what's found. */
function partsOf(list: Element): ListParts {
  if (!listWatch) {
    listWatch = new MutationObserver(() => { partsKept = null; });
    listWatch.observe(list, { childList: true, subtree: true });
  }
  if (partsKept && listWatch.takeRecords().length === 0) return partsKept;
  partsKept = {
    cells: [...list.querySelectorAll(':scope > .wn-cell')],
    firstHeading: list.querySelector('.wn-day:not(.again)'),
  };
  return partsKept;
}

/** Each column's first line given its day's heading, where the list's columns stand side by side (`across`): read
 *  while the list is laid out, its tab shown or not; its marks kept while it isn't (the menu shut). */
export function headColumns(across: boolean): void {
  wordsWait = false;
  const list = cachedQuery('#pause .pb-news .wn-list');
  if (!list || !drawsItself(list)) return;
  const panel = drawnFor(list);
  if (!panel) return;
  const gen = panelLaidGen(panel);
  const count = list.childElementCount;
  if (across && laidFor !== '' && !COLUMNS_KEY.byDrawn && gen >= 0
    && panel === checkedPanel && gen === checkedGen && count === checkedCount) {
    return;
  }
  // The hidden tab is built in order over many frames. Until its last child has a panel,
  // drawnFor would return the list's own box for each missing row. Those provisional column
  // breaks kept rewriting the dates and invalidating the layout during play.
  if (across && list.lastElementChild && !drawsItself(list.lastElementChild)) return;
  const box = panel.rect();
  if (!box) return;
  const waits = panel.waitsPaint;
  wordsWait = across && waits;
  if (waits) return;
  if (!across) {
    unmark(list);
    return;
  }
  const { cells, firstHeading } = partsOf(list);
  const heading = firstHeading ? heightOf(firstHeading) : 0;
  const last = cells.length ? drawnFor(cells[cells.length - 1])?.rect() : null;
  if (heading <= 0 || !last) return;
  // (the size, the count, the heading's height and every line's: any of them moved, the tops are stale. Nothing
  // that moves as the list scrolls: keyed by where the last line was drawn, every frame of a glide worked the
  // columns out again, and in the installed Chrome, where its place and the list's scroll were read a frame apart,
  // the wheel did too, the pager writing its dates afresh and showing all 14 where 10 fit)
  const heights = cells.reduce((sum, cell) => sum + Math.round(heightOf(cell)), 0);
  const drawn = COLUMNS_KEY.byDrawn ? last.x : 0;
  const key = [box.w, box.h, cells.length, heading, heights, drawn].map(Math.round).join(',');
  if (key === laidFor) {
    if (gen >= 0) {
      checkedPanel = panel;
      checkedGen = gen;
      checkedCount = count;
    }
    return;
  }
  checkedGen = -1;
  const scale = uiScales[panel.scaled];
  const starts = columnStarts(cells, box.h - LIST_FOOT * scale, heading, FITS.gap * scale);
  for (const cell of cells) cell.classList.toggle('top', starts.includes(cell));
  days = daysOf(cells, starts);
  columnCount = starts.length;
  laidFor = key;
  revision++;
}
