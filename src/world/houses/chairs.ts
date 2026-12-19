// The chair field's room (PR 1537's demonstration, data/houses/chairs.ts): its builder is world/chairsRoom.ts, a
// chunk of its own fetched here as the room is first built (a build may wait on a promise: world/houses.ts), so the
// page's main bundle holds nothing of it but this. Its game (the chairs as obstacles, the tape's countdown) is fetched
// as the build begins, by its life's `ahead` (world/roomLives/chairs.ts).
import type { Node } from '../../engine/api/index.ts';
import type { Room } from '../rooms';

type ChairsRoom = typeof import('../chairsRoom');

/** The chair field's room built into `group`, once its module is fetched. */
export function* build(group: Node): Generator<PromiseLike<unknown>, Room, undefined> {
  const got: { module?: ChairsRoom } = {};
  yield import('../chairsRoom').then((module) => { got.module = module; });
  if (!got.module) throw new Error('chair field: its room\'s module never came');
  return got.module.buildChairsRoom(group);
}
