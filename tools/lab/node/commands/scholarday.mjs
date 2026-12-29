// `npm run lab -- scholarday`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).
import { tunesFrom } from '../commandKit.mjs';
import { SETUP_OPTIONS } from '../optionKit.mjs';

const DEFAULT_ROUNDS = ['browse', 'keep', 'restock', 'tidy', 'globe', 'uneven', 'loop'];
/** `grips` and `spots` take minutes, so each is run only when asked for */
const ROUND_NAMES = [...DEFAULT_ROUNDS, 'grips', 'spots'];

/** `lab scholarday`, run by the command line itself: his rounds stepped in Node, no page, no server. */
export default {
  summary: 'Brother Hollis\'s rounds in Node (no browser), each followed every frame by `lab scholar`\'s own '
    + 'measure: no joint and no speed of his jumping as he sits, rises, turns and walks, his hands, his book and his '
    + 'chair where they should be, his left hand not in the book it bears nor either arm flung, his shoes neither in '
    + 'the floor nor dragged along it, his boots under his coat, '
    + 'its hem and the cord along it hanging as cloth '
    + '(`--rounds browse,keep,restock,tidy,globe,uneven,loop`, some seconds each, all by default; `grips` a '
      + 'book taken at '
    + 'every shelf, minutes, shared out among `--jobs`, `spots` a browse from every shelf, a minute and a '
      + 'half; `--trail` his legs frame by frame round each jump, '
    + '`--canary` what holds each of these '
    + 'taken away). Confirm with `lab scholar`: his looks, his talk and a hero in his way are read there alone',
  help: 'the library\'s scholar through his rounds, read every frame, without a browser',
  options: {
    rounds: { kind: 'list', usage: 'a,b', choices: ROUND_NAMES, help: 'these rounds alone' },
    legs: {
      kind: 'switch',
      help: 'his joints, his hips and his feet alone, the worst of each beat, and what a frame of his takes: '
        + 'a try in a few seconds (it judges nothing)',
    },
    canary: {
      kind: 'switch',
      help: 'take away what eases his legs, steps his feet and lays his hands: each fault must be found',
    },
    trail: { kind: 'switch', help: 'his legs frame by frame round each jump of a knee or a hip' },
    tune: SETUP_OPTIONS.tune,
    jobs: { kind: 'number', usage: 'n', help: 'so many rounds at once, each in a process of its own (1 by default)' },
    day: { kind: 'number', usage: 'n', help: 'his day n: other books, other cases (0 by default)' },
    days: {
      kind: 'number',
      usage: 'n',
      help: 'his first n days, each in a process of its own (`--jobs` so many at once): what one day\'s picks hide',
    },
    share: {
      kind: 'text',
      usage: 'k/n',
      help: 'with `--rounds grips`, the k-th of n shares of the spots, openings and rows alone (`--jobs n` '
        + 'runs all n side by side)',
    },
    tries: {
      kind: 'text',
      usage: '"name.field=v;name.other=v | name.field=w"',
      help: 'the same rounds once for each set of tunable values between the bars, over `--tune`, in the one room one '
        + 'after another, or with `--jobs` so many at once in rooms of their own (what is read as he is built)',
    },
  },
  async run(options) {
    // (the canary plays its rounds once for each set of faults: one round holds them all)
    const names = options.rounds ?? (options.canary ? ['browse'] : DEFAULT_ROUNDS);
    const tuned = options.tune ? ['--tune', options.tune] : [];
    const trail = ['trail', 'legs', 'canary'].filter((name) => options[name]).map((name) => `--${name}`);
    if (options.days) {
      const { sideBySide } = await import('../../headless/sideBySide.mjs');
      const days = Array.from({ length: options.days }, (_, day) => ['--day', String(day)]);
      const runs = days.map((day) => ['scholarday', '--rounds', names.join(','), ...trail, ...tuned, ...day]);
      return await sideBySide(runs, options.jobs ?? 1) ? 1 : 0;
    }
    const onDay = options.day ? ['--day', String(options.day)] : [];
    const tries = options.tries?.split('|').map((set) => set.trim());
    if (tries && options.jobs > 1) {
      const { sideBySide } = await import('../../headless/sideBySide.mjs');
      const sets = tries.map((set) => [options.tune, set].filter(Boolean).join(';'));
      // (each on the share asked for: left out, a try of one shelf swept them all, 11 minutes in place of 2)
      const share = options.share ? ['--share', options.share] : [];
      const rounds = ['scholarday', '--rounds', names.join(','), ...trail, ...onDay, ...share];
      const runs = sets.map((set) => [...rounds, '--tune', set]);
      return await sideBySide(runs, options.jobs) ? 1 : 0;
    }
    if (options.jobs > 1 && names.length > 1) {
      const { sideBySide } = await import('../../headless/sideBySide.mjs');
      const runs = names.map((name) => ['scholarday', '--rounds', name, ...trail, ...onDay, ...tuned]);
      return await sideBySide(runs, options.jobs) ? 1 : 0;
    }
    if (options.jobs > 1 && names[0] === 'grips' && !options.share) {
      const { sideBySide } = await import('../../headless/sideBySide.mjs');
      const shares = Array.from({ length: options.jobs }, (_, share) => `${share + 1}/${options.jobs}`);
      const runs = shares.map((share) => ['scholarday', '--rounds', 'grips', '--share', share, ...onDay, ...tuned]);
      return await sideBySide(runs, options.jobs) ? 1 : 0;
    }
    // (imported as it runs: the command line reads every command's module on each run)
    const { scholarDay } = await import('../../headless/scholarDay.mjs');
    const problems = await scholarDay({
      names,
      day: options.day ?? 0,
      trail: Boolean(options.trail),
      justLegs: Boolean(options.legs),
      canary: Boolean(options.canary),
      tunes: tunesFrom(options.tune ?? ''),
      tries: tries?.map(tunesFrom),
      share: options.share,
    });
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
