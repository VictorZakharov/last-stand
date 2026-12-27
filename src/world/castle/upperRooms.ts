// The keep's first floor furnished (data/castleRooms.ts), a room a step: to the west the riders' room with their nine beds
// past it, the pages' and the linen passage; to the east the chapel, the castellan's chamber and the guests'; between them
// the galleries along the hall and the musicians' over its lower end.
import type { Node } from '../../engine/api/index.ts';
import { pieceIn } from '../pieceNamed';
import { castellanChamber } from './castellanChamber';
import { chapel } from './chapelRoom';
import { withDecor, type Stock } from './decorAhead';
import { guestRoom } from './guestRoom';
import { linenPassage, pagesRoom } from './householdRooms';
import type { Shell } from './keep';
import type { Yard } from './kit';
import { galleries, musicians } from './musicians';
import { ridersBeds, ridersRoom } from './ridersRooms';

/** The upper rooms furnished. Gives the corner of the linen that Nell folds. */
export function* furnishAbove(yard: Yard, shell: Shell, stock: Stock): Generator<void, Node, undefined> {
  yield* ridersRoom(yard, shell);
  yield;
  yield* ridersBeds(yard, shell);
  yield;
  for (const room of [pagesRoom, chapel, castellanChamber, guestRoom]) {
    pieceIn('keep ' + room.name);
    const steps = room(yard, shell);
    if (room === pagesRoom || room === guestRoom) yield* withDecor(yard, stock, room === pagesRoom ? 'pages' : 'guests', steps);
    else yield* steps;
    yield;
  }
  const linen = yield* linenPassage(yard, shell);
  yield;
  musicians(yard);
  yield;
  galleries(yard, shell);
  return linen;
}
