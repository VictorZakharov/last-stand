// The far trees' pictures: each of the pass's trees as it's grown, seen level from the side, painted leaf by leaf onto one
// sheet, the leaves at its back first and darker, so a wood of pictures is the wood he walks by. And the frond a fir's bough
// is cut from.
import { ctx2d, textureFromCanvas } from '../../../core/textures';
import { type CanvasTexture, type Geometry, Vec3 } from '../../../engine/api/index.ts';
import { mulberry, TAU } from '../../../util';
import { growTree, thinnedLeaves, TREE_KINDS } from '../../ezTrees';
import { leafClusterTexture } from '../../foliage';
import { MARGIN, SHEET, WIDE } from './farWoods';
import { FIRS, growFir } from './firs';

const canvas = (wide: number, high: number): HTMLCanvasElement => Object.assign(document.createElement('canvas'), { width: wide, height: high });

let frond: CanvasTexture | null = null;
/** A fir's bough from above, its foot at the picture's foot: a twig, its side twigs, and needles all along them. */
export function frondTexture(): CanvasTexture {
  if (frond) return frond;
  const side = 256, picture = canvas(side, side), pen = ctx2d(picture), rng = mulberry(29);
  const twig = (x: number, y: number, way: number, long: number, wide: number, light: number): void => {
    const [dx, dy] = [Math.cos(way), Math.sin(way)];
    const count = Math.round(long / 2.1);
    for (let k = 0; k < count; k++) {
      const share = k / count, [px, py] = [x + dx * long * share, y + dy * long * share];
      for (const hand of [-1, 1]) {
        const needle = way + hand * (0.75 + rng() * 0.35), reach = wide * (1 - share * 0.55) * (0.75 + rng() * 0.5);
        const tone = light * (0.62 + rng() * 0.5);
        pen.strokeStyle = `rgb(${Math.round(78 * tone)},${Math.round(122 * tone)},${Math.round(74 * tone)})`;
        pen.lineWidth = 2.1;
        pen.beginPath();
        pen.moveTo(px, py);
        pen.lineTo(px + Math.cos(needle) * reach, py + Math.sin(needle) * reach);
        pen.stroke();
      }
    }
  };
  const up = -Math.PI / 2;
  for (const pass of [0.6, 1]) {
    for (let k = 0; k < 11; k++) {
      const share = (k + 0.4) / 11.5;
      for (const hand of [-1, 1]) {
        const long = side * (0.46 * (1 - share) ** 0.75 + 0.05) * (0.86 + rng() * 0.24);
        twig(side / 2, side * (0.99 - share * 0.86), up + hand * (0.98 - share * 0.34 + (rng() - 0.5) * 0.12), long, 15 - share * 5, pass * (0.85 + share * 0.35));
      }
    }
  }
  twig(side / 2, side * 0.99, up, side * 0.95, 14, 1.15);
  pen.strokeStyle = 'rgb(58,48,34)';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(side / 2, side);
  pen.lineTo(side / 2, side * 0.3);
  pen.stroke();
  frond = textureFromCanvas(picture);
  frond.anisotropy = 4;
  return frond;
}

/** `picture` at four lights, the darkest first: a leaf at a crown's back is in its shade. */
function shades(picture: HTMLCanvasElement, tint: string): HTMLCanvasElement[] {
  return [0.34, 0.52, 0.76, 1].map((light) => {
    const made = canvas(96, 96), pen = ctx2d(made);
    pen.drawImage(picture, 0, 0, 96, 96);
    pen.globalCompositeOperation = 'source-atop';
    pen.globalAlpha = 1 - light;
    pen.fillStyle = tint;
    pen.fillRect(0, 0, 96, 96);
    return made;
  });
}

/** One thing to paint: how near it is, and how. */
interface Stroke { near: number; paint(): void }

/** What a tree is painted of: its leaves' cards (four corners each, their picture's foot at the second and third) or its
 *  boughs' strips (six corners), and its bark. */
interface Sitter { bark: Geometry; leaves: Geometry; picture: HTMLCanvasElement[]; corners: 4 | 6; wide: number }

/** How big a tree's place on the sheet is, and the clear edge round its picture (px). */
const CELL = 256, CLEAR = CELL * MARGIN;
/** the least a far fir's skirt stands over its foot (of its height): its boughs hang under where they leave the trunk, and in
 *  the ground on a card they were cut in a straight line, with no trunk to stand on */
const SKIRT_FROM = 0.2;

/** `sitter` painted into the sheet with its foot at (`left` + half, `foot`), turned by `turn`. */
function portrait(pen: CanvasRenderingContext2D, sitter: Sitter, left: number, foot: number, turn: number): void {
  const high = CELL - CLEAR * 2, [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  // (a leafy cell is as wide as it's high for a tree, a fir's half that: the sheet's cells are all square)
  const across = high / sitter.wide;
  const spot = new Vec3();
  const read = (geometry: Geometry, k: number): [number, number, number] => {
    spot.fromBufferAttribute(geometry.attributes.position, k);
    return [left + CELL / 2 + (spot.x * cos - spot.z * sin) * across, foot - spot.y * high, spot.x * sin + spot.z * cos];
  };
  const strokes: Stroke[] = [];
  const { index } = sitter.bark;
  for (let k = 0; k < index!.count; k += 3) {
    const [a, b, c] = [0, 1, 2].map((n) => read(sitter.bark, index!.getX(k + n)));
    const lit = 0.45 + 0.3 * Math.min(1, Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 60);
    strokes.push({ near: (a[2] + b[2] + c[2]) / 3 - 0.02, paint() {
      pen.fillStyle = pen.strokeStyle = `rgb(${Math.round(112 * lit)},${Math.round(92 * lit)},${Math.round(70 * lit)})`;
      pen.lineWidth = 0.7;
      pen.beginPath();
      pen.moveTo(a[0], a[1]);
      pen.lineTo(b[0], b[1]);
      pen.lineTo(c[0], c[1]);
      pen.closePath();
      pen.fill();
      pen.stroke();
    } });
  }
  const { count } = sitter.leaves.attributes.position;
  const deep = sitter.leaves.boundingSphere!.radius * 0.6;
  for (let k = 0; k + sitter.corners <= count; k += sitter.corners) {
    const corners = Array.from({ length: sitter.corners }, (_, n) => read(sitter.leaves, k + n));
    const near = corners.reduce((sum, corner) => sum + corner[2], 0) / corners.length;
    const middle = corners.reduce((sum, corner) => sum + corner[1], 0) / corners.length;
    // (in the light at the front and the top, in the crown's own shade behind and under it)
    const light = 0.5 + (near / deep) * 0.34 + ((foot - middle) / high - 0.55) * 0.55;
    const picture = sitter.picture[Math.min(3, Math.max(0, Math.floor(light * 4)))];
    // (a card's picture runs from its foot's left to its head's right, its two sides given)
    const strips = sitter.corners === 4 ? [[corners[1], corners[2], corners[0], 0, 1]] : [[corners[0], corners[1], corners[2], 0, 0.5], [corners[2], corners[3], corners[4], 0.5, 1]];
    strokes.push({ near, paint() {
      for (const [footLeft, footRight, headLeft, from, to] of strips as [number[], number[], number[], number, number][]) {
        const size = picture.width, tall = size * (to - from);
        pen.setTransform((footRight[0] - footLeft[0]) / size, (footRight[1] - footLeft[1]) / size,
          (footLeft[0] - headLeft[0]) / tall, (footLeft[1] - headLeft[1]) / tall, headLeft[0], headLeft[1]);
        pen.drawImage(picture, 0, size * (1 - to), size, tall, 0, 0, size, tall);
      }
      pen.setTransform(1, 0, 0, 1, 0, 0);
    } });
  }
  strokes.sort((a, b) => a.near - b.near);
  for (const { paint } of strokes) paint();
}

let sheet: CanvasTexture | null = null;
/** The sheet of them all, blank till they're painted. */
export function treeSheet(): CanvasTexture {
  if (sheet) return sheet;
  sheet = textureFromCanvas(canvas(CELL * SHEET.across, CELL * SHEET.down));
  sheet.anisotropy = 4;
  return sheet;
}

let painted = false;
/** The far trees' portraits painted, one at a time. */
export function* paintTrees(): Generator<void> {
  if (painted) return;
  painted = true;
  const pen = ctx2d(treeSheet().image as HTMLCanvasElement);
  const rng = mulberry(8);
  const needles = shades(frondTexture().image as HTMLCanvasElement, 'rgb(12,24,20)');
  const leaves = shades(leafClusterTexture().image as HTMLCanvasElement, 'rgb(14,30,10)');
  const clipped = (cell: number, row: number, paint: (left: number, foot: number) => void): void => {
    const [left, head] = [cell * CELL, row * CELL];
    pen.save();
    pen.beginPath();
    pen.rect(left + CLEAR, head + CLEAR, CELL - CLEAR * 2, CELL - CLEAR * 2);
    pen.clip();
    paint(left, head + CELL - CLEAR);
    pen.restore();
  };
  for (let cell = 0; cell < SHEET.across; cell++) {
    const grown = FIRS[cell % FIRS.length];
    const fir = growFir({ ...grown, from: Math.max(grown.from, SKIRT_FROM) });
    clipped(cell, SHEET.firs, (left, foot) => portrait(pen, { bark: fir.bark, leaves: fir.boughs, picture: needles, corners: 6, wide: WIDE.fir }, left, foot, rng() * TAU));
    yield;
    const kind = growTree(TREE_KINDS[cell % 3]);
    const crown = thinnedLeaves(kind.leaves, 0.7, 1.15, cell + 1);
    clipped(cell, SHEET.leafy, (left, foot) => portrait(pen, { bark: kind.bark, leaves: crown, picture: leaves, corners: 4, wide: WIDE.leafy }, left, foot, rng() * TAU));
    yield;
  }
  treeSheet().needsUpdate = true;
}
