// The castle's room (data/houses/castle.ts): its builder is world/castleRoom.ts, a chunk of its own fetched here as
// the room is first built (a build may wait on a promise: world/houses.ts), so the page's main bundle holds nothing of
// it but this.
import type { Node } from '../../engine/api/index.ts';
import type { Room } from '../rooms';

type CastleRoom = typeof import('../castleRoom');

/** The castle's room built into `group`, once its module is fetched. */
export function* build(group: Node): Generator<PromiseLike<unknown>, Room, undefined> {
  const got: { module?: CastleRoom } = {};
  yield import('../castleRoom').then((module) => { got.module = module; });
  if (!got.module) throw new Error('castle: its room\'s module never came');
  return yield* got.module.buildCastleRoom(group);
}
