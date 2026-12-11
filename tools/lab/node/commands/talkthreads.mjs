// `npm run lab -- talkthreads`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab talkthreads`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Brother Hollis\'s talk as one conversation (round 25): in every state his quests stand in, every thread '
    + 'walked end to end by his card\'s own buttons; no dead end (a way back to his hub from every answer), no two '
    + 'replies on a card alike or to one node, every node reached and every reply offered in some state, and each '
    + 'action (the hunt, the key, the circlet) done once and offered no more. `--canary` plants a dead end and a '
    + 'duplicate in his nodes',
  help: 'every thread of Hollis\'s talk walked',
  options: {
    canary: { kind: 'switch', help: 'a dead end and a duplicate planted: both must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('talkThreads', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('talkthreads'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
