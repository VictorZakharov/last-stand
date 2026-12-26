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
        + 'armchair, chesschair, fire',
    },
    canary: { kind: 'switch', help: 'a piece moved off as he gets up: it must be found' },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { sitMotions } = await import('../../headless/sitMotions.mjs');
    const began = performance.now();
    const { read, problems } = await sitMotions(options);
    const took = ((performance.now() - began) / 1000).toFixed(0);
    console.log(`${read} sits read, ${problems.length} faults (${took} s)`);
    if (options.canary) return problems.length ? 0 : 1;
    return problems.length ? 1 : 0;
  },
};
