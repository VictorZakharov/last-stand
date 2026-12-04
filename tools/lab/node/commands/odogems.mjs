// `npm run lab -- odogems`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab odogems`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: "Odo's bowl of gems on his counter as the player sees it walking up and close up (each gem hidden in "
    + "turn at one moment: the pixels it changes near it against its sphere's disc on the screen, and none away from "
    + "it), as the shop opens, once his trade's picture is made, while he holds the gem he weighs (and that gem) and "
    + "after; the bowl and its stones close up, the display table's top, the bowl from the game's own views at the "
    + "counter and Odo's picture (in full in "
    + "`commands/odogems.md`); `--canary` disposes the bowl's purple gem's geometry as the picture did on main.",
  help: "Odo's bowl of gems as the player sees it walking up to his counter and close up: each gem hidden in turn at "
    + 'one moment, the pixels it changes near it held to its size on the screen and none away from it, as the shop '
    + "opens, once his trade's picture is made, while he weighs a gem and after; pictured close up (and the stones "
    + "nearer), the display table's top, over the shoulder and through the eyes at the counter, and his picture",
  options: {
    canary: {
      kind: 'switch',
      help: "dispose the bowl's purple gem's geometry once his picture is made, as main did: every read after must "
        + 'catch it',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('odoGems', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('odogems'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
