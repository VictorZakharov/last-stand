// `lab ui`'s `pauseNews` state (`../uiKit.ts` `Steps`): the pause menu's What's new tab (#1053, src/ui/whatsNew.ts)
// as it opens: the menu within the window as on every tab, its list written (a heading a day, a line each of the
// data's), laid inside the pages' cell (its page over the cell, never making the box taller), the tab's badge gone
// and every line kept as seen. It opens as a player back after a few changes would: every line seen but the newest
// `NEW_LINES`, so its picture shows both looks, the lines seen on an earlier visit quiet and the new ones lit, their
// days saying New (`whatsNewSheet.ts`), and its check counts each. Its lines read newest first as a player reads
// them, down a column and on into the next to its right (from the owner, of two columns split at half the rows, the
// newest day beside one a week old: "this makes no sense"), and where it's wide the list sweeps across to the older.
// Every column opens under a date. Under it the pager (`whatsNewPager.ts`, the owner's choice of three marks for
// "more to the right"): a day's date and its count of changes, as the data has them, the days in view lit, as far
// under the lines as over the foot; Older clicked where it's drawn sweeps the view, a day running on into it clicked
// brings its first line into view ("why 17 scrolls to the end of 17 ?"), and the wheel settles on a whole column.
// The menu opens on Controls and What's new is chosen once its hidden page is built: nothing of its own may change
// after (`newsAhead.ts`), nor as the menu, closed on it, opens again on it, and choosing it follows the menu's tabs
// and the pager, never the menu whole. `--canary` leaves the badge shown once the tab is open, marks no line new,
// puts the oldest line first, wipes the dates' words, leaves a column without its date and works the columns out
// again every frame of a glide (the pager's dates written afresh mid-glide, all of them drawn: from the owner, "it
// draws weird extra dates on left and right"), works nothing out while the tab is hidden or the menu closed, and
// puts a class no rule switches on the menu with the tab, each of which must be found.
import type { Lab } from '../lab';
import { boxOf, scrollMoreOf } from '../lab';
import { scrolledBy } from '../../../../src/ui/kit/drawn';
import { drawnFor } from '../../../../src/ui/kit/press';
import { scrollRoom, scrollTo } from '../../../../src/ui/kit/scroll';
import { closePause, openPause, pauseShown } from '../uiPause';
import { asked, caught, type Found, type Steps } from '../uiKit';
import type { Pictured } from '../lab';
import { WHATS_NEW } from '../../../../src/data/whatsNew';
import { WHATS_NEW_SEEN_KEY, initWhatsNew } from '../../../../src/ui/whatsNew';
import { COLUMNS_KEY } from '../../../../src/ui/whatsNewColumns';
import { NEWS_AHEAD, PAGER_LABELS } from '../../../../src/ui/whatsNewPager';
import {
  AHEAD_CANARY, BROKEN_CANARY, FOLLOWS_CANARY, HOLDS_CANARY, OPENED_CANARY, farBroken, linesBlank, openedOnNews,
  plantWorkedOutLate, readyAhead,
} from '../newsAhead';
import { columnsFit, FITS_CANARY } from '../newsFits';

/** the most views Older turns to find a day that runs on into one */
const MOST_TURNS = 6;

/** the problems the canary must raise */
const NEWS_CANARY = { name: 'badge stays', what: 'the tab\'s badge left shown once it was opened' };
const FRESH_CANARY = { name: 'lines new', what: 'no line marked new, the new ones drawn as seen' };
const ORDER_CANARY = { name: 'reads out of order', what: 'the oldest line put first' };
const PAGER_CANARY = { name: "'s date says", what: "the dates' words wiped" };
const HEADS_CANARY = { name: 'without a date', what: "a day's heading not repeated where it runs on into a column" };
const STRAY_CANARY = {
  name: 'dates where',
  what: 'the columns worked out again every frame of a glide, the dates written afresh and all shown each time',
};
/** how far apart the pager's gaps over and under it may be (px): the owner asked for them equal */
const GAPS_APART_PX = 4;
/** frames for a turn or a sweep to glide and settle on a page, and be drawn */
const SETTLE_FRAMES = 60;
/** a notch of the mouse's wheel (css px): the list's sweep goes part of a page, never a whole one */
const WHEEL_NOTCH = 100;
/** how far (css px) two lines' left edges may differ and stand in one column */
const COLUMN_PX = 4;
/** how many of the newest lines the player hasn't seen yet: the rest were seen on an earlier visit */
const NEW_LINES = 4;
/** how far (css px) the list may reach past the pages' cell: rounding */
const ROUNDING_PX = 1;
/** the wheel turned back and forth as a hand does (from the owner: "moving back and forth with mouse wheel has a
 *  render glitch where it shows extra dates at the end"): notches, each a way, a few frames apart */
const FLICKS = [1, 1, -1, 1, -1, -1, 1, 1, 1, -1, -1, 1, -1, -1, -1];
/** frames between two notches of a flick: a turn of the wheel a few notches a second */
const FLICK_FRAMES = 4;
/** frames into a date's glide its picture is taken: the list half way */
const GLIDE_PICTURED_AT = 6;

/** the pager pictured as a date is clicked, handed to the run by `pictures` */
let gliding: Pictured[] = [];

/** A line's PR number, as `src/ui/whatsNew.ts` reads it. */
const lineId = (line: string): string => line.slice(11).split(' ')[0];

/** What a player back after a few changes has seen: every line but the newest `NEW_LINES`, read again by the menu. */
function seenAllButNewest(): void {
  const seen = WHATS_NEW.slice(0, WHATS_NEW.length - NEW_LINES).map(lineId);
  localStorage.setItem(WHATS_NEW_SEEN_KEY, seen.join(','));
  initWhatsNew();
}

/** The lines marked new and the days saying New: as many as the lines the player hadn't seen, the rest quiet. */
function freshChecked(): Found {
  const problems: string[] = [];
  const fresh = document.querySelectorAll('#pause .wn-list .wn-entry.fresh').length;
  const quiet = document.querySelectorAll('#pause .wn-list .wn-entry:not(.fresh)').length;
  const freshDays = document.querySelectorAll('#pause .wn-list .wn-day.fresh:not(.again)').length;
  const days = new Set(WHATS_NEW.slice(-NEW_LINES).map((line) => line.slice(0, 10))).size;
  if (fresh !== NEW_LINES) problems.push(`pause, news: ${fresh} lines new of ${NEW_LINES} not seen`);
  if (quiet !== WHATS_NEW.length - NEW_LINES) {
    problems.push(`pause, news: ${quiet} lines seen of ${WHATS_NEW.length - NEW_LINES}`);
  }
  if (freshDays !== days) problems.push(`pause, news: ${freshDays} days saying New of ${days}`);
  return { lines: [`  news tab: ${fresh} lines new (${freshDays} days), ${quiet} seen`], problems };
}

/** The columns that don't open under a date: each column's topmost line, whose cell must show its day's heading
 *  over it (from the owner, of a column starting mid-day: "cannot leave part of page without a date like that"). */
function columnsWithoutDate(): number {
  const tops = new Map<number, { top: number; cell: Element }>();
  for (const entry of document.querySelectorAll('#pause .wn-list .wn-entry')) {
    const box = boxOf(entry);
    if (box.width <= 0) continue;
    const column = Math.round(box.left / COLUMN_PX);
    const known = tops.get(column);
    if (!known || box.top < known.top) tops.set(column, { top: box.top, cell: entry.parentElement! });
  }
  const dated = (cell: Element): boolean => {
    const heading = cell.querySelector(':scope > .wn-day');
    return !!heading && boxOf(heading).height > 0;
  };
  return [...tops.values()].filter((column) => !dated(column.cell)).length;
}

/** How many columns the lines stand in, by their drawn left edges. */
const columnsOf = (lines: { box: DOMRect }[]): number =>
  new Set(lines.map((line) => Math.round(line.box.left / COLUMN_PX))).size;

/** The lines in the order a player reads them, down a column and on into the next to its right (by their drawn
 *  boxes, scrolled out of view or not), against the data's, newest first; and where the list is wide, how many
 *  columns it holds and that it sweeps across to them. */
function orderChecked(): Found {
  const problems: string[] = [];
  const drawn = [...document.querySelectorAll('#pause .wn-list .wn-entry')]
    .map((entry) => ({ text: entry.textContent ?? '', box: boxOf(entry) }));
  const read = [...drawn].sort((a, b) =>
    Math.abs(a.box.left - b.box.left) > COLUMN_PX ? a.box.left - b.box.left : a.box.top - b.box.top);
  const words = (line: string): string => line.slice(11).split(' ').slice(1).join(' ');
  const newestFirst = [...WHATS_NEW].reverse().map(words);
  const wrong = read.findIndex((line, index) => line.text !== newestFirst[index]);
  if (wrong >= 0) {
    problems.push(`pause, news: reads out of order at line ${wrong + 1}: "${read[wrong].text}" ` +
      `where "${newestFirst[wrong]}" belongs`);
  }
  const columns = columnsOf(read);
  const list = document.querySelector('#pause .wn-list');
  const more = list ? scrollMoreOf(list) : 0;
  // (side by side, each column fits the list's height: older lines lie to the right, none below, so the columns
  // seen together are the newest; main's ran on far below the view, the newest day beside one a week old)
  const view = list ? boxOf(list) : null;
  const below = view && columns > 1 ? read.filter((line) => line.box.bottom > view.bottom + ROUNDING_PX).length : 0;
  if (below) problems.push(`pause, news: ${below} lines below the view, its columns run on past its foot`);
  if (columns > 2 && more <= 0) problems.push(`pause, news: ${columns} columns, and no sweep across to the older`);
  const sweep = columns > 2 ? `, swept ${Math.round(more)} px across to the older` : '';
  const reads = wrong >= 0 ? `out of order from line ${wrong + 1}` : 'newest first';
  const fit = columns > 1 ? (below ? `, ${below} lines below the view` : ', each column within the view') : '';
  return { lines: [`  news tab: reads ${reads}, ${columns} column${columns > 1 ? 's' : ''}${fit}${sweep}`], problems };
}

/** A day's label as drawn. */
interface DateLabel { day: string; count: string; lit: boolean; shown: boolean; element: Element }

/** The pager's labels as drawn, whether it shows, and whether Newer is dimmed. */
function pagerNow(): { labels: DateLabel[]; newerOff: boolean; shown: boolean } {
  const pager = document.querySelector('#pause .wn-pager');
  const box = pager ? boxOf(pager) : null;
  return {
    labels: [...document.querySelectorAll('#pause .wn-date')].map((element) => ({
      day: element.querySelector('.wn-date-day')?.textContent ?? '',
      count: element.querySelector('.wn-date-count')?.textContent ?? '',
      lit: element.classList.contains('on'),
      shown: boxOf(element).width > 0,
      element,
    })),
    newerOff: !!document.querySelector('#pause .wn-newer.off'),
    shown: !!box && box.width > 0 && box.height > 0,
  };
}

/** `2026-12-18` as the pager writes a day ("Dec 18"). */
function shortDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Each day of the data, newest first, as its label should read it: its date and its count of changes. */
function daysOfData(): { day: string; date: string; count: string }[] {
  const counts = new Map<string, number>();
  for (const line of [...WHATS_NEW].reverse()) {
    const day = line.slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return [...counts].map(([day, lines]) => ({
    day,
    date: shortDay(day),
    count: lines === 1 ? '1 change' : `${lines} changes`,
  }));
}

/** The days with any line drawn within the list's view. */
function daysInView(): Set<string> {
  const list = boxOf(document.querySelector('#pause .wn-list')!);
  const days = new Set<string>();
  for (const entry of document.querySelectorAll('#pause .wn-list .wn-entry')) {
    const box = boxOf(entry);
    const inside = box.width > 0 && box.left >= list.left - ROUNDING_PX && box.right <= list.right + ROUNDING_PX;
    const day = entry.parentElement?.querySelector<HTMLElement>(':scope > .wn-day')?.dataset.day;
    if (inside && day) days.add(day);
  }
  return days;
}

/** Whether a day's first line (under its own heading, never one shown again) stands within the list's view. */
function dayStartInView(day: string): boolean {
  const list = boxOf(document.querySelector('#pause .wn-list')!);
  const heading = document.querySelector(`#pause .wn-list .wn-day:not(.again)[data-day="${day}"]`);
  const box = heading ? boxOf(heading) : null;
  return !!box && box.width > 0 && box.left >= list.left - ROUNDING_PX && box.right <= list.right + ROUNDING_PX;
}

/** The labels against the data's days, the lit ones against the days in view, and those shown inside the list's
 *  width. */
function labelsChecked(problems: string[]): string {
  const now = pagerNow();
  const days = daysOfData();
  if (now.labels.length !== days.length) {
    problems.push(`pause, news: ${now.labels.length} dates for ${days.length} days`);
  }
  days.forEach((day, index) => {
    const label = now.labels[index];
    if (label && (label.day !== day.date || label.count !== day.count)) {
      problems.push(`pause, news: ${day.date}'s date says ${label.day}, ${label.count}; it has ${day.count}`);
    }
  });
  const inView = daysInView();
  const litWrong = days.filter((day, index) => (now.labels[index]?.lit ?? false) !== inView.has(day.day));
  if (litWrong.length) problems.push(`pause, news: dates lit wrong: ${litWrong.map((day) => day.date).join(', ')}`);
  const unshownLit = now.labels.filter((label) => label.lit && !label.shown);
  if (unshownLit.length) problems.push(`pause, news: ${unshownLit.length} dates in view not shown on the pager`);
  const list = boxOf(document.querySelector('#pause .wn-list')!);
  const dates = boxOf(document.querySelector('#pause .wn-pages')!);
  if (dates.left < list.left - ROUNDING_PX || dates.right > list.right + ROUNDING_PX) {
    const wide = Math.round(dates.width);
    problems.push(`pause, news: the pager's dates ${wide} px wide, the list ${Math.round(list.width)}`);
  }
  const shown = now.labels.filter((label) => label.shown).length;
  const lit = now.labels.filter((label) => label.lit).map((label) => label.day);
  return `${now.labels.length} days, ${shown} shown, lit ${lit.join(', ')}`;
}

/** The place among the data's days of one that runs on into the view from before it, or -1. */
function dayRunningOn(): number {
  const inView = daysInView();
  return daysOfData().findIndex((day) => inView.has(day.day) && !dayStartInView(day.day));
}

/** Older clicked on until a day runs on into the view, as the days' lines may end with a view (three days' did on
 *  Dec 22, and the date clicked went unchecked); how many times. */
async function olderToRunningOn(lab: Lab, most: number, problems: string[]): Promise<number> {
  let turns = 0;
  while (dayRunningOn() < 0 && turns < MOST_TURNS) {
    if (!await clickShown(lab, '#pause .wn-older', 'Older', problems)) break;
    straysSaid('Older clicked on', await glideRead(lab, most), problems);
    turns++;
  }
  return turns;
}

/** The owner's case: a day running on from before the view, its label clicked, must bring its first line into view
 *  and stay lit ("why 17 scrolls to the end of 17 ?"). */
async function dayClicked(lab: Lab, problems: string[]): Promise<string> {
  const days = daysOfData();
  const index = dayRunningOn();
  if (index < 0) {
    problems.push('pause, news: no day runs on into the view after Older, so a date clicked was not checked');
    return 'no day ran on into the view';
  }
  const label = pagerNow().labels[index];
  const list = boxOf(document.querySelector('#pause .wn-list')!);
  const box = boxOf(label.element);
  if (!label.shown || box.left < list.left - ROUNDING_PX || box.right > list.right + ROUNDING_PX) {
    problems.push(`pause, news: ${days[index].date}'s date drawn off the list, at ${Math.round(box.left)} px`);
    return `${days[index].date}'s date not where it can be clicked`;
  }
  const most = pagerNow().labels.filter((each) => each.shown).length;
  label.element.setAttribute('data-lab-clicked', '');
  const clicked = await clickShown(lab, '#pause .wn-date[data-lab-clicked]', `${days[index].date}'s date`, problems);
  label.element.removeAttribute('data-lab-clicked');
  if (!clicked) return `${days[index].date}'s date not where it can be clicked`;
  const strays = await glideRead(lab, most, true);
  straysSaid(`${days[index].date} clicked`, strays, problems);
  const started = dayStartInView(days[index].day);
  const lit = pagerNow().labels[index]?.lit ?? false;
  if (!started) problems.push(`pause, news: ${days[index].date} clicked, its first line still out of view`);
  if (!lit) problems.push(`pause, news: ${days[index].date} clicked, its date not lit`);
  const glide = strays.length ? `${strays.length} frames drew stray dates` : 'no stray dates as it glided';
  return `${days[index].date} clicked: its first line ${started ? 'in view' : 'out of view'}, ${glide}`;
}

/** A date of the pager clicked and its glide read to its end. */
async function dateSwept(lab: Lab, label: DateLabel, problems: string[]): Promise<void> {
  const most = pagerNow().labels.filter((each) => each.shown).length;
  label.element.setAttribute('data-lab-clicked', '');
  await clickShown(lab, '#pause .wn-date[data-lab-clicked]', `${label.day}'s date`, problems);
  label.element.removeAttribute('data-lab-clicked');
  straysSaid(`${label.day} clicked, from views away`, await glideRead(lab, most), problems);
}

/** The last date the pager shows clicked, some views away, and the newest clicked back: every line the list passes
 *  drawn as it comes into view (each is painted only once it's near, `src/ui/kit/scrolledOut.ts`). */
async function farAndBack(lab: Lab, problems: string[]): Promise<string> {
  const list = document.querySelector('#pause .wn-list')!;
  const last = pagerNow().labels.filter((label) => label.shown).at(-1)!;
  await dateSwept(lab, last, problems);
  const swept = Math.round(scrolledBy(list));
  // (the newest date is hidden once the pager has moved on: the first shown clicked till the list is back)
  for (let turn = 0; turn < MOST_TURNS && scrolledBy(list) > ROUNDING_PX; turn++) {
    await dateSwept(lab, pagerNow().labels.find((label) => label.shown)!, problems);
  }
  const back = Math.round(scrolledBy(list));
  if (back > ROUNDING_PX) problems.push(`pause, news: the first date clicked again and again left it at ${back} px`);
  return `${last.day} clicked ${swept} px away, back to ${back} px`;
}

/** the dates hidden as the frame before was read */
let hiddenBefore = new Set<Element>();

/** The dates hidden now, before a glide's first frame is read. (Kept from the glide read before, with the list moved
 *  unread in between, a date hidden then and shown since was taken for one drawn a frame too long.) */
function readHiddenAfresh(): void {
  hiddenBefore = new Set(document.querySelectorAll('#pause .wn-date.none'));
}

/** What the pager draws wrong in a frame, or '': more dates than it showed at rest, a date past the list's sides, or
 *  one hidden a frame ago and drawn still (as the pager moves on to other dates, those it hides are drawn one frame
 *  more, in their places). */
function strayDates(most: number): string {
  const list = boxOf(document.querySelector('#pause .wn-list')!);
  const drawn = pagerNow().labels.filter((label) => label.shown);
  const outside = drawn.filter((label) => {
    const box = boxOf(label.element);
    return box.left < list.left - ROUNDING_PX || box.right > list.right + ROUNDING_PX;
  });
  const days = drawn.map((label) => label.day).join(', ');
  if (drawn.length > most) return `${drawn.length} dates where ${most} fit (${days})`;
  if (outside.length) return `${outside.map((label) => label.day).join(', ')} past the list's sides`;
  const hidden = drawn.filter((label) => label.element.classList.contains('none') && hiddenBefore.has(label.element));
  hiddenBefore = new Set(document.querySelectorAll('#pause .wn-date.none'));
  if (hidden.length) return `${hidden.map((label) => label.day).join(', ')} drawn while hidden`;
  const newer = boxOf(document.querySelector('#pause .wn-newer')!);
  const older = boxOf(document.querySelector('#pause .wn-older')!);
  const astray = drawn.filter((label) => {
    const box = boxOf(label.element);
    return box.left < newer.right - ROUNDING_PX || box.right > older.left + ROUNDING_PX;
  });
  if (astray.length) return `${astray.map((label) => label.day).join(', ')} past the arrows`;
  const overlapping = drawn.filter((label, index) => index > 0 &&
    boxOf(label.element).left < boxOf(drawn[index - 1].element).right - ROUNDING_PX);
  if (overlapping.length) return `${overlapping.map((label) => label.day).join(', ')} over the date before`;
  return '';
}

/** The wheel turned back and forth over the list, a notch every few frames, the pager read every frame of it and
 *  of its settling: what each frame drew wrong, and where the list came to rest (css px across). */
async function wheelFlicked(lab: Lab, list: Element, problems: string[], where: string): Promise<number> {
  const box = boxOf(list);
  const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const most = pagerNow().labels.filter((label) => label.shown).length;
  const strays: string[] = [];
  readHiddenAfresh();
  for (const [turn, way] of FLICKS.entries()) {
    await lab.wheel(at, way * WHEEL_NOTCH);
    for (let frame = 1; frame <= FLICK_FRAMES; frame++) {
      await lab.step(1);
      const stray = strayDates(most);
      if (stray) strays.push(`${stray} at notch ${turn + 1}`);
    }
  }
  strays.push(...await glideRead(lab, most));
  straysSaid(`the wheel turned back and forth ${where}`, strays, problems);
  gliding.push(await lab.screen(`news-flicked-${where.replace(/ /g, '-')}`, [], '#pause .wn-pager'));
  return scrolledBy(list);
}

/** A button of the pager clicked where it's drawn, or a problem where it's drawn off the window (a pager drawing
 *  more dates than fit pushes its arrows off it): whether it was clicked. */
async function clickShown(lab: Lab, selector: string, named: string, problems: string[]): Promise<boolean> {
  const button = document.querySelector(selector);
  const box = button ? boxOf(button) : null;
  if (!button || !box || box.width <= 0 || box.left < 0 || box.right > window.innerWidth) {
    problems.push(`pause, news: ${named} drawn off the window${box ? `, at ${Math.round(box.left)} px` : ''}`);
    return false;
  }
  try {
    await lab.clickOn(button);
  } catch (error) {
    // (`clickOn` steps the kit's frames first, and a pager rewritten meanwhile moves the button off the window)
    if (!String(error).includes('lies off the screen')) throw error;
    problems.push(`pause, news: ${named} drawn off the window as it was clicked`);
    return false;
  }
  return true;
}

/** A glide's stray dates as a problem: the first frame's in full, the rest counted. */
function straysSaid(glide: string, strays: string[], problems: string[]): void {
  if (!strays.length) return;
  const more = strays.length > 1 ? ` (and in ${strays.length - 1} more frames of its glide)` : '';
  problems.push(`pause, news: ${glide}, the pager drew ${strays[0]}${more}`);
}

/** The pager read every frame of a glide till it settles (as many dates as at rest, `most`, at most), and where
 *  `pictured`, pictured half way and at rest: what each frame drew wrong. */
async function glideRead(lab: Lab, most: number, pictured = false): Promise<string[]> {
  const strays: string[] = [];
  readHiddenAfresh();
  for (let frame = 1; frame <= SETTLE_FRAMES; frame++) {
    await lab.step(1);
    const stray = strayDates(most);
    if (stray) strays.push(`${stray} ${frame} frames in`);
    const blank = linesBlank();
    if (blank) strays.push(`${blank} of the list's lines blank ${frame} frames in`);
    if (pictured && frame === GLIDE_PICTURED_AT) {
      gliding.push(await lab.screen('news-day-gliding', [], '#pause .wn-pager'));
    }
  }
  if (pictured) gliding.push(await lab.screen('news-day-rest', [], '#pause .wn-pager'));
  return strays;
}

/** The pager's gaps as drawn: over it, from the deepest line the list shows to the dates; under it, from them to
 *  the top of the build's lines. */
function pagerGaps(): { over: number; under: number } {
  const list = boxOf(document.querySelector('#pause .wn-list')!);
  const shown = [...document.querySelectorAll('#pause .wn-list .wn-entry')]
    .map((entry) => boxOf(entry))
    .filter((box) => box.width > 0 && box.left >= list.left - ROUNDING_PX && box.right <= list.right + ROUNDING_PX);
  const deepest = Math.max(...shown.map((box) => box.bottom));
  const dates = boxOf(document.querySelector('#pause .wn-pages')!);
  const foot = boxOf(document.querySelector('#pause .pb-build')!);
  return { over: dates.top - deepest, under: foot.top - dates.bottom };
}

/** A page's gaps said, and a problem where they aren't about equal. */
function gapsSaid(page: number, problems: string[]): string {
  const gaps = pagerGaps();
  if (Math.abs(gaps.over - gaps.under) > GAPS_APART_PX) {
    problems.push(`pause, news: the pager ${Math.round(gaps.over)} px under page ${page}'s lines, ` +
      `${Math.round(gaps.under)} px over the foot`);
  }
  return `page ${page} ${Math.round(gaps.over)} px over it and ${Math.round(gaps.under)} under`;
}

/** The wheel turned a notch over the list, and the frames for its glide and the pager's settling run: where the
 *  list stands then (css px across). */
async function wheeled(lab: Lab, list: Element, notch: number, problems: string[]): Promise<number> {
  const box = boxOf(list);
  const most = pagerNow().labels.filter((label) => label.shown).length;
  await lab.wheel({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, notch);
  straysSaid(`a notch of the wheel (${notch})`, await glideRead(lab, most), problems);
  return scrolledBy(list);
}

/** Where the columns sweep across: the pager shown, a date and count a day as the data has them, the days in view
 *  lit, within the list's width, as far under the lines as over the foot; Older clicked where it's drawn sweeps the
 *  view (two columns, the list's width), a day running on into it clicked brings its first line into view, Newer
 *  goes back; a notch of the wheel, which leaves the list between columns, goes on to a whole column either way. */
async function pagerChecked(lab: Lab, columns: number): Promise<Found> {
  if (columns <= 2) return { lines: [], problems: [] };
  const problems: string[] = [];
  const first = pagerNow();
  if (!first.shown) return { lines: ['  news tab: no pager'], problems: ['pause, news: no pager under its columns'] };
  const read = labelsChecked(problems);
  if (!first.newerOff) problems.push('pause, news: Newer not dimmed as it opens');
  const list = document.querySelector('#pause .wn-list')!;
  const width = boxOf(list).width;
  const gaps = [gapsSaid(1, problems)];
  const most = pagerNow().labels.filter((label) => label.shown).length;
  if (await clickShown(lab, '#pause .wn-older', 'Older', problems)) {
    straysSaid('Older clicked', await glideRead(lab, most), problems);
  }
  const turned = scrolledBy(list);
  gaps.push(gapsSaid(2, problems));
  if (Math.abs(turned - width) > COLUMN_PX) {
    problems.push(`pause, news: Older swept ${Math.round(turned)} px, a view is ${Math.round(width)}`);
  }
  const afterOlder = labelsChecked(problems);
  const onward = await olderToRunningOn(lab, most, problems);
  const clicked = await dayClicked(lab, problems);
  for (let turn = 0; turn < onward + 2; turn++) {
    if (await clickShown(lab, '#pause .wn-newer', 'Newer', problems)) await lab.step(SETTLE_FRAMES);
  }
  const back = scrolledBy(list);
  if (back > COLUMN_PX) problems.push(`pause, news: Newer left the list ${Math.round(back)} px across`);
  const far = await farAndBack(lab, problems);
  const column = width / 2;
  const notched = await wheeled(lab, list, WHEEL_NOTCH, problems);
  const backward = await wheeled(lab, list, -WHEEL_NOTCH, problems);
  const flicked = await wheelFlicked(lab, list, problems, 'at the start');
  scrollTo(drawnFor(list)!, scrollRoom(drawnFor(list)!));
  await lab.step(SETTLE_FRAMES);
  await wheelFlicked(lab, list, problems, 'at the end');
  const offColumn = Math.abs(flicked / column - Math.round(flicked / column)) * column;
  if (offColumn > COLUMN_PX) {
    const off = Math.round(offColumn);
    problems.push(`pause, news: the wheel turned back and forth left the list ${off} px off a column`);
  }
  if (Math.abs(notched - column) > COLUMN_PX) {
    problems.push(`pause, news: a notch of the wheel left the list at ${Math.round(notched)} px, ` +
      `a column is ${Math.round(column)}`);
  }
  if (backward > COLUMN_PX) problems.push(`pause, news: a notch back left the list at ${Math.round(backward)} px`);
  return {
    lines: [
      `  news tab: pager ${read}`,
      `  news tab: Older swept ${Math.round(turned)} px, ${afterOlder}`,
      `  news tab: ${clicked}, Newer back to ${Math.round(back)} px`,
      `  news tab: ${far}`,
      `  news tab: a notch of the wheel settled at ${Math.round(notched)} px, one back at ${Math.round(backward)} px`,
      `  news tab: pager spaced ${gaps.join(', ')}`,
    ],
    problems,
  };
}

/** What the tab shows once open: its lines, its badge, what was kept as seen, its list within the cell. */
function newsChecked(): Found {
  const problems: string[] = [];
  const days = document.querySelectorAll('#pause .wn-list .wn-day:not(.again)').length;
  const entries = document.querySelectorAll('#pause .wn-list .wn-entry').length;
  if (entries !== WHATS_NEW.length) problems.push(`pause, news: ${entries} lines written of ${WHATS_NEW.length}`);
  if (!days) problems.push('pause, news: no day written');
  const badge = document.querySelector<HTMLElement>('#pause .wn-badge');
  if (badge && !badge.classList.contains('hidden'))
    problems.push(`pause, news: its badge stays (${badge.textContent})`);
  let kept = '';
  try { kept = localStorage.getItem(WHATS_NEW_SEEN_KEY) ?? ''; } catch { /* storage blocked */ }
  const seen = new Set(kept.split(','));
  const unseen = WHATS_NEW.filter((line) => !seen.has(line.slice(11).split(' ')[0])).length;
  if (unseen) problems.push(`pause, news: ${unseen} lines not kept as seen`);
  const cell = document.querySelector('#pause .pb-pages');
  const list = document.querySelector('#pause .wn-list');
  if (cell && list) {
    const at = boxOf(list), round = boxOf(cell);
    if (at.bottom > round.bottom + ROUNDING_PX || at.top < round.top - ROUNDING_PX) {
      problems.push('pause, news: its list reaches past the pages\' cell');
    }
  }
  return { lines: [`  news tab: ${days} days, ${entries} lines`], problems };
}

/** The canary's dates wiped as the pager writes them (it writes them again as the columns change). */
function wipeDates(): void {
  const pages = document.querySelector('#pause .wn-pages');
  if (!pages) return;
  const wipe = (): void => pages.querySelectorAll('.wn-date-day').forEach((day) => {
    if (day.textContent) day.textContent = '';
  });
  new MutationObserver(wipe).observe(pages, { childList: true, subtree: true, characterData: true });
  wipe();
}

const STATE: Steps = {
  order: 425,
  inRun: true,
  // (the menu's own canary left out: a row made too tall stands in a page laid over the cell)
  open: () => {
    plantWorkedOutLate();
    seenAllButNewest();
    openPause('controls', false);
    if (!asked.canary) return;
    for (const fresh of document.querySelectorAll('#pause .wn-list .fresh')) fresh.classList.remove('fresh');
    const list = document.querySelector('#pause .wn-list');
    const oldest = [...(list?.querySelectorAll(':scope > .wn-cell') ?? [])].pop();
    if (list && oldest) list.prepend(oldest);
    wipeDates();
    document.querySelectorAll('#pause .wn-day.again').forEach((heading) => heading.remove());
    COLUMNS_KEY.byDrawn = true;
    PAGER_LABELS.asBefore = true;
  },
  close: () => {
    COLUMNS_KEY.byDrawn = false;
    PAGER_LABELS.asBefore = false;
    NEWS_AHEAD.hiddenSkipped = false;
    NEWS_AHEAD.closedSkipped = false;
    closePause();
  },
  check: async (canary, lab: Lab) => {
    const ahead = await readyAhead(lab, 'controls');
    if (canary) document.querySelector('#pause .wn-badge')?.classList.remove('hidden');
    const shown = await pauseShown(lab, 'news');
    const news = newsChecked();
    const fresh = freshChecked();
    const order = orderChecked();
    const undated = columnsWithoutDate();
    const dated = undated === 0 ? 'every column opens under a date' : `${undated} columns without a date`;
    order.lines.push(`  news tab: ${dated}`);
    if (undated > 0) order.problems.push(`pause, news: ${undated} columns without a date over their first line`);
    const entryElements = [...document.querySelectorAll('#pause .wn-list .wn-entry')];
    const entries = entryElements.map((entry) => ({ box: boxOf(entry) }));
    const pager = await pagerChecked(lab, columnsOf(entries));
    // (last: its list written afresh takes the other canaries' plants out)
    const opened = await openedOnNews(lab, seenAllButNewest);
    const broken = await farBroken(lab);
    const fits = await columnsFit(lab, columnsWithoutDate);
    const found = [ahead, shown, news, fresh, order, pager, opened, broken, fits];
    return { lines: found.flatMap((one) => one.lines), problems: found.flatMap((one) => one.problems) };
  },
  canary: caught(NEWS_CANARY, FRESH_CANARY, ORDER_CANARY, PAGER_CANARY, HEADS_CANARY, STRAY_CANARY, AHEAD_CANARY,
    FOLLOWS_CANARY, OPENED_CANARY, HOLDS_CANARY, BROKEN_CANARY, FITS_CANARY),
  pictures: async () => {
    const taken = gliding;
    gliding = [];
    return taken;
  },
};
export default STATE;
