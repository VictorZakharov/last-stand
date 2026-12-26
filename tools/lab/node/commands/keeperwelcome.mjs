// Play and optionally record the first conversation at the Ember & Oak.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** how long its work on the page may take before it's called hung (ms): it takes some 65 s on a lent laptop with other
 *  jobs beside it, and went past 110 s with that laptop at 100% of its CPU; at 45 s it was ended there with nothing
 *  said */
const WORK_MOST_MS = 240_000;

/** The keeper's first greeting, through the ordinary talk card. */
export default {
  help: 'Check Bertram’s first greeting and the return to his drinks menu.',
  summary: 'Bertram’s first welcome, drink choices, return visit, keyboard and touch skips '
    + '(`--canary`: forget the first visit, `--film`: 30 fps JPEGs in out/keeperwelcome-film)',
  options: {
    film: { kind: 'switch', help: 'Record the full first conversation through the return to gameplay.' },
    canary: { kind: 'switch', help: 'Forget the visit so the greeting repeats.' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    if (options.film) {
      const dir = session.outFor('keeperwelcome-film');
      mkdirSync(dir, { recursive: true });
      await side.page.exposeFunction('__keeperFrame', (index, jpeg) => {
        if (!Number.isSafeInteger(index)) throw new Error('Invalid film frame');
        const file = `${side.filePrefix ?? ''}welcome-${String(index).padStart(4, '0')}.jpg`;
        writeFileSync(join(dir, file), Buffer.from(jpeg, 'base64'));
      });
    }
    return side.command('keeperWelcome', { film: !!options.film, canary: !!options.canary }, {
      ms: WORK_MOST_MS, at: 'the bar', setBy: 'keeperwelcome.mjs',
    });
  },
  finish: (results, options, session) => textWithPictureFiles(results, session.outFor('keeperwelcome')),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
