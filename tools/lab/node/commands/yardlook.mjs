// `npm run lab -- yardlook`: the training yard pictured from fixed cameras by day and by night, and what its dressing
// costs the frame (page/yardLook.ts; in full: commands/yardlook.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** `lab yardlook`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'the training yard from fixed cameras (its corner, its gate, inside, from above, each station close) by day ' +
    'and by night, with the draws and triangles its dressing adds to each frame',
  help:
    'picture the training yard from the same cameras every time, by day and at midnight, and count what its dressing ' +
    'adds to each frame (--ab for a before and after)',
  options: {
    views: {
      kind: 'list',
      usage: 'a,b',
      help: 'only these cameras (corner, gate, inside, above, archers, warriors, mending, tally, target, ' +
        'sandbag, post, barrel, weapons, flag)',
    },
    hours: { kind: 'list', usage: 'h,h', help: 'the hours pictured (11 and 0 by default)' },
    canary: { kind: 'switch', help: 'the dressing taken out before it is counted: the count must catch it' },
    cost: { kind: 'switch', help: 'the dressing and its two lamps timed on the GPU too, each on and off in turns' },
    film: {
      kind: 'switch',
      help: "film each camera's view for six seconds in place of its picture: the flags in the wind",
    },
    ...COMMON_OPTIONS,
  },
  each: (side, options) =>
    side.command('yardLook', {
      views: options.views ?? [],
      hours: (options.hours ?? []).map(Number),
      canary: Boolean(options.canary),
      cost: Boolean(options.cost),
      film: Boolean(options.film),
    }),
  finish: (results, options, session) =>
    options.film
      ? [
          ...[...results].map(([, result]) => asText(result)),
          filmWritten(results, session.outFor('yardlook'), 30),
        ].join('\n')
      : textWithPictureFiles(results, session.outFor('yardlook')),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
