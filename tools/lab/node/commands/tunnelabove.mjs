// `npm run lab -- tunnelabove`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).
/** the lines that are the measure's readings, compared side by side under `--chrome` (the rest are each run's) */
const READING = /^(\d+ eyes read|\d+ outside|  |the most lit|the least of|\d+ |not read|canary )/;

/** The readings of `lines` as `READING` tells them, each with its leading space trimmed alike. */
const readings = (lines) => lines.filter((line) => READING.test(line));

/** `lab tunnelabove`, run by the command line itself: the game's code in Node, no page, no server. */
export default {
  summary: '`trialtunnel --above` without a browser (tools/lab/headless): the Trials\' room staged in Node by the '
    + 'game\'s own modules, the engine\'s CPU side on Dawn\'s null device, each frame\'s tape drawn natively by '
    + 'Bulwark\'s frame server (`serve`); the same stands, turns, readings and rules, and its time and heaviest '
    + 'memory by process, GPU included; `--chrome` runs the Chrome command too, weighed alike, and holds the two '
    + 'runs\' readings line for line',
  help: 'the Trials\' tunnel from above, read in Node and drawn natively: its readings, time and memory',
  options: {
    canary: {
      kind: 'choice',
      usage: 'room|chamber|caps|lights',
      choices: ['room', 'chamber', 'caps', 'lights'],
      help: 'plant a fault, as `trialtunnel --canary` does; its rule must catch it',
    },
    chrome: {
      kind: 'switch',
      help: 'run `trialtunnel --above` in Chrome after it (no lab server up), weigh it alike and compare readings',
    },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { tunnelAbove } = await import('../../headless/trialTunnelAbove.mjs');
    const { watchTree } = await import('../processMemory.mjs');
    const { weightLines, chromeRun, readingsCompared } = await import('../../headless/againstChrome.mjs');
    const canary = options.canary ?? null;
    const began = performance.now();
    const watch = watchTree(process.pid);
    const run = await tunnelAbove({ canary, said: (line) => console.log(`[tunnelabove] ${line}`) });
    const peak = await watch.stop();
    const seconds = (performance.now() - began) / 1000;
    const lines = [...run.lines];
    lines.push(`${run.frames} frames read, drawn natively in ${run.gpuMs.toFixed(0)} ms of the GPU's time`);
    lines.push(...weightLines('in Node, drawn natively', peak, seconds));
    const problems = [...run.problems];
    if (options.chrome) {
      const chrome = await chromeRun(['trialtunnel', '--above', ...(canary ? ['--canary', canary] : [])], watchTree);
      const chromeLines = chrome.output.split(/\r?\n/);
      lines.push(...weightLines('in Chrome (the lab\'s command line, its Vite, its browser)', chrome.peak,
        chrome.seconds));
      const notRead = (line) => line.startsWith('not read');
      // (Chrome's own verdict is said, not held)
      lines.push(...readingsCompared(readings(run.lines), readings(chromeLines), chrome, notRead));
    }
    console.log(lines.join('\n'));
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
