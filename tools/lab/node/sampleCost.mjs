// `lab samplecost`: its page opened (sampleCostPage.mjs, on an address of its own no network answers), its table and
// what's wrong in it.
import { readFile } from 'node:fs/promises';
import { launchBrowser } from './browser.mjs';
import { SWITCHED } from './sampleCostPage.mjs';

/** WebGPU asks a secure page: this one is answered here, never by a network */
const ADDRESS = 'https://lab.invalid/';

/** 4 samples may cost this many times what one does; the edges' own share is well under it on every GPU read so far
 *  (1.0 to 1.6), and a pixel shaded once a sample is 4 */
const TIMES_MOST = 2.5;
/** a pass under this is too short to judge by its times (ms) */
const JUDGED_FROM_MS = 1;

/** Each variant's cost at 1 and 4 samples on this machine's GPU. */
export async function sampleCosts() {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    const code = await readFile(new URL('./sampleCostPage.mjs', import.meta.url), 'utf8');
    await page.route(`${ADDRESS}**`, (route) => route.fulfill(route.request().url().endsWith('.mjs')
      ? { contentType: 'text/javascript', body: code }
      : { contentType: 'text/html', body: '<!doctype html><title>lab samplecost</title>' }));
    await page.goto(ADDRESS);
    return await page.evaluate(async () => (await import('/page.mjs')).measureAll());
  } finally {
    await browser.close();
  }
}

/** Whether a variant costs far more at 4 samples than at one. */
const isDear = ({ one, four }) => four >= JUDGED_FROM_MS && four > one * TIMES_MOST;

/** What's wrong in what `sampleCosts` found: a thing the game's shaders do that this GPU pays for at every sample. */
export function sampleCostProblems({ found }) {
  const dear = found.filter((row) => row.name !== SWITCHED && isDear(row));
  return dear.map(({ name, one, four }) => {
    const times = (four / one).toFixed(1);
    return `${name}: ${four.toFixed(2)} ms at 4 samples, ${times} times one's`;
  });
}

/** The table of what `sampleCosts` found, a line a variant, and what a `switch` costs this GPU. */
export function sampleCostText({ found, gpu, pixels }) {
  const drawnBy = gpu || 'a GPU that gives no name';
  const lines = [
    `4 samples a pixel on ${drawnBy}, ${(pixels / 1e6).toFixed(1)} Mpx, by the queue's fence:`,
    '  1 sample  4 samples  times',
  ];
  for (const { name, one, four } of found) {
    const times = (four / one).toFixed(1);
    lines.push(`  ${one.toFixed(2).padStart(5)} ms   ${four.toFixed(2).padStart(6)} ms  ${times.padStart(5)}  ${name}`);
  }
  const switched = found.find(({ name }) => name === SWITCHED);
  lines.push(isDear(switched)
    ? '  a switch costs this GPU so, whichever way it takes: no shader of ours has one (npm run check:standards)'
    : '  this GPU takes a switch as it takes ifs: only Apple\'s has been seen not to');
  return lines.join('\n');
}
