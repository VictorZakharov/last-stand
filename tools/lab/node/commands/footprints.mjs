// `npm run lab -- footprints`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab footprints`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "whether the circles round each seat laid along a length cover what's drawn of it (village, crypt, forest)",
  help:
    'every bench, log and fallen shaft sat on: each drawn vertex over its foot outside every circle is where a body ' +
    'or a shot passes through it, its top over their height where a shot flies through it',
  options: {
    canary: { kind: 'switch', help: 'the first seat\'s circles shrunk to half: the vertices outside must be found' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('footprints', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
