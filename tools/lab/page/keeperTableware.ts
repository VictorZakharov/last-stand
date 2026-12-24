// What stands on the tavern's long table, as solids `HandsClear` reads the keeper's hands against as he wipes it: each
// tankard with its handle, and the supper's plate. The tables themselves were read alone, and with his hands sent 6 cm
// further out his left palm lay beside a tankard with nothing to say whether it went into it.
import { TABLES } from '../../../src/data/tavern';
import { TOP_THINGS } from '../../../src/world/tavernTables';
import type { Solid } from './keeperWatch';

/** a tankard as `houseCup` (world/tavernJoinery.ts) draws it (m): its radius, its height, and its handle, which
 *  stands out along x */
const TANKARD = { r: 0.05, high: 0.13, handle: { from: 0.043, to: 0.087, half: 0.008, low: 0.022, high: 0.11 } };
/** the supper's plate as `supper` (world/houses/tavern.ts) draws it (m), and the room it keeps on the table's top, by
 *  which it's known among the things there */
const PLATE = { r: 0.172, high: 0.031, room: 0.25 };

/** A round thing of radius `r` stood on the long table at (x, z). */
function stood(name: string, x: number, z: number, r: number, high: number): Solid {
  const { top } = TABLES.longTable;
  return { name, x0: x - r, x1: x + r, z0: z - r, z1: z + r, r, bottom: top, top: top + high };
}

/** A tankard at (x, z): its body and its handle. */
function tankard(x: number, z: number): Solid[] {
  const { r, high, handle } = TANKARD, { top } = TABLES.longTable;
  return [stood('a tankard', x, z, r, high), {
    name: 'a tankard\'s handle',
    x0: x + handle.from,
    x1: x + handle.to,
    z0: z - handle.half,
    z1: z + handle.half,
    bottom: top + handle.low,
    top: top + handle.high,
  }];
}

/** The canary's: how far to his left he lays his free palm (m), a tankard there at the table's far end. */
const PALM = { field: 'keeperTable.aside', planted: 0.24 };
let palmWas: number[] | null = null;

/** Lays his free palm where a tankard stands as he wipes the long table, or (`on` false) back where he lays it. */
export function palmOnTankard(on: boolean): void {
  if (on) palmWas = window.__tuned!(PALM.field);
  window.__tune!(PALM.field, on ? [PALM.planted] : palmWas!);
}

/** The tankards and the plate on the long table, where the room as it's built stood them. */
export function longTableware(): Solid[] {
  const { x, z, hx, hz } = TABLES.longTable;
  const on = TOP_THINGS.filter((thing) => Math.abs(thing.x - x) < hx && Math.abs(thing.z - z) < hz);
  return on.flatMap((thing) => {
    if (thing.room === undefined) return tankard(thing.x, thing.z);
    return thing.room === PLATE.room ? [stood('the supper\'s plate', thing.x, thing.z, PLATE.r, PLATE.high)] : [];
  });
}
