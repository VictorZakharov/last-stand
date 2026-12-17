import { problem } from '../../../src/game/furniture';

/** Find an unobstructed spot in a furnished house, preferring a rotated set. */
export function watchPlan() {
  for (const turn of [2, 4, 0, 6]) for (const z of [4, 2, 6, 0, 8]) for (const x of [0, 1, -1, 2, -2, 3, -3]) {
    const layout = { wordwatch: { x, z, turn } };
    if (!problem(layout)) return layout;
  }
  throw Error('No space for Wordwatch in the default house');
}
