// `npm run lab -- masonry`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab masonry`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every wall of laid stone in the Trials\' places (meshes marked `masonry`: the sunken stair\'s door wall '
    + 'in the village, the tunnel portal, the walls and steps of the tunnel\'s stairs) read as laid and as drawn: its '
    + 'stones\' outlines never overlapping and leaving no hole wider than a joint (a 1 cm grid), and a ray every 2 cm '
    + 'over its face meeting each stone flush (or proud by what it\'s laid) and each joint no deeper than its mortar; '
    + 'pictures the stair\'s door and the portal; `--canary` lays the portal again with a voussoir slid 6 cm and a '
    + 'stone left out, and the door wall with the stone at its ring\'s foot left out, each of which must be caught',
  help: 'every laid wall in the Trials, flush and tight',
  options: {
    canary: {
      kind: 'switch',
      help: 'lay the portal with a voussoir slid and a stone left out, the door wall with a stone left out: all caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('masonryLaid', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('masonry'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
