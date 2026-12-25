// Face harness: a triangle laid over a grid of square cells, for the outlines and depths the page's own measures read
// off a hero's meshes (beard.ts, hair.ts, shoulders.ts).

/** A corner on the grid: how many cells across and up it lies, then whatever the measure keeps with it. */
export type Corner = readonly [across: number, up: number, ...rest: number[]];

/** A grid's size in cells, and the least a triangle's doubled area may be to cover any (one seen edge on doesn't). */
export interface Grid {
  width: number;
  height: number;
  thinnest: number;
}

/** how far outside an edge a cell's middle still counts as on it, as a share of the triangle */
const ON_EDGE = -1e-6;

/** `visit` called with each cell whose middle the triangle covers: its place in the grid's rows, and each corner's
 *  share of it. */
export function eachCell(
  [a, b, c]: readonly [Corner, Corner, Corner],
  { width, height, thinnest }: Grid,
  visit: (cell: number, shareA: number, shareB: number, shareC: number) => void,
): void {
  const area = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(area) < thinnest) return;
  const left = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const right = Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const bottom = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const top = Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  for (let row = bottom; row <= top; row++) {
    const y = row + 0.5;
    for (let column = left; column <= right; column++) {
      const x = column + 0.5;
      const shareA = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / area;
      const shareB = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / area;
      const shareC = 1 - shareA - shareB;
      if (shareA < ON_EDGE || shareB < ON_EDGE || shareC < ON_EDGE) continue;
      visit(row * width + column, shareA, shareB, shareC);
    }
  }
}
