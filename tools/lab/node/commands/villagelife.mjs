// `npm run lab -- villagelife`: the village's animals watched, its garden walked and its props pictured
// (page/villageLife.ts).
import { asText, fixtureFrom, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** `lab villagelife`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village\'s animals watched walking, its garden walked, its props pictured '
    + '(`--only cat,dog,goat,hen,rooster,scuffle,animals,shadows,garden,'
    + 'props,weights`; '
    + '`ground`: the open ground, mapped; `--film`)',
  help: 'watch the animals walk, walk the garden and picture the props, with each picture\'s draws and triangles',
  options: {
    only: {
      kind: 'list',
      usage: 'a,b',
      help: 'only these parts (cat, dog, goat, hen, rooster, scuffle, animals, garden, ground, '
        + 'props, shadows, sheet, weights)',
    },
    things: { kind: 'list', usage: 'a,b', help: 'with --only sheet, only what has one of these in its name; '
      + 'with --film, only these scenes, as --only (cat, dog, goat, hen, rooster, scuffle)' },
    hour: { kind: 'number', usage: 'h', help: 'the hour it is there (11 by default)' },
    canary: { kind: 'switch', help: 'something wrong the check must catch, as an animal\'s shadow drawn where it '
      + 'isn\'t (--only shadows)' },
    film: { kind: 'switch', help: 'film the animals and the garden at 30 fps, and measure nothing' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('villageLife', {
    fixture: fixtureFrom(options),
    only: options.only ?? [],
    hour: options.hour ?? 11,
    canary: Boolean(options.canary),
    things: options.things ?? [],
    film: Boolean(options.film),
  }),
  finish: (results, options, session) => (options.film
    ? filmWritten(results, session.outFor('villagelife'), 30)
    : textWithPictureFiles(results, session.outFor('villagelife'))),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
