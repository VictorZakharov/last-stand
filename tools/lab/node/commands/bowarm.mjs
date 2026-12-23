// The ranger's arms through the eyes: the bow arm in from the left, the drawing arm from the right.
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** the film's pictures a second: one every two of the lab's 60 */
const FILM_RATE = 30;

/** Follow both arms through every bow move in first person. */
export default {
  summary: 'the ranger’s arms through the eyes, frame by frame through looks, walks, every skill, view changes and a '
    + 'bow arm caught on its inner side: the bow arm in from the left, the drawing arm from the right, no jump',
  help: 'follow the ranger’s arms in first person through every bow move: which side each forearm comes in from, the '
    + 'bow wrist’s bend, the elbow’s largest move a frame and whether the shoulder stays out of the frame '
    + '(--wear none: bare hands; --screen 900x900@1, 390x844@2)',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    wear: SETUP_OPTIONS.wear,
    at: { ...SETUP_OPTIONS.at, help: 'where he stands in the village (3,9: the yard)' },
    facing: SETUP_OPTIONS.facing,
    canary: { kind: 'switch', help: 'hold the bow elbow on the chest’s side and require it to be found' },
    film: { kind: 'switch', help: 'film a rest, a walk, a drawn shot and a fan in place of measuring, as an mp4' },
    pictures: { kind: 'switch', help: 'picture the arm at rest, walking, drawn, loosed and on a fan' },
  },
  each: (side, options) => side.command('bowArm', {
    wear: options.wear,
    at: options.at,
    facing: options.facing,
    pictures: Boolean(options.pictures),
    film: Boolean(options.film),
    canary: Boolean(options.canary),
  }),
  finish: (results, options, session) => (options.film
    ? filmWritten(results, session.outFor('bowarm'), FILM_RATE)
    : textWithPictureFiles(results, session.outFor('bowarm'))),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
