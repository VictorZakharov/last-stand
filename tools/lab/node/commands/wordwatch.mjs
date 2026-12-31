// A playable hand at the tavern, including the actual UI and the reach over the map.
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'Wordwatch deals, private views and the tavern hand in play',
  summary: 'play Wordwatch at the tavern, checking private four-seat deals and a reader’s turn (--film records it)',
  options: {
    service: { kind: 'switch', help: 'follow a mug from Bertram through two lifts to collection' },
    late: {
      kind: 'number',
      usage: 'frames',
      help: 'with --service, the cider ordered so many frames later in his day',
    },
    film: { kind: 'switch', help: 'record a practice game as an MP4' },
    canary: { kind: 'switch', help: 'send a hidden seal to a reader, which the check must catch' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { service, late = 0, film, canary } = options;
    return side.picturedCommand('wordwatch', { service: !!service, late, film: !!film, canary: !!canary });
  },
  finish(results, options, session) {
    const out = session.outFor('wordwatch');
    return options.film ? filmWritten(results, out, 20) : textWithMoments(results, out, session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
