// The ward's ground floor painted for its map (wardMap.ts), a part a step: run by a worker (wardPaint.worker.ts), and on the
// page where there is none.
import type { Spot } from '../../../data/castlePlan';
import { disc } from '../../../ui/minimapPropKit';
import { circle, INK, standing, type Ctx, type Metre } from './ink';
import { paintGarden } from './gardenPlan';
import { paintBuilt } from './wardBuilt';
import { paintHill } from './hill';
import { paintGround } from './wardLand';
import { paintWalls } from './wallTops';

/** all of the ward, the garden's far alcove and the gate's drums with it */
export const ROUND = { x: 11, z: -15, r: 57 };

/** Each lamp from over it, by day as by night: its iron hood, and its glass seen round that. */
function paintLamps(c: Ctx, metre: Metre, lamps: readonly Spot[]): void {
  for (const [x, z] of lamps) {
    standing(c, metre, circle(0.36, x, z), INK.lampGlass, 1.6, 0.1);
    disc(c, x, z, 0.17, INK.iron);
  }
}

/** All of it on `c`, `metre` px a metre and `reach` m round its middle, its lamps at `lamps`; the keep's roof left off where it's
 *  `opened`, for a floor of it to be laid there. */
export function* paintWard(c: Ctx, metre: Metre, reach: number, lamps: readonly Spot[], opened = false): Generator<void> {
  yield* paintHill(c, metre, { ...ROUND, r: reach });
  yield* paintGround(c, metre);
  yield* paintBuilt(c, metre);
  yield* paintGarden(c, metre);
  paintLamps(c, metre, lamps);
  yield;
  yield* paintWalls(c, metre, opened);
}
