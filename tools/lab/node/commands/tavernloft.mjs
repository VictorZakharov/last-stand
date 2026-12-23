// `npm run lab -- tavernloft`: the Ember & Oak's upper floor walked up to, along and down from, and pictured
// (page/tavernLoft.ts).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab tavernloft`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the tavern\'s upper floor walked up to by its stair, along and down from, its edges walked at, and pictured',
  help: 'walk up the tavern\'s stair, at each edge of its upper floor and back down; picture both floors',
  options: {
    walks: { kind: 'switch', help: 'the walks alone, no pictures' },
    canary: { kind: 'switch', help: 'the upper floor laid flat on the room\'s: the walks must find it' },
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('tavernLoft', { canary: Boolean(options.canary), pictures: !options.walks }),
  finish: (results, options, session) => textWithMoments(results, session.outFor('tavernloft'), session.browser),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
