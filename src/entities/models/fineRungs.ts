// The pieces of a hero whose features are millimetres, and those his own shadow shows a rung's flats on, marked as
// they're built so that the rungs of his detail (`shadowDetail.ts`, `detailOf`) hold them closer to their own surface
// than the rest of him. A module of its own, as the heads are built in workers that simplify nothing.
import type { Geometry } from '../../engine/api/index.ts';

/** How closely a rung holds a geometry: as the pieces of a head are held, or as his face. */
export type Fineness = 'fine' | 'face';

/** `geometry` held closer to its own surface on every rung; a `face` closer still on the nearest. */
export function fineRungs(geometry: Geometry, how: Fineness = 'fine'): void {
  geometry.userData.fineRungs = how;
}

/** How closely the rungs hold `geometry`, or undefined for as the rest of him. */
export const finenessOf = (geometry: Geometry): Fineness | undefined => geometry.userData.fineRungs;
