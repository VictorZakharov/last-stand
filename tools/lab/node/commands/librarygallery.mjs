// `npm run lab -- librarygallery`: Hollis's library walked, up its tower and round its gallery, and pictured
// (page/libraryGallery.ts).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab librarygallery`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the library walked: up its tower, round its gallery, to all there is to use; and pictured',
  help: 'walk up the library\'s tower, round its gallery and to all there is to use; picture both floors',
  options: {
    walks: { kind: 'switch', help: 'the walks alone, no pictures' },
    canary: { kind: 'switch', help: 'the upper floor laid flat on the room\'s: the walks must find it' },
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('libraryGallery', { canary: Boolean(options.canary), pictures: !options.walks }),
  finish: (results, options, session) => textWithMoments(results, session.outFor('librarygallery'), session.browser),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
