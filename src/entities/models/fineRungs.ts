// The pieces of a hero whose features are millimetres, and those his own shadow shows a rung's flats on, marked as
// they're built so that the rungs of his detail (`shadowDetail.ts`, `detailOf`) hold them closer to their own surface
// than the rest of him.
import type { Geometry } from '../../engine/api/index.ts';

/** `geometry` held closer to its own surface on every rung. */
export function fineRungs(geometry: Geometry): void {
  geometry.userData.fineRungs = true;
}

/** Whether the rungs hold `geometry` closer than the rest of him. */
export const isFine = (geometry: Geometry): boolean => !!geometry.userData.fineRungs;
