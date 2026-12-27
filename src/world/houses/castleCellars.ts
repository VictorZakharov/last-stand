// The cellars of Highwarden's keep (data/houses/castleCellars.ts), their builder (world/castle/cellarRooms.ts) a chunk of
// its own fetched as it's first asked for, as the keep's is.
import type { Node } from '../../engine/api/index.ts';
import type { Room } from '../rooms';

/** The cellars built into `group`, a piece a step. */
export function* build(group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> {
  const got: { module?: typeof import('../castle/cellarRooms') } = {};
  yield import('../castle/cellarRooms').then((module) => { got.module = module; });
  if (!got.module) throw new Error("the keep's cellars: built before their module's come");
  return yield* got.module.buildCellars(group);
}
