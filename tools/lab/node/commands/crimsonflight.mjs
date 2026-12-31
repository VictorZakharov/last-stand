import { fixtureFrom, picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

export default {
  summary:
    'Seeker follows the Ranger’s aim on taps and held shots, then seeks up to eight hits. The lab checks its ' +
    'release direction, first target, return passes, trail and cleanup. `--film` records the pack. `--canary` ' +
    'hides the wake.',
  help: 'the Ranger’s self-guided Trial arrow, its hits and trail',
  audit: ['--class', 'ranger'],
  options: {
    canary: { kind: 'switch', help: 'hide the trail so the check must catch it' },
    film: { kind: 'switch', help: 'film the pack in out/crimsonflight/film at 30 fps' },
    ...SETUP_OPTIONS, ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('crimsonFlight', {
      fixture: fixtureFrom(options), film: Boolean(options.film), canary: Boolean(options.canary),
    });
  },
  finish(results, options, session) {
    const dir = session.outFor('crimsonflight');
    return options.film ? filmWritten(results, dir, 30) : textWithPictureFiles(results, dir);
  },
  textOf: asText, problemsOf: problemsIn, pictures: picturePairs,
};
