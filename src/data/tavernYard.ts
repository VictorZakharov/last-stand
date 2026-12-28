// The Ember & Oak forecourt shared by the village builder and its meadow worker.
import type { Cottage, Spot } from './village';

export const TAVERN_COTTAGE = 5;

/** where each thing stands (m, the cottage's frame; `turn` about y) */
export const SETTLE_AT = { x: -2.1, z: 2.86, turn: 0 };
export const TABLE = { x: -2.5, z: 4.75, turn: 0.12, long: 2.0, deep: 0.72, high: 0.76, bench: 0.66 };
export const MENU = { x: -0.95, z: 3.75, turn: 0.35, wide: 0.52, high: 1.0 };
export const BARRELS = [{ x: 2.05, z: 2.86, r: 0.3, high: 0.82 }, { x: 2.72, z: 2.88, r: 0.32, high: 0.88 }, { x: 2.42, z: 3.42, r: 0.24, high: 0.6 }];
export const TUB = { x: 1.42, z: 2.82, r: 0.25, high: 0.4 };
export const WOOD = { x: 3.43, z: 1.0, long: 1.9, rows: 6, r: 0.085, deep: 0.42 };

/** A patch of ground trodden bare: its middle in the cottage's frame and how far round (m). */
export type Worn = readonly [x: number, z: number, r: number];

/** A point of the cottage's frame in the village's. */
export const inVillage = (c: Cottage, x: number, z: number): Spot => {
  const cos = Math.cos(c.facing), sin = Math.sin(c.facing);
  return [c.x + (x * cos + z * sin) * c.size, c.z + (z * cos - x * sin) * c.size];
};

/** the ground trodden bare round the table, before the settle, by the board, the barrels and the woodpile */
export const TAVERN_WORN: readonly Worn[] = [
  [TABLE.x - 0.5, TABLE.z, 1.25], [TABLE.x + 0.6, TABLE.z - 0.1, 1.2], [SETTLE_AT.x, SETTLE_AT.z + 0.5, 1.0],
  [MENU.x, MENU.z, 0.7], [2.3, 3.0, 0.85], [WOOD.x + 0.1, WOOD.z, 0.8],
];
