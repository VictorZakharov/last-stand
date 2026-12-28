// The keep's first floor furnished (data/castleRooms.ts), a room a step: to the west the riders' room with their nine beds
// past it, the pages' and the linen passage; to the east the chapel, the castellan's chamber and the guests'; between them
// the galleries along the hall and the musicians' over its lower end.
import { UPPER } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import type { Node } from '../../engine/api/index.ts';
import { pieceIn } from '../pieceNamed';
import { castellanChamber } from './castellanChamber';
import { chapel } from './chapelRoom';
import { withDecor, type Stock } from './decorAhead';
import { banner } from './fittings';
import { guestRoom } from './guestRoom';
import { linenStorage, linenTable, pagesRoom } from './householdRooms';
import type { Shell } from './keep';
import type { Yard } from './kit';
import { galleries, musicians } from './musicians';
import { hungOn } from './place';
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
  for (const [name, room] of [
    ['pages', pagesRoom], ['chapel', chapel], ['castellan', castellanChamber], ['guests', guestRoom],
  ] as const) {
    pieceIn('keep ' + name);
    yield* withDecor(yard, stock, name, room(yard, shell));
    // The chapel's moving cloth needs the live room's animation list.
    if (name === 'chapel') hungOn(shell.above.east, 'a banner', KEEP_ROOMS.chapel.west, -8.9, Math.PI / 2, UPPER.top,
      yard.mats, (node, mats) => banner(node, 0, 3.5, 0.12, 1.0, 2.2, mats, yard.updaters));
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
