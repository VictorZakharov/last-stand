// `npm run lab -- furniturefaults`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

/** `lab furniturefaults`, run by the command line itself: the designs built in Node, no page, no server. */
export default {
  summary: 'every design of Odo\'s catalogue built in Node as the game builds it (no browser) and read from its '
    + 'triangles: parts that touch nothing, surfaces in one plane that flicker; what floats on purpose named '
    + '(`--pieces sofa,fern` some alone, `--pictures` what\'s loose drawn in pink, `--canary` one of each planted, '
    + '`--since origin/main` only where the furniture changed)',
  help: 'every furniture design read for parts that float and surfaces that flicker, without a browser',
  options: {
    pieces: { kind: 'list', usage: 'a,b', help: 'the designs read (the catalogue\'s ids; all by default)' },
    pictures: { kind: 'switch', help: 'draw each design with loose parts, those in pink (out/furniturefaults)' },
    canary: { kind: 'switch', help: 'plant a floating part and a flickering surface in each: both must be caught' },
    since: { kind: 'text', usage: 'ref', help: 'read nothing where no furniture changed since this commit' },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { furnitureFaults } = await import('../../headless/furnitureFaults.mjs');
    const { lines, problems } = await furnitureFaults(options);
    console.log(lines.join('\n'));
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
