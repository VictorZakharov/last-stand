// `lab ui --states pauseNews`: What's new made ready behind the menu's other tabs (#1557, from play: "loading whats
// new take like 1-2sec, should be instant, full screen, no delays"). The menu is shown on another tab long enough for
// its hidden pages to be built, then the What's new tab is chosen, and nothing of its own may change in the frames
// after: no line's column mark (`.top`, `whatsNewColumns.ts`), no date of the pager written or shown or hidden
// (`whatsNewPager.ts`). Worked out only once the tab showed, its dates went from all 14 to the 10 that fit and its
// columns' dates came in some 230 ms after the click in the installed Chrome (`npm run stalls -- --scenario news`);
// the lab's clock makes no time of it, so it counts the changes. Its canary works nothing out while the tab is
// hidden (`NEWS_AHEAD.hiddenSkipped`), as before, planted as the menu opens (`plantWorkedOutLate`): planted at the
// check, the frames the state's set-up steps first had worked it all out already, and it went unseen.
// The tab's choice is weighed too, by the nodes the menu's sheet follows in its first frames: the menu's own class
// changed with it (`news`, a switch) and the menu was followed whole, some 1,800 nodes over three frames and 34 ms
// of the click's frame in the installed Chrome (the two pages switched now, some 310); its canary puts a class no
// rule switches on the menu as the tab is chosen. And the menu closed on What's new and opened again straight onto
// it, its list written afresh meanwhile, must open as it will be drawn (`openedOnNews`: a closed menu was left
// unlaid out, and its columns moved and its pager came after the first frames, from the owner: "layout shift when it
// first opens"); its canary works nothing out while it's closed. The newest build is asked for afresh as it opens
// (`ANSWER_KEPT`), as it is once the last answer is half a minute old: its line's longer words stood two lines tall for
// a frame, the list 15 px shorter for it, and its columns were marked twice. Read only within that half minute, the
// check passed alone and failed after seven other screens. And closed or open, its list holds
// slots of the labels' atlas for its lines within a view of its own alone (`farHeld`): its every line held one, 45% of
// the atlas once it had 230, and the words of a dialog over the closed menu went blank (`lab decor`); its canary looks
// into the lists seen that scroll down alone, as before (`SCROLLED_OUT.seenAlone`). Its last line, far out of view and
// so unpainted, is given a narrower column and must break its words for it (`farBroken`): the
// columns are worked out from every line's height, painted or not.
import type { Lab } from './lab';
import type { Found } from './uiKit';
import { plantLayout } from './kitPlant';
import { pauseTab, type PauseTab } from '../../../src/ui/menus';
import { asked } from './uiKit';
import { closePause, openPause } from './uiPause';
import { NEWS_AHEAD } from '../../../src/ui/whatsNewPager';
import * as buildStatus from '../../../src/ui/buildStatus';
import { nodesFollowed } from '../../../src/ui/kit/kitCounts';
import { drawnFor } from '../../../src/ui/kit/press';
import * as scrolledOut from '../../../src/ui/kit/scrolledOut';

/** the problems its canaries must raise */
export const AHEAD_CANARY = { name: 'after it was opened', what: "What's new worked out only once its tab showed" };
/** Fault that makes a tab change invalidate the entire menu. */
export const FOLLOWS_CANARY = {
  name: 'nodes followed as its tab',
  what: "a class of the menu's own that no rule switches put on with the tab, the menu followed whole",
};
/** Fault that defers news layout until the menu opens on that tab. */
export const OPENED_CANARY = {
  name: 'after the menu opened on it',
  what: "What's new worked out only once the menu showed, closed on its tab",
};
/** Fault that keeps distant news entries painted. */
export const HOLDS_CANARY = {
  name: 'lines held far out of its view',
  what: "every line of What's new kept painted, however far out of its view",
};
/** Fault that retains line breaks from an earlier width. */
export const BROKEN_CANARY = {
  name: 'broken for another width',
  what: "What's new's far lines left as they were first broken",
};
/** how much narrower the last line's column is made, and the frames for the kit to lay it out and break it again */
const NARROWER = 0.6;
const BREAK_FRAMES = 4;
/** frames after the tab is chosen whose nodes followed are counted (the click's own, and the two after it), against
 *  as many with the tab at rest: some follow every frame (the settings' rows, the new days' headings) */
const FOLLOW_FRAMES = 3;
/** the most nodes the menu's sheet may follow in them over those at rest: the two pages whose `off` changed (each
 *  followed whole, its class part of every key under it), the tabs and the pager are some 310, the menu whole 1,800 */
const FOLLOWED_MOST = 500;
/** the canary's class on the menu: no rule reads it, so no switch is it */
const UNSWITCHED = 'lab-unswitched';
/** frames the menu stands on another tab first: its hidden pages built in steps, laid out, their words painted */
const BEHIND_FRAMES = 120;
/** frames read after the tab is chosen */
const AFTER_FRAMES = 30;
/** how much of a line (px) in the list's view is seen */
const IN_VIEW_PX = 2;
/** how far past the list's view a line may be and hold its slot, in views: the most a turn of the pager goes */
const VIEW_PAST = 1.05;

/** What changed of What's new's own after its tab was chosen: column marks, and the pager's dates. */
interface Changes { marks: number; written: number; shownOrHidden: number }

/** A class written to what it was (`classList.toggle` to the state it had writes nothing, but `className` may). */
const unchanged = (record: MutationRecord): boolean =>
  record.type === 'attributes' && record.oldValue === (record.target as Element).className;

/** `changes` counted on by `records`. */
function countOn(changes: Changes, records: MutationRecord[]): void {
  for (const record of records) {
    const target = record.target as Element;
    if (record.type === 'childList') {
      if (target.classList.contains('wn-pages')) changes.written++;
    } else if (unchanged(record)) {
      continue;
    } else if (target.classList.contains('wn-cell')) {
      changes.marks++;
    } else if (target.classList.contains('wn-date')) {
      changes.shownOrHidden++;
    }
  }
}

/** Counts What's new's changes from now on, till `stop`. The lab's steps never yield, so the records are taken at
 *  the stop: the observer's own callback never ran (and with the records dropped, its canary went unseen). */
function watchChanges(): { stop: () => Changes } {
  const changes: Changes = { marks: 0, written: 0, shownOrHidden: 0 };
  const observer = new MutationObserver((records) => countOn(changes, records));
  const page = document.querySelector('#pause .pb-news');
  if (page) {
    observer.observe(page, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true,
    });
  }
  return {
    stop: () => {
      countOn(changes, observer.takeRecords());
      observer.disconnect();
      return changes;
    },
  };
}

/** What the columns are worked out from, as laid out now: the list's box, its lines' heights together, whether any of
 *  its words waits to be painted, and how many lines start a column. */
function listAsLaid(): string {
  const list = document.querySelector('#pause .pb-news .wn-list');
  const panel = list && drawnFor(list);
  const box = panel?.rect();
  if (!list || !panel || !box) return 'not laid out';
  const cells = [...list.querySelectorAll(':scope > .wn-cell')];
  const heights = cells.reduce((sum, cell) => sum + (drawnFor(cell)?.rect()?.h ?? 0), 0);
  const tops = cells.filter((cell) => cell.classList.contains('top')).length;
  const waiting = panel.waitsPaint ? ', words waiting' : '';
  return `${box.w.toFixed(1)}x${box.h.toFixed(1)}, lines ${heights.toFixed(1)} px, ${tops} marked${waiting}`;
}

/** The canary's plant, as the menu opens on another tab (`--canary` alone): nothing worked out while What's new is
 *  hidden; `readyAhead` takes it out. */
export function plantWorkedOutLate(): void {
  NEWS_AHEAD.hiddenSkipped = asked.canary;
}

/**
 * The menu shown on `behind` for `BEHIND_FRAMES`, then What's new chosen: what of its own changed in the frames
 * after, each a problem. The tab is left chosen, and the canary's plant taken out.
 */
export async function readyAhead(lab: Lab, behind: PauseTab): Promise<Found> {
  const menu = document.getElementById('pause');
  try {
    pauseTab(behind);
    await lab.step(BEHIND_FRAMES);
    const watch = watchChanges();
    const before = nodesFollowed();
    pauseTab('news');
    if (asked.canary) menu?.classList.add(UNSWITCHED);
    await lab.step(FOLLOW_FRAMES);
    const followed = nodesFollowed() - before;
    await lab.step(AFTER_FRAMES - FOLLOW_FRAMES);
    const { marks, written, shownOrHidden } = watch.stop();
    const resting = nodesFollowed();
    await lab.step(FOLLOW_FRAMES);
    const atRest = nodesFollowed() - resting;
    const more = followed - atRest;
    const said = `${marks} column marks, the dates written ${written} times, ${shownOrHidden} shown or hidden`;
    const lines = [`  news tab: chosen after ${behind}: ${said} after it was opened`,
      `  news tab: ${more} more nodes followed as its tab was chosen than at rest (${followed} against ${atRest}, `
      + `${FOLLOWED_MOST} more at most)`];
    const problems: string[] = [];
    if (marks + written + shownOrHidden > 0) problems.push(`pause, news: ${said} after it was opened`);
    if (more > FOLLOWED_MOST) {
      const most = `${FOLLOWED_MOST} at most`;
      problems.push(`pause, news: ${more} more nodes followed as its tab was chosen than at rest, ${most}`);
    }
    return { lines, problems };
  } finally {
    NEWS_AHEAD.hiddenSkipped = false;
    menu?.classList.remove(UNSWITCHED);
  }
}

/** The menu opened on What's new, the newest build asked for afresh. */
function openAsking(): void {
  // (a commit without it asks as it does)
  const kept = 'ANSWER_KEPT' in buildStatus ? buildStatus.ANSWER_KEPT : { ms: 0 };
  const before = kept.ms;
  kept.ms = 0;
  try {
    openPause('news', false);
  } finally {
    kept.ms = before;
  }
}

/** What's new's cells whose texts hold a slot of the labels' atlas, and those of them more than a view of the list
 *  from it, as laid out now. */
function cellsHeld(): { held: number; far: number; cells: number } {
  const list = document.querySelector('#pause .pb-news .wn-list');
  const view = list && drawnFor(list)?.rect();
  const cells = [...document.querySelectorAll('#pause .pb-news .wn-list > .wn-cell')];
  if (!view) return { held: 0, far: 0, cells: cells.length };
  const boxes = cells.filter((cell) => (drawnFor(cell)?.heldTexts ?? 0) > 0).map((cell) => drawnFor(cell)!.rect());
  const far = boxes.filter((box) => box && (
    box.x > view.x + view.w * (1 + VIEW_PAST) || box.x + box.w < view.x - view.w * VIEW_PAST
    || box.y > view.y + view.h * (1 + VIEW_PAST) || box.y + box.h < view.y - view.h * VIEW_PAST));
  return { held: boxes.length, far: far.length, cells: cells.length };
}

/** How many of What's new's lines stand in the list's view with nothing painted, as drawn now. */
export function linesBlank(): number {
  const list = document.querySelector('#pause .pb-news .wn-list');
  const view = list && drawnFor(list)?.rect();
  if (!view) return 0;
  const entries = [...document.querySelectorAll('#pause .pb-news .wn-list .wn-entry')];
  return entries.filter((entry) => {
    const panel = drawnFor(entry);
    const box = panel?.rect();
    if (!panel || !box || panel.heldTexts > 0) return false;
    const across = Math.min(box.x + box.w, view.x + view.w) - Math.max(box.x, view.x);
    const down = Math.min(box.y + box.h, view.y + view.h) - Math.max(box.y, view.y);
    return across > IN_VIEW_PX && down > IN_VIEW_PX;
  }).length;
}

/** The cells held while the menu was `closed` and once it's open: some, and none far out of the list's view. */
function farHeld(closed: ReturnType<typeof cellsHeld>): Found {
  const open = cellsHeld();
  const lines = [`  news tab: lines painted: ${closed.held} of ${closed.cells} while closed, ${open.held} open`];
  const problems: string[] = [];
  if (closed.far) problems.push(`pause, news: ${closed.far} lines held far out of its view while it was closed`);
  if (open.far) problems.push(`pause, news: ${open.far} lines held far out of its view while it was open`);
  if (!open.held) problems.push('pause, news: no line of it painted while it was open');
  return { lines, problems };
}

/** The list's last line, far out of view, given a narrower column: its words broken for it, painted or not. */
export async function farBroken(lab: Lab): Promise<Found> {
  const entry = [...document.querySelectorAll<HTMLElement>('#pause .pb-news .wn-list .wn-entry')].pop();
  const panel = entry && drawnFor(entry);
  if (!entry || !panel) return { lines: [], problems: ["pause, news: What's new has no last line"] };
  if ('SCROLLED_OUT' in scrolledOut) scrolledOut.SCROLLED_OUT.unwrapped = asked.canary;
  const wide = panel.rect()?.w ?? 0;
  const unplant = await plantLayout(lab, entry, { width: wide * NARROWER });
  try {
    await lab.step(BREAK_FRAMES);
    const now = panel.rect()?.w ?? 0;
    const painted = panel.heldTexts > 0;
    const said = `its last line ${wide.toFixed(0)} px wide made ${now.toFixed(0)}`;
    const lines = [`  news tab: ${said}, ${painted ? 'painted' : 'unpainted'}`];
    const problems: string[] = [];
    if (painted || now > wide * (NARROWER + 1) / 2) problems.push(`pause, news: ${said} read nothing`);
    if (panel.staleWraps > 0) problems.push(`pause, news: ${said}, its words broken for another width`);
    return { lines, problems };
  } finally {
    if ('SCROLLED_OUT' in scrolledOut) scrolledOut.SCROLLED_OUT.unwrapped = false;
    await unplant();
  }
}

/**
 * The menu closed on What's new, `rewrite` writing its list afresh, and opened again on it once it has stood closed
 * `BEHIND_FRAMES`: what of its own changed in the frames after, each a problem. The menu is left open on it.
 */
export async function openedOnNews(lab: Lab, rewrite: () => void): Promise<Found> {
  try {
    NEWS_AHEAD.closedSkipped = asked.canary;
    if ('SCROLLED_OUT' in scrolledOut) scrolledOut.SCROLLED_OUT.seenAlone = asked.canary;
    closePause();
    rewrite();
    await lab.step(BEHIND_FRAMES);
    const closed = listAsLaid();
    const heldClosed = cellsHeld();
    const watch = watchChanges();
    openAsking();
    await lab.step(AFTER_FRAMES);
    const { marks, written, shownOrHidden } = watch.stop();
    const said = `${marks} column marks, the dates written ${written} times, ${shownOrHidden} shown or hidden`;
    const line = `  news tab: the menu closed on it and opened again: ${said} after the menu opened on it`;
    const late = marks + written + shownOrHidden > 0;
    const holds = farHeld(heldClosed);
    const moved = late
      ? [`pause, news: ${said} after the menu opened on it (its list closed: ${closed}; open: ${listAsLaid()})`]
      : [];
    return { lines: [line, ...holds.lines], problems: [...moved, ...holds.problems] };
  } finally {
    NEWS_AHEAD.closedSkipped = false;
    if ('SCROLLED_OUT' in scrolledOut) scrolledOut.SCROLLED_OUT.seenAlone = false;
  }
}
