// `npm run lab -- trialshots`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialshots`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the short cutscenes of the way to the Trial and back, with motion: Begin pressed at the chamber's stone, " +
    "the way there read frame by frame till he's in the Deep, then the Deep's way back used and the way back read " +
    'till the views have the camera again; on every frame of a shot his chest and the stone in the frame clear of ' +
    'its edges and the camera wide of him, at its moments pictured and him shown (nothing between), and given back ' +
    'the camera gliding, never jumping; then both skipped by E held part way. Run it for each hero (`--class`) ' +
    'and on ' +
    'both screens (`--screens 1920x1080@1,844x390@3`); `--canary` puts the old shots back (close beside him, cut ' +
    'back to the views), which must read too close and a jump. The return (round 19): the stone must crack whole, ' +
    'burst once, he must land on a knee and a fist and rise, the light on him swelling once; the canary leaves the ' +
    "burst out. Every frame of both ways, the stone's shards' orbits and spins and its black hole's turns held to " +
    'the one cap on its turns (a turn in 3 s) and a smooth ease (round 24: "the rocks around it start spinning wayy ' +
    'too quickly"); `--turns` reads that alone, `--turns --canary` plays the old turns, which must read over it',
  help: 'the way to the Trial and back as shots: framed, wide, shown, glided back, skippable',
  options: {
    canary: { kind: 'switch', help: 'the old shots back (close, cut back): they must read too close and a jump; '
      + 'with --turns, the stone\'s old turns, which must read over the cap' },
    film: { kind: 'switch', help: 'film the entry into the stone at 30 fps in out/trialshots/film' },
    turns: { kind: 'switch', help: 'the stone\'s turns alone, read through both ways (no pictures, no skip)' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialShots', {
      canary: Boolean(options.canary),
      turns: Boolean(options.turns),
      film: Boolean(options.film),
    });
  },
  finish(results, options, session) {
    if (options.film) return filmWritten(results, session.outFor('trialshots'), 30);
    return textWithMoments(results, session.outFor('trialshots'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
