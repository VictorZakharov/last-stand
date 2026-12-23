// `npm run lab -- holdfilm`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the clip's frame rate: each frame of the game's is shown as long as it lasted */
const RATE = 30;

/** `lab holdfilm`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the pause menu\'s way out of a run clicked, held, let go and held through at a set frame rate, '
    + 'filmed as it was seen, each frame as long as it lasted (`--frame` ms, `--busy`; '
    + '`lab ui --states pauseAbandon` is its check)',
  help: 'the pause menu\'s way out of a run played at a slow frame rate and filmed, what the mouse (a finger, a key: '
    + '--hand) does written under it, into tools/lab/out/holdfilm/film',
  options: {
    frame: { kind: 'number', usage: 'ms', default: 150, help: 'how long each frame of the game lasts' },
    hand: { kind: 'choice', usage: 'mouse|finger|key', choices: ['mouse', 'finger', 'key'], default: 'mouse',
      help: 'what holds it' },
    busy: { kind: 'switch', help: 'the page held through each frame (else it hears the mouse between them)' },
    label: { kind: 'text', usage: 'words', help: 'its label in other words, to try them (the game\'s by default)' },
    hint: { kind: 'text', usage: 'words', help: 'what it says once let go early, in other words' },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.frame > 1000) throw labError('holdfilm: a frame is at most 1000 ms');
  },
  each: (side, options) => side.picturedCommand('holdFilm',
    { frameMs: options.frame, hand: options.hand, busy: Boolean(options.busy), rate: RATE,
      label: options.label, hint: options.hint }),
  finish: (results, options, session) => filmWritten(results, session.outFor('holdfilm'), RATE),
  textOf: (report) => report.text,
  problemsOf: problemsIn,
};
