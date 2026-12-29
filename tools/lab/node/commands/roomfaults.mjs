// `npm run lab -- roomfaults`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

/** `lab roomfaults`, run by the command line itself: the room built in Node, no page, no server. */
export default {
  summary: 'a house\'s room built in Node as the game builds it (no browser) and read from its triangles: surfaces in '
    + 'one plane where they can be seen, which flicker as the view moves, a named piece (`headless/roomPieces.mjs`) '
    + 'through anything else, a window with something before its glass, and a part built inside out, each told by '
    + 'what it is and where (`--canary` two squares in one plane, a pane across a piece, a board before a window, a '
    + 'box inside out; `--most n` how many flickers are named; `--weigh n` the n parts and looks with the most '
      + 'triangles)',
  help: 'a room\'s flickering surfaces, pieces through each other, covered windows and parts inside out, with '
    + 'no browser',
  argument: 'room',
  options: {
    most: { kind: 'number', usage: 'n', help: 'how many places are named (40)' },
    weigh: { kind: 'number', usage: 'n', help: 'say the n parts and the n looks with the most triangles too' },
    canary: { kind: 'switch', help: 'plant a fault of each kind: each must be found' },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { roomFaults } = await import('../../headless/roomFaults.mjs');
    const { lines, problems } = await roomFaults({
      room: options._[0], canary: Boolean(options.canary), most: options.most ?? 40, weigh: options.weigh ?? 0,
    });
    console.log(lines.join('\n'));
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
