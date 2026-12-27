// The hidden host's worker wakes every 100 ms. Both 50 ms steps need distinct world times for the guest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caughtUp, stepNow, tickTo } from '../../../src/core/steadySteps.ts';
import { Track } from '../../../src/net/timeline.ts';
import { checkHiddenReports } from '../node/coopHiddenReports.mjs';

const HOST = 0;
const FOE = 17;

/** A burst posted with the wall clock at 1100 ms, as it is when two steps fit in one clock reading. */
function burst(stamp) {
  const reports = [];
  const track = new Track();
  let x = 0;
  caughtUp(1000);
  tickTo(1100, dt => {
    const t = stamp();
    x += 4 * dt;
    const world = { t, s: { e: [[FOE, x, 0]] } };
    if (!reports.length) world.x = [{ k: 'out', o: 'dead', s: HOST }];
    reports.push({ data: { ch: 'w', data: world } });
    track.add(t, { x, z: 0, vx: 0, vz: 0, f: 0 }, undefined, false);
  });
  const pose = {};
  assert.ok(track.at(1100, pose));
  return { reports, pose };
}

test('a worker tick stamps the two snapshots at their own steps and the guest receives both', () => {
  const { reports, pose } = burst(stepNow);
  assert.deepEqual(checkHiddenReports(reports, HOST, FOE, []), []);
  assert.equal(pose.x, 0.4);
  assert.equal(pose.vx, 4);
});

test('a repeated wall time loses the second pose and the interval check catches it', () => {
  const { reports, pose } = burst(() => 1100);
  assert.equal(pose.x, 0.2);
  assert.match(checkHiddenReports(reports, HOST, FOE, []).join(), /too close/);
});

test('the guest needs the right death and the same hostile after it', () => {
  const { reports } = burst(stepNow);
  assert.match(checkHiddenReports(reports, HOST + 1, FOE, []).join(), /no death/);
  assert.match(checkHiddenReports(reports, HOST, FOE + 1, []).join(), /pursuing foe/);
  assert.match(checkHiddenReports(reports.slice(0, 1), HOST, FOE, []).join(), /too few/);
});
