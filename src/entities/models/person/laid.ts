// A piece of cloth laid on another: the nearest place on a surface given as rows of points, as `strip` draws it.
import { Triangle, Vec3 } from '../../../engine/api/index.ts';

/** a surface as its rows of points, each as long as the next */
export type Rows = readonly (readonly Vec3[])[];

/** The nearest place to `point` on any of `surfaces`, of their faces within `reach` of it (m), or null for none. */
export function nearestOn(surfaces: readonly Rows[], point: Vec3, reach: number): Vec3 | null {
  const [face, at] = [new Triangle(), new Vec3()];
  let best: Vec3 | null = null;
  let least = reach;
  for (const rows of surfaces) for (let row = 0; row + 1 < rows.length; row++) for (let k = 0; k + 1 < rows[row].length; k++) {
    const [low, lowNext, high, highNext] = [rows[row][k], rows[row][k + 1], rows[row + 1][k], rows[row + 1][k + 1]];
    if (low.distanceTo(point) > reach) continue;
    for (const third of [low, highNext]) {
      face.set(third, lowNext, high).closestPointToPoint(point, at);
      const far = at.distanceTo(point);
      if (far < least) [best, least] = [(best ?? new Vec3()).copy(at), far];
    }
  }
  return best;
}

/** How far ahead (+z) the front of `surfaces` is at a place across and up, or null where there's none. */
export function frontAt(surfaces: readonly Rows[], x: number, y: number): number | null {
  let front: number | null = null;
  for (const rows of surfaces) for (let row = 0; row + 1 < rows.length; row++) for (let k = 0; k + 1 < rows[row].length; k++) {
    const [low, lowNext, high, highNext] = [rows[row][k], rows[row][k + 1], rows[row + 1][k], rows[row + 1][k + 1]];
    for (const third of [low, highNext]) {
      const whole = (lowNext.x - third.x) * (high.y - third.y) - (high.x - third.x) * (lowNext.y - third.y);
      if (Math.abs(whole) < 1e-9) continue;
      const ofNext = ((x - third.x) * (high.y - third.y) - (high.x - third.x) * (y - third.y)) / whole;
      const ofHigh = ((lowNext.x - third.x) * (y - third.y) - (x - third.x) * (lowNext.y - third.y)) / whole;
      if (ofNext < 0 || ofHigh < 0 || ofNext + ofHigh > 1) continue;
      const z = third.z + ofNext * (lowNext.z - third.z) + ofHigh * (high.z - third.z);
      if (z > (front ?? 0)) front = z;
    }
  }
  return front;
}

/** `rows`' edges brought onto `surfaces`, the cloth between them following less and less towards its middle: its sides
 *  and its last row (its first is left where it lies). */
export function edgesLaid(rows: Vec3[][], surfaces: readonly Rows[]): void {
  const moved = (point: Vec3): Vec3 => (nearestOn(surfaces, point, 0.09) ?? point).clone().sub(point);
  for (const [k, row] of rows.entries()) {
    if (k === 0) continue;
    const last = row.length - 1;
    if (k === rows.length - 1) {
      for (const point of row) point.add(moved(point));
      continue;
    }
    const [left, right] = [moved(row[0]), moved(row[last])];
    for (const [i, point] of row.entries()) {
      point.addScaledVector(left, Math.max(0, 1 - (2 * i) / last) ** 2);
      point.addScaledVector(right, Math.max(0, (2 * i) / last - 1) ** 2);
    }
  }
}
