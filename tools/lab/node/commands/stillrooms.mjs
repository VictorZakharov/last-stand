// `npm run lab -- stillrooms`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab stillrooms`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a room\'s own still lights baked, as the plain levels read them, against the same moment with each worked '
    + 'out at every pixel (the hall of heroes, `rust.stillRooms` 1 against 0): the frame\'s light by a grid over it, '
    + 'every cell held to the whole light\'s, then each light alone, its share of its own kept by the bake',
  help: 'the hall of heroes\' lights baked against each worked out at every pixel, all together and one at a time',
  options: {
    canary: { kind: 'switch', help: 'plant a fault the measure must catch: one light\'s bake at half its brightness' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('stillRooms', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
