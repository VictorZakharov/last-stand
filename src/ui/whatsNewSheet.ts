// The pause menu's What's new (#1053, `whatsNew.ts`) drawn by the engine: its tab's badge, a pill inside the tab
// after its words (from review: "Count badge will look better if its inside the button"; over the tab's corner it
// stood out past the tab's frame), the tabs as wide with it and without (each takes an equal share of the row); the
// page laid over the pages' cell (so its list never makes the box taller: the cell is as tall as the tallest of the
// other pages) with its list scrolling, by the wheel and a finger's drag alike: where the window allows, its lines
// flow down a column and on into the next, two to the list's width, swept across to the older (from review: "Lets
// show whats new in 2 columns, if screen width allows"; from the owner, of two columns split at half the rows: "this
// makes no sense", "maybe 2 col, sweep right to see older ?"), and down one column where it's narrow; each day's
// heading, and its lines. What the player saw on an earlier visit and what's new to them
// look apart (from the owner: "make style of whats new different depending on what the user saw vs actually new"):
// each heading carries the date and a seal. A fine thread joins the inset stones
// down its left side. New entries light both the stone and the line beside it.
import { SHORT, TOUCH, mediaQuery } from './controlsSheet';
import { cut, metal } from './bookArt';
import { HIGHLIGHT } from './kit/theme';
import { FITS } from './whatsNewColumns';
import type { Painted, Sheet } from './kit/sheet';
import type { Mark } from './kit/sheetRules';

/** the pause menu's narrow window (`pauseSheet.ts`'s `NARROW`, asked here too: that module spreads this sheet) */
const NARROW = mediaQuery('(max-width: 720px)');
/** the window wide enough for two columns */
export const WIDE = (): boolean => !NARROW();
/** the gutter after each column (css px): a cell's own right padding, so two cells fill the list's width exactly */
const GUTTER = 19;
/** the gaps beside the pager's arrows and between its dates (px of the reference layout): `whatsNewPager.ts` reads them
 *  to know how many dates fit */
export const PAGER_GAP = (): number => (SHORT() ? 6 : 12);
export const DATES_GAP = (): number => (SHORT() ? 2 : 4);
/** the room after a day's last line (css px), before the next day's heading */
const DAY_GAP = 15;
/** the badge's red */
const BADGE = '#952d17';
// The quill is engraved into the seal. Keep it a constant size as the
// date and its translated month name wrap on a narrow display.
function dateBand(el: Element, w: number, h: number): Painted {
  const fresh = el.classList.contains('fresh');
  return { key: 'journal-day-' + fresh, shared: true, paint(c) {
    c.save();
    const wash = c.createLinearGradient(0, 0, w, 0);
    wash.addColorStop(0, fresh ? '#784017' : '#422818');
    wash.addColorStop(.46, fresh ? '#44220c' : '#291b11');
    wash.addColorStop(1, '#180e0600');
    c.fillStyle = wash;
    c.fill(cut(w, h, 1, 7));
    const edge = c.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, '#785029');
    edge.addColorStop(.26, fresh ? '#ffdf86' : '#cfa266');
    edge.addColorStop(1, 'transparent');
    c.fillStyle = edge;
    c.fillRect(8, 1, w - 9, .75);
    c.fillRect(8, h - 2, w - 9, 1);
    c.translate(18, h / 2);
    const face = c.createRadialGradient(-3, -5, 1, 0, 0, 13);
    face.addColorStop(0, fresh ? '#cb5821' : '#784423');
    face.addColorStop(.78, fresh ? '#641908' : '#23150c');
    face.addColorStop(1, '#100704');
    c.fillStyle = face;
    c.strokeStyle = '#d29c55';
    c.beginPath();
    c.arc(0, 0, 12, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = metal(c, 16, 17);
    c.fill(new Path2D('M-6 8L-3 3Q-4 -5 7 -8L6 -3L3 -1L6 -2Q4 3 -2 4L-5 8ZM-2 2L4 -5L-1 3Z'), 'evenodd');
    c.restore();
  } };
}

/** A gem's picture, lit or quiet: a line's stone down its thread. */
function gem(fresh: boolean): Mark['picture'] {
  return { key: 'journal-gem-' + fresh, shared: true, size: [15, 15], paint(c) {
    c.save();
    c.translate(7.5, 7.5);
    if (fresh) { c.shadowColor = '#ffa019'; c.shadowBlur = 5; }
    c.fillStyle = fresh ? '#ffad31' : '#301d0e';
    c.strokeStyle = fresh ? '#fff3ab' : '#ab7d45';
    c.fill(new Path2D('M0 -4L3 0L0 4L-3 0Z'));
    c.stroke(new Path2D('M0 -4L3 0L0 4L-3 0Z'));
    c.restore();
  } };
}

function thread(el: Element): Mark[] {
  const fresh = el.classList.contains('fresh');
  const end = el.classList.contains('last');
  return [
    { inset: [0, 'auto', end ? 'auto' : 0, 17],
      bar: { width: 1, height: end ? 15 : undefined, fill: fresh ? '#b07131' : '#55371e' } },
    { inset: [7, 'auto', 'auto', 10], bar: { width: 15, height: 15, fill: 'transparent' }, picture: gem(fresh) },
  ];
}


export const WHATS_NEW_SHEET: Sheet = [
  // (five tabs: wider than four's row, and closer where it's narrow, so Performance keeps its whole word)
  { at: '.pb-tabs .tab', when: NARROW, box: { padding: [8, 3] }, text: { spacing: 0 } },
  { at: '.tab[data-pause-tab="news"]', flex: true, box: { direction: 'row', alignItems: 'center', justify: 'center' } },
  { at: '.wn-badge', box: { margin: [0, 0, 0, 6], minWidth: 18, padding: [0, 4], border: 1, shrink: 0 },
    look: { fill: ['#ea5530', BADGE], border: '#f5b668', radius: 10 },
    text: { face: 'body', weight: 700, size: 11, line: 16 / 11, spacing: 0, color: '#fff', align: 'center' } },
  // the page over the cell, its list filling it and scrolling
  { at: '.pb-pages', box: { position: 'relative' } },
  { at: '.pb-page.pb-news', box: { position: 'absolute', inset: 0, margin: 0 } },
  // (its lines down a column and on into the next where it's wide, the list as tall as the page so they wrap: one
  // column where it's narrow)
  // (each column filled to the list's foot, its spare room shared between its lines, so the pager stands as far
  // under every page's lines as over the foot: from the owner, "equal spacing at top and bottom, rather than 1 big
  // spacing at the bottom"; the last column's room is the filler's, `.wn-fill`)
  { at: '.wn-list', flex: true, box: () => ({ direction: 'column', wrap: WIDE(), alignItems: 'stretch',
    alignContent: 'start', justify: WIDE() ? 'between' : 'start', grow: 1, basis: 0, shrink: 1, minHeight: 0,
    minWidth: 0, overflow: 'hidden', padding: [0, 0, 4, 0] }) },
  { at: '.wn-fill', box: () => ({ width: WIDE() ? '50%' : '100%', grow: 1, basis: 0, shrink: 0, minHeight: 0 }) },
  // This list covers every page. While hidden it must not intercept wheel or touch scrolls. (Hidden, its columns
  // still stand side by side as shown, cut off past its width, so their dates and the pager are worked out before
  // the tab is opened: `whatsNewPager.ts`)
  // (the menu's own class `news` while it's the tab, a switch: read off the page's `.off`, the class was one every
  // element under a page is keyed by, and choosing a tab followed the 500 under What's new again, #1557)
  { at: '.wn-list', under: 'news', when: NARROW, scrolls: true },
  { at: '.wn-list', under: 'news', when: WIDE, scrolls: 'across' },
  { at: '.wn-cell', flex: true, box: () => ({ direction: 'column', width: WIDE() ? '50%' : '100%', shrink: 0,
    padding: [0, WIDE() ? GUTTER : 6, 0, 0] }) },
  // (the first of a column, a little down from its top, so the engine starts a column there: `FITS`)
  { at: '.wn-cell.top', box: { margin: [FITS.gap, 0, 0, 0] } },
  { at: '.wn-cell.end', box: () => ({ padding: [0, WIDE() ? GUTTER : 6, SHORT() ? 9 : DAY_GAP, 0] }) },
  { at: '.wn-day', box: { padding: [7, 7, 7, 40], minHeight: 35 },
    paint: dateBand, text: { face: 'display', weight: 700, size: 15, line: 1.3, color: '#efca8a', spacing: .3 } },
  // (a day's heading again over a line that starts a column, `whatsNewColumns.ts`; hidden over the rest)
  { at: '.wn-cell:not(.top) > .wn-day.again', box: { display: 'none' } },
  { at: '.wn-day.fresh', text: { color: '#ffe4a5' },
    after: { says: '    ◆ NEW', text: { face: 'body', weight: 700, size: 11, spacing: 1.1, color: HIGHLIGHT } } },
  { at: '.wn-entry', box: () => ({ padding: [TOUCH() ? 6 : 5, 5, 5, 33] }),
    marks: thread, text: () => ({ size: SHORT() ? 13 : 14, line: 1.38, color: '#d8c9b2' }) },
  { at: '.wn-entry.odd', look: { fill: '#9d704410' } },
  // the pager under the list (`whatsNewPager.ts`): an arrow at each end and between them a day's date over its
  // count of changes, the days in view lit; as far under the lines as over the foot; a finger's height on touch
  { at: '.wn-pager', flex: true, box: () => ({ direction: 'row', alignItems: 'center', justify: 'center',
    gap: PAGER_GAP(), shrink: 0, padding: SHORT() ? [5, 0, 5, 0] : [9, 0, 2, 0] }) },
  { at: '.wn-pager.none', box: { display: 'none' } },
  { at: '.wn-pager', when: NARROW, box: { display: 'none' } },
  { at: '.wn-turn', box: () => ({ padding: TOUCH() ? [6, 14] : [2, 10] }),
    text: { face: 'body', weight: 700, size: 24, line: 1.1, color: '#ffe4a5' },
    hover: { text: { color: '#fff3d0' } } },
  { at: '.wn-turn.off', text: { color: '#7a5f41' }, hover: { text: { color: '#7a5f41' } } },
  { at: '.wn-pages', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: DATES_GAP() }) },
  { at: '.wn-date.none', box: { display: 'none' } },
  { at: '.wn-date', flex: true, box: () => ({ direction: 'column', alignItems: 'center',
    padding: TOUCH() ? [6, 7] : [3, 7], border: 1 }),
    look: { fill: 'transparent', border: 'transparent', radius: 4 },
    hover: { look: { fill: '#ffad3110', border: '#ab7d4566' } } },
  { at: '.wn-date.on', look: { fill: '#ffad3118', border: '#d79b4a99', radius: 4 },
    hover: { look: { fill: '#ffad3118', border: '#d79b4a99' } } },
  { at: '.wn-date-day', text: { face: 'body', weight: 700, size: 13, line: 1.2, spacing: .3, color: '#a88a62' } },
  { at: '.wn-date-count', text: { face: 'body', weight: 600, size: 10.5, line: 1.2, spacing: .4, color: '#7a6247' } },
  { at: '.wn-date.on .wn-date-day', text: { color: '#ffe4a5' } },
  { at: '.wn-date.on .wn-date-count', text: { color: '#d8b98a' } },
  { at: '.wn-entry.fresh', look: { fill: ['#41230d99', '#2d190a99'] }, text: { color: '#fff1d1', weight: 600 } },
];
