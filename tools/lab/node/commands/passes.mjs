// `npm run lab -- passes`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { DEVICES, readTimes } from '../devices.mjs';
import { labError } from '../errors.mjs';
import {
  playAsDevice, qualityOf, picturePairs, asText, problemsIn, textWithPictureFiles, tunesFrom,
} from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS, HEROES_OPTION } from '../optionKit.mjs';

/** `lab passes`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each of the frame\'s passes timed by the engine within one frame (its breakdown, the profile\'s '
    + '"the frame by its parts": the shadows, the depth drawn first, the scene a pass for each kind of its draws by '
    + 'one shader, the bloom, the grade...; `--features` the lit shading\'s parts taken out of the whole frame in '
    + 'turns; `--paused` the game paused as its menu pauses it; `--resolution` the scene at a share of the screen; '
    + '`--village` stood in the lobby\'s village; the frame pictured for `--ab`)',
  help: 'what each of the frame\'s passes takes of the GPU, as the engine times them within one frame: every pass, '
    + 'and the scene a pass for each run of its draws of one kind by one shader, the rows adding up to the frame '
    + 'broken down, beside the frame as it is',
  options: {
    biome: {
      kind: 'choice',
      choices: ['crypt', 'forest'],
      usage: 'crypt|forest',
      help: 'the biome (forest by default)',
    },
    view: SETUP_OPTIONS.view,
    tune: SETUP_OPTIONS.tune,
    at: SETUP_OPTIONS.at,
    level: {
      kind: 'choice',
      usage: 'level',
      choices: ['high', 'medium', 'low', 'verylow'],
      help: 'the quality level put to use first (as the page has it by default; a --device\'s own with one)',
    },
    resolution: {
      kind: 'choice',
      usage: 'share',
      choices: ['1', '0.75', '0.5', '0.25'],
      help: 'the Resolution setting put to use first, the scene drawn at this share of the screen each way and the '
        + 'grade laid onto it (1 by default)',
    },
    device: {
      kind: 'choice',
      choices: Object.keys(DEVICES),
      usage: Object.keys(DEVICES).join('|'),
      help: 'played as a device players reported a slow game on (lab/node/devices.mjs): its screen and quality, '
        + 'its GPU played by this one drawing its screen at more pixels',
    },
    frames: { kind: 'number', usage: 'n', help: 'the frames the frame as it is is timed over (30 by default)' },
    features: {
      kind: 'switch',
      help: 'each part of the lit shading (the point lights, the sun\'s shadow, the lamps\' shadows, the fog, '
        + 'the maps...) taken out of the whole frame in turns, by the engine\'s own switches',
    },
    turns: {
      kind: 'text',
      usage: 'pattern,...',
      help: 'every part of the frame a profile can take out whose name one of these matches (. for all), and the '
        + 'level\'s MSAA and the canvas\'s own pixels, each timed in the whole frame in turns',
    },
    targets: {
      kind: 'switch',
      help: 'each render pass of the frame by what it loads from memory and stores to it, which a GPU that draws by '
        + 'tiles (a Mac\'s, a phone\'s) pays for and this PC\'s clock can\'t show',
    },
    heroes: HEROES_OPTION,
    map: {
      kind: 'number',
      usage: 'zoom',
      help: 'with --village, the large map open, this many times closer (1: lying whole), and its sheet timed by '
        + 'itself, taken out and put back in turns',
    },
    room: {
      kind: 'text',
      usage: 'id',
      help: 'with --village, inside a house\'s room (tavern, library, merchant, records...), in its middle or --at a '
        + 'spot of its floor',
    },
    paused: {
      kind: 'switch',
      help: 'the game paused as its pause menu pauses it (no update, the same scene drawn): what a game that '
        + 'updates adds to the GPU',
    },
    hour: {
      kind: 'number',
      usage: 'h',
      help: 'with --village, the hour it\'s lit for (0 to 24: by night its lamps are lit; the page\'s own when not '
        + 'given, so two sides of an --ab may stand under another sun)',
    },
    village: {
      kind: 'switch',
      help: 'in the lobby\'s village instead (the run the set-up starts left, no foes; --at where the hero stands '
        + 'there, the square by default), as `draws --village` stands him',
    },
    wave: {
      kind: 'number',
      usage: 'n',
      help: 'wave n set off as the run sends it and let fill the arena before the frame is timed, as `perf --wave` '
        + 'has it (not with --village)',
    },
    crowd: {
      kind: 'number',
      usage: 'k',
      help: 'with --wave, each of its foes k times, as many more let stand, as `perf --crowd` has it',
    },
    canary: {
      kind: 'switch',
      help: 'the bloom taken out and the frame broken down again: its passes must fall to half their time or less',
    },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.frames !== undefined && !(options.frames >= 1)) throw labError('passes --frames: 1 or more');
    if (options.crowd !== undefined && !options.wave) throw labError('passes --crowd: with --wave');
    if (options.wave && options.village) throw labError('passes --wave: a fight\'s, not with --village');
    if (options.heroes && !options.village) throw labError('passes --heroes: with --village');
    if (options.room !== undefined && !options.village) throw labError('passes --room: with --village');
    if (options.map !== undefined && !options.village) throw labError('passes --map: with --village');
    if (options.map !== undefined && !(options.map >= 1)) throw labError('passes --map: 1 or more');
    if (options.room !== undefined && options.heroes) throw labError('passes --room: without --heroes');
    if (options.device) playAsDevice(options);
  },
  async each(side, options) {
    const device = options.device ? DEVICES[options.device] : undefined;
    const command = {
      device: device && { name: options.device, gpu: device.gpu, readTimes: readTimes(device) },
      biome: options.biome ?? 'forest',
      view: options.view ?? 'top',
      at: options.at,
      level: options.level ?? (options.device ? qualityOf(options.quality).level : undefined),
      resolution: options.resolution === undefined ? undefined : Number(options.resolution),
      frames: options.frames === undefined ? undefined : Math.round(options.frames),
      features: Boolean(options.features),
      turns: options.turns,
      targets: Boolean(options.targets),
      heroes: Boolean(options.heroes),
      map: options.map,
      room: options.room,
      paused: Boolean(options.paused),
      village: Boolean(options.village),
      hour: options.hour,
      wave: options.wave === undefined ? undefined : Math.round(options.wave),
      crowd: options.crowd === undefined ? undefined : Math.round(options.crowd),
      canary: Boolean(options.canary),
      tune: options.tune === undefined ? {} : tunesFrom(options.tune),
    };
    return side.command('passesHere', command);
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('passes'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
