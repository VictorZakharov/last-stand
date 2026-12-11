// `npm run lab -- daisrepeat`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab daisrepeat`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'how much each biome\'s dais repeats itself, read off its picture from straight above (its lighting taken '
    + 'out, the autocorrelation of its paving along x and z between 0.6 and 3.5 m: near 0 where nothing repeats, '
    + '0.5 and over where a tile\'s blotches do); `--canary` tiles a metre of the picture across it, which must read as repeating',
  help: 'how much each biome\'s dais repeats itself: the dais pictured from above, the picture less its own blur, '
    + 'its autocorrelation over the paving (the circle and the obelisks\' corners left out) along x and along z at '
    + 'shifts of 0.6 to 3.5 m, the strongest and where it falls; over 0.3 fails',
  options: {
    biomes: {
      kind: 'list',
      usage: 'a,b',
      choices: ['crypt', 'forest'],
      default: 'forest,crypt',
      help: 'the biomes: crypt, forest',
    },
    canary: {
      kind: 'switch',
      help: 'a metre of the picture tiled across it, which must read as repeating (over 0.7)',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('daisRepeat', { biomes: options.biomes, canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('daisrepeat'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
