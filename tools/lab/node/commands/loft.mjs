// `npm run lab -- loft`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab loft`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the loft in the player\'s house (Your House): its floor, stair and curio spots read, the hero walked up '
    + 'the stair onto it and along it, and at each edge (its front and west, the nook under it, the stair\'s sides: '
    + 'each kept off, never fallen through), the camera over his shoulder never under its floor, over the eaves or '
    + 'in his head, and the cottage taller than its neighbours; pictured outside by day and night, inside from the '
    + 'door, the stair, the hero in the loft, the bed and the room seen down from it (commands/loft.md)',
  help: 'the house\'s loft: walked, kept off its edges, the camera held, and pictured inside and out',
  options: {
    canary: {
      kind: 'switch',
      help: 'flatten the floor, lift the spots, push him over the edge and put the camera under the loft, each of '
        + 'which must be found',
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
