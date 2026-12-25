// Face harness: anthropometric landmarks on the model, found from its distance field (face.ts, mm in the face's
// frame) with the definitions the reference's hand-placed points follow (annotate), so the two compare point for
// point (analysis/points.ts). Used by pictures.ts in the page (projected through its camera) and by quick Node
// checks.
import { EYE, headSDF, type FaceShape } from '../../src/entities/models/face';

/** A point in the face's frame (mm): x (his left +), y (up), z (forward). */
export type P3 = [number, number, number];

/** the skin is met when the field is under this (mm); a step goes this share of the field's distance, and at least so
 *  far */
const ON_SKIN = 0.05;
const STEP_SHARE = 0.9;
const LEAST_STEP = 0.15;
/** the jaw's front falls back to the neck when it jumps back this far (mm) from one height to the next */
const FALLS_BACK = 6;
/** heights `jawEdge` goes down by (mm), and how much farther back than that the skin may go: about 15 degrees off
 *  edge on */
const JAW_STEP = 0.5;
const EDGE_ON = 3.7;

/** the next step inward from `distance` off the skin (mm) */
const stepFrom = (distance: number): number => Math.max(LEAST_STEP, distance * STEP_SHARE);

/** How far out along `across` the head reaches at height `y` and `along` the view, from 160 mm in: null where a line
 *  there never meets it. */
function reach(face: FaceShape, y: number, across: [number, number], from: [number, number]): number | null {
  let out = 160;
  for (let i = 0; i < 300; i++) {
    const distance = headSDF(from[0] + out * across[0], y, from[1] + out * across[1], face);
    if (distance < ON_SKIN) return out;
    out -= stepFrom(distance);
    if (out < 0) return null;
  }
  return null;
}

/** How far the head reaches along `across` at height `y` (an orthographic view along `view`, `across` its horizontal):
 *  the outline's point, looked for from `nearest` to `farthest` along the view. */
export function extent(
  face: FaceShape, y: number, across: [number, number], view: [number, number], nearest = -60, farthest = 150,
): P3 | null {
  let best: P3 | null = null;
  let widest = -Infinity;
  for (let along = nearest; along <= farthest; along += 2) {
    const from: [number, number] = [along * view[0], along * view[1]];
    const out = reach(face, y, across, from);
    if (out === null || out <= widest) continue;
    widest = out;
    best = [from[0] + out * across[0], y, from[1] + out * across[1]];
  }
  return best;
}

/** The face's front at (x, y): the skin's nearest point to a camera straight ahead. */
export function front(face: FaceShape, x: number, y: number): number {
  let z = 200;
  for (let i = 0; i < 500; i++) {
    const distance = headSDF(x, y, z, face);
    if (distance < ON_SKIN) return z;
    z -= stepFrom(distance);
    if (z < -120) return NaN;
  }
  return z;
}

/** The jaw's lower edge seen from the front at x: going down the face, the last point before its front falls back to
 *  the neck behind it (or away), or turns under so far that it's seen edge on (within about 15 degrees: a jaw rounding
 *  smoothly into the neck has no jump to find). */
export function jawEdge(face: FaceShape, x: number, from = 60): P3 | null {
  let last: P3 | null = null;
  for (let y = from; y > -60; y -= JAW_STEP) {
    const z = front(face, x, y);
    if (!Number.isFinite(z) || (last && z < last[2] - FALLS_BACK)) return last;
    if (last && last[2] - z > JAW_STEP * EDGE_ON) return last;
    last = [x, y, z];
  }
  return last;
}

/** How far `point` lies from the line through `from` and `to`, in the picture's plane (x and y). */
function offLine(point: P3, from: P3, to: P3): number {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  return Math.abs((point[0] - from[0]) * dy - (point[1] - from[1]) * dx) / Math.hypot(dx, dy);
}

/** The corner of an outline between `from` and `to`: its point farthest off the line between them (the first of
 *  `points` when there are none). */
function cornerOf(points: P3[], from: P3, to: P3, wanted: (point: P3) => boolean): P3 {
  let corner = points[0];
  let farthest = -1;
  for (const point of points) {
    if (!wanted(point)) continue;
    const off = offLine(point, from, to);
    if (off > farthest) {
      farthest = off;
      corner = point;
    }
  }
  return corner;
}

/** The face's side at height `y`, seen from the front. */
const sideAt = (face: FaceShape, y: number): P3 | null => extent(face, y, [1, 0], [0, 1], 12);

/** The face's side at its widest, at the cheekbones. */
function cheekbone(face: FaceShape): P3 {
  let widest: P3 | null = null;
  for (let y = 84; y <= 110; y += 1) {
    const side = sideAt(face, y);
    if (side && (!widest || side[0] > widest[0])) widest = side;
  }
  return widest!;
}

/** The jaw's lower edge from the chin's middle outward, a point a millimetre, as far as it's seen. */
function jawLine(face: FaceShape, from: number): P3[] {
  const jaw: P3[] = [];
  for (let x = 0; x <= 75; x += 1) {
    const edge = jawEdge(face, x, from);
    if (!edge) break;
    jaw.push(edge);
  }
  return jaw;
}

/** `jaw`'s line carried on up the face's side to height `to`. */
function upTheSide(face: FaceShape, jaw: P3[], to: number): P3[] {
  const outline = [...jaw];
  for (let y = jaw[jaw.length - 1][1]; y <= to; y += 1) {
    const side = sideAt(face, y);
    if (side && side[0] >= outline[outline.length - 1][0] - 0.5) outline.push(side);
  }
  return outline;
}

/**
 * The front view's points, his left side (+x; the right mirrors it): the pupil, the face's side at the brow (ft), its
 * widest at the cheekbones (zy), at the mouth's corners (cheek), the jaw's angle (go: the corner between the side and
 * the jaw's line), the jaw line's middle (jaw), the chin's corner (chin: where the jaw line turns along the chin's
 * bottom), its bottom (me). The cheek is taken `cheekAt` of the way down from the pupils to the chin's bottom (a
 * reference's mouth corners: 0.61).
 */
export function frontPoints(face: FaceShape, cheekAt = 0.61): Record<string, P3> {
  const zy = cheekbone(face);
  const mouth = EYE.y - 64;
  const jaw = jawLine(face, mouth);
  const me = jaw[0];
  // (the outline from the chin out along the jaw's line, then up the side)
  const go = cornerOf(upTheSide(face, jaw, mouth), me, zy, (point) => point[1] < zy[1]);
  const chin = cornerOf(jaw, me, go, (point) => point[0] <= go[0]);
  const middle = (chin[0] + go[0]) / 2;
  const offMiddle = (point: P3): number => Math.abs(point[0] - middle);
  return {
    pupil: [EYE.x, EYE.y, EYE.z + EYE.r],
    ft: sideAt(face, EYE.y + 13)!,
    zy,
    me,
    cheek: sideAt(face, EYE.y - cheekAt * (EYE.y - me[1]))!,
    go,
    chin,
    jaw: jaw.reduce((nearest, point) => (offMiddle(point) < offMiddle(nearest) ? point : nearest)),
  };
}
