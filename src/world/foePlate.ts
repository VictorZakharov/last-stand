// The study corner's framed plate (#964; world/scrollShelf.ts hangs it over the scroll shelf): a bestiary's plate of
// the foe the hero studies, as a naturalist engraves one in fine ink on parchment. Its figure is the foe's own model
// engraved (world/foeEngraving.ts: its outline, its inner lines and its shade hatched, from the guide's picture of it),
// its parts named in the margins by short level leader lines from the figure's edge (data/foePlates.ts), its plate
// number over it and its name and a scholar's line under it. It took the place of a Voidling drawn by hand in a few
// shapes on a 600 by 700 canvas, which from play read "blurry and low-resolution", its words smeared and its leader
// lines crossing the figure at long angles (from Victor: "study foes PR needs work"); a beast sketch before that read
// as a child's stick drawing. Laid out on a 896 by 1040 page (`PAGE`), drawn at whatever size its canvas is.
import { BODY, DISPLAY } from './rooms';
import { edgeOnRow, engrave, type Source } from './foeEngraving';
import { FOE_PLATES, type PlatePart } from '../data/foePlates';
import { INSIGHT_DEFS } from '../data/insights';
import { ENEMIES, type EnemyId } from '../data/enemies';

type Ctx = CanvasRenderingContext2D;

/** the page the plate is laid out on (px): its size, its borders, the box its figure fills and its words' places */
export const PAGE = {
  w: 896, h: 1040,
  border: { outer: 28, inner: 38 },
  figure: { left: 236, right: 660, top: 116, bottom: 744 },
  number: 84, title: 836, rule: 862, line: 902, lineGap: 34,
};
/** the ink, its line weights (px of the page) */
const INK = '#22140a';
/** the parts' names: their size (px), the gap from the figure's box to their words, how close two may stand, the
 *  dot at a line's start, how far into the figure that dot sits, and the longest a line runs before its name comes in
 *  to it, off the figure by `clear` (px) */
const PART = { size: 30, gap: 16, apart: 60, dot: 3, into: 3, lineHeight: 31, wide: 178, longest: 200, clear: 26 };
/** the title's size (px) and the most it may spread across, the line's under it (px) */
const TITLE = { size: 50, wide: 760 };
const LINE = { size: 27, wide: 720 };
/** the engraving's margin round its figure (px) */
export const PLATE_PAD = 4;
const PAD = PLATE_PAD;

/** a planted fault (`lab foeplates --canary`): each part's line started at the figure's middle, across it */
export const platePlant = { fromMiddle: false };

/** A box on the page (px). */
export interface PageBox { left: number; top: number; right: number; bottom: number }

/** The foe's name as its plate is titled: "The ..." */
export function plateTitle(foe: EnemyId): string {
  const name = ENEMIES[foe].pair ?? ENEMIES[foe].name;
  return name.startsWith('The ') ? name : `The ${name}`;
}

/** `n` in Roman numerals. */
function roman(n: number): string {
  const steps: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [value, letters] of steps) {
    while (n >= value) {
      out += letters;
      n -= value;
    }
  }
  return out;
}

/** `text` broken into lines no wider than `wide` px in the context's font. */
function wrapped(cx: Ctx, text: string, wide: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tried = line ? `${line} ${word}` : word;
    if (line && cx.measureText(tried).width > wide) {
      lines.push(line);
      line = word;
    } else {
      line = tried;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** The page's ruled border, double, as an engraver's, and the plate's number over the figure between two rules. */
function frame(cx: Ctx, foe: EnemyId): void {
  const { w, h, border } = PAGE;
  cx.strokeStyle = INK;
  cx.fillStyle = INK;
  cx.lineWidth = 3;
  cx.strokeRect(border.outer, border.outer, w - border.outer * 2, h - border.outer * 2);
  cx.lineWidth = 1.2;
  cx.strokeRect(border.inner, border.inner, w - border.inner * 2, h - border.inner * 2);
  const index = Object.keys(INSIGHT_DEFS).indexOf(foe) + 1;
  cx.font = `600 24px ${BODY}`;
  cx.textAlign = 'center';
  cx.textBaseline = 'alphabetic';
  const number = `PLATE  ${roman(Math.max(1, index))}`;
  cx.fillText(number, w / 2, PAGE.number);
  const half = cx.measureText(number).width / 2 + 18;
  cx.lineWidth = 1.2;
  for (const side of [-1, 1]) {
    cx.beginPath();
    cx.moveTo(w / 2 + side * half, PAGE.number - 8);
    cx.lineTo(w / 2 + side * (half + 90), PAGE.number - 8);
    cx.stroke();
  }
}

/** Words set on the page: their text, their size (px) and the box they fill. */
export interface WordsLaid { lines: string[]; size: number; box: PageBox }

/** The title laid: as large as `TITLE.size` where it fits `TITLE.wide`, smaller where it doesn't. */
function titleLaid(cx: Ctx, foe: EnemyId): WordsLaid {
  const title = plateTitle(foe);
  let size = TITLE.size;
  cx.font = `700 ${size}px ${DISPLAY}`;
  while (size > 30 && cx.measureText(title).width > TITLE.wide) {
    size -= 2;
    cx.font = `700 ${size}px ${DISPLAY}`;
  }
  const half = cx.measureText(title).width / 2;
  // (Cinzel's letters are all capitals: its cap height some 0.7 of its size)
  const box = { left: PAGE.w / 2 - half, right: PAGE.w / 2 + half, top: PAGE.title - size * 0.72, bottom: PAGE.title };
  return { lines: [title], size, box };
}

/** The scholar's line laid under the title, in two lines at most. */
function lineLaid(cx: Ctx, foe: EnemyId): WordsLaid {
  cx.font = `italic 500 ${LINE.size}px ${BODY}`;
  const lines = wrapped(cx, FOE_PLATES[foe]?.line ?? '', LINE.wide).slice(0, 2);
  const half = Math.max(0, ...lines.map((line) => cx.measureText(line).width)) / 2;
  const box = {
    left: PAGE.w / 2 - half, right: PAGE.w / 2 + half,
    top: PAGE.line - LINE.size * 0.75, bottom: PAGE.line + (lines.length - 1) * PAGE.lineGap + LINE.size * 0.25,
  };
  return { lines, size: LINE.size, box };
}

/** The foe's name, a rule with a lozenge under it, and the scholar's line under that. */
function words(cx: Ctx, title: WordsLaid, line: WordsLaid): void {
  const { w } = PAGE;
  cx.fillStyle = INK;
  cx.strokeStyle = INK;
  cx.textAlign = 'center';
  cx.textBaseline = 'alphabetic';
  cx.font = `700 ${title.size}px ${DISPLAY}`;
  cx.fillText(title.lines[0], w / 2, PAGE.title);
  cx.lineWidth = 1.2;
  for (const side of [-1, 1]) {
    cx.beginPath();
    cx.moveTo(w / 2 + side * 14, PAGE.rule);
    cx.lineTo(w / 2 + side * 170, PAGE.rule);
    cx.stroke();
  }
  cx.beginPath();
  cx.moveTo(w / 2, PAGE.rule - 6);
  cx.lineTo(w / 2 + 7, PAGE.rule);
  cx.lineTo(w / 2, PAGE.rule + 6);
  cx.lineTo(w / 2 - 7, PAGE.rule);
  cx.closePath();
  cx.fill();
  cx.font = `italic 500 ${line.size}px ${BODY}`;
  line.lines.forEach((text, i) => cx.fillText(text, w / 2, PAGE.line + i * PAGE.lineGap));
}

/** Where the figure is drawn on the page: its engraving's corner and its scale (page px a picture's pixel). */
export interface Placed { x: number; y: number; scale: number; width: number; height: number }

/** The figure placed in its box: as large as fits, in the middle across, standing on the box's foot. */
export function placed(source: Source): Placed {
  const { figure } = PAGE;
  const room = { w: figure.right - figure.left, h: figure.bottom - figure.top };
  const scale = Math.min(room.w / source.box.w, room.h / source.box.h);
  const width = source.box.w * scale;
  const height = source.box.h * scale;
  return { x: figure.left + (room.w - width) / 2 - PAD, y: figure.bottom - height - PAD, scale, width, height };
}

/** A part's name set by its line's end, and its line from the dot at the figure's edge. */
interface Laid { part: PlatePart; from: [number, number]; y: number; lines: string[] }

/** how far up and down the figure (shares of its height) a part's line may start from its height, at the row whose
 *  edge stands furthest out that side: its line the shortest, and a row the figure misses never left with none */
const SEEK = { reach: 0.05, step: 0.005 };

/** The row near `at` (a share of the figure's height) whose edge on the side stands furthest out, and that edge
 *  (page px from the engraving's corner), or null where the figure has none near. */
function nearestEdge(source: Source, at: Placed, share: number, left: boolean): { row: number; edge: number } | null {
  let best: { row: number; edge: number } | null = null;
  for (let d = -SEEK.reach; d <= SEEK.reach + 1e-9; d += SEEK.step) {
    const s = Math.min(1, Math.max(0, share + d));
    const row = at.y + PAD + s * at.height;
    const edge = edgeOnRow(source, at.scale, PAD, row - at.y, left);
    if (edge === null) continue;
    // (furthest out, the nearest the asked height on a tie)
    const better = !best || (left ? edge < best.edge - 0.5 : edge > best.edge + 0.5);
    if (better) best = { row, edge };
  }
  return best;
}

/** The parts' names laid out down each margin: each at its height on the figure, kept apart from its neighbours. */
function laidParts(cx: Ctx, source: Source, at: Placed, parts: readonly PlatePart[]): Laid[] {
  cx.font = `italic 700 ${PART.size}px ${BODY}`;
  const laid: Laid[] = [];
  for (const part of parts) {
    const left = part.side === 'left';
    const found = nearestEdge(source, at, part.at, left);
    if (!found) continue;
    const { row, edge } = found;
    const middle = at.x + PAD + at.width / 2;
    const x = platePlant.fromMiddle ? middle : at.x + edge + (left ? PART.into : -PART.into);
    laid.push({ part, from: [x, row], y: row, lines: wrapped(cx, part.text, PART.wide) });
  }
  for (const side of ['left', 'right'] as const) {
    const column = laid.filter((l) => l.part.side === side).sort((a, b) => a.y - b.y);
    for (let i = 1; i < column.length; i++) {
      const least = column[i - 1].y + PART.apart + (column[i - 1].lines.length - 1) * PART.lineHeight;
      column[i].y = Math.max(column[i].y, least);
    }
    const top = PAGE.figure.top + 6;
    const bottom = PAGE.figure.bottom;
    const over = column.length ? column[column.length - 1].y - bottom : 0;
    if (over > 0) for (const l of column) l.y -= over;
    if (column.length && column[0].y < top) {
      const under = top - column[0].y;
      for (const l of column) l.y += under;
    }
  }
  return laid;
}

/** A part as its plate names it: its name's lines, its line from the dot at the figure's edge to the name, and the
 *  box its words fill (page px). */
export interface PartLaid {
  text: string; lines: string[]; from: [number, number]; to: [number, number]; box: PageBox; size: number;
}

/** A part laid as it's named: its line's end by its words, and their box. */
function partLaid(cx: Ctx, source: Source, at: Placed, laid: Laid): PartLaid {
  const left = laid.part.side === 'left';
  const way = left ? -1 : 1;
  const margin = left ? PAGE.figure.left - PART.gap : PAGE.figure.right + PART.gap;
  const wide = Math.max(...laid.lines.map((line) => cx.measureText(line).width));
  const tall = laid.lines.length * PART.lineHeight;
  // (a head far in from the margin, the figure's arm or chain held out under it: its name stands by it)
  let textX = margin;
  if ((margin - laid.from[0]) * way > PART.longest) {
    let out = laid.from[0] + way * PART.longest;
    for (let row = laid.y - tall / 2 - 4; row <= laid.y + tall / 2 + 4; row += 4) {
      const edge = edgeOnRow(source, at.scale, PAD, row - at.y, left);
      if (edge !== null) out = way * Math.max(way * out, way * (at.x + edge + way * PART.clear));
    }
    textX = way * Math.min(way * margin, way * out);
  }
  const end = textX - way * 6;
  const box = {
    left: left ? textX - wide : textX, right: left ? textX : textX + wide,
    top: laid.y - tall / 2, bottom: laid.y + tall / 2,
  };
  return { text: laid.part.text, lines: laid.lines, from: laid.from, to: [end, laid.y], box, size: PART.size };
}

/** A part named: a dot at the figure's edge, a fine line out to the margin, and its name at the line's end. */
function named(cx: Ctx, part: PartLaid): void {
  const left = part.to[0] < part.from[0];
  const [x, y] = part.from;
  cx.beginPath();
  cx.arc(x, y, PART.dot, 0, Math.PI * 2);
  cx.fill();
  cx.beginPath();
  cx.moveTo(x, y);
  cx.lineTo(part.to[0], part.to[1]);
  cx.lineWidth = 1.1;
  cx.stroke();
  cx.textAlign = left ? 'right' : 'left';
  cx.textBaseline = 'middle';
  const textX = left ? part.box.right : part.box.left;
  const first = part.to[1] - ((part.lines.length - 1) * PART.lineHeight) / 2;
  part.lines.forEach((line, i) => cx.fillText(line, textX, first + i * PART.lineHeight));
}

/** A ground under the figure's feet: a few level strokes, longer in the middle, as an engraver's shadow. */
function ground(cx: Ctx, at: Placed): void {
  const middle = at.x + PAD + at.width / 2;
  const foot = at.y + PAD + at.height;
  const half = Math.min(at.width * 0.45, 150);
  cx.lineWidth = 1;
  for (let k = 0; k < 3; k++) {
    const reach = half * (1 - k * 0.3);
    cx.beginPath();
    cx.moveTo(middle - reach, foot - 2 + k * 4);
    cx.lineTo(middle + reach, foot - 2 + k * 4);
    cx.stroke();
  }
}

/** A plate as it's laid out (page px): its title, its line, its figure's place and its parts named. */
export interface PlateLayout { title: WordsLaid; line: WordsLaid; figure: Placed | null; parts: PartLaid[] }

/** `foe`'s plate laid out, measured in `cx` (its words' fonts are set on it), its figure from `source` (none: no
 *  figure and no parts). */
export function plateLayout(cx: Ctx, foe: EnemyId, source: Source | null): PlateLayout {
  const title = titleLaid(cx, foe);
  const line = lineLaid(cx, foe);
  if (!source) return { title, line, figure: null, parts: [] };
  const figure = placed(source);
  const laid = laidParts(cx, source, figure, FOE_PLATES[foe]?.parts ?? []);
  cx.font = `italic 700 ${PART.size}px ${BODY}`;
  return { title, line, figure, parts: laid.map((l) => partLaid(cx, source, figure, l)) };
}

/** How the figure of `source` is engraved for a plate `w` px wide: its scale and its pad (plate px). */
export function engravedAt(source: Source, w: number): { scale: number; pad: number } {
  const k = w / PAGE.w;
  return { scale: placed(source).scale * k, pad: Math.round(PAD * k) };
}

/**
 * The whole plate of `foe` drawn onto `cx` (`w` by `h` px, parchment already laid by the caller): `source` its
 * picture read for engraving (`engravingSource`), or null while it's being made (its frame and words alone), and
 * its figure engraved already at `engravedAt`'s scale (`engraved`: none, engraved here in one task).
 */
export function drawFoePlate(
  cx: Ctx, w: number, h: number, foe: EnemyId, source: Source | null, engraved?: HTMLCanvasElement,
): void {
  const k = w / PAGE.w;
  cx.save();
  cx.scale(k, h / PAGE.h);
  cx.lineJoin = 'round';
  cx.lineCap = 'round';
  const layout = plateLayout(cx, foe, source);
  frame(cx, foe);
  words(cx, layout.title, layout.line);
  const at = layout.figure;
  if (source && at) {
    ground(cx, at);
    cx.save();
    cx.setTransform(1, 0, 0, 1, 0, 0);
    const figure = engraved ?? engrave(source, at.scale * k, Math.round(PAD * k));
    cx.drawImage(figure, Math.round(at.x * k), Math.round(at.y * k));
    cx.restore();
    cx.fillStyle = INK;
    cx.strokeStyle = INK;
    cx.font = `italic 700 ${PART.size}px ${BODY}`;
    for (const part of layout.parts) named(cx, part);
  }
  cx.restore();
}
