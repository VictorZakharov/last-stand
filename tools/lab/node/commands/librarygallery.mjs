// `npm run lab -- librarygallery`: Hollis's library walked, up its tower and round its gallery, and pictured
// (page/libraryGallery.ts).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab librarygallery`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the library walked: up its tower, round its gallery, to all there is to use; where he can stand on each '
    + 'floor against what is drawn there (no unseen wall, no floor cut off, no body below holding him off above: '
    + '`--floors` that alone, `--map` printed); and pictured',
  help: 'walk up the library\'s tower, round its gallery and to all there is to use; picture both floors',
  options: {
    walks: { kind: 'switch', help: 'the walks alone, no pictures' },
    floors: { kind: 'switch', help: 'the floors read alone (seconds): no one walked, nothing pictured' },
    map: { kind: 'switch', help: 'each floor printed as text: where he walks, and where he\'s held off by what' },
    canary: {
      kind: 'switch',
      help: 'an unseen wall, a way shut and Hollis on both floors, then the gallery laid flat: each must be found',
    },
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('libraryGallery', {
    canary: Boolean(options.canary), pictures: !options.walks, map: Boolean(options.map),
    floors: Boolean(options.floors),
  }),
  finish: (results, options, session) => textWithMoments(results, session.outFor('librarygallery'), session.browser),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
