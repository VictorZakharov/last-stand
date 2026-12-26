// A select's option list drawn by the engine (ui/kit's sheet; #973), from `.alt-select` in `styles/_base.scss` rule
// for rule: a dark box framed in gold under its select (over it where the window has no room below), its options a
// line each, the one chosen or pointed at lit. The list is `altForms.ts`'s, opened by the Alt cursor or by a click on
// a select the kit draws (the developer panel's), and kept on the page out of sight (`.kit-mirror`). Sizes are px of
// the lobby's scale.
import { CONTROLS } from './controlsSheet';
import { altSelectOf, drawAltSelectWith } from './altForms';
import { ACCENT, FRAME, HIGHLIGHT, INK, alpha } from './kit/theme';
import { Panel } from './kit/panel';
import { layer } from './kit/panelLayers';
import { SheetTree, type Sheet } from './kit/sheet';
import { drawnSeen, shownBox } from './kit/press';
import { uiScales } from './scale';
import type { PanelStyle } from '../engine/ui';

/** its layer (`z-index: 149`): under the Alt cursor alone */
const LAYER = 149;
/** the space it keeps from its select and from the window's edges (css px) */
const GAP = 4;
const EDGE = 8;
/** its most height (px of the lobby's scale: `240px * var(--ui)`), and its share of the window's (`45vh`) */
const MOST = 240;
const MOST_SHARE = 0.45;
/** the panels' fill made whole (`rgb(from $panel r g b / 1)`): the world never shows through a list */
const OPAQUE_PANEL: [string, string] = ['#25190e', '#0c0805'];

/** Where it stands (px of the lobby's scale): under its select as drawn, or over it where the window's foot is too
 *  near, inside the window; its size its last frame's as drawn (none on its first: under its select). */
function placed(menu: Element): PanelStyle {
  const k = uiScales.ui || 1;
  const select = altSelectOf();
  const box = select ? shownBox(select) : new DOMRect(EDGE, EDGE, 0, 0);
  const size = drawnSeen(menu) ? shownBox(menu) : new DOMRect(0, 0, box.width, 0);
  const left = Math.max(EDGE, Math.min(box.left, innerWidth - size.width - EDGE));
  const below = box.bottom + GAP + size.height <= innerHeight - EDGE;
  const top = below ? box.bottom + GAP : Math.max(EDGE, box.top - size.height - GAP);
  return {
    position: 'absolute', inset: [top / k, 'auto', 'auto', left / k], minWidth: box.width / k,
    maxWidth: (innerWidth - EDGE * 2) / k, maxHeight: Math.min(MOST, (innerHeight * MOST_SHARE) / k),
    direction: 'column', padding: 3, border: 1,
  };
}

/** Its options' size (px of the lobby's scale): what `altForms.ts` wrote, its select's at the screen's scale. */
const optionSize = (menu: Element): number =>
  (parseFloat((menu as HTMLElement).style.fontSize) || 15) / (uiScales.ui || 1);

/** An option's height (px of the lobby's scale), its select's at least 24 css px. */
const optionHeight = (option: Element): number =>
  (parseFloat((option.parentElement as HTMLElement).style.getPropertyValue('--alt-option-height')) || 24)
  / (uiScales.ui || 1);

const LIST: Sheet = [
  ...CONTROLS,
  {
    at: '.alt-select',
    flex: true,
    hits: true,
    scrolls: 'bar',
    box: placed,
    look: { fill: OPAQUE_PANEL, border: FRAME, radius: 5, shadow: { blur: 18, y: 6, color: 'rgba(0,0,0,.7)' } },
    text: (menu) => ({ size: optionSize(menu), color: INK }),
  },
  { at: '.alt-select button', flex: true,
    box: (option) => ({ direction: 'row', alignItems: 'center', height: optionHeight(option), padding: [3, 8] }),
    look: { fill: 'transparent', border: 'transparent' }, text: { color: INK, whole: true, align: 'start' },
    hover: { look: { fill: alpha(ACCENT, 0.18) }, text: { color: HIGHLIGHT } } },
  { at: '.alt-select button.active', look: { fill: alpha(ACCENT, 0.18) }, text: { color: HIGHLIGHT } },
  { at: '.alt-select button:disabled', look: { opacity: 0.4 } },
];

/** Each option list drawn by the engine from now on, as it opens, its page element out of sight. */
export function drawAltSelect(): void {
  drawAltSelectWith((menu) => {
    menu.classList.add('kit-mirror');
    const room = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
    const tree = new SheetTree(menu, LIST, 'ui', room);
    // (taken away with its list: `closeAltSelect` removes the element)
    new MutationObserver((_changes, watch) => {
      if (menu.isConnected) return;
      watch.disconnect();
      tree.remove();
      room.remove();
    }).observe(document.body, { childList: true });
  });
}
