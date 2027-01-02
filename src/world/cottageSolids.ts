// The village's cottages as the solids that hide what stands behind them (`behindWalls.ts`): each its plaster walls up
// into its roof's slopes, closed all round (its windows are panes on the wall, lit from their own picture, and nothing
// past them shows), hiding while no house is thinned: over the shoulder and through his eyes, never from above.
import { Box3, Plane, Vec3 } from '../engine/api/index.ts';
import { housesWhole } from '../core/seeThrough';
import { COTTAGES, type Cottage } from '../data/village';
import type { Behind } from './behindWalls';
import { landHeight } from './villageLand';
import { COTTAGE, cottageHigh } from './villagePlan';

/** how far inside a cottage's drawn faces its solid stands (m): its slates are as thick, and their undersides count */
const WITHIN = 0.12;

/** `cottage`'s walls and roof as a solid. */
function cottageSolid(cottage: Cottage): Behind {
  const { x, z, facing, size } = cottage, { h, rise } = cottageHigh(cottage), base = landHeight(x, z);
  const across = new Vec3(Math.cos(facing), 0, -Math.sin(facing));
  const out = new Vec3(Math.sin(facing), 0, Math.cos(facing));
  const half = (COTTAGE.w / 2) * size - WITHIN, deep = (COTTAGE.d / 2) * size - WITHIN;
  // (the slopes run from the ridge down past the walls to their eaves)
  const run = (COTTAGE.d / 2 + COTTAGE.eave) * size, ridge = new Vec3(x, base + (h + rise) * size - WITHIN, z);
  const faces: Plane[] = [];
  for (const side of [1, -1]) {
    for (const [way, far] of [[across, half], [out, deep]] as const) {
      const normal = way.clone().multiplyScalar(side);
      faces.push(new Plane().setFromNormalAndCoplanarPoint(normal, new Vec3(x, 0, z).addScaledVector(normal, far)));
    }
    const slope = out.clone().multiplyScalar(side * rise * size).setY(run).normalize();
    faces.push(new Plane().setFromNormalAndCoplanarPoint(slope, ridge));
  }
  const reach = Math.hypot(half, deep);
  const bounds = new Box3(new Vec3(x - reach, 0, z - reach), new Vec3(x + reach, ridge.y, z + reach));
  return { faces, bounds, openTop: false, whole: housesWhole };
}

/** Open plots such as the smith's have no enclosing walls to hide the view through them. */
export const cottageSolids = (): Behind[] => COTTAGES.filter(c => !c.open).map(cottageSolid);
