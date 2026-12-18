// The save slots screen drawn by the engine with the pause menu's binding and controls. The
// title in the logo's steel, the cloud's bar under it (`cloudSheet.ts`), and the three saves side by side, each its
// heroes' records, gear, skills, attributes, stash and starting waves. The screen is `saves.ts`'s markup, written and
// bound there as before. Its box is zoomed by the lobby's scale, by 0.8 of it on an upright tablet (`--z`): the
// tree is drawn at the panes' scale (`uiScales.panes`). The slots' glide as the cloud moves them is the page's Web
// Animations of its panes, read off them (`animated`). Not drawn: a pane's fade where its scroll cuts it, the
// backdrop's blur.
import { CONTROLS, SHORT, TOUCH } from './controlsSheet';
import { CLOUD_BAR } from './cloudSheet';
import { binding, BRASS_BUTTONS } from './coopArt';
import { ruleLine, spine, titleSprigs } from './pauseArt';
import { recordWell, seal } from './chronicleArt';
import { slotTrim } from './gearTrim';
import { slotFace } from './loadoutSheet';
import { watchShown } from './kitShown';
import { ACCENT, FRAME, FRAME_DARK, HIGHLIGHT, INK, alpha } from './kit/theme';
import { Panel, layer } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import type { TextStyle } from './overlay/paint';
import { columnOf, termsWidth, widthOf } from './savesGrid';
import { BODY } from './kit/sheetRules';
import { uiScales } from './scale';
import type { PanelStyle } from '../engine/ui';

const NOTE = '#c1ab8d';
const FIGURE = '#f3e1b0';
/** the screen's own layer: over the lobby, under the modals (its delete and cloud dialogs) and the tooltips */
const SCREEN_LAYER = 35;
/** the title's view box (900 by 120) */
const titleWidth = () => SHORT() ? 252 : 372;
const titleHeight = () => titleWidth() * 120 / 900;
const tight = () => innerWidth / uiScales.panes < 1200;
const finger = () => TOUCH() ? 40 / uiScales.panes : 0;

/** A falling ghost's box: where its pane stood (css px, its `data-at`), at the panes' scale, over the screen. */
function ghostBox(element: Element): PanelStyle {
  const [left, top, width, height] = ((element as HTMLElement).dataset.at ?? '').split(',').map(Number);
  const scale = uiScales.panes;
  return { position: 'absolute', inset: [top / scale, 'auto', 'auto', left / scale], width: width / scale,
    height: height / scale, grow: 0, basis: 'auto' };
}

/** A box `n` to a row of its parent's, square where `square`. */
function inColumns(n: () => number, gap: number, square = false) {
  return (_element: Element, round: Panel | null): PanelStyle => {
    const side = columnOf(round, n(), gap);
    return { width: side, height: square ? side : undefined, shrink: 0, grow: 0 };
  };
}

/** An element's colour from its inline `--name`, or `fallback`. */
const inline = (element: Element, name: string, fallback: string): string =>
  (element as HTMLElement).style?.getPropertyValue(name).trim() || fallback;

/** A hero's class colour (`--cc` on his card). */
const heroColour = (element: Element): string =>
  inline(element.closest('.sv-hero') ?? element, '--cc', ACCENT);

/** a hero's rows' terms (`.svh-rows dt`) */
const TERM: TextStyle & { spacing: number; upper: boolean } = { ...BODY, size: 11, spacing: 1.2, upper: true,
  color: NOTE };

/** The screen, its box and its top. */
const SCREEN: Sheet = [
  ...CONTROLS,
  ...BRASS_BUTTONS,
  { at: '#saves', flex: true, hits: true, box: () => ({ position: 'absolute', inset: 0, direction: 'row',
    justify: 'center', padding: SHORT() ? 4 : 14 }),
    look: { fill: 'rgba(3,2,2,.72)' },
    enters: { time: 0.25, opacity: 0 } },
  { ...binding, at: '.sv-box', flex: true, box: () => ({ direction: 'column', width: '100%', maxWidth: 1500,
    height: '100%', border: 2, gap: SHORT() ? 6 : 12, padding: SHORT() ? [8, 12] : [12, 18, 16, 18] }) },
  { at: '.sv-top', flex: true, box: { position: 'relative', direction: 'column', alignItems: 'center', gap: 4,
    shrink: 0 } },
  { at: '.sv-back', box: () => ({ position: 'absolute', inset: [2, 'auto', 'auto', 0],
    minHeight: finger(), padding: SHORT() ? [6, 16] : [10, 18] }) },
  { at: '.sv-title', flex: true, box: () => ({ position: 'relative', width: SHORT() ? 336 : 496,
    height: SHORT() ? 36 : 54, margin: [0, 0, Math.max(0, finger() + 2 - (SHORT() ? 36 : 54)), 0], shrink: 0 }),
    paint: (_, w, h) => titleSprigs(w, h, SHORT() ? 119 : 180) },
  { at: '.sv-title svg', box: () => ({ position: 'absolute', inset: ['50%', 'auto', 'auto', '50%'],
    margin: [-titleHeight() / 2, 0, 0, -titleWidth() / 2] }), picture: () => [titleWidth(), titleHeight()] },
  { at: '.sv-title .logo-glow', look: { opacity: 0.28 } },
  { at: '.sv-top .pb-rule', box: { width: 520, maxWidth: '80%', height: 9, margin: [-2, 0, 0, 0] },
    paint: ruleLine },
  { at: '.sv-top .pb-rule i', box: { display: 'none' } },
  { at: '.sv-intro', box: { margin: [2, 0, 0, 0], maxWidth: 760 },
    text: { size: 16, color: NOTE, align: 'center' } },
  { at: '.sv-top .pb-rule, .sv-intro', when: SHORT, box: { display: 'none' } },
];

/** The three panes, each a save's head, its heroes and its foot. */
const PANES: Sheet = [
  { at: '.sv-panes', flex: true, box: () => ({ direction: 'row', grow: 1, minHeight: 0, gap: tight() ? 8 : 14,
    alignItems: 'stretch' }) },
  { at: '.sv-pane', flex: true, box: { position: 'relative', direction: 'column', grow: 1, basis: 0, minWidth: 0,
    minHeight: 0, border: 1 }, look: { fill: ['#25190f', '#0d0905'], radial: { y: 0, stop: .48 },
      border: FRAME_DARK, radius: 7 }, animated: true },
  { at: '.sv-pane.current', look: { fill: ['#53300f', '#120c06'], border: '#dea050',
    shadow: { blur: 12, color: '#bd72132e' } } },
  // (a pane pushed out of the slots, falling away where it stood: `ghostOf` in saves.ts)
  { at: '.sv-pane.sv-ghost', box: ghostBox },
  { at: '.sv-head', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: 12, shrink: 0,
    padding: SHORT() ? [8, 12, 6, 12] : [14, 16, 8, 16] }) },
  { at: '.sv-head:has(.sv-cloud-info)', box: { alignItems: 'start', wrap: true, gap: [12, 6] } },
  {
    at: '.sv-gem',
    flex: true,
    box: () => {
      const side = SHORT() ? 38 : 48;
      return { width: side, height: side, shrink: 0, alignItems: 'center', justify: 'center' };
    },
    paint: seal,
    text: () => ({ face: 'display', weight: 900, size: SHORT() ? 16 : 19, color: FIGURE,
      shadows: [{ x: 0, y: 0, blur: 8, color: 'rgba(240,190,90,.5)' }] }),
  },
  { at: '.sv-name', flex: true, box: { direction: 'column' },
    text: () => ({ face: 'display', weight: 700, size: SHORT() ? 20 : 24, line: 1.15, color: INK }) },
  { at: '.sv-status', text: { face: 'body', weight: 400, size: 15, line: undefined, color: NOTE } },
  { at: '.current .sv-status', text: { color: HIGHLIGHT } },
  { at: '.sv-totals', box: () => ({ padding: SHORT() ? [0, 12, 6, 12] : [0, 16, 10, 16] }),
    text: { size: 14, color: NOTE } },
  { at: '.sv-body', flex: true, scrolls: true, box: () => ({ direction: 'column', grow: 1, minHeight: 0, gap: 10,
    padding: tight() ? [6, 7] : [10, 12], border: [1, 0, 0, 0], overflow: 'scroll' }),
  look: { border: alpha(FRAME, 0.3) } },
  { at: '.sv-foot', flex: true, box: () => ({ direction: 'row', gap: 10, shrink: 0, border: [1, 0, 0, 0],
    padding: SHORT() ? [8, 10] : [12, 14, 14, 14] }), look: { border: alpha(FRAME, 0.3) } },
  { at: '.sv-foot .btn', box: () => ({ padding: tight() ? [7, 12] : [10, 18], minHeight: finger(), minWidth: finger() }) },
  { at: '.sv-foot .sv-play', box: { grow: 1 } },
  { at: '.sv-del', flex: true, box: { direction: 'row', alignItems: 'center', gap: 7 } },
  { at: '.sv-del svg', picture: [19, 19] },
  { at: '.sv-del span', when: tight, box: { display: 'none' } },
  // an empty slot
  { at: '.sv-empty', flex: true, box: { direction: 'column', grow: 1, alignItems: 'center', justify: 'center',
    gap: 8, padding: 10, shrink: 0 }, text: { align: 'center' } },
  { at: '.sv-empty > svg', picture: () => SHORT() ? [64, 64] : [92, 92] },
  { at: '.sv-empty p', box: { margin: 0, maxWidth: 320 }, text: { size: 17, line: 1.4, color: INK } },
  { at: '.sv-empty .sv-note', text: { size: 15, color: NOTE } },
];

/** A save's hero: his name, records, gear, skills, attributes and rows. */
const HEROES: Sheet = [
  {
    at: '.sv-hero',
    flex: true,
    box: () => ({ position: 'relative', direction: 'column', gap: 8, padding: tight() ? [8, 9] : [10, 13],
      border: 1, shrink: 0 }),
    look: { fill: ['#21170f', '#100b07'], border: alpha(FRAME, 0.4), radius: 4 },
    // Keep the class accent clear of the rounded corners.
    marks: [{ inset: [6, 'auto', 6, -1], bar: { width: 2, fill: heroColour } }],
  },
  { at: '.svh-top', flex: true, box: { direction: 'row', alignItems: 'end', justify: 'between', gap: 8 } },
  { at: '.svh-name', text: (element) => ({ face: 'display', weight: 700, size: 21, color: heroColour(element),
    shadows: [{ x: 0, y: 0, blur: 10, color: alpha(heroColour(element), 0.35) }] }) },
  { at: '.svh-when', text: { size: 13, color: NOTE, whole: true } },
  { at: '.svh-recs', flex: true, box: { direction: 'row', wrap: true }, paint: recordWell },
  {
    at: '.svh-recs div',
    flex: true,
    box: (element, round) => ({ direction: 'column', alignItems: 'center', gap: 1, padding: [6, 2],
      ...inColumns(() => (tight() ? 2 : 4), 0)(element, round) }),
    text: { size: 10, spacing: 1, upper: true, color: NOTE, align: 'center' },
  },
  { at: '.svh-recs div + div', marks: element =>
    tight() && element.matches(':nth-child(odd)') ? [] : [{ ...spine, inset: [3, 'auto', 3, -4] }] },
  { at: '.svh-recs b', text: { face: 'display', weight: 700, size: 18, line: 1.15, spacing: 0, upper: false,
    whole: true, color: FIGURE } },
  { at: '.svh-gear, .svh-skills', flex: true, box: { direction: 'row', wrap: true, gap: 5 } },
  {
    at: '.svh-item',
    flex: true,
    box: (element, round) => ({ padding: 3, border: 1, alignItems: 'center', justify: 'center',
      ...inColumns(() => 7, 5, true)(element, round) }),
    paint: slotTrim,
  },
  { at: '.svh-item .item-icon', picture: (_element, round) => {
    const side = Math.max(1, widthOf(round) - 8);
    return [side, side];
  } },
  // (a placeholder's faintness is its own opacity, which its picture takes from the page's style: `svgArt`)
  {
    at: '.svh-skills .slot',
    flex: true,
    box: (element, round) => ({ border: 1, overflow: 'hidden', alignItems: 'center', justify: 'center',
      ...inColumns(() => 7, 5, true)(element, round) }),
    look: { border: '#000000', radius: 3 },
    ring: alpha(FRAME, 0.7),
    paint: slotFace,
  },
  { at: '.svh-skills .slot :is(.icon, .cd, .cdt)', box: { display: 'none' } },
  { at: '.svh-skills .slot .key', box: { position: 'absolute', inset: ['auto', 2, 0, 'auto'] },
    text: { size: 9, weight: 700, color: '#ffffff', shadows: [{ x: 0, y: 0, blur: 3, color: '#000000' }] } },
  { at: '.svh-cap', box: { margin: [-3, 0, 0, 0] }, text: { size: 13, color: NOTE } },
  { at: '.svh-cap b', text: { weight: 500, color: INK } },
  { at: '.svh-attrs', flex: true, box: { direction: 'row', wrap: true, gap: [14, 2] }, text: { size: 13 } },
  { at: '.svh-attrs div', flex: true, box: (element, round) => ({ direction: 'row', justify: 'between', gap: 6,
    ...inColumns(() => (tight() ? 1 : 2), 14)(element, round) }), text: { color: NOTE, whole: true } },
  { at: '.svh-attrs span', box: { minWidth: 0, overflow: 'hidden' } },
  { at: '.svh-attrs b', text: { weight: 500, color: INK } },
  // the rows: each term beside what it is, the terms' column as wide as the widest
  { at: '.svh-rows', flex: true, box: { direction: 'row', wrap: true, gap: [12, 4], margin: 0 },
    text: { size: 14, line: 1.35 } },
  { at: '.svh-rows dt', box: (element) => ({ width: termsWidth(element.parentElement, TERM), shrink: 0,
    padding: [2, 0, 0, 0] }), text: { size: 11, spacing: 1.2, upper: true, color: ACCENT } },
  { at: '.svh-rows dd', box: (element, round) => ({ margin: 0, shrink: 0,
    width: Math.max(0, widthOf(round) - termsWidth(element.parentElement, TERM) - 12 - 0.01) }) },
  { at: '.svh-rows .nw', text: { whole: true } },
  { at: '.svh-rows .svh-stash', flex: true, box: { direction: 'row', wrap: true, gap: [10, 0] } },
  { at: '.svh-rows .chip', text: (element) => ({ size: 13, color: (element as HTMLElement).style.color || INK }) },
  // a hero not played in this slot
  { at: '.sv-hero.unplayed', box: { direction: 'row', alignItems: 'end', justify: 'between' },
    look: { opacity: 0.72 } },
  { at: '.sv-hero.unplayed .svh-name', text: { size: 18 } },
];

const SHEET: Sheet = [...SCREEN, ...CLOUD_BAR, ...PANES, ...HEROES];

let tree: SheetTree | null = null;

/** The save slots screen drawn by the engine from now on, its page element out of sight. */
export function drawSaves(): void {
  if (tree) return;
  const page = document.getElementById('saves');
  if (!page) return;
  page.classList.toggle('kit-mirror', true);
  watchShown(page);
  const room = new Panel(layer(SCREEN_LAYER), { position: 'absolute', inset: 0 }, {}, 'panes');
  tree = new SheetTree(page, SHEET, 'panes', room);
}
