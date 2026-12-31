// `npm run lab -- aifights`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).
import { rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { labError } from '../errors.mjs';
import { OUT } from '../paths.mjs';

const HEROES = ['ranger', 'mage', 'warrior'];
/** the levels, as src/data/aiHeroes.ts names them (`AI_LEVEL_ORDER`) */
const LEVELS = ['easy', 'medium', 'hard', 'expert'];
/** the deals of eight rounds a level plays: one deal's order can be a coin's toss between two levels near each other */
const DEALS = 3;
/** the most worker threads: each holds a game of its own, and this PC is shared */
const WORKERS = 8;
/** the bouts a hero at a level has with each boss */
const BOUTS = 4;

/** A setting of every level by its name, or one of a group's by both (`dodge.ahead`); undefined: there is none. */
function partOf(shared, name) {
  const [group, part] = name.split('.');
  return part ? shared[group]?.[part] : shared[group];
}

/** Settings as given, `miss=0.1,keeps=12,dodge.ahead=2`: a level's own, and those every level shares (`AI_HERO`). */
function settingsOf(given, fights) {
  const pairs = (given ?? '').split(',').filter(Boolean).map((pair) => pair.split('='));
  const wrong = pairs.find(([name, value]) => !name || value === undefined);
  if (wrong) throw labError(`aifights: a setting is name=value, not "${wrong.join('=')}"`);
  const known = (name) => name in fights.AI_LEVELS.easy || partOf(fights.AI_HERO, name) !== undefined;
  const unknown = pairs.find(([name]) => !known(name));
  if (unknown) throw labError(`aifights: no level has a setting named ${unknown[0]}, nor AI_HERO`);
  const brain = {};
  const shared = {};
  for (const [name, value] of pairs) {
    const [group, part] = name.split('.');
    if (name in fights.AI_LEVELS.easy) brain[name] = JSON.parse(value);
    else if (!part) shared[name] = JSON.parse(value);
    else shared[group] = { ...fights.AI_HERO[group], ...shared[group], [part]: JSON.parse(value) };
  }
  return { brain, shared };
}

/** The brains played: a level's own each, or with --parts the two levels' and each setting between them. */
function brainsOf(options, fights) {
  const levels = options.levels ?? LEVELS;
  const { brain: set, shared } = settingsOf(options.set, fights);
  if (options.try) {
    const tried = ['', ...options.try.split('|')].map((given) => ({ given, ...settingsOf(given, fights) }));
    return levels.flatMap((level) => tried.map(({ given, ...change }) => ({
      name: `${level} ${given || 'as it is'}`,
      level,
      brain: { ...set, ...change.brain },
      shared: { ...shared, ...change.shared },
      first: `${level} as it is`,
    })));
  }
  if (!options.parts) {
    const brain = { ...(options.canary ? fights.AI_LEVELS.medium : {}), ...set };
    return levels.map((level) => ({ name: level, level, brain, shared }));
  }
  const level = options.parts;
  const lower = fights.AI_LEVELS[LEVELS[LEVELS.indexOf(level) - 1]];
  const higher = { ...fights.AI_LEVELS[level], ...set };
  const [from, to] = options.without ? [higher, lower] : [lower, higher];
  const parts = fights.partsBetween(lower, higher).filter((key) => options.settings?.includes(key) ?? true);
  return [
    { name: from.label, level, brain: from, shared },
    ...parts.map((key) => ({
      name: `${from.label}, its ${key} ${to[key]}`,
      level,
      brain: { ...from, [key]: to[key] },
      shared,
    })),
    { name: to.label, level, brain: to, shared },
  ].map((brain) => ({ ...brain, first: from.label }));
}

/** The heroes' brains ranked: a line a level and hero, how the levels rank, and how near the heroes are. */
function levelsRead(heroes, brains, played, detail, fights) {
  const lines = [];
  const problems = [];
  const trades = new Map(brains.map(({ level }) => [level, new Map()]));
  for (const hero of heroes) {
    const rounds = new Map(brains.map(({ name, level }) => [level, played.get(`${hero} ${name}`)]));
    const whole = [...rounds.values()].map(fights.together);
    const rank = fights.rankOf(rounds);
    lines.push(`${hero}`);
    for (const fought of whole) {
      const each = Math.round(fights.tradeOf(fought) / rounds.get(fought.level).length);
      trades.get(fought.level).set(hero, each);
      lines.push(detail ? `  ${fights.lineOf(fought)}` : `  ${fought.level}: ${each} a round `
        + `(dealt ${Math.round(fought.dealt)}, lost ${Math.round(fought.hurt)}, felled ${fought.felled})`);
    }
    lines.push(...rank.lines.map((line) => `  ${line}`));
    problems.push(...[...rank.problems, ...fights.problemsOf(whole)].map((problem) => `${hero}: ${problem}`));
  }
  if (heroes.length > 1) {
    const even = fights.evenOf(trades);
    lines.push(...even.lines);
    problems.push(...even.problems);
  }
  return { lines, problems };
}

/** What each change is worth to each hero, against the brain it was made to (`first`). */
function partsRead(heroes, brains, played, fights) {
  const lines = [];
  for (const hero of heroes) {
    const tradesOf = (name) => played.get(`${hero} ${name}`).map(fights.tradeOf);
    lines.push(hero);
    for (const brain of brains) {
      const trades = tradesOf(brain.name);
      const each = Math.round(trades.reduce((sum, trade) => sum + trade, 0) / trades.length);
      lines.push(`  ${brain.name}: ${each}, ${fights.gainSaid(fights.gainOf(tradesOf(brain.first), trades))}`);
    }
  }
  return { lines, problems: [] };
}

/** `--mortal`: each level's stands by its own brain beside one who fights to the death (the canary: both do). */
async function playMortal(options, fights, file, workers) {
  const heroes = options.classes ?? HEROES;
  const levels = options.levels ?? LEVELS;
  const { brain: set, shared } = settingsOf(options.set, fights);
  const own = options.canary ? fights.TO_THE_DEATH : set;
  const kinds = heroes.flatMap((hero) => levels.flatMap((level) =>
    [own, fights.TO_THE_DEATH].map((brain) => ({ hero, level, brain }))));
  const deals = dealsOf(options, 1);
  const jobs = kinds.flatMap((kind) =>
    deals.map((deal) => ({
      ...kind, deal, shared, mortal: true, foes: options.foes, rounds: options.rounds,
    })));
  const { playShared } = await import('../../headless/aiFightsShared.mjs');
  const results = await playShared(file, jobs, workers);
  const stands = kinds.map((_, index) => results.slice(index * deals.length, (index + 1) * deals.length).flat());
  const read = heroes.map((hero, at) => fights.standsRead(hero, levels.map((level, index) => {
    const first = (at * levels.length + index) * 2;
    return { level, own: stands[first], other: stands[first + 1] };
  })));
  return { lines: read.flatMap(({ lines }) => lines), problems: read.flatMap(({ problems }) => problems) };
}

/** `--cover`: each hero at each level against a foe held behind a prop, in both battlegrounds. */
async function playCover(options, fights, file, workers) {
  const heroes = options.classes ?? HEROES;
  const levels = options.levels ?? LEVELS;
  const { brain, shared } = settingsOf(options.set, fights);
  const kinds = heroes.flatMap((hero) => ['crypt', 'forest'].flatMap((cover) =>
    levels.map((level) => ({ hero, cover, level }))));
  const deals = dealsOf(options, 1);
  const jobs = kinds.flatMap((kind) => deals.map((deal) => ({
    ...kind, deal, brain, shared: options.canary ? { ...shared, coverSeen: false } : shared, rounds: options.rounds,
  })));
  const { playShared } = await import('../../headless/aiFightsShared.mjs');
  const results = await playShared(file, jobs, workers);
  const read = kinds.map(({ hero, cover, level }, index) => fights.coveredRead(
    `${hero} ${level}, ${cover}`,
    results.slice(index * deals.length, (index + 1) * deals.length).flat(),
    Boolean(options.detail),
  ));
  return { lines: read.map(({ line }) => line), problems: read.flatMap(({ problems }) => problems) };
}

/** `--bosses`: each hero at each level alone against each boss, a line each: read, never judged. */
async function playBosses(options, fights, file, workers) {
  const heroes = options.classes ?? HEROES;
  const levels = options.levels ?? LEVELS;
  const { brain, shared } = settingsOf(options.set, fights);
  const against = options.against?.map((name) => name.toLowerCase());
  const waves = fights.bossWaves().filter(({ name }) => against?.includes(name.toLowerCase()) ?? true);
  if (!waves.length) throw labError(`aifights: no boss is named ${options.against.join(' or ')}`);
  const kinds = waves.flatMap(({ name, biome, wave }) => heroes.flatMap((hero) => levels.map((level) =>
    ({ name, hero, level, brain, shared, boss: { biome, wave }, rounds: options.rounds ?? BOUTS }))));
  const deals = dealsOf(options, 1);
  const jobs = kinds.flatMap((kind) => deals.map((deal) => ({ ...kind, deal })));
  const { playShared } = await import('../../headless/aiFightsShared.mjs');
  const results = await playShared(file, jobs, workers);
  return kinds.map(({ name, boss, hero, level }, index) => {
    const bouts = results.slice(index * deals.length, (index + 1) * deals.length).flat();
    return `${name} (wave ${boss.wave}), ${hero} ${level}: ${fights.boutsSaid(bouts)}`
      + (options.detail ? `\n    ${fights.boutsDetailed(bouts)}` : '');
  });
}

/** The deals played: `--deals` of them (`usual` by default) from `--deal` on. */
const dealsOf = (options, usual) =>
  Array.from({ length: options.deals ?? usual }, (_, index) => (options.deal ?? 0) + index);

/** `play` given the fights built for Node in a folder of this run's own, taken away as it ends. */
async function withFightsBuilt(play) {
  // (imported as it runs: the command line reads every command's module on each run)
  const { buildAiFights } = await import('../../headless/aiFightsBuild.mjs');
  const folder = join(OUT, 'aifights', String(process.pid));
  try {
    return await play(await buildAiFights(folder));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** The exit code of a run with `problems`, said; with --canary one of them
 * must say `sign`, or `missed` is what passed. */
function judged({ canary }, problems, sign, missed) {
  if (!canary) {
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  }
  const caught = problems.find((problem) => problem.includes(sign));
  console.log(caught ? `canary caught: ${caught}` : `FAILED: canary: ${missed}`);
  return caught ? 0 : 1;
}

/** `lab aifights`, run by the command line itself: the fights built for Node, no browser, no lab server. */
export default {
  summary: '`aiheroes` without a browser: every AI hero at every level against the same rings of foes, in Node on '
    + 'the Patch server\'s fight, some 300 rounds in under a minute; fails where a level doesn\'t beat the one under '
    + 'it, or a hero trades under a third of the strongest\'s at his level (in full: commands/aifights.md)',
  help: 'the AI heroes\' levels ranked in Node, and the heroes held near each other at each level',
  options: {
    classes: { kind: 'list', usage: 'a,b', choices: HEROES, help: 'the heroes played (all three by default)' },
    levels: { kind: 'list', usage: 'a,b', choices: LEVELS, help: 'the levels played (every one by default)' },
    deals: { kind: 'number', usage: 'n', help: `the deals of eight rounds each level plays (${DEALS} by default)` },
    deal: { kind: 'number', usage: 'n', help: 'the first deal (0 by default): others hold what was tuned on these' },
    rounds: { kind: 'number', usage: 'n', help: 'each deal\'s first rounds alone (all eight by default)' },
    foes: {
      kind: 'list',
      usage: 'husk,witch,brute',
      help: 'the ring\'s foes in turn (husks and voidlings by default, who shoot and slam at no one)',
    },
    set: {
      kind: 'text',
      usage: 'miss=0.1,picks=false',
      help: 'settings changed for every brain played (a level\'s, or `AI_HERO`\'s, a group\'s as `dodge.ahead=2`)',
    },
    try: {
      kind: 'text',
      usage: 'miss=0.1|keeps=12,tooNear=6',
      help: 'each of these changes against the levels as they are, side by side: a line each, its gain a round',
    },
    parts: {
      kind: 'choice',
      choices: LEVELS.slice(1),
      usage: 'medium|hard|expert',
      help: 'what each of a level\'s settings is worth: the level under it given them one at a time',
    },
    without: { kind: 'switch', help: 'with --parts: the level itself, one setting at a time put back to the lower\'s' },
    settings: { kind: 'list', usage: 'skills,picks', help: 'with --parts: these settings alone' },
    detail: {
      kind: 'switch',
      help: 'what each hero cast, struck and did at each level (with --bosses: dealt and lost, by what)',
    },
    bosses: { kind: 'switch', help: 'each hero alone against each boss at its first wave: does he fell it?' },
    cover: { kind: 'switch', help: 'a foe held behind a prop: does he find a clear shot, or shoot the prop?' },
    against: { kind: 'list', usage: 'colossus,stag', help: 'with --bosses: these bosses alone, by their short names' },
    mortal: {
      kind: 'switch',
      help: 'his Health really lost: each level beside one who fights to the death (does he get away, drink, live?)',
    },
    workers: { kind: 'number', usage: 'n', help: `the threads the rounds are shared among (${WORKERS} at most)` },
    canary: {
      kind: 'switch',
      help: 'one brain at every level (with --mortal, one that never minds his Health): must be caught',
    },
  },
  run: (options) => withFightsBuilt(async (file) => {
    const began = performance.now();
    const { playShared } = await import('../../headless/aiFightsShared.mjs');
    const fights = await import(pathToFileURL(file).href);
    const workers = options.workers ?? Math.min(WORKERS, Math.ceil(availableParallelism() / 2));
    if (options.bosses) {
      console.log((await playBosses(options, fights, file, workers)).join('\n'));
      console.log(`(${((performance.now() - began) / 1000).toFixed(1)} s)`);
      return 0;
    }
    if (options.cover) {
      const { lines, problems } = await playCover(options, fights, file, workers);
      console.log(lines.join('\n'));
      console.log(`(${((performance.now() - began) / 1000).toFixed(1)} s)`);
      return judged(options, problems, 'shoots into cover', 'a hero who shoots into cover passed');
    }
    if (options.mortal) {
      const { lines, problems } = await playMortal(options, fights, file, workers);
      console.log(lines.join('\n'));
      console.log(`(${((performance.now() - began) / 1000).toFixed(1)} s)`);
      return judged(options, problems, 'fights to the death', 'a hero who fights to the death passed');
    }
    const heroes = options.classes ?? HEROES;
    const brains = brainsOf(options, fights);
    const deals = dealsOf(options, DEALS);
    const jobs = heroes.flatMap((hero) => brains.flatMap(({ name, level, brain, shared }) =>
      deals.map((deal) => ({
        key: `${hero} ${name}`, hero, level, brain, deal, shared, foes: options.foes, rounds: options.rounds,
      }))));
    const results = await playShared(file, jobs, workers);
    const played = new Map();
    for (const [index, { key }] of jobs.entries()) played.set(key, [...played.get(key) ?? [], ...results[index]]);
    const { lines, problems } = options.parts || options.try ? partsRead(heroes, brains, played, fights)
      : levelsRead(heroes, brains, played, Boolean(options.detail), fights);
    console.log(lines.join('\n'));
    console.log(`(${((performance.now() - began) / 1000).toFixed(1)} s)`);
    return judged(options, problems, 'out of order', 'the levels ranked with one brain');
  }),
};
