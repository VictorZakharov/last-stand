// The ward's two floors as relief (world/ground.ts), from the plan (data/castlePlan.ts): under, the ground with its courts,
// the steps and the ramp between them, the keep's landings and the stairs' lower ends; over it the walls' walk all the way
// round, the towers' floors and the stairs' upper ends, and the keep's roof far over them (data/castleRoof.ts). A body's on the
// one his feet are at.
import {
  ALOFT_FROM, COURT, groundAt, KEEP_FLOOR, POSTERN, WALLS, WAYS_UP,
} from '../../data/castlePlan.ts';
import { upperAt, ROOF_LEVELS } from '../../data/castleRoof.ts';
import type { Relief } from '../ground';

/** the floors' grid: how far it reaches from the ward's middle, and its cell, half a step's going (m): at 0.25 a stair's
 *  steps ran into a slope, and feet stood in the treads. Two floors of it are 8.9 MB while the ward is held. */
const GRID = { half: 66, cell: 0.125 };
/** the squares it's laid by, so many cells a side: one of one height is filled, one of more is asked at each cell */
const SQUARE = 4;
/** The ward's floors. Adjacent squares share their corners, and the upper floor defaults to the lower.
 *  Keep two rows of unrounded samples for the level tests. Only uneven squares need individual cells. */
export function* wardRelief(): Generator<void, Relief, undefined> {
  const { half, cell } = GRID;
  const n = Math.round((half * 2) / cell) + 1;
  const heights = new Float32Array(n * n);
  const upper = new Float32Array(n * n);
  const columns = Math.ceil(n / SQUARE);
  const row = () => ({ low: new Float64Array(columns + 1), high: new Float64Array(columns + 1) });
  const sample = ({ low, high }: ReturnType<typeof row>, j: number): void => {
    const z = j * cell - half;
    for (let k = 0; k <= columns; k++) {
      const x = k * SQUARE * cell - half;
      low[k] = groundAt(x, z);
      high[k] = upperAt(x, z) ?? low[k];
    }
  };
  let top = row(), bottom = row();
  sample(top, 0);
  for (let j = 0; j < n; j += SQUARE) {
    sample(bottom, j + SQUARE);
    const z = (j + SQUARE / 2) * cell - half;
    for (let k = 0; k < columns; k++) {
      const i = k * SQUARE;
      const x = (i + SQUARE / 2) * cell - half;
      const low = top.low[k], high = top.high[k];
      const centre = groundAt(x, z);
      const flat = low === centre && low === top.low[k + 1] && low === bottom.low[k] && low === bottom.low[k + 1];
      const level = high === (upperAt(x, z) ?? centre) && high === top.high[k + 1] && high === bottom.high[k] && high === bottom.high[k + 1];
      const end = Math.min(n, i + SQUARE);
      for (let y = j; y < Math.min(n, j + SQUARE); y++) {
        const base = y * n;
        if (flat) heights.fill(low, base + i, base + end);
        if (level) upper.fill(high, base + i, base + end);
        if (flat && level) continue;
        for (let col = i; col < end; col++) {
          const atX = col * cell - half, atZ = y * cell - half;
          if (!flat) heights[base + col] = groundAt(atX, atZ);
          if (!level) upper[base + col] = upperAt(atX, atZ) ?? (flat ? groundAt(atX, atZ) : heights[base + col]);
        }
      }
    }
    [top, bottom] = [bottom, top];
    yield;
  }
  const [stair, ...others] = WAYS_UP;
  return {
    half, cell, n, heights, dais: false,
    upper: { heights: upper, from: ALOFT_FROM, top: ROOF_LEVELS[0], stair, others,
      landings: [...ROOF_LEVELS.slice(1), WALLS.top, POSTERN.top, WALLS.walk, KEEP_FLOOR, COURT] },
  };
}
