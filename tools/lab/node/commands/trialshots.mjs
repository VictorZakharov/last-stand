// `npm run lab -- trialshots`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialshots`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the short cutscenes of the way to the Trial and back, with motion: Begin pressed at the chamber\'s stone, '
    + 'the way there read frame by frame till he\'s in the Deep, then the Deep\'s way back used and the way back read '
    + 'till the views have the camera again; on every frame of a shot his chest and the stone in the frame clear of '
    + 'its edges and the camera wide of him, at its moments pictured and him shown (nothing between), and given back '
    + 'the camera gliding, never jumping; then both skipped by Space part way. Run it for each hero (`--class`) and on '
    + 'both screens (`--screens 1920x1080@1,844x390@3`); `--canary` puts the old shots back (close beside him, cut '
    + 'back to the views), which must read too close and a jump. The return (round 19): the stone must crack whole, '
    + 'burst once, he must land on a knee and a fist and rise, the light on him swelling once; the canary leaves the '
    + 'burst out',
  help: 'the way to the Trial and back as shots: framed, wide, shown, glided back, skippable',
  options: {
    canary: { kind: 'switch', help: 'the old shots back (close, cut back): they must read too close and a jump' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialShots', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialshots'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
