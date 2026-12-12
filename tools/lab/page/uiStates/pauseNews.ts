// `lab ui`'s `pauseNews` state (`../uiKit.ts` `Steps`): the pause menu's What's new tab (#1053, src/ui/whatsNew.ts)
// as it opens: the menu within the window as on every tab, its list written (a heading a day, a line each of the
// data's), laid inside the pages' cell (its page over the cell, never making the box taller), the tab's badge gone
// and every line kept as seen. It opens as a player back after a few changes would: every line seen but the newest
// `NEW_LINES`, so its picture shows both looks, the lines seen on an earlier visit quiet and the new ones lit, their
// days saying New (`whatsNewSheet.ts`), and its check counts each. `--canary` leaves the badge shown once the tab is
// open and marks no line new, each of which must be found.
import type { Lab } from '../lab';
import { boxOf } from '../lab';
import { closePause, openPause, pauseShown } from '../uiPause';
import { asked, caught, type Found, type Steps } from '../uiKit';
import { WHATS_NEW } from '../../../../src/data/whatsNew';
import { WHATS_NEW_SEEN_KEY, initWhatsNew } from '../../../../src/ui/whatsNew';

/** the problems the canary must raise */
const NEWS_CANARY = { name: 'badge stays', what: 'the tab\'s badge left shown once it was opened' };
const FRESH_CANARY = { name: 'lines new', what: 'no line marked new, the new ones drawn as seen' };
/** how many of the newest lines the player hasn't seen yet: the rest were seen on an earlier visit */
const NEW_LINES = 4;
/** how far (css px) the list may reach past the pages' cell: rounding */
const ROUNDING_PX = 1;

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
  const freshDays = document.querySelectorAll('#pause .wn-list .wn-day.fresh').length;
  const days = new Set(WHATS_NEW.slice(-NEW_LINES).map((line) => line.slice(0, 10))).size;
  if (fresh !== NEW_LINES) problems.push(`pause, news: ${fresh} lines new of ${NEW_LINES} not seen`);
  if (quiet !== WHATS_NEW.length - NEW_LINES) {
    problems.push(`pause, news: ${quiet} lines seen of ${WHATS_NEW.length - NEW_LINES}`);
  }
  if (freshDays !== days) problems.push(`pause, news: ${freshDays} days saying New of ${days}`);
  return { lines: [`  news tab: ${fresh} lines new (${freshDays} days), ${quiet} seen`], problems };
}

/** What the tab shows once open: its lines, its badge, what was kept as seen, its list within the cell. */
function newsChecked(): Found {
  const problems: string[] = [];
  const days = document.querySelectorAll('#pause .wn-list .wn-day').length;
  const entries = document.querySelectorAll('#pause .wn-list .wn-entry').length;
  if (entries !== WHATS_NEW.length) problems.push(`pause, news: ${entries} lines written of ${WHATS_NEW.length}`);
  if (!days) problems.push('pause, news: no day written');
  const badge = document.querySelector<HTMLElement>('#pause .wn-badge');
  if (badge && !badge.classList.contains('hidden')) problems.push(`pause, news: its badge stays (${badge.textContent})`);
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

const STATE: Steps = {
  order: 425,
  inRun: true,
  // (the menu's own canary left out: a row made too tall stands in a page laid over the cell)
  open: () => {
    seenAllButNewest();
    openPause('news', false);
    if (!asked.canary) return;
    document.querySelector('#pause .wn-badge')?.classList.remove('hidden');
    for (const fresh of document.querySelectorAll('#pause .wn-list .fresh')) fresh.classList.remove('fresh');
  },
  close: closePause,
  check: async (_canary, lab: Lab) => {
    const shown = await pauseShown(lab, 'news');
    const news = newsChecked();
    const fresh = freshChecked();
    return {
      lines: [...shown.lines, ...news.lines, ...fresh.lines],
      problems: [...shown.problems, ...news.problems, ...fresh.problems],
    };
  },
  canary: caught(NEWS_CANARY, FRESH_CANARY),
};
export default STATE;
