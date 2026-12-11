// A talk with the village's folk drawn by the engine (ui/kit's sheet; #973), rule for rule from `_talk.scss`: the
// card at the screen's foot under a shade towards it, his face in its oval (`folkFaceSheet.ts`) beside his name and
// lines, and under them the replies, what's got in one row and what can be asked about in one under it, each with its
// number's key, the one the keys are on lit as a hover is. Short screens: all smaller; upright phones: one reply to a
// row. The card is `talk.ts`'s markup, written and bound there as before. Sizes are px of the lobby's scale.
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { FOLK_FACE, faceBox } from '../../folkFaceSheet';
import { FRAME, INK, INK_DIM, WELL, alpha } from '../../kit/theme';
import { safeInsets } from '../../kit/safeArea';
import { columnOf } from '../../savesGrid';
import { uiScales } from '../../scale';
import type { Painted, Sheet } from '../../kit/sheet';

/** a phone held upright (`max-width: 560px`) */
const UPRIGHT_PHONE = mediaQuery('(max-width: 560px)');
/** a reply's words, and its key lit */
const REPLY = '#ffe7b0';
const KEY_LIT = '#1a120c';
/** the shade towards the screen's foot, painted this small and stretched (it's a smooth gradient) */
const SHADE_SIZE: [number, number] = [8, 64];

/** How many to the reply's row: as many as its list has (three at most), none half empty; one on an upright phone. */
const inRow = (reply: Element): number =>
  UPRIGHT_PHONE() ? 1 : Math.min(reply.parentElement!.classList.contains('tk-chat') ? 4 : 3, reply.parentElement!.children.length);

/** The shade over the room, clear to 40% of the way down, then darkening to the foot. */
function shade(): Painted {
  const [w, h] = SHADE_SIZE;
  return {
    key: 'talk shade',
    size: SHADE_SIZE,
    paint: (c) => {
      const fade = c.createLinearGradient(0, 0, 0, h);
      fade.addColorStop(0.4, 'rgba(0,0,0,0)');
      fade.addColorStop(1, 'rgba(0,0,0,.6)');
      c.fillStyle = fade;
      c.fillRect(0, 0, w, h);
    },
  };
}

/** The ×'s size: a finger's on touch; and the room his name and words leave it. */
const closeSize = (): number => (TOUCH() ? Math.max(40, 36 / uiScales.ui) : 32);
const closeRoom = (): number => closeSize() + 4;
/** The gap between replies. */
const gap = (): number => (SHORT() ? 4 : 6);

/** The face's size: the card's, the short screen's or the upright phone's. */
function faceSize(): [number, number] {
  if (SHORT()) return [52, 61];
  return UPRIGHT_PHONE() ? [56, 65] : [72, 84];
}

/** The card, his face, name and lines. */
const CARD: Sheet = [
  ...FOLK_FACE,
  { at: '#talk', box: () => ({ justify: 'end', width: innerWidth / uiScales.ui, height: innerHeight / uiScales.ui,
    padding: [0, 0, (safeInsets().bottom + innerHeight * 0.02) / uiScales.ui, 0] }),
  look: { fill: 'rgba(0,0,0,0)' }, paint: shade },
  { at: '.tk-box', box: () => ({ position: 'relative', width: 820, direction: 'column', alignItems: 'stretch',
    gap: SHORT() ? 6 : 10, overflow: 'hidden', padding: SHORT() ? [8, 12, 10, 12] : [14, 18, 16, 18] }),
  text: { align: 'start' } },
  { at: '.tk-close', box: () => ({ position: 'absolute', inset: [6, 8, 'auto', 'auto'], width: closeSize(),
    height: closeSize(), padding: 0 }),
    text: { size: 26, line: 1, color: INK_DIM }, hover: { text: { color: INK } } },
  // his face, name and words
  { at: '.tk-head', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: SHORT() ? 10 : 14,
    shrink: 0 }) },
  { at: '.tk-portrait', box: () => faceBox(...faceSize()) },
  { at: '.tk-words', flex: true, box: () => ({ direction: 'column', gap: SHORT() ? 2 : 4, grow: 1, basis: 0,
    minWidth: 0 }) },
  { at: '.tk-plate', flex: true, box: () => ({ direction: 'row', wrap: true, alignItems: 'center', gap: [0, 9],
    padding: [0, closeRoom(), 0, 0] }) },
  { at: '.tk-name', text: () => ({ face: 'display', weight: 900, size: SHORT() ? 12 : 15, line: 1.2,
    spacing: 0.3, color: accent() }) },
  { at: '.tk-title', text: () => ({ italic: true, size: SHORT() ? 10 : 12, line: 1.2, color: INK_DIM }) },
  { at: '.tk-says', flex: true, scrolls: true, box: () => ({ direction: 'column', overflow: 'scroll',
    padding: [0, closeRoom(), 0, 0], shrink: 0, maxHeight: (innerHeight * (SHORT() ? 0.28 : 0.3)) / uiScales.ui }) },
  { at: '.tk-says p', box: () => ({ margin: [0, 0, SHORT() ? 2 : 4, 0], shrink: 0 }),
    text: () => ({ size: SHORT() ? 15 : 18, line: SHORT() ? 1.3 : 1.35, color: INK }) },
  { at: '.tk-says p:last-child', box: { margin: 0 } },
];

/** The replies: framed rows, each its key; a thing to choose its name over what it gives. */
const REPLIES: Sheet = [
  { at: '.tk-body', flex: true, box: () => ({ direction: 'column', gap: SHORT() ? 6 : 10, shrink: 0 }) },
  { at: '.tk-group', flex: true, box: () => ({ direction: 'column', gap: SHORT() ? 3 : 5, shrink: 0 }) },
  { at: '.tk-label', text: () => ({ face: 'display', weight: 700, size: SHORT() ? 10 : 11, line: 1, spacing: 1.5, color: INK_DIM }) },
  { at: '.tk-replies', flex: true, box: () => ({ direction: 'row', wrap: true, gap: gap(), shrink: 0 }) },
  { at: '.tk-chat', flex: true, box: () => ({ direction: 'row', wrap: true, gap: gap(), shrink: 0 }) },
  {
    at: '.tk-reply',
    flex: true,
    box: (element, round) => ({ direction: 'row', alignItems: 'center', justify: 'start', gap: 9, border: [1, 1, 1, 3],
      width: columnOf(round, inRow(element), gap()),
      padding: SHORT() ? [4, 8] : [6, 10],
      minHeight: TOUCH() ? Math.max(40, 36 / uiScales.ui) : SHORT() ? 34 : 40 }),
    look: { fill: 'rgba(255,255,255,.03)', border: alpha(FRAME, 0.45), radius: 3 },
    text: () => ({ weight: 500, size: SHORT() ? 14 : 16, line: 1.25, color: REPLY, align: 'start' }),
    hover: { look: { fill: 'rgba(255,231,176,.1)' } },
  },
  { at: '.tk-reply.chat', text: () => ({ weight: 500, size: SHORT() ? 14 : 16, line: 1.25, color: INK, align: 'start' }) },
  { at: '.tk-reply.main', look: () => ({ fill: 'rgba(255,231,176,.09)', border: accent() }) },
  { at: '.tk-reply.leave', look: { fill: 'rgba(0,0,0,0)' }, text: () => ({ weight: 500, size: SHORT() ? 14 : 16, line: 1.25, color: INK_DIM, align: 'start' }) },
  { at: '.tk-reply.focus', look: () => ({ fill: 'rgba(255,231,176,.1)', border: accent() }) },
  { at: '.tk-reply .tx', box: { grow: 1, basis: 0, minWidth: 0 } },
  { at: '.tk-reply.choice .tx', flex: true, box: { direction: 'column', gap: 2, grow: 1, basis: 0, minWidth: 0 } },
  { at: '.tk-reply .note', text: () => ({ size: SHORT() ? 12 : 14, line: 1.25, color: INK_DIM }) },
  { at: '.tk-reply .k', box: { shrink: 0, minWidth: 22, padding: [1, 5], border: 1 },
    look: { fill: 'rgba(0,0,0,.35)', border: FRAME, radius: 2 },
    text: () => ({ face: 'display', weight: 700, size: 12, color: accent(), align: 'center', whole: true }) },
  { at: '.tk-reply.main .k', look: () => ({ fill: accent() }), text: { color: KEY_LIT } },
  { at: '.tk-reply.focus .k', look: () => ({ fill: accent() }), text: { color: KEY_LIT } },
];

export const TALK: Sheet = [...CARD, ...REPLIES];
