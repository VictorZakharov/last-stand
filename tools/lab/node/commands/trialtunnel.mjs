// `npm run lab -- trialtunnel`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialtunnel`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the dark round the Trials\' tunnel while he\'s in it: at six stands along it, the camera turned 16 ways '
    + 'round in each view (from above zoomed out, over the shoulder with the boom out pitched lowest and highest, '
    + 'through the eyes), and at every eye outside the passage (in its rock, under its floor, over its roof) the frame '
    + 'drawn with him and the tunnel hidden must be dark and the frame as played must show him; the boom in the '
    + 'chamber before the mouth left long; the views Kenneth pictured pictured; `--canary` shows the room round the '
    + 'tunnel again, which must be caught',
  help: 'the dark round the Trials\' tunnel, every view, turn, pitch and zoom',
  options: {
    canary: { kind: 'switch', help: 'show the room round the tunnel again: eyes must read it lit' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialTunnel', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialtunnel'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
