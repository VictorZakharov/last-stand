// The ward's two floors as relief (world/ground.ts), from the plan (data/castlePlan.ts): under, the ground with its courts,
// the steps and the ramp between them, the keep's landings and the stairs' lower ends; over it the walls' walk all the way
// round, the towers' floors and the stairs' upper ends. A body's on the one his feet are at.
import {
  ALOFT_FROM, COURT, groundAt, KEEP_FLOOR, POSTERN, walkAt, WALLS, WAYS_UP,
} from '../../data/castlePlan';
import type { Relief } from '../ground';

/** the floors' grid: how far it reaches from the ward's middle, and its cell, half a step's going (m): at 0.25 a stair's
 *  steps ran into a slope, and feet stood in the treads. Two floors of it are 8.9 MB while the ward is held. */
const GRID = { half: 66, cell: 0.125 };
/** the squares it's laid by, so many cells a side: one of one height is filled, one of more is asked at each cell */
const SQUARE = 4;
/** how many rows of squares are laid between two yields */
const ROWS_AT_ONCE = 24;

/** `heightAt` laid into `heights` over the square of cells from (i, j). */
function lay(heights: Float32Array, n: number, i: number, j: number, heightAt: (x: number, z: number) => number): void {
  const { half, cell } = GRID;
  const at = (across: number, down: number): number => heightAt(across * cell - half, down * cell - half);
  const [endI, endJ] = [Math.min(n, i + SQUARE), Math.min(n, j + SQUARE)];
  const first = at(i, j);
  const level = [[SQUARE, 0], [0, SQUARE], [SQUARE, SQUARE], [SQUARE / 2, SQUARE / 2]].every(([across, down]) => at(i + across, j + down) === first);
  for (let row = j; row < endJ; row++) {
    if (level) heights.fill(first, row * n + i, row * n + endI);
    else for (let column = i; column < endI; column++) heights[row * n + column] = at(column, row);
  }
}

/** The ward's floors, laid a few rows at a time. */
export function* wardRelief(): Generator<void, Relief, undefined> {
  const { half, cell } = GRID;
  const n = Math.round((half * 2) / cell) + 1;
  const heights = new Float32Array(n * n);
  const upper = new Float32Array(n * n);
  for (let j = 0; j < n; j += SQUARE) {
    for (let i = 0; i < n; i += SQUARE) {
      lay(heights, n, i, j, groundAt);
      lay(upper, n, i, j, (x, z) => walkAt(x, z) ?? groundAt(x, z));
    }
    if ((j / SQUARE) % ROWS_AT_ONCE === ROWS_AT_ONCE - 1) yield;
  }
  const [stair, ...others] = WAYS_UP;
  return {
    half, cell, n, heights, dais: false,
    upper: { heights: upper, from: ALOFT_FROM, top: WALLS.top, stair, others, landings: [POSTERN.top, WALLS.walk, KEEP_FLOOR, COURT] },
  };
}
