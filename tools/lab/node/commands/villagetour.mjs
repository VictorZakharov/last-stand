// `npm run lab -- villagetour`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab villagetour`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village tour (a first visit\'s guided flight, its voice cut into 7 clips in near silence, its camera '
    + 'played a frame at a time with no snap, jerk or pop (direct cuts, glides in and out) and at each cut as its clip begins, each subject in frame and nothing near black, '
    + 'its caption inside the window and clear of Skip, Skip at any moment putting everything back, shown once, '
    + 'replayed from the pause menu, no program compiled; pictured a stop a tile and across the tour)',
  help: 'the village tour as a player meets it: the voice file\'s 7 clips (order, pace against text, clean cuts, '
    + 'silent gaps), the camera path (speed, acceleration and turn bounded, each cut reached as its clip begins) and the whole '
    + 'tour flown a frame at a time with the camera read each frame (turn, its change, jerk, speed, lens; direct cuts and the title blowing away), every stop pictured with its subject in frame and not near black, the '
    + 'caption inside the window and clear of Skip at the screen given with --screen, Start after blocked autoplay with audible narration, Skip at the opening, 8 s and the close, the '
    + 'first visit\'s rules, the pause menu\'s replay, and no program compiled. --canary plants a whip, a late '
    + 'clip, a cut in speech and a snap in the view, each of which must be caught',
  options: {
    canary: { kind: 'switch', help: 'plant faults the checks must catch: a whip in the path, a clip two seconds behind its camera, a cut in speech' },
    quick: { kind: 'switch', help: 'the measures alone, no pictures' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('villagetour', { canary: Boolean(options.canary), quick: Boolean(options.quick) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('villagetour'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
