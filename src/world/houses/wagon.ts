import type { Node } from '../../engine/api/index.ts';
import type { Room } from '../rooms';

// The public road and the escort share one build during village boot.
export function* build(group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> {
  let buildRoad!: typeof import('../castle/wagonStage').wagonStage;
  yield Promise.all([
    import('../castle/wagonStage').then(module => { buildRoad = module.wagonStage; }),
    import('../../game/warmup').then(({ warmFoes }) => warmFoes(['brigand', 'outlaw'], () => {})),
  ]);
  return yield* buildRoad(group);
}
