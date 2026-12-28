// `npm run lab -- sitmotions`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

/** `lab sitmotions`, run by the command line itself: the heroes built in Node, no page, no server. */
export default {
  summary: 'every hero with everything he can hold sat on each kind of seat by the game\'s own code and up again, in Node '
    + '(no browser): the motion he goes by, how deep what he carries goes into him, the seat and the floor, what jumps '
    + 'from frame to frame, and that he has it all in hand again (`--class`, `--only maul,shield`, `--seats log,fire`, '
    + '`--canary`)',
  help: 'each hero sat with each thing he can hold and up again, read frame by frame without a browser',
  options: {
    class: { kind: 'text', usage: 'warrior', help: 'one class alone (all by default)' },
    only: { kind: 'list', usage: 'a,b', help: 'the holdings whose name has any of these' },
    seats: {
      kind: 'list', usage: 'log,fire',
      help: 'these seats alone: bench, log, column, stone, stool, tavern, barstool, tavernbench, bed, '
        + 'armchair, chesschair, homechair, fire',
    },
    plan: {
      kind: 'switch',
      help: 'his way into a chessboard\'s chair and out of it drawn from above and from its side, a picture a sit in '
        + 'out/sitmotions, and each frame he is in the chair listed',
    },
    tries: {
      kind: 'text', usage: '"name.field=v;name.field=v | name.field=v"',
      help: 'the same sits once for each set of tunable values (src/core/tuning.ts), the sets split by |, all in one '
        + 'boot: a way or a pose tried a dozen ways in the time of two runs',
    },
    moments: {
      kind: 'number', usage: 'n',
      help: 'each sit begun at n moments of his idle (one by default): a fault some of them alone show',
    },
    most: {
      kind: 'list', usage: '"elbow R goes","ankle L goes"',
      help: 'the readings with any of these words said at their most in each sit, over their limit or not: how near it '
        + 'the sits that pass come',
    },
    canary: { kind: 'switch', help: 'a piece moved off as he gets up: it must be found' },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { sitMotions } = await import('../../headless/sitMotions.mjs');
    const { tunesFrom } = await import('../commandKit.mjs');
    const tries = options.tries?.split('|').map((set) => ({ words: set.trim(), tunes: tunesFrom(set.trim()) }));
    const began = performance.now();
    const { read, problems } = await sitMotions({ ...options, tries });
    const took = ((performance.now() - began) / 1000).toFixed(0);
    console.log(`${read} sits read, ${problems.length} faults (${took} s)`);
    if (options.canary) return problems.length ? 0 : 1;
    return problems.length ? 1 : 0;
  },
};
