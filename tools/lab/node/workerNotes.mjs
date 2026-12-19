// What a command's `--profile` says of the page's workers (`workerProfiles.mjs`): each busy worker's profile
// summed up as the page's is, and kept whole beside it.

import { keepProfile, scriptsIn, summarize } from './profile.mjs';
import { workerName } from './workerProfiles.mjs';

/** a worker busy for less than this (ms) is named in a line, not summed up */
const BUSY_MS = 100;

/** How long `profile`'s samples were busy (ms): every sample but the idle ones. */
function busyMs(profile) {
  const idle = new Set(profile.nodes.filter((node) => node.callFrame.functionName === '(idle)').map((node) => node.id));
  let busy = 0;
  profile.samples.forEach((sample, at) => {
    if (!idle.has(sample)) busy += profile.timeDeltas[at] / 1000;
  });
  return busy;
}

/**
 * The lines for `workers` (`{ url, profile }` each) of a command's run on `side`: each worker busy for `BUSY_MS` or
 * more summed up (`within` as the page's), kept whole, and the rest named with their busy time.
 */
export async function workerNotes(side, command, sideName, workers, within) {
  const lines = [];
  const quiet = [];
  let count = 0;
  for (const { url, profile } of workers) {
    const name = workerName(url);
    const busy = busyMs(profile);
    if (busy < BUSY_MS) {
      quiet.push(`${name} ${Math.round(busy)} ms`);
      continue;
    }
    count++;
    const sourceOf = await side.sourceLocator(scriptsIn(profile));
    const seconds = (busy / 1000).toFixed(1);
    lines.push(`the worker ${name} (${count}), busy ${seconds} s: ${summarize(profile, sourceOf, within)}`);
    lines.push(`the worker ${name} (${count}) whole: ${keepProfile(command, `${sideName}-worker-${count}`, profile)}`);
  }
  if (quiet.length) lines.push(`the workers busy under ${BUSY_MS} ms: ${quiet.join(', ')}`);
  return lines;
}
