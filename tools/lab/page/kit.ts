// `lab kit`: the kit's own pieces held to what the engine draws (#973: the UI moved onto the engine's panels), each
// built afresh beside the others in the lobby and read off the engine's frame. Text that wraps: its lines within its
// panel's width, as many as its height says. A panel that scrolls: the wheel over it moves it, never past what's
// inside it, and nothing inside it is drawn outside its box. A text field: a click on it focuses its input, what's
// typed is drawn, its caret stands at the end of it. A dashed border (CSS's `border-style: dashed`): its top edge
// lit on its dashes alone, about half of it. A box ruled on one side (a row's rule under it), stood half a pixel off
// the screen's pixels: none of its rule's colour along its other sides, and a filled box stood so half lit along its
// edges (VictorZakharov/last-stand#1298). Words beside a button on a card held to a width (kitRow.ts): both inside it
// from the first time they're shown. Each with a canary: the text left unwrapped, the scroll's clip taken off,
// the field no longer following its input, the border drawn solid, the ruled box given a hairline up its sides, the
// row's words given no least width as they're said.
import type { Lab, Pictured } from './lab';
import { drawFrame, type Canvas } from './light';
import { Panel } from '../../../src/ui/kit/panel';
import { readingAs } from '../../../src/ui/kit/widthReads';
import { scrolls, scrollRoom } from '../../../src/ui/kit/scroll';
import { textField, type Field } from '../../../src/ui/kit/field';
import { measure, type TextStyle } from '../../../src/ui/overlay/paint';
import { uiScales } from '../../../src/ui/scale';
import { row } from './kitRow';
import { builtAhead } from './kitBuiltAhead';
import { saidAnew } from './kitSaidAnew';

/** the colour every piece is drawn in here, which nothing else on the screen has, and the box each stands in */
const INK = '#ff00ff';
const BLOCK = { top: 160, left: 160, width: 300, gap: 40, down: 320 };
/** the words wrapped: some 40, at least three lines at its width */
const WORDS = 'Each wave the horde grows stronger and the spoils grow richer, but every item you carry is lost if you'
  + ' fall before you bank it, so weigh the risk of one more wave against what you have already won today.';
const TEXT: TextStyle = { face: 'body', size: 16, color: INK };
const PLACEHOLDER: TextStyle = { face: 'body', size: 16, color: '#808080' };
/** the scroll's box and its rows: ten of 40 with 10 between, 490 of them in a box of 200 */
const SCROLL = { height: 200, rows: 10, row: 40, apart: 10 };
const TYPED = 'abc';
/** the field's padding each side (px of the reference layout) */
const FIELD_PAD = 10;
/** the dashed box (px of the reference layout): its height, its border's width, its dash's length (its gap as long) */
const DASHED = { height: 60, border: 4, dash: 12 };
/** the ruled box (px of the reference layout): its size, its rule's width, the room round it in its block, and how
 *  wide the canary's hairline up its other sides is (of a screen pixel) */
const RULED = { width: 200, height: 60, rule: 4, room: 20, hair: 0.3 };
/** how far a pixel's red and blue stand over its green where the pieces' ink tints it, however faintly */
const TINT = 0.03;
/** how near half a pixel an edge must stand for its reading to mean anything (of a screen pixel) */
const HALF_SLACK = 0.1;
/** the least and most of the ink a filled box's edge pixel shows, the edge half way across it: half, give or take
 *  (drawn as coverage times coverage it showed a quarter) */
const HALF_LIT: [number, number] = [0.4, 0.6];
/** the frames a change is given to be laid out and drawn */
const SETTLE = 3;

/** Which of the kit's pieces a canary breaks, if any. */
export type KitCanary = '' | 'wrap' | 'scroll' | 'field' | 'dash' | 'row' | 'rule' | 'said' | 'ahead';

/** A box on the screen (css px). */
interface Box { x: number; y: number; w: number; h: number }

/** Whether a pixel is the pieces' ink (its red, green and blue, 0 to 1). */
type IsInk = (red: number, green: number, blue: number) => boolean;

/** A pixel of the ink itself. */
const solidInk: IsInk = (red, green, blue) => red > 0.6 && blue > 0.6 && green < 0.4;
/** A pixel the ink tints, however faintly. */
const tinted: IsInk = (red, green, blue) => red - green > TINT && blue - green > TINT;

/** How many pixels of `frame` in `box` (css px) are the pieces' ink, or pass `isInk`. */
function inkIn(frame: Canvas, box: Box, isInk: IsInk = solidInk): number {
  const ratio = frame.width / innerWidth;
  const left = Math.max(0, Math.floor(box.x * ratio));
  const right = Math.min(frame.width, Math.ceil((box.x + box.w) * ratio));
  const top = Math.max(0, Math.floor(box.y * ratio));
  const bottom = Math.min(frame.height, Math.ceil((box.y + box.h) * ratio));
  let ink = 0;
  for (let y = top; y < bottom; y++) {
    // (the frame's rows from its bottom up)
    const row = frame.height - 1 - y;
    for (let x = left; x < right; x++) {
      const at = (row * frame.width + x) * 4;
      const pixels = frame.pixels;
      if (isInk(pixels[at], pixels[at + 1], pixels[at + 2])) ink++;
    }
  }
  return ink;
}

/** The frame drawn after `SETTLE` frames, the kit's panels laid out and painted. */
async function settled(lab: Lab): Promise<Canvas> {
  await lab.step(SETTLE);
  return drawFrame(lab);
}

/** A block of the kit's, the `index`th from the left in the `row`th row, in a column on black. */
function block(index: number, height?: number, row = 0): Panel {
  const left = BLOCK.left + index * (BLOCK.width + BLOCK.gap);
  const top = BLOCK.top + row * BLOCK.down;
  const style = { position: 'absolute' as const, inset: [top, 'auto', 'auto', left] as [number, 'auto',
    'auto', number], width: BLOCK.width, direction: 'column' as const, height };
  return new Panel(null, style, { fill: '#000' }, 'ui');
}

/** The box of `panel` as drawn, or a throw saying it isn't. */
function boxOf(panel: Panel, what: string): Box {
  const box = panel.rect();
  if (!box) throw new Error(`lab: kit: ${what} isn't drawn`);
  return box;
}

/** Text that wraps: its lines within its block, as many as its height says. */
async function wrapping(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<Panel> {
  const parent = block(0);
  const words = new Panel(parent).say(WORDS, TEXT, canary ? null : 'left');
  const frame = await settled(lab);
  const k = uiScales.ui;
  const box = boxOf(parent, 'the wrapped text\'s block');
  const text = boxOf(words, 'the wrapped text');
  // (the gap beside its block, where spilt words land first: to the screen's edge it took in the minimap's marks)
  const right = { x: box.x + box.w + 2, y: box.y, w: BLOCK.gap * uiScales.ui - 4, h: box.h };
  const inside = inkIn(frame, box);
  const past = inkIn(frame, right);
  const line = measure('Ag', TEXT).h;
  const shownLines = Math.round(text.h / k / line);
  lines.push(`wrap: ${shownLines} lines (${Math.round(text.h)} px tall), ${inside} pixels inside its block, `
    + `${past} past its right edge`);
  // (left unwrapped, a line is squeezed into its panel's width, its words drawn across its box: none past it)
  if (shownLines < 3) problems.push(`wrap: ${shownLines} lines, where its words need 3 or more`);
  if (inside === 0) problems.push('wrap: none of its words drawn');
  if (past > 0) problems.push(`wrap: ${past} pixels of its words past its block's right edge`);
  return parent;
}

/** Resize a label through its neighbour. Read between writes as real sheets do.
 *  Its width reader must fire once, the other side and the other column never. */
async function resizing(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const pane = block(0, 240);
  try {
    const row = new Panel(pane, { direction: 'row', height: 120 });
    const spacer = new Panel(row, { width: 20, shrink: 0 });
    const words = new Panel(row, { grow: 1, basis: 0, minWidth: 0, height: 120 }).say(WORDS, TEXT, 'left');
    const other = new Panel(pane, { height: 120 }).say(WORDS, TEXT, 'left');
    await lab.step(SETTLE);
    const before = words.wrapWidth;
    let widths = 0, heights = 0, neighbours = 0;
    readingAs(() => widths++, () => words.width());
    readingAs(() => heights++, () => words.height());
    readingAs(() => neighbours++, () => other.width());
    spacer.style({ width: 60 });
    const mid = words.rect();
    spacer.style({ width: 100 });
    await lab.step(SETTLE);
    const after = words.wrapWidth;
    lines.push(`resize: line width ${Math.round(before)} to ${Math.round(after)}, `
      + `reader calls width ${widths}, height ${heights}, neighbour ${neighbours}`);
    if (!mid || after <= 0 || Math.abs(before - after - 80) > 1 || pane.staleWraps
        || widths !== 1 || heights !== 0 || neighbours !== 0) {
      problems.push('resize: flex changed the wrong readers or left an old line width');
    }
    words.style({ padding: [0, 8] });
    await lab.step(SETTLE);
    if (Math.abs(after - words.wrapWidth - 16) > 1 || pane.staleWraps) {
      problems.push('resize: horizontal padding did not rewrap a fixed box');
    }
    pane.show(false);
    await lab.step(SETTLE);
    let opened = 0;
    readingAs(() => opened++, () => words.width());
    spacer.style({ width: 40 });
    pane.show(true);
    await lab.step(SETTLE);
    if (opened !== 1 || pane.staleWraps || Math.abs(words.wrapWidth - after - 44) > 1) {
      problems.push('resize: opening a hidden pane missed a deferred size');
    }
  } finally {
    pane.remove();
  }
}

/** A panel that scrolls: the wheel moves it within what's inside it, nothing drawn outside its box. */
async function scrolling(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<Panel> {
  const parent = block(1, SCROLL.height);
  for (let row = 0; row < SCROLL.rows; row++) {
    new Panel(parent, { height: SCROLL.row, shrink: 0, margin: [0, 0, SCROLL.apart, 0] }, { fill: INK });
  }
  scrolls(parent);
  if (canary) parent.style({ overflow: 'visible' });
  await settled(lab);
  const box = boxOf(parent, 'the scrolling panel');
  const middle = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const k = uiScales.ui;
  await lab.wheel(middle, 120 * k);
  await lab.step(SETTLE);
  const once = parent.scrolled;
  await lab.wheel(middle, 5000 * k);
  const frame = await settled(lab);
  const room = scrollRoom(parent);
  const below = inkIn(frame, { x: box.x, y: box.y + box.h + 1, w: box.w, h: SCROLL.rows * SCROLL.row * k });
  const above = inkIn(frame, { x: box.x, y: 0, w: box.w, h: box.y - 1 });
  const expected = SCROLL.rows * (SCROLL.row + SCROLL.apart) - SCROLL.height;
  lines.push(`scroll: ${once.toFixed(0)} px after a turn of the wheel, ${parent.scrolled.toFixed(0)} after a long `
    + `one (${room.toFixed(0)} to scroll, ${expected} by its rows), ${above + below} pixels drawn outside its box`);
  if (once <= 0) problems.push('scroll: the wheel over it scrolled nothing');
  if (Math.abs(parent.scrolled - expected) > 1) {
    problems.push(`scroll: scrolled to ${parent.scrolled.toFixed(1)} px, where its rows reach ${expected}`);
  }
  if (above + below > 0) problems.push(`scroll: ${above + below} pixels of its rows drawn outside its box`);
  return parent;
}

/** The input a field stands for, on the page out of sight as the game's are. */
function hiddenInput(): HTMLInputElement {
  const input = document.createElement('input');
  input.placeholder = 'Your name';
  input.className = 'kit-mirror';
  document.body.append(input);
  return input;
}

/** A text field: a click on it focuses its input, what's typed is drawn, its caret at its end. */
async function typing(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<Field> {
  const parent = block(2, 36);
  parent.style({ padding: [0, FIELD_PAD] });
  const field = textField(parent, hiddenInput(), TEXT, PLACEHOLDER);
  await settled(lab);
  const box = boxOf(parent, 'the text field');
  await lab.click({ x: box.x + box.w / 2, y: box.y + box.h / 2 });
  const focused = document.activeElement === field.input;
  if (canary) field.stop();
  await lab.type(TYPED);
  const frame = await settled(lab);
  const words = field.words.rect();
  const caret = field.caret.rect();
  const k = uiScales.ui;
  const wanted = measure(TYPED, TEXT).w * k;
  const caretAt = words && caret ? caret.x - words.x : NaN;
  const ink = inkIn(frame, box);
  // (its words at its left inside its padding, half way down it, as an input's stand)
  const indent = words ? (words.x - box.x) / k : NaN;
  const middle = words ? (words.y + words.h / 2 - box.y - box.h / 2) / k : NaN;
  lines.push(`field: ${focused ? 'focused' : 'not focused'} by a click, says "${field.words.said}", its caret `
    + `${caretAt.toFixed(1)} px in (${wanted.toFixed(1)} the typed words' width), ${ink} pixels of its words drawn, `
    + `its words ${indent.toFixed(1)} px in and ${middle.toFixed(1)} off its middle`);
  if (!focused) problems.push('field: a click on it left its input unfocused');
  if (field.words.said !== TYPED) problems.push(`field: says "${field.words.said}" after "${TYPED}" was typed`);
  if (!(Math.abs(caretAt - wanted) <= 1)) problems.push(`field: its caret ${caretAt.toFixed(1)} px in, not at its end`);
  if (ink === 0) problems.push('field: none of its words drawn');
  if (!(Math.abs(indent - FIELD_PAD) <= 1)) problems.push(`field: its words ${indent.toFixed(1)} px in from its left`);
  if (!(Math.abs(middle) <= 1)) problems.push(`field: its words ${middle.toFixed(1)} px off its middle`);
  return field;
}

/** The share of the columns along `box`'s top edge, its corners left out, with any of the pieces' ink in them. */
function topLit(frame: Canvas, box: Box, border: number): number {
  const inset = border * 2;
  const columns = Math.floor(box.w - inset * 2);
  let lit = 0;
  for (let column = 0; column < columns; column++) {
    const strip = { x: box.x + inset + column, y: box.y, w: 1, h: border };
    if (inkIn(frame, strip) > 0) lit++;
  }
  return lit / columns;
}

/** A dashed border: its top edge lit on its dashes, about half of it (all of it drawn solid). */
async function dashing(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<Panel> {
  const parent = block(3, DASHED.height);
  parent.style({ border: DASHED.border });
  parent.look({ fill: '#000', border: INK, dash: canary ? undefined : DASHED.dash });
  const frame = await settled(lab);
  const box = boxOf(parent, 'the dashed box');
  const border = DASHED.border * uiScales.ui;
  const lit = topLit(frame, box, border);
  const share = `${(lit * 100).toFixed(0)}%`;
  lines.push(`dash: its top edge lit along ${share} of it (dashes of ${DASHED.dash} px)`);
  if (lit < 0.35 || lit > 0.65) problems.push(`dash: its top edge lit along ${share}, not about half`);
  return parent;
}

/** How far `at` (css px) stands past a whole pixel of the frame, of a pixel (`ratio` its pixels a css px). */
const pastWhole = (at: number, ratio: number): number => (((at * ratio) % 1) + 1) % 1;

/** A box in `parent` (px of the reference layout), then moved so its left and top edges stand half a pixel of the
 *  frame off whole ones, and sized a whole count of them so its right and bottom edges do too. */
async function halfOff(lab: Lab, parent: Panel, at: [number, number], ratio: number): Promise<Panel> {
  const scale = uiScales.ui * ratio;
  const whole = (size: number): number => Math.round(size * scale) / scale;
  const box = new Panel(parent, { position: 'absolute', inset: [at[1], 'auto', 'auto', at[0]],
    width: whole(RULED.width), height: whole(RULED.height) });
  await lab.step(SETTLE);
  const first = boxOf(box, 'a box stood half a pixel off');
  const nudge = (edge: number): number => (((0.5 - pastWhole(edge, ratio)) + 1) % 1) / scale;
  box.style({ inset: [at[1] + nudge(first.y), 'auto', 'auto', at[0] + nudge(first.x)] });
  return box;
}

/** The edges of `box` that don't stand half a pixel of the frame off whole ones, by name. */
function notHalfOff(box: Box, ratio: number): string[] {
  const edges: [string, number][] = [['left', box.x], ['top', box.y], ['right', box.x + box.w],
    ['bottom', box.y + box.h]];
  return edges.filter(([, at]) => Math.abs(pastWhole(at, ratio) - 0.5) > HALF_SLACK).map(([name]) => name);
}

/** The strips two pixels of the frame wide along the left, the top and the right edge of `box`, its corners and
 *  the `foot` px at its bottom left out. */
function sideStrips(box: Box, ratio: number, foot: number): Box[] {
  const pixel = 1 / ratio;
  const clear = 3 * pixel;
  const down = { y: box.y + clear, h: box.h - foot - clear * 2 };
  return [
    { x: box.x - pixel, w: pixel * 2, ...down },
    { x: box.x + box.w - pixel, w: pixel * 2, ...down },
    { x: box.x + clear, w: box.w - clear * 2, y: box.y - pixel, h: pixel * 2 },
  ];
}

/** The mean red down the column of `frame` that the left edge of `box` (css px) crosses, its corners left out: what
 *  an edge's pixel shows of the ink where the edge stands half way across it. */
function edgeLit(frame: Canvas, box: Box): number {
  const ratio = frame.width / innerWidth;
  const column = Math.floor(box.x * ratio);
  const top = Math.ceil(box.y * ratio) + 3;
  const bottom = Math.floor((box.y + box.h) * ratio) - 3;
  let sum = 0;
  for (let y = top; y < bottom; y++) sum += frame.pixels[((frame.height - 1 - y) * frame.width + column) * 4];
  return sum / Math.max(1, bottom - top);
}

/**
 * A box ruled under alone and a filled box, each stood half a pixel off the frame's pixels (where the board's rows
 * stand at most HUD scales): none of the rule's colour along the ruled box's other three sides, and the filled
 * box's left edge half lit. The canary gives the ruled box a hairline of a border up its other sides.
 */
async function ruling(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<Panel> {
  const parent = block(0, (RULED.height + RULED.room) * 2 + RULED.room, 1);
  const ratio = (await settled(lab)).width / innerWidth;
  const ruled = await halfOff(lab, parent, [RULED.room, RULED.room], ratio);
  const hair = canary ? RULED.hair / (uiScales.ui * ratio) : 0;
  ruled.style({ border: [hair, hair, RULED.rule, hair] });
  ruled.look({ fill: '#000', border: INK });
  const filled = await halfOff(lab, parent, [RULED.room, RULED.room * 2 + RULED.height], ratio);
  filled.look({ fill: INK });
  const frame = await settled(lab);
  const box = boxOf(ruled, 'the ruled box');
  const fill = boxOf(filled, 'the filled box');
  const astray = [...notHalfOff(box, ratio), ...notHalfOff(fill, ratio)];
  if (astray.length) throw new Error(`lab: kit: the ruled boxes' edges don't stand half a pixel off: ${astray}`);
  const foot = RULED.rule * uiScales.ui;
  const sides = sideStrips(box, ratio, foot).reduce((sum, strip) => sum + inkIn(frame, strip, tinted), 0);
  const under = inkIn(frame, { x: box.x, y: box.y + box.h - foot, w: box.w, h: foot });
  const lit = edgeLit(frame, fill);
  lines.push(`rule: its edges half a pixel off, ${under} pixels of its rule under it, ${sides} pixels tinted by it `
    + `along its other three sides; a filled box's edge so ${lit.toFixed(2)} of its ink`);
  if (under === 0) problems.push('rule: none of its rule drawn');
  if (sides > 0) problems.push(`rule: ${sides} pixels of its rule's colour along its sides that have no rule`);
  if (lit < HALF_LIT[0] || lit > HALF_LIT[1]) {
    problems.push(`rule: a filled box's edge half way across a pixel shows ${lit.toFixed(2)} of its ink, not half`);
  }
  return parent;
}

/** Each of the kit's pieces built, read off the engine's frame and taken away; `canary` breaks one. */
export async function kit(lab: Lab, canary: KitCanary): Promise<{ lines: string[]; problems: string[];
  moments: Pictured[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const made: Panel[] = [];
  let field: Field | null = null;
  try {
    await resizing(lab, lines, problems);
    made.push(await wrapping(lab, canary === 'wrap', lines, problems));
    made.push(await scrolling(lab, canary === 'scroll', lines, problems));
    field = await typing(lab, canary === 'field', lines, problems);
    made.push(field.panel);
    made.push(await dashing(lab, canary === 'dash', lines, problems));
    made.push(await ruling(lab, canary === 'rule', lines, problems));
    const room = block(1, undefined, 1);
    made.push(room);
    await row(lab, room, canary === 'row', lines, problems);
    await saidAnew(lab, room, canary === 'said', lines, problems);
    await builtAhead(lab, room, canary === 'ahead', lines, problems);
    const moments = [await lab.screen('the kit')];
    return { lines, problems, moments };
  } finally {
    field?.stop();
    field?.input.remove();
    for (const panel of made) panel.remove();
  }
}
