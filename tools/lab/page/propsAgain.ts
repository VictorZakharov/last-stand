// A place's breakable props put back for a set-up on a page kept from an earlier measure: whole again, and each in
// the place it had among the obstacles. The game puts a broken one back at the list's end, which no player can tell;
// but a blow on two of them then met them in the other order, and drew its random numbers in that order.
import { G } from '../../../src/state';
import type { Obstacle } from '../../../src/types';

/** each obstacle's place in its list, by when it was first met there */
const placeOf = new WeakMap<Obstacle, number>();
let met = 0;

/** Every broken prop back, in its own place among the obstacles of the place shown. */
export function propsAgain(): void {
  G.arena.restoreProps();
  const { obstacles } = G.arena;
  for (const obstacle of obstacles) {
    if (!placeOf.has(obstacle)) placeOf.set(obstacle, met++);
  }
  obstacles.sort((one, other) => placeOf.get(one)! - placeOf.get(other)!);
}
