// `npm run lab -- trialcam`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialcam`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every Trials cutscene\'s camera read frame by frame (round 28): the ruins\' waking from E held at the '
    + 'stair, the chamber\'s, the way down to the Trial with the Deep\'s intro, the way back, each till his own view '
    + 'has the camera back; its fastest turn (at most 45°/s), the turn\'s acceleration and jerk, its speed and '
    + 'acceleration, the hero\'s fastest turn, and every step that jumps (a frame\'s turn over 2.5°, move over '
    + '0.3 m or lens over 0.6°), a step into or out of a black frame a cut through the dark; `--canary` makes the '
    + 'scenes\' cuts snaps again, which must be caught',
  help: 'every Trials cutscene\'s camera, frame by frame',
  options: {
    canary: { kind: 'switch', help: 'the scenes\' cuts made snaps again' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialCamera', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
