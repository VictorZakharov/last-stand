// `npm run lab -- runes`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab runes`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every rune laid on a stone (the sunken stair\'s, the tunnel portal\'s, the Guardian\'s Deep\'s shrines\': '
    + 'meshes marked `runesOnStone`) read against the stone under it as drawn: points every centimetre along each '
    + 'mark\'s edges cast at the place\'s opaque stone along its face, each within 6 mm off and 3 mm into it, so no '
    + 'rune runs across a joint, a gap or a worn edge, or hovers; `--canary` lays a rune across a joint and one 3 cm '
    + 'off its face, which must be caught',
  help: 'every rune on a stone, whole on its stone\'s face',
  options: {
    canary: { kind: 'switch', help: 'lay a rune across a joint and one off its face: both must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('runesOnStone', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('runes'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
