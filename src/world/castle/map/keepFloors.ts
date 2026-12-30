// The keep's floors as its maps paint them (keepMaps.ts), by the place each is in: with nothing of the page's, so the large
// map's worker paints one straight onto the sheet brought closer (sheetPaint.ts).
import { CELLAR_PLAN, COLUMNS as VAULT_COLUMNS } from '../../../data/castleCellars';
import { HIGH_PLAN } from '../../../data/castleHigh';
import { BACK, KEEP } from '../../../data/castlePlan';
import { COLUMNS, HALL, INSIDE, STAIR, SWEEP, UPPER } from '../../../data/castleKeep';
import { ROOF_DOORS } from '../../../data/castleRoof';
import { KEEP_PLAN } from '../../../data/castleRooms';
import { ARCHES } from '../../../data/castleStairs';
import { boxed, circle, INK, lined, type Ctx } from './ink';
import { keepFloor, type KeptFloor } from './roomsMap';
import { besideArms, stairDown, stairUp } from './stairArms';

const RAIL = '#cf9a58';
/** how far past the galleries' edge their rail is in the picture of them, seen from over the hall's middle (m): drawn on the edge
 *  itself, a second one stood beside it */
const RAIL_OUT = 0.26;
/** where the great stair's two arms are gone down from, on the galleries (m) */
const ARMS = [-1, 1].map((side) => [side * (SWEEP.x + SWEEP.r - 0.3), SWEEP.z - 0.2] as const);

/** the shade under the galleries' edges: how wide (m), in how many layers, each so dark. In three it was boxes one in another. */
const SHADE = { wide: 2.8, layers: 14, ink: 'rgba(4,6,10,.075)' } as const;

/** The hall seen down from its galleries: what of it has no floor over it. */
function overHall(c: Ctx): void {
  const { north } = UPPER, edge = UPPER.edge + RAIL_OUT, south = UPPER.bridge[0] + RAIL_OUT;
  const well = boxed(-edge, north, edge, south);
  well.addPath(boxed(-HALL.half, -INSIDE.z, HALL.half, north));
  // (a storey down: its colours nearly gone and dark, darker still under the galleries' edge, or its rugs are of this floor)
  c.save();
  c.clip(besideArms(well), 'evenodd');
  c.globalCompositeOperation = 'saturation';
  c.fillStyle = 'rgba(128,128,128,.7)';
  c.fill(well);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = 'rgba(10,14,20,.74)';
  c.fill(well);
  const rail = [[-edge, north], [-edge, south], [edge, south], [edge, north]] as const;
  for (let nth = 1; nth <= SHADE.layers; nth++) lined(c, rail, (SHADE.wide * nth) / SHADE.layers, SHADE.ink);
  c.restore();
  stairDown(c, RAIL);
  // (its rail: thin and of wood, or it's read as one more wall)
  lined(c, rail, 0.36, INK.edge);
  lined(c, rail, 0.18, RAIL);
  c.fillStyle = RAIL;
  for (const side of [-edge, edge]) for (let z = north; z <= south + 1e-6; z += (south - north) / 5) c.fill(circle(0.2, side, z));
}

/** The places in the keep. */
export type KeepPlace = 'castleKeep' | 'castleHigh' | 'castleCellars';

/** Each one's floors, the lowest first. */
export const KEEP_FLOORS: Readonly<Record<KeepPlace, readonly KeptFloor[]>> = {
  castleKeep: [
    keepFloor({
      plan: KEEP_PLAN, arches: ARCHES.ground, door: true, around: 'court', open: stairUp,
      barred: { at: BACK.z - KEEP.z, half: 0.6 },
      columns: { at: COLUMNS.z.flatMap((z) => [[-COLUMNS.x, z], [COLUMNS.x, z]] as const), r: 0.34 },
      paved: ['hall', 'kitchen', 'bakery', 'pantry', 'guardRoom', 'armoury'],
      to: { southwest: ['castleCellars'] },
      ways: [{ at: [0, INSIDE.z + 1], kind: 'door', to: ['castle', 'else'] }, { at: [0, STAIR.head + STAIR.steps * STAIR.run + 0.4], kind: 'up', to: ['castleHigh'] }],
    }),
    keepFloor({
      plan: KEEP_PLAN, up: true, around: 'below', high: UPPER.top, arches: ARCHES.first, open: overHall,
      to: { southwest: ['castleHigh'] },
      ways: ARMS.map((at) => ({ at, kind: 'down', to: ['castleCellars', 'castle', 'else'] })),
    }),
  ],
  castleHigh: [keepFloor({
    plan: HIGH_PLAN, around: 'air', arches: ARCHES.second, to: { southwest: ['castleKeep', 'castleCellars', 'else'] },
    // (in on its room from the stair itself, which stands by the wall: over the wall, it said neither which room it's in)
    ways: [{ at: [ROOF_DOORS.up.at[0] - 1.7, ROOF_DOORS.up.at[1] + 1.4], kind: 'up', to: ['castle'] }],
  })],
  castleCellars: [keepFloor({
    plan: CELLAR_PLAN, around: 'earth', columns: { at: VAULT_COLUMNS, r: 0.46 }, arches: ARCHES.cellars, paved: CELLAR_PLAN.rooms.map(({ id }) => id), to: { southwest: ['castleKeep', 'castleHigh', 'castle', 'else'] },
  })],
};
