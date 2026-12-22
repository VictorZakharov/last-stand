// A foe's outline laid over its reference's: how near each view comes (the share of the two outlines they have in
// common), how tall and wide ours stands against it, and a sheet of the two drawn over each other. The reference is the
// set's `sheet.png`, the foe four times side by side, cut into its views here.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { existsSync, writeFileSync } from 'node:fs';

/** the views of a reference's sheet, from its left, and of the studio's pictures */
const VIEWS = ['front', 'quarter', 'side', 'back'];
/** how high an outline is read (px), and how much room its width has for each of that */
const HIGH = 240;
const WIDE = Math.round(HIGH * 1.9);
/** how far off the backdrop a pixel is the foe's, summed over its channels */
const FROM_BACKDROP = 60;
/** what's tried to lay one on the other: how much larger ours is drawn, and how far aside (px) */
const SCALES = Array.from({ length: 13 }, (_, k) => 0.85 + k * 0.025);
const ASIDE = Array.from({ length: 41 }, (_, k) => (k - 20) * 2);
/** the heights the widths are read at, as shares of the whole */
const LINES = Array.from({ length: 13 }, (_, k) => 0.04 + k * 0.077);
/** a drawn cell's height on the sheet (px), its outline's colour */
const CELL = 620;
const OUTLINE = '#ffe14a';

/** `solid` with what no path from the picture's edge reaches filled in: a dark patch on a body is the body's. */
function filled(solid, width, height) {
  const open = new Uint8Array(solid.length);
  const left = [];
  const reach = (at) => {
    if (open[at] || solid[at]) return;
    open[at] = 1;
    left.push(at);
  };
  for (let x = 0; x < width; x++) {
    reach(x);
    reach((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    reach(y * width);
    reach(y * width + width - 1);
  }
  while (left.length) {
    const at = left.pop();
    const x = at % width;
    if (x > 0) reach(at - 1);
    if (x < width - 1) reach(at + 1);
    if (at >= width) reach(at - width);
    if (at < solid.length - width) reach(at + width);
  }
  return open.map((is) => 1 - is);
}

/** Where `image` is the foe's, from column `from` to `to`: 1 a pixel, its box and its size. */
function figureOf(image, from = 0, to = image.width) {
  const width = to - from;
  const { height } = image;
  const context = createCanvas(width, height).getContext('2d');
  context.drawImage(image, -from, 0);
  const { data } = context.getImageData(0, 0, width, height);
  const solid = new Uint8Array(width * height);
  const box = { left: width, right: 0, top: height, bottom: 0 };
  for (let y = 0; y < height; y++) {
    const start = y * width * 4;
    const end = start + (width - 1) * 4;
    for (let x = 0; x < width; x++) {
      let off = 0;
      for (let c = 0; c < 3; c++) off += Math.abs(data[start + x * 4 + c] - (data[start + c] + data[end + c]) / 2);
      if (off < FROM_BACKDROP) continue;
      solid[y * width + x] = 1;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x + 1);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y + 1);
    }
  }
  return { solid: filled(solid, width, height), width, height, box };
}

/** The columns a sheet of four is cut at: near each quarter of its width, the middle of its emptiest stretch. */
function cutsOf(sheet) {
  const { solid, width, height } = figureOf(sheet);
  const held = new Float64Array(width);
  for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) held[x] += solid[y * width + x];
  const cuts = [1, 2, 3].map((k) => {
    const near = Math.round(width * k / 4);
    const reach = Math.round(width * 0.09);
    const columns = Array.from({ length: reach * 2 }, (_, i) => near - reach + i);
    const least = Math.min(...columns.map((x) => held[x]));
    const empty = columns.filter((x) => held[x] <= least + height * 0.004);
    return empty[Math.floor(empty.length / 2)];
  });
  return [0, ...cuts, width];
}

/** A figure at the outline's own size: its feet on the bottom line, its middle in the middle, `scale` times the
 *  height. */
function standing({ solid, width, box }, scale = 1, aside = 0) {
  const out = new Uint8Array(WIDE * HIGH);
  const per = (box.bottom - box.top) / (HIGH * 0.86 * scale);
  const middle = (box.left + box.right) / 2;
  for (let y = 0; y < HIGH; y++) {
    const from = Math.floor(box.bottom - (HIGH - y - 0.5) * per);
    if (from < box.top || from >= box.bottom) continue;
    for (let x = 0; x < WIDE; x++) {
      const at = Math.floor(middle + (x - WIDE / 2 - aside) * per);
      if (at >= 0 && at < width) out[y * WIDE + x] = solid[from * width + at];
    }
  }
  return out;
}

/** The share of two outlines' whole that they have in common. */
function common(one, other) {
  let both = 0;
  let either = 0;
  for (let k = 0; k < one.length; k++) {
    both += one[k] & other[k];
    either += one[k] | other[k];
  }
  return either ? both / either : 0;
}

/** Ours laid on the reference as well as it goes: its scale, how far aside and what they have in common. */
function laidOn(ours, reference) {
  const target = standing(reference);
  let best = { share: 0, scale: 1, aside: 0 };
  const tryAt = (scale, aside) => {
    const share = common(standing(ours, scale, aside), target);
    if (share > best.share) best = { share, scale, aside };
  };
  for (const aside of ASIDE) tryAt(1, aside);
  const { aside: found } = best;
  for (const scale of SCALES) for (const more of [-8, -4, 0, 4, 8]) tryAt(scale, found + more);
  return best;
}

/** How wide an outline is at a share `up` of its height, from its first pixel to its last, in shares of its height. */
function widthAt({ solid, width, box }, up) {
  const y = Math.round(box.bottom - 1 - up * (box.bottom - box.top - 1));
  let first = -1;
  let last = -1;
  for (let x = 0; x < width; x++) {
    if (!solid[y * width + x]) continue;
    if (first < 0) first = x;
    last = x;
  }
  return first < 0 ? 0 : (last - first + 1) / (box.bottom - box.top);
}

/** A picture with an outline's edge drawn over it, as a cell of the sheet. */
function drawnUnder(image, from, own, over) {
  const canvas = createCanvas(Math.round(CELL * 0.8), CELL);
  const context = canvas.getContext('2d');
  const per = CELL / HIGH;
  const scale = HIGH * 0.86 * own.scale * per / (own.figure.box.bottom - own.figure.box.top);
  const middle = (own.figure.box.left + own.figure.box.right) / 2;
  context.fillStyle = '#5a6272';
  context.fillRect(0, 0, canvas.width, CELL);
  context.drawImage(image, from, 0, own.figure.width, own.figure.height,
    canvas.width / 2 + own.aside * per - middle * scale, CELL - own.figure.box.bottom * scale,
    own.figure.width * scale, own.figure.height * scale);
  context.fillStyle = OUTLINE;
  const solid = (x, y) => (x >= 0 && x < WIDE && y >= 0 && y < HIGH ? over[y * WIDE + x] : 0);
  for (let y = 0; y < HIGH; y++) {
    for (let x = 0; x < WIDE; x++) {
      if (!solid(x, y) || (solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1))) continue;
      context.fillRect(canvas.width / 2 + (x - WIDE / 2) * per, y * per, 2, 2);
    }
  }
  return canvas;
}

/**
 * Our pictures' outlines against the reference sheet's, written as a sheet (each view: the reference under our outline,
 * then ours under the reference's) and said in lines.
 * @param {Record<string, Buffer>} pictures ours by view
 * @param {string} reference the reference's `sheet.png`
 * @param {number} high how high ours stands (m)
 * @param {string} out the sheet's file
 * @returns {Promise<string[]>} the lines, none where there's no reference
 */
export async function writeOutlines(pictures, reference, high, out) {
  if (!existsSync(reference)) return [];
  const sheet = await loadImage(reference);
  const cuts = cutsOf(sheet);
  const cells = [];
  const said = [];
  const widths = {};
  for (const [k, view] of VIEWS.entries()) {
    const image = await loadImage(pictures[view]);
    const ours = figureOf(image);
    const theirs = figureOf(sheet, cuts[k], cuts[k + 1]);
    const { share, scale, aside } = laidOn(ours, theirs);
    said.push(`${view} ${(share * 100).toFixed(0)}%${scale === 1 ? '' : ` (at ${scale.toFixed(2)} of its height)`}`);
    widths[view] = LINES.map((up) => [widthAt(ours, up) * high, widthAt(theirs, up) * high]);
    cells.push(drawnUnder(sheet, cuts[k], { figure: theirs, scale: 1, aside: 0 }, standing(ours, scale, aside)));
    cells.push(drawnUnder(image, 0, { figure: ours, scale, aside }, standing(theirs)));
  }
  const canvas = createCanvas(cells.reduce((sum, cell) => sum + cell.width + 4, 0), CELL);
  const context = canvas.getContext('2d');
  cells.reduce((left, cell) => {
    context.drawImage(cell, left, 0);
    return left + cell.width + 4;
  }, 0);
  writeFileSync(out, canvas.toBuffer('image/jpeg', 88));
  const pair = ([own, their]) => `${own.toFixed(2)}/${their.toFixed(2)}`;
  return [
    `outline in common with the reference: ${said.join(', ')}`,
    'widths, ours/the reference\'s (m), by height:',
    ...LINES.map((up, k) => (
      `  ${(up * high).toFixed(2)} m: front ${pair(widths.front[k])}, side ${pair(widths.side[k])}`
    )),
  ];
}
