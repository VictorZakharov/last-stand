// The keep's first floor furnished (data/castleRooms.ts), a room a step: to the west the riders' room with their nine beds
// past it, the pages' and the linen passage; to the east the chapel, the castellan's chamber and the guests'; between them
// the galleries along the hall and the musicians' over its lower end.
import type { Node } from '../../engine/api/index.ts';
import { castellanChamber } from './castellanChamber';
import { chapel } from './chapelRoom';
import { guestRoom } from './guestRoom';
import { linenPassage, pagesRoom } from './householdRooms';
import type { Shell } from './keep';
import type { Yard } from './kit';
import { galleries, musicians } from './musicians';
import { ridersBeds, ridersRoom } from './ridersRooms';

/** The upper rooms furnished. Gives the corner of the linen that Nell folds. */
export function* furnishAbove(yard: Yard, shell: Shell): Generator<void, Node, undefined> {
  for (const room of [ridersRoom, ridersBeds, pagesRoom, chapel, castellanChamber, guestRoom]) {
    room(yard, shell);
    yield;
  }
  const linen = linenPassage(yard, shell);
  yield;
  musicians(yard);
  galleries(yard, shell);
  return linen;
}
