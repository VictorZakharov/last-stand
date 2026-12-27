// A floor as a grid of cells, and what's drawn over it and kept off it marked cell by cell (`lab solids`). A
// triangle marks every cell its outline seen from above covers, and every cell its edges cross: a box's top covers
// its cells, and a board stood on edge, seen from above a line, still marks the cells it stands on. A circle marks
// the cells whose middles it holds. Pure, so its unit test runs in Node (test/floorCells.test.mjs).

/** A grid of square cells `size` (m) wide over the floor from (`x0`, `z0`), `columns` by `rows`. */
export interface Grid {
  x0: number;
  z0: number;
  size: number;
  columns: number;
  rows: number;
}

/** A point on the floor (x, z). */
export interface FloorPoint {
  x: number;
  z: number;
}

/** A grid round a box of the floor, `margin` (m) wider each way. */
export function gridOver(min: FloorPoint, max: FloorPoint, size: number, margin = 0): Grid {
  const x0 = min.x - margin;
  const z0 = min.z - margin;
  const columns = Math.max(1, Math.ceil((max.x + margin - x0) / size));
  const rows = Math.max(1, Math.ceil((max.z + margin - z0) / size));
  return { x0, z0, size, columns, rows };
}

/** The index of the cell holding (x, z), or -1 off the grid. */
export function cellAt(grid: Grid, x: number, z: number): number {
  const column = Math.floor((x - grid.x0) / grid.size);
  const row = Math.floor((z - grid.z0) / grid.size);
  if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows) return -1;
  return row * grid.columns + column;
}

/** The middle of cell `index`. */
export function middleOf(grid: Grid, index: number): FloorPoint {
  const column = index % grid.columns;
  const row = Math.floor(index / grid.columns);
  return { x: grid.x0 + (column + 0.5) * grid.size, z: grid.z0 + (row + 0.5) * grid.size };
}

/** How far `b` is round from `a` to `c`: positive one way, negative the other, 0 on the line. */
function turn(a: FloorPoint, b: FloorPoint, c: FloorPoint): number {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

/** Whether `p` stands inside the triangle `a`, `b`, `c` (or on its outline), whichever way it winds. */
function insideTriangle(p: FloorPoint, a: FloorPoint, b: FloorPoint, c: FloorPoint): boolean {
  const ab = turn(a, b, p);
  const bc = turn(b, c, p);
  const ca = turn(c, a, p);
  const anyBelow = ab < 0 || bc < 0 || ca < 0;
  const anyAbove = ab > 0 || bc > 0 || ca > 0;
  return !(anyBelow && anyAbove);
}

/** Marks with `mark` every cell the segment from `a` to `b` crosses (stepped at a quarter of a cell). */
export function markSegment(grid: Grid, cells: Int32Array, a: FloorPoint, b: FloorPoint, mark: number): void {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(length / (grid.size / 4)));
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const index = cellAt(grid, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
    if (index >= 0) cells[index] = mark;
  }
}

/** Marks with `mark` every cell whose middle the triangle covers, seen from above, and every cell its edges cross. */
export function markTriangle(grid: Grid, cells: Int32Array, a: FloorPoint, b: FloorPoint, c: FloorPoint,
  mark: number): void {
  const firstColumn = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - grid.x0) / grid.size));
  const lastColumn = Math.min(grid.columns - 1, Math.floor((Math.max(a.x, b.x, c.x) - grid.x0) / grid.size));
  const firstRow = Math.max(0, Math.floor((Math.min(a.z, b.z, c.z) - grid.z0) / grid.size));
  const lastRow = Math.min(grid.rows - 1, Math.floor((Math.max(a.z, b.z, c.z) - grid.z0) / grid.size));
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const index = row * grid.columns + column;
      if (insideTriangle(middleOf(grid, index), a, b, c)) cells[index] = mark;
    }
  }
  markSegment(grid, cells, a, b, mark);
  markSegment(grid, cells, b, c, mark);
  markSegment(grid, cells, c, a, mark);
}

/** A circle on the floor (an obstacle's). */
export interface FloorCircle {
  x: number;
  z: number;
  r: number;
}

/** Marks with `mark` every cell whose middle the circle holds. */
export function markCircle(grid: Grid, cells: Int32Array, circle: FloorCircle, mark: number): void {
  for (const index of cellsOfCircle(grid, circle)) cells[index] = mark;
}

/** How many cells off along its row each cell's nearest set one is (more than any row's width where the row has
 * none). */
function offAlongRows({ columns, rows }: Grid, cells: Uint8Array): Int32Array {
  const off = new Int32Array(cells.length);
  for (let row = 0; row < rows; row++) {
    const first = row * columns;
    let since = columns;
    for (let index = first; index < first + columns; index++) {
      since = cells[index] ? 0 : since + 1;
      off[index] = since;
    }
    since = columns;
    for (let index = first + columns - 1; index >= first; index--) {
      since = cells[index] ? 0 : since + 1;
      if (since < off[index]) off[index] = since;
    }
  }
  return off;
}

/** Every cell within `reach` (m) of a cell set in `cells` (they too), as a new mask. (A disc laid on each set cell, row
 *  by row: so many rows off, the disc is so many cells wide. Laid cell by cell, the castle's ward took 20 s.) */
export function grown(grid: Grid, cells: Uint8Array, reach: number): Uint8Array {
  const { columns, rows, size } = grid;
  const out = new Uint8Array(cells.length);
  const off = offAlongRows(grid, cells);
  const steps = Math.ceil(reach / size);
  for (let down = -steps; down <= steps; down++) {
    let wide = -1;
    while (wide < columns && Math.hypot(down, wide + 1) * size <= reach) wide++;
    if (wide < 0) continue;
    const last = Math.min(rows, rows - down) * columns;
    for (let index = Math.max(0, -down) * columns; index < last; index++) {
      if (off[index] <= wide) out[index + down * columns] = 1;
    }
  }
  return out;
}

/** The patches of cells set in `cells`, joined side to side: each its cells' indices. */
export function patchesOf(grid: Grid, cells: Uint8Array): number[][] {
  const seen = new Uint8Array(cells.length);
  const patches: number[][] = [];
  for (let start = 0; start < cells.length; start++) {
    if (!cells[start] || seen[start]) continue;
    const patch: number[] = [];
    const queue = [start];
    seen[start] = 1;
    while (queue.length) {
      const index = queue.pop()!;
      patch.push(index);
      for (const next of neighboursOf(grid, index)) {
        if (!cells[next] || seen[next]) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    patches.push(patch);
  }
  return patches;
}

function neighboursOf(grid: Grid, index: number): number[] {
  const column = index % grid.columns;
  const row = Math.floor(index / grid.columns);
  const out: number[] = [];
  if (column > 0) out.push(index - 1);
  if (column < grid.columns - 1) out.push(index + 1);
  if (row > 0) out.push(index - grid.columns);
  if (row < grid.rows - 1) out.push(index + grid.columns);
  return out;
}

/** The cells whose middles the circle holds, by index. */
export function cellsOfCircle(grid: Grid, circle: FloorCircle): number[] {
  const firstColumn = Math.max(0, Math.floor((circle.x - circle.r - grid.x0) / grid.size));
  const lastColumn = Math.min(grid.columns - 1, Math.floor((circle.x + circle.r - grid.x0) / grid.size));
  const firstRow = Math.max(0, Math.floor((circle.z - circle.r - grid.z0) / grid.size));
  const lastRow = Math.min(grid.rows - 1, Math.floor((circle.z + circle.r - grid.z0) / grid.size));
  const out: number[] = [];
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const index = row * grid.columns + column;
      const middle = middleOf(grid, index);
      if (Math.hypot(middle.x - circle.x, middle.z - circle.z) <= circle.r) out.push(index);
    }
  }
  return out;
}
