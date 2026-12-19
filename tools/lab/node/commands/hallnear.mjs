// `npm run lab -- hallnear`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** `lab hallnear`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the other heroes asked for as he nears the village\'s hall, '
    + 'and not out on the square. With --cold, time the actual displays and check both feet from first sight '
    + '(--film records the row at 30 fps).',
  help: 'the other heroes asked for within reach of the hall\'s door (`want` in src/game/village.ts): '
    + '--cold checks the visible row before the spare builds finish and its stance after the pose workers catch up',
  options: {
    canary: {
      kind: 'switch',
      help: 'stay outside the hall, or with --cold raise an ankle',
    },
    film: { kind: 'switch', help: 'with --cold record the heroes from the first complete row at 30 fps' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('hallNear', {
      canary: Boolean(options.canary), cold: Boolean(options.cold), film: Boolean(options.film),
    }, { ms: 75000, at: 'standing the heroes', setBy: 'hallnear' });
  },
  finish(results, options, session) {
    const lines = [...results].map(([side, result]) => side.filePrefix + result.text);
    if (options.film) lines.push(filmWritten(results, session.outFor('hallnear'), 30));
    return lines.join('\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
};
