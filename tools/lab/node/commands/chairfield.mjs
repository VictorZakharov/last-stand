// `npm run lab -- chairfield`: the chair field's room (PR 1537's demonstration of Bulwark's virtual geometry), its
// command line and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { picturePairs, asText, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  summary: 'the chair field\'s room (PR 1537\'s demonstration: 10,000 chairs, 1.08 billion triangles, cut on '
    + 'the GPU by Bulwark\'s virtual geometry): walked into, zoomed among the chairs, the page\'s CPU frame and '
    + 'the GPU time at Skyline\'s views with the free camera beside the same view without it, each pictured; its '
    + 'shadows from overhead, the picture darker with its sun casting (`--canary`: the sun casts none); then the '
    + 'tape round it: a countdown past it called off stepping back in, and S held till he\'s back on the village '
    + 'square, 3 s after he crossed it (`--canary` also leaves a countdown running once begun) (its GLB and levels '
    + 'served with the page, or from `--folder`)',
  help: 'the chair field\'s room: its walks, and its CPU and GPU time with and without it, pictured',
  options: {
    frames: { kind: 'number', usage: 'n', help: 'the frames a turn times each way (20 by default)' },
    rounds: { kind: 'number', usage: 'n', help: 'the turns at each view, with and without the field (5 by default)' },
    finest: {
      kind: 'number',
      usage: 'k',
      help: 'the chair\'s k finest levels left out: the same field of a chair with fewer triangles (0 by default)',
    },
    level: {
      kind: 'choice',
      usage: 'level',
      choices: ['high', 'medium', 'low', 'verylow'],
      help: 'the quality level put to use first (the page\'s own by default)',
    },
    folder: {
      kind: 'text',
      usage: 'url',
      help: 'where the page fetches the chair\'s model.glb and field.json (the page\'s own chair-field/ by default)',
    },
    canary: { kind: 'switch', help: 'the field left out of the "with" frames: every view must then fail' },
    px: { kind: 'number', usage: 'p', help: 'the largest error the cut draws, in pixels (the page\'s own by default)' },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.frames !== undefined && !(options.frames >= 1)) throw labError('chairfield --frames: 1 or more');
  },
  async each(side, options) {
    return side.command('chairFieldHere', {
      frames: options.frames === undefined ? 20 : Math.round(options.frames),
      rounds: options.rounds === undefined ? 5 : Math.round(options.rounds),
      finest: options.finest === undefined ? 0 : Math.round(options.finest),
      level: options.level,
      folder: options.folder ?? '',
      canary: Boolean(options.canary),
      px: options.px ?? 0,
      tune: options.tune === undefined ? {} : tunesFrom(options.tune),
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('chairfield'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
