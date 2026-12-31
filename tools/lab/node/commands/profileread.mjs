// `npm run lab -- profileread`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { labError } from '../errors.mjs';
import { REPO } from '../paths.mjs';

/** A kept profile (`out/profile/<command>-<side>.cpuprofile`) read from its path, from the repo or absolute. */
function readKept(path) {
  const file = resolve(REPO, path);
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw labError(`profileread: can't read ${file}: ${error.message}`);
  }
}

/** `profile` cut to the window the options ask for (`--from`, `--to`, `--after`), whole where they ask none. */
function windowOf(profile, options, profileWithin) {
  const from = options.from ?? null;
  const to = options.to ?? null;
  const after = options.after ?? null;
  if (from === null && to === null && after === null) return profile;
  try {
    return profileWithin(profile, { from, to, after });
  } catch (error) {
    throw labError(`profileread: ${error.message}`);
  }
}

/** `lab profileread`, run by the command line itself: no page, no server. */
export default {
  summary:
    'a profile `--profile` kept (`tools/lab/out/profile/<command>-<side>.cpuprofile`) read again: its busiest ' +
    'functions, `--within` one function alone, `--against` another kept profile laid beside it function by ' +
    'function, `--callers` who calls a function and `--callees` what it calls, by the time under each, `--tree` ' +
    'all it called in turn (from `--least` ms), ' +
    '`--from`, `--to` and `--after` a window of it alone (a phase of a run: a cast, from the first sample in ' +
    'the skill on); in a second, where asking ' +
    'again of a run took the run again (places by where they ran: no source maps)',
  help:
    'a kept profile read again, with no page: `--within <function>` its time in that function alone, ' +
    "`--against <file>` the two profiles' totals compared, function by function",
  argument: 'file',
  options: {
    within: {
      kind: 'text', usage: 'function', help: 'only the time in that function (`solveArm`, `animate enemy.ts`)',
    },
    against: { kind: 'text', usage: 'file', help: 'another kept profile, laid beside this one' },
    callers: { kind: 'text', usage: 'function', help: 'who calls that function, by its time under each caller' },
    callees: { kind: 'text', usage: 'function', help: 'what that function calls, by the time under each' },
    tree: { kind: 'text', usage: 'function', help: 'what that function called, and what each of those did in turn' },
    least: { kind: 'number', usage: 'ms', help: 'with `--tree`, the least time a branch is shown for (1)' },
    from: { kind: 'number', usage: 's', help: 'only the samples from that many seconds into the profile' },
    to: { kind: 'number', usage: 's', help: 'only the samples before that many seconds into the profile' },
    after: { kind: 'text', usage: 'function', help: 'only the samples from the first in that function on' },
  },
  async run(options) {
    const { summarize, totalsByFunction, comparedProfiles, callersOf, calleesOf, profileWithin } =
      await import('../profile.mjs');
    const [path] = options._;
    const profile = windowOf(readKept(path), options, profileWithin);
    const within = options.within ?? null;
    if (options.callees) {
      console.log(calleesOf(profile, options.callees));
      return 0;
    }
    if (options.tree) {
      const { treeOf } = await import('../profileTree.mjs');
      console.log(treeOf(profile, options.tree, options.least));
      return 0;
    }
    if (options.callers) {
      console.log(callersOf(profile, options.callers));
      return 0;
    }
    console.log(summarize(profile, () => null, within));
    if (options.against) {
      const other = windowOf(readKept(options.against), options, profileWithin);
      const mine = totalsByFunction(profile, () => null, within);
      const theirs = totalsByFunction(other, () => null, within);
      console.log(comparedProfiles([path, mine], [options.against, theirs]));
    }
    return 0;
  },
};
