// Compare daylight on one frozen frame per village view.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** The game's daylight against the old noon, with optional alternative palettes. */
export default {
  help: 'compare village daylight from above and over the shoulder at noon',
  summary:
    'the village at noon from above and over the shoulder, against the old light on the same frame. ' +
    'Checks mean brightness and reports near-white pixels. --palettes adds seven tints, --twilight records dawn ' +
    'and dusk, --canary checks a dim noon and a time jump.',
  options: {
    palettes: { kind: 'switch', help: 'picture the alternative daylight palettes as well' },
    showers: { kind: 'switch', help: 'compare the same spot before, during and after a passing shower' },
    rainwalk: { kind: 'switch', help: 'leave the hall, pause on the porch and walk through puddles with sound' },
    film: { kind: 'switch', help: 'record the weather slider at 30 fps, timed to lab sound rain' },
    webgl2: { kind: 'switch', help: 'check daylight on the fallback renderer' },
    twilight: { kind: 'switch', help: 'record matching sun and moon sequences at 16 frames per village hour' },
    canary: { kind: 'switch', help: 'check that a dim noon and a jump at the horizon are detected' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    if (options.rainwalk) {
      const dir = session.outFor('daylight');
      mkdirSync(dir, { recursive: true });
      await side.page.exposeFunction('__rainAudio', wav => {
        writeFileSync(join(dir, side.filePrefix + 'rainwalk.wav'), Buffer.from(wav, 'base64'));
      });
    }
    return side.command('daylight', {
      palettes: Boolean(options.palettes), canary: Boolean(options.canary), twilight: Boolean(options.twilight),
      showers: Boolean(options.showers || options.film || options.rainwalk),
      rainwalk: Boolean(options.rainwalk),
      film: Boolean(options.film),
    });
  },
  finish(results, options, session) {
    if (options.film) return filmWritten(results, session.outFor('daylight'), 30);
    return textWithPictureFiles(results, session.outFor('daylight'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
