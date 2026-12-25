// `npm run lab -- roomfaults`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

/** `lab roomfaults`, run by the command line itself: the room built in Node, no page, no server. */
export default {
  summary: 'a house\'s room built in Node as the game builds it (no browser) and read from its triangles: surfaces in '
    + 'one plane where they can be seen, which flicker as the view moves, a named piece (`headless/roomPieces.mjs`) '
    + 'through anything else, and a window with something before its glass, each told by what it is and where '
    + '(`--canary` two squares in one plane, a pane across a piece, a board before a window; `--most n` how many '
    + 'flickers are named)',
  help: 'a room\'s surfaces that flicker, pieces through each other and covered windows, without a browser',
  argument: 'room',
  options: {
    most: { kind: 'number', usage: 'n', help: 'how many places are named (40)' },
    canary: { kind: 'switch', help: 'plant a fault of each kind: each must be found' },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { roomFaults } = await import('../../headless/roomFaults.mjs');
    const { lines, problems } = await roomFaults({
      room: options._[0], canary: Boolean(options.canary), most: options.most ?? 40,
    });
    console.log(lines.join('\n'));
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
