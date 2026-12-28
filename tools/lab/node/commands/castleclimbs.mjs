// `npm run lab -- castleclimbs`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** a film's frames a second: every other of the game's */
const FILM_RATE = 30;

/** `lab castleclimbs`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the hero ordered up and down Highwarden\'s turrets and timber steps, clicked and held from above and over '
    + 'the shoulder: he never stands in a door, never turns back, and what\'s cut away round him fades, never blinks',
  help: 'each way up Highwarden\'s walls taken by an order, both ways: how long he took, how long he stood on his way '
    + 'and where, how much he turned against his turning, and every part of the castle that came or went at a stroke',
  options: {
    only: { kind: 'text', usage: 'words',
      help: 'the rides with this in their name, or any of several between `;` (`turret 1`, `down`, `held`)' },
    pictures: { kind: 'switch', help: 'picture him on his way, each 0.7 s' },
    film: { kind: 'switch', help: 'film each ride at its own speed, the whole screen (name one or two with `--only`)' },
    canary: { kind: 'switch',
      help: 'him held on his way and a part of the castle taken out at a stroke: both must be found' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { canary, only, pictures, film } = options;
    return side.command('castleClimbs', {
      canary: Boolean(canary), only: only ?? null, pictures: Boolean(pictures), film: Boolean(film),
    });
  },
  finish(results, options, session) {
    if (options.film) {
      const read = [...results].map(([, result]) => asText(result));
      return [...read, filmWritten(results, session.outFor('castleclimbs'), FILM_RATE)].join('\n');
    }
    return textWithMoments(results, session.outFor('castleclimbs'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
