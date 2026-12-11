// `npm run lab -- sealeddoor`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab sealeddoor`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the sealed Sunken Door tried before Hollis\'s quest, a wave short of the Trials and at it: its say over '
    + 'the door in full (the wave to beat, from the quest\'s data, or Brother Hollis in the library), inside the '
    + 'window and clear of the stair\'s prompt, held then faded and gone, no line floated over the hero; at the wave '
    + 'the markers over the library\'s door and over Hollis lit till the quest is taken up. `--canary` has the door '
    + 'say the other state\'s words, which must be caught',
  help: 'the sealed Sunken Door\'s say and Hollis\'s markers',
  options: {
    canary: { kind: 'switch', help: 'the door says the other state\'s words: it must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('sealedDoor', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('sealeddoor'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
