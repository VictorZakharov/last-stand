// A word about a beta feature drawn by the engine (ui/kit's sheet): a small card at the top's middle with the others
// that come by themselves (`toastSheet.ts`, `topMiddle.ts`), in the look every pop-up shares (`popupLook.ts`). It's
// `betaNotice.ts`'s markup, written and listened to there, the page's own out of sight. Sizes are px of the lobby's
// scale.
import { SHORT, TOUCH } from '../../controlsSheet';
import { hasKept } from '../../domCache';
import { ACCENT, INK } from '../../kit/theme';
import type { Sheet } from '../../kit/sheet';
import { popup, POPUP_TITLE } from '../../popupLook';
import { uiScales } from '../../scale';
import { drawToast, inWindow } from '../../toastSheet';
import { besideMinimap, footOf, underMinimap, underOthers, underTouchRow } from '../../topMiddle';

/** the card's width. On a short screen (a phone held sideways) it's wider with its buttons beside its words, so it ends
 *  above the hero: under them, it hid his head */
const wide = (): number => (SHORT() ? 640 : 480);
/** what the window keeps round it where it's narrower (css px) */
const ROUND = 24;
/** the narrowest it's made to stand beside the minimap: narrower, it stands under it */
const LEAST = 360;
/** how far down it stands with nothing over it, and its layer: under the new version's card and the report's */
const TOP = 12;
const LAYER = 43;
/** the least height of a button on touch (css px) */
const FINGER = 44;

/** its width as last fitted, said on its element as it changes (`data-wide`): its sheet follows the page's changes */
let fitted = wide();

const NOTICE: Sheet = [
  { at: '#beta-notice', flex: true, hits: true, box: () => ({ direction: 'row', alignItems: 'start', gap: 12, border: 1,
    width: fitted, padding: [12, 14, 13, 14] }), text: { size: 14, line: 1.35, color: INK } },
  { at: '#beta-notice.hidden', box: { display: 'none' } },
  { at: '#beta-notice .bn-body', box: { grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  { at: '#beta-notice .bn-body', when: SHORT, flex: true, box: { direction: 'row', alignItems: 'center', gap: 14 } },
  { at: '#beta-notice .bn-words', when: SHORT, box: { grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  { at: '#beta-notice .bn-title', box: { margin: [0, 0, 4, 0] }, ...POPUP_TITLE },
  { at: '#beta-notice .bn-where', box: { margin: [2, 0, 0, 0] }, text: { color: ACCENT } },
  { at: '#beta-notice .bn-way', text: { whole: true } },
  { at: '#beta-notice .bn-buttons', flex: true, box: { direction: 'row', wrap: true, gap: 8, margin: [9, 0, 0, 0] } },
  { at: '#beta-notice .bn-buttons', when: SHORT, box: { wrap: false, shrink: 0, margin: [0, 0, 0, 0] } },
  { at: '#beta-notice .bn-no.hidden', box: { display: 'none' } },
  { at: '#beta-notice .btn', box: { padding: [5, 14] }, text: { size: 13, whole: true } },
  { at: '#beta-notice .btn', when: TOUCH, box: () => ({ minHeight: FINGER / uiScales.ui }) },
  ...popup('#beta-notice'),
];

/** The card fitted, and its top (px of the UI's scale): at the top of the screen, or under a room's bar, a phone's row of
 *  buttons, the minimap where the window is too narrow for both, and the cards it gives way to. */
function standsAt(card: HTMLElement): number {
  // (asked every frame, down as it mostly is: nothing of the page read then)
  if (hasKept(card, 'hidden')) return TOP;
  const beside = besideMinimap() / uiScales.ui;
  const width = Math.min(wide(), inWindow(ROUND), beside >= LEAST ? beside : Infinity);
  if (width !== fitted) card.dataset.wide = width.toFixed(1);
  fitted = width;
  const room = Math.max(footOf('coop-bar'), underTouchRow(), underMinimap(width * uiScales.ui));
  return Math.max(underOthers('beta-notice', TOP)(), room / uiScales.ui);
}

/** The card drawn by the engine from now on, while `here` says so. */
export function drawBetaNotice(here: () => boolean): void {
  drawToast({ id: 'beta-notice', sheet: NOTICE, z: LAYER, top: standsAt, here });
}
