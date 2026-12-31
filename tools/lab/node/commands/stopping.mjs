// `npm run lab -- stopping`: its command line and its work on a side (node/commands/AGENTS.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, fixtureFrom, picturePairs, problemsIn, textWithSheetEach } from '../commandKit.mjs';
import { labError } from '../errors.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab stopping`, as the command line reads it and each side runs it. */
export default {
  summary: 'the stopping power of the bow\'s and the crossbow\'s full shots: a husk and a brute shot in the chest, '
    + 'the shoulders and the legs, which must fall, stop, slow or limp by the shot and their size, a half drawn '
    + 'shot and Full Auto doing nothing, and the limp\'s pace and dip',
  help: 'shoot a husk and a brute for real in the chest, the shoulders and the legs, at full draw and short of it, '
    + 'and read whether each falls, stops, limps or slows; a limp\'s walk is held against the foe\'s own',
  options: {
    canary: { kind: 'switch', help: 'an arrow of no power, which must be found doing nothing' },
    film: { kind: 'switch', help: 'film a leg, a shoulder and a fall close up instead, in `out/stopping-film`' },
    pictures: { kind: 'switch', help: 'picture each foe through its reaction, in place of its walk' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
  },
  async each(side, options, session) {
    if (options.film) {
      const dir = session.outFor('stopping-film');
      mkdirSync(dir, { recursive: true });
      await side.page.exposeFunction('__labStoppingFrame', (name, index, jpeg) => {
        if (!/^\w+$/.test(name) || !Number.isSafeInteger(index)) throw labError('stopping: a bad film frame');
        const file = `${side.filePrefix ?? ''}${name}-${String(index).padStart(4, '0')}.jpg`;
        writeFileSync(join(dir, file), Buffer.from(jpeg, 'base64'));
      });
    }
    return side.command('stopping', {
      fixture: fixtureFrom(options),
      canary: Boolean(options.canary),
      pictures: Boolean(options.pictures),
      film: Boolean(options.film),
    });
  },
  finish: (results, _options, session) => textWithSheetEach(results, session.outFor('stopping'), session.browser),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
