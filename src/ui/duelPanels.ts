// A duel's score and result drawn by the engine (ui/kit; #973): each side's name either side of the round's badge,
// the rounds each has and the round's time under the badge; and the match's result where the banner stands, a
// framed card, its countdown to the village and its Back now button under the score. They were `#duel-score` and `#duel-result`, styled by `_hud.scss`, whose text and the result's box
// were css px the HUD's scale never scaled (its offsets and the score's columns did): those are written here divided
// by it. The page's stay, out of sight (`.kit-mirror`): `duelHud.ts` writes them as before, and the panels here
// follow them each frame.
import { Panel, onFrame } from './kit/panel';
import { pressable, shownBox, standIn, type PressState } from './kit/press';
import { input } from '../core/input';
import { uiScales } from './scale';
import { measure, type Shadow, type TextStyle } from './overlay/paint';
import { shownOnPage } from './kit/shownOnPage';
import { cachedId } from './domCache';
import { HUD_INSET, HUD_KEY } from './hudLook';

const INK = '#e6dcc8';
const INK_DIM = '#cdb796';
/** the score's words' shadows (`text-shadow: 0 2px 4px #000, 0 0 10px rgba(0,0,0,.8)`) */
const SCORE_SHADE: Shadow[] = [{ x: 0, y: 2, blur: 4, color: '#000' }, { x: 0, y: 0, blur: 10, color: 'rgba(0,0,0,.8)' }];
const SIDE_A: TextStyle = { face: 'display', size: 19, weight: 700, color: '#f0a184', shadows: SCORE_SHADE };
const SIDE_B: TextStyle = { ...SIDE_A, color: '#9fd0ff' };
const POINTS: TextStyle = { face: 'display', size: 24, spacing: 2, color: '#ffe7b0', shadows: SCORE_SHADE };
const NOTE: TextStyle = { face: 'body', size: 15, spacing: 1, color: INK_DIM, shadows: SCORE_SHADE };
const TITLE: TextStyle = { face: 'display', size: 44, weight: 900, spacing: 3, color: '#f3e1b0' };
const TITLE_LOST = '#e2a08c';
const WHO: TextStyle = { face: 'body', size: 19, color: INK };
const RESULT: TextStyle = { face: 'display', size: 30, weight: 700, spacing: 3, color: '#ffe7b0' };
const RESULT_NOTE: TextStyle = { face: 'body', size: 14, color: INK_DIM };
const BACK_IN: TextStyle = { face: 'body', size: 16, weight: 700, color: INK };
const BACK_NOW: TextStyle = { face: 'display', size: 15, spacing: 1, color: '#ffe7b0' };
/** Back now's fill as the pointer is off it, and over it or pressing it */
const NOW_LIT: [string, string] = ['#774515', '#341b09'];
/** the score's top, its middle column, its widest and its share of the window at most, the names' and the middle's
 *  tops (px of the HUD's layout) */
const SCORE_TOP = 22;
const MIDDLE = 96;
const SCORE_WIDEST = 620;
const SCORE_SHARE = 0.74;
const NAMES_DOWN = 24;
const MIDDLE_DOWN = 62;
/** the result's top (a share of the window), its widest (css px) and its share of the window at most, its padding,
 *  its outline */
const RESULT_TOP = 0.24;
const RESULT_WIDEST = 460;
const RESULT_SHARE = 0.86;
const OUTLINE = 3;
/** Back now's least height and width (css px): a finger's on touch, narrower on a short window */
const NOW_TALL = 34;
const NOW_TALL_TOUCH = 44;
const NOW_WIDE = 140;
const NOW_WIDE_SHORT = 110;
/** a window this short (css px) or shorter has the card compact (its title and score smaller, the countdown beside
 *  Back now): at full size it ran past a phone's 298 px held sideways */
const SHORT = 480;
/** the least gap (css px) between the card and what's round it (the score over it, the party's frames and the
 *  minimap's column beside it, the window's foot under it) */
const CLEAR = 8;
/** the card's least width (css px) beside the party's frames and the minimap's column: narrower, it stands below them */
const LEAST_WIDE = 320;

interface Score { root: Panel; a: Panel; b: Panel; points: Panel; note: Panel }
interface Result {
  root: Panel; card: Panel; title: Panel; who: Panel; score: Panel; note: Panel; foot: Panel; back: Panel; now: Panel;
  nowWords: Panel;
}

let score: Score | null = null;
let result: Result | null = null;

/** `style` at css px whatever the HUD's scale (its panel's lengths are scaled by it). */
function unscaled(style: TextStyle): TextStyle {
  const k = uiScales.hud;
  const shadows = style.shadows?.map((s) => ({ ...s, x: s.x / k, y: s.y / k, blur: s.blur / k }));
  return { ...style, size: style.size / k, spacing: (style.spacing ?? 0) / k, shadows };
}

/** The page's `selector` text. */
const textOf = (page: HTMLElement, selector: string): string => page.querySelector(selector)?.textContent ?? '';

/** Keep both ends of a team name visible. The panel widths are HUD-scaled
 *  but the original lettering was always 19 CSS pixels, even on phones. */
function fitted(text: string, style: TextStyle, cssWidth: number): TextStyle {
  const normal = unscaled(style);
  const room = Math.max(1, cssWidth - 4) / uiScales.hud;
  const width = measure(text, normal).w;
  return width <= room ? normal : { ...normal, size: normal.size * room / width };
}

function makeScore(page: HTMLElement): Score {
  const root = new Panel(null, {
    position: 'absolute', inset: [SCORE_TOP, 0, 'auto', 0], alignItems: 'center', direction: 'column',
  });
  const row = new Panel(root, { direction: 'row', alignItems: 'start' });
  // (each name in a column of its own, the first against the middle's left, the second against its right)
  const left = new Panel(row, { grow: 1, basis: 0, direction: 'row', justify: 'end', padding: [NAMES_DOWN, 0, 0, 0],
    overflow: 'hidden' });
  const middle = new Panel(row, { width: MIDDLE, shrink: 0, direction: 'column', alignItems: 'center',
    padding: [MIDDLE_DOWN, 0, 0, 0] });
  const right = new Panel(row, { grow: 1, basis: 0, direction: 'row', justify: 'start', padding: [NAMES_DOWN, 0, 0, 0],
    overflow: 'hidden' });
  standIn(page, row);
  function team(parent: Panel, selector: string, border: string) {
    // World bars cross this strip when the opponents approach from offscreen.
    const strip = new Panel(parent, { padding: [3, 9], border: 1, shrink: 0 }, {
      fill: ['#231d19', '#0e0c0c'], border, radius: 4,
    });
    const words = new Panel(strip, { shrink: 0 });
    standIn(page.querySelector(selector)!, words);
    return words;
  }
  return {
    root, a: team(left, '.ds-a', '#95664e'), b: team(right, '.ds-b', '#516f91'), points: new Panel(middle),
    note: new Panel(middle),
  };
}

function makeResult(page: HTMLElement): Result {
  const root = new Panel(null, {
    position: 'absolute', inset: [`${RESULT_TOP * 100}%`, 0, 'auto', 0], alignItems: 'center', direction: 'column',
  });
  // (its outline round its border, laid out as if it weren't there)
  const ring = new Panel(root, { margin: -OUTLINE, border: OUTLINE }, { border: '#120b05', radius: 12 });
  const card = new Panel(ring, { border: 1, direction: 'column', alignItems: 'center' }, {
    ...HUD_INSET, radius: 9, border: '#e2ad65', fill: ['#321c0dfc', '#0e0905fc'], radial: { y: 0, stop: .7 },
  });
  standIn(page, card);
  const title = new Panel(card);
  const who = new Panel(card);
  const score = new Panel(card);
  const note = new Panel(card);
  // (the countdown and Back now: under each other, or side by side on a short window)
  const foot = new Panel(card, { alignItems: 'center' });
  const back = new Panel(foot);
  const now = new Panel(foot, { alignItems: 'center', justify: 'center', border: 1 }, {
    ...HUD_KEY,
  });
  const mirror = page.querySelector<HTMLButtonElement>('.dr-now')!;
  pressable({
    panel: now, mirror,
    shows: (state: PressState) => now.look({ fill: state === 'none' ? HUD_KEY.fill : NOW_LIT }),
  });
  standIn(mirror, now);
  // (each line where it's drawn, for what reads the card: the lab's fit of it)
  standIn(page.querySelector('.dr-score')!, score);
  standIn(page.querySelector('.dr-back')!, back);
  return { root, card, title, who, score, note, foot, back, now, nowWords: new Panel(now) };
}

/** The score brought up to the page's. */
function followScore(): void {
  const page = cachedId('duel-score');
  if (!page) return;
  const shows = shownOnPage(page);
  if (!score && !shows) return;
  score ??= makeScore(page);
  score.root.show(shows);
  if (!shows) return;
  const k = uiScales.hud;
  const wide = Math.min(innerWidth * SCORE_SHARE, SCORE_WIDEST * k);
  score.root.inside[0].style({ width: wide / k });
  const a = textOf(page, '.ds-a'), b = textOf(page, '.ds-b');
  const room = (wide - MIDDLE * k) / 2 - 20 * k;
  const styleA = fitted(a, SIDE_A, room), styleB = fitted(b, SIDE_B, room);
  const size = Math.min(styleA.size, styleB.size);
  score.a.say(a, { ...styleA, size });
  score.b.say(b, { ...styleB, size });
  score.points.say(textOf(page, '.ds-points'), unscaled(POINTS));
  score.note.say(textOf(page, '.ds-note'), unscaled(NOTE));
}

/** Where the duel's score ends down the screen (css px), while it shows: the watching bar stands under it. */
export function duelScoreFoot(): number | null {
  if (!score?.root.seen) return null;
  const row = score.root.inside[0].rect();
  return row ? row.y + row.h : null;
}

/** The result brought up to the page's. */
function followResult(): void {
  const page = cachedId('duel-result');
  if (!page) return;
  const shows = shownOnPage(page);
  if (!result && !shows) return;
  result ??= makeResult(page);
  result.root.show(shows);
  if (!shows) return;
  const k = uiScales.hud;
  const px = (n: number): number => n / k;
  const short = innerHeight <= SHORT;
  // (`width: min(86vw, 460px)`, its padding `18px 22px`, its lines' margins over each: all css px; half on a short
  // window)
  const gap = (n: number): number => px(short ? n / 2 : n);
  const at = placeOf(result);
  const wide = Math.min(innerWidth * RESULT_SHARE, RESULT_WIDEST, at.wide);
  result.card.style({ width: wide / k, padding: [gap(18), px(22)] });
  result.root.style({ inset: [at.top / k, 0, 'auto', 0] });
  result.root.inside[0].style({ margin: -px(OUTLINE), border: px(OUTLINE) });
  const lost = page.dataset.outcome === 'lost';
  const title = lost ? { ...TITLE, color: TITLE_LOST } : TITLE;
  result.title.say(textOf(page, '.dr-title'), unscaled(short ? { ...title, size: 30 } : title));
  const who = textOf(page, '.dr-who');
  result.who.style({ margin: [gap(4), 0, 0, 0] }).say(who, fitted(who, WHO, wide - 46));
  result.score.style({ margin: [gap(6), 0, 0, 0] }).say(textOf(page, '.dr-score'),
    unscaled(short ? { ...RESULT, size: 22 } : RESULT));
  result.note.style({ margin: [gap(8), 0, 0, 0] }).say(textOf(page, '.dr-note'), unscaled(RESULT_NOTE), 'center');
  result.note.style({ alignSelf: 'stretch' });
  result.foot.style({ direction: short ? 'row' : 'column', gap: short ? px(14) : 0, margin: [gap(12), 0, 0, 0] });
  const countdown = textOf(page, '.dr-back');
  result.back.say(countdown, fitted(countdown, BACK_IN, wide - 46 - (short ? 138 : 0)));
  const tall = input.touchMode ? NOW_TALL_TOUCH : NOW_TALL;
  result.now.style({
    margin: [short ? 0 : px(10), 0, 0, 0], minWidth: px(short ? NOW_WIDE_SHORT : NOW_WIDE), height: px(tall),
    padding: [0, px(16)],
  });
  result.now.look({ radius: px(4) });
  result.nowWords.say(textOf(page, '.dr-now'), unscaled(BACK_NOW));
}

/** Where the card stands (css px), by its height as its last frame drew it: its top a share of the window down, clear
 *  of the score over it and of the window's foot (the score wins where both can't be had); and the most it may be
 *  wide, between the party's frames on the left and the minimap's column on the right where they reach down beside it
 *  (on a phone held sideways it lay over the third's frame). Where that leaves it narrower than `LEAST_WIDE` (an
 *  upright tablet's, 174 px) it keeps its width and stands below them instead. Judged at the card's own place, never
 *  where it was last moved to, so it never swings between the two. */
function placeOf(shown: Result): { top: number; wide: number } {
  const card = shown.card.rect();
  if (!card) return { top: innerHeight * RESULT_TOP, wide: Infinity };
  const scoreFoot = score?.root.rect();
  const over = scoreFoot ? scoreFoot.y + scoreFoot.h + CLEAR : 0;
  const top = Math.max(over, Math.min(innerHeight * RESULT_TOP, innerHeight - card.h - CLEAR));
  let reach = 0;
  let under = 0;
  for (const [id, left] of [['party', true], ['minimap-wrap', false]] as const) {
    const element = cachedId(id);
    if (!element || !shownOnPage(element)) continue;
    const box = shownBox(element);
    if (!box.height || box.bottom <= top || box.top >= top + card.h) continue;
    reach = Math.max(reach, left ? box.right : innerWidth - box.left);
    under = Math.max(under, box.bottom + CLEAR);
  }
  const wide = innerWidth - 2 * (reach + CLEAR);
  return wide >= LEAST_WIDE ? { top, wide } : { top: Math.max(top, under), wide: Infinity };
}

/** The duel's score and result drawn by the engine from now on, the page's own out of sight. */
export function drawDuelPanels(): void {
  for (const id of ['duel-score', 'duel-result']) cachedId(id)?.classList.toggle('kit-mirror', true);
  onFrame(() => {
    followScore();
    followResult();
  });
}
