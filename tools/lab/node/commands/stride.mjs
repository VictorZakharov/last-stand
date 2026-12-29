// `npm run lab -- stride`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SCHOOL_STYLES, SETUP_OPTIONS, SHIELD_OPTION, WEAPON_STYLES } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the runs by name (`page/stride.ts` `RUNS`) */
const RUNS = [
  'straight', 'aimed', 'shootAhead', 'shootAside', 'shootBack', 'start', 'stop', 'turnAside', 'turnBack', 'startAside',
  'stopAhead', 'stopAside', 'stopAsideLeft', 'shootTurn', 'strafe', 'windAside', 'block', 'curve', 'weave', 'swerve',
  'ahead', 'eyes',
];
/** the frames a second of the films (`page/stride.ts` pictures one frame in two) */
const FILM_RATE = 30;

/** `lab stride`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the run as a body in motion: how far a planted foot slides, any joint that snaps (arms and wrists too), '
    + 'the loop\'s end against its start, how steady the head is held, how late the forearm and the hand follow the '
    + 'upper arm, straight on and with the aim off the way he goes; `--film` films it (in full in '
    + '`commands/stride.md`)',
  help: 'the hero\'s run at full speed read as a body in motion: planted feet that slide, joints that snap, the '
    + 'loop\'s end against its start, the head held steady, the arms\' follow-through',
  options: {
    runs: {
      kind: 'list',
      usage: 'a,b',
      choices: RUNS,
      help: 'the runs (all by default): straight on, attacking 60 deg off his way (aimed: his feet and legs alone), '
        + 'the way he goes, square to it and back over it (shootAhead, shootAside, shootBack), and with --film '
        + 'straight on seen over the shoulder and through his eyes (ahead, eyes); and what changes one: off from '
        + 'standing, stopping, turning square off his way and back (start, stop, turnAside, turnBack), '
        + 'strafing one way and the other as he attacks (strafe), on behind his raised shield (block), '
        + 'or running in an S, on the mouse or the keys (curve, weave)',
    },
    gear: {
      kind: 'list',
      usage: 'a,b',
      choices: [...WEAPON_STYLES, ...SCHOOL_STYLES],
      help: 'the ways of holding the weapons (the class\'s all by default)',
    },
    weapon: SETUP_OPTIONS.weapon,
    wear: SETUP_OPTIONS.wear,
    offhand: SHIELD_OPTION,
    canary: { kind: 'switch', help: 'plant a fault of each kind in the frames, which the measure must catch' },
    points: {
      kind: 'number',
      usage: 'n',
      help: 'stop and turn him at n points of his stride, evenly over one (1 by default)',
    },
    frames: { kind: 'switch', help: 'list every frame\'s legs, arms, chest and head' },
    film: {
      kind: 'switch',
      help: 'film the runs instead, close up from his side, front and back and as the player sees him '
        + '(out/stride/film/<run>_<view>.mp4)',
    },
    later: {
      kind: 'list',
      usage: 'n,m',
      help: 'with --film, stop and turn him n frames on in his stride, as a measure of --points names its starts '
        + '(a film each)',
    },
    beside: {
      ...SETUP_OPTIONS.tune,
      help: 'with --film, film each again on the same page with these values set, as --tune sets them (<run>Beside)',
    },
    still: { kind: 'switch', help: 'with --film, the camera keeps its way, so his turning is seen' },
    views: { kind: 'text', usage: 'a,b', help: 'with --film, the views (left,front,back,top,third by default)' },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  keepsPage: true,
  each(side, options) {
    return side.command('stride', {
      runs: options.runs,
      gear: options.gear,
      weapon: options.weapon,
      wear: options.wear?.filter((piece) => piece !== 'none'),
      offhand: options.offhand,
      canary: Boolean(options.canary),
      points: options.points,
      frames: Boolean(options.frames),
      film: Boolean(options.film),
      later: options.later?.map(Number),
      still: Boolean(options.still),
      views: options.views?.split(','),
      tune: options.tune === undefined ? undefined : tunesFrom(options.tune),
      beside: options.beside === undefined ? undefined : tunesFrom(options.beside),
    });
  },
  finish(results, options, session) {
    const text = results.map(([side, result]) => `${side.name}\n${asText(result)}`).join('\n\n');
    return options.film ? filmWritten(results, session.outFor('stride'), FILM_RATE) : text;
  },
  textOf: asText,
  problemsOf: problemsIn,
  // (an A/B's clips are watched, not compared frame by frame)
  pictures: () => [],
};
