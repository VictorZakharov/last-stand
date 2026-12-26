// Photo mode drawn by the engine (ui/kit's sheet; #973), rule for rule from `styles/_photo.scss`: the pad over the
// world that takes the camera's drags (forwarded to its page element, `kit/forward.ts`), the letterbox's bars, the
// panel at the right (along the foot of an upright screen) with its sections scrolling inside it, Show panel once
// it's hidden, and the note that a photo was saved. It's `photo.ts`'s markup, written and bound there as before.
// While it's open the kit's other layers are left out (`photoLayersOnly`), as `body.photo` hid the page's other
// panels, and a photo's own frame is drawn with none (`core/renderer.ts`). Sizes are px of the lobby's scale.
import { CONTROLS, TOUCH, mediaQuery } from './controlsSheet';
import { accent } from './diagFrame';
import { binding, BRASS_BUTTONS } from './coopArt';
import { brassSelector } from './dialogArt';
import { FRAME, FRAME_DARK, HIGHLIGHT, INK, INK_DIM, alpha } from './kit/theme';
import { Panel, everyLayer, layer } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { finger } from './modalSheet';
import { uiScales } from './scale';
import { measure } from './overlay/paint';
import type { PanelStyle } from '../engine/ui';

/** its layer (`#photo`'s `z-index: 48`) */
export const PHOTO_LAYER = 48;
/** an upright or square screen (`@media (max-aspect-ratio: 1/1)`): the panel along its foot */
const UPRIGHT = mediaQuery('(max-aspect-ratio: 1/1)');
/** a short screen (a phone held sideways): the panel narrower and tighter, the keys' line left out */
const SHORT = mediaQuery('(max-height: 520px)');
/** the saved note's words (`font-size: 13px`) and its padding either side (px) */
const SAVED_TEXT = { face: 'body', size: 13, color: '#ffe7b0' } as const;
const SAVED_SIDE = 14;
/** its fade in (s: a tenth of the page's 1.8 s animation) */
const SAVED_FADE = 0.18;

/** A length in the window's css px as px of the lobby's scale. */
const ofWindow = (css: number): number => css / uiScales.ui;

/** The panel's place and size: at the right, along the foot of an upright screen, tighter on a short one. */
function panelBox(): PanelStyle {
  const edge = SHORT() ? 8 : 12;
  if (UPRIGHT()) {
    return { position: 'absolute', inset: ['auto', 12, 12, 'auto'], width: ofWindow(innerWidth - 24),
      maxHeight: ofWindow(innerHeight * 0.46), direction: 'column', border: 2,
      padding: SHORT() ? [6, 8, 6, 10] : [10, 12, 10, 14] };
  }
  return { position: 'absolute', inset: [edge, edge, 'auto', 'auto'], width: Math.min(300, ofWindow(innerWidth - 24)),
    maxHeight: ofWindow(innerHeight - edge * 2), direction: 'column', border: 2,
    padding: SHORT() ? [6, 8, 6, 10] : [10, 12, 10, 14] };
}

/** A letterbox bar's height, the share of the screen `photo.ts` writes on it (`height: N%`). */
const barHeight = (bar: Element): `${number}%` => `${parseFloat((bar as HTMLElement).style.height) || 0}%`;

/** a finger's height for a button on touch (`max(32px * --touch, 34px)`, css px) */
const fingerButton = (): number => finger(Math.max(32 * uiScales.touch, 34));

const SHEET: Sheet = [
  ...CONTROLS,
  ...BRASS_BUTTONS,
  ...brassSelector('.ph-filters'),
  { at: '#photo', box: { position: 'absolute', inset: 0 } },
  { at: '#photo .ph-pad', hits: true, box: { position: 'absolute', inset: 0 } },
  { at: '#photo .ph-bar', box: (bar) => ({ position: 'absolute', inset: [bar.classList.contains('ph-top') ? 0 : 'auto',
    0, bar.classList.contains('ph-top') ? 'auto' : 0, 0], height: barHeight(bar) }), look: { fill: '#000' } },
  {
    ...binding, at: '#photo .ph-panel',
    flex: true,
    hits: true,
    box: panelBox,
    look: { ...binding.look, fill: ['#251608f0', '#0a0705f0'],
      shadow: { blur: 18, y: 6, color: 'rgba(0,0,0,.7)' } },
    text: { size: 13, line: 1.35, color: INK },
  },
  { at: '#photo .ph-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 6, margin: [0, 0, 4, 0] } },
  { at: '#photo .ph-title', box: { grow: 1 }, text: () => ({ face: 'display', weight: 700, size: 15, color: accent() }) },
  { at: '#photo .btn', box: { padding: [4, 10] }, text: { size: 13 } },
  { at: '#photo :is(.btn, .ph-filters button)', when: TOUCH, box: () => ({ minHeight: fingerButton() }) },
  { at: '#photo .ph-coop', box: { margin: [0, 0, 4, 0] }, text: { size: 12, color: HIGHLIGHT } },
  { at: '#photo .ph-body', flex: true, scrolls: true, box: { direction: 'column', grow: 1, shrink: 1, minHeight: 0,
    overflow: 'scroll', padding: [0, 4, 0, 0] } },
  { at: '#photo .ph-section', flex: true, box: { direction: 'column', padding: [6, 0, 4, 0], border: [1, 0, 0, 0] },
    look: { border: alpha(FRAME, 0.25) } },
  { at: '#photo .ph-section', when: SHORT, box: { padding: [3, 0, 2, 0] } },
  { at: '#photo .ph-section:first-child', box: { padding: [0, 0, 4, 0], border: 0 } },
  { at: '#photo .ph-heading', box: { margin: [0, 0, 3, 0] },
    text: { face: 'display', size: 12, spacing: 1, upper: true, color: INK_DIM } },
  // a slider's row: its name, the range and its value
  { at: '#photo .ph-level', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', gap: 8,
    margin: [3, 0] }, text: { size: 13, color: INK } },
  { at: '#photo .ph-level', when: SHORT, box: { margin: [1, 0] } },
  { at: '#photo .ph-level > span', box: { width: 82, shrink: 0 } },
  { at: '#photo .ph-level input', box: () => ({ grow: 1, width: 'auto', minWidth: 0,
    height: TOUCH() ? finger(28) : 16 }) },
  { at: '#photo .ph-level output', box: { width: 44, shrink: 0 } },
  { at: '#photo .ph-level.off', look: { opacity: 0.45 } },
  // the toggles, Recentre at their end
  { at: '#photo .ph-toggles', flex: true, box: { direction: 'row', wrap: true, alignItems: 'center', gap: [4, 12],
    margin: [4, 0, 0, 0] } },
  { at: '#photo .ph-check', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', gap: 5 } },
  { at: '#photo .ph-check input', box: { width: 15, height: 15, shrink: 0 } },
  { at: '#photo .ph-toggles .btn', box: { margin: [0, 0, 0, 'auto'] } },
  // the colour filters
  { at: '#photo .ph-filters', box: { wrap: true, margin: [2, 0, 4, 0], alignSelf: 'stretch' } },
  { at: '#photo .ph-filters button', box: { grow: 1, shrink: 1, padding: [4, 6] }, text: { size: 12 } },
  { at: '#photo .ph-filters button:disabled', look: { opacity: 0.45 } },
  { at: '#photo .ph-foot', flex: true, box: { direction: 'row', gap: 8, margin: [8, 0, 0, 0] } },
  { at: '#photo .ph-foot .primary', box: { grow: 1 } },
  { at: '#photo :is(.ph-keys, .ph-keys-touch)', box: { margin: [6, 0, 0, 0] }, text: { size: 11, color: INK_DIM } },
  { at: '#photo .ph-keys-touch', box: { display: 'none' } },
  { at: '#photo .ph-keys-touch', when: TOUCH, box: { display: 'flex' } },
  { at: '#photo .ph-keys', when: TOUCH, box: { display: 'none' } },
  { at: '#photo :is(.ph-keys, .ph-keys-touch)', when: SHORT, box: { display: 'none' } },
  // Show panel, where the panel stood, dim till it's pointed at
  { at: '#photo .ph-show', hits: true, box: { position: 'absolute', inset: [12, 12, 'auto', 'auto'] },
    look: { opacity: 0.6 }, hover: { look: { opacity: 1 } } },
  // the note that a photo was saved, at the foot's middle, faded in as it comes (the mirror stops the page's own
  // animation) and gone as `photo.ts` hides it
  { at: '#photo .ph-saved', box: savedBox, look: { fill: 'rgba(10,9,10,.9)', border: FRAME_DARK },
    ring: () => accent(), text: { ...SAVED_TEXT, whole: true }, enters: { time: SAVED_FADE, opacity: 0 } },
];

/** The saved note's box: as wide as its words, at the foot's middle. */
function savedBox(note: Element): PanelStyle {
  const w = measure(note.textContent ?? '', SAVED_TEXT).w + SAVED_SIDE * 2 + 4;
  return { position: 'absolute', inset: ['auto', 'auto', 24, (innerWidth / uiScales.ui - w) / 2], width: w,
    padding: [6, SAVED_SIDE], border: 2 };
}

let tree: SheetTree | null = null;

/** Photo mode drawn by the engine from now on, its page's parts out of sight. */
export function drawPhoto(): void {
  if (tree) return;
  const page = document.getElementById('photo');
  if (!page) return;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(PHOTO_LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  tree = new SheetTree(page, SHEET, 'ui', room);
}

/** Every layer of the kit but photo mode's shown or left out (`on`: photo mode open), as `body.photo` hid the page's
 *  other panels. */
export function photoLayersOnly(on: boolean): void {
  for (const [z, shown] of everyLayer()) shown.show(!on || z === PHOTO_LAYER);
}
