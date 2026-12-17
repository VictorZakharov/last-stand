import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'Homestead Wordwatch',
  summary: 'find the home table, invite seven guests and play Wordwatch at home',
  options: {
    film: { kind: 'switch', help: 'record a practice game as an MP4' },
    canary: { kind: 'switch', help: 'send a hidden seal to a reader, which the check must catch' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.picturedCommand('wordwatchhome', { film: !!options.film, canary: !!options.canary });
  },
  finish(results, options, session) {
    const out = session.outFor('wordwatchhome');
    return options.film ? filmWritten(results, out, 20) : textWithMoments(results, out, session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
