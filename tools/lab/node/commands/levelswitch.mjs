// `npm run lab -- levelswitch`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab levelswitch`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a quality level switched in play leaves no draw out of any frame (boot at the first stop)',
  help:
    'switches the page from stop to stop in play (a level, the scene at its share of the screen) and counts, ' +
    'frame by frame, the draws left out for a pipeline still compiling and the pipelines first asked for in ' +
    'play, until it ' +
    "draws whole; pictures the first frames after each switch. Boot at the first stop's level (--boot verylow)",
  options: {
    stops: { kind: 'list', usage: 'verylow,high', help: 'the stops in turn, the first where the page starts' },
    biome: {
      kind: 'choice',
      choices: ['forest', 'crypt'],
      usage: 'forest|crypt',
      help: 'switched in a run on that battleground, its first wave\'s foes come, not in the village',
    },
    webgl2: { kind: 'switch', help: 'time the switch on Bulwark’s WebGL2 backend' },
    timed: {
      kind: 'switch',
      help: 'time each switch including the setter, without pausing for pictures',
    },
    tune: SETUP_OPTIONS.tune,
    canary: {
      kind: 'switch',
      help: 'on desktop WebGPU, force a cold shader switch. On dense screens, fit direct rendering at once '
        + '(--screen 1280x720@3) and check for missing draws',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('levelSwitch', {
      stops: options.stops,
      canary: Boolean(options.canary),
      biome: options.biome,
      timed: Boolean(options.timed),
      webgl2: Boolean(options.webgl2),
      tune: options.tune === undefined ? undefined : tunesFrom(options.tune),
    });
  },
  // (its moments written: the first frames after each switch, beside main's with --ab)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('levelswitch'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
