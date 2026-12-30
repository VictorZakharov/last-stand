// A large map as it's painted (ui/villageMap.ts shows it): the village's (villageMapArt.ts), and that of any place that
// describes its own (`PlaceMap.sheet`, world/placeMap.ts). What it's of is drawn as its minimap draws it close up (from
// the owner: "it should match the fidelity of our minimap"; it was a flat wash and ink sketch of its own), laid on a
// sheet of parchment as a painted map is: its paint sunk into the paper and fading out to a bare margin, an inked border
// round it, a title on a ribbon, a compass rose and a scale, and over it all the creases of its folding
// (villageMapPaper.ts). It's drawn once, as shapes (sheetAside.ts), so it's as sharp however close it's brought. It runs in
// a worker too, which has none of the page's fonts: its words come as outlines (`wordsOf`).
import { canvasOf, readCtx2d } from '../core/textures';
import type { Spot } from '../data/village';
import type { CalledContext } from '../engine/shapeCalls';
import { letterOn, outlinedLetters, type Letters } from './sheetLetters';
import { PAPER, ageEdges, paintPaper, paperGrain, paperOutline, wearCreases } from './villageMapPaper';

/** how wide its creases are (a share of the paper's own, `wearCreases`): fine enough to be looked at close, and seen with it lying whole */
const CREASE = 0.6;

/** What a map shows of the world (m): x and z from, to, in the parchment's shape (78 by 63). */
export interface SheetView { x0: number; x1: number; z0: number; z1: number }
/** How the plan's colours are lifted as a wash dries: `gamma` under 1 lifts its darks most, their colour kept by
 *  `rich` (lifted, they grey). */
export interface Wash { gamma: number; rich: number }
/** What's painted on a sheet. */
export interface SheetPainted {
  title: string;
  view: SheetView;
  /** the place drawn on `c` in its own metres, `metre` px each, a part a step */
  paint(c: CanvasRenderingContext2D, metre: number): Generator<void, void, undefined>;
  wash?: Wash;
  scale?: SheetScale;
  /** how the title meets the fold through the sheet's middle: how far aside it stands (px of the sheet at `REF`), and how much
   *  of its ink is left on the fold (a share); none: in the middle, as the fold wore it */
  onFold?: { aside: number; ink: number };
}
/** Where along the foot of the border the scale stands (a share of the way across: its middle), and its words' size (px of
 *  the sheet at `REF`). */
export interface SheetScale { at: number; words: number }
const SCALE: SheetScale = { at: 0.5, words: 11 };

/** the ink the map is lettered and ruled in */
const INK = '#3a2a1a', INK_SOFT = 'rgba(58, 42, 26, 0.55)';
/** the painting's border: how far in from the sheet's edge it's ruled (a share of the sheet's shorter side), and how
 *  far inside it the paint fades out to the bare paper */
const BORDER = { inset: 0.045, fade: 0.05 };
/** the paint on the paper: a dark plan's wash (the minimap's is drawn dark, to sit under its marks), and how much of the
 *  paper's own tone shows through the paint (it's laid on by `multiply`) */
const PAINT = { gamma: 0.5, rich: 1.3, share: 0.96 };
/** the sheet's width its sizes below are given for (px) */
const REF = 1500;

/** A point of the world (x, z) as a share of a sheet that shows `view`, across and down. */
export const onSheet = (view: SheetView, x: number, z: number): Spot =>
  [(x - view.x0) / (view.x1 - view.x0), (z - view.z0) / (view.z1 - view.z0)];

/** The point of the world at a share of a sheet that shows `view`, across and down. */
export const offSheet = (view: SheetView, across: number, down: number): Spot =>
  [view.x0 + across * (view.x1 - view.x0), view.z0 + down * (view.z1 - view.z0)];

/** A word lettered on a sheet: its type's size (px), and which part of it stands at its spot. */
interface Lettered { text: string; size: number; baseline: CanvasTextBaseline }
/** Words' outlines made ahead on the page, for a sheet drawn where the page's fonts aren't. */
export type Words = Readonly<Record<string, Letters>>;

/** How wide `word` is (px). */
const wideOf = ({ text, size }: Lettered, words: Words): number => words[text].wide * size;

/** `word` lettered at (x, y), its middle there across. */
function letter(g: CanvasRenderingContext2D, { text, size }: Lettered, x: number, y: number, words: Words): void {
  const outlines = new Path2D();
  letterOn(outlines, words[text], size, x, y);
  g.fillStyle = INK;
  g.fill(outlines);
}

/** The outlines of a sheet's words, a word a step. On the page: its letters' face is the page's. */
export function* wordsOf({ title, scale }: SheetPainted): Generator<void, Words, undefined> {
  const words: Record<string, Letters> = {};
  for (const { text, baseline } of [titleWord(title, REF), northWord(1), pacesWord(REF, scale)]) {
    words[text] = outlinedLetters(text, '700 px Cinzel, Georgia, serif', baseline);
    yield;
  }
  return words;
}

/** A box on the sheet (px). */
interface Box { x: number; y: number; w: number; h: number }

/** The painting's border on a sheet `w` by `h`. */
function borderOf(w: number, h: number): Box {
  const inset = Math.min(w, h) * BORDER.inset;
  return { x: inset, y: inset, w: w - inset * 2, h: h - inset * 2 };
}

/** The place painted within `border`, a part a step. */
function* paintPlaceSteps(g: CanvasRenderingContext2D, w: number, h: number, border: Box,
  { view, paint: plan, wash = PAINT }: SheetPainted): Generator<void, void, undefined> {
  const metre = w / (view.x1 - view.x0);
  const paint = readCtx2d(canvasOf(w, h));
  paint.setTransform(metre, 0, 0, metre, -view.x0 * metre, -view.z0 * metre);
  yield* plan(paint, metre);
  paint.resetTransform();
  (paint as unknown as CalledContext).tone(wash.gamma, wash.rich);
  yield;
  g.save();
  g.beginPath();
  g.rect(border.x, border.y, border.w, border.h);
  g.clip();
  g.globalAlpha = PAINT.share;
  g.globalCompositeOperation = 'multiply';
  g.drawImage(paint.canvas, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  yield;
  // (the paint thinning out to the bare paper round its edge, as a wash does)
  const fade = Math.min(w, h) * BORDER.fade;
  const sides: [number, number, number, number][] = [
    [border.x, 0, border.x + fade, 0], [border.x + border.w, 0, border.x + border.w - fade, 0],
    [0, border.y, 0, border.y + fade], [0, border.y + border.h, 0, border.y + border.h - fade],
  ];
  for (const [x0, y0, x1, y1] of sides) {
    const thin = g.createLinearGradient(x0, y0, x1, y1);
    thin.addColorStop(0, 'rgba(234, 217, 180, 0.92)');
    thin.addColorStop(0.35, 'rgba(234, 217, 180, 0.45)');
    thin.addColorStop(1, 'rgba(234, 217, 180, 0)');
    g.fillStyle = thin;
    g.fillRect(border.x, border.y, border.w, border.h);
    yield;
  }
  g.restore();
}

/** The border ruled round the painting: a heavy line and a fine one inside it, a small lozenge at each corner. */
function ruleBorder(g: CanvasRenderingContext2D, border: Box, unit: number): void {
  g.strokeStyle = INK;
  g.lineJoin = 'miter';
  g.lineWidth = 2.6 * unit;
  g.strokeRect(border.x, border.y, border.w, border.h);
  const gap = 5.5 * unit;
  g.lineWidth = 0.9 * unit;
  g.strokeStyle = INK_SOFT;
  g.strokeRect(border.x + gap, border.y + gap, border.w - gap * 2, border.h - gap * 2);
  const r = 7 * unit;
  for (const [cx, cy] of [[border.x, border.y], [border.x + border.w, border.y], [border.x, border.y + border.h],
    [border.x + border.w, border.y + border.h]]) {
    g.beginPath();
    g.moveTo(cx, cy - r);
    g.lineTo(cx + r, cy);
    g.lineTo(cx, cy + r);
    g.lineTo(cx - r, cy);
    g.closePath();
    g.fillStyle = PAPER;
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 1.6 * unit;
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, 1.8 * unit, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
  }
}

/** A pale wash of bare paper round (x, y), `r` px out, for what's lettered or drawn in ink over the painting. */
function bareWash(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const wash = g.createRadialGradient(x, y, r * 0.8, x, y, r);
  wash.addColorStop(0, 'rgba(236, 221, 186, 0.9)');
  wash.addColorStop(1, 'rgba(236, 221, 186, 0)');
  g.fillStyle = wash;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A small panel of bare paper ruled in ink, for the scale bar `long` by `tall` at (x, y) and its words, `under` deep. */
function barePanel(g: CanvasRenderingContext2D, x: number, y: number, long: number, tall: number,
  under: number, unit: number): void {
  const pad = 9 * unit;
  const [left, top, width, height] = [x - pad, y - tall / 2 - pad * 0.7, long + pad * 2, tall + pad * 1.4 + under];
  g.fillStyle = 'rgba(236, 221, 186, 0.9)';
  g.fillRect(left, top, width, height);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(0.6, 0.8 * unit);
  g.strokeRect(left, top, width, height);
}

/** A point of the compass: a kite from the middle out to `long`, `half` wide, one side inked and one bare. */
function compassPoint(g: CanvasRenderingContext2D, long: number, half: number, unit: number): void {
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -long);
    g.lineTo(side * half, -half);
    g.closePath();
    g.fillStyle = side < 0 ? INK : PAPER;
    g.fill();
    g.lineWidth = Math.max(0.6, 0.9 * unit);
    g.stroke();
  }
}

/** how far the rose reaches on a sheet `w` by `h` (px), and its middle from the border's corner (a share of the shorter side) */
const ROSE = { corner: 0.105, reach: 0.6 };
const roseReach = (w: number, h: number): number => Math.min(w, h) * ROSE.corner * ROSE.reach;
const northWord = (reach: number): Lettered => ({ text: 'N', size: Math.round(reach * 0.3), baseline: 'alphabetic' });

/** A compass rose at (x, y), `r` px to its longest points: north up; two rings ticked round, sixteen points in three
 *  lengths, a fleur at its north. */
function drawCompass(g: CanvasRenderingContext2D, x: number, y: number, r: number, unit: number, words: Words): void {
  bareWash(g, x, y, r * 1.08);
  g.save();
  g.translate(x, y);
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  for (const [ring, width] of [[0.78, 1.5], [0.7, 0.7], [0.3, 0.7]]) {
    g.lineWidth = Math.max(0.6, width * unit);
    g.beginPath();
    g.arc(0, 0, r * ring, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = Math.max(0.6, 0.8 * unit);
  for (let k = 0; k < 32; k++) {
    const turn = (k * Math.PI) / 16;
    g.beginPath();
    g.moveTo(Math.sin(turn) * r * 0.7, -Math.cos(turn) * r * 0.7);
    g.lineTo(Math.sin(turn) * r * 0.78, -Math.cos(turn) * r * 0.78);
    g.stroke();
  }
  // (the shortest points first, the four winds over them)
  for (const [every, from, long, half] of [[8, 1, 0.5, 0.05], [4, 2, 0.68, 0.085], [4, 0, 1, 0.12]]) {
    for (let k = from; k < 16; k += every) {
      if (every === 8 && k % 2 === 0) continue;
      g.save();
      g.rotate((k * Math.PI) / 8);
      compassPoint(g, r * long, r * half, unit);
      g.restore();
    }
  }
  g.beginPath();
  g.arc(0, 0, r * 0.07, 0, Math.PI * 2);
  g.fillStyle = PAPER;
  g.fill();
  g.stroke();
  letter(g, northWord(r), 0, -r * 1.1, words);
  g.restore();
}

const titleWord = (text: string, w: number): Lettered => (
  { text, size: Math.round(27 * (w / REF)), baseline: 'middle' });

/** Where a title stands: its middle, and how tall its ribbon is (px). */
function titleSpot(size: number, w: number, border: Box, aside = 0): { x: number; y: number; tall: number } {
  const tall = size * 1.75;
  return { x: w / 2 + aside * (w / REF), y: border.y + tall * 0.18, tall };
}
/** Its letters. */
const letterTitle = (g: CanvasRenderingContext2D, word: Lettered, x: number, y: number, words: Words): void =>
  letter(g, word, x, y + word.size * 0.06, words);
/** how far each side of the fold through a title's middle its ink is put back (px of the sheet at `REF`) */
const FOLD_WORN = 7;
/** `title`'s ink put back on the fold through the sheet's middle. */
function inkOverFold(g: CanvasRenderingContext2D, { title, onFold }: SheetPainted, w: number, border: Box, words: Words): void {
  if (!onFold) return;
  const word = titleWord(title, w), worn = FOLD_WORN * (w / REF);
  const { x, y, tall } = titleSpot(word.size, w, border, onFold.aside);
  g.save();
  g.beginPath();
  g.rect(w / 2 - worn, y - tall / 2, worn * 2, tall);
  g.clip();
  g.globalAlpha = onFold.ink;
  letterTitle(g, word, x, y, words);
  g.restore();
}

/** The map's title on a ribbon at its top, over the border: the band, its ends folded back behind it and cut to a
 *  swallow's tail. */
function drawTitle(g: CanvasRenderingContext2D, { title, onFold }: SheetPainted, w: number, border: Box, unit: number,
  words: Words): void {
  const word = titleWord(title, w), { size } = word;
  const { x, y, tall } = titleSpot(size, w, border, onFold?.aside), half = wideOf(word, words) / 2 + size * 1.1;
  const tail = size * 1.5, drop = tall * 0.26, back = size * 0.55;
  g.lineJoin = 'round';
  g.lineWidth = Math.max(1, 1.4 * unit);
  g.strokeStyle = INK;
  for (const side of [-1, 1]) {
    // the tail behind the band, lower, its end notched
    const from = x + side * (half - back), to = x + side * (half + tail);
    g.beginPath();
    g.moveTo(from, y - tall / 2 + drop);
    g.lineTo(to, y - tall / 2 + drop);
    g.lineTo(to - side * size * 0.5, y + drop);
    g.lineTo(to, y + tall / 2 + drop);
    g.lineTo(from, y + tall / 2 + drop);
    g.closePath();
    g.fillStyle = '#d2bb8c';
    g.fill();
    g.stroke();
    // the fold between the band and its tail, in shade
    g.beginPath();
    g.moveTo(x + side * half, y + tall / 2);
    g.lineTo(x + side * (half - back), y + tall / 2 + drop);
    g.lineTo(x + side * (half - back), y + tall / 2);
    g.closePath();
    g.fillStyle = '#7d6440';
    g.fill();
    g.stroke();
  }
  g.fillStyle = '#efe0bc';
  g.fillRect(x - half, y - tall / 2, half * 2, tall);
  g.strokeRect(x - half, y - tall / 2, half * 2, tall);
  g.lineWidth = Math.max(0.6, 0.7 * unit);
  g.strokeStyle = INK_SOFT;
  const inner = size * 0.2;
  g.strokeRect(x - half + inner, y - tall / 2 + inner, half * 2 - inner * 2, tall - inner * 2);
  letterTitle(g, word, x, y, words);
}

/** how long the scale's bar is (m, a pace a metre) */
const SCALE_PACES = 20;
const pacesWord = (w: number, { words }: SheetScale = SCALE): Lettered => (
  { text: `${SCALE_PACES} paces`, size: Math.round(words * (w / REF)), baseline: 'top' });
/** A scale from (x, y): a bar of `SCALE_PACES` m in four parts, inked and bare by turns, its length said under it. */
function drawScale(g: CanvasRenderingContext2D, x: number, y: number, metre: number, w: number, scale: SheetScale,
  words: Words): void {
  const unit = w / REF;
  const paces = SCALE_PACES, long = paces * metre, tall = 6 * unit;
  barePanel(g, x, y, long, tall, (scale.words + 4) * unit, unit);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(0.6, unit);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = k % 2 === 0 ? INK : PAPER;
    g.fillRect(x + (k * long) / 4, y - tall / 2, long / 4, tall);
  }
  g.strokeRect(x, y - tall / 2, long, tall);
  // (larger words stand further under it, in the middle of what the bare panel has for them)
  letter(g, pacesWord(w, scale), x + long / 2, y + tall + (scale.words - SCALE.words) * unit * 0.4, words);
}

/** The whole map of `painted` on `g`, `w` by `h` px, yielding between heavy stages so boot can paint loading frames. */
export function* drawSheetSteps(g: CanvasRenderingContext2D, w: number, h: number, painted: SheetPainted,
  words: Words): Generator<void, void, undefined> {
  const { view } = painted;
  const unit = w / REF, metre = w / (view.x1 - view.x0);
  const outline = paperOutline(w, h);
  const border = borderOf(w, h);
  paintPaper(g, w, h, outline);
  yield;
  g.save();
  g.clip(outline);
  yield* paintPlaceSteps(g, w, h, border, painted);
  yield;
  paperGrain(g, w, h);
  ruleBorder(g, border, unit);
  const corner = Math.min(w, h) * ROSE.corner;
  // (the rose in an upper corner and the scale mid-edge: held through the eyes (entities/heldMap.ts), his thumbs
  // lie on the lower corners, and lay over both there)
  drawCompass(g, border.x + corner, border.y + corner, roseReach(w, h), unit, words);
  const scale = painted.scale ?? SCALE, larger = scale.words - SCALE.words;
  const scaleAt = border.x + border.w * scale.at - SCALE_PACES * metre / 2;
  drawScale(g, scaleAt, border.y + border.h - corner * 0.42 - larger * unit, metre, w, scale, words);
  drawTitle(g, painted, w, border, unit, words);
  yield;
  wearCreases(g, w, h, CREASE);
  inkOverFold(g, painted, w, border, words);
  g.restore();
  yield;
  ageEdges(g, w, h, outline);
}

/** A sheet with nothing painted on it but its border. */
export function* drawBareSheet(g: CanvasRenderingContext2D, w: number, h: number): Generator<void, void, undefined> {
  const outline = paperOutline(w, h);
  paintPaper(g, w, h, outline);
  g.save();
  g.clip(outline);
  yield;
  paperGrain(g, w, h);
  ruleBorder(g, borderOf(w, h), w / REF);
  yield;
  wearCreases(g, w, h, CREASE);
  g.restore();
  ageEdges(g, w, h, outline);
}
