// `npm run lab -- trialscenes`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialscenes`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the Trials\' Hollis key scene and victory scene, each played as a player plays it and read frame by frame: '
    + 'the key handed over in the library (the card closes, the key shows, every caption comes, the panels hide, a '
    + 'smooth camera, an end at its length, E held skips it, a second hero gets the key with no scene, forgotten it plays '
    + 'again) and the trial won (the scene follows the win with its captions, the Deep\'s way out reads Ascend, the way '
    + 'back follows, E held skips it); each pictured at its shots. `--canary` snaps the cuts as before round 28: both '
    + 'scenes\' cameras must be caught',
  help: 'the Hollis key scene and the Trial\'s victory scene',
  options: {
    canary: { kind: 'switch', help: 'the cuts snapped as before round 28: both scenes\' cameras must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialScenes', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialscenes'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
