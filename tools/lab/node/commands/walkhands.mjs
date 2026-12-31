// `npm run lab -- walkhands`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** the canaries it plays */
const CANARIES = ['thigh', 'fist'];

/** `lab walkhands`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'his hands through the chamber waking\'s walk out of the tunnel (round 24, Kenneth: "when he just starts to ' +
    'walk... his right hand is inside the clothing"), the cutscene held a frame further each frame from before his ' +
    "first step to after his last: each hand's wrist, palm, fingers and tips at least 1.5 cm out of every shown " +
    'mesh of his body and clothes as drawn, and its fingers softly curled (0.2 to 0.75 rad), each hand pictured ' +
    'close ' +
    'as he sets off and on his second leg; `--canary thigh` turns his right arm in onto his thigh, `fist` shuts ' +
    'his left hand: each must be caught',
  help: "his hands clear of his clothes and relaxed through the chamber waking's walk",
  options: {
    canary: { kind: 'choice', choices: CANARIES, usage: CANARIES.join('|'), help: 'a fault that must be caught' },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const canary = options.canary ?? null;
    const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
    return side.command('walkHands', { canary, tune });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('walkhands'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
