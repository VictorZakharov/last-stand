// The keep's maps for the minimap, a place each (world/placeMap.ts): its ground and first floors, its second, its cellars.
import { CELLAR_PLAN, COLUMNS as VAULT_COLUMNS } from '../../../data/castleCellars';
import { ARCHES } from '../../../data/castleStairs';
import { ROOF_DOORS } from '../../../data/castleRoof';
import { HIGH_PLAN } from '../../../data/castleHigh';
import { COLUMNS, HALL, INSIDE, STAIR, SWEEP, UPPER } from '../../../data/castleKeep';
import { KEEP_PLAN } from '../../../data/castleRooms';
import { Maths } from '../../../engine/api/index.ts';
import type { PlaceMap } from '../../placeMap';
import { boxed, circle, INK, lined, type Ctx } from './ink';
import { CELLAR_ROOM_NAMES, GALLERIES, HIGH_ROOM_NAMES, KEEP_ROOM_NAMES } from './names';
import { FLOOR_ROUND, keepFloor, PAST_WALLS } from './roomsMap';

/** the part of the great stair's climb the upper floor's map fades in over (m) */
const CLIMB = { from: UPPER.top * 0.15, to: UPPER.top * 0.85 };
const RAIL = '#cf9a58';
/** where the great stair's two arms are gone down from, on the galleries (m) */
const ARMS = [-1, 1].map((side) => [side * (SWEEP.x + SWEEP.r - 0.3), SWEEP.z - 0.2] as const);
type Drawn = Pick<PlaceMap, 'drawnWhole'>;

/** The hall seen down from its galleries: what of it has no floor over it. */
function overHall(c: Ctx): void {
  const { edge, north, bridge } = UPPER;
  const well = boxed(-edge, north, edge, bridge[0]);
  well.addPath(boxed(-HALL.half, -INSIDE.z, HALL.half, north));
  // (a storey down: its colours nearly gone and dark, darker still under the galleries' edge, or its rugs are of this floor)
  c.save();
  c.clip(well);
  c.globalCompositeOperation = 'saturation';
  c.fillStyle = 'rgba(128,128,128,.7)';
  c.fill(well);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = 'rgba(10,14,20,.74)';
  c.fill(well);
  const rail = [[-edge, north], [-edge, bridge[0]], [edge, bridge[0]], [edge, north]] as const;
  for (const wide of [2.6, 1.7, 0.9]) lined(c, rail, wide, 'rgba(4,6,10,.3)');
  c.restore();
  // (its rail: thin and of wood, or it's read as one more wall)
  lined(c, rail, 0.4, INK.edge);
  lined(c, rail, 0.18, RAIL);
  c.fillStyle = RAIL;
  for (const side of [-edge, edge]) for (let z = north; z <= bridge[0]; z += (bridge[0] - north) / 5) c.fill(circle(0.2, side, z));
}

export const keepMap = (drawn: Drawn): PlaceMap => ({
  round: FLOOR_ROUND, outside: PAST_WALLS, ...drawn,
  floors: [
    keepFloor({
      plan: KEEP_PLAN, arches: ARCHES.ground, door: true, around: 'court',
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
  floorAt: (_x, y) => Maths.smoothstep(y, CLIMB.from, CLIMB.to),
  nameAt(x, y, z) {
    const up = y > UPPER.top / 2, room = KEEP_PLAN.roomAt(x, z, up);
    return room && (up && room.id === 'hall' ? GALLERIES : KEEP_ROOM_NAMES[room.id]);
  },
});

export const highMap = (drawn: Drawn): PlaceMap => ({
  round: FLOOR_ROUND, outside: PAST_WALLS, ...drawn,
  floors: [keepFloor({
    plan: HIGH_PLAN, around: 'air', arches: ARCHES.second, to: { southwest: ['castleKeep', 'castleCellars', 'else'] },
    // (in on its room from the stair itself, which stands by the wall: over the wall, it said neither which room it's in)
    ways: [{ at: [ROOF_DOORS.up.at[0] - 1.7, ROOF_DOORS.up.at[1] + 1.4], kind: 'up', to: ['castle'] }],
  })],
  floorAt: () => 0,
  nameAt: (x, _y, z) => { const room = HIGH_PLAN.roomAt(x, z, false); return room && HIGH_ROOM_NAMES[room.id]; },
});

export const cellarMap = (drawn: Drawn): PlaceMap => ({
  round: FLOOR_ROUND, outside: PAST_WALLS, ...drawn,
  floors: [keepFloor({
    plan: CELLAR_PLAN, around: 'earth', columns: { at: VAULT_COLUMNS, r: 0.46 }, arches: ARCHES.cellars, paved: CELLAR_PLAN.rooms.map(({ id }) => id), to: { southwest: ['castleKeep', 'castleHigh', 'castle', 'else'] },
  })],
  floorAt: () => 0,
  nameAt: (x, _y, z) => { const room = CELLAR_PLAN.roomAt(x, z, false); return room && CELLAR_ROOM_NAMES[room.id]; },
});
