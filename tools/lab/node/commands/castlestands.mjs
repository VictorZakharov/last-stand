// `npm run lab -- castlestands`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab castlestands`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'whatever stops a body in Highwarden\'s ward, keep, second floor and cellars stands on its floor as the '
    + 'game\'s own workers built it: nothing hangs in the air, and nobody is stopped by what isn\'t drawn',
  help: 'each circle that keeps a body off read in the game\'s build: something is drawn within it just over its floor',
  options: {
    canary: { kind: 'switch', help: 'all that\'s drawn of the ward lifted by the court\'s height: it must be said' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('castleStands', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
