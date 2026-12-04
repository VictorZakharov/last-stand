// `npm run lab -- loft`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab loft`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the loft in the player\'s house (Your House): its two floors, stair and curio spots read, the open floor '
    + 'round the table, the stair and under the loft stood on with the walk planner\'s margin, the hero walked up the '
    + 'stair, along the loft, under it to the window seat and the back corner, by the planner between the floors, and '
    + 'at each edge (the loft\'s front and west, the stair\'s sides and head: each kept off, never fallen through), the '
    + 'camera over his shoulder never under the loft\'s floor, in it from under it uncut, among the beams or in his '
    + 'head, and the cottage taller than its neighbours; pictured outside by day and night, inside from the door, '
    + 'under the loft, in it and down from it (commands/loft.md)',
  help: 'the house\'s loft: walked, kept off its edges, the camera held, and pictured inside and out',
  options: {
    canary: {
      kind: 'switch',
      help: 'flatten the floor, lift the spots, push him over the edge, block the window seat\'s floor and put the '
        + 'camera under and in the loft\'s floor and among the beams, each of which must be found',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('loft', { canary: Boolean(options.canary) });
  },
  // (its moments written: the cottage outside and the loft inside)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('loft'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
