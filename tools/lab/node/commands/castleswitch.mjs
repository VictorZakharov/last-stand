// `npm run lab -- castleswitch`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** a film's frames a second: every other of the game's */
const FILM_RATE = 30;

/** `lab castleswitch`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the castle, a beta, switched on and off as he plays: the gate opens or shuts, the closed gate saying '
    + 'where to switch it on, him put back in the village from each of its places, and a new player told of it once, '
    + 'on a card he plays on under',
  help: 'the castle\'s beta switched at its arch, from within it and by its cards, over and over: what shows at '
    + 'once, and that nothing is left behind',
  options: {
    parts: {
      kind: 'list', usage: 'a,b', choices: ['arch', 'within', 'board', 'told', 'under', 'over'],
      help: 'these alone (all by default): at its arch, from within its places, at the keep\'s board, told of it once, '
        + 'the game going on under the card that says so, over and over',
    },
    film: { kind: 'switch',
      help: 'film the shut gate used, the castle switched on from its card and both leaves opening' },
    canary: { kind: 'switch', help: 'the game deaf to each switch: the arch, the castle and the counts must be said' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { canary, film, parts } = options;
    return side.command('castleSwitch', { canary: Boolean(canary), film: Boolean(film), parts: parts ?? null });
  },
  finish(results, options, session) {
    if (options.film) {
      const read = [...results].map(([, result]) => asText(result));
      return [...read, filmWritten(results, session.outFor('castleswitch'), FILM_RATE)].join('\n');
    }
    return textWithMoments(results, session.outFor('castleswitch'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
