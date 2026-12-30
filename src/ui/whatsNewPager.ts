// What's new's pager (`whatsNew.ts`): under the list, where its columns sweep across (`whatsNewSheet.ts`), an arrow at
// each end and between them a label a day, its date over its count of changes, every day with lines in view lit (from
// the owner, choosing a pager of three marks for "more to the right", then "can we have dates instead of this ?",
// "maybe dates with count of changes ?"; the engine draws no bar for a list that scrolls across). A date clicked
// brings its day's first line into view, its column the left one: a label a page, named by its newest day, showed a
// day's end where it ran on into the page ("why 17 scrolls to the end of 17 ?"). The arrows sweep two columns, a view.
// The list stands on whole columns: a sweep by the wheel or a finger that comes to rest between two goes on to the
// next one its way ("this is not very useful when I scroll with mouse": the wheel left the columns cut at both edges).
// Where the days don't all fit across the list the labels shown are those round the days in view. The days and their
// columns are `whatsNewColumns.ts`'s; read each frame while the menu shows (the tab laid out unseen behind the others,
// so its pager is ready as it opens), a few numbers, the labels written only as their words change and lit or shown
// only as the view does. A count of labels that fit is kept until they're measured again: reset as they were written,
// every label showed for the frames till then (from play: "moving back and forth with mouse wheel has a render glitch
// where it shows extra dates at the end"). Hidden where the window is narrow (one column that scrolls down) and where
// all fits in view.
import { drawnFor, drawsItself } from './kit/press';
import { onFrame } from './kit/kitCounts';
import { cachedQuery, hasKept, idOpen } from './domCache';
import { scrollRoom, scrollTo } from './kit/scroll';
import { holdLayout, uiHolding } from '../engine/ui';
import { uiScales } from './scale';
import { pauseLayoutPending } from './pauseSheet';
import { columnsNow, columnsWait, headColumns, type DayLaid } from './whatsNewColumns';
import { DATES_GAP, PAGER_GAP, WIDE } from './whatsNewSheet';

/** a column's lengths below this (px of the reference layout) are a list not laid out yet */
const LAID_OUT = 1;
/** frames a sweep stands still before the list goes on to a whole column */
const REST_FRAMES = 6;
/** how far off a column's start (px of the reference layout) still counts as on it */
const ON_COLUMN = 1;
/** frames the labels stand written before they're measured: the frame they're written in lays them out after */
const MEASURE_AFTER = 2;
/** columns in view at once, and swept by an arrow */
const IN_VIEW = 2;

/** `lab ui`'s hold (`pauseNews`'s canary): `asBefore` writes the labels at every working out of the columns and
 *  shows them all till they're measured, as they were */
export const PAGER_LABELS = { asBefore: false };

/** `lab ui`'s holds (`pauseNews`'s canaries): `hiddenSkipped` works nothing out while the tab is hidden, as before:
 *  then the columns' dates and the pager were worked out only once it was opened; `closedSkipped` nothing while the
 *  menu is closed, as its closed menu was left unlaid out (#1557) */
export const NEWS_AHEAD = { hiddenSkipped: false, closedSkipped: false };

/** the labels' markup as last written, the columns' working out it came from, and how they were last lit and shown
 *  ('', -1: nothing yet) */
let writtenHtml = '';
let writtenFor = -1;
/** how many times the labels were written: measured again after each */
let writes = 0;
let shownFor = '';
/** how many labels fit across the list, as last measured (0: not measured: all shown) */
let fitting = 0;
let fittedFor = '';
/** frames since the labels were last written */
let framesWritten = 0;
let wired = false;
/** where the list last stood (px of the reference layout), its last move's way, and frames it has stood there */
let lastAt = -1;
let way = 0;
let still = 0;
/** Cached static elements under `#pause` to avoid per-frame `document.querySelector` calls. */
let lastAcross = false;

function newsListEl(): Element | null {
  return cachedQuery('#pause .pb-news .wn-list');
}

function pagerEls(): { pager: HTMLElement; labels: HTMLElement } | null {
  const pager = cachedQuery('#pause .wn-pager');
  const labels = cachedQuery('#pause .wn-pager .wn-pages');
  return pager && labels ? { pager, labels } : null;
}

interface View {
  list: NonNullable<ReturnType<typeof drawnFor>>;
  /** a column's width and how far the list scrolls (px of the reference layout) */
  column: number;
  room: number;
  /** the column at the view's left */
  left: number;
}

/** The list laid out across, its column's width, how far it scrolls and the column at its left, or null. Its tab
 *  hidden, it's laid out the same but scrolls nowhere (its room 0): read so, its dates and the pager are made ready
 *  before it's opened. */
function viewNow(): View | null {
  const element = newsListEl();
  const list = element ? drawnFor(element) : null;
  if (!list || !WIDE() || !list.rect()) return null;
  const column = (list.width() ?? 0) / uiScales[list.scaled] / IN_VIEW;
  if (column < LAID_OUT) return null;
  return { list, column, room: scrollRoom(list), left: Math.round(list.scrolled / column) };
}

/** Whether any of a day's lines stand in the view. */
const inView = (day: DayLaid, left: number): boolean => day.first < left + IN_VIEW && day.last >= left;

/** `2026-12-18` as a short day in the player's own way of writing one ("Dec 18"). */
function shortDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** A day's label: its date over its count of changes. */
function labelOf(day: DayLaid, index: number): string {
  const count = day.lines === 1 ? '1 change' : `${day.lines} changes`;
  const words = shortDay(day.day);
  return `<button class="wn-date" data-index="${index}" aria-label="${words}, ${count}">` +
    `<span class="wn-date-day">${words}</span><span class="wn-date-count">${count}</span></button>`;
}

/** How many labels fit across the list beside the arrows, measured off the labels drawn (0 while none is). */
function labelsFitting(view: View, labels: HTMLElement): number {
  const scale = uiScales[view.list.scaled];
  // A label not made yet would measure its parent. While the closed menu is being prepared
  // this made every frame search the entire UI for every date (WWDY-XY97 replay).
  const widthOf = (element: Element | null): number =>
    element && drawsItself(element) ? (drawnFor(element)?.rect()?.w ?? 0) / scale : 0;
  const across = view.column * IN_VIEW;
  const newer = widthOf(cachedQuery('#pause .wn-newer'));
  const older = widthOf(cachedQuery('#pause .wn-older'));
  const arrows = newer + older;
  // (not laid out as a row yet: built unseen before the menu first opens, each arrow and label was first laid out as
  // wide as the list, and one label "fitted" till the labels were written again, #1557)
  if (!newer || !older || arrows >= across) return 0;
  let widest = 0;
  for (const label of labels.children) {
    if (label.classList.contains('none')) continue;
    const width = widthOf(label);
    if (!width) return 0;
    widest = Math.max(widest, width);
  }
  if (!widest) return 0;
  const room = across - arrows - 2 * PAGER_GAP();
  return Math.max(1, Math.floor((room + DATES_GAP()) / (widest + DATES_GAP())));
}

/** The labels shown: all where they fit, else as many as fit round the days in view. */
function windowOf(days: readonly DayLaid[], left: number): [number, number] {
  if (!fitting || days.length <= fitting) return [0, days.length];
  const lit = days.map((day, index) => (inView(day, left) ? index : -1)).filter((index) => index >= 0);
  const first = lit[0] ?? 0;
  const span = (lit[lit.length - 1] ?? first) - first + 1;
  const start = Math.min(days.length - fitting, Math.max(0, first - Math.floor((fitting - span) / 2)));
  return [start, start + fitting];
}

/** The labels written as the days change, and lit and shown as the view moves; the pager hidden where all is in
 *  view. */
function show(view: View | null): void {
  const els = pagerEls();
  if (!els) return;
  const { pager, labels } = els;
  const { days, columns, revision } = columnsNow();
  const across = !!view && columns > IN_VIEW;
  if (across !== lastAcross || hasKept(pager, 'none') === across) {
    pager.classList.toggle('none', !across);
    lastAcross = across;
  }
  if (!view || !across) return;
  if (revision !== writtenFor) {
    const html = days.map(labelOf).join('');
    if (html !== writtenHtml || PAGER_LABELS.asBefore) {
      labels.innerHTML = html;
      writtenHtml = html;
      writes++;
      framesWritten = 0;
      if (PAGER_LABELS.asBefore) fitting = 0;
    }
    writtenFor = revision;
    shownFor = '';
  }
  const fitKey = `${writes},${Math.round(view.column)}`;
  framesWritten++;
  if (fittedFor !== fitKey && framesWritten > MEASURE_AFTER && labels.childElementCount > 0) {
    const measured = labelsFitting(view, labels);
    if (measured > 0) {
      fitting = measured;
      fittedFor = fitKey;
    }
  }
  const [start, end] = windowOf(days, view.left);
  const key = `${revision},${view.left},${start},${end},${fitting},${Math.round(view.room)}`;
  if (key === shownFor) return;
  labels.querySelectorAll('.wn-date').forEach((label, index) => {
    label.classList.toggle('on', inView(days[index], view.left));
    label.classList.toggle('none', index < start || index >= end);
  });
  pager.querySelector('.wn-newer')?.classList.toggle('off', view.list.scrolled <= ON_COLUMN);
  pager.querySelector('.wn-older')?.classList.toggle('off', view.list.scrolled >= view.room - ON_COLUMN);
  shownFor = key;
}

/** A sweep that came to rest between two columns carried on to the next its way, gliding; not while a finger holds
 *  it, nor at the list's end. */
function settle(view: View): void {
  if (view.list.styled.overflow !== 'across') return;
  const at = view.list.scrolled;
  if (Math.abs(at - lastAt) > 0.01) {
    if (lastAt >= 0) way = Math.sign(at - lastAt);
    lastAt = at;
    still = 0;
    return;
  }
  still++;
  if (still !== REST_FRAMES || uiHolding() !== 0) return;
  const columns = at / view.column;
  const off = Math.abs(columns - Math.round(columns)) * view.column;
  if (off <= ON_COLUMN || at >= view.room - ON_COLUMN) return;
  const to = way < 0 ? Math.floor(columns) : Math.ceil(columns);
  scrollTo(view.list, Math.min(to * view.column, view.room), true);
}

/** how many frames the pager follows the shut menu's list after it was last laid out and its words painted: enough for
 *  the columns it marks to be laid out in turn and read again. (Counted from the layout alone, the words of an upright
 *  tablet's taller list were painted after the last of them, and its columns were marked as the menu opened.) */
const SHUT_FRAMES = 8;
let shutFrames = 0;

/** The pager kept to where the list stands, each frame while the menu shows; shut, till what was laid out is read
 *  (followed on every frame of a fight, it was 0.1 to 0.17 ms of each). */
function follow(): void {
  const menu = cachedQuery('#pause');
  const open = idOpen('pause');
  // (the guide over the menu: nothing in it shows or moves, and reading its columns was 0.6 ms of each of its frames)
  if (open && menu && hasKept(menu, 'covered')) return;
  shutFrames = open || pauseLayoutPending() || columnsWait() ? 0 : shutFrames + 1;
  if (shutFrames > SHUT_FRAMES) return;
  // A partial pass over a hidden list can have both old and new row heights. Marking
  // columns from those starts another pass before the previous one has even finished.
  if (!open && (NEWS_AHEAD.closedSkipped || pauseLayoutPending())) return;
  if (NEWS_AHEAD.hiddenSkipped) {
    const page = cachedQuery('#pause .pb-news');
    if (page && hasKept(page, 'off')) return;
  }
  // Keep preparing the dates while closed, using the last layout like the other hidden sheets.
  // Asking for fresh scroll bounds here forced a full engine layout every gameplay frame.
  if (open) followColumns();
  else holdLayout(followColumns);
}

function followColumns(): void {
  const view = viewNow();
  headColumns(view !== null);
  if (view) settle(view);
  else lastAt = -1;
  show(view);
}

/** The list glided to stand with column `column` at its left, held within its room. */
function sweepTo(column: number): void {
  const view = viewNow();
  if (!view) return;
  scrollTo(view.list, Math.min(Math.max(0, column) * view.column, view.room), true);
}

/** A day's label pressed: its first line brought into view, its column the left one. */
function toDay(index: number): void {
  const day = columnsNow().days[index];
  if (day) sweepTo(day.first);
}

/** The arrows and the labels wired, and the pager following the list (once: the lab inits What's new again). */
export function initWhatsNewPager(): void {
  if (wired) return;
  const pager = document.querySelector<HTMLElement>('#pause .wn-pager');
  if (!pager) return;
  wired = true;
  pager.addEventListener('click', (event) => {
    const target = (event.target as Element).closest('.wn-newer, .wn-older, .wn-date');
    if (!target || target.classList.contains('off')) return;
    if (target.classList.contains('wn-date')) {
      toDay(Number((target as HTMLElement).dataset.index));
      return;
    }
    const left = viewNow()?.left ?? 0;
    sweepTo(left + (target.classList.contains('wn-older') ? IN_VIEW : -IN_VIEW));
  });
  onFrame(follow);
}
