// `npm run lab -- villagelife`: the village's watchtowers climbed, its archers talked to, its animals watched and its
// props pictured (page/villageLife.ts).
import { asText, fixtureFrom, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** `lab villagelife`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village\'s watchtowers climbed and their archers talked to, its animals watched walking, its '
    + 'garden walked, its props pictured (`--only climb,'
      + 'ladder,hold,far,cat,cow,dog,goat,hen,rooster,sheep,scuffle,animals,shadows,garden,'
    + 'props,weights`; '
    + '`ground`: the open ground, mapped; `--film`)',
  help: 'climb each watchtower as a player does, talk to its archer and climb down, watch the animals walk, walk the '
    + 'garden and picture the props, with each picture\'s draws and triangles',
  options: {
    towers: { kind: 'list', usage: 'a,b', help: 'only these towers (eastWatch, northWatch, southWatch, westWatch)' },
    only: {
      kind: 'list',
      usage: 'a,b',
      help: 'only these parts (climb, ladder, hold, far, cat, dog, goat, '
        + 'hen, rooster, scuffle, animals, garden, ground, '
        + 'props, shadows, sheet, views, weights, farm for the working day and night watch, '
        + 'farmRoutes for the walks, delivery and a visit to the gardeners’ home, '
          + 'wildlife for rabbit and chicken reactions)',
    },
    things: { kind: 'list', usage: 'a,b', help: 'with --only sheet, only what has one of these in its name; '
      + 'with --film, only these scenes, as --only (climb, cat, dog, goat, hen, rabbit, rooster, scuffle). '
      + 'With --only wildlife, select burrow or flock. With --only orders --film, use '
      + '--things forge-departure,forge-homecoming for the whole village route at triple speed.' },
    views: { kind: 'list', usage: 'a,b', help: 'the views the ladder is watched in (third, first, top)' },
    hour: { kind: 'number', usage: 'h', help: 'the hour it is there (11 by default)' },
    canary: { kind: 'switch', help: 'the hero dropped off the ladder half way up, or an animal\'s '
      + 'shadow drawn where it isn\'t (--only shadows): the check must say so' },
    film: { kind: 'switch', help: 'film the climb, animals and garden at 30 fps. Use --only benches for sitting and '
      + 'standing, --only eveningWalk,fields or --only eveningWalk,home for the scheduled walks, or '
      + '--only eveningWalk,cottage for a staged departure from home. Long walks speed up in the middle. '
      + 'Use --only farmRoutes to see both banks and follow the player into the Gardener’s Cottage. '
      + 'Add --things approach to skip the separate interior tour. '
      + 'Use --only pets for dog and cat strokes and treats. '
      + 'Use --only waterStep for the dry approach, dip and return. '
      + 'Use --only homes for occupied houses by day and night, --things to select their room ids.' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('villageLife', {
    fixture: fixtureFrom(options),
    towers: options.towers ?? [],
    only: options.only ?? [],
    hour: options.hour ?? 11,
    canary: Boolean(options.canary),
    things: options.things ?? [],
    views: options.views ?? [],
    film: Boolean(options.film),
  }),
  finish(results, options, session) {
    const out = session.outFor('villagelife');
    if (!options.film) return textWithPictureFiles(results, out);
    const films = filmWritten(results, out, 30);
    if (!options.only?.some(name => name === 'pets' || name === 'orders')) return films;
    return [...results.map(([side, result]) => side.name + '\n' + asText(result)), films].join('\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
