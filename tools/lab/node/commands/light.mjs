// `npm run lab -- light`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { lightScenarios, picturePairs, asText, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** The quality levels `light` draws each frame at again (`--levels`), each at its own share of the screen's pixels,
 *  or at every share asked for over it (`--resolutions`); the first is the one the rest are held to; none where
 *  neither is given. */
function lightSettings(options) {
  if (!options.levels && !options.resolutions) return [];
  const levels = options.levels ?? ['high'];
  const resolutions = options.resolutions ? options.resolutions.map(Number) : [null];
  const settings = levels.flatMap((level) => resolutions.map((resolution) => ({ level, resolution })));
  return [...settings, ...swappedSettings(levels, options.swap ?? [])];
}

/** With `--swap`, each level after the first drawn again at its own share with each of `names` taken from the
 *  first's, one at a time: the setting whose swap brings it to the first's light is what makes it differ. */
function swappedSettings(levels, names) {
  const [from, ...rest] = levels;
  return rest.flatMap((level) => names.map((setting) => ({ level, resolution: null, swap: { setting, from } })));
}

/** the places of the village `light` stands the hero in: out of doors, and each house's room */
const VILLAGE_PLACES = ['outdoors', 'library', 'merchant', 'records', 'tavern'];
/** Highwarden's, stood in only when they're named: each is built for it */
const CASTLE_PLACES = ['castle', 'castleCellars', 'castleHigh', 'castleKeep'];

/** The scenarios `light` draws: each biome's (`lightScenarios`), and the village's at each hour and place, in each
 *  view and facing (the top view at the first facing alone). */
function scenariosOf(options) {
  const biomes = options.biomes.filter((biome) => biome !== 'village');
  // (`--tune`, set as each scenario's set-up sets it: `lightScenarios` leaves it out, and `--sweep` changed nothing)
  const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
  const scenarios = lightScenarios({ ...options, biomes }).map((scenario) => ({ ...scenario, tune }));
  if (!options.biomes.includes('village')) return scenarios;
  for (const hour of options.hours.map(Number)) {
    for (const place of options.places) {
      const room = place === 'outdoors' ? undefined : place;
      for (const view of options.views) {
        const facings = view === 'top' ? options.facings.slice(0, 1) : options.facings;
        for (const facing of facings) {
          const village = { hour, room, floor: options.floor };
          const at = room ? options.at : undefined;
          scenarios.push({ biome: 'crypt', view, facing: Number(facing), zoom: options.zoom, at, village, tune });
        }
      }
    }
  }
  return scenarios;
}

/** Whether `scenario` stands among trees out of doors, where `--shade` has crowns to weigh. */
function amongTrees(scenario) {
  return scenario.village ? !scenario.village.room : scenario.biome === 'forest';
}

/** The sun a scenario's trees stand under, by name: its biome's, or the village's at its hour. */
function sunOf(scenario) {
  return scenario.village ? `the village at ${scenario.village.hour}` : scenario.biome;
}

/** `lab light`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the frame\'s light as the player sees it (the hero standing in each biome, view and facing, the frame '
    + 'drawn and read back from the canvas: its light as a share of the screen\'s white, by thirds, its brightest '
    + 'pixels, near white and past it; `--biomes village` the lobby\'s village by day and night, out of doors and '
    + 'in each house\'s room; `--hdr` draws each again in HDR and checks it against the SDR frame; `--levels`, '
    + '`--resolutions` draw each again at every quality level (and share of the screen), none brighter or darker '
    + 'than the first (a level with no light in the air, Very low, than the first drawn again without it), '
    + '`--reached` each level the same however it was reached; `--shade` each kind of tree\'s simple '
    + 'crown\'s shade against its grown leaves\'; `--at`, `--zoom` by what can be too bright)',
  help: 'the frame\'s light as the player sees it: the hero standing in each biome, view and facing, the frame '
    + 'drawn and read back from the canvas, its light as a share of the screen\'s white (mean, by thirds, its '
    + 'brightest pixels, near white and past it): tools/lab/out/light',
  options: {
    biomes: {
      kind: 'list',
      usage: 'a,b',
      choices: ['crypt', 'forest', 'village'],
      default: 'crypt,forest',
      help: 'the biomes: crypt, forest, and the lobby\'s village (at each of `--hours`, in each of `--places`)',
    },
    hours: {
      kind: 'list',
      usage: 'h,h',
      default: '13,0',
      help: 'with the village: the hours it\'s lit for (13: day; 0: midnight)',
    },
    places: {
      kind: 'list',
      usage: 'a,b',
      choices: [...VILLAGE_PLACES, ...CASTLE_PLACES],
      default: VILLAGE_PLACES.join(','),
      help: 'with the village: where he stands, out of doors (the square) or in a house\'s room',
    },
    views: {
      kind: 'list',
      usage: 'a,b',
      choices: ['top', 'third', 'first'],
      default: 'top,third,first',
      help: 'the views: top, third, first',
    },
    facings: {
      kind: 'list',
      usage: 'a,b',
      default: '0,90,180,270',
      help: 'the ways the hero faces in the close views, degrees (0 is +z; the top view is measured at the first)',
    },
    pictures: { kind: 'switch', help: 'picture each frame too (=false: the numbers alone)' },
    at: { kind: 'pair', usage: 'x,z', help: 'where the hero stands (-6.5,3.5: by a standing stone\'s rune)' },
    floor: { kind: 'number', usage: 'm', help: 'with --at in a place of several floors, how high his is (16.2)' },
    eye: {
      kind: 'switch',
      help: 'each frame drawn again with the eye\'s adaptation held off: it takes 15% of an ordinary frame\'s '
        + 'light at most, in every view (--canary: the eyes\' targets a night\'s, which by day must take more)',
    },
    zoom: { kind: 'number', usage: 'n', help: 'the top-down view\'s zoom (0.4: zoomed in; the game\'s own if none)' },
    levels: {
      kind: 'list',
      usage: 'a,b',
      choices: ['high', 'medium', 'low', 'verylow'],
      help: 'each frame drawn again at these quality levels, set as the pause menu sets them, and held to the '
        + 'first\'s light: one brighter or darker is a problem (high,medium,low,verylow)',
    },
    swap: {
      kind: 'list',
      usage: 'a,b',
      help: 'with --levels, each level after the first drawn again with each of these settings (data/quality.ts) '
        + 'taken from the first\'s, one at a time: which makes it differ (bareLit,lampReach)',
    },
    resolutions: {
      kind: 'list',
      usage: 'a,b',
      help: 'every level at these shares of the screen each way, over its own (1,0.5,0.25)',
    },
    reached: {
      kind: 'switch',
      help: 'with --levels, each level read as the page booted in it (--boot) and reached from each other level '
        + 'too, its frame the same however it was reached: one apart is a problem (--levels verylow alone: reached '
        + 'from high and from low)',
    },
    shade: {
      kind: 'switch',
      help: 'among trees (--biomes forest, or the village out of doors), each kind\'s simple crown\'s shade on level '
        + 'ground, cast from its skirts, against its grown leaves\' under the place\'s sun: one casting far more or '
        + 'less is a problem (with --canary: its skirts twice and half as wide)',
    },
    walk: {
      kind: 'number',
      usage: 'frames',
      help: 'at each level, the hero walked this many frames too, each drawn: how much the light of the frame '
        + 'changes from a frame to the next, held to the first level (90: a glow that flickers as the view moves)',
    },
    hdr: {
      kind: 'switch',
      help: 'the page booted in HDR (`?hdr=1`, on any display) and each frame drawn in HDR and checked against the '
        + 'SDR one: under the knee as an SDR screen shows it at the paper white, nothing past the peak, past white '
        + 'where the SDR frame has white, its alpha 1',
    },
    paper: { kind: 'number', usage: 'n', help: 'with --hdr, the paper white: a share of the screen\'s white (1)' },
    peak: { kind: 'number', usage: 'n', help: 'with --hdr, the brightest highlight: a share of its white (3)' },
    canary: {
      kind: 'switch',
      help: 'plant faults the measures must catch: the first frame at twice the exposure (and in HDR at 1.2 times '
        + 'the paper white); with `--levels`, the last at twice and at half the exposure; with `--shade`, each '
        + 'crown\'s skirts twice and half as wide',
    },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  check(options) {
    const wrong = options.facings.find((facing) => !Number.isFinite(Number(facing)));
    if (wrong !== undefined) throw labError(`light --facings: ${wrong} is not a number of degrees`);
    const hour = options.hours.find((value) => !(Number(value) >= 0 && Number(value) < 24));
    if (hour !== undefined) throw labError(`light --hours: ${hour} is not an hour (0 to 23)`);
    const share = (options.resolutions ?? []).find((value) => !(Number(value) > 0 && Number(value) <= 1));
    if (share !== undefined) throw labError(`light --resolutions: ${share} is not a share of the screen (0.25 to 1)`);
    if (options.shade && !scenariosOf(options).some(amongTrees)) {
      throw labError('light --shade: no scenario stands among trees (--biomes forest, or village out of doors)');
    }
  },
  async each(side, options) {
    // (a frame at a time, each on its own: its pictures sent back with it)
    const reports = [];
    // (with --shade, the trees under each sun weighed once: in the first scenario that stands under it)
    const weighed = new Set();
    for (const scenario of scenariosOf(options)) {
      const weighs = Boolean(options.shade) && amongTrees(scenario) && !weighed.has(sunOf(scenario));
      if (weighs) weighed.add(sunOf(scenario));
      const shade = weighs ? { canary: Boolean(options.canary) } : undefined;
      const canary = Boolean(options.canary) && (reports.length === 0 || Boolean(options.eye));
      const hdr = options.hdr ? { paper: options.paper ?? 1, peak: options.peak ?? 3 } : undefined;
      const settings = lightSettings(options);
      const walk = options.walk ?? 0;
      const reached = Boolean(options.reached);
      const pictures = options.pictures !== false;
      const command = { scenario, pictures, canary, hdr, settings, walk, reached, shade, eye: Boolean(options.eye) };
      reports.push(await side.command('light', command));
    }
    return {
      text: reports.map((report) => report.text).join('\n'),
      problems: reports.flatMap((report) => report.problems),
      moments: reports.flatMap((report) => report.moments),
    };
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('light'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
