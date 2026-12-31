// `npm run lab -- roomsolids`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

/** `lab roomsolids`, run by the command line itself: the room stood in Node, no page, no server. */
export default {
  summary: '`solids` for one house\'s room with no browser: the room stood in Node as the arena stands it, and what is '
    + 'drawn at a body\'s height read against what keeps bodies off (`--canary` its obstacle standing most '
      + 'alone taken away)',
  help: 'whether what keeps bodies off in a room is what\'s drawn there, without a browser',
  argument: 'room',
  options: {
    canary: { kind: 'switch',
      help: 'the room\'s obstacle standing most alone taken away: its piece must read as walked through' },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { roomSolids } = await import('../../headless/roomSolids.mjs');
    const { lines, problems } = await roomSolids({ room: options._[0], canary: Boolean(options.canary) });
    console.log(lines.join('\n'));
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
