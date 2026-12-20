// `npm run lab -- tunnelabove`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** the lab's command line, run for the Chrome side (`--chrome`) */
const LAB = fileURLToPath(new URL('../../lab.mjs', import.meta.url));
/** a megabyte, as the lines say each weight */
const MB = 1024 * 1024;
/** each weight's name in a line */
const FIELD_NAMES = {
  privateWorkingSet: 'memory',
  privateBytes: 'committed',
  gpuDedicated: 'GPU own',
  gpuShared: 'GPU shared',
};
/** the lines that are the measure's readings, compared side by side under `--chrome` (the rest are each run's) */
const READING = /^(\d+ eyes read|\d+ outside|  |the most lit|the least of|\d+ |not read|canary )/;

/** A run's heaviest, in a line for the whole tree and one for each kind of process. */
function weightLines(title, peak, seconds) {
  const line = (kind) => {
    const fields = Object.entries(FIELD_NAMES).map(([field, name]) => `${name} ${Math.round(kind[field] / MB)} MB`);
    return `${kind.type} (${kind.count}): ${fields.join(', ')}`;
  };
  const kinds = peak.kinds.filter((kind) => kind.privateWorkingSet > MB).sort((one, other) => other.privateWorkingSet
    - one.privateWorkingSet);
  return [
    `${title}: ${seconds.toFixed(1)} s, at its heaviest over ${peak.reads} reads:`,
    `  ${line(peak.all)}`,
    ...kinds.map((kind) => `    ${line(kind)}`),
  ];
}

/** The lab's `trialtunnel --above` run in Chrome, a command line of its own, its output and its tree's heaviest. */
async function chromeSide(canary, watchTree) {
  const args = [LAB, 'trialtunnel', '--above', ...(canary ? ['--canary', canary] : [])];
  const began = performance.now();
  const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  const watch = watchTree(child.pid);
  let output = '';
  child.stdout.on('data', (chunk) => {
    output += chunk;
  });
  child.stderr.on('data', (chunk) => {
    output += chunk;
  });
  const code = await new Promise((resolve) => child.once('exit', resolve));
  const peak = await watch.stop();
  return { output, code, peak, seconds: (performance.now() - began) / 1000 };
}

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
      const chrome = await chromeSide(canary, watchTree);
      const chromeLines = chrome.output.split(/\r?\n/);
      lines.push(...weightLines('in Chrome (the lab\'s command line, its Vite, its browser)', chrome.peak,
        chrome.seconds));
      const theirs = readings(chromeLines);
      const ours = readings(run.lines);
      const differ = ours.filter((line) => !theirs.includes(line));
      const missing = theirs.filter((line) => !ours.includes(line) && !line.startsWith('not read'));
      lines.push(`readings: ${ours.length - differ.length} of ${ours.length} the same as Chrome's`);
      for (const line of differ) lines.push(`  here:   ${line}`);
      for (const line of missing) lines.push(`  Chrome: ${line}`);
      // (Chrome's own verdict is said, not held: it reads his body, which no frame here draws)
      const failed = chromeLines.filter((line) => line.startsWith('FAILED'));
      lines.push(`the Chrome run: exit ${chrome.code}${failed.length ? `, ${failed.join('; ')}` : ''}`);
    }
    console.log(lines.join('\n'));
    for (const problem of problems) console.log(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
