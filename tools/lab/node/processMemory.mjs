// What a run holds, process by process: a browser the lab launched, each of its processes by its kind (the browser's
// own, the GPU's, a page's renderer, the utilities) as the browser lists them, or a process and every one under it
// (`lab tunnelabove`: Node and the native frame server; the lab's command line, its Vite and its Chrome), and the
// memory Windows reads for each (`processMemory.ps1`): its private working set, its committed bytes and the GPU
// memory it holds.
import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'processMemory.ps1');
/** the longest the memory's read is waited for (ms): the GPU's counters take a second or two */
const READ_MOST_MS = 30000;

/** Each process of `browser` (Playwright's) as the browser lists them: `{ id, type }` (`browser`, `GPU`,
 *  `renderer`...). */
export async function browserProcesses(browser) {
  const cdp = await browser.newBrowserCDPSession();
  try {
    const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
    return processInfo.map(({ id, type }) => ({ id, type }));
  } finally {
    await cdp.detach();
  }
}

/** The rows `processMemory.ps1` reads, asked by its `args`. */
async function memoryRows(args) {
  if (process.platform !== 'win32') throw new Error('lab: reads each process\'s memory on Windows alone');
  const all = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, ...args];
  const { stdout } = await run('powershell.exe', all, { timeout: READ_MOST_MS, windowsHide: true });
  return JSON.parse(stdout.trim() || '[]');
}

/** The memory Windows reads for each of the processes `ids`, by id (bytes): those gone since are left out. */
export async function processMemory(ids) {
  const rows = await memoryRows(['-Ids', ids.join(',')]);
  return new Map(rows.map((row) => [row.id, row]));
}

/** Process `root` and every process under it, each with its name (its `type`) and its memory. */
export async function weighTree(root) {
  const rows = await memoryRows(['-Root', String(root)]);
  return rows.map((row) => ({ type: row.name, ...row }));
}

/** How often a tree is weighed while it runs (ms): a read takes a second or two of PowerShell's own. */
const WATCH_EVERY_MS = 3000;

/**
 * Process `root`'s tree weighed every few seconds until `stop` is called, which gives each field's most over the
 * reads, summed over the tree as it stood at each read and kind by kind: what a run held at its heaviest.
 * @returns {{ stop: () => Promise<{ reads: number, all: object, kinds: object[] }> }}
 */
export function watchTree(root) {
  let reads = 0;
  let all = { type: 'all', count: 0, ...zeroes() };
  const kinds = new Map();
  let stopped = false;
  const fold = (weights) => {
    reads++;
    all = most(all, total(weights));
    for (const kind of byKind(weights)) kinds.set(kind.type, most(kinds.get(kind.type), kind));
  };
  const watching = (async () => {
    while (!stopped) {
      fold(await weighTree(root).catch(() => []));
      await new Promise((resolve) => {
        setTimeout(resolve, WATCH_EVERY_MS);
      });
    }
  })();
  return {
    async stop() {
      stopped = true;
      await watching;
      return { reads, all, kinds: [...kinds.values()] };
    },
  };
}

/** Each field's most of `one` (if any) and `other`. */
function most(one, other) {
  if (!one) return { ...other };
  const both = { ...one, count: Math.max(one.count, other.count) };
  for (const field of WEIGHT_FIELDS) both[field] = Math.max(one[field], other[field]);
  return both;
}

/** `browser`'s processes, each with its kind and its memory (`processMemory`'s row). */
export async function weighBrowser(browser) {
  const processes = await browserProcesses(browser);
  const memory = await processMemory(processes.map(({ id }) => id));
  return processes.filter(({ id }) => memory.has(id)).map(({ id, type }) => ({ type, ...memory.get(id) }));
}

/** the fields a weight sums, in the order they're said */
export const WEIGHT_FIELDS = ['privateWorkingSet', 'privateBytes', 'gpuDedicated', 'gpuShared'];

/** `weights` summed by their processes' kind: `{ type, count, ...each field's sum }`, the heaviest first. */
export function byKind(weights) {
  const kinds = new Map();
  for (const weight of weights) {
    const kind = kinds.get(weight.type) ?? { type: weight.type, count: 0, ...zeroes() };
    kind.count++;
    for (const field of WEIGHT_FIELDS) kind[field] += weight[field];
    kinds.set(weight.type, kind);
  }
  return [...kinds.values()].sort((one, other) => other.privateWorkingSet - one.privateWorkingSet);
}

/** `weights` summed whole. */
export function total(weights) {
  const sum = { type: 'all', count: weights.length, ...zeroes() };
  for (const weight of weights) {
    for (const field of WEIGHT_FIELDS) sum[field] += weight[field];
  }
  return sum;
}

/** Every field at 0. */
function zeroes() {
  return Object.fromEntries(WEIGHT_FIELDS.map((field) => [field, 0]));
}
