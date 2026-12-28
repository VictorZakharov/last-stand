// What has reached the workbench and the stew. Between requisition and
// cooking, leave the previous meal out while the cellar crew sends up the next.
import { supplyRound } from './bayQueue.ts';
import { COOK, dayBook, manifest, pantryAt, RUNS } from './dayBook.ts';

function batch(index: number) {
  const { chest, sack, barrel, basket } = dayBook(index, pantryAt('basket'));
  const reserveFlour = Math.max(0, sack.kitchen - manifest(index, 'sack').received);
  return {
    index, roots: chest.kitchen, flour: sack.kitchen, meat: barrel.kitchen, oil: basket.kitchen,
    // Only the shortfall counts as dipping into the reserve. The cellar
    // still issues its oldest lot first even on a good delivery.
    reserveFlour, crock: Math.min(1, sack.stored / sack.opening),
    reserveOil: Math.max(0, basket.kitchen - manifest(index, 'basket').received),
  };
}

export type Meal = ReturnType<typeof batch>;
const batches: Meal[] = [];

/** The last cooked batch carries the kitchen through the night and dawn. */
export function mealAt(hour: number): Meal {
  const { index, time } = supplyRound(hour);
  const ready = index - (time + 1e-7 < COOK ? 1 : 0);
  const serving = ready < 0 || ready >= RUNS ? RUNS - 1 : ready;
  return batches[serving] ??= batch(serving);
}
