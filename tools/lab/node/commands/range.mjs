// `npm run lab -- range`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { relative } from 'node:path';
import { REPO } from '../paths.mjs';
import { fixtureFrom, picturePairs, asText, problemsIn, writeMoments } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the scenarios `--film` films where none is named, and the frames a second of its clips (`page/rangeFilm.ts`) */
const FILMED = ['run', 'reverse'];
const FILM_RATE = 30;

/**
 * Each side's text under its name, and a sheet of each side's moments, written in `dir`: `sheet.png` for this tree's,
 * `main-sheet.png` for the other side's (a turn's `filePrefix` first). The ranger's range, two sides of 1329 x 8446 px
 * side by side in one sheet, was a page too big for the browser, which closed, and its A/B never ran to the end.
 */
async function textWithSheetPerSide(results, dir, browser) {
  const text = results.map(([side, result]) => `${side.name}\n${asText(result)}`).join('\n\n');
  const images = [];
  for (const [side, result] of results) {
    const written = await writeMoments([[side, result]], dir, browser, `${side.filePrefix}sheet.png`);
    images.push(...written.map((image) => relative(REPO, image)));
  }
  return images.length ? `${text}\n\npictures: ${images.join(', ')}` : text;
}

/** Whether a side's pictures are a film's frames, each named by its number. */
const isFilm = (result) => (result?.moments ?? []).some((moment) => /_(left|front)-\d+$/.test(moment.label));

/** `lab range`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every joint against a body\'s ranges frame by frame, standing, walking, attacking and turning: each angle '
    + 'past its range and where, the frame\'s time, the weapon through his body, the arms at their stops (in full in '
    + '`commands/range.md`)',
  help: 'every joint of the hero against a body\'s ranges, frame by frame: standing, walking each way, attacking, '
    + 'and walks that change direction while he attacks or runs',
  options: {
    scenarios: {
      kind: 'list',
      usage: 'a,b',
      choices: ['stand', 'walk', 'shoot', 'reverse', 'taps', 'run', 'stagger', 'cast'],
      help: 'the scenarios (all by default): stand, walk, shoot, reverse, taps, run, stagger (stunned 0.7 s as a '
        + 'charge into a crowd leaves him, his keys held), cast (with --skill)',
    },
    skill: { kind: 'text', usage: 'name', help: 'the cast scenario\'s skill: its key, its behaviour or its name' },
    foe: { kind: 'text', usage: 'kind', help: 'a foe of this kind stood ahead of him for the cast scenario (dummy)' },
    ahead: { kind: 'number', usage: 'm', help: 'with --foe, how far ahead it stands (1.8 by default)' },
    biome: {
      kind: 'choice',
      choices: ['crypt', 'forest'],
      usage: 'crypt|forest',
      help: 'the biome he stands in (the lobby\'s by default): with --at, by its wall',
    },
    at: SETUP_OPTIONS.at,
    facing: SETUP_OPTIONS.facing,
    gear: SETUP_OPTIONS.gear,
    weapon: { ...SETUP_OPTIONS.weapon, usage: 'base[,base...]',
      help: 'with --gear, check one or more weapon bases on the same page (Staff,Spire)' },
    tune: SETUP_OPTIONS.tune,
    canary: {
      kind: 'switch',
      help: 'plant faults the measure must catch: the head turned past the neck\'s range, the fist bent on its '
        + 'forearm',
    },
    frames: { kind: 'switch', help: 'list every frame with a joint past its range' },
    trace: {
      kind: 'switch',
      help: 'list every frame of the leg IK, as gait --trace does, with the joints past their ranges',
    },
    span: { kind: 'pair', usage: 'from,to', help: 'with --trace, only the frames from the first to the second' },
    film: {
      kind: 'switch',
      help: 'film the walks from his side and his front at the game\'s speed instead, nothing measured (run and '
        + 'reverse by default, out/range/film/<scenario>_<view>.mp4)',
    },
    ...COMMON_OPTIONS,
  },
  keepsPage: true,
  async each(side, options) {
    const command = {
      scenarios: options.film ? options.scenarios ?? FILMED : options.scenarios,
      film: Boolean(options.film),
      canary: Boolean(options.canary),
      frames: Boolean(options.frames),
      trace: Boolean(options.trace),
      span: options.span,
      skill: options.skill,
      foe: options.foe,
      foeAt: options.ahead,
      biome: options.biome,
      at: options.at,
      facing: options.facing,
      gear: options.gear,
      weapon: options.weapon,
      tune: fixtureFrom(options).tune,
    };
    if (!options.weapon?.includes(',')) return side.command('range', command);
    // Reuse the boot. Each scenario sets up the hero afresh, including the weapon in hand.
    const lines = [], moments = [], problems = [];
    for (const base of options.weapon.split(',')) {
      const weapon = base.trim();
      const report = await side.command('range', { ...command, weapon });
      lines.push(weapon, report.text);
      for (const moment of report.moments) moments.push({ ...moment, label: `${weapon} / ${moment.label}` });
      for (const problem of report.problems) problems.push(`${weapon} / ${problem}`);
    }
    return { text: lines.join('\n'), moments, problems };
  },
  finish(results, options, session) {
    if (options.film) return filmWritten(results, session.outFor('range'), FILM_RATE);
    return textWithSheetPerSide(results, session.outFor('range'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  // (an A/B's clips are watched, not compared frame by frame: some 300 pictures)
  pictures: (before, after) => (isFilm(after) ? [] : picturePairs(before, after)),
};
