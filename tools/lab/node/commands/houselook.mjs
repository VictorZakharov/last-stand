// `npm run lab -- houselook`: the village's houses pictured outside from fixed cameras by day and by night, with each
// frame's draws and triangles, and their paths walked (page/houseLook.ts; in full: commands/houselook.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab houselook`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village\'s houses outside, from fixed cameras'
    + ' (front, corner, eyes, end, over, and the game\'s own top) '
    + 'by day and by night, with each frame\'s draws and triangles, and every path to a door stood on '
    + '(in full: [`commands/houselook.md`](commands/houselook.md))',
  help: 'picture the outside of the village\'s houses from the same cameras every time, by day and at midnight, and '
    + 'walk their paths (--ab for a before and after)',
  options: {
    houses: { kind: 'list', usage: 'a,b',
      help: 'only these houses (records, tavern, library, merchant, or a cottage\'s index)' },
    views: { kind: 'list', usage: 'a,b', help: 'only these cameras (front, corner, eyes, end, over, top)' },
    hours: { kind: 'list', usage: 'h,h', help: 'the hours pictured (11 and 0 by default)' },
    canary: { kind: 'switch', help: 'something stood in every path before it is walked: each must be caught' },
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('houseLook', {
    houses: options.houses ?? [],
    views: options.views ?? [],
    hours: (options.hours ?? []).map(Number),
    canary: Boolean(options.canary),
  }),
  finish: (results, options, session) => textWithPictureFiles(results, session.outFor('houselook')),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
