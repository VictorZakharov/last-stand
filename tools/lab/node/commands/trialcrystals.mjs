// `npm run lab -- trialcrystals`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialcrystals`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the stone chamber\'s crystals: every shaft\'s foot sunk in the rock it grows out of and none running into '
    + 'rock again, no shaft crossing another cluster\'s, none running into a rock laid on the island; pictured wide, '
    + 'from the rim and close on a floor cluster; `--canary` lifts a shaft off its foot and plants '
    + 'shafts through another cluster\'s and the largest rock, all of which must be caught',
  help: 'the chamber\'s crystals: rooted in rock, apart from everything else',
  options: {
    canary: { kind: 'switch', help: 'a shaft lifted off its foot, one through another, one through a rock: caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialCrystals', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialcrystals'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
