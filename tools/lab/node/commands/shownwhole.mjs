// `npm run lab -- shownwhole`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';
import { asReturn } from '../asReturn.mjs';

/** `lab shownwhole`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'what a player does in the village (the bag by I, the window gone full screen, the map, the pause menu) '
    + 'leaves no draw out of any frame, at the level booted (`--boot verylow`)',
  help: 'does in turn what a player does in the village, on the square and in the yard (the bag opened and shut by '
    + 'I, the window gone full screen at that key, full screen left, the map, the pause menu) and counts, frame by '
    + 'frame, the draws left out for a pipeline still compiling and the pipelines first asked for in play, until '
    + 'it draws whole; pictures the first frames that leave any out. Says what the game\'s own watch noted since the '
    + 'loading screen left (the stretches of frames shown with draws left out, which a report carries), and ends '
    + 'with its canary: a pipeline held back must be counted and noted. Boot at the level to check (--boot verylow)',
  options: {
    return: {
      kind: 'switch',
      help: 'the page opened again as a return and the bag opened in the first second of its lobby, the warm-ups '
        + 'behind the lobby still running, watched till they are done',
    },
    probe: {
      kind: 'choice',
      choices: ['verylow', 'low', 'medium', 'high'],
      usage: 'verylow|low|medium|high',
      help: 'the level switched to that one and back as Auto reads it, the window gone full screen and the bag '
        + 'opened a few frames on, each gap in turn',
    },
    hole: {
      kind: 'switch',
      help: 'the slab alone: a solid thing whose shading still compiles must show the ground behind it, never a hole',
    },
    back: {
      kind: 'switch',
      help: 'a run left for the village in each biome alone: no draw left out and no pipeline first asked for',
    },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    if (options.return) await asReturn(side);
    return side.command('shownWhole', {
      returned: Boolean(options.return),
      probe: options.probe,
      hole: Boolean(options.hole),
      back: Boolean(options.back),
      tune: options.tune === undefined ? undefined : tunesFrom(options.tune),
    });
  },
  // (its moments written: the first frames that left a draw out)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('shownwhole'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
