// Reports sent while the hidden host was ticking. Two snapshots can be sent in a single worker callback.
import { COOP } from '../../../src/data/balance.ts';

// World times are rounded to tenths of a millisecond at the sender.
const MIN_GAP_MS = 1000 / COOP.sendRate - 0.1;

/** Check the actual packet stamps, including a report of the pursuing foe after the host died. */
export function checkHiddenReports(reports, slot, target, lines) {
  const problems = [];
  const stamps = [];
  let dead = false;
  let chasing = false;
  for (const { data } of reports) {
    if (data?.ch !== 'w') continue;
    const world = data.data?.packet ?? data.data;
    if (world.x?.some(event => event.k === 'out' && event.s === slot && event.o === 'dead')) dead = true;
    if (!world.s) continue;
    stamps.push(world.t);
    if (dead && world.s.e.some(row => row[0] === target)) chasing = true;
  }
  if (!dead) problems.push('hidden-host: no death report for the host');
  if (!chasing) problems.push('hidden-host: no report of the pursuing foe after the host died');
  if (stamps.length < 2) problems.push('hidden-host: too few snapshots to check the worker clock');
  else {
    const gaps = stamps.slice(1).map((time, index) => time - stamps[index]);
    const least = Math.min(...gaps);
    lines.push('worker snapshots: ' + stamps.length + ', shortest gap ' + least.toFixed(1) + ' ms');
    if (!(least >= MIN_GAP_MS)) problems.push('hidden-host: snapshots stamped too close together');
  }
  return problems;
}
