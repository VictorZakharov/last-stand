// The study's parts over the world while a study runs (#964), drawn by the engine (ui/kit's sheet), rule for rule
// from `_study.scss`: the tracker at the screen's top (`trackPlace.ts` places it), "Insight learnt" against the
// screen's right edge (`learnt.ts` places and times it) and the leave prompt at its foot. `studySheet.ts` draws
// each as a tree of its own beside the menu. Sizes are px of the lobby's scale.
import { TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { FRAME, INK, INK_DIM, alpha } from '../../kit/theme';
import { safeInsets } from '../../kit/safeArea';
import { runsOnTheClock } from '../../kit/sheetDirty';
import type { Sheet } from '../../kit/sheet';
import { POPUP_LOOK, popupBindingLeft } from '../../popupLook';
import { bevel, bindingMarks } from '../../pauseArt';
import { uiScales } from '../../scale';
import { learntLeft, learntTop } from './learnt';
import { trackPlaced } from './trackPlace';
import { studyPartShare } from '../../../game/study';

export const GOLD = '#ffe7b0';
/** `lab insights --canary`'s plant: the tracker's bar one part whatever the books (`barParts` in `study.ts`) */
export const studyBarPlant = { whole: false };

/** Which of the bar's parts a part's fill is in (its book, from 0). */
function partOf(fill: Element): number {
  const part = fill.parentElement;
  return part?.parentElement ? Array.prototype.indexOf.call(part.parentElement.children, part) : 0;
}
/** css px as px of the lobby's scale. */
export const fromCss = (css: number): number => css / uiScales.ui;

/** A picture made on the page's canvas inside `element`, drawn over its box once made (`.waiting` till then). */
export function pictureOf(element: Element, w: number, h: number, key: string): ReturnType<NonNullable<Sheet[number]['paint']>> {
  const canvas = element.querySelector<HTMLCanvasElement>('canvas');
  if (!canvas?.width || element.classList.contains('waiting')) return null;
  // (the card's foe told apart by its name beside it: a new foe's picture is painted again)
  const said = element.parentElement?.textContent?.slice(0, 40) ?? '';
  return { key: `${key} ${w}x${h} ${said}`, paint: (c) => c.drawImage(canvas, 0, 0, w, h) };
}

/** The tracker at the screen's top: the foe and the book on one line, Read, Interrupt or Finish reading and Stop, the study's bar,
 *  the fact under them in two lines' room. */
export const TRACK: Sheet = [
  {
    at: '#study-track',
    hits: true,
    box: () => {
      const placed = trackPlaced();
      const wide = placed ? fromCss(placed.width) : Math.min(560, fromCss(innerWidth * 0.92));
      const left = placed ? fromCss(placed.left) : (fromCss(innerWidth) - wide) / 2;
      const top = placed ? fromCss(placed.top) : fromCss(safeInsets().top) + 10;
      return { position: 'absolute', inset: [top, 'auto', 'auto', left], width: wide, padding: [6, 12], border: 1 };
    },
    look: POPUP_LOOK, marks: bindingMarks,
    text: { color: GOLD, align: 'start' },
  },
  { at: '#study-track.hidden', box: { display: 'none' } },
  { at: '.st-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10 } },
  { at: '.st-title', box: { grow: 1, basis: 0, minWidth: 0, overflow: 'hidden' },
    text: { face: 'display', weight: 700, size: 15, whole: true } },
  { at: '.st-book', box: { shrink: 0 }, text: { size: 13, color: INK_DIM, whole: true } },
  { at: '.st-stop, .st-act', flex: true, box: () => ({ direction: 'row', alignItems: 'center', justify: 'center',
    shrink: 0, gap: 6, height: TOUCH() ? Math.max(fromCss(36), 24) : 24, padding: [0, 10], border: 1 }),
  paint: bevel, look: { fill: ['#302013', '#130b05'], border: '#130b05', radius: 5 },
  text: { face: 'display', weight: 700, size: 12, color: GOLD, whole: true } },
  { at: '.st-act', look: { fill: 'rgba(70,48,20,.95)', border: '#e2c07e', radius: 3 } },
  { at: '.st-act.hidden', box: { display: 'none' } },
  { at: '.st-act .k', box: { minWidth: 16, padding: [0, 3], border: 1 }, look: { border: FRAME, radius: 2 },
    text: () => ({ size: 11, color: accent(), align: 'center', whole: true }) },
  { at: '.st-act .k', when: TOUCH, box: { display: 'none' } },
  // (how far through the study he is: a part a book, `study.ts`' `barParts`, each filled as that book is read;
  // from play, one bar for the whole study: "break down the line of progress into parts, equal to how many parts
  // there are")
  { at: '.st-time', flex: true, box: { direction: 'row', gap: 4, height: 4, margin: [6, 0, 0, 0] } },
  { at: '.st-time b', box: { position: 'relative', grow: 1, basis: 0, height: 4 },
    look: { fill: 'rgba(255,255,255,.1)', radius: 2 } },
  { at: '.st-time b i', box: (element) => {
    runsOnTheClock();
    return { position: 'absolute', inset: [0, 'auto', 0, 0], width: `${studyPartShare(partOf(element)) * 100}%` };
  }, look: { fill: GOLD, radius: 2 } },
  // (room kept for three lines: a book's passage is as long as its reading time reads, some 25 to 38 words)
  { at: '.st-fact', box: { margin: [4, 0, 0, 0], minHeight: 14 * 1.3 * 3 },
    text: { size: 14, line: 1.3, italic: true, color: INK } },
  { at: '#study-track:not(.reading) .st-fact', text: { size: 14, line: 1.3, italic: false, color: '#ffd166' } },
];

/** "Insight learnt" against the screen's right edge, slid down into its place and faded, its time along its foot. */
export const LEARNT: Sheet = [
  { at: '#study-learnt', hits: true, ease: 0.6, look: { opacity: 1 },
    box: () => ({ position: 'absolute', inset: [fromCss(learntTop()), 0, 'auto', 'auto'] }) },
  { at: '#study-learnt.hidden', box: { display: 'none' } },
  { at: '#study-learnt.in', enters: { time: 0.35, opacity: 0, shift: [0, -30] } },
  { at: '#study-learnt.leaving', shut: true, look: { opacity: 0 } },
  {
    at: '.sl-box',
    flex: true,
    box: () => ({ position: 'relative', direction: 'row', alignItems: 'center', gap: Math.max(12, fromCss(8)),
      maxWidth: fromCss(innerWidth * 0.94), border: [1, 0, 1, 1], overflow: 'hidden',
      padding: [Math.max(10, fromCss(7)), Math.max(16, fromCss(10)), Math.max(12, fromCss(9)),
        Math.max(16, fromCss(10))] }),
    look: { ...POPUP_LOOK, radius: [12, 0, 0, 12] },
    marks: popupBindingLeft,
    text: { align: 'start' },
  },
  { at: '.sl-pic', box: () => ({ width: Math.max(72, fromCss(52)), height: Math.max(72, fromCss(52)), border: 1,
    shrink: 0 }),
  look: { fill: 'rgba(0,0,0,.35)', border: alpha(FRAME, 0.6), radius: 3 },
  paint: (element, w, h) => pictureOf(element, w, h, 'study learnt') },
  { at: '.sl-pic > *', box: { display: 'none' } },
  { at: '.sl-text', flex: true, box: () => ({ direction: 'column', gap: Math.max(2, fromCss(1)), minWidth: 0 }) },
  { at: '.sl-head', text: () => ({ face: 'display', weight: 700, size: Math.max(12, fromCss(11)), spacing: 1.5,
    upper: true, color: accent(), whole: true }) },
  { at: '.sl-foe', box: { overflow: 'hidden' }, text: () => ({ face: 'display', weight: 700,
    size: Math.max(20, fromCss(15)), color: GOLD, whole: true }) },
  { at: '.sl-terms', text: () => ({ size: Math.max(14, fromCss(12)), color: INK }) },
  { at: '.sl-state', text: () => ({ size: Math.max(13, fromCss(11)), color: '#8fd18a' }) },
  { at: '.sl-state.off', text: { color: INK_DIM } },
  { at: '.sl-time', box: { position: 'absolute', inset: ['auto', 0, 5, 16], height: 2 },
    look: { fill: 'rgba(255,255,255,.08)' } },
  { at: '.sl-time i', box: () => {
    runsOnTheClock();
    return { position: 'absolute', inset: [0, 'auto', 0, 0], width: `${learntLeft() * 100}%` };
  }, look: () => ({ fill: accent() }) },
];

/** The leave prompt at the screen's foot, where the drink's buttons stand. */
export const LEAVE: Sheet = [
  {
    at: '#study-leave',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', alignItems: 'center', justify: 'center', gap: 8, width: 240,
      height: TOUCH() ? Math.max(fromCss(44), 40) : 40, border: 1,
      margin: [0, 0, fromCss(safeInsets().bottom) + 120, 0] }),
    paint: bevel, look: { fill: ['#382312', '#130b05'], border: '#130b05', radius: 6,
      shadow: { blur: 10, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'display', weight: 700, size: 16, spacing: 0.5, color: GOLD, align: 'center', whole: true },
    hover: { look: { fill: 'rgba(40,28,16,.9)', border: '#e2c07e' } },
  },
  { at: '#study-leave.hidden', box: { display: 'none' } },
  { at: '#study-leave .k', box: { minWidth: 20, padding: [0, 4], border: 1 }, look: { border: FRAME, radius: 2 },
    text: () => ({ size: 12, color: accent(), align: 'center', whole: true }) },
  { at: '#study-leave .k', when: TOUCH, box: { display: 'none' } },
];
