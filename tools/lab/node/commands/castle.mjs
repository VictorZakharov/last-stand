// `npm run lab -- castle`: the castle's room (a demonstration of Bulwark's virtual geometry, data/houses/castle.ts),
// its command line and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { picturePairs, asText, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  summary: 'the castle\'s room (a demonstration of Bulwark\'s virtual geometry: 25,000 stones made in code, over a '
    + 'billion triangles, cut on the GPU): built (its stones made in workers, how long, and what the page\'s thread '
    + 'spent handing them over), walked into through its gate and held back by its wall, walked into the keep\'s '
    + 'hall by its door every frame drawn (none may drop out, nor its vault be left out with the camera under it) and '
    + 'the camera taken round him in its doorway (none may go dark), its hall lit by its sky\'s bake (less than by '
    + 'the open sky\'s fill, its shade warm and lit mostly by its sun pools), then the GPU time and the page\'s '
    + 'render at its views with the free camera beside the same view without its stones, each pictured '
    + '(`--canary`: the stones left out of the "with" frames, and every view must then fail; one frame of the walk '
    + 'into the hall drawn black, which it must catch; '
    + 'the hall\'s sky baked without its boxes, lit as in the open, cold and not by its pools, which must fail)',
  help: 'the castle\'s room: its build, its walks, and its CPU and GPU time with and without its stones, pictured',
  options: {
    frames: { kind: 'number', usage: 'n', help: 'the frames a turn times each way (20 by default)' },
    rounds: { kind: 'number', usage: 'n', help: 'the turns at each view, with and without the stones (5 by default)' },
    level: {
      kind: 'choice',
      usage: 'level',
      choices: ['high', 'medium', 'low', 'verylow'],
      help: 'the quality level put to use first (the page\'s own by default)',
    },
    canary: {
      kind: 'switch',
      help: 'the stones left out of the "with" frames, a frame of the walk in drawn black, and the hall\'s sky baked '
        + 'without its boxes: each must then fail',
    },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.frames !== undefined && !(options.frames >= 1)) throw labError('castle --frames: 1 or more');
  },
  async each(side, options) {
    return side.command('castleHere', {
      frames: options.frames === undefined ? 20 : Math.round(options.frames),
      rounds: options.rounds === undefined ? 5 : Math.round(options.rounds),
      level: options.level,
      canary: Boolean(options.canary),
      tune: options.tune === undefined ? {} : tunesFrom(options.tune),
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('castle'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
