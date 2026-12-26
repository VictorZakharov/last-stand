// `npm run lab -- legturns`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, fixtureFrom, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the frames a second of `--film`'s clips (`page/legTurnsFilm.ts`) */
const FILM_RATE = 30;

/** `lab legturns`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each leg joint\'s turn from one frame to the next through the moves where the pose has a leg for itself '
    + 'and the leg IK takes it back after: the warrior\'s lunges, spin, charges and leap, the ranger\'s Moonleap, '
    + 'every hero\'s sit, by name a Stone Sentinel\'s wake and Bertram\'s and Odo\'s visits to their chessboards; a '
    + 'joint that snaps is a problem, and legs that stay crossed; --film a clip a move',
  help: 'the hero\'s thighs, knees and ankles followed through his lunges, leaps and sits, frame by frame: one that '
    + 'turns in a single frame 8 degrees or more, and 3 times what the frames round it do, is a problem '
    + 'where the leg was part the pose\'s and part the leg IK\'s; one that is the pose\'s own, the leg IK\'s own or '
    + 'the floor\'s is listed beside; and feet crossed for over 8 frames are one too',
  options: {
    moves: {
      kind: 'list',
      usage: 'a,b',
      help: 'the moves (all of the hero\'s by default): fangs, cleave, power, powerDual, powerTwo, tempest, '
        + 'tempestTwo, charge, chargeTwo, pounce, bloodrush (warrior), moonleap (ranger), sitLog, sitStone, sitFire, '
        + 'sitBoardStool, sitBoardChair; and by name alone, other bodies\': wake (a Stone Sentinel\'s), chessBertram, '
        + 'chessOdo',
    },
    trace: { kind: 'switch', help: 'list every joint\'s turn, a line a frame' },
    span: { kind: 'pair', usage: 'from,to', help: 'with --trace, only the frames from the first to the second' },
    film: {
      kind: 'switch',
      help: 'film each move from his side and his front at the game\'s speed instead, nothing read '
        + '(out/legturns/film/<move>.mp4)',
    },
    views: {
      kind: 'list',
      usage: 'a,b',
      default: 'left,front',
      help: 'with --film, the views side by side in the clip: front, left, right, back, above, leftHigh, rightHigh',
    },
    canary: {
      kind: 'switch',
      help: 'turn a knee 20 degrees further from one frame on, and swap the feet: both read in every move',
    },
    gear: SETUP_OPTIONS.gear,
    weapon: SETUP_OPTIONS.weapon,
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const command = {
      fixture: fixtureFrom(options),
      moves: options.moves,
      trace: Boolean(options.trace),
      span: options.span,
      film: Boolean(options.film),
      views: options.views,
      canary: Boolean(options.canary),
    };
    return side.picturedCommand('legturns', command);
  },
  finish(results, options, session) {
    if (options.film) return filmWritten(results, session.outFor('legturns'), FILM_RATE);
    return results.map(([side, result]) => `${side.name}\n${asText(result)}`).join('\n\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
};
