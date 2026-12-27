// Highwarden (data/houses/castle.ts), its builder (world/castle/room.ts) a chunk of its own fetched as the castle is
// first asked for, so none of it is in the page's main bundle.
import type { Node } from '../../engine/api/index.ts';
import { startScenery } from '../castle/scenery';
import { prepare } from '../castle/wardPrep';
import { markRoom } from '../roomMarks';
import type { Room } from '../rooms';

/** The castle's ward built into `group`, a piece a step. */
export function* build(group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> {
  const got: { module?: typeof import('../castle/room') } = {};
  markRoom('castle', 'builder requested');
  const loading = import('../castle/room');
  const floors = prepare('floors');
  const scenery = navigator.hardwareConcurrency >= 6 ? startScenery() : undefined;
  yield loading.then((module) => {
    got.module = module;
    markRoom('castle', 'builder loaded');
  });
  if (!got.module) throw new Error("Highwarden: built before its module's come");
  return yield* got.module.buildCastle(group, true, floors, scenery);
}
