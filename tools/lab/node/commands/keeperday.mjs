// `npm run lab -- keeperday`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).
import { tunesFrom } from '../commandKit.mjs';
import { SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab keeperday`, run by the command line itself: his day stepped in Node, no page, no server. */
export default {
  summary:
    "the tavern's keeper through a part of his day in Node (no browser), read every frame by `lab tavern`'s own " +
    'watch: his arms, his body, his walk and his turns, and his clothes as drawn against the furniture ' +
    'as drawn (`--parts tasks,quiet,clear,serve,shelf,alldirty,calledback,' +
    'chesscloth,brokenoff,brokenoffmore,reaches,tables,tablesmore,' +
    'inway,ways,talks,fastscreen,hops,round,turnback,alewaits,' +
    'sweepoff,takes,starts,offcask,seen,slides,awry,drawn`, 5 to 70 s each, all by default; ' +
    '`--trace` what he does as he goes, `--canary` the faults of his turn ' +
    "back, his sweep and his way round the bar planted). Confirm with `lab tavern`: his hands' skin, his rag " +
    "and his looks are read there alone",
  help: "the tavern's keeper through a part of his day, read every frame, without a browser",
  options: {
    parts: {
      kind: 'list',
      usage: 'a,b',
      choices: [
        'tasks',
        'quiet',
        'clear',
        'serve',
        'shelf',
        'alldirty',
        'calledback',
        'chesscloth',
        'brokenoff',
        'brokenoffmore',
        'reaches',
        'tables',
        'tablesmore',
        'inway',
        'ways',
        'talks',
        'fastscreen',
        'hops',
        'round',
        'turnback',
        'alewaits',
        'sweepoff',
        'takes',
        'starts',
        'offcask',
        'seen',
        'slides',
        'awry',
        'drawn',
      ],
      help:
        'his tasks each to its work, his quiet tasks whole, six mugs cleared, four ales served, an ale in the ' +
        'mug from each place on the shelf and one with every mug dirty, mugs left on every ' +
        'table (in two halves) and ales at each end of the bar, a hero in his way and his work broken off, his ' +
        'ways planned, him talked to 30 times about his work, him called from the bar to a game of chess at 144 ' +
        'to 500 frames a second, ' +
        'short walks and pivots and twenty walks turned off at their end, his longest way round the bar, called ' +
        'back as he walks, his cloth as he is called to a game of chess at six moments and sent home, each task ' +
        'broken off all ' +
        "through it (in two halves), how long an ale asked for in the middle of his work takes, called off his " +
        "sweep at six moments, a seated hero's mug taken up 56 times, the bar wiped and " +
        "the poker fetched from eight other tasks, him called off the bar's cask to each other task, him walked " +
        "in on 60 times, an ale slid to seven places, and what goes awry in a party (late " +
        'frames, him drawn again after a hitch, no mug left, a tool in his hand as he is put back, his tools ' +
        'used unseen) (all by default)',
    },
    tasks: {
      kind: 'list',
      usage: 'a,b',
      help: 'the parts `tasks`, `brokenoff` and `offcask` with these alone (sweep, stoke, wipeBar, bottles...), ' +
        'some 20 s: while tuning one',
    },
    tune: SETUP_OPTIONS.tune,
    jobs: {
      kind: 'number',
      usage: 'n',
      help: 'so many parts at once, each in a process of its own (1 by default): the whole day in some two ' +
        'minutes on a lent PC',
    },
    tries: {
      kind: 'text',
      usage: '"name.field=v;name.other=v | name.field=w"',
      help: 'the same parts once for each set of tunable values between the bars, over `--tune`, `--jobs` at once',
    },
    trace: { kind: 'switch', help: 'say each step of his as he comes to it, and where he is' },
    trail: {
      kind: 'choice',
      choices: ['left', 'right', 'feet'],
      usage: 'left|right|feet',
      help: 'that hand frame by frame round the first time in each step it goes into the bar or the back ' +
        'counter, or against his chest; or his feet up to where they stand too near each other or a planted one slides',
    },
    canary: {
      kind: 'switch',
      help: "plant the faults of his tasks, his turn back, his sweep, his way round, his hands called back, an " +
        "ale kept waiting for his work, the hero's wrist at his mug, his towel at the cask and his arm turned " +
        "off it, him read nearer the counter than he is: each must be caught",
    },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { DAY_PARTS, keeperDay } = await import('../../headless/keeperDay.mjs');
    const parts = options.parts ?? (options.tasks ? ['tasks'] : DAY_PARTS);
    if (options.tries) {
      const { sideBySide } = await import('../../headless/sideBySide.mjs');
      const same = ['--parts', parts.join(','), ...(options.tasks ? ['--tasks', options.tasks.join(',')] : [])];
      const sets = options.tries.split('|').map((set) => [options.tune, set.trim()].filter(Boolean).join(';'));
      const runs = sets.map((set) => ['keeperday', ...same, ...(options.canary ? ['--canary'] : []), '--tune', set]);
      return await sideBySide(runs, options.jobs ?? 1) ? 1 : 0;
    }
    if (options.jobs > 1 && parts.length > 1) {
      const { sideBySide } = await import('../../headless/sideBySide.mjs');
      const more = [...(options.canary ? ['--canary'] : []), ...(options.tune ? ['--tune', options.tune] : [])];
      return await sideBySide(parts.map((part) => ['keeperday', '--parts', part, ...more]), options.jobs) ? 1 : 0;
    }
    const problems = await keeperDay({
      parts,
      tasks: options.tasks,
      tunes: tunesFrom(options.tune ?? ''),
      canary: Boolean(options.canary),
      trace: Boolean(options.trace),
      trail: options.trail ?? null,
    });
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
