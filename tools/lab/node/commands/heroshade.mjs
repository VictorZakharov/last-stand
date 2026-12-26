// `npm run lab -- heroshade`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab heroshade`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the heroes\' skin as their merged meshes draw it (models/heroAsOne.ts): every class built and merged as '
    + 'a player\'s hero is, no merged slot that reads vertex colours left with any black, and the side\'s hero '
    + 'pictured close round his neck from the front, as he\'s played and with all but his neck and ears hidden (the '
    + 'ranger\'s collar hides his), the neck\'s pixels lit (round 24: the mage\'s neck merged with his ears\' colours '
    + 'drew black over his collar); `--canary` merges vertex colours and none into one slot again, which both must '
    + 'catch',
  help: 'the heroes\' merged skin: no black vertex colours, the neck lit close up from the front, as played and bared',
  options: {
    canary: { kind: 'switch', help: 'vertex colours and none merged into one slot: both reads must catch it' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('heroShade', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('heroshade'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
