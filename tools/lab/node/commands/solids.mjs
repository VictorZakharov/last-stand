// `npm run lab -- solids`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab solids`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'whether what keeps bodies off in each house\'s room is what\'s drawn there: none walked through, '
    + 'no unseen walls',
  help: 'each room\'s floor in 5 cm cells, marked where furniture is drawn between a shin\'s and a head\'s height and '
    + 'where an obstacle\'s circle keeps bodies off: a patch drawn and kept off by nothing is walked through, a circle '
    + 'over little drawn is an unseen wall (commands/solids.md)',
  options: {
    rooms: {
      kind: 'list',
      usage: 'a,b',
      default: 'home,library,merchant,tavern',
      help: 'the places read: the village\'s furnished houses by default (the Homestead\'s two rooms are one, home), '
        + 'and `village`, its streets and squares out of doors',
    },
    pictures: {
      kind: 'number',
      usage: 'n',
      help: "each place's n largest patches walked through pictured from above and aside, each named (none by default)",
    },
    spots: {
      kind: 'list',
      usage: 'x:z,x:z',
      help: 'spots of the village pictured from above and aside whatever is found there (the world\'s metres), the '
        + 'same views on each side of an A/B made by swapping files',
    },
    canary: {
      kind: 'switch',
      help: "the first room's obstacle standing most alone taken away: its piece must read as walked through",
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('solids', {
      canary: Boolean(options.canary), rooms: options.rooms ?? [], pictures: options.pictures ?? 0,
      spots: options.spots ?? [],
    });
  },
  // (its pictures written, a patch's each)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('solids'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
