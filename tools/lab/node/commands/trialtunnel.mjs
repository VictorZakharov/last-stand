// `npm run lab -- trialtunnel`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialtunnel`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the camera kept inside the Trials\' tunnel while he\'s in it: at six stands along it, the camera '
    + 'turned 16 ways round in each view (from above zoomed out, over the shoulder with the boom out pitched lowest '
    + 'and highest, through the eyes), every eye read against the tunnel\'s rock, floor, roof and mouth; the boom in '
    + 'the chamber before the mouth left long; the worst views pictured; `--canary` takes the room\'s keep away, '
    + 'which must leave eyes outside (pictured as the before)',
  help: 'the camera kept inside the Trials\' tunnel, every view, turn, pitch and zoom',
  options: {
    canary: { kind: 'switch', help: 'take the room\'s keep away: eyes must be found outside the tunnel' },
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
