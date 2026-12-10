// `npm run lab -- trialglow`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialglow`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'how bright the stone chamber\'s crystal seam and fall stand against the cavern: each looked at from the '
    + 'rim by the free camera, the eye held, the frame with it shown held to the frame with it hidden (the light its '
    + 'pixels add, the share of them blown, its brightest), each under its limit, and which way the fall\'s water '
    + 'runs (down); `--canary` doubles their colour and turns the fall up, which must be caught',
  help: 'the chamber\'s seam and fall: the light each adds, none neon',
  options: {
    canary: { kind: 'switch', help: 'the seam and the fall twice as bright, the fall running up: all must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialGlow', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialglow'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
