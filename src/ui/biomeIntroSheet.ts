// A battleground's first-visit scene (`#biome-intro`, `game/biomeIntro.ts`) drawn by the engine (ui/kit's sheet;
// #973), from `_biomeIntro.scss`'s rules: its small title low in the middle and its Skip prompt in the corner, with
// the bar under it that fills as E is held. `biomeIntro.ts` still writes each one's opacity and the bar's share as the
// page's inline style (`opacity`, `width`), read here as each changes: the title fades in and out once, the prompt
// shows, and nothing flashes or moves but the bar.
import { Panel, everyLayer, layer } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { OUTLINE } from './overlay/paint';

/** its layer (`z-index: 60`): over the HUD, which the scene puts away anyway */
const LAYER = 60;
/** the words' pale parchment, and the bar's */
const WORDS = 'rgba(235,228,212,.85)';
const BAR = 'rgba(235,228,212,.9)';

/** The opacity its page element is given inline (none written: hidden, as its stylesheet starts it). */
const opacityOf = (element: Element): number => parseFloat((element as HTMLElement).style.opacity) || 0;

/** The bar's share, as its inline width (`40%`), whole where it's written as no share. */
const shareOf = (element: Element): `${number}%` => {
  const width = parseFloat((element as HTMLElement).style.width) || 0;
  return `${Math.min(100, Math.max(0, width))}%`;
};

const SHEET: Sheet = [
  { at: '#biome-intro', box: { display: 'none' } },
  { at: '#biome-intro.on', box: { display: 'flex', position: 'absolute', inset: 0 } },
  // (low in the middle, its letters spread: "keep the title subtle")
  {
    at: '.biome-intro-title',
    box: { position: 'absolute', inset: ['auto', 0, '14%', 0] },
    look: (element) => ({ opacity: opacityOf(element) }),
    text: { face: 'body', weight: 300, size: 18, spacing: 9, upper: true, color: WORDS, shadows: OUTLINE,
      align: 'center' },
  },
  {
    at: '.biome-intro-skip',
    flex: true,
    box: { position: 'absolute', inset: ['auto', 24, 24, 'auto'], direction: 'row', alignItems: 'center', gap: 5,
      padding: [0, 0, 5, 0] },
    look: (element) => ({ opacity: opacityOf(element) }),
    text: { face: 'body', size: 13, color: WORDS, shadows: OUTLINE },
  },
  { at: '.biome-intro-skip kbd', box: { padding: [0, 5], border: 1 }, look: { border: WORDS, radius: 3 },
    text: { weight: 700 } },
  { at: '.biome-intro-skip .fill', box: (element) => ({ position: 'absolute', inset: ['auto', 'auto', 0, 0],
    width: shareOf(element), height: 2 }), look: { fill: BAR } },
];

/** Every layer of the kit but the scene's left out while it plays (`on`), as photo mode's are: the whole UI was put
 *  away (`showPanels`), and the scene's own title and prompt with it. */
export function introLayerOnly(on: boolean): void {
  for (const [z, shown] of everyLayer()) shown.show(!on || z === LAYER);
}

/** The scene's title and prompt drawn by the engine from now on, their page element out of sight. */
export function drawBiomeIntro(page: HTMLElement): void {
  page.classList.add('kit-mirror');
  const room = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  new SheetTree(page, SHEET, 'ui', room);
}
