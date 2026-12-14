// The warrior's basic attack, held and tapped through both endings.
import { asText, picturePairs, problemsIn, textWithMoments, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS, WEAPON_STYLES } from '../optionKit.mjs';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Exercise the player's LMB input against stationary foes in a clear lane. */
export default {
  help: 'Rending Cleave held and tapped, both finishers, a miss, a pause and a step into reach. '
    + 'Use --gear for one weapon style, --pictures for the strikes and --canary to drop the second link.',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    gear: { ...SETUP_OPTIONS.gear, choices: WEAPON_STYLES },
    weapon: SETUP_OPTIONS.weapon,
    pictures: { kind: 'switch', help: 'show each strike close up and in the game' },
    sequence: { kind: 'switch', help: 'hold dual through a cancelled chase and Maul through two full combos' },
    showcase: { kind: 'switch', help: 'record a live pack fight at 30 fps, --weapon Sword, Greataxe or Maul, --pictures samples instead' },
    film: { kind: 'switch', help: 'record --sequence at 20 fps with input and attack timing in cleave/frames' },
    motion: { kind: 'switch', help: 'only straight chains and the Maul miss, checking tip continuity, grips and timing' },
    turns: { kind: 'switch', help: 'run into consecutive rear turns, a side switch and a mid-swing redirect with every weapon pairing' },
    canary: { kind: 'switch', help: 'inject a lost link, motion faults or bad pivots and edge alignment in the selected checks' },
  },
  each(side, options) {
    return side.command('cleave', {
      styles: options.gear ? [options.gear] : WEAPON_STYLES,
      weapon: options.weapon,
      pictures: Boolean(options.pictures),
      sequence: Boolean(options.sequence || options.film),
      film: Boolean(options.film),
      showcase: Boolean(options.showcase),
      motion: Boolean(options.motion),
      turns: Boolean(options.turns),
      canary: Boolean(options.canary),
    }, options.showcase ? { ms: 85000, at: 'Cleave showcase' }
      : options.sequence || options.film ? { ms: options.film ? 65000 : 25000, at: 'Cleave sequence' }
      : options.turns ? { ms: options.pictures ? 180000 : 112000, at: 'Cleave turns' } : undefined);
  },
  textOf: asText,
  finish(results, options, session) {
    if (options.showcase) {
      const root = session.outFor('cleave');
      mkdirSync(root, { recursive: true });
      const dir = mkdtempSync(join(root, 'take-'));
      for (const [side, result] of results) {
        writeFileSync(join(dir, side.filePrefix + 'fight.wav'), Buffer.from(result.audio, 'base64'));
        for (const moment of result.moments) {
          if (!/^\d{4}$/.test(moment.label)) throw new Error('invalid film frame');
          const data = moment.tiles[0].png.split(',')[1];
          writeFileSync(join(dir, side.filePrefix + moment.label + '.jpg'), Buffer.from(data, 'base64'));
        }
      }
      return results.map(([, result]) => result.text).join('\n') + '\nFrames in ' + dir;
    }
    if (options.film) return textWithPictureFiles(results, session.outFor('cleave/frames'));
    return textWithMoments(results, session.outFor('cleave'), session.browser);
  },
  problemsOf: problemsIn,
  pictures: picturePairs,
};
