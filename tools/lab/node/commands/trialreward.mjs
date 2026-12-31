// `npm run lab -- trialreward`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialreward`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the Trial's reward: each class's skill named in `TRIAL_REWARDS` said wired or missing (a problem), " +
    "then held on the hero in play (`--class`), his own class's: locked before a win (out of his book, off its key, " +
    'no binding takes it), earned by the win onto its key (his bar, his saved loadout and profile), the skill it ' +
    'displaced still his, its card shown by itself after the win and stepped through, and a second win earning ' +
    'nothing; `--canary` forgets the earning, which must be caught',
  help: "the Trial's skill earned once, on its key, the displaced skill kept",
  options: {
    canary: { kind: 'switch', help: 'the earning forgotten, so a second win earns it again: it must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialReward', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialreward'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
