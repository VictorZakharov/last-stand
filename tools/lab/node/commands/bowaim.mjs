// `npm run lab -- bowaim`: the ranger's aim, the line drawn for a shot and the arrow, on the screen (page/bowAim.ts; in
// full: commands/bowaim.md).
import { asText, fixtureFrom, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** a film's pictures a second: one every two of the lab's 60 */
const FILM_RATE = 30;

/** `lab bowaim`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the ranger's crosshair or pointer, the end of a drawn shot's line and where the arrow stops, in pixels " +
    "apart: over the yard's sack, straw targets, posts and grass, or a battleground's floor and props, in each view",
  help:
    "each drawn shot of the ranger's drawn over the training yard's hanging sack, shield, straw targets and the " +
    "gap between them, pell, bale and grass (--arena: the battleground's floor and props) in each view, and loosed: " +
    "the crosshair (from above the pointer), the line's end and the arrow must agree on the screen, and a shot " +
    'stopped on its way to the pointer must still leave towards it',
  options: {
    views: {
      kind: 'list', usage: 'a,b', choices: ['top', 'third', 'first'], default: 'top,third,first',
      help: 'the views: top, third, first',
    },
    skills: { kind: 'list', usage: 'a,b', help: 'only these drawn shots (impl or name; every one by default)' },
    only: {
      kind: 'list',
      usage: 'a,b',
      help: 'only the places whose name has one of these in it (sack, target, grass...)',
    },
    arena: {
      kind: 'choice',
      choices: ['crypt', 'forest'],
      usage: 'crypt|forest',
      help: 'in this battleground, not the training yard',
    },
    canary: { kind: 'switch', help: 'the drawn line turned aside: every reading must catch it' },
    film: {
      kind: 'switch',
      help: "each view's shots as an mp4, held to landed (take a few with --only and --skills)",
    },
    pictures: { kind: 'switch', help: 'the screen as each shot is held, and once its arrow has stopped' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
  },
  each: (side, options) =>
    side.command('bowAim', {
      fixture: fixtureFrom(options),
      views: options.views,
      skills: options.skills ?? [],
      only: options.only ?? [],
      arena: options.arena,
      canary: Boolean(options.canary),
      pictures: Boolean(options.pictures),
      film: Boolean(options.film),
    }),
  finish: (results, options, session) =>
    options.film
      ? [
          ...[...results].map(([, result]) => asText(result)),
          filmWritten(results, session.outFor('bowaim'), FILM_RATE),
        ].join('\n')
      : textWithPictureFiles(results, session.outFor('bowaim')),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
