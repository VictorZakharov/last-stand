// What's new (#1053): the pause menu's What's new tab, a line a player-visible change, newest first under its day
// (`data/whatsNew.ts`), and a badge with how many came since the player last opened it, on the tab and on the touch
// pause button (`touchPanels.ts`). What was seen is the PR numbers of the lines shown when the tab was last opened,
// kept in localStorage: read once at boot and written once a visit, as the tab is opened; the count is a number kept
// here, never storage read per frame. The list is written the first time the tab is opened, each line new since the
// last look marked (`.fresh`) for the rest of the visit.
import { WHATS_NEW } from '../data/whatsNew';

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
/** whether the list has been written (the first time the tab is opened) */
let written = false;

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

/** `2026-12-11` as the player's own way of writing a day (a local date: parsed as UTC it was a day early west of it). */
function dayWords(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

const escape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The list written: the newest day first, each day's lines under it, the ones new since the last look marked, in
 *  two columns (`.wn-col`, from review: "Lets show whats new in 2 columns, if screen width allows"): the days in
 *  order down the first and on down the second, each day kept whole, split where the first holds about half the rows
 *  (a heading a row). Where the window is narrow the sheet stacks the two, so they read as one column
 *  (`whatsNewSheet.ts`). */
function writeList(): void {
  const list = document.querySelector<HTMLElement>('#pause .wn-list');
  if (!list) return;
  const was = seen();
  const byDay = new Map<string, Entry[]>();
  for (const entry of [...entries()].reverse()) {
    if (!byDay.has(entry.day)) byDay.set(entry.day, []);
    byDay.get(entry.day)!.push(entry);
  }
  const days = [...byDay].map(([day, lines]) => {
    // (a day with any line new since the last look is marked too: its heading lit and saying New)
    const fresh = lines.some((line) => !was.has(line.id));
    let html = `<div class="wn-day${fresh ? ' fresh' : ''}">${escape(dayWords(day))}</div>`;
    for (const line of lines) {
      html += `<div class="wn-entry${was.has(line.id) ? '' : ' fresh'}">${escape(line.text)}</div>`;
    }
    return { html, rows: lines.length + 1 };
  });
  const half = days.reduce((sum, day) => sum + day.rows, 0) / 2;
  const columns = ['', ''];
  let filled = 0;
  let second = false;
  for (const day of days) {
    // (the rest go in the second column from the day that would take the first past half the rows by more than half
    // of its own: so the days keep their order, and the first column is never empty)
    if (columns[0] && filled + day.rows / 2 > half) second = true;
    if (!second) filled += day.rows;
    columns[second ? 1 : 0] += day.html;
  }
  list.innerHTML = columns.map((column) => `<div class="wn-col">${column}</div>`).join('');
  written = true;
}

/** The tab opened: its list written if it isn't yet, every line now seen, the badges gone. */
export function seeWhatsNew(): void {
  if (!written) writeList();
  if (unseen === 0) return;
  unseen = 0;
  showBadge();
  try {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, entries().map((entry) => entry.id).join(','));
  } catch { /* storage blocked: seen for this visit alone */ }
}

/** Read what was seen and show the badge: at boot, and again by the lab after it sets what was seen (the list
 *  written afresh the next time the tab shows). */
export function initWhatsNew(): void {
  seenAtBoot = null;
  written = false;
  const was = seen();
  unseen = entries().filter((entry) => !was.has(entry.id)).length;
  showBadge();
}
