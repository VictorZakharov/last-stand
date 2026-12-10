// `npm run lab -- cavemusic`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab cavemusic`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the music round the way down (round 23): nothing heard by the stair after the ruins\' waking, nor once '
    + 'the quest is put back; then the chamber\'s track in to 90% within 1.5 s of the game\'s time on every way '
    + 'down (the first, the door already open, `?go=cave`), never another louder; `--canary` gives it the lobby\'s '
    + '3 s fade, which every way must catch',
  help: 'the music hushed after the ruins\' waking and the cave\'s track in short on every way down',
  options: {
    canary: { kind: 'switch', help: 'the lobby\'s 3 s fade on the chamber\'s track: every way must catch it' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('caveMusic', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
