// `npm run lab -- trialfight`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialfight`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the Trial\'s fight in the stone chamber, begun by the stone\'s Begin as a player presses it: the four '
    + 'Stone Sentinels standing as statues and waking one by one, the Lantern Warden striding in once two have '
    + 'fallen, each of its attacks pictured mid-warning and landing (shard fan, slit beam, rune stamp, swipe), it '
    + 'close up, face on through his eyes and with its plates cracked off, its beam stopped by a column between it '
    + 'and the hero (no hurt taken), a win finishing the quest and a fall raising him with the guardians gone; `--canary` clears '
    + 'what stands on the beam\'s line (the column, the drum behind it), and the beam must reach him',
  help: 'the Trial\'s fight: the sentinels, the Warden, its attacks, a column against its beam, a win and a fall',
  options: {
    canary: { kind: 'switch', help: 'the beam\'s line cleared of what stands on it: it must reach the hero' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialFight', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialfight'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
