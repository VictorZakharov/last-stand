// The keep's maps for the minimap, a place each (world/placeMap.ts): its ground and first floors, its second, its cellars.
import { CELLAR_PLAN } from '../../../data/castleCellars';
import { HIGH_PLAN } from '../../../data/castleHigh';
import { UPPER } from '../../../data/castleKeep';
import { KEEP_PLAN } from '../../../data/castleRooms';
import { Maths } from '../../../engine/api/index.ts';
import type { PlaceMap } from '../../placeMap';
import { KEEP_FLOORS } from './keepFloors';
import { CELLAR_ROOM_NAMES, GALLERIES, HIGH_ROOM_NAMES, KEEP_ROOM_NAMES } from './names';
import { FLOOR_ROUND, PAST_WALLS } from './roomsMap';
import { CELLAR_SHEET, HIGH_SHEET, KEEP_SHEET } from './sheet';

/** the part of the great stair's climb the upper floor's map fades in over (m) */
const CLIMB = { from: UPPER.top * 0.15, to: UPPER.top * 0.85 };
type Drawn = Pick<PlaceMap, 'drawnWhole'>;

export const keepMap = (drawn: Drawn): PlaceMap => ({
  round: FLOOR_ROUND, outside: PAST_WALLS, sheet: KEEP_SHEET, ...drawn,
  floors: KEEP_FLOORS.castleKeep,
  floorAt: (_x, y) => Maths.smoothstep(y, CLIMB.from, CLIMB.to),
  nameAt(x, y, z) {
    const up = y > UPPER.top / 2, room = KEEP_PLAN.roomAt(x, z, up);
    return room && (up && room.id === 'hall' ? GALLERIES : KEEP_ROOM_NAMES[room.id]);
  },
});

export const highMap = (drawn: Drawn): PlaceMap => ({
  round: FLOOR_ROUND, outside: PAST_WALLS, sheet: HIGH_SHEET, ...drawn,
  floors: KEEP_FLOORS.castleHigh,
  floorAt: () => 0,
  nameAt: (x, _y, z) => { const room = HIGH_PLAN.roomAt(x, z, false); return room && HIGH_ROOM_NAMES[room.id]; },
});

export const cellarMap = (drawn: Drawn): PlaceMap => ({
  round: FLOOR_ROUND, outside: PAST_WALLS, sheet: CELLAR_SHEET, ...drawn,
  floors: KEEP_FLOORS.castleCellars,
  floorAt: () => 0,
  nameAt: (x, _y, z) => { const room = CELLAR_PLAN.roomAt(x, z, false); return room && CELLAR_ROOM_NAMES[room.id]; },
});
