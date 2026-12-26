// `npm run lab -- roomviews`: a house's room pictured from named eyes (page/roomViews.ts).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab roomviews`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a house\'s room pictured from named eyes, each where a player\'s camera stood as a fault was reported '
    + '(`page/roomEyes/<room>.ts`; the library\'s are #1795 to #1798\'s), to be looked at before and after '
    + '(`--ab=<commit>`; `--views tower,window` those whose names start so)',
  help: 'a house\'s room pictured from its named eyes, for a before and an after',
  argument: 'room',
  options: {
    views: { kind: 'list', usage: 'a,b', help: 'the eyes, by name or its start (all by default)' },
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('roomViews', { room: options._[0], views: options.views ?? null }),
  finish: (results, options, session) => textWithMoments(results, session.outFor('roomviews'), session.browser),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
