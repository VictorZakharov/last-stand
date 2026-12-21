// The tavern's bottles' paper labels (from play, "for bottles we need stickers on them, so they look real"): eight
// labels painted once into one atlas of 1024 by 512 (256 a label: 2 MB on the GPU, 2.7 with its smaller levels; at
// 128 a label they read blurred from the bar, from play, "can we get higher quality textures here ?"), each on aged
// paper with a ruled border, a word in a printer's serif (what's in it: plain words, no maker's name), a device and
// lines of small print; and each label a band wrapped round a bottle's body a hair off its
// glass (or a card on a case bottle's flat face), its uv laid into one of the atlas's cells. All the labels are one
// mesh in one material.
import { CanvasTexture, Geometry, LitMaterial, SRGBColorSpace } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { lettered } from '../core/lettered';
import { mulberry } from '../util';

/** the atlas's size and its cells (columns by rows) */
const WIDTH = 1024;
const COLUMNS = 4;
const ROWS = 2;
const CELL = WIDTH / COLUMNS;
/** a label is laid out on a cell of 128 and painted at the cell's size */
const DRAWN = 128;
/** how many labels it holds */
export const LABELS = COLUMNS * ROWS;

/** A label as printed: its paper, its ink, the word printed on it and its small print. */
export interface LabelPrint {
  paper: string;
  ink: string;
  word: string;
  lines: readonly string[];
}

/** An atlas's grid of labels: its columns and rows (`labelOn` lays a label's uv into one of its cells). */
export interface LabelGrid {
  columns: number;
  rows: number;
}

/** each label: its paper, its ink, the word printed on it and its small print (not all on white paper: from play,
 *  "not all labels need to be white", some dark or coloured, printed in gold or cream) */
const PRINTS: readonly LabelPrint[] = [
  { paper: '#e8dcb8', ink: '#5a1a10', word: 'ALE', lines: ['BROWN & STRONG', 'BREWED IN THE VALE'] },
  { paper: '#1c2a4a', ink: '#d8b45a', word: 'MEAD', lines: ['OF WILD HONEY', 'LAID DOWN THREE WINTERS'] },
  { paper: '#efe4c8', ink: '#2a2a20', word: 'RYE', lines: ['TWICE DISTILLED', 'FROM THE HIGH FIELDS'] },
  { paper: '#c8862a', ink: '#2a1408', word: 'CIDER', lines: ['DRY & STILL', 'OF THE ORCHARD'] },
  { paper: '#24402a', ink: '#e8dcb0', word: 'SLOE', lines: ['GIN OF SLOES', 'PICKED AFTER FROST'] },
  { paper: '#6a1a18', ink: '#e6c878', word: 'PORT', lines: ['RUBY & SWEET', 'AGED IN OAK'] },
  { paper: '#1a1714', ink: '#c8a050', word: 'BITTERS', lines: ['OF ROOTS & BARK', 'A FEW DROPS ONLY'] },
  { paper: '#e6d2a8', ink: '#3a2410', word: 'BRANDY', lines: ['FINE OLD', 'OF THE SOUTHERN VINES'] },
];

/** how a label is laid out: a double rule round it (a printer's plain card), a band of ink across it with its word
 *  reversed out of it, an oval cartouche round its word, or bars at its head and foot. One layout for all eight read
 *  as one label in eight colours (#1003, from #989's review: "the labels share one layout") */
type Layout = 'ruled' | 'band' | 'oval' | 'bars';
const LAYOUTS: readonly Layout[] = ['ruled', 'band', 'oval', 'bars'];

/** The word's size for its length (px of the cell of 128), less where its layout gives it less room. */
const wordSize = (word: string, room = 1): number => (word.length > 8 ? 17 : word.length > 5 ? 22 : 30) * room;

/** The device over or under the word, its middle at `y` (px): a star, a sheaf or a ring, by `k`. */
function device(context: CanvasRenderingContext2D, k: number, y: number): void {
  context.beginPath();
  if (k % 3 === 0) {
    for (let p = 0; p < 10; p++) {
      const angle = (p / 10) * Math.PI * 2 - Math.PI / 2, r = p % 2 ? 4 : 9;
      context.lineTo(DRAWN / 2 + Math.cos(angle) * r, y + Math.sin(angle) * r);
    }
    context.closePath();
    context.fill();
  } else if (k % 3 === 1) {
    for (const lean of [-0.35, 0, 0.35]) {
      context.moveTo(DRAWN / 2, y + 7);
      context.lineTo(DRAWN / 2 + Math.sin(lean) * 14, y + 7 - Math.cos(lean) * 14);
    }
    context.lineWidth = 2;
    context.stroke();
  } else {
    context.lineWidth = 2;
    context.arc(DRAWN / 2, y, 8, 0, Math.PI * 2);
    context.stroke();
  }
}

/** One label painted in its cell (`cell` across, `columns` to a row): paper aged at its edges, then its layout's rules,
 *  its word, a device and small print. */
function paint(context: CanvasRenderingContext2D, print: LabelPrint, k: number, columns: number, cell: number,
  rng: () => number): void {
  const { paper, ink, word, lines } = print;
  const x0 = (k % columns) * cell, y0 = Math.floor(k / columns) * cell;
  context.save();
  context.translate(x0, y0);
  // (laid out in a cell of 128 whatever the cell's size)
  context.scale(cell / DRAWN, cell / DRAWN);
  context.fillStyle = paper;
  context.fillRect(0, 0, DRAWN, DRAWN);
  // (aged: darker toward its edges, foxed in spots)
  const age = context.createRadialGradient(DRAWN / 2, DRAWN / 2, DRAWN * 0.25, DRAWN / 2, DRAWN / 2, DRAWN * 0.75);
  age.addColorStop(0, 'rgba(90, 60, 20, 0)');
  age.addColorStop(1, 'rgba(90, 60, 20, 0.35)');
  context.fillStyle = age;
  context.fillRect(0, 0, DRAWN, DRAWN);
  for (let spot = 0; spot < 12; spot++) {
    context.fillStyle = `rgba(110, 70, 30, ${0.08 + rng() * 0.12})`;
    context.beginPath();
    context.arc(rng() * DRAWN, rng() * DRAWN, 1 + rng() * 3, 0, Math.PI * 2);
    context.fill();
  }
  context.strokeStyle = ink;
  context.fillStyle = ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const serif = 'Georgia, \'Times New Roman\', serif';
  const small = (text: string, y: number, style = 'bold 8.5px'): void => {
    context.font = `${style} ${serif}`;
    context.fillText(text, DRAWN / 2, y, DRAWN * 0.74);
  };
  const number = `No. ${10 + Math.floor(rng() * 89)}`;
  const layout = LAYOUTS[k % LAYOUTS.length];
  if (layout === 'ruled') {
    // (a double rule round it, the device over the word, small print under a rule, a number at its foot)
    context.lineWidth = 3;
    context.strokeRect(7, 7, DRAWN - 14, DRAWN - 14);
    context.lineWidth = 1;
    context.strokeRect(12, 12, DRAWN - 24, DRAWN - 24);
    context.font = `bold ${wordSize(word)}px ${serif}`;
    context.fillText(word, DRAWN / 2, DRAWN * 0.42, DRAWN * 0.78);
    device(context, k, DRAWN * 0.2);
    context.fillRect(DRAWN * 0.25, DRAWN * 0.56, DRAWN * 0.5, 1.5);
    lines.forEach((line, at) => small(line, DRAWN * (0.66 + at * 0.09)));
    small(number, DRAWN * 0.86, 'italic 7.5px');
  } else if (layout === 'band') {
    // (a band of ink across its upper half, the word in the paper's colour on it; the device and small print under)
    context.lineWidth = 1.5;
    context.strokeRect(5, 5, DRAWN - 10, DRAWN - 10);
    context.fillRect(5, DRAWN * 0.2, DRAWN - 10, DRAWN * 0.26);
    context.fillStyle = paper;
    context.font = `bold ${wordSize(word, 0.92)}px ${serif}`;
    context.fillText(word, DRAWN / 2, DRAWN * 0.33, DRAWN * 0.8);
    context.fillStyle = ink;
    small(lines[0] ?? '', DRAWN * 0.12);
    device(context, k, DRAWN * 0.6);
    lines.slice(1).forEach((line, at) => small(line, DRAWN * (0.78 + at * 0.09)));
    small(number, DRAWN * 0.89, 'italic 7.5px');
  } else if (layout === 'oval') {
    // (an oval cartouche round the word, a fine rule inside it; a line of print over it and under it, dots in the
    // corners)
    context.lineWidth = 2.5;
    context.beginPath();
    context.ellipse(DRAWN / 2, DRAWN * 0.5, DRAWN * 0.42, DRAWN * 0.27, 0, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 0.8;
    context.beginPath();
    context.ellipse(DRAWN / 2, DRAWN * 0.5, DRAWN * 0.37, DRAWN * 0.22, 0, 0, Math.PI * 2);
    context.stroke();
    for (const [x, y] of [[10, 10], [DRAWN - 10, 10], [10, DRAWN - 10], [DRAWN - 10, DRAWN - 10]]) {
      context.beginPath();
      context.arc(x, y, 2.5, 0, Math.PI * 2);
      context.fill();
    }
    context.font = `bold ${wordSize(word, 0.85)}px ${serif}`;
    context.fillText(word, DRAWN / 2, DRAWN * 0.5, DRAWN * 0.66);
    small(lines[0] ?? '', DRAWN * 0.13);
    small(lines[1] ?? number, DRAWN * 0.87, 'italic 8px');
  } else {
    // (thick bars at its head and foot, no border: the word high, the device under it, the print between the bars)
    context.fillRect(0, 4, DRAWN, 7);
    context.fillRect(0, DRAWN - 11, DRAWN, 7);
    context.fillRect(0, 14, DRAWN, 1);
    context.fillRect(0, DRAWN - 15, DRAWN, 1);
    context.font = `bold ${wordSize(word)}px ${serif}`;
    context.fillText(word, DRAWN / 2, DRAWN * 0.33, DRAWN * 0.84);
    device(context, k, DRAWN * 0.55);
    lines.forEach((line, at) => small(line, DRAWN * (0.7 + at * 0.09), at ? 'italic 8px' : 'bold 8.5px'));
  }
  context.restore();
}

/** An atlas of `prints`, `grid` of cells `cell` across, painted once with the stream `seed`: its material, paper's
 *  matte, its print drawn at the screen's own pixels whatever the scene's (core/lettered.ts). */
export function labelAtlas(prints: readonly LabelPrint[], grid: LabelGrid, cell: number, seed: number): LitMaterial {
  const canvas = canvasOf(grid.columns * cell, grid.rows * cell), context = ctx2d(canvas), rng = mulberry(seed);
  prints.forEach((print, k) => paint(context, print, k, grid.columns, cell, rng));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return lettered(new LitMaterial({ map, roughness: 0.85 }));
}

/** The tavern's labels' material, one for all of them: its atlas painted once. */
let made: LitMaterial | null = null;
export function labelMaterial(): LitMaterial {
  made ??= labelAtlas(PRINTS, { columns: COLUMNS, rows: ROWS }, CELL, 7343);
  return made;
}

/** Where a label sits on a bottle: wrapped round its body (`radius`, `arc` rad wide) or on its flat face (`face`, m
 *  out from its axis, `wide` across), from `from` to `to` up it (m). */
export interface LabelPlace {
  from: number;
  to: number;
  radius?: number;
  /** the band's radius at its top, where the body narrows under it (a jar's belly); `radius` at its foot */
  radiusTop?: number;
  arc?: number;
  face?: number;
  wide?: number;
}

/** a label's uv laid into cell `k` of an atlas of `grid`, a margin in, from a uv of 0 to 1 */
function intoCell(geometry: Geometry, k: number, grid: LabelGrid): void {
  const uv = geometry.attributes.uv;
  const column = k % grid.columns, row = Math.floor(k / grid.columns);
  for (let i = 0; i < uv.count; i++) {
    const u = (column + 0.02 + uv.getX(i) * 0.96) / grid.columns;
    // (the canvas's rows run down, a texture's v up: three flips the canvas as it uploads it)
    const v = 1 - (row + 0.02 + (1 - uv.getY(i)) * 0.96) / grid.rows;
    uv.setXY(i, u, v);
  }
}

/** A label of cell `k` (of the tavern's atlas, or `grid`) as it sits on a bottle whose foot is the origin, facing
 *  +z: a band round its body a hair off the glass, or a card on its flat face. */
export function labelOn(place: LabelPlace, k: number, grid: LabelGrid = { columns: COLUMNS, rows: ROWS }): Geometry {
  const high = place.to - place.from;
  let geometry: Geometry;
  if (place.face !== undefined) {
    geometry = shapes.plane(place.wide ?? 0.04, high).translate(0, place.from + high / 2, place.face + 0.0008);
  } else {
    const radius = (place.radius ?? 0.03) + 0.0008, arc = place.arc ?? 1.4;
    const radiusTop = place.radiusTop === undefined ? radius : place.radiusTop + 0.0008;
    // (a cylinder's open side, its middle facing +z: three's start from +z at 0, round toward +x)
    geometry = shapes.cylinder(radiusTop, radius, high, 8, 1, true, -arc / 2, arc)
      .translate(0, place.from + high / 2, 0);
  }
  intoCell(geometry, k, grid);
  return geometry;
}
