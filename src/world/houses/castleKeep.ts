// The inside of Highwarden's keep (data/houses/castleKeep.ts), its builder (world/castle/keepRoom.ts) a chunk of its own
// fetched as it's first asked for, so none of it is in the page's main bundle.
import type { Node } from '../../engine/api/index.ts';
import type { Room } from '../rooms';

/** The keep's inside built into `group`, a piece a step. */
export function* build(group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> {
  const got: { module?: typeof import('../castle/keepRoom') } = {};
  yield import('../castle/keepRoom').then((module) => { got.module = module; });
  if (!got.module) throw new Error("the keep: built before its module's come");
  return yield* got.module.buildKeep(group);
}
