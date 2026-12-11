// The chess panel drawn by the engine (ui/kit's sheet; #973), rule for rule from `_chess.scss`: down the screen's right
// side with nothing dimmed (an upright screen's a sheet at its foot), its X in the corner, the title and what stands,
// the four views in a row each with its key's cap (none on touch), one list (someone to play, the stakes and what can
// be staked as cards edged in their rarity's colour, the one staked gold; the moves as rows), a pawn's promotion, what's
// said and the buttons. The page's `#chess` is `chess.ts`'s markup, written and listened to there. Sizes are px of the
// lobby's scale. Not drawn: a key cap's thicker foot.
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { HELP_TEXT } from '../../helpTextSheet';
import { drawModal, finger } from '../../modalSheet';
import { FRAME, INK, INK_DIM, alpha } from '../../kit/theme';
import { colourOf } from '../../curioPictureSheet';
import { uiScales } from '../../scale';
import type { Sheet } from '../../kit/sheet';
import type { PanelStyle } from '../../../engine/ui';

/** an upright screen (`orientation: portrait`): a sheet at the foot */
const UPRIGHT = mediaQuery('(orientation: portrait)');
/** an upright phone (`(orientation: portrait) and (max-width: 600px)`): the parts smaller */
const PHONE = mediaQuery('(orientation: portrait) and (max-width: 600px)');
const GOLD = '#ffd27a';
const PALE = '#ffe7b0';
/** a card's edge where it has no rarity (someone to play) */
const PLAIN = '#b9a27a';
/** the band the touch buttons take over a sideways screen's right side (css px: `padding-top: 58px`) */
const TOUCH_TOP = 58;

/** A card's colour (`--rc`): its rarity's, else plain. */
const cardColour = (element: Element): string => {
  const c = colourOf(element, '--rc');
  return c === INK_DIM ? PLAIN : c;
};

/** Whether the panel stands under the touch buttons (touch, held sideways). */
const underButtons = (): boolean => TOUCH() && !UPRIGHT();

/** The panel's box: its width, its most height and its margin, as the page's media queries have them. */
function panelBox(): PanelStyle {
  const k = uiScales.ui;
  const [w, h] = [innerWidth / k, innerHeight / k];
  if (PHONE()) return { width: Math.min(560, w - 16), maxHeight: h * 0.56, margin: 8, gap: 5, padding: [26, 12, 8, 12] };
  if (UPRIGHT()) return { width: Math.min(560, w - 16), maxHeight: h * 0.5, margin: 8, gap: 8, padding: [44, 20, 16, 20] };
  const top = underButtons() ? TOUCH_TOP / k : 0;
  if (SHORT()) {
    return { width: Math.min(400, w * 0.46), maxHeight: h - top - (top ? 16 : 12), margin: 6, gap: 4,
      padding: [26, 12, 8, 12] };
  }
  return { width: Math.min(400, w * 0.4), maxHeight: h - top - (top ? 16 : 24), margin: 12, gap: 8,
    padding: [44, 20, 16, 20] };
}

/** The panel down the right side (a sheet at an upright screen's foot), nothing dimmed, its X, title and status. */
const PANEL: Sheet = [
  ...HELP_TEXT,
  { at: '#chess', hits: false, look: { fill: 'transparent' }, box: () => ({
    ...(UPRIGHT() ? { justify: 'end', alignItems: 'center' } : { justify: 'center', alignItems: 'end' }),
    padding: [underButtons() ? TOUCH_TOP / uiScales.ui : 0, 0, 0, 0] }) },
  { at: '.ch-box', hits: true, scrolls: false, box: () => ({ ...panelBox(), overflow: 'hidden',
    ...(TOUCH() && !SHORT() && !PHONE() ? { padding: [finger(50), 20, 16, 20] } : {}) }),
    text: { align: 'start' } },
  {
    at: '.ch-x',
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
  { at: '.ch-box .ch-title', box: { margin: 0, shrink: 0 },
    text: () => ({ size: SHORT() || PHONE() ? 18 : 26, line: 1.1, align: 'start' }) },
  { at: '.ch-status', box: { margin: 0, shrink: 0, minHeight: 14 * 1.35 * 2 },
    text: () => ({ size: SHORT() || PHONE() ? 13 : 14, line: 1.35, color: INK, align: 'start' }) },
];

/** The four views in a row, the one shown lit, each with its key's cap. */
const VIEWS: Sheet = [
  { at: '.ch-views', flex: true, box: { direction: 'row', gap: 6, shrink: 0 } },
  {
    at: '.ch-view',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', justify: 'center', alignItems: 'center', gap: 5, padding: [0, 4], border: 1,
      grow: 1, basis: 0, minWidth: 0, height: TOUCH() ? finger(44) : 30 }),
    look: { fill: 'rgba(255,255,255,.04)', border: alpha(FRAME, 0.35), radius: 3 },
    text: { size: 13, line: 1, color: PALE, align: 'center', whole: true },
    hover: { look: { fill: 'rgba(255,231,176,.1)', border: GOLD } },
  },
  { at: '.ch-view.on', look: { fill: alpha(GOLD, 0.14), border: GOLD, radius: 3 }, ring: GOLD },
  { at: '.ch-key', flex: true, box: () => ({ display: TOUCH() ? 'none' : 'flex', minWidth: 15, height: 16,
    padding: [0, 3], border: 1, alignItems: 'center', justify: 'center', shrink: 0 }),
    look: { fill: 'rgba(0,0,0,.45)', border: alpha(FRAME, 0.6), radius: 3 },
    text: { size: 10, weight: 600, line: 1, color: PALE, align: 'center', whole: true } },
];

/** The list: who to play, the stakes and what can be staked, the moves; scrolled past what the panel leaves. */
const LIST: Sheet = [
  { at: '.ch-list', flex: true, scrolls: true, box: { direction: 'column', gap: 6, overflow: 'scroll', minHeight: 0,
    shrink: 1, padding: 1 } },
  { at: '.ch-sub', box: { margin: [4, 0, 0, 0], shrink: 0 },
    text: { size: 12, upper: true, spacing: 0.72, color: INK_DIM, align: 'start' } },
  { at: '.ch-none', box: { margin: 0, shrink: 0 }, text: { size: 13, italic: true, color: INK_DIM, align: 'start' } },
  {
    at: '.ch-card',
    flex: true,
    hits: true,
    box: () => ({ direction: 'column', gap: 2, padding: [6, 8], border: 1, minWidth: 0, shrink: 0,
      minHeight: TOUCH() ? finger(44) : 0, justify: 'center' }),
    look: (element) => ({ fill: 'rgba(255,255,255,.03)', border: alpha(cardColour(element), 0.5), radius: 3 }),
    text: { color: INK, align: 'start' },
    hover: { look: { fill: 'rgba(255,231,176,.08)' } },
  },
  { at: '.ch-card.on', look: { fill: alpha(GOLD, 0.12), border: GOLD, radius: 3 }, ring: GOLD },
  { at: '.ch-card.theirs', hover: { look: { fill: 'rgba(255,255,255,.03)' } } },
  { at: '.ch-name', text: (element) => ({ size: 14, line: 1.2, color: cardColour(element) === PLAIN ? PALE
    : cardColour(element), align: 'start' }) },
  { at: '.ch-what', text: { size: 12, color: INK_DIM, align: 'start' } },
  { at: '.ch-move', flex: true, box: { direction: 'row', gap: 6, shrink: 0 },
    text: { size: 14, line: 1.5, color: PALE, align: 'start', whole: true } },
  { at: '.ch-move > span', box: { grow: 1, basis: 0, minWidth: 0 } },
  { at: '.ch-move > .ch-n', box: { grow: 0, width: 34, shrink: 0 }, text: { size: 14, line: 1.5, color: INK_DIM } },
  { at: '.ch-last', text: { size: 14, line: 1.5, weight: 700, color: GOLD } },
];

/** A pawn's promotion, what's said and the buttons. */
const FOOT: Sheet = [
  { at: '.ch-promo', flex: true, box: { direction: 'row', wrap: true, alignItems: 'center', justify: 'center', gap: 6,
    shrink: 0 } },
  { at: '.ch-promo-said', text: { size: 13, color: INK_DIM } },
  { at: '.ch-pick', box: () => ({ minWidth: 0, padding: [6, 10], ...(TOUCH() ? { minHeight: finger(44) } : {}) }) },
  { at: '.ch-said', box: () => ({ margin: 0, shrink: 0, minHeight: (SHORT() || PHONE() ? 13 : 14) * 1.35 * 2 }),
    text: () => ({ size: SHORT() || PHONE() ? 13 : 14, line: 1.35, color: PALE, align: 'center' }) },
  { at: '.ch-row', flex: true, box: () => ({ direction: 'row', justify: 'center', alignItems: 'center',
    gap: SHORT() ? 10 : 12, minHeight: 40, shrink: 0 }) },
  { at: ':is(.ch-row .btn, .ch-row .link)', when: TOUCH, box: () => ({ minHeight: finger(44) }) },
  { at: '.ch-b2', box: { minWidth: 130 } },
];

/** The chess panel drawn by the engine from now on, the page's out of sight. */
export function drawChess(): void {
  drawModal('chess', [...PANEL, ...VIEWS, ...LIST, ...FOOT]);
}

/** The panel's box on the screen as the sheet lays it out (css px), drawn or not yet: the room it leaves the view. */
export function chessBox(): { left: number; top: number } {
  const k = uiScales.ui;
  const box = panelBox();
  const width = (box.width as number) * k;
  const margin = (box.margin as number) * k;
  if (!UPRIGHT()) return { left: innerWidth - width - margin, top: 0 };
  return { left: 0, top: innerHeight - (box.maxHeight as number) * k - margin };
}
