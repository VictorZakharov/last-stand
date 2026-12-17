// A playable hand at the tavern, including the actual UI and the reach over the map.
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'Wordwatch deals, private views and the tavern hand in play',
  summary: 'play Wordwatch at the tavern, checking private four-seat deals and a reader’s turn (--film records it)',
  options: {
    home: { kind: 'switch', help: 'place the free Homestead set and check eight stools, a deal and storage' },
    film: { kind: 'switch', help: 'record a practice game as an MP4' },
    canary: { kind: 'switch', help: 'send a hidden seal to a reader, which the check must catch' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.picturedCommand('wordwatch', { home: !!options.home, film: !!options.film, canary: !!options.canary });
  },
  finish(results, options, session) {
    const out = session.outFor('wordwatch');
    return options.film ? filmWritten(results, out, 20) : textWithMoments(results, out, session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
