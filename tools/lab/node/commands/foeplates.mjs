// `npm run lab -- foeplates`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Each picture of each side's moments written whole beside the sheet (the sheet shrinks a plate to a third):
 *  `<moment>-<view>.png`, an A/B's other side's under its prefix. */
function writeTiles(results, dir) {
  mkdirSync(dir, { recursive: true });
  const written = [];
  for (const [side, result] of results) {
    for (const moment of result?.moments ?? []) {
      for (const tile of moment.tiles) {
        const name = `${side.filePrefix ?? ''}${moment.label}-${tile.view}.png`;
        writeFileSync(join(dir, name), Buffer.from(tile.png.split(',')[1], 'base64'));
        written.push(name);
      }
    }
  }
  return written;
}

/** `lab foeplates`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the library\'s bestiary plates (#964): every studiable foe\'s plate drawn flat from its own model\'s '
    + 'engraving and judged (its words, each part\'s line found, short, near level and over none of the figure), '
    + 'then the plate on the wall read at the scroll shelf through the eyes and over the shoulder (texels a screen '
    + 'pixel, its words\' size and contrast as drawn); `--canary` starts the lines at the figure\'s middle and '
    + 'writes the plate at the old 600x700',
  help: 'the library\'s bestiary plates (src/world/foePlate.ts, foeEngraving.ts, plateShown.ts): each foe\'s plate '
    + 'flat and judged, and the plate on the wall where the player reads it, its sharpness and its words',
  options: {
    canary: {
      kind: 'switch',
      help: 'each part\'s line started at the figure\'s middle (across it), and the plate written at the old '
        + 'hand-drawn plate\'s 600x700 while it\'s read through the eyes: both caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('foePlates', { canary: Boolean(options.canary) });
  },
  // (its moments written: each plate flat, and each read on the wall, as a sheet and each picture whole)
  async finish(results, options, session) {
    const dir = session.outFor('foeplates');
    const text = await textWithMoments(results, dir, session.browser);
    const whole = join(dir, 'whole');
    return `${text}\npictures whole: ${writeTiles(results, whole).length} in ${whole}`;
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
