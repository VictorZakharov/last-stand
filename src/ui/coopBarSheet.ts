// The lobby's line about a co-op room drawn by the engine (ui/kit's sheet; #973), rule for rule from `_coop.scss`'s
// `#coop-bar`: the room's code and who's in it, under the village's crest. The crest stays on the page (its letters
// are the loading screen's logo gathered into it), so the bar's element stays laid out under it and takes the click
// (`.kit-ghost`, painting nothing), `coop.ts` writing it as before, and its panel stands in the middle of the
// element's box each frame, as wide as its own words (`BADGE_WORDS`), gone where the element shows nothing (solo, or
// the crest hidden under a screen the kit draws). Sizes are px of the lobby's scale.
import { Panel, LAYERS, layer, onFrame } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { shownOnPage } from './kit/shownOnPage';
import { INK, INK_DIM } from './kit/theme';
import { bevel } from './pauseArt';
import { uiScales } from './scale';

const hovered = (element: Element): boolean => element.matches(':hover');

/** Who's in the room said on one line, never wrapped, the badge as wide as its words (`lab phonetype --canary badge`
 *  lets them wrap in the page's box): stretched over the page's box, laid out by the page's own fonts, "Waiting for a
 *  friend…" wrapped onto two lines at 1920 by 1080 and three at 2560 by 1440 (from the owner, a picture of it). */
export const BADGE_WORDS = { whole: true };
/** the widest the badge is (px of the lobby's scale): the crest's own width, `.menu-crest` in `_lobby.scss` */
const CREST_WIDE = 300;

const BAR: Sheet = [
  { at: '#coop-bar', flex: true, box: () => ({ direction: 'row', alignItems: 'center', justify: 'between', gap: 10,
    ...(BADGE_WORDS.whole ? { maxWidth: CREST_WIDE } : { width: '100%', height: '100%' }), padding: [6, 10],
    border: 1 }), paint: bevel,
  look: (element) => ({ fill: hovered(element) ? ['#573414', '#1c0e05'] : ['#27190d', '#0e0906'], radius: 6 }), text: { size: 15, color: INK } },
  { at: '#coop-bar .cb-room', flex: true, box: { direction: 'row', gap: 5, alignItems: 'center', shrink: 0 }, text: { whole: true } },
  { at: '#coop-bar .cb-room b', text: { face: 'display', spacing: 2, color: '#ffda94' } },
  { at: '#coop-bar .cb-who', box: { minWidth: 0, overflow: 'hidden' },
    text: () => ({ color: INK_DIM, line: 1.1, whole: BADGE_WORDS.whole }) },
];

/** The bar drawn by the engine from now on, where the page lays it out. */
export function drawCoopBar(): void {
  const page = document.getElementById('coop-bar');
  if (!page) return;
  page.classList.add('kit-ghost');
  // (the badge stands in the middle of the page's box, as wide as its own words: `BADGE_WORDS`)
  const room = new Panel(layer(LAYERS.lobby), { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' },
    {}, 'ui');
  let tree: SheetTree | null = null;
  let at = '';
  onFrame(() => {
    const shown = shownOnPage(page) && page.checkVisibility({ visibilityProperty: true });
    if (!shown) {
      tree?.remove();
      tree = null;
      at = '';
      return;
    }
    const box = page.getBoundingClientRect();
    const k = uiScales.ui;
    const place = `${box.left},${box.top},${box.width},${box.height},${k}`;
    if (place !== at) {
      room.style({ position: 'absolute', inset: [box.top / k, 'auto', 'auto', box.left / k], width: box.width / k,
        height: box.height / k });
      at = place;
    }
    tree ??= new SheetTree(page, BAR, 'ui', room);
  });
}
