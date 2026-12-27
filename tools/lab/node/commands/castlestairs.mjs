// `npm run lab -- castlestairs`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab castlestairs`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every stair and door between Highwarden\'s ward, its keep\'s floors, its cellars and its roof, taken both '
    + 'ways with E held: he comes out by the way back, on its floor, clear of what stands there',
  help: 'each of the castle\'s stairs and doors stood before and held through, both ways: its prompt, the place and '
    + 'the floor he comes out on, the way back beside him, nothing he stands in, the place he left still held and '
    + 'the one he comes to handed to the graphics card once; with the page\'s memory as each is taken',
  options: {
    canary: { kind: 'switch', help: 'two landings spoiled, a place let go behind him and one before him: all found' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('castleStairs', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('castlestairs'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
