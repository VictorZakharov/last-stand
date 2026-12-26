// The contributors' window drawn by the engine (ui/kit's sheet; #973), rule for rule from `_contributors.scss`: a
// modal of a card a contributor, side by side while they fit (each at least 340 px) and in a column that scrolls
// within the box otherwise, each led by their face (their shield in their colour, their GitHub picture over it in a
// round once it has come), their names, what they built and their links; on touch each link a finger's height. The
// page's `#contributors` is `contributors.ts`'s markup, written and listened to there as before. Sizes are px of the
// lobby's scale.
import { SHORT, TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { HELP_TEXT } from '../../helpTextSheet';
import { DIALOG_ART, flanked } from '../../dialogArt';
import { drawModal, finger } from '../../modalSheet';
import { INK, INK_DIM } from '../../kit/theme';
import type { Painted, Sheet } from '../../kit/sheet';

/** the face's size (px): the round picture's side, and the shield's */
const FACE = 72;
const SHIELD = { w: 70, h: 79 };
/** the picture's rim (px) */
const RIM = 2;

/** A card's hue (`--hue`), as the page writes it. */
const hueOf = (element: Element): number =>
  Number((element.closest('.cb-card') as HTMLElement | null)?.style.getPropertyValue('--hue')) || 40;

/** Their GitHub picture painted in a round, cut to cover it, rimmed in their colour: none till it has come. Fetched
 *  for anyone (`crossOrigin`), or the engine couldn't take it. */
function avatar(element: Element, w: number, h: number): Painted | null {
  const image = element as HTMLImageElement;
  if (!image.getAttribute('src') || !image.complete || !image.naturalWidth) return null;
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const [drawnW, drawnH] = [image.naturalWidth * scale, image.naturalHeight * scale];
  const rim = `hsl(${hueOf(element)} 55% 62%)`;
  return {
    key: `avatar ${image.src} ${w}x${h} ${rim}`,
    paint: (c) => {
      const radius = Math.min(w, h) / 2;
      c.save();
      c.beginPath();
      c.arc(w / 2, h / 2, radius, 0, Math.PI * 2);
      c.clip();
      c.drawImage(image, (w - drawnW) / 2, (h - drawnH) / 2, drawnW, drawnH);
      c.restore();
      c.beginPath();
      c.arc(w / 2, h / 2, radius - RIM / 2, 0, Math.PI * 2);
      c.lineWidth = RIM;
      c.strokeStyle = rim;
      c.stroke();
    },
  };
}

const WINDOW: Sheet = [
  ...HELP_TEXT,
  ...DIALOG_ART,
  { at: '#contributors .modal-box', box: () => ({ width: 1180, gap: SHORT() ? 6 : 12,
    padding: SHORT() ? [12, 26] : [22, 26] }) },
  { at: '.cb-box .sm-title', box: { margin: 0 }, paint: flanked(156) },
  { at: '.cb-sub', box: () => ({ margin: 0, display: SHORT() ? 'none' : 'flex' }),
    text: { size: 16, line: 1.4, color: INK_DIM, italic: true } },
  // (the cards' grid, `repeat(auto-fit, minmax(340px, 1fr))`: a row that wraps, each card growing from 340)
  { at: '.cb-list', flex: true, scrolls: true, box: { direction: 'row', wrap: true, gap: 14, minHeight: 0,
    shrink: 1, overflow: 'scroll', alignItems: 'stretch' }, text: { align: 'start' } },
  {
    at: '.cb-card',
    flex: true,
    box: { direction: 'column', gap: 10, padding: [18, 20], border: 1, basis: 340, grow: 1, minWidth: 0 },
    look: (card) => ({ fill: `hsla(${hueOf(card)}, 30%, 12%, .55)`, border: `hsla(${hueOf(card)}, 45%, 45%, .6)`,
      radius: 8 }),
  },
  { at: '.cb-head', flex: true, box: { direction: 'row', alignItems: 'start', gap: 14 } },
  { at: '.cb-face', flex: true, box: { width: FACE, height: SHIELD.h, shrink: 0 } },
  { at: '.cb-badge', picture: [SHIELD.w, SHIELD.h], box: { width: SHIELD.w, height: SHIELD.h } },
  { at: '.cb-face.pictured .cb-badge', box: { display: 'none' } },
  { at: '.cb-avatar', box: { display: 'none' } },
  { at: '.cb-face.pictured .cb-avatar', box: { display: 'flex', width: FACE, height: FACE }, paint: avatar },
  { at: '.cb-names', flex: true, box: { direction: 'column', gap: 2, minWidth: 0, grow: 1, basis: 0 } },
  { at: '.cb-login', text: () => ({ face: 'display', weight: 900, size: 24, line: 1.15, color: accent() }) },
  { at: '.cb-name', text: { size: 15, color: INK } },
  { at: '.cb-role', text: { size: 14, line: 1.3, color: INK_DIM } },
  { at: '.cb-blurb', box: { margin: 0 }, text: { size: 16, line: 1.45, color: INK } },
  { at: '.cb-built', flex: true, box: { direction: 'column', gap: 2, margin: 0, padding: [0, 0, 0, 20] },
    text: { size: 15, line: 1.45, color: INK_DIM } },
  { at: '.cb-built li', before: { says: '• ', text: { color: INK_DIM } } },
  { at: '.cb-links', flex: true, box: { direction: 'row', wrap: true, justify: 'end', gap: 8,
    margin: ['auto', 0, 0, 0] } },
  { at: '.cb-link', flex: true, box: () => ({ minWidth: 84, alignItems: 'center', justify: 'center',
    minHeight: TOUCH() ? finger(44) : undefined }), text: { align: 'center' } },
  { at: '.cb-mark', box: () => ({ minWidth: 0, width: TOUCH() ? finger(44) : 48, height: 44, padding: 0 }) },
  { at: '.cb-mark svg', picture: [22, 22], box: { width: 22, height: 22 } },
  // (its words and its link a box each, so the link takes its own press: a run inside one line's words takes none)
  { at: '.cb-foot', flex: true, box: { direction: 'row', alignItems: 'center', justify: 'center', gap: 4,
    margin: 0 }, text: { size: 15, color: INK_DIM } },
  { at: '.cb-foot a', flex: true, box: () => ({ alignItems: 'center', minHeight: TOUCH() ? finger(44) : undefined }),
    text: () => ({ color: accent(), underline: true }) },
  { at: '.cb-close', box: { alignSelf: 'center', minWidth: 140 } },
  { at: '.cb-close', when: TOUCH, box: () => ({ minHeight: finger(44) }) },
];

/** The contributors' window drawn by the engine from now on, the page's own out of sight. */
export function drawContributors(): void {
  drawModal('contributors', WINDOW);
}
