// What's new (#1053): the pause menu's What's new tab, a line a player-visible change, newest first under its day
// (`data/whatsNew.ts`), and a badge with how many came since the player last opened it, on the tab and on the touch
// pause button (`touchPanels.ts`). What was seen is the PR numbers of the lines shown when the tab was last opened,
// kept in localStorage: read once at boot and written once a visit, as the tab is opened; the count is a number kept
// here, never storage read per frame. The list is written at boot, each line new since the last look marked
// (`.fresh`) for the rest of the visit, so the menu lays it out unseen behind its other tabs and the tab shows whole
// as it's opened: written as the tab first opened, its 170 lines were laid out, measured and painted after the click,
// and the pager came 0.8 s after it in the installed Chrome (from play: "loading whats new take like 1-2sec, should
// be instant").
import { WHATS_NEW } from '../data/whatsNew';
import { initWhatsNewPager } from './whatsNewPager';

/** the PR numbers of the lines seen, comma separated */
export const WHATS_NEW_SEEN_KEY = 'last-stand.whats-new-seen';

interface Entry { day: string; id: string; text: string }

/** Each line of the data as its day, its PR's number and its words. */
const entries = (): Entry[] => WHATS_NEW.map((line) => {
  const day = line.slice(0, 10);
  const rest = line.slice(11);
  const gap = rest.indexOf(' ');
  return { day, id: rest.slice(0, gap), text: rest.slice(gap + 1) };
});

/** the PR numbers seen as the visit began (read once) */
let seenAtBoot: Set<string> | null = null;
/** how many lines the player hasn't seen yet: what the badges show */
let unseen = 0;

/** The PR numbers seen, as storage held them at boot. */
function seen(): Set<string> {
  if (seenAtBoot) return seenAtBoot;
  let kept = '';
  try { kept = localStorage.getItem(WHATS_NEW_SEEN_KEY) ?? ''; } catch { /* storage blocked: nothing seen */ }
  seenAtBoot = new Set(kept.split(',').filter(Boolean));
  return seenAtBoot;
}

/** How many lines of What's new the player hasn't seen: the badges' number (0: no badge). */
export const whatsNewUnseen = (): number => unseen;

/** A badge's words for `count`. */
export const badgeWords = (count: number): string => (count > 99 ? '99+' : String(count));

/** The tab's badge shown with the count, or hidden with none. */
function showBadge(): void {
  const badge = document.querySelector<HTMLElement>('#pause .wn-badge');
  if (!badge) return;
  badge.textContent = badgeWords(unseen);
  badge.classList.toggle('hidden', unseen === 0);
  badge.setAttribute('aria-label', `${unseen} new`);
}

const DAY_FMT = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

/** `2026-12-11` as the player's own way of writing a day (a local date: parsed as UTC it was a day early west of it). */
function dayWords(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return DAY_FMT.format(new Date(y, m - 1, d));
}

const escape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The list written: the newest day first, each day's lines under it, the ones new since the last look marked. A
 *  run of cells (`.wn-cell`, a line each, a day's first holding its heading too, so a heading never stands alone at
 *  a column's foot; every other its day's heading again, shown where it starts a column, `whatsNewColumns.ts`) that
 *  the sheet flows down a column and on into the next, two to the list's width, the older
 *  further right, swept across; stacked as one column where it's narrow (`whatsNewSheet.ts`; from the owner, of two
 *  columns split at half the rows, which showed the newest day beside one a week old: "this makes no sense", "maybe
 *  2 col, sweep right to see older ?"). */
function writeList(): void {
  const list = document.querySelector<HTMLElement>('#pause .wn-list');
  if (!list) return;
  const was = seen();
  const byDay = new Map<string, Entry[]>();
  for (const entry of [...entries()].reverse()) {
    if (!byDay.has(entry.day)) byDay.set(entry.day, []);
    byDay.get(entry.day)!.push(entry);
  }
  let html = '';
  let row = 0;
  for (const [day, lines] of byDay) {
    // (a day with any line new since the last look is marked too: its heading lit and saying New)
    const fresh = lines.some((line) => !was.has(line.id));
    const dayEscaped = escape(dayWords(day));
    lines.forEach((line, index) => {
      const again = index === 0 ? '' : ' again';
      const marked = `wn-day${fresh ? ' fresh' : ''}${again}`;
      const heading = `<div class="${marked}" data-day="${day}">${dayEscaped}</div>`;
      const marks = `${was.has(line.id) ? '' : ' fresh'}${row % 2 === 0 ? ' odd' : ''}` +
        `${index === lines.length - 1 ? ' last' : ''}`;
      const cell = index === lines.length - 1 ? 'wn-cell end' : 'wn-cell';
      html += `<div class="${cell}">${heading}<div class="wn-entry${marks}">${escape(line.text)}</div></div>`;
      row++;
    });
  }
  // (the last column's spare room taken by a filler, so its lines stand together: `.wn-fill`)
  list.innerHTML = html + '<div class="wn-fill"></div>';
}

/** The tab opened: every line now seen, the badges gone (the list written at boot). */
export function seeWhatsNew(): void {
  if (unseen === 0) return;
  unseen = 0;
  showBadge();
  try {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, entries().map((entry) => entry.id).join(','));
  } catch { /* storage blocked: seen for this visit alone */ }
}

/** Read what was seen, write the list and show the badge: at boot, and again by the lab after it sets what was
 *  seen. */
export function initWhatsNew(): void {
  initWhatsNewPager();
  seenAtBoot = null;
  const was = seen();
  unseen = entries().filter((entry) => !was.has(entry.id)).length;
  writeList();
  showBadge();
}
