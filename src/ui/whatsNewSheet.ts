// The pause menu's What's new (#1053, `whatsNew.ts`) drawn by the engine: its tab's badge, a pill inside the tab
// after its words (from review: "Count badge will look better if its inside the button"; over the tab's corner it
// stood out past the tab's frame), the tabs as wide with it and without (each takes an equal share of the row); the
// page laid over the pages' cell (so its list never makes the box taller: the cell is as tall as the tallest of the
// other pages) with its list scrolling, by the wheel and a finger's drag alike, in two columns side by side where
// the window allows and stacked as one where it's narrow (from review: "Lets show whats new in 2 columns, if screen
// width allows"); each day's heading, and its lines. What the player saw on an earlier visit and what's new to them
// look apart (from the owner: "make style of whats new different depending on what the user saw vs actually new"):
// a seen line is quiet, dim words and a faded dot; a new one is lit, full-bright words on a warm band with a gold bar
// down its side, and its day's heading says New. Nothing moves between the two (the same box, padding and size), and
// nothing animates. Sizes are px of the lobby's scale.
import { SHORT, TOUCH, mediaQuery } from './controlsSheet';
import { accent, faded } from './diagFrame';
import { FRAME, HIGHLIGHT, INK, INK_DIM, alpha } from './kit/theme';
import type { Sheet } from './kit/sheet';

/** the pause menu's narrow window (`pauseSheet.ts`'s `NARROW`, asked here too: that module spreads this sheet) */
const NARROW = mediaQuery('(max-width: 720px)');
/** the badge's red */
const BADGE = '#c8321e';
/** a new line's band and the bar down its side */
const FRESH_BAND = alpha(HIGHLIGHT, 0.09);
const FRESH_BAR = 2;
/** a line's room on its left: its bar and a gap, the same seen or new so the lines stand in one column */
const LINE_INDENT = 8;

export const WHATS_NEW_SHEET: Sheet = [
  // (five tabs: wider than four's row, and closer where it's narrow, so Performance keeps its whole word)
  { at: '.pb-tabs', box: { width: 640 } },
  { at: '.pb-tabs .tab', when: NARROW, box: { padding: [8, 3] }, text: { spacing: 0 } },
  { at: '.tab[data-pause-tab="news"]', flex: true, box: { direction: 'row', alignItems: 'center', justify: 'center' } },
  { at: '.wn-badge', box: { margin: [0, 0, 0, 6], minWidth: 18, padding: [0, 5], shrink: 0 },
    look: { fill: BADGE, radius: 9 },
    text: { face: 'body', weight: 700, size: 11, line: 18 / 11, spacing: 0, color: '#fff', align: 'center' } },
  // the page over the cell, its list filling it and scrolling
  { at: '.pb-pages', box: { position: 'relative' } },
  { at: '.pb-page.pb-news', box: { position: 'absolute', inset: 0, margin: 0 } },
  { at: '.wn-list', flex: true, scrolls: true, box: () => ({ direction: NARROW() ? 'column' : 'row',
    alignItems: NARROW() ? 'stretch' : 'start', gap: NARROW() ? 0 : 28, grow: 1, basis: 0, shrink: 1, minHeight: 0, overflow: 'scroll',
    padding: [0, 6, 4, 0] }) },
  // (two columns side by side where the window allows, stacked as one where it's narrow)
  { at: '.wn-col', flex: true, box: () => ({ direction: 'column', grow: 1, basis: NARROW() ? 'auto' : 0, minWidth: 0,
    shrink: 0 }) },
  { at: '.wn-col:empty', box: { display: 'none' } },
  { at: '.wn-day', box: () => ({ margin: SHORT() ? [6, 0, 2, 0] : [10, 0, 4, 0], padding: [0, 0, 2, 0],
    border: [0, 0, 1, 0] }), look: { border: alpha(FRAME, 0.3) },
    text: () => ({ face: 'display', weight: 700, size: 14, color: faded(accent(), 0.6) }) },
  // (a day with a line new since the last look: its heading at full strength, saying New)
  { at: '.wn-day.fresh', text: () => ({ color: accent() }),
    after: { says: '   NEW', text: { face: 'body', weight: 700, size: 10, spacing: 1.2, color: HIGHLIGHT } } },
  { at: '.wn-day:first-child', box: { margin: [0, 0, 4, 0] } },
  // (stacked, the second column's first day keeps a day's room over it)
  { at: '.wn-col + .wn-col .wn-day:first-child', when: NARROW,
    box: () => ({ margin: SHORT() ? [6, 0, 2, 0] : [10, 0, 4, 0] }) },
  // (seen on an earlier visit: quiet, its words dim and its dot faded)
  { at: '.wn-entry', box: () => ({ padding: TOUCH() ? [3, 4, 3, LINE_INDENT] : [1, 4, 1, LINE_INDENT] }),
    text: () => ({ size: SHORT() ? 13 : 14, line: 1.35, color: INK_DIM }),
    before: { says: '•  ', text: { color: alpha(INK_DIM, 0.45) } } },
  // (new since the last look: lit, full-bright words on a warm band, a gold bar down its side, its dot gold)
  { at: '.wn-entry.fresh', look: { fill: FRESH_BAND, radius: 3 }, text: { color: INK },
    marks: [{ inset: [0, 'auto', 0, 0], bar: { width: FRESH_BAR, fill: HIGHLIGHT } }],
    before: { says: '•  ', text: { color: HIGHLIGHT } } },
  // (new lines one under another read as one band: a hairline between them)
  { at: '.wn-entry.fresh + .wn-entry.fresh', box: { margin: [1, 0, 0, 0] } },
];
