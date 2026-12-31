// `npm run lab -- trialfight`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialfight`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the Trial's fight in the Guardian's Deep, begun by the chamber's stone's Begin as a player presses " +
    'it: the rise out of the chamber pictured as a strip (the UI hidden, the hero lifted and laid back, the shards ' +
    'round him), the Deep from above, over his shoulder and wide from the free camera with its draws and triangles, ' +
    "the four Stone Sentinels kneeling asleep and waking one by one (the wake pictured as a strip), a " +
    "Sentinel's and the " +
    "Guardian's walk read for a foot sliding or jumping, the Deepstone Guardian striding in once two have " +
    'fallen, each of its attacks pictured mid-warning and landing (shard fan, slit beam, rune stamp, swipe), it ' +
    'close up, face on through his eyes and with its plates cracked off, its beam stopped by a column between it ' +
    'and the hero (no hurt taken), a win finishing the quest, a fall raising him with the guardians gone and the ' +
    "Deep's way back held, each putting him back in the chamber with the UI back; `--canary` clears " +
    "what stands on the beam's line (the column, the drum behind it), and the beam must reach him, and brings back " +
    "the Sentinels' old walk (its cycle snapped, no leg IK), which must read as sliding or jumping",
  help: "the Trial's fight: the sentinels, the Guardian, its attacks, a column against its beam, a win and a fall",
  options: {
    pressure: {
      kind: 'switch',
      help: 'play the Guardian up close without dodging, and check the Warrior’s shield against its beam',
    },
    canary: {
      kind: 'switch',
      help: "the beam's line cleared (it must reach him) and the old walk back (it must fail)",
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialFight', { canary: Boolean(options.canary), pressure: Boolean(options.pressure) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialfight'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
