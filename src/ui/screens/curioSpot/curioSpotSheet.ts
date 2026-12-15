// A display spot's panel drawn by the engine (ui/kit's sheet; #973), rule for rule from `_curioSpot.scss`: down the
// screen's right side with nothing dimmed (an upright screen's a sheet at its foot), its X in the corner, the spot's
// name between its arrows, the curio on the spot as its card (its picture beside its name in its rarity's colour, its
// rarity and story) or the spot empty, the curios owned as small cards edged in their rarity's colour (the one chosen
// gold, a special one ringed in its own), what's said and the buttons. The page's `#curio-spot` is `curioSpot.ts`'s
// markup, written and listened to there as before. Sizes are px of the lobby's scale. Not drawn: the special panel's
// glow, a key cap's thicker foot.
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { HELP_TEXT } from '../../helpTextSheet';
import { drawModal, finger } from '../../modalSheet';
import { FRAME, INK, INK_DIM, alpha } from '../../kit/theme';
import { colourOf, curioPicture } from '../../curioPictureSheet';
import { uiScales } from '../../scale';
import type { Panel } from '../../kit/panel';
import type { Sheet } from '../../kit/sheet';
import type { PanelStyle } from '../../../engine/ui';

/** How the camera flies from spot to spot and back to the hero, as a film's camera moves (`curioSpot.ts`; from the
 *  owner: "make transitions from one curio to another, and back to player more cinematic and less jarring", "motion
 *  should be smoooth like a movie"): each flight's time grows with its way (`least` s, `perMetre` more a metre, at
 *  most `most`: a neighbour on the mantel in some 0.9 s, across the room 1.4; and a turn no faster than `turnPerSecond`
 *  degrees a second on the whole, up to `turnMost` s: half round, 2.6 s, its fastest 2.2 degrees a frame), on a quintic, gathering speed and
 *  settling with no kick (`core/flight.ts`), to another piece of furniture pulled back into the room and a little up
 *  at its middle and in again (`arc`: half a metre out a metre flown, up to 1.8; from the owner, "when moving from
 *  bookcase to near bed, zoom out and in on the new location, dragging cam against the wall does not look good"),
 *  along one piece's row straight (`Shot.straight`); the glide back to the hero takes `leave` s, a
 *  crane's move back off the spot and up over the room. Before it, 0.5 s on a cubic in a straight line and 0.55 s back
 *  (Victor's review of #1321: "cancelling out of curio placement view is abrupt and not pleasant. Same with moving
 *  between curios"). `cardOut`: how long the card fades out as it closes (the kit's ease on it). */
export const SPOT_EASE = {
  flight: { least: 0.8, perMetre: 0.15, most: 1.4, turnPerSecond: 70, turnMost: 2.6 },
  arc: { out: 0.5, outMost: 1.8, up: 0.12, upMost: 0.5 },
  leave: 1.05,
  cardOut: 0.25,
  /** for a harness's canary (tools/lab `decor --ease`): every flight as before it (0.5 s, straight, 0.55 s back) */
  plain: false,
  /** for a harness's canary (tools/lab `decor --ease`): every move and close at once, as reduced motion has them */
  snaps: false,
};

/** an upright screen (`orientation: portrait`): a sheet at the foot */
const UPRIGHT = mediaQuery('(orientation: portrait)');
/** an upright phone (`(orientation: portrait) and (max-width: 600px)`): the parts smaller, the cards one a row */
const PHONE = mediaQuery('(orientation: portrait) and (max-width: 600px)');
const GOLD = '#ffd27a';
const PALE = '#ffe7b0';
/** a card's least width and the gap between cards (`repeat(auto-fill, minmax(150px, 1fr))`, `gap: 6px`) */
const CARD = { least: 150, gap: 6 };
/** the band the touch buttons take over a sideways screen's right side (css px: `padding-top: 58px`) */
const TOUCH_TOP = 58;

/** The curio's colour on the spot (`--c`), a curio's own (`--rc`). */
const spotColour = (element: Element): string => colourOf(element, '--c');
const rarityOf = (element: Element): string => colourOf(element, '--rc');

/** Whether the panel stands under the touch buttons (touch, held sideways). */
const underButtons = (): boolean => TOUCH() && !UPRIGHT();

/** A card's width: as many to a row as `auto-fill` fits at their least, sharing the row; one a row on a phone. */
function cardWidth(list: Panel | null): number {
  const room = (list?.rect()?.w ?? 0) / uiScales.ui - 2;
  const n = PHONE() ? 1 : Math.max(1, Math.floor((room + CARD.gap) / (CARD.least + CARD.gap)));
  return Math.max(0, (room - CARD.gap * (n - 1)) / n - 0.01);
}

/** The panel's box: its width, its most height and its margin, as the page's media queries have them. */
function panelBox(): PanelStyle {
  const k = uiScales.ui;
  const [w, h] = [innerWidth / k, innerHeight / k];
  // (the top band 44 px at every layout, a finger's 50 on touch, for the X: 26 on a short screen and an upright phone,
  // the X lay over the next spot's arrow, on main too)
  if (PHONE()) return { width: Math.min(560, w - 16), maxHeight: h * 0.56, margin: 8, gap: 5, padding: [44, 12, 8, 12] };
  if (UPRIGHT()) return { width: Math.min(560, w - 16), maxHeight: h * 0.5, margin: 8, gap: 8, padding: [44, 20, 16, 20] };
  const top = underButtons() ? TOUCH_TOP / k : 0;
  if (SHORT()) {
    return { width: Math.min(400, w * 0.46), maxHeight: h - top - (top ? 16 : 12), margin: 6, gap: 4,
      padding: [44, 12, 8, 12] };
  }
  return { width: Math.min(400, w * 0.4), maxHeight: h - top - (top ? 16 : 24), margin: 12, gap: 8,
    padding: [44, 20, 16, 20] };
}

/** The panel's padding on touch: its top band a finger's height and a margin (`body.touch .cs-box`). */
function touchPadding(): [number, number, number, number] {
  return SHORT() || PHONE() ? [finger(50), 12, 8, 12] : [finger(50), 20, 16, 20];
}

/** The panel down the right side (a sheet at an upright screen's foot), nothing dimmed, and its X. */
const PANEL: Sheet = [
  ...HELP_TEXT,
  { at: '#curio-spot', hits: false, look: { fill: 'transparent' }, box: () => ({
    ...(UPRIGHT() ? { justify: 'end', alignItems: 'center' } : { justify: 'center', alignItems: 'end' }),
    padding: [underButtons() ? TOUCH_TOP / uiScales.ui : 0, 0, 0, 0] }) },
  { at: '.cs-box', hits: true, scrolls: false, box: () => ({ ...panelBox(), overflow: 'hidden',
    ...(TOUCH() ? { padding: touchPadding() } : {}) }),
    text: { align: 'start' }, ease: SPOT_EASE.cardOut },
  // (closing, it fades out and takes no pointer, the room's view gliding back behind it: `cardAway` in curioSpot.ts)
  { at: '#curio-spot.leaving .cs-box', shut: true, look: { opacity: 0, keepsTexts: true } },
  { at: '#curio-spot.special .cs-box', look: (element) => ({ border: spotColour(element) }) },
  {
    at: '.cs-x',
    flex: true,
    hits: true,
    box: () => {
      const side = TOUCH() ? finger(44) : 34;
      return { position: 'absolute', inset: TOUCH() ? [2, 4, 'auto', 'auto'] : [6, 8, 'auto', 'auto'], width: side,
        height: side, minWidth: 0, padding: [0, 0, 2, 0], border: 2, alignItems: 'center', justify: 'center' };
    },
    look: { fill: '#a3241c', border: '#4a120d', radius: 6, shadow: { blur: 6, y: 2, color: 'rgba(0,0,0,.45)' } },
    text: { size: 26, weight: 700, line: 1, color: '#fbf1d6', align: 'center' },
    hover: { look: { fill: '#c02c22' }, text: { color: '#fff' } },
  },
];

/** The spot's name between its arrows, each with its key's cap (none on touch). */
const SPOT: Sheet = [
  { at: '.cs-spot', flex: true, box: { direction: 'row', alignItems: 'center', gap: 8, shrink: 0 },
    text: { size: 12, upper: true, spacing: 0.96, color: INK_DIM, align: 'center' } },
  { at: '.cs-spot-name', box: { grow: 1, basis: 0, minWidth: 0 } },
  {
    at: '.cs-step',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', justify: 'center', alignItems: 'center', gap: 5, padding: 0, border: 1,
      minWidth: 0, width: TOUCH() ? finger(44) : 50, height: TOUCH() ? finger(44) : 28, shrink: 0 }),
    look: { fill: 'rgba(255,255,255,.04)', border: alpha(FRAME, 0.35), radius: 3 },
    text: { size: 12, line: 1, color: PALE, upper: false, spacing: 0 },
    hover: { look: { fill: 'rgba(255,231,176,.1)', border: GOLD } },
  },
  { at: '.cs-step.off', hits: false, look: { opacity: 0 } },
  { at: '.cs-key', flex: true, box: () => ({ display: TOUCH() ? 'none' : 'flex', minWidth: 15, height: 16,
    padding: [0, 3], border: 1, alignItems: 'center', justify: 'center', shrink: 0 }),
    look: { fill: 'rgba(0,0,0,.45)', border: alpha(FRAME, 0.6), radius: 3 },
    text: { size: 10, weight: 600, line: 1, color: PALE, upper: false, spacing: 0, align: 'center', whole: true } },
  { at: '.cs-num', box: { position: 'absolute', inset: [2, 'auto', 'auto', 2] } },
];

/** The curio on the spot as its card, or the spot empty. */
const CARD_ON_SPOT: Sheet = [
  { at: '.cs-top', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: SHORT() || PHONE() ? 8 : 12,
    shrink: 0 }) },
  { at: '.cs-pic', box: () => {
    const side = SHORT() || PHONE() ? 56 : 96;
    return { width: side, height: side, border: 1, shrink: 0 };
  }, look: (element) => ({ border: alpha(spotColour(element), 0.55), radius: 4 }), paint: curioPicture },
  { at: '.cs-pic.bare', look: { fill: 'rgba(255,255,255,.015)', border: alpha(FRAME, 0.35), dash: 4, radius: 4 } },
  { at: '#curio-spot.special .cs-pic', look: (element) => ({ border: spotColour(element), radius: 4 }) },
  { at: ':is(.cs-pic, .cs-ipic) img', box: { display: 'none' } },
  { at: '.cs-about', flex: true, box: { direction: 'column', gap: 3, minWidth: 0, grow: 1, basis: 0 } },
  { at: '.cs-box .cs-name', box: { margin: 0 },
    text: (element) => ({ size: SHORT() ? 16 : PHONE() ? 17 : 21, line: 1.15, align: 'start',
      color: spotColour(element) }) },
  { at: '.cs-rarity', text: { size: 13, color: INK_DIM } },
  { at: '.cs-line', box: () => ({ margin: 0, minHeight: 13 * 1.35 * 3, display: SHORT() || PHONE() ? 'none' : 'flex' }),
    text: { size: 13, italic: true, line: 1.35, color: INK_DIM, align: 'start' } },
];

/** The curios owned: what the panel leaves, scrolled past that; what's said, the buttons. */
const OWNED: Sheet = [
  { at: '.cs-head', flex: true, box: { direction: 'row', justify: 'between', alignItems: 'end', gap: 8, shrink: 0 } },
  { at: '.cs-side', text: { size: 12, upper: true, spacing: 0.72, color: INK_DIM } },
  { at: '.cs-count', text: { size: 12, color: INK_DIM, whole: true } },
  { at: '.cs-pieces', flex: true, scrolls: true, box: { direction: 'row', wrap: true, gap: CARD.gap,
    alignContent: 'start', overflow: 'scroll', minHeight: 0, shrink: 1, padding: 1 } },
  {
    at: '.cs-item',
    flex: true,
    hits: true,
    box: (_element, list) => ({ direction: 'column', justify: 'center', alignItems: 'start', gap: 2,
      width: cardWidth(list), minWidth: 0,
      minHeight: Math.max(60, TOUCH() ? finger(44) : 0), padding: [4, 6, 4, 6 + 42 + 8], border: 1 }),
    look: (element) => ({ fill: ['#2d231b', '#171314'], border: alpha(rarityOf(element), 0.55), radius: 5 }),
    text: { color: INK, align: 'start' },
    hover: { look: { fill: 'rgba(255,231,176,.08)' } },
  },
  { at: '.cs-item.here', look: (element) => ({ fill: 'rgba(255,231,176,.06)',
    border: alpha(rarityOf(element), 0.5), radius: 3 }) },
  { at: '.cs-item.special', look: (element) => ({ fill: 'rgba(255,255,255,.03)', border: rarityOf(element),
    radius: 3 }) },
  // (chosen: a gold edge whatever its rarity, as the buy card's pieces)
  { at: '.cs-item.picked', look: { fill: ['#543914', '#2a1b10'], border: GOLD, radius: 5 }, ring: GOLD },
  { at: '.cs-ipic', box: { position: 'absolute', inset: ['50%', 'auto', 'auto', 6], margin: [-21, 0, 0, 0],
    width: 42, height: 42 }, paint: curioPicture },
  { at: '.cs-item.special .cs-ipic', ring: (element) => rarityOf(element) },
  { at: '.cs-iname', text: { size: 13, line: 1.15, color: PALE, align: 'start' } },
  { at: '.cs-where', text: { size: 11, color: INK_DIM, whole: true } },
  { at: '.cs-item.here .cs-where', text: (element) => ({ size: 11, color: rarityOf(element), whole: true }) },
  { at: '.cs-none', box: { width: '100%', margin: 0, padding: [12, 0, 0, 0] },
    text: { size: 14, color: INK_DIM, align: 'center' } },
  { at: '.cs-said', box: () => ({ margin: 0, shrink: 0, minHeight: SHORT() || PHONE() ? 13 * 1.35 * 2 : 14 * 1.35 * 3 }),
    text: () => ({ size: SHORT() || PHONE() ? 13 : 14, line: 1.35, color: PALE, align: 'center' }) },
  { at: '.cs-row', flex: true, box: () => ({ direction: 'row', justify: 'center', alignItems: 'center',
    gap: SHORT() ? 10 : 14, minHeight: 40, shrink: 0 }) },
  { at: ':is(.cs-row .btn, .cs-row .link)', when: TOUCH, box: () => ({ minHeight: finger(44) }) },
  { at: '.cs-place', box: { minWidth: 150 } },
  // (Put away on an empty spot: out of sight, its room kept so the row never moves)
  { at: '.cs-store.bare', hits: false, look: { opacity: 0 } },
];

/** The display spot's panel drawn by the engine from now on, the page's out of sight. */
export function drawCurioSpot(): void {
  drawModal('curio-spot', [...PANEL, ...SPOT, ...CARD_ON_SPOT, ...OWNED]);
}

/** The panel's box on the screen as the sheet lays it out (css px), drawn or not yet: the room it leaves the view. */
export function curioSpotBox(): { left: number; top: number } {
  const k = uiScales.ui;
  const box = panelBox();
  const width = (box.width as number) * k;
  const margin = (box.margin as number) * k;
  if (!UPRIGHT()) return { left: innerWidth - width - margin, top: 0 };
  return { left: 0, top: innerHeight - (box.maxHeight as number) * k - margin };
}
