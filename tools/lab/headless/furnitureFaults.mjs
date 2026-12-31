// `lab furniturefaults`: the catalogue's designs dealt to a few processes (`furnitureFaultsShare.mjs`), and what they
// found put together. Processes, not threads: one short of memory (some 0.9 GB each) ends alone and is named, where a
// thread took the whole command with it, without a word.
import { execFileSync, fork } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from './host.mjs';

/** how many processes build and read the designs */
const SHARES = 4;

/** Designs with parts that float on purpose, and what they are. */
export const FLOATS = {
  beacon: 'its crystal hovers in the cage',
  fountain: 'its splashes, and lilies on the water',
  lantern: 'its fireflies',
};

/** What a design is built from, or read by: a change to any has them read again. */
const READS = new RegExp(
  '^(src/furniture/(world/joinery|data/joinery)|' +
  'tools/lab/(node/modelFaults|headless/(furnitureFaults|looseDrawn)))'
);

const changedSince = ref =>
  execFileSync('git', ['diff', '--name-only', `${ref}...HEAD`], { cwd: ROOT, encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(file => READS.test(file));

/** A share of the designs read in a process of its own. */
function readShare(share, options) {
  return new Promise((resolve, reject) => {
    const asked = { share, of: SHARES, pieces: options.pieces ?? null, canary: Boolean(options.canary),
      pictures: options.pictures ? path.join(ROOT, 'tools/lab/out/furniturefaults') : null };
    const reader = fork(fileURLToPath(new URL('./furnitureFaultsShare.mjs', import.meta.url)), [JSON.stringify(asked)]);
    let found = null;
    reader.once('message', (designs) => {
      found = designs;
    });
    reader.once('error', reject);
    reader.once('exit', (code) => {
      if (found) resolve(found);
      else reject(new Error(`furniturefaults: share ${share + 1} of ${SHARES} ended with ${code}, nothing read`));
    });
  });
}

const cm = (point) => point.map((value) => (value * 100).toFixed(1)).join(', ');

/** What's wrong with one design, a line each. */
function faultsOf({ id, loose, flickers }) {
  const floating = FLOATS[id] ? [] : loose.map((part) =>
    `${id}: a part of ${part.looks.slice(0, 4).join(', ')} floats ${(part.gap * 1000).toFixed(1)} mm from anything, `
    + `from (${cm(part.low)}) to (${cm(part.high)}) cm`);
  return [...floating, ...flickers.map((patch) =>
    `${id}: ${patch.looks.join(' and ')} lie in one plane at (${cm(patch.at)}) cm and flicker `
    + `(${(patch.area * 1e4).toFixed(1)} cm²)`)];
}

/** The designs read: what to say and what's wrong. */
export async function furnitureFaults(options) {
  if (options.since && !changedSince(options.since).length) {
    return { lines: [`no furniture changed since ${options.since}: none read`], problems: [] };
  }
  const began = performance.now();
  const shares = await Promise.all(Array.from({ length: SHARES }, (_, share) => readShare(share, options)));
  const designs = shares.flat();
  const seconds = ((performance.now() - began) / 1000).toFixed(0);
  if (!designs.length) return { lines: [], problems: [`no design read: is ${options.pieces} in the catalogue?`] };
  const lines = [`${designs.length} designs read in ${seconds} s`];
  if (options.canary) {
    const missed = designs.filter(({ planted }) => !planted.floats || !planted.flickers);
    lines.push(
      `canary: a floating part and a flickering surface planted in each, both caught in ${
        designs.length - missed.length
      } of ${designs.length}`
    );
    return {
      lines,
      problems: missed.map(
        ({ id, planted }) =>
          `canary missed in ${id}:${planted.floats ? '' : ' the floating part'}` +
          `${planted.flickers ? '' : ' the flicker'}`
      ),
    };
  }
  for (const { id, loose } of designs) {
    if (FLOATS[id] && loose.length) lines.push(`  ${id}: ${loose.length} parts float on purpose (${FLOATS[id]})`);
  }
  const problems = designs.flatMap(faultsOf);
  lines.push(`${designs.filter((design) => !faultsOf(design).length).length} of ${designs.length} sound`);
  if (options.pictures) lines.push('pictures in tools/lab/out/furniturefaults');
  return { lines, problems };
}
