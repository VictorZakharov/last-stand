// The sheep's and the cows' hair: the coats' (coat.ts), one material for each of a body's levels, so that each comes as
// the last goes (levels.ts). Apart from coat.ts, which the animals' worker reads: a look is the page's.
import type { LitMaterial } from '../../engine/api/index.ts';
import { rustLook } from '../../engine/custom';
import { levelLook } from '../../engine/looks/levels';
import { anotherCoat } from './coat';
import { bandOf, LEVELS } from './levels';

let herd: LitMaterial[] | undefined;
/** One for each of its bodies, from the finest to the coarsest. */
export const herdCoats = (): LitMaterial[] => (herd ??= Array.from({ length: LEVELS }, (_, k) => {
  const one = rustLook(anotherCoat(), levelLook(() => bandOf(k)));
  one.name = `fur ${k}`;
  return one;
}));
