// `npm run lab -- tavernloft`: the Ember & Oak's upper floor walked up to, along and down from, and pictured
// (page/tavernLoft.ts).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** its parts, as `--parts` names them */
const PARTS = ['walks', 'beds', 'seats', 'labels', 'clearance', 'rooms', 'pictures'];

/** its film's frames a second (page/tavernLieFilm.ts) */
const FILM_RATE = 30;

/** `lab tavernloft`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the tavern\'s upper floor walked up to by its stair,'
    + ' along and down from, its edges walked at, and pictured',
  help: 'walk up the tavern\'s stair, at each edge of its upper floor and back down; picture both floors',
  options: {
    parts: {
      kind: 'list',
      choices: PARTS,
      usage: 'a,b',
      help: 'walks, beds asked for from the next room, seats and beds used,'
        + ' labels, landing and camera clearance, bedroom views, pictures (all by default)',
    },
    canary: { kind: 'switch', help: 'the upper floor laid flat on the room\'s: the walks must find it' },
    film: { kind: 'switch',
      help: 'film him lying down on a bed upstairs and getting up (out/tavernloft/film/lying.mp4),'
        + ' or with --parts beds sent to one from the next room (film/round.mp4)' },
    ...COMMON_OPTIONS,
  },
  check(options) {
    // Only this house needs to be built before the walks start.
    options.cold ??= 'rooms:tavern';
  },
  each: (side, options) => side.command('tavernLoft', {
    canary: Boolean(options.canary),
    parts: options.parts ?? PARTS,
    film: Boolean(options.film),
  }),
  finish(results, options, session) {
    const dir = session.outFor('tavernloft');
    if (!options.film) return textWithMoments(results, dir, session.browser);
    return [...results].map(([, result]) => result.text).concat(filmWritten(results, dir, FILM_RATE)).join('\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
