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
    approach: { kind: 'switch', help: 'check the final step at the fountain and hall wall, the free palm and S-turns' },
    corners: { kind: 'switch', help: 'turn directly left and right at four points in the stride' },
    sample: { kind: 'switch', help: 'one corner phase, running approaches or the restart after taps' },
    stairs: { kind: 'switch', help: 'film the Sunken Stair, hall and loft, up and down, at 30 fps' },
    stops: { kind: 'switch', help: 'film the Warrior braking in each weapon style at 30 fps' },
    taps: { kind: 'switch', help: 'check posture and boot contact at 2 to 5 presses a second, including reversals' },
    trace: { kind: 'switch', help: 'with --approach, --corners or --taps, trace the Greataxe footfalls' },
    views: { kind: 'switch', help: 'cycle views standing, running across the screen and pressing into the fountain' },
    measure: { kind: 'switch', help: 'report the movement checks without filming' },
    side: { kind: 'switch', help: 'seen from his side as he sets off, where his lean shows' },
    weapon: {
      kind: 'choice',
      choices: ['none', 'Sword'],
      usage: 'none|Sword',
      help: 'his Sword at his belt (none, the default) or drawn first',
    },
  },
  check(options) {
    if (options.sample && !options.corners && !options.approach && !options.taps) {
      throw Error('--sample needs --corners, --taps or --approach');
    }
    if (options.stairs) options.cold ??= 'rooms:records,home';
  },
  each(side, options) {
    const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
    const { weapon = 'none', side: profile, stops, measure, taps, trace, approach, corners, stairs, views } = options;
    const take = { weapon, side: profile, tune, stops, measure, taps, trace, approach, corners, stairs, views,
      sample: options.sample };
    const ms = (stairs || stops) && !measure ? 125000 : 86000;
    return side.command('runfilm', take, { ms, at: 'filming the run' });
  },
  textOf: asText,
  problemsOf: problemsIn,
  finish(results, options, session) {
    if (options.measure) {
      return results.map(([, result]) => result.text).join('\n');
    }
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
