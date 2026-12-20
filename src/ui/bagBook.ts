// The skill book over the run's bottom bar with the bag open on a desktop, drawn by the kit (#973; main's #1041:
// `_hud.scss`'s `.bb-above` and `#hud.bag .bb-book`, `_loadout.scss`'s book). There the bottom bar is the bag's key
// bar (`barInBag` in `menus.ts`, `#hud.bag`), and `loadoutEditor.ts` moves the page's book into `#bottombar
// .bb-book` (`placeBook`); the chevron beside the keys opens it (`#hud.book-open`). It stands in the room the bag's
// panel leaves at the window's left, centred over the bar, under the Frenzy's pips (`bottomBar.ts` raises them by its
// height, `bagBookHeight`). Its tiles take the pointer as the lobby's book does (`kit/forward.ts`): a click picks, a
// drag binds or clears. Sizes are px of the HUD's scale.
import { SheetTree, type Sheet } from './kit/sheet';
import { CONTROLS } from './controlsSheet';
import { LOADOUT } from './loadoutSheet';
import { bookSkill, bookTrim } from './bookArt';
import { easeOut } from './kit/motion';
import { uiScales } from './scale';
import { shownBox } from './kit/press';
import { cachedId, cachedQuery, idHas } from './domCache';
import type { PanelStyle } from '../engine/ui';

/** the book's room under the bar's top and from the window's left edge (px: `.bb-above`'s `bottom: 100% + 6px`) */
const ABOVE_BAR = 6;
/** the book's least margin from the room's sides (`max-width: calc(var(--bag-room) / var(--hud) - 40px)`) */
const SIDES = 40;

/** the top of the bottom bar's row on the screen (css px), told by `bottomBar.ts` as it lays it out */
let barTop: number | null = null;

/** The bottom bar's row stands with its top at `top` css px (none: not shown). */
export function barTopIs(top: number | null): void {
  barTop = top;
}
/** Where the bottom bar's row stands now: its top in css px (none: not shown). */
export const barTopNow = (): number | null => barTop;

/** The room the bag's panel leaves at the window's left (css px): the window less the panel's width as the kit draws
 *  it. The page's `--bag-room` (`fitBagBar` in `hud.ts`) reads the page's panel, kept out of sight and 0 wide here, so
 *  the bar stood in the window's middle, 137 px into the panel. */
export function bagRoom(): number {
  const panel = cachedQuery('#menu .menu-right');
  const drawn = panel ? shownBox(panel).width : 0;
  if (drawn > 0) return innerWidth - drawn;
  const room = parseFloat(cachedId('hud')?.style.getPropertyValue('--bag-room') ?? '');
  return Number.isFinite(room) ? room : innerWidth;
}

/** Whether the book shows over the bar: the bag open where the bar is its key bar, and the book opened. */
function bookShown(): boolean {
  return idHas('hud', 'bag') && idHas('hud', 'book-open') && barTop !== null;
}

/** `.bb-above` placed: across the bag's room, its foot `ABOVE_BAR` over the bar's top, what's in it centred. */
function placeAbove(): PanelStyle {
  if (!bookShown()) return { display: 'none' };
  const scale = uiScales.hud || 1;
  const right = (innerWidth - bagRoom()) / scale;
  const bottom = (innerHeight - (barTop ?? innerHeight)) / scale + ABOVE_BAR;
  return {
    display: 'flex', position: 'absolute', inset: ['auto', right, bottom, 0], direction: 'column',
    alignItems: 'center',
  };
}

/** the book's own box over the bar: as wide as its skills, no wider than its room */
function bookBox(): PanelStyle {
  const scale = uiScales.hud || 1;
  return { display: 'flex', padding: [13, 16, 18, 16], gap: 5, border: 0, maxWidth: bagRoom() / scale - SIDES };
}

const SHEET: Sheet = [
  ...CONTROLS,
  { at: '.bb-above', flex: true, box: placeAbove },
  // (the Frenzy's pips are the bottom bar's own: `frenzyPips.ts`)
  { at: '#frenzy', apart: true },
  { at: '.bb-book', flex: true, box: { direction: 'column', alignItems: 'center' } },
  ...LOADOUT,
  { at: '#hud.bag .lo-top', box: { alignSelf: 'stretch', alignItems: 'center', margin: [0, 5], gap: 10 } },
  { at: '#hud.bag .lo-title', text: { color: '#ffe6a9', weight: 700, size: 18, spacing: 1,
    shadows: [{ x: 0, y: 2, blur: 3, color: '#000' }] } },
  { at: '#hud.bag .lo-style', box: { grow: 1, justify: 'between', alignItems: 'center' } },
  { at: '#hud.bag .lo-style-name', box: { padding: [0, 9], border: [0, 0, 0, 1] },
    look: { border: '#986132' }, text: { size: 13, color: '#e9c78f' } },
  { at: '#hud.bag #btn-lo-reset', box: { border: 1, padding: [4, 10], margin: [0, 0, 0, 'auto'] },
    look: { border: '#85592d', radius: 4, fill: ['#382719', '#140d0b'] },
    text: { color: '#f6d69d', size: 12, underline: false },
    hover: { look: { border: '#e4b568' }, text: { color: '#fff5dc' } } },
  { at: '#hud.bag .lo-hint', box: { maxWidth: '100%' }, text: { size: 12, align: 'center', color: '#d4c7b2' } },
  { at: '#hud.bag #spellbook', box: { padding: [3, 0], maxWidth: '100%' } },
  { at: '#hud.bag #spellbook .slot', box: { margin: 2, width: 54, height: 54, border: 0 },
    look: { radius: 0, fill: 'rgba(0,0,0,0)' }, ring: () => '', paint: bookSkill,
    hover: { lit: 1.35, look: { shadow: { blur: 8, color: '#ffae4366' } } } },
  { at: '#hud.bag #spellbook .slot.unusable', look: { opacity: 0.53 } },
  {
    at: '#hud.bag.book-open .bb-book .lo-book',
    box: bookBox,
    look: { fill: ['#211812', '#070508'], radius: 15,
      shadow: { blur: 14, y: 5, color: 'rgba(0,0,0,.86)' } },
    paint: bookTrim,
    hits: true,
    enters: { time: 0.18, opacity: 0, shift: [0, 10], curve: easeOut },
  },
  { at: '#hud.bag .bb-book .lo-head', box: { minWidth: '100%', maxWidth: '100%' } },
];

let tree: SheetTree | null = null;

/** The book over the bottom bar drawn by the kit from now on (the page's kept out of sight with the bar). */
export function drawBagBook(): void {
  const above = document.querySelector('#bottombar .bb-above');
  if (!above || tree) return;
  tree = new SheetTree(above, SHEET, 'hud');
}

/** How tall the book over the bar is drawn (px of the HUD's scale), 0 while it isn't. */
export function bagBookHeight(): number {
  if (!tree || !bookShown()) return 0;
  const box = tree.panel.rect();
  return box ? box.h / (uiScales.hud || 1) : 0;
}
