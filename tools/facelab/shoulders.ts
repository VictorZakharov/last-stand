// Facelab: a hero's shoulders at rest, the body's outline seen square from the front (the chest joint's frame, 2 mm
// cells), its top edge from the neck out over each shoulder: the slope from the neck to the shoulder's top (a man's
// trapezius: about 20 degrees) and any bump, how far the outline rises again above its lowest point nearer the neck
// (the arm's tube top standing over the body: the mage's tunic, a round barrel with the arms' tubes stood beside it,
// read as a coat hanger). Run in the page by bodyMeasures.mjs.
import { Mesh, Node } from '../../src/engine/api/index.ts';
import type { Model } from '../../src/types';
import { eachTriangle, faceOf, isShown, isUnder, placeIn } from './meshes';
import { type Corner, eachCell, type Grid } from './raster';

/** One shoulder's outline. */
export interface ShoulderShape {
  /** `left` or `right`, his own */
  side: string;
  /** how steeply the outline falls from the neck to the shoulder's top (degrees) */
  slope: number;
  /** how far it rises again above its lowest point nearer the neck (mm) */
  bump: number;
}

/** a cell's side (m), and where the grid's corner is in the chest joint's frame (m) */
const CELL = 0.002;
const LEFT = -0.4;
const BOTTOM = -0.1;
const GRID: Grid = { width: 400, height: 300, thinnest: 1e-12 };
/** the outline's readings: how far out from the middle, from the neck to past the shoulder (m) */
const FROM = 0.08;
const TO = 0.3001;
const STEP = 0.01;
/** the shoulder's top, for the slope (m out from the middle) */
const SHOULDER_TOP = 0.2;
/** how far that is out from where the neck ends (m) */
const REACH = 0.12;

/** The cells the body covers seen from the front, without the head, what he holds and his flask. */
function bodyOutline(model: Model): Uint8Array {
  const covered = new Uint8Array(GRID.width * GRID.height);
  const head = faceOf(model.root)?.parent ?? null;
  const held = model.tip?.parent ?? null;
  const place = placeIn(model.joints!.chest.matrixWorld.clone().invert());
  const inFlask = (node: Node): boolean => {
    for (let at: Node | null = node; at; at = at.parent) {
      if (at.name === 'flask') return true;
    }
    return false;
  };
  const isBody = (node: Node): boolean => isShown(node) && !inFlask(node)
    && !(head && isUnder(node, head)) && !(held && isUnder(node, held));
  const onGrid = ([x, y]: readonly number[]): Corner => [(x - LEFT) / CELL, (y - BOTTOM) / CELL];
  model.root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !isBody(node)) return;
    eachTriangle(mesh, place, (a, b, c) => {
      eachCell([onGrid(a), onGrid(b), onGrid(c)], GRID, (cell) => {
        covered[cell] = 1;
      });
    });
  });
  return covered;
}

/** The height (m) of the outline's top edge `x` m out from the middle, NaN where there's no body. */
function topAt(covered: Uint8Array, x: number): number {
  const column = Math.round((x - LEFT) / CELL);
  for (let row = GRID.height - 1; row >= 0; row--) {
    if (covered[row * GRID.width + column]) return BOTTOM + (row + 0.5) * CELL;
  }
  return NaN;
}

/** How far the outline rises again above its lowest point nearer the neck (m): a shoulder only falls from it. */
function bumpOf(heights: number[]): number {
  let bump = 0;
  let lowest = heights[0];
  for (const height of heights) {
    if (Number.isNaN(height)) continue;
    bump = Math.max(bump, height - lowest);
    lowest = Math.min(lowest, height);
  }
  return bump;
}

/** Both shoulders of `model` as it's posed and dressed now, his left first. */
export function measureShoulders(model: Model): ShoulderShape[] {
  model.root.updateMatrixWorld(true);
  const covered = bodyOutline(model);
  return [1, -1].map((side) => {
    const heights: number[] = [];
    for (let x = FROM; x <= TO; x += STEP) heights.push(topAt(covered, side * x));
    const fall = heights[0] - topAt(covered, side * SHOULDER_TOP);
    return {
      side: side > 0 ? 'left' : 'right',
      // (in tenths of a degree, then in degrees; the bump in tenths of a mm, then in mm)
      slope: Math.round(Math.atan2(fall, REACH) * 1800 / Math.PI) / 10,
      bump: Math.round(bumpOf(heights) * 10000) / 10,
    };
  });
}
