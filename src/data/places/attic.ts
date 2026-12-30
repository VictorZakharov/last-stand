// The hall's ladder up to its attic, used from the aisle's side of it.
import { HALL_LADDER } from '../ladders';
import type { VillageObject } from '../village';

export const place = (): VillageObject => ({
  id: 'atticLadder', use: 'enter', into: 'attic', name: 'Hall Attic', verb: 'Climb the ladder',
  at: [HALL_LADDER.x, HALL_LADDER.z], stand: [HALL_LADDER.x - 0.9, HALL_LADDER.z + 0.2], reach: 1.6, label: 1.6, tall: 3,
});
