// `npm run lab -- seats`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

const SIZES = ['8', '16', '32', '64'];
const MODES = ['coop', 'duel', 'one', 'four', 'led'];

/** `lab seats`, run by the command line itself: no page. */
export default {
  summary: 'rooms of 8, 16, 32 and 64 players in play on the real relay and fight service: every socket sending as '
    + 'a page does through a wave, its boss and Bank, in co-op, a duel and Versus: what was delivered and lost, '
    + 'position corrections, the host\'s upload and both servers\' CPU; `--incidents`: players and servers lost '
    + '(in full: `commands/seats.md`)',
  help: 'the native game\'s room under load, by scripted players over real sockets, no page drawn '
    + '(once: npm ci --prefix server/relay, npm run fight:build)',
  options: {
    seats: {
      kind: 'list', choices: SIZES, usage: '8,16,32,64', help: 'only rooms of these sizes (every one by default)',
    },
    modes: { kind: 'list', choices: MODES, usage: MODES.join(','), help: 'only these fights (every one by default)' },
    seconds: { kind: 'number', usage: 'n', default: 15, help: 'how long each fight is measured' },
    ping: { kind: 'number', usage: 'ms', default: 80, help: 'each player\'s round trip to the relay' },
    jitter: { kind: 'number', usage: 'ms', default: 20, help: 'up to this much more, each way' },
    incidents: {
      kind: 'switch',
      help: 'instead, what goes wrong in a full room: players and the host leaving, cut off or slow, a foe handed on, '
        + 'the fight service lost',
    },
    'mob-reports': {
      kind: 'number', usage: 'n', default: 20,
      help: 'how often a mob player says where his unseen hero is, a second: 20 as the game does, or a divisor of it',
    },
    canary: { kind: 'switch', help: 'one player loses 2% of what he is sent: every run must fail' },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { runSeats } = await import('../seatsReport.mjs');
    return runSeats(options);
  },
};
