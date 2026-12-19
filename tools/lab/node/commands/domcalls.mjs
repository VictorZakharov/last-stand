// `npm run lab -- domcalls`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab domcalls`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the DOM calls a frame of play makes (#1568): a fight, a party\'s fight and the village stepped a frame '
    + 'at a time, every query, read and write of the page the game makes counted by its caller, the mutations by '
    + 'element and the kit\'s sheets followed by tree, held to no query and near no read or mutation a frame, and '
    + 'the main thread\'s time a frame (`--canary`: a kit follower asking for three elements a frame; '
    + '`commands/domcalls.md`)',
  help: 'the game\'s DOM queries, reads and writes a frame in a fight and in the village, by caller, against a budget',
  options: {
    frames: { kind: 'number', usage: 'n', help: 'frames counted a phase (120)' },
    rows: { kind: 'number', usage: 'n', help: 'callers listed a phase, the most first (12)' },
    canary: { kind: 'switch', help: 'plant a kit follower asking the page for three elements a frame' },
    class: SETUP_OPTIONS.class,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const command = { frames: options.frames, rows: options.rows, canary: Boolean(options.canary) };
    return side.command('domCalls', command);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
