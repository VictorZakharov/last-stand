// `npm run lab -- cavemusic`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab cavemusic`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the music round the way down (rounds 23, 24): the ruins\' waiting song alone by the stair after their '
    + 'waking, in within 2.5 s and held as the quest moves on; the village\'s tune alone at the stash and the '
    + 'chronicle, walked to round the hall and back, the tune changed once each way; then the chamber\'s track in '
    + 'to 90% within 1.5 s of the game\'s time on every way down (the first, the door already open, `?go=cave`), never '
    + 'another louder, the waiting song gone within 1.3 s and no village tune between; '
    + '`--canary` gives the chamber\'s track the '
    + 'lobby\'s 3 s fade, which every way must catch, turns the waiting song off, which the stair must catch, and '
    + 'puts back the circle that reached the stash, which the stash and the chronicle must catch',
  help: 'the ruins\' waiting song by them alone, never at the stash, and the cave\'s track in short on every way down',
  options: {
    canary: {
      kind: 'switch',
      help: 'the lobby\'s 3 s fade on the chamber\'s track, the waiting song off, then heard at the stash: each caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('caveMusic', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
