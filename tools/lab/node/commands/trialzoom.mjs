// `npm run lab -- trialzoom`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialzoom`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the wheel turned in from where the camera starts, in a run in the crypt and the Thornwood, the village, '
    + 'the Trials\' tunnel, Stone Chamber and Guardian\'s Deep, from above and over the shoulder (a pinch zooms by '
    + 'the same way): a few notches must bring it in, and from above it must reach the game\'s closest zoom; the '
    + 'chamber pictured as he comes in and a few notches in; `--canary` holds the chamber\'s zoom from where it '
    + 'starts, as it was ("cannot zoom in the camera in top down"), which must be caught',
  help: 'the wheel turned in from where the zoom starts, the Trials\' rooms among the places',
  options: {
    canary: { kind: 'switch', help: 'hold the chamber\'s zoom from where it starts, to be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialZoom', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialzoom'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
