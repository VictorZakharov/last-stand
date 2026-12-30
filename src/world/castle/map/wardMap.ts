// The ward's own map for the minimap (world/placeMap.ts): the whole of Highwarden out of doors on one picture, painted from its
// plan. Its three floors are the ground, the walls' walk and the keep's roof, which the one picture shows all of: up on one, the
// rest is dimmed, and only the ways off that one are marked (the roof has a stair of its own, and no way over to the walls).
import { sunHeight } from '../../skyClock';
import { hourNow } from '../../../game/clock';
import { ARCH, KEEP_DOOR, PLACES } from '../../../data/castle';
import {
  ALOFT_FROM, BACK, BACK_FOOT, byWall, FLIGHT, flightLong, FLIGHTS, FRONT, FRONT_FOOT, inFrame, insideRing, KEEP, KEEP_ROOF, POSTERN_AT, SPIRALS, TURRET, WALLS,
  type Spot,
} from '../../../data/castlePlan';
import { HATCH, roofAt } from '../../../data/castleRoof';
import { Maths } from '../../../engine/api/index.ts';
import type { MapLight, MapWay, PlaceMap } from '../../placeMap';
import { INK } from './ink';
import { wardSheet } from './sheet';
import { roofShapes, wallShapes } from './wallTops';
import { wardAside } from './wardAside';
import { paintWard, ROUND } from './wardPaint';

/** over how much of a climb the walls' map fades in (m) */
const CLIMB = { from: ALOFT_FROM, to: WALLS.walk - 0.6 };

/** the ways up to the walls at their feet, and down from them at their heads */
const FEET: readonly Spot[] = [...SPIRALS.map(({ at }) => inFrame(at, 0, TURRET.r + 0.5)), ...FLIGHTS.map(({ nth, along }): Spot => { const { x, z } = byWall(nth, along - 0.5, FLIGHT.off); return [x, z]; })];
const HEADS: readonly Spot[] = [...SPIRALS.map(({ at }) => inFrame(at, 0, -TURRET.off)), ...FLIGHTS.map((flight): Spot => {
  const { x, z } = byWall(flight.nth, flight.along + flightLong(flight) + FLIGHT.landing / 2, FLIGHT.off);
  return [x, z];
})];
const INDOORS = ['castleKeep', 'castleHigh', 'castleCellars'] as const;
const below: readonly MapWay[] = [
  ...FEET.map((at): MapWay => ({ at, kind: 'up' })),
  { at: KEEP_DOOR.at, kind: 'door', to: INDOORS },
  { at: [ARCH.x, ARCH.z], kind: 'portal', to: ['else'] },
];
// (partners in the keep are marked at the way down that comes to its door)
const onWalls: readonly MapWay[] = HEADS.map((at): MapWay => ({ at, kind: 'down' }));
const onRoof: readonly MapWay[] = [{ at: [KEEP.x + HATCH.x, KEEP.z + HATCH.z], kind: 'down', to: [...INDOORS, 'else'] }];
/** Whether feet are up on the keep. */
const isOnRoof = (x: number, y: number, z: number): boolean => y > KEEP_ROOF - 1 && roofAt(x, z) !== null;

/** On the steps to one of the keep's doors: higher than a climb to the walls begins, and still the ground's. */
const onKeepsSteps = (x: number, z: number): boolean =>
  (Math.abs(x - KEEP.x) <= FRONT.half + 0.5 && z > FRONT.wall - FRONT.passage.depth && z < FRONT_FOOT + 0.5)
  || (x <= BACK.wall && x >= BACK.wall - BACK.out - 0.5 && z <= BACK.z + BACK.half + 0.5 && z > BACK_FOOT - 0.5);

/** Its map: `lamps` its lamps and lanterns, by where each stands. */
export function wardMap(lamps: readonly Spot[]): PlaceMap {
  const lights: MapLight[] = [
    ...lamps.map((at): MapLight => ({ at, reach: 4.6 })),
    { at: [PLACES.fire.x, PLACES.fire.z], reach: 7, fire: true },
    { at: [PLACES.cauldron.x, PLACES.cauldron.z], reach: 4, fire: true },
    { at: inFrame(PLACES.smithy, 1.25, 2.6), reach: 4.4, fire: true },
  ];
  return {
    round: ROUND, outside: INK.wild, lights,
    floors: [
      { paint: (c, { metre, reach }) => paintWard(c, metre, reach, lamps), aside: (size) => wardAside(size, lamps), ways: below },
      { stands: wallShapes, ways: onWalls },
      { stands: roofShapes, ways: onRoof },
    ],
    floorAt(x, y, z) {
      if (isOnRoof(x, y, z)) return 2;
      return onKeepsSteps(x, z) ? 0 : Maths.smoothstep(y, CLIMB.from, CLIMB.to);
    },
    nameAt(x, y, z) {
      if (isOnRoof(x, y, z)) return "The Keep's Roof";
      if (y > CLIMB.to - 0.4) return 'The Castle Walls';
      return x > POSTERN_AT.x && !insideRing(x, z) ? "The Marshal's Garden" : null;
    },
    night: () => 1 - Maths.smoothstep(sunHeight(hourNow()), 0.01, 0.46),
    sheet: wardSheet(lamps),
  };
}
