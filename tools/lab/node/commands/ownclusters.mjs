// `npm run lab -- ownclusters`: the game's own still meshes drawn as Bulwark's virtual geometry
// (src/engine/clustered.ts), its command line and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { picturePairs, asText, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  summary: 'the game\'s own still meshes drawn as clusters by Bulwark\'s virtual geometry (the village trees\' '
    + 'bark): each mesh\'s levels and clusters as made on the page, then at views of the trees (close to one, among '
    + 'them, across the wood from above, straight down on it, and among them by midnight) the GPU time with them as '
    + 'clusters and as they were, in turns, and the two pictures against each other: at most 1% of it changed, each '
    + 'pictured both ways (`--canary`: hidden with their cut left unasked, so they vanish)',
  help: 'the game\'s own meshes as clusters against as they were: GPU time and the picture',
  options: {
    frames: { kind: 'number', usage: 'n', help: 'the frames a turn times each way (20 by default)' },
    rounds: { kind: 'number', usage: 'n', help: 'the turns at each view, each way (5 by default)' },
    level: {
      kind: 'choice',
      usage: 'level',
      choices: ['high', 'medium', 'low', 'verylow'],
      help: 'the quality level put to use first (the page\'s own by default)',
    },
    canary: { kind: 'switch', help: 'the meshes hidden and their cut left unasked: every view must then fail' },
    px: { kind: 'number', usage: 'p', help: 'the largest error the cut draws, in pixels (the page\'s own by default)' },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.frames !== undefined && !(options.frames >= 1)) throw labError('ownclusters --frames: 1 or more');
  },
  async each(side, options) {
    return side.command('ownClustersHere', {
      frames: options.frames === undefined ? 20 : Math.round(options.frames),
      rounds: options.rounds === undefined ? 5 : Math.round(options.rounds),
      level: options.level,
      canary: Boolean(options.canary),
      px: options.px ?? 0,
      tune: options.tune === undefined ? {} : tunesFrom(options.tune),
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('ownclusters'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
