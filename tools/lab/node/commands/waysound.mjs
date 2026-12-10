// `npm run lab -- waysound`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab waysound`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the Trials\' three sounds from Kenneth\'s files (round 23), each within a frame of what\'s drawn: the '
    + 'teleport\'s onset on the cut down the stair and back up, the suck\'s climax on the frame half dark as he\'s '
    + 'swallowed, the come-out\'s burst on the stone\'s; each heard (decoded in time), cut cleanly when the rise is '
    + 'skipped, its peak under the cave music\'s, and the heap\'s old sound going down gone; `--canary` lands every '
    + 'mark 250 ms late, which every moment must catch',
  help: 'the Trials\' three sounds from files, each placed on its moment',
  options: {
    canary: { kind: 'switch', help: 'every mark landed 250 ms late: each moment must catch it' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('waySound', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
