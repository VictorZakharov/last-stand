// The watch's practice range, by the west tower (built by world/places/practiceRange.ts, its grass worn by
// world/village.ts): the archers shoot from the mark by the river path's end down a lane of their own at a straw butt,
// bales stacked behind it and the palisade behind them. The butt stood on the grass by itself behind a house, facing its
// wall (from Kenneth: "this also seems out of place").
import type { Spot } from './village';

/** the butt's middle, the way it faces (rad about y: up the lane, to the mark), and how far off the mark is (m) */
export const RANGE = { x: -39.25, z: 7.75, faces: 3.25, long: 11 };
/** A place on the range: `side` m to the right of the lane's middle as the butt faces, `on` m up it from the butt. */
export function onRange(side: number, on: number): Spot {
  const c = Math.cos(RANGE.faces), s = Math.sin(RANGE.faces);
  return [RANGE.x + side * c + on * s, RANGE.z + on * c - side * s];
}
