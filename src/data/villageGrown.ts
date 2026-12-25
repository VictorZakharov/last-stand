// Where the village's places stand grown out from its square (data/village.ts lays them out): a module of its own,
// so the places' files, read by data/village.ts as it's made, take it without coming round to it.

/** a point of the village's floor (x, z) */
type Spot = [number, number];

/** The village grown out from its square (from the owner, of the Homestead's wing hard against the cottage beside it:
 *  "will need to make a village larger to fit the expanded homestead, and be able to walk around all those houses
 *  normally + some extra (not too thin walkways)"): a place laid out `from` m or more from the fountain stands as much
 *  further out again as `by` makes its distance past that. The square, the terrace with its hall and what stands on
 *  them, and the training yard with its road (set to the square's curbs) stand as they did; the cottages, the
 *  palisade, its ways out and their roads, the groves, the campfire and the boards are laid out where they stood and
 *  grown by `grown`. Grown by a quarter
 *  first, and to 1.42 of it with the houses laid out afresh (from Kenneth: "Need to expand village a bit, some parts
 *  seem quite cluttered / littered with houses"). `lab village --only walkwaysWide` holds every walkway as wide as a street. */
export const GROWN = { from: 8, by: 1.42 };

/** Where a place laid out at (x, z) stands in the grown village (`GROWN`). */
export function grown([x, z]: readonly [number, number]): Spot {
  const far = Math.hypot(x, z);
  if (far <= GROWN.from) return [x, z];
  const share = (GROWN.from + (far - GROWN.from) * GROWN.by) / far;
  return [x * share, z * share];
}

