// What the page still paints of a state of `lab ui` (#973: the UI moves onto the engine's kit, a panel at a time).
// An element the kit draws stays on the page out of sight (`.kit-mirror`) or laid out painting nothing
// (`.kit-ghost`); any other element shown that paints something of its own (words, a fill, a border, a shadow, a
// picture) is the page's still. Each is named once, the outermost of those that paint: what is left to port.
import { describe } from './uiKit';

/** the elements the engine draws in, never the page's UI */
const CANVASES = new Set(['rust-canvas', 'game']);
/** the most named on a line */
const LISTED = 12;

/** Whether a computed colour shows (not `transparent`, not of alpha 0). */
function shows(color: string): boolean {
  if (color === 'transparent') return false;
  const alpha = /rgba?\([^)]*,\s*([\d.]+)\)/.exec(color);
  return !alpha || Number(alpha[1]) > 0;
}

/** Whether `element` has words of its own: a text node in it with more than space. */
function hasWords(element: Element): boolean {
  for (const node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) return true;
  }
  return false;
}

/** Whether a border of `style`'s shows. */
function hasBorder(style: CSSStyleDeclaration): boolean {
  const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
  return sides.some((side) => {
    const width = parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`));
    return width > 0 && shows(style.getPropertyValue(`border-${side.toLowerCase()}-color`));
  });
}

/** Whether `element` paints something of its own. */
function paints(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === 'svg' || tag === 'img' || tag === 'canvas' || tag === 'video') return true;
  if (hasWords(element)) return true;
  const style = getComputedStyle(element);
  if (shows(style.backgroundColor) || style.backgroundImage !== 'none') return true;
  return style.boxShadow !== 'none' || hasBorder(style);
}

/** Whether `element` is shown, with an area, on the page's own layer (not the engine's, not out of sight). */
function onThePage(element: Element): boolean {
  if (CANVASES.has(element.id)) return false;
  if (element.closest('.kit-mirror, .kit-ghost')) return false;
  const box = element.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return false;
  return element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}

/** The outermost elements of the body the page paints itself, in the page's order. */
export function paintedByPage(): Element[] {
  const found: Element[] = [];
  for (const element of document.querySelectorAll('body *')) {
    if (found.some((outer) => outer.contains(element))) continue;
    if (!onThePage(element) || !paints(element)) continue;
    found.push(element);
  }
  return found;
}

/** `element` named so it can be found: as `describe` names it and, with neither an id nor data of its own, by its
 *  classes or those of what holds it (two of the village's crest were both "svg in #menu"). */
function foundAs(element: Element): string {
  const named = element.id || Object.keys((element as HTMLElement).dataset ?? {}).length > 0;
  const classed = named ? null : element.closest('[class]:not([class=""])');
  if (!classed) return describe(element);
  const classes = [...classed.classList].join('.');
  return `${describe(element)} (${classed === element ? '' : 'in '}.${classes})`;
}

/** what the page may still paint: the loading screen, which shows before the engine has started (its port is a PR of
 *  its own, from the owner: "Leave loading for now"), and while it's up the cards that show over it
 *  (`overLoading` in src/ui/toastSheet.ts) */
const STILL_THE_PAGES = '#loading';
const OVER_LOADING = '#update-toast, #full-prompt';

/** Whether the loading screen is up. */
const loadingUp = (): boolean => {
  const loading = document.getElementById('loading');
  return !!loading && loading.checkVisibility();
};
/** the canary's element: words on a fill, painted by the page */
const CANARY_ID = 'page-paint-canary';

/** The canary's element put on the page, and the call that takes it away. */
function plantPagePaint(): () => void {
  const planted = document.createElement('div');
  planted.id = CANARY_ID;
  planted.textContent = 'painted by the page';
  planted.style.cssText = 'position:fixed;left:40%;top:40%;padding:8px;background:#402010;color:#fff;z-index:1';
  // (shown whatever hides the body's other children: the profiler's `body.profiling` hid it, and `profiling` never
  // saw it)
  planted.style.setProperty('visibility', 'visible', 'important');
  document.body.append(planted);
  return () => planted.remove();
}

/** Whether `element` is the lab's own (an element it puts on the page to read or to cover it), never the game's. */
const labsOwn = (element: Element): boolean => element.id.startsWith('lab-');

/**
 * A state's line of what the page paints itself (each element named by `foundAs`), and a problem for each
 * but the loading screen: the game's UI is the engine's alone (from the owner: "we should have no native UI, only
 * engine based by now"). With `canary`, words on a fill put on the page, which must be found.
 */
export function pagePaints(state: string, canary: boolean): { line: string; problems: string[] } {
  const takeAway = canary ? plantPagePaint() : null;
  const painted = paintedByPage().filter((element) => !labsOwn(element));
  takeAway?.();
  const found = painted.map(foundAs);
  const listed = found.slice(0, LISTED).join(', ');
  const more = found.length > LISTED ? ` and ${found.length - LISTED} more` : '';
  const line = `  page paints: ${found.length}${found.length ? ` (${listed}${more})` : ''}`;
  const problems = painted
    .filter((element) => !element.closest(STILL_THE_PAGES))
    .filter((element) => !(loadingUp() && element.closest(OVER_LOADING)))
    .map((element) => `${state}: the page paints ${foundAs(element)}, not the engine`);
  return { line, problems };
}

/** Whether the canary's element was found among a state's problems. */
export const pagePaintCaught = (problems: string[]): boolean =>
  problems.some((problem) => problem.includes(`#${CANARY_ID}`));
