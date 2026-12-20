// A headless command's run held against the same command run in Chrome (`--chrome`): each run's time and heaviest
// memory by process, the Chrome run a command line of the lab's own, and the two runs' readings compared line by line.
// `lab tunnelabove` and `lab nodevillage` both take it.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** the lab's command line, run for the Chrome side */
const LAB = fileURLToPath(new URL('../lab.mjs', import.meta.url));
/** a megabyte, as the lines say each weight */
const MB = 1024 * 1024;
/** each weight's name in a line */
const FIELD_NAMES = {
  privateWorkingSet: 'memory',
  privateBytes: 'committed',
  gpuDedicated: 'GPU own',
  gpuShared: 'GPU shared',
};

/**
 * What a run weighed at its heaviest (`node/processMemory.mjs`'s `watchTree`): the whole tree's, each kind's.
 * @typedef {{ reads: number, all: object, kinds: object[] }} Peak
 */

/** One kind of process's weights in a line. */
function kindLine(kind) {
  const fields = Object.entries(FIELD_NAMES).map(([field, name]) => `${name} ${Math.round(kind[field] / MB)} MB`);
  return `${kind.type} (${kind.count}): ${fields.join(', ')}`;
}

/**
 * A run's heaviest, in a line for the whole tree and one for each kind of process over a megabyte.
 * @param {string} title @param {Peak} peak @param {number} seconds
 */
export function weightLines(title, peak, seconds) {
  const kinds = peak.kinds.filter((kind) => kind.privateWorkingSet > MB);
  kinds.sort((one, other) => other.privateWorkingSet - one.privateWorkingSet);
  return [
    `${title}: ${seconds.toFixed(1)} s, at its heaviest over ${peak.reads} reads:`,
    `  ${kindLine(peak.all)}`,
    ...kinds.map((kind) => `    ${kindLine(kind)}`),
  ];
}

/** The real clock in ms, kept as this module loads: the headless page's boot puts the lab's clock in
 *  `performance.now`'s place, and a run timed by it after the boot read Chrome's 4 checks as 0.0 s. */
export const realNow = performance.now.bind(performance);

/**
 * The lab's command line run with `args` (a Chrome command), its output and its tree's heaviest.
 * @param {string[]} args @param {(pid: number) => { stop(): Promise<Peak> }} watchTree
 * @returns {Promise<{ output: string, code: number, peak: Peak, seconds: number }>}
 */
export async function chromeRun(args, watchTree) {
  const began = realNow();
  const child = spawn(process.execPath, [LAB, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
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
  return { output, code, peak, seconds: (realNow() - began) / 1000 };
}

/**
 * The lines saying how the two runs' readings compare: how many of ours are Chrome's, then each that differs on
 * either side, and Chrome's own verdict.
 * @param {string[]} ours this run's readings @param {string[]} theirs the Chrome run's
 * @param {{ output: string, code: number }} chrome the Chrome run
 * @param {(line: string) => boolean} [unmissed] Chrome's readings never said missing here (what this host can't read)
 */
export function readingsCompared(ours, theirs, chrome, unmissed = () => false) {
  const differ = ours.filter((line) => !theirs.includes(line));
  const missing = theirs.filter((line) => !ours.includes(line) && !unmissed(line));
  const lines = [`readings: ${ours.length - differ.length} of ${ours.length} the same as Chrome's`];
  for (const line of differ) lines.push(`  here:   ${line}`);
  for (const line of missing) lines.push(`  Chrome: ${line}`);
  const failed = chrome.output.split(/\r?\n/).filter((line) => line.startsWith('FAILED'));
  lines.push(`the Chrome run: exit ${chrome.code}${failed.length ? `, ${failed.join('; ')}` : ''}`);
  return lines;
}
