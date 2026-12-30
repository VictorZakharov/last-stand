// `npm run lab -- mapwalk`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the frames a second its films keep (page/mapWalk.ts `FILM_EACH`) */
const FILM_RATE = 30;

/** `lab mapwalk`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the large map clicked as a player clicks it, another of its levels too: he walks there through every door '
    + 'and stair with no key held, and over the shoulder and through his eyes the view turns to his way',
  help: 'walks picked on the large map in the village and Highwarden, a level of the keep picked by its arrows first '
    + 'where it\'s on another: the map goes as he sets out, he gets to the spot by himself, and in the close views '
    + 'the view comes round to his way gently, he never walks off sideways or backwards through his eyes, and a look '
    + 'of the player\'s own takes the view back',
  options: {
    canary: { kind: 'switch', help: 'the view left as it was before, and a spot past the walls: both must be found' },
    film: { kind: 'switch', help: 'each walk as a clip at 30 frames a second, from just before the click' },
    only: { kind: 'text', help: 'the walks to take, by their ids, comma separated (all by default)' },
    pictures: { kind: 'switch', help: 'the open map pictured with the level picked, before each click' },
    still: { kind: 'switch', help: 'the view left as it was before, for a film to set beside the new one' },
    touch: { kind: 'switch', help: 'by a finger on the touch controls, not the mouse' },
    ...COMMON_OPTIONS,
  },
  each(side, { only, ...asked }) {
    const names = typeof only === 'string' ? only.split(',') : null;
    const switches = ['canary', 'film', 'pictures', 'still', 'touch'].map((name) => [name, Boolean(asked[name])]);
    return side.command('mapWalk', { only: names, ...Object.fromEntries(switches) });
  },
  finish(results, { film }, session) {
    const out = session.outFor('mapwalk');
    if (!film) return textWithMoments(results, out, session.browser);
    const read = [...results].map(([, result]) => asText(result));
    return [...read, filmWritten(results, out, FILM_RATE)].join('\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
};
