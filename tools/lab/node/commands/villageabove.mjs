// `npm run lab -- villageabove`: the village's layout and greens from fixed cameras (page/villageAbove.ts).
import { asText, fixtureFrom, picturePairs, textWithPictureFiles } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab villageabove`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village\'s layout pictured from fixed cameras: the whole of it from high up, each corner of its '
    + 'square from over it, its greens from a hero\'s height, with each picture\'s draws and triangles',
  help: 'picture the whole village from above, each corner of its square and its greens, from the same cameras '
    + 'whatever stands there (two layouts beside each other: `--ab`)',
  options: {
    only: { kind: 'list', usage: 'a,b', help: 'only the views with one of these in their name' },
    hour: { kind: 'number', usage: 'h', help: 'the hour it is there (11 by default)' },
    film: { kind: 'switch', help: 'film each view for six seconds in place of its picture: the river, the mill' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('villageAbove', {
    fixture: fixtureFrom(options),
    only: options.only ?? [],
    hour: options.hour ?? 11,
    film: Boolean(options.film),
  }),
  finish: (results, options, session) => (options.film
    ? [...[...results].map(([, result]) => asText(result)),
      filmWritten(results, session.outFor('villageabove'), 30)].join('\n')
    : textWithPictureFiles(results, session.outFor('villageabove'))),
  textOf: asText,
  pictures: picturePairs,
};
