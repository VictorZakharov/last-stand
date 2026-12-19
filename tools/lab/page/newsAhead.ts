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
// first opens"); its canary works nothing out while it's closed.
import type { Lab } from './lab';
import type { Found } from './uiKit';
import { pauseTab, type PauseTab } from '../../../src/ui/menus';
import { asked } from './uiKit';
import { closePause, openPause } from './uiPause';
import { NEWS_AHEAD } from '../../../src/ui/whatsNewPager';
import { nodesFollowed } from '../../../src/ui/kit/kitCounts';

/** the problems its canaries must raise */
export const AHEAD_CANARY = { name: 'after it was opened', what: "What's new worked out only once its tab showed" };
export const FOLLOWS_CANARY = {
  name: 'nodes followed as its tab',
  what: "a class of the menu's own that no rule switches put on with the tab, the menu followed whole",
};
export const OPENED_CANARY = {
  name: 'after the menu opened on it',
  what: "What's new worked out only once the menu showed, closed on its tab",
};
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

/**
 * The menu closed on What's new, `rewrite` writing its list afresh, and opened again on it once it has stood closed
 * `BEHIND_FRAMES`: what of its own changed in the frames after, each a problem. The menu is left open on it.
 */
export async function openedOnNews(lab: Lab, rewrite: () => void): Promise<Found> {
  try {
    NEWS_AHEAD.closedSkipped = asked.canary;
    closePause();
    rewrite();
    await lab.step(BEHIND_FRAMES);
    const watch = watchChanges();
    openPause('news', false);
    await lab.step(AFTER_FRAMES);
    const { marks, written, shownOrHidden } = watch.stop();
    const said = `${marks} column marks, the dates written ${written} times, ${shownOrHidden} shown or hidden`;
    const line = `  news tab: the menu closed on it and opened again: ${said} after the menu opened on it`;
    const late = marks + written + shownOrHidden > 0;
    return { lines: [line], problems: late ? [`pause, news: ${said} after the menu opened on it`] : [] };
  } finally {
    NEWS_AHEAD.closedSkipped = false;
  }
}
