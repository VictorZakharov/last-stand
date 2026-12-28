// The second floor of Highwarden's keep (data/houses/castleHigh.ts), its builder (world/castle/highRooms.ts) a chunk of
// its own fetched as it's first asked for, as the keep's is.
import type { Node } from '../../engine/api/index.ts';
import type { Room } from '../rooms';

/** The floor built into `group`, a piece a step. */
export function* build(group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> {
  const got: { module?: typeof import('../castle/highRooms') } = {};
  yield import('../castle/highRooms').then((module) => { got.module = module; });
  if (!got.module) throw new Error("the keep's second floor: built before its module's come");
  return yield* got.module.buildHigh(group);
}
