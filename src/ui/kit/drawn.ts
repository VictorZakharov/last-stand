// What the kit draws read as the page's is (#973): for the lab, whose checks read a page's boxes, scrolls and what lies
// under a point, on a screen the kit draws in the page's place. Each answers as the page's own would where the kit
// draws nothing there.
import { drawnFor } from './press';
import { onFrame, type Panel } from './panel';
import { elementAt, seenThrough } from './forward';
import { scrollRoom, scrollTo } from './scroll';
export { picturesLoaded, stillLoading } from './svgArt';
import { labelsWaiting } from './panel';
import { treesUnfinished } from './sheet';
import { iconsWaiting } from './svgArt';
import { uiScales } from '../scale';
import { engineCanvas } from '../../engine/index';

/** How far `element` scrolls past what it shows (css px): its drawn panel's room, else the page's own. */
export function scrollMore(element: Element): number {
  const panel = element.closest('.kit-mirror') ? drawnFor(element) : null;
  if (!panel) return element.scrollHeight - element.clientHeight;
  return scrollRoom(panel) * uiScales[panel.scaled];
}

/** `element` scrolled into view in the scrolling panel round it (the page's `scrollIntoView`, its `block`), where
 *  the kit draws it; the page's own scrolled where it doesn't. */
export function reveal(element: Element, block: 'center' | 'start' = 'center'): void {
  const panel = element.closest('.kit-mirror') ? drawnFor(element) : null;
  if (!panel) {
    element.scrollIntoView({ block, inline: 'nearest', behavior: 'instant' });
    return;
  }
  let round = panel.parent;
  while (round && round.styled.overflow !== 'scroll') round = round.parent;
  const box = panel.rect();
  const view = round?.rect();
  if (!round || !box || !view) return;
  const k = uiScales[round.scaled];
  const off = block === 'start' ? (box.y - view.y) / k : (box.y + box.h / 2 - (view.y + view.h / 2)) / k;
  scrollTo(round, round.scrolled + off);
}

/** The page's element drawn under (`x`, `y`) css px taking the pointer: the page's own where it lies over the
 *  engine's canvas (a notice, a ghost the kit draws), else a screen's the kit draws there, else the page's. */
export function elementUnder(x: number, y: number): Element | null {
  const page = document.elementFromPoint(x, y);
  const canvas = engineCanvas();
  // (a page's element the screens are drawn over, the touch controls' move pad, is the canvas's there)
  const overKit = !!page && !!canvas && page !== canvas && !page.contains(canvas) && !seenThrough(page);
  return overKit ? page : elementAt(x, y) ?? page;
}

/** How far `element`'s list scrolls on past its foot as it stands (css px): its drawn panel's, else the page's. */
export function scrollBelow(element: Element): number {
  const panel = element.closest('.kit-mirror') ? drawnFor(element) : null;
  if (!panel) return element.scrollHeight - element.clientHeight - element.scrollTop;
  return (scrollRoom(panel) - panel.scrolled) * uiScales[panel.scaled];
}

/** How far `element`'s list is scrolled (css px): its drawn panel's, else the page's. */
export function scrolledBy(element: Element): number {
  const panel = element.closest('.kit-mirror') ? drawnFor(element) : null;
  return panel ? panel.scrolled * uiScales[panel.scaled] : element.scrollTop + element.scrollLeft;
}

/** how many frames a list's end is held in view after its words change: the kit lays it out a frame or two later */
const END_FRAMES = 4;

/** `element`'s scrolling list scrolled to its end, where the kit draws it (the page's `scrollTop = scrollHeight`,
 *  which the kit's panel never hears: the talk's lines as he says more), held there as it's laid out again. */
export function scrollToEnd(element: Element): void {
  holdScroll(element, scrollRoom);
}

/** `element`'s scrolling list scrolled to its top, where the kit draws it (the page's `scrollTop = 0`: Odo's stash
 *  after Auto-fill, which stood scrolled past its end, empty, as the pieces left it shorter). */
export function scrollToTop(element: Element): void {
  holdScroll(element, () => 0);
}

/** `element`'s list held at the scroll `at` gives over the next frames, as the kit lays it out again. */
function holdScroll(element: Element, at: (panel: Panel) => number): void {
  const panel = element.closest('.kit-mirror') ? drawnFor(element) : null;
  if (!panel) return;
  let left = END_FRAMES;
  const stop = onFrame(() => {
    scrollTo(panel, at(panel));
    if (--left <= 0) stop();
  });
}

/** Whether the kit is still making what it shows a few frames' worth at a time: a page's first build, its texts'
 *  paints (the lab steps frames till it isn't, before it pictures the screen). */
export const stillMaking = (): boolean => labelsWaiting() || treesUnfinished() || iconsWaiting();
