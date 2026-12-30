// The stage of Odo's memory (data/houses/oldWall.ts): built on the page, only as his film first needs it, by a chunk of
// its own (world/memory/stage.ts) that nobody who never does his quest downloads.
import type { Node } from '../../engine/api/index.ts';
import { laid, type Laid } from '../rooms';
import type { MemoryStage } from '../memory/stage';

export function* build(group: Node): Generator<void | PromiseLike<unknown>, Laid<MemoryStage>, undefined> {
  const got: { stage?: typeof import('../memory/stage') } = {};
  yield import('../memory/stage').then((module) => { got.stage = module; });
  if (!got.stage) throw new Error('the old wall: built before its stage has come');
  return laid('oldWall', group, yield* got.stage.memorySteps(group));
}
