// `lab ui`'s `pauseNews` state (`../uiKit.ts` `Steps`): the pause menu's What's new tab (#1053, src/ui/whatsNew.ts)
// as it opens: the menu within the window as on every tab, its list written (a heading a day, a line each of the
// data's), laid inside the pages' cell (its page over the cell, never making the box taller), the tab's badge gone
// and every line kept as seen. `--canary` leaves the badge shown once the tab is open, which must be found.
import type { Lab } from '../lab';
import { boxOf } from '../lab';
import { closePause, openPause, pauseShown } from '../uiPause';
import { asked, caught, type Found, type Steps } from '../uiKit';
import { WHATS_NEW } from '../../../../src/data/whatsNew';
import { WHATS_NEW_SEEN_KEY } from '../../../../src/ui/whatsNew';

/** the problem the canary must raise */
const NEWS_CANARY = { name: 'badge stays', what: 'the tab\'s badge left shown once it was opened' };
/** how far (css px) the list may reach past the pages' cell: rounding */
const ROUNDING_PX = 1;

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
    openPause('news', false);
    if (asked.canary) document.querySelector('#pause .wn-badge')?.classList.remove('hidden');
  },
  close: closePause,
  check: async (_canary, lab: Lab) => {
    const shown = await pauseShown(lab, 'news');
    const news = newsChecked();
    return { lines: [...shown.lines, ...news.lines], problems: [...shown.problems, ...news.problems] };
  },
  canary: caught(NEWS_CANARY),
};
export default STATE;
