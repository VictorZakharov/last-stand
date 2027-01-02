// `npm run lab -- perf`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { DEVICES, readTimes } from '../devices.mjs';
import { labError } from '../errors.mjs';
import { fixtureFrom, playAsDevice, qualityOf, asText, problemsIn } from '../commandKit.mjs';
import { picturePairs, textWithSheetEach } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';
import { frameThreads } from '../frameThreads.mjs';
import { stallTrace } from '../stallTrace.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the rate a partners' film plays at: one of the lab's frames a picture, as a 60 Hz screen shows them */
const PARTNERS_FILM_RATE = 60;

/** Each side's text, then the film its frames make. */
function filmText(results, dir) {
  const text = results.map(([side, result]) => `${side.name}\n${asText(result)}`).join('\n\n');
  return `${text}\n\n${filmWritten(results, dir, PARTNERS_FILM_RATE)}`;
}

/** `lab perf`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'skills cast in turn with the biome\'s foes coming, every frame timed as the game\'s performance report '
    + 'times it (the frame, the update by stage, the render, the GPU by pass, the draws, triangles and the '
    + 'particles\' fill), on a phone\'s screen, boot and CPU if asked, or as a slow device players reported '
    + '(`--device`: its frame rate there, its GPU played by this one drawing its screen at more pixels); `--village` '
    + 'the lobby\'s village standing and walking, `--fly` the dev tool\'s free camera flown over it (round it high '
    + 'and low and across it, twice: where each leg\'s dearest frames were)',
  help: 'skills cast in turn as the player casts them, the biome\'s foes coming at the hero, and every frame timed '
    + 'as the game\'s performance report times it, by the browser\'s clock with the game drawn and waited out on '
    + 'the GPU: the frame, the update by stage, the render, the GPU by pass (where the browser times it), the '
    + 'draws, triangles and particles, standing before the first press and from each press on; a cast never made, '
    + 'a shader compiled as it\'s timed and a canary unseen are problems (a phone\'s: --screen 832x384@3.75 '
    + '--quality low@518400 --throttle 4; --class mage)',
  argument: 'skills',
  mayOmit: true,
  // (`check --every`'s command line: a walk round the village: its skills are the caller's)
  audit: ['--village'],
  options: {
    'gpu-worker': { kind: 'switch', help: 'draw WebGPU on the dedicated Bulwark worker' },
    biome: {
      kind: 'choice',
      choices: ['crypt', 'forest'],
      usage: 'crypt|forest',
      help: 'the biome (forest by default)',
    },
    coming: {
      kind: 'text',
      usage: 'foe',
      help:
        'with skills, --foes of this one kind closed in round the hero before they are cast (as the dev panel spawns ' +
        'them); in place of skills, of this one kind (mossback, husk...) risen in a block ahead and walking at ' +
        'the hero, every one in view, timed as they come (the hero unhurt)',
    },
    pictures: {
      kind: 'switch',
      help: 'with --coming, the crowd pictured before it walks: the whole screen and close-ups on its nearest and '
        + 'farthest rows, and one foe at the game\'s own zoom at four times its pixels',
    },
    film: {
      kind: 'number',
      usage: 'n',
      help: 'with --coming, n frames round the hero pictured one after another once the crowd has closed round him, '
        + 'at the game\'s own zoom (a flicker among the nearest foes, frame to frame)',
    },
    'one-foe': {
      kind: 'switch',
      help: 'with --pictures, the foe near the hero drawn whole and the nearest crowd copy, at the game\'s own '
        + 'zoom, each pictured and its body\'s colour read, and nothing timed: a look at each kind of foe in a '
        + 'crowd in seconds',
    },
    village: {
      kind: 'switch',
      help: 'in the lobby\'s village instead, no skills: the hero standing on its square, then walking (--at, '
        + '--facing where he stands)',
    },
    home: {
      kind: 'switch',
      help: 'with --village, the hero in his Homestead: standing, walking, '
        + 'the Wordwatch table set out, other finishes on',
    },
    tavern: {
      kind: 'switch',
      help: 'with --village, the hero in the Ember & Oak: standing and walking in its hall, and on its upper floor',
    },
    breakdown: {
      kind: 'switch',
      help: 'with --village, each phase\'s last frame on the GPU by its parts, as the engine times them within one '
        + 'frame (what a pass and each kind of draw takes, adding up to the frame)',
    },
    parts: {
      kind: 'switch',
      help: 'after the phases, the biggest draws timed on the GPU, each drawn and hidden in turns',
    },
    spin: {
      kind: 'switch',
      help: 'with --village, three full turns on the spot and, in third person, a turn walking forward',
    },
    fly: {
      kind: 'switch',
      help: 'with --village, the dev tool\'s free camera flown over it: round it high, round it low and '
        + 'across it, each a phase, with where its dearest frames were',
    },
    hour: {
      kind: 'number',
      usage: 'h',
      help: 'with --village or --lobby, the hour it\'s lit for (0 to 24: by night its lamps are lit)',
    },
    facing: { kind: 'number', usage: 'degrees', help: 'the way the hero faces and casts (0, +z, by default)' },
    at: SETUP_OPTIONS.at,
    view: SETUP_OPTIONS.view,
    gear: SETUP_OPTIONS.gear,
    tune: SETUP_OPTIONS.tune,
    foes: {
      kind: 'number',
      usage: 'n',
      help: 'how many of the biome\'s commonest foes come at him (10 by default; 0: none)',
    },
    wave: {
      kind: 'number',
      usage: 'n',
      help: 'wave n set off as the run sends it and let fill the arena before the casts, in place of --foes '
        + '(its own mix of foes, as many standing as it lets stand)',
    },
    apart: { kind: 'number', usage: 's', help: 'from one press to the next (1 s by default)' },
    after: { kind: 'number', usage: 's', help: 'from the last press to the end (4 s by default)' },
    quality: {
      kind: 'text',
      usage: 'level[@pixels]',
      help: 'the quality level (high, medium, low) and the most pixels the scene renders, as Auto settles on them '
        + '(low@518400: a phone\'s, Auto at its lowest; as the page has it by default), put to use before the '
        + 'set-up, the hero built at its detail',
    },
    throttle: { kind: 'number', usage: 'n', help: 'the CPU this many times slower (1 by default; 4: a phone\'s)' },
    particles: {
      kind: 'number',
      usage: 'n',
      help: 'every particle the game spawns spawned n times, each copy a little apart in its place, speed and '
        + 'size: the fight as dense as a game n times as rich in particles (100: the owner\'s target)',
    },
    partners: {
      kind: 'number',
      usage: 'k',
      help: 'k partners (1 to 63, the other classes first, then round the classes again) walking round the hero in '
        + 'rings, posed and drawn as a co-op game holds its others: the report\'s party of four, a room of eight, '
        + 'or of 64 (what a hero costs as their number grows)',
    },
    'partners-film': {
      kind: 'number',
      usage: 'frames',
      help: 'with --partners, that many frames in a row of them walking round the hero, before the phases, made '
        + 'into an mp4 at 60 a second (out/perf/film/partners.mp4)',
    },
    'partners-pictures': {
      kind: 'switch',
      help: 'with --partners, the whole screen pictured with them drawn whole, on the ladder of detail and by the '
        + 'engine\'s pool of clusters, each picture labelled with the triangles the frame drew and the heroes\' '
        + '(out/perf), all three at one moment; and fails a rung through a point its piece hides',
    },
    'pool-most': {
      kind: 'number',
      usage: 'MB',
      help: 'the engine\'s pool of clusters held to that many MB a buffer, as a smaller device\'s largest buffer '
        + 'holds it: past it the pool packs, then refuses a slot, drawn as any mesh (#1595; the census says how many)',
    },
    'detail-worker': {
      kind: 'switch',
      help: 'the heroes\' fewer triangles made by the game\'s worker before the phases, as a player\'s page makes '
        + 'them, and timed by the browser\'s clock (else made on the page at once, untimed)',
    },
    finest: {
      kind: 'switch',
      help: 'the grown heroes in the detail a player\'s page draws them in where they stand, near, middle or far (else '
        + 'the coarsest alone, as the lab\'s pages have them: a phone\'s, not High\'s)',
    },
    stalls: {
      kind: 'switch',
      help: 'Chrome\'s tasks of 25 ms and more listed by process and thread: what held a frame up when neither the '
        + 'page\'s work nor the GPU\'s time says so (the trace itself slows a frame a little)',
    },
    'partners-unseen': {
      kind: 'switch',
      help: 'with --partners, each copy kept and moved but neither posed nor drawn, as a partner away in a run is: '
        + 'the floor a cheaper way of drawing them is measured against',
    },
    'partners-class': {
      kind: 'text',
      usage: 'class',
      help: 'with --partners, every partner of this class (ranger: the dearest pose, a room of 8\'s profile)',
    },
    crowd: {
      kind: 'number',
      usage: 'k',
      help: 'with --wave, each of the wave\'s foes k times, k times as many let stand at once: the fight as '
        + 'crowded as a game k times as rich in foes (10, 100: the owner\'s targets)',
    },
    swarm: {
      kind: 'choice', choices: ['hybrid', 'ecs'], usage: 'hybrid|ecs',
      help: 'opt into experimental swarm AI, rendering and Bulwark physics on this side of a wave comparison',
    },
    budget: {
      kind: 'number',
      usage: 'share',
      help: 'the engine\'s fill budget for the particles, times the scene\'s pixels (0: none): past it a share of '
        + 'them is drawn, each brighter by the light of those let go',
    },
    device: {
      kind: 'choice',
      choices: Object.keys(DEVICES),
      usage: Object.keys(DEVICES).join('|'),
      help: 'played as a device players reported a slow game on (lab/node/devices.mjs): its screen, CPU and '
        + 'quality, and its GPU played by this one drawing its screen at more pixels; each phase says the frame '
        + 'and frames a second it would have there',
    },
    threads: { kind: 'switch', help: 'with --village, Chrome main-thread CPU by phase, excluding waits' },
    frames: { kind: 'switch', help: 'list every frame: its time, the page\'s work by stage, what it drew' },
    webgl2: { kind: 'switch', help: 'measure the WebGL2 renderer, including first-hit preparation in the yard' },
    lobby: {
      kind: 'switch',
      help: 'cast in the training yard, facing the middle dummy by default (--at and --facing to change the shot)',
    },
    'require-hit': {
      kind: 'switch',
      help: 'with --lobby, fail if no dummy was struck during the timed casts, or if a cast made what the lobby '
        + 'readies ahead (a number\'s digits)',
    },
    canary: {
      kind: 'switch',
      help: 'plant costs the measure must see: the hero\'s update 2 ms slower, the scene drawn twice',
    },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.lobby && options.village) throw labError('perf --lobby: without --village');
    if (options['require-hit'] && (!options.lobby || options.parts)) {
      throw labError('perf --require-hit: use --lobby with timed casts');
    }
    if (options.foes !== undefined && !(options.foes >= 0)) throw labError('perf --foes: 0 or more');
    if (options.wave !== undefined && !(options.wave >= 1)) throw labError('perf --wave: 1 or more');
    if (options.wave !== undefined && (options.village || options.lobby)) throw labError('perf --wave: in a run');
    if (options.apart !== undefined && !(options.apart > 0)) throw labError('perf --apart: more than 0 s');
    if (options.after !== undefined && !(options.after > 0)) throw labError('perf --after: more than 0 s');
    if (options.throttle !== undefined && !(options.throttle >= 1)) throw labError('perf --throttle: 1 or more');
    if (options.particles !== undefined && !(options.particles >= 1)) throw labError('perf --particles: 1 or more');
    if (options.budget !== undefined && !(options.budget >= 0)) throw labError('perf --budget: 0 or more');
    if (options.crowd !== undefined && !(options.crowd >= 1)) throw labError('perf --crowd: 1 or more');
    if (options.partners !== undefined && !(options.partners >= 1 && options.partners <= 63)) {
      throw labError('perf --partners: 1 to 63');
    }
    if (options['partners-film'] !== undefined && options.partners === undefined) {
      throw labError('perf --partners-film: with --partners');
    }
    if (options['partners-class'] !== undefined && options.partners === undefined) {
      throw labError('perf --partners-class: with --partners');
    }
    if (options.crowd !== undefined && options.wave === undefined) throw labError('perf --crowd: with --wave');
    if (options.quality !== undefined) qualityOf(options.quality);
    if (options.swarm && options.wave === undefined) throw labError('perf --swarm: with --wave');
    if (options.device) playAsDevice(options);
    if (options.coming && (options.village || options.lobby || options.wave !== undefined)) {
      throw labError('perf --coming: in a run, without --wave');
    }
    if (options['one-foe'] && !options.pictures) throw labError('perf --one-foe: with --pictures');
    const castless = options.village || options.coming;
    if (!castless && options._.length === 0) throw labError('perf needs its skills (or --village, --coming)');
    if (options.threads && (!options.village || options.parts || options.profile)) {
      throw labError('perf --threads needs --village without --parts or --profile');
    }
    if (options.spin && !options.village) throw labError('perf --spin: with --village');
    if (options.fly && !options.village) throw labError('perf --fly: with --village');
    if (options.home && !options.village) throw labError('perf --home: with --village');
    if (options.tavern && !options.village) throw labError('perf --tavern: with --village');
    if (options.fly && options.spin) throw labError('perf --fly: without --spin');
  },
  async each(side, options) {
    const device = options.device ? DEVICES[options.device] : undefined;
    const tune = fixtureFrom(options).tune;
    const command = {
      device: device && {
        name: options.device,
        what: device.what,
        gpu: device.gpu,
        drawn: device.drawn,
        readTimes: readTimes(device),
        screen: device.screen,
        pageWork: device.pageWork,
      },
      casts: options._[0]?.split(',') ?? [],
      biome: options.biome ?? 'forest',
      view: options.view ?? 'top',
      facing: options.facing ?? 0,
      at: options.at,
      gear: options.gear,
      tune,
      foes: options.foes === undefined ? 10 : Math.round(options.foes),
      wave: options.wave === undefined ? undefined : Math.round(options.wave),
      apart: options.apart ?? 1,
      after: options.after ?? 4,
      quality: options.quality === undefined ? undefined : qualityOf(options.quality),
      throttle: options.throttle ?? 1,
      particles: options.particles === undefined ? 1 : Math.round(options.particles),
      budget: options.budget,
      crowd: options.crowd === undefined ? 1 : Math.round(options.crowd),
      partners: options.partners === undefined ? 0 : Math.round(options.partners),
      partnersClass: options['partners-class'], partnersUnseen: options['partners-unseen'],
      detailWorker: Boolean(options['detail-worker']),
      finest: Boolean(options.finest),
      partnersFilm: options['partners-film'] === undefined ? undefined : Math.round(options['partners-film']),
      partnersPictures: Boolean(options['partners-pictures']),
      poolMost: options['pool-most'] === undefined ? undefined : options['pool-most'] * 1e6,
      frames: Boolean(options.frames),
      threads: Boolean(options.threads),
      lobby: Boolean(options.lobby),
      requireHit: Boolean(options['require-hit']),
      coming: options.coming,
      pictures: Boolean(options.pictures),
      oneFoe: Boolean(options['one-foe']),
      film: options.film === undefined ? undefined : Math.round(options.film),
      canary: Boolean(options.canary),
      village: Boolean(options.village),
      home: Boolean(options.home),
      tavern: Boolean(options.tavern),
      parts: Boolean(options.parts),
      breakdown: Boolean(options.breakdown),
      hour: options.hour,
      spin: Boolean(options.spin),
      fly: Boolean(options.fly),
    };
    if (options.stalls) return stallTrace(side.page, () => side.command('perf', command));
    const result = await frameThreads(side, command.threads, () => side.command('perf', command), true,
      { phases: true, slices: command.frames, 'gpu-worker': options['gpu-worker'] });
    if (device && options.village) {
      const session = await side.page.context().newCDPSession(side.page);
      try {
        await session.send('HeapProfiler.collectGarbage');
        const { usedSize, backingStorageSize } = await session.send('Runtime.getHeapUsage');
        const mib = n => (n / 1048576).toFixed(1);
        result.text += `\nAfter GC: JS heap ${mib(usedSize)} MiB, backing storage ${mib(backingStorageSize)} MiB`;
      } finally { await session.detach(); }
    }
    return result;
  },
  // (`--coming --pictures`: each side's pictures of the crowd, a sheet each, in tools/lab/out/perf)
  // (`--partners-film`: each side's frames made into an mp4 in tools/lab/out/perf/film instead)
  finish(results, options, session) {
    if (options['partners-film'] !== undefined) return filmText(results, session.outFor('perf'));
    return textWithSheetEach(results, session.outFor('perf'), session.browser);
  },
  textOf: asText,
  pictures: picturePairs,
  problemsOf: problemsIn,
};
