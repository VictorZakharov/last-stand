// The curios' placement menu drawn by the engine (ui/kit's sheet; #973), rule for rule from `_curios.scss`: Auto-place,
// the title and the count across its top; step 1, the curios owned as cards (a picture in its rarity's edge, where it
// stands as a badge over its foot, its name under it, its tick for Auto-place in its corner) in an area two rows tall
// that scrolls, "More below" in a band under it; step 2, the room's walls drawn (`curiosRoom.ts`'s SVG) with a marker on
// each display spot; what's said and the buttons; the replace warning over the box. On a phone the steps are two tabs
// over one panel. A curio's picture by a card or a marker (`.cu-peek`) and a dragged card's (`.cu-ghost`) are placed by
// `curios.ts` in window px. The page's `#curios` is its markup, written and listened to there as before. Sizes are px of
// the lobby's scale. Not drawn: the picked card's and marker's glow, Auto-place's shadow.
import { reducedMotion } from '../../kit/motion';
import { homeArt } from '../../homeArt';
import { guideDoor, guideSeal, ruleLine } from '../../pauseArt';
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { welcomeArt } from './curiosWelcome';
import { HELP_TEXT } from '../../helpTextSheet';
import { drawModal, finger } from '../../modalSheet';
import { ACCENT, FRAME, HIGHLIGHT, INK, INK_DIM, alpha } from '../../kit/theme';
import { colourOf } from '../../curioPictureSheet';
import { runsOnTheClock } from '../../kit/sheetDirty';
import { uiScales } from '../../scale';
import type { Panel } from '../../kit/panel';
import type { Painted, Sheet } from '../../kit/sheet';
import type { Length } from '../../../engine/ui';

/** an upright screen (`orientation: portrait`): the room's walls one under another */
const UPRIGHT = mediaQuery('(orientation: portrait)');
/** an upright phone (`(orientation: portrait) and (max-width: 600px)`) */
const PHONE = mediaQuery('(orientation: portrait) and (max-width: 600px)');
/** a phone's layouts, the steps two tabs over one panel (as curios.ts `TABBED`) */
const TABBED = mediaQuery('(max-height: 520px), (orientation: portrait) and (max-width: 600px)');
/** a narrow screen (`max-width: 560px`): the two buttons share the row */
const NARROW = mediaQuery('(max-width: 560px)');
const GOLD = '#ffd27a';
const PALE = '#ffe7b0';
/** a card's size and the gap between cards (`repeat(auto-fill, 96px)`, `grid-auto-rows: 118px`, `gap: 8px`) */
const CARD = {
  get w() { return PHONE() ? 152 : 96; },
  get h() { return PHONE() ? 184 : 118; },
  get art() { return PHONE() ? 128 : 72; },
  gap: 8,
};
/** the cards' area's padding (`2px 4px 2px 2px`) */
const PIECES_PAD = { top: 2, right: 4, bottom: 2, left: 2 };
/** the band under the cards kept for "More below" (px) */
const MORE_BAND = 18;
/** a heading's height, and a tab's on a phone's layout (px) */
const HEAD = { plain: 24, tab: 30 };
const WELL = ['#2a2420', '#0c0a09'] as const;

/** The window's height in px of the lobby's scale, `share` of it. */
const windowHeight = (share: number): number => (innerHeight * share) / uiScales.ui;
/** A number the page writes as a custom property in px (`--room-w`), or `fallback`. */
function pxOf(element: Element | null, name: string, fallback: number): number {
  const value = parseFloat((element as HTMLElement | null)?.style.getPropertyValue(name) ?? '');
  return Number.isFinite(value) ? value : fallback;
}
/** A curio's colour round a card, a marker, the peek or the ghost (`--c`). */
const curioColour = (element: Element): string => colourOf(element, '--c');
/** CSS's `clamp(least, value, most)`. */
const clamp = (least: number, value: number, most: number): number => Math.max(least, Math.min(value, most));
/** A place the page writes as a transform (`translate(Xpx, Ypx)`), in px of the lobby's scale. */
function translated(element: Element): [number, number] {
  const found = /translate\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec((element as HTMLElement).style.transform);
  return found ? [Number(found[1]) / uiScales.ui, Number(found[2]) / uiScales.ui] : [0, 0];
}

/** The box's width: as wide as the room's walls in one row, within the window. */
function boxWidth(box: Element): number {
  const room = pxOf(box, '--room-w', 960);
  return Math.min((innerWidth * 0.96) / uiScales.ui, box.classList.contains('uncollected') ? 510 : Math.max(820, room + 174));
}

/** Size the list to its cards, scrolling only when they exceed the space available. */
function piecesHeight(list: Element, round: Panel | null): number {
  const available = (round?.rect()?.w ?? 0) / uiScales.ui - PIECES_PAD.right - PIECES_PAD.left;
  const cols = Math.max(1, Math.floor((available + CARD.gap) / (CARD.w + CARD.gap)));
  const rows = Math.max(1, Math.ceil(list.childElementCount / cols));
  const limit = TABBED() ? windowHeight(0.94) - (PHONE() ? 250 : 160) - MORE_BAND : 252;
  return Math.min(rows * (CARD.h + CARD.gap) - CARD.gap + 4, limit);
}

/** The room's height: a row of its walls (two on an upright screen) within what the window leaves. */
function roomHeight(room: Element): number {
  if (PHONE()) return windowHeight(0.94) - 250;
  if (SHORT()) return windowHeight(0.94) - 160;
  const row = pxOf(room, '--room-h', 240);
  if (UPRIGHT()) return clamp(246, windowHeight(0.94) - 465, row * 2 + 18);
  const pieces = room.closest('.cu-cols')?.querySelector('.cu-pieces');
  const single = pieces && pieces.childElementCount * (CARD.w + CARD.gap) <= boxWidth(room.closest('.cu-box')!) - 52;
  return clamp(246, windowHeight(0.94) - (single ? 357 : 487), row + 8);
}

/** the room's padding and the gap between its rows of walls (px) */
const ROOM_PAD = 2;
const ROOM_ROW_GAP = 10;

/** Centre wrapped rows only if every individual wall fits. Keep oversized walls reachable from the scroll origin. */
function roomSpread(room: Element, round: Panel | null): { justify: 'center' | 'start'; alignContent: 'start' } {
  const inner = (round?.rect()?.w ?? 0) / uiScales.ui - ROOM_PAD * 2;
  for (const wall of room.querySelectorAll<HTMLElement>('.cu-wall')) {
    const margin = wall.classList.contains('first') || wall.classList.contains('second') ? 6 : 0;
    const w = (parseFloat(wall.style.width) || 0) + 2 + margin;
    if (w > inner + 0.5) return { justify: 'start', alignContent: 'start' };
  }
  return { justify: 'center', alignContent: 'start' };
}

/** The cards' area's left padding: its columns centred as a whole (`justify-content: center` on a grid), the last row
 *  started at its left as the grid fills it. */
function piecesLeft(round: Panel | null, count: number): number {
  const inner = (round?.rect()?.w ?? 0) / uiScales.ui - PIECES_PAD.left - PIECES_PAD.right;
  const columns = Math.max(1, Math.min(count, Math.floor((inner + CARD.gap) / (CARD.w + CARD.gap))));
  const used = columns * CARD.w + (columns - 1) * CARD.gap;
  return PIECES_PAD.left + Math.max(0, (inner - used) / 2);
}

/** A curio's picture in its holder: its dark well, the picture (`scale`d about its middle, cut `round` where it's a
 *  marker's), a faint gem in its colour while it's making, or the peek's "Drawing…". */
function picturePaint(scale: number, round: boolean, dim: (element: Element) => boolean) {
  return (element: Element, w: number, h: number): Painted => {
    const image = element.querySelector<HTMLImageElement>('img');
    const making = element.classList.contains('making') || (!!image?.getAttribute('src') && !image.complete);
    const target = round && !!element.closest('.target');
    const shown = !making && !!image?.complete && !!image.naturalWidth;
    const colour = curioColour(element);
    const faint = dim(element);
    const words = making && !!element.closest('.cu-peek');
    if (making) runsOnTheClock();
    return {
      key: `cu ${w}x${h} ${round} ${target} ${scale} ${faint} ${colour} ${shown ? image!.src.slice(-24) : making ? 'making' : 'none'}`,
      paint: (c) => {
        c.save();
        c.beginPath();
        if (round) c.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        else c.roundRect(0, 0, w, h, 3);
        c.clip();
        const well = c.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, Math.hypot(w, h) * 0.5);
        well.addColorStop(0, WELL[0]);
        well.addColorStop(1, WELL[1]);
        c.fillStyle = well;
        c.fillRect(0, 0, w, h);
        if (round && !shown && !making) {
          const r = w * .14;
          c.strokeStyle = target ? GOLD : '#b69b70';
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(w/2-r, h/2); c.lineTo(w/2+r, h/2);
          c.moveTo(w/2, h/2-r); c.lineTo(w/2, h/2+r);
          c.stroke();
        }
        if (shown) {
          c.globalAlpha = faint ? 0.55 : 1;
          const [sw, sh] = [w * scale, h * scale];
          c.drawImage(image!, (w - sw) / 2, (h - sh) / 2, sw, sh);
          c.globalAlpha = 1;
        }
        c.restore();
        if (words) {
          c.fillStyle = INK_DIM;
          c.font = 'italic 12px serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('Drawing…', w / 2, h / 2);
        } else if (making) gemOutline(c, w, h, colour);
      },
    };
  };
}

/** The faint gem that holds a picture's place while it's made (`inset: 34%`, turned 45°, its colour's edge). */
function gemOutline(c: CanvasRenderingContext2D, w: number, h: number, colour: string): void {
  const [x, y] = [w / 2, h / 2];
  const r = Math.min(w, h) * 0.16 * Math.SQRT2;
  c.globalAlpha = 0.45;
  c.lineWidth = 2;
  c.strokeStyle = colour;
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r, y);
  c.lineTo(x, y + r);
  c.lineTo(x - r, y);
  c.closePath();
  c.stroke();
  c.globalAlpha = 1;
}

/** Auto-place's mark: four small squares, a diamond of them (`rotate(45deg)`), in the button's words' colour. */
function autoMark(element: Element, w: number, h: number): Painted {
  const off = !!element.closest('button')?.disabled;
  const colour = off ? INK_DIM : PALE;
  return {
    key: `auto ${w}x${h} ${colour}`,
    paint: (c) => {
      c.save();
      c.translate(w / 2, h / 2);
      c.rotate(Math.PI / 4);
      c.fillStyle = colour;
      for (const [x, y] of [[-5, -5], [1, -5], [-5, 1], [1, 1]]) c.fillRect(x, y, 4, 4);
      c.restore();
    },
  };
}

/** The box, its top row and the steps' headings (a phone's tabs). */
const FRAMEWORK: Sheet = [
  ...HELP_TEXT,
  { at: '.cu-box', box: (box) => ({ width: boxWidth(box), gap: SHORT() ? 4 : 6,
    padding: PHONE() ? [14, 12] : SHORT() ? [10, 16] : [20, 24] }), text: { align: 'start' },
    look: { fill: ['#231c17', '#110f0f'], border: '#a0804d', radius: 5 } },
  { at: '.cu-welcome', flex: true, box: () => ({ alignItems: 'center', gap: SHORT() ? 5 : 12,
    padding: SHORT() ? [2, 0, 8, 0] : [8, 0, 18, 0] }) },
  { at: '.cu-engraving', box: () => ({ width: '100%', height: SHORT() ? 84 : 166, border: 1 }),
    look: { border: '#997b49', radius: 3 }, paint: welcomeArt },
  { at: '.cu-invite', text: { face: 'display', color: PALE, size: 19, weight: 600, align: 'center' } },
  { at: '.cu-directions', box: { maxWidth: 350 }, text: { size: 15, line: 1.3, color: INK, align: 'center' } },
  { at: '.cu-box .sm-title', box: { margin: 0, shrink: 0 }, text: () => ({ size: SHORT() ? 20 : 26, align: 'center' }) },
  // (the title's row: Auto-place's cell and the count's as wide as each other, so the title stays in the middle)
  { at: '.cu-top', flex: true, box: { direction: 'row', alignItems: 'center', gap: 8, minHeight: 32 } },
  { at: '.cu-top-left', flex: true, box: { direction: 'row', justify: 'start', grow: 1, basis: 0 } },
  { at: '.cu-count', box: { grow: 1, basis: 0 }, text: { size: 13, color: PALE, align: 'end', whole: true } },
  {
    at: '.btn.cu-auto',
    flex: true,
    box: () => ({ direction: 'row', alignItems: 'center', gap: NARROW() ? 5 : 7, height: 32,
      padding: NARROW() ? [0, 9, 0, 8] : [0, 12, 0, 10] }),
    look: { fill: 'rgba(255,231,176,.05)', shadow: { blur: 4, y: 1, color: 'rgba(0,0,0,.5)' } },
    ring: alpha(ACCENT, 0.75),
    text: () => ({ size: NARROW() ? 12 : 13, spacing: 0.5, color: PALE }),
  },
  { at: '.btn.cu-auto:disabled', ring: alpha(FRAME, 0.5), text: { color: INK_DIM }, hover: { lit: 1 } },
  { at: '.cu-auto-mark', box: { width: 14, height: 14, margin: -2, shrink: 0 }, paint: autoMark },
  { at: '.cu-cols', flex: true, box: () => (TABBED()
    ? { direction: 'column', gap: 4, padding: [HEAD.tab + 4, 0, 0, 0] }
    : { direction: 'column', gap: 4 }) },
  { at: '.cu-head', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: 10, minWidth: 0,
    height: TABBED() ? HEAD.tab : HEAD.plain, padding: [0, 6], border: [0, 0, 1, 0] }),
    look: { fill: '#30271e', border: alpha(FRAME, .45) } },
  // (a phone's tabs side by side over the one panel shown: the headings laid over the columns' top)
  { at: '.cu-head-pieces', when: TABBED, box: { position: 'absolute', inset: [0, '50%', 'auto', 0],
    margin: [0, 5, 0, 0] } },
  { at: '.cu-head-spots', when: TABBED, box: { position: 'absolute', inset: [0, 0, 'auto', '50%'],
    margin: [0, 0, 0, 5] } },
  // (the tab shown marked on each heading and column by curios.ts `showTab`: the box's `on-spots` alone never
  // reached these rules as it changed)
  { at: '.cu-head.tab-on', when: TABBED,
    look: { border: ACCENT } },
  { at: '.cu-col.tab-off', when: TABBED,
    box: { display: 'none' } },
  {
    at: '.cu-tab',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', alignItems: 'center', gap: 7, height: TABBED() ? 28 : HEAD.plain, padding: 0,
      border: 0 }),
    text: { size: 12, upper: true, spacing: 0.72, color: INK_DIM, whole: true },
  },
  { at: '.cu-step', box: { width: 18, height: 18, border: 1, alignItems: 'center', justify: 'center', shrink: 0 },
    look: { border: alpha(FRAME, 0.6), radius: 9 },
    text: { size: 11, weight: 700, spacing: 0, color: INK_DIM, align: 'center' } },
  { at: '.cu-head.now .cu-tab', text: { color: ACCENT } },
  { at: '.cu-head.now .cu-step', look: { fill: ACCENT, border: ACCENT, radius: 9 }, text: { color: '#1a1206' } },
  { at: '.cu-hint', box: () => ({ margin: [0, 0, 0, 'auto'], display: TABBED() ? 'none' : 'flex', minWidth: 0,
    overflow: 'hidden' }), text: { size: 12, italic: true, color: INK_DIM, whole: true } },
  { at: '.cu-head-spots.now .cu-hint', text: { italic: false, color: PALE } },
  { at: '.cu-all', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', gap: 5,
    margin: [0, 0, 0, 'auto'] }, text: { size: 12, color: INK_DIM, whole: true } },
  { at: '.cu-all input', box: () => ({ width: TOUCH() ? 22 : 15, height: TOUCH() ? 22 : 15 }) },
];

/** Step 1: the cards in their area, "More below" under it, the nudge over it. */
const CARDS: Sheet = [
  { at: '.cu-col', flex: true, box: { direction: 'column', minWidth: 0 } },
  { at: '.cu-col-pieces', box: { padding: [0, 0, MORE_BAND, 0] } },
  { at: '.cu-pieces', flex: true, scrolls: true, box: (_element, round) => ({ direction: 'row', wrap: true,
    gap: CARD.gap, alignContent: 'start', height: piecesHeight(_element, round), overflow: 'scroll',
    padding: [PIECES_PAD.top, PIECES_PAD.right, PIECES_PAD.bottom, piecesLeft(round, _element.childElementCount)] }) },
  // (its foot from the page's `bottom` where one is set: the lab's canary lifts it over the cards)
  { at: '.cu-more', flex: true, hits: false, box: (more) => ({ position: 'absolute',
    inset: ['auto', 10, parseFloat((more as HTMLElement).style.bottom) || 0, 0], height: MORE_BAND,
    direction: 'row', alignItems: 'center', justify: 'center', gap: 4 }), look: { opacity: 0, keepsTexts: true },
    text: { size: 11, italic: true, spacing: 0.44, color: ACCENT, whole: true },
    after: { says: ' ▾', text: { italic: false } } },
  { at: '.cu-col-pieces.more .cu-more', look: { opacity: 1 } },
  // (lit once by curios.ts's animation of its opacity: read as it runs)
  { at: '.cu-nudge', hits: false, box: { position: 'absolute', inset: -3, border: 2 }, look: (glow) => {
    const running = glow.getAnimations().length > 0;
    if (running) runsOnTheClock();
    return { border: HIGHLIGHT, radius: 5, opacity: running ? Number(getComputedStyle(glow).opacity) : 0 };
  } },
  // (its height the page's where one is set: the lab's canary stretches a card)
  { at: '.cu-line', box: (line) => ({ width: CARD.w, height: pxOf(line, 'height', CARD.h), shrink: 0 }) },
  {
    at: '.cu-item',
    flex: true,
    hits: true,
    box: { direction: 'column', alignItems: 'center', width: '100%', height: '100%', padding: [7, 4, 5, 4], border: 1 },
    look: { fill: ['#30261e', '#161313'], border: alpha(FRAME, 0.52), radius: 6 },
    text: { color: INK, align: 'center' },
    hover: { look: { fill: 'rgba(255,231,176,.08)', border: alpha(FRAME, 0.7) } },
  },
  { at: '.cu-item.empty', look: { fill: ['#202026', '#111116'], border: '#494451', radius: 6 } },
  { at: '.cu-item.picked', look: { fill: ['#543914', '#2a1b10'], border: GOLD, radius: 6 }, ring: GOLD },
  { at: '.cu-item .cu-pic', box: () => ({ width: CARD.art, height: CARD.art, shrink: 0 }),
    ring: (element) => curioColour(element),
    paint: picturePaint(1, false, (element) => !!element.closest('.cu-item.empty')) },
  { at: '.cu-pic img', box: { display: 'none' } },
  // (where it stands, a badge over the picture's foot)
  { at: '.cu-where', box: () => ({ position: 'absolute', inset: [CARD.art - 9, 'auto', 'auto', 'auto'], maxWidth: CARD.w - 8, padding: [1, 6] }),
    look: { fill: '#f2ce8b', radius: 7, shadow: { blur: 3, y: 1, color: 'rgba(0,0,0,.7)' } },
    text: () => ({ size: PHONE() ? 13 : 10, line: 1.3, spacing: 0.2, color: '#1a1206', whole: true, align: 'center' }) },
  { at: '.cu-item.empty .cu-where', look: { fill: '#222532', radius: 7 }, ring: alpha(FRAME, 0.45),
    text: { color: INK_DIM, italic: true } },
  { at: '.cu-name', flex: true, box: () => ({ margin: [9, 0, 0, 0], height: PHONE() ? 34 : 26, alignItems: 'center', justify: 'center',
    width: '100%' }), text: () => ({ size: PHONE() ? 15 : 12, weight: 600, line: 13 / 12, align: 'center' }) },
  { at: '.cu-copies', box: { position: 'absolute', inset: ['auto', 2, 2, 'auto'], padding: [0, 5], border: 1 },
    look: { fill: 'rgba(10,7,5,.85)', border: alpha(ACCENT, 0.6), radius: 8 },
    text: { size: 12, line: 16 / 12, color: PALE, whole: true } },
  // (its tick in the card's corner, a box of its own over the picture's: a finger's size on touch)
  { at: '.cu-tick', flex: true, hits: true, box: () => {
    const side = TOUCH() ? Math.min(40, finger(26)) : 22;
    return { position: 'absolute', inset: [2, 2, 'auto', 'auto'], width: side, height: side, alignItems: 'center',
      justify: 'center' };
  }, look: { fill: 'rgba(8,7,8,.7)', radius: 3 } },
  { at: '.cu-tick input', box: () => {
    const side = TOUCH() ? Math.min(28, finger(18)) : 15;
    return { width: side, height: side };
  } },
];

/** Step 2: the room's walls and their markers. */
function coals(_: Element, w: number, h: number): Painted {
  const still = reducedMotion();
  if (!still) runsOnTheClock();
  // Reuse a small loop of textures. The masonry, markers and logs stay cached.
  const frame = still ? 0 : Math.floor(performance.now() / 70) % 32;
  return {
    key: 'coals ' + w + 'x' + h + ':' + frame,
    paint(c) {
      const t = frame * Math.PI / 16;
      const glow = c.createRadialGradient(w / 2, h, 0, w / 2, h, h);
      glow.addColorStop(0, 'rgba(255,148,38,.56)');
      glow.addColorStop(1, 'rgba(255,92,5,0)');
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        const x = w * (.19 + (i * 5 % 9) * .077);
        const y = h - 5, r = w * (i < 5 ? .096 : .056);
        const rise = h * (1 - Math.abs(x / w - .5)) * (i < 5 ? .73 : .46)
          * (1 + .17 * Math.sin(3 * t + i * 2) + .11 * Math.cos(7 * t + i));
        const lean = r * Math.sin(2 * t + i);
        c.fillStyle = i < 5 ? 'rgba(246,106,12,.77)' : '#ffd16a';
        c.beginPath();
        c.moveTo(x - r, y);
        c.bezierCurveTo(x - r, y - rise * .45, x - lean, y - rise * .55, x + lean, y - rise);
        c.quadraticCurveTo(x + r * 1.4, y - rise * .33, x + r, y);
        c.fill();
      }
    },
  };
}

const ROOM: Sheet = [
  { at: '.cu-coals', hits: false, paint: coals, box: el => {
    const style = (el as HTMLElement).style, width = parseFloat(style.width);
    return { position: 'absolute', inset: [parseFloat(style.top), 'auto', 'auto', parseFloat(style.left)], width, height: width * .52 };
  } },
  { at: '.cu-room', flex: true, scrolls: true, box: (room, round) => ({ direction: 'row', wrap: true,
    gap: [ROOM_ROW_GAP, 0], ...roomSpread(room, round), overflow: 'scroll', padding: ROOM_PAD,
    height: roomHeight(room) }) },
  { at: '.cu-wall', box: (wall) => ({ width: parseFloat((wall as HTMLElement).style.width) || 0,
    height: parseFloat((wall as HTMLElement).style.height) || 0, border: 1, shrink: 0 }),
    look: { fill: ['#293232', '#181514'], border: alpha(FRAME, 0.62), radius: 4 } },
  { at: '.cu-wall.first', box: { margin: [0, 0, 0, 6] } },
  { at: '.cu-wall.second', box: { margin: [0, 6, 0, 0] } },
  { at: '.cu-wall > svg', box: { position: 'absolute', inset: 0 },
    picture: (svg) => [Number(svg.getAttribute('width')) || 0, Number(svg.getAttribute('height')) || 0] },
  { at: '.cu-wall-name', box: { position: 'absolute', inset: [2, 'auto', 'auto', 8] },
    text: { size: 11, line: 1.3, spacing: 0.8, upper: true, color: PALE, whole: true } },
  {
    at: '.cu-marker',
    hits: true,
    box: (marker) => {
      const size = pxOf(marker.closest('.cu-room'), '--m', 30);
      const style = (marker as HTMLElement).style;
      return { position: 'absolute', inset: [parseFloat(style.top) || 0, 'auto', 'auto', parseFloat(style.left) || 0],
        width: size, height: size, padding: 0, border: 1 };
    },
    look: { fill: 'rgba(10,8,7,.45)', border: alpha(ACCENT, 0.6), radius: 999 },
    hover: { look: { border: PALE } },
  },
  { at: '.cu-marker.filled', box: { border: 2 }, look: (marker) => ({ fill: WELL[1], border: curioColour(marker),
    dash: 0, radius: 999, shadow: { blur: 4, y: 1, color: 'rgba(0,0,0,.8)' } }) },
  { at: '.cu-marker.target:not(.filled)', look: { fill: alpha(HIGHLIGHT, 0.14), border: alpha(HIGHLIGHT, 0.9),
    radius: 999 } },
  { at: '.cu-marker.picked', look: { radius: 999, shadow: { blur: 10, color: alpha(GOLD, 0.7) } }, ring: GOLD },
  { at: '.cu-marker.over', box: { border: 2 }, look: { border: PALE, dash: 0, radius: 999,
    shadow: { blur: 14, color: alpha(HIGHLIGHT, 0.8) } }, ring: HIGHLIGHT },
  { at: '.cu-marker .cu-pic', box: { position: 'absolute', inset: 1 }, paint: picturePaint(1.25, true, () => false) },
];

/** What's said, the buttons, the replace warning. */
const FOOT: Sheet = [
  { at: '.cu-said', box: () => ({ margin: 0, minHeight: 14 * 1.2 * (PHONE() ? 3 : SHORT() ? 1 : 2) }),
    text: { size: 14, color: PALE, align: 'center' } },
  { at: '.cu-row', flex: true, box: () => ({ direction: 'row', justify: 'center', alignItems: 'center',
    gap: NARROW() ? 8 : 16 }) },
  { at: '.cu-row .btn', box: () => (NARROW()
    ? { minWidth: 0, grow: 1, basis: 0, padding: [10, 6] }
    : { minWidth: 130 }) },
  { at: '.cu-row .btn', when: TOUCH, box: () => ({ minHeight: finger(44) }) },
  { at: '.cu-confirm', flex: true, hits: true, box: { position: 'absolute', inset: 0, alignItems: 'center',
    justify: 'center', padding: 12 }, look: { fill: 'rgba(8,6,4,.72)' } },
  { at: '.cu-confirm-card', flex: true, box: { direction: 'column', maxWidth: 440, padding: [18, 20, 16, 20],
    border: 1 }, look: { fill: '#1a130d', border: alpha(ACCENT, 0.7), radius: 4,
    shadow: { blur: 24, y: 6, color: 'rgba(0,0,0,.7)' } }, text: { align: 'center' } },
  { at: '.cu-confirm-words', box: { margin: [0, 0, 14, 0] }, text: { size: 15, line: 1.4, color: PALE } },
  { at: '.cu-confirm-row', flex: true, box: { direction: 'row', wrap: true, justify: 'center', gap: 12 } },
  { at: '.cu-confirm-row .btn', box: () => ({ minWidth: 120, minHeight: TOUCH() ? finger(44) : undefined }) },
];

/** A dragged card's picture under the pointer, and a curio's picture by a card or a marker, each placed by
 *  `curios.ts` (its transform, window px). */
const FLOATING: Sheet = [
  { at: '.cu-ghost', hits: false, box: (ghost) => {
    const [x, y] = translated(ghost);
    return { position: 'absolute', inset: [y as Length, 'auto', 'auto', x as Length] };
  } },
  { at: '.cu-ghost .cu-pic', box: { width: 56, height: 56, margin: [-28, 0, 0, -28] }, look: { opacity: 0.9 },
    ring: (element) => curioColour(element), paint: picturePaint(1.2, true, () => false) },
  { at: '.cu-peek', flex: true, hits: false, box: (card) => {
    const [x, y] = translated(card);
    return { position: 'absolute', inset: [y, 'auto', 'auto', x], direction: 'column', alignItems: 'center',
      padding: [8, 8, 6, 8], border: 1 };
  }, look: { fill: 'rgba(8,7,8,.97)', border: '#000', shadow: { blur: 24, y: 8, color: 'rgba(0,0,0,.9)' } },
  ring: (card) => curioColour(card), text: { align: 'center' } },
  { at: '.cu-peek-head', box: { margin: [0, 0, 5, 0] }, text: { size: 12, spacing: 0.48, color: INK_DIM, whole: true } },
  { at: '.cu-peek-head:empty', box: { display: 'none' } },
  { at: '.cu-peek .cu-pic', box: { width: 160, height: 160, border: 1 }, look: { border: alpha(FRAME, 0.3) },
    paint: picturePaint(1, false, () => false) },
  { at: '.cu-peek.bare .cu-pic', box: { display: 'none' } },
  { at: '.cu-peek-name', box: { margin: [5, 0, 0, 0] },
    text: (name) => ({ face: 'display', weight: 700, size: 15, color: curioColour(name), whole: true }) },
  { at: '.cu-peek.bare .cu-peek-name', box: { margin: 0 },
    text: { face: 'body', weight: 400, italic: true, color: INK_DIM } },
  { at: '.cu-peek-where', text: { size: 12, color: PALE, whole: true } },
];

/** The curios' placement menu drawn by the engine from now on, the page's out of sight. */
export function drawCurios(): void {
  drawModal('homeBook', [
    ...homeArt,
    { at: '.hb-box', box: () => ({ width: 490, gap: SHORT() ? 4 : 10, padding: SHORT() ? [9, 16] : [18, 22] }) },
    { at: '#hb-title', flex: true, box: { direction: 'row', justify: 'center' } },
    { at: '#hb-title svg', picture: () => SHORT() ? [258, 38] : [360, 53] },
    { at: '.hb-rule', paint: ruleLine, box: () => ({ height: 7, width: '86%', alignSelf: 'center',
      margin: [-5, 0, 0, 0] }) },
    { at: '.hb-pages', flex: true, box: () => ({ width: '100%', gap: SHORT() ? 4 : 8 }) },
    { at: '[data-page]', flex: true, hits: true,
      box: () => ({ direction: 'column', justify: 'center', alignItems: 'start', padding: [4, 28, 4, 70],
        minHeight: SHORT() ? 46 : 76, width: '100%' }),
      paint: (el, w, h) => guideDoor(el, w, h, false), marks: el => guideSeal(el, false),
      look: { fill: ['#241911', '#120e0a'], border: 'transparent', radius: 8 },
      hover: { look: { fill: ['#442a11', '#21160b'], shadow: { color: '#ea900036', blur: 10 } } } },
    { at: '[data-page] span', flex: true, box: { width: '100%', gap: 2 }, text: { align: 'start' } },
    { at: '[data-page] b', text: { face: 'display', weight: 700, size: 18, color: PALE } },
    { at: '[data-page] small', box: () => ({ display: SHORT() ? 'none' : 'flex' }),
      text: { size: 15, color: '#d6c5ac' } },
    { at: '.hb-close', box: () => ({ minHeight: SHORT() ? 32 : 41, minWidth: 140, alignSelf: 'center' }) },
  ]);
  drawModal('curios', [...FRAMEWORK, ...CARDS, ...ROOM, ...FOOT, ...FLOATING, ...homeArt]);
}
