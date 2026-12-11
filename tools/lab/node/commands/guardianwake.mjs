// `npm run lab -- guardianwake`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab guardianwake`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'what wakes the Deepstone Guardian kneeling behind the stone, each in a trial of its own begun by the '
    + 'stone\'s card, the Sentinels held asleep: far off past 32 s it sleeps on, just outside its reach it sleeps '
    + 'and just inside it wakes; a shot fired from far off strikes it and wakes it; every Sentinel down wakes it; '
    + 'each said by what woke it and rising into its entrance. `--canary` plays the old rule (two Sentinels down '
    + 'or 32 s), where nearness and a shot must wake nothing',
  help: 'what wakes the Trial\'s Guardian: nearness, a shot, the Sentinels down',
  options: {
    canary: { kind: 'switch', help: 'the old rule played: nearness and a shot must wake nothing' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('guardianWake', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('guardianwake'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
