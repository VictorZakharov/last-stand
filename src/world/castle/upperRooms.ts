// The keep's first floor furnished (data/castleRooms.ts), a room a step: to the west the riders' room with their nine beds
// past it, the pages' and the linen passage; to the east the chapel, the castellan's chamber and the guests'; between them
// the galleries along the hall and the musicians' over its lower end.
import type { Node } from '../../engine/api/index.ts';
import { pieceIn } from '../pieceNamed';
import { castellanChamber } from './castellanChamber';
import { chapel } from './chapelRoom';
import { withDecor, type Stock } from './decorAhead';
import { guestRoom } from './guestRoom';
import { linenStorage, linenTable, pagesRoom } from './householdRooms';
import type { Shell } from './keep';
import type { Yard } from './kit';
import { galleries, musicians } from './musicians';
import { ridersBeds, ridersWalls } from './riderDecor';
import { ridersRoom } from './ridersRooms';

/** The upper rooms furnished. Gives the corner of the linen that Nell folds. */
export function* furnishAbove(yard: Yard, shell: Shell, stock: Stock): Generator<void, Node, undefined> {
  pieceIn('keep riders');
  yield* ridersRoom(yard, shell);
  yield;
  pieceIn('keep hanging');
  yield* withDecor(yard, stock, 'riders', ridersWalls(yard, shell));
  yield;
  pieceIn('keep beds');
  yield* withDecor(yard, stock, 'beds', ridersBeds(yard, shell));
  yield;
  for (const room of [pagesRoom, chapel, castellanChamber, guestRoom]) {
    pieceIn('keep ' + room.name);
    const steps = room(yard, shell);
    if (room === pagesRoom || room === guestRoom) yield* withDecor(yard, stock, room === pagesRoom ? 'pages' : 'guests', steps);
    else if (room === castellanChamber) yield* withDecor(yard, stock, 'castellan', steps);
    else yield* steps;
    yield;
  }
  pieceIn('keep linen');
  const table = yield* withDecor(yard, stock, 'linen', linenStorage(yard, shell));
  yield;
  const linen = linenTable(yard, table);
  yield;
  pieceIn('keep musicians');
  yield* withDecor(yard, stock, 'music', musicians(yard));
  yield;
  pieceIn('keep galleries');
  yield* withDecor(yard, stock, 'gallery', galleries(yard, shell));
  return linen;
}
