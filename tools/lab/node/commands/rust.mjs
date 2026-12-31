// `npm run lab -- rust`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { picturePairs, asText, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS, HEROES_OPTION } from '../optionKit.mjs';
import { join } from 'node:path';
import { measureRoutes } from '../rustRoutes.mjs';
import { saveTape } from '../rustTape.mjs';
import { OUT } from '../paths.mjs';

const LEVELS = ['high', 'medium', 'low', 'verylow'];

/** `--level`'s text as the levels it names, in turn. */
function levelsOf(text) {
  const levels = text ? String(text).split(',') : [];
  const unknown = levels.find((level) => !LEVELS.includes(level));
  if (unknown !== undefined) throw labError(`lab: --level: ${unknown} isn't one of ${LEVELS.join(', ')}`);
  return levels;
}

/** `lab rust`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'the frame of the Rust engine (`src/engine`, Bulwark) where the hero stands, pictured and timed: the walk ' +
    'of the scene and the work of the engine by the clock of the browser, the GPU by its timestamps, its draw ' +
    'calls and triangles, what it could not draw by its kind, its boot (`--village`, `--foes n`; `--census` ' +
    'the shown materials by what they ask of a renderer; `--tune rust.debug=1` the reach of the sun alone; ' +
    '`--capture 512` the frame written ' +
    'down as a tape, its maps no larger than that a side, which the `replay` of the engine draws, pictures ' +
    "and times with no browser, and which is replayed on the page and held to the frame's objects)",
  help: "the Rust engine's frame where the hero stands: pictures, frame times, draws, boot",
  options: {
    biome: {
      kind: 'choice',
      choices: ['crypt', 'forest'],
      usage: 'crypt|forest',
      help: 'the biome (forest by default)',
    },
    view: SETUP_OPTIONS.view,
    at: { ...SETUP_OPTIONS.at, help: `${SETUP_OPTIONS.at.help}; with --room, where in the room` },
    floor: { kind: 'number', usage: 'm', help: 'with --room and --at, how high the floor he stands on is (m)' },
    action: { kind: 'switch', help: 'with --routes, walk toward the Crypt gate and fight live crowds instead' },
    crowd: { kind: 'number', usage: 'n', help: 'with --routes --action, one fight surrounded by n foes' },
    meshlets: { kind: 'switch', help: 'with --routes --action --crowd, compare raw and worker-packed upload CPU' },
    current: { kind: 'switch', help: 'with --routes, run the shipping renderer alone for profiling' },
    work: { kind: 'switch', help: 'with --routes, check every step against 20 ms of CPU thread time' },
    passes: { kind: 'switch', help: 'with --routes, compare shared and separate camera and sun ranges' },
    resident: { kind: 'switch', help: 'with --routes, compare expanded and resident rows and check pixels' },
    direct: { kind: 'switch', help: 'with --resident, draw the resident side without indirect commands' },
    reverse: { kind: 'switch', help: 'with --routes, draw the persistent path first to check for warm-up bias' },
    routes: { kind: 'switch', help: 'pair --motion on both paths in the village, Crypt and 36/100-foe forest' },
    motion: { kind: 'switch', help: 'walk, turn, then zoom. Report WebGPU command reuse and uploads by phase' },
    fixed: { kind: 'switch', help: 'with --motion, compare the original fixed draw chunks and dense object rows' },
    frames: { kind: 'number', usage: 'n', help: 'the frames timed a side (60 by default)' },
    foes: { kind: 'number', usage: 'n', help: 'foes stood before the hero (none by default; not in the village)' },
    hour: { kind: 'number', usage: 'h', help: "with --village, the hour it's lit for" },
    turned: {
      kind: 'number',
      usage: 'deg',
      help: 'the camera turned as the Scene line of a report says (`turned 178°`)',
    },
    zoom: {
      kind: 'number',
      usage: 'z',
      help: "with --village, the camera's zoom from above (1.7: the furthest out)",
    },
    village: { kind: 'switch', help: "in the lobby's village instead" },
    heroes: HEROES_OPTION,
    skylight: {
      kind: 'switch',
      help: 'through his eyes, turned to the sky\'s key light (the sun, by night the moon): the picture is its '
        + 'disc and what\'s round it',
    },
    room: {
      kind: 'text',
      usage: 'id',
      help: 'with --village, inside a house (library, merchant...): its frame, and the longest frame of the page '
        + 'going in, out and in again',
    },
    cast: {
      kind: 'text',
      usage: 'skill',
      help: 'a skill of the hero\'s held through the frames timed and pictured (its key, behaviour or name; '
        + '--class whose): what it leaves undrawn is a problem',
    },
    level: {
      kind: 'text',
      usage: 'high|medium|low|verylow[,...]',
      help: 'the quality level switched to once he stands there, as Auto steps to it in play (--boot: the level '
        + 'the page boots at); several, each in turn: `--boot verylow --level low,verylow` is Auto trying Low and '
        + 'going back, which must leave the frame as it was',
    },
    boss: { kind: 'switch', help: 'the boss of the biome stood before him (not in the village)' },
    dying: {
      kind: 'number',
      usage: 'frames',
      help: 'with --foes, each killed and pictured this many frames on: its fall and its dissolve (40: half gone)',
    },
    nobody: { kind: 'switch', help: 'every body on a skeleton hidden (heroes, ghost, dummies): what they cost' },
    blended: { kind: 'switch', help: 'the blended meshes shown, by how the engine draws them and what they are' },
    parts: { kind: 'switch', help: 'the frame\'s GPU time by its parts, each timed within the one frame' },
    backdrop: { kind: 'switch', help: 'with --realtime, isolate the adjoining road’s cost between village samples' },
    depths: { kind: 'switch', help: 'with --realtime, compare opaque and depth passes on one loaded page' },
    realtime: {
      kind: 'switch',
      help: 'after the village picture, count actual scene draws at the browser’s pace for five seconds',
    },
    census: { kind: 'switch', help: 'the shown meshes\' materials by kind, and what each asks beyond the engine' },
    capture: {
      kind: 'number',
      usage: 'side',
      help: 'the frame written down as a tape for the engine\'s own harness, its maps no larger than this a side',
    },
    canary: {
      kind: 'switch',
      help: "with --capture, the tape written with the page's own records alone, as it was: its replay must fall short",
    },
    'detail-worker': {
      kind: 'switch',
      help: 'with --room, the pieces\' fewer triangles made by the game\'s worker before the frames timed, as a '
        + 'player\'s page makes them, and timed (else made on the page at once, untimed)',
    },
    wear: SETUP_OPTIONS.wear,
    rarity: SETUP_OPTIONS.rarity,
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.frames !== undefined && !(options.frames >= 1)) throw labError('rust --frames: 1 or more');
    if (options.depths && !options.realtime) throw labError('rust --depths needs --realtime');
    if (options.backdrop && !options.realtime) throw labError('rust --backdrop needs --realtime');
    if (options.backdrop && options.depths) throw labError('use one comparison at a time');
    if (options.realtime && (!options.village || options.routes || options.motion || options.heroes || options.cast)) {
      throw labError('rust --realtime needs a standing view with --village');
    }
    if (options.crowd !== undefined && (!options.action || !(options.crowd > 0) || !Number.isInteger(options.crowd))) {
      throw labError('rust --crowd needs a positive integer and --routes --action');
    }
    if (options.meshlets && (!options.crowd || options.current || options.work || options.resident || options.passes)) {
      throw labError('rust --meshlets needs --routes --action --crowd alone or with --reverse');
    }
    if (options.work && !options.routes) throw labError('rust --work needs --routes');
    if (options.current && (!options.routes || options.passes || options.resident || options.reverse)) {
      throw labError('rust --current needs --routes without another path');
    }
    if (options.action && !options.current && (options.profile || options.randoms || options.layers)) {
      throw labError('rust --action boots twice. Use --current for a single-page profile');
    }
    if (options.action && !options.routes) throw labError('rust --action needs --routes');
    if (options.passes && (!options.routes || options.resident)) {
      throw labError('rust --passes needs --routes without --resident');
    }
    if (options.resident && !options.routes) throw labError('rust --resident needs --routes');
    if (options.direct && !options.resident) throw labError('rust --direct needs --resident');
    if (options.reverse && !options.routes) throw labError('rust --reverse needs --routes');
    if (options.fixed && !options.motion) throw labError('rust --fixed needs --motion');
    if (options.routes && (options.fixed || options.village || options.biome || options.foes || options.zoom
      || options.at || options.boss || options.dying || options.turned || options.capture || options.level)) {
      throw labError('rust --routes supplies its own scenes and both renderer paths');
    }
    if ((options.motion || options.routes) && ((options.frames ?? 60) < 30 || options.room || options.heroes
      || options.capture || options.cast || (options.view && options.view !== 'top'))) {
      throw labError('rust --motion needs a top view in the village or arena, at least 30 frames and no cast or tape');
    }
    if (options.capture !== undefined && !(options.capture >= 16)) throw labError('rust --capture: 16 or more');
    if (options.heroes && !options.village) throw labError('rust --heroes: with --village alone');
    if (options.canary && options.capture === undefined) throw labError('rust --canary: with --capture alone');
  },
  async each(side, options) {
    const command = {
      biome: options.biome ?? 'forest',
      view: options.view ?? (options.skylight ? 'first' : 'top'),
      at: options.at,
      floor: options.floor,
      motion: Boolean(options.motion),
      fixed: Boolean(options.fixed),
      frames: Math.round(options.frames ?? (options.action ? 90 : 60)),
      foes: Math.round(options.foes ?? 0),
      village: Boolean(options.village),
      heroes: Boolean(options.heroes),
      room: options.room,
      cast: options.cast,
      levels: levelsOf(options.level),
      boss: Boolean(options.boss),
      dying: Math.round(options.dying ?? 0),
      hour: options.hour,
      zoom: options.zoom,
      turned: options.turned,
      skylight: Boolean(options.skylight),
      census: Boolean(options.census),
      detailWorker: Boolean(options['detail-worker']),
      parts: Boolean(options.parts),
      realtime: Boolean(options.realtime),
        backdrop: Boolean(options.backdrop),
      depths: Boolean(options.depths),
      blended: Boolean(options.blended),
      nobody: Boolean(options.nobody),
      capture: Math.round(options.capture ?? 0),
      canary: Boolean(options.canary),
      wear: options.wear?.filter((part) => part !== 'none'),
      rarity: options.rarity,
      tune: options.tune === undefined ? {} : tunesFrom(options.tune),
    };
    if (options.routes) return measureRoutes(side, options, command);
    const report = await side.command('rustHere', command);
    if (!command.capture) return report;
    const stand = command.village ? 'village' : command.biome;
    const file = join(OUT, 'rust-tapes', `${stand}-${command.view}.tape`);
    const bytes = await saveTape(side.page, file);
    const megabytes = (bytes / 1048576).toFixed(1);
    const replay = `cargo run --release --bin replay -- ${file} --out ${file.replace(/\.tape$/, '.png')}`;
    report.text += `\n  the frame's tape: ${file} (${megabytes} MB); in the engine's repository: ${replay}`;
    return report;
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('rust'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
