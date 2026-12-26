// The village's map as it's painted (ui/villageMap.ts shows it): the village as the minimap draws it close up, every
// roof's courses, the paving's stones, the trees' crowns, the hall open (from the owner: "it should match the fidelity
// of our minimap"; it was a flat wash and ink sketch of its own), laid on a sheet of parchment as a painted map is:
// its paint sunk into the paper and fading out to a bare margin, an inked border round it, a title on a ribbon, a
// compass rose and a scale, and over it all the creases of its folding (villageMapPaper.ts). One picture, drawn once
// a size.
import { canvasOf, readCtx2d } from '../core/textures';
import type { Spot } from '../data/village';
import { drawVillagePlan } from './villageMinimap';
import { warmMinimapTilesSteps } from './villageMinimapDetail';
import { PAPER, ageEdges, paintPaper, paperGrain, paperOutline, wearCreases } from './villageMapPaper';

/** what the map shows of the world (m): x and z from, to, the parchment's shape (the crypt's court reaches 46 m east:
 *  at 39 it ran off the parchment's edge; the palisade goes round the hall of heroes' back at 39 m north; both a fifth
 *  further out again in the village grown, data/villageGrown.ts) */
export const VIEW = { x0: -65.4, x1: 65.4, z0: -52.8, z1: 52.8 };
/** the ink the map is lettered and ruled in */
const INK = '#3a2a1a', INK_SOFT = 'rgba(58, 42, 26, 0.55)';
/** the painting's border: how far in from the sheet's edge it's ruled (a share of the sheet's shorter side), and how
 *  far inside it the paint fades out to the bare paper */
const BORDER = { inset: 0.045, fade: 0.05 };
/** the paint on the paper: the plan's colours lifted as a wash dries (the minimap's plan is drawn dark, to sit
 *  under its marks: `gamma` under 1 lifts its darks most), their colour kept (`rich`: lifted, they grey), and how
 *  much of the paper's own tone shows through the paint (it's laid on by `multiply`) */
const PAINT = { gamma: 0.5, rich: 1.3, share: 0.96 };
/** the sheet's width its sizes below are given for (px) */
const REF = 1500;

/** A point of the world (x, z) as a share of the sheet across and down. */
export function toSheet(x: number, z: number): Spot {
  return [(x - VIEW.x0) / (VIEW.x1 - VIEW.x0), (z - VIEW.z0) / (VIEW.z1 - VIEW.z0)];
}

/** A box on the sheet (px). */
interface Box { x: number; y: number; w: number; h: number }

/** The painting's border on a sheet `w` by `h`. */
function borderOf(w: number, h: number): Box {
  const inset = Math.min(w, h) * BORDER.inset;
  return { x: inset, y: inset, w: w - inset * 2, h: h - inset * 2 };
}

const WASH_LIFT = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * Math.pow(v / 255, PAINT.gamma));

/** Apply the parchment wash transform to rows `[y0, y0 + bh)` of `paint` (pixel-identical to transforming whole). */
function asWashBand(paint: CanvasRenderingContext2D, w: number, y0: number, bh: number): void {
  const image = paint.getImageData(0, y0, w, bh);
  const data = image.data;
  const rich = PAINT.rich;
  for (let i = 0; i < data.length; i += 4) {
    const r = WASH_LIFT[data[i]], green = WASH_LIFT[data[i + 1]], b = WASH_LIFT[data[i + 2]];
    const grey = r * 0.3 + green * 0.59 + b * 0.11;
    data[i] = grey + (r - grey) * rich;
    data[i + 1] = grey + (green - grey) * rich;
    data[i + 2] = grey + (b - grey) * rich;
  }
  paint.putImageData(image, 0, y0);
}

/** The village painted within `border` in yielded steps (pixel-identical at native `w × h`): yields after
 *  `drawVillagePlan` so the GPU finishes rasterizing asynchronously and between 4 horizontal wash bands so boot
 *  never blocks 300+ ms on one synchronous readback. */
function* paintVillageSteps(g: CanvasRenderingContext2D, w: number, h: number, border: Box): Generator<void, void, undefined> {
  yield* warmMinimapTilesSteps();
  const metre = w / (VIEW.x1 - VIEW.x0);
  // CPU-backed (`readCtx2d`) because `drawVillagePlan` reads CPU pattern tiles and `asWashBand` calls `getImageData`
  // on every row; GPU-backed `ctx2d` forced 64–145 ms synchronous GPU Finish stalls in `mottleGround`.
  const paint = readCtx2d(canvasOf(w, h));
  paint.translate(-VIEW.x0 * metre, -VIEW.z0 * metre);
  drawVillagePlan(paint, metre);
  paint.resetTransform();
  yield;
  const bands = 4;
  for (let band = 0; band < bands; band++) {
    const y0 = Math.floor((band * h) / bands);
    const y1 = Math.floor(((band + 1) * h) / bands);
    if (y1 > y0) asWashBand(paint, w, y0, y1 - y0);
    if (band + 1 < bands) yield;
  }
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
  }
  paperGrain(g, w, h, 0.55);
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

/** A small panel of bare paper ruled in ink, for the scale bar `long` by `tall` at (x, y) and its words. */
function barePanel(g: CanvasRenderingContext2D, x: number, y: number, long: number, tall: number,
  unit: number): void {
  const pad = 9 * unit;
  const [left, top, width, height] = [x - pad, y - tall / 2 - pad * 0.7, long + pad * 2, tall + pad * 1.4 + 15 * unit];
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

/** A compass rose at (x, y), `r` px to its longest points: north up; two rings ticked round, sixteen points in three
 *  lengths, a fleur at its north. */
function drawCompass(g: CanvasRenderingContext2D, x: number, y: number, r: number, unit: number): void {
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
  g.fillStyle = INK;
  g.font = `700 ${Math.round(r * 0.3)}px Cinzel, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText('N', 0, -r * 1.1);
  g.restore();
}

/** The map's title on a ribbon at its top, over the border: the band, its ends folded back behind it and cut to a
 *  swallow's tail. */
function drawTitle(g: CanvasRenderingContext2D, w: number, border: Box, unit: number): void {
  const text = 'Wardenhollow';
  const size = Math.round(27 * unit);
  g.font = `700 ${size}px Cinzel, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const half = g.measureText(text).width / 2 + size * 1.1, tall = size * 1.75;
  const x = w / 2, y = border.y + tall * 0.18;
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
  g.fillStyle = INK;
  g.fillText(text, x, y + size * 0.06);
}

/** how long the scale's bar is (m, a pace a metre) */
const SCALE_PACES = 20;
/** A scale from (x, y): a bar of `SCALE_PACES` m in four parts, inked and bare by turns, its length said under it. */
function drawScale(g: CanvasRenderingContext2D, x: number, y: number, metre: number, unit: number): void {
  const paces = SCALE_PACES, long = paces * metre, tall = 6 * unit;
  barePanel(g, x, y, long, tall, unit);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(0.6, unit);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = k % 2 === 0 ? INK : PAPER;
    g.fillRect(x + (k * long) / 4, y - tall / 2, long / 4, tall);
  }
  g.strokeRect(x, y - tall / 2, long, tall);
  g.fillStyle = INK;
  g.font = `700 ${Math.round(11 * unit)}px Cinzel, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText(`${paces} paces`, x + long / 2, y + tall);
}

/** The whole map on `g`, `w` by `h` px, yielding between heavy stages so boot can paint loading frames. */
export function* drawMapSteps(g: CanvasRenderingContext2D, w: number, h: number): Generator<void, void, undefined> {
  const unit = w / REF, metre = w / (VIEW.x1 - VIEW.x0);
  const outline = paperOutline(w, h);
  const border = borderOf(w, h);
  paintPaper(g, w, h, outline);
  g.save();
  g.clip(outline);
  yield* paintVillageSteps(g, w, h, border);
  ruleBorder(g, border, unit);
  const corner = Math.min(w, h) * 0.105;
  // (the rose in an upper corner and the scale mid-edge: held through the eyes (entities/heldMap.ts), his thumbs
  // lie on the lower corners, and lay over both there)
  drawCompass(g, border.x + corner, border.y + corner, corner * 0.6, unit);
  drawScale(g, border.x + border.w / 2 - SCALE_PACES * metre / 2, border.y + border.h - corner * 0.42, metre, unit);
  drawTitle(g, w, border, unit);
  wearCreases(g, w, h);
  g.restore();
  ageEdges(g, w, h, outline);
}

/** The whole map on `g`, `w` by `h` px. */
export function drawMap(g: CanvasRenderingContext2D, w: number, h: number): void {
  for (const _ of drawMapSteps(g, w, h)) { /* run synchronously */ }
}
