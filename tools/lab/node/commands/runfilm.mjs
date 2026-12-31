// `npm run lab -- runfilm`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab runfilm`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the hero\'s run filmed over the shoulder as the player sees it (from standing, straight on, a bend, a '
    + 'square turn, a reversal, a stop), with his speed, his turning and his trunk\'s lean through each part',
  help: 'film the hero running over the shoulder: off from standing, a bend, a square turn, a reversal and a stop',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    tune: SETUP_OPTIONS.tune,
    stops: { kind: 'switch', help: 'film Warrior releases with a shield, bare, paired, one-handed and two-handed weapons at 30 fps' },
    measure: { kind: 'switch', help: 'with --stops, measure each frame without recording a movie' },
    side: { kind: 'switch', help: 'seen from his side as he sets off, where his lean shows' },
    weapon: {
      kind: 'choice',
      choices: ['none', 'Sword'],
      usage: 'none|Sword',
      help: 'his Sword at his belt (none, the default) or drawn first',
    },
  },
  each(side, options) {
    const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
    const take = { weapon: options.weapon ?? 'none', side: options.side, tune, stops: options.stops, measure: options.measure };
    return side.command('runfilm', take, { ms: 86000, at: 'filming the run' });
  },
  textOf: asText,
  problemsOf: problemsIn,
  finish(results, options, session) {
    if (options.stops && options.measure) return results.map(([, result]) => result.text).join('\n');
    const root = session.outFor('runfilm');
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(join(root, 'take-'));
    for (const [side, result] of results) {
      for (const { label, tiles } of result.moments) {
        const picture = Buffer.from(tiles[0].png.split(',')[1], 'base64');
        writeFileSync(join(dir, `${side.filePrefix}${label}.jpg`), picture);
      }
    }
    return `${results.map(([, result]) => result.text).join('\n')}\nFrames in ${dir}`;
  },
};
