// How a piece moves in his hand, read (flow.ts): by Node, no page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { flowsOf, stopsOf, type Sample, type Way } from '../flow.ts';

const STEP = 1 / 60;
const RAD = Math.PI / 180;
const pointing = (degrees: number): Way => [Math.sin(degrees * RAD), Math.cos(degrees * RAD), 0];
const eased = (share: number): number => share * share * (3 - 2 * share);

/** Two seconds in his hand, its way each moment as `turned` says (degrees at a share of the way). */
const carried = (turned: (share: number) => number): Sample[] => Array.from({ length: 121 }, (_, k) => (
  { t: k * STEP, grip: [0, 1, 0], points: pointing(turned(k / 120)), where: 'hand' }
));

test('a piece taken straight to its place is smooth', () => {
  const [flow] = flowsOf(carried((share) => 120 * eased(share)));
  assert.ok(flow.waved < 1, `waved ${flow.waved}`);
  assert.ok(flow.jerk < 10, `jerk ${flow.jerk}`);
});

test('one waved there and back is said, by how far too much it went', () => {
  const [flow] = flowsOf(carried((share) => 90 * Math.sin(share * Math.PI)));
  assert.ok(Math.abs(flow.waved - 180) < 2, `waved ${flow.waved}`);
});

test('one that jumps round between two moments jerks, and when', () => {
  const [flow] = flowsOf(carried((share) => (share < 0.5 ? 0 : 40)));
  assert.ok(flow.jerk > 100, `jerk ${flow.jerk}`);
  assert.ok(Math.abs(flow.at - 1) < 0.1, `at ${flow.at}`);
});

test('a jerk as he lets go counts, and what lies on the ground is no stretch', () => {
  const samples = carried(() => 0).map((sample, k): Sample => (
    k < 60 ? sample : { ...sample, points: pointing(50), where: 'ground' }
  ));
  const flows = flowsOf(samples);
  assert.equal(flows.length, 1);
  assert.ok(flows[0].jerk > 100, `jerk ${flows[0].jerk}`);
});

test('a piece still coming off his back is not waved about, and one waved once it is held is', () => {
  const there = (share: number) => 90 * Math.sin(share * Math.PI);
  const taken = (until: number) => carried(there).map((sample, k) => ({ ...sample, coming: k < until }));
  assert.ok(flowsOf(taken(60))[0].waved < 1);
  assert.ok(flowsOf(taken(10))[0].waved > 90);
});

test('one let down in two moves stops between them, one let down in one does not', () => {
  const borne = (samples: Sample[]) => samples.map((sample) => ({ ...sample, borne: true }));
  const inTwo = borne(carried((share) => 60 * eased(Math.min(1, share * 2)) + 60 * eased(Math.max(0, share * 2 - 1))));
  const [stop, ...more] = stopsOf(inTwo);
  assert.ok(Math.abs(stop - 1) < 0.05, `stopped at ${stop}`);
  assert.equal(more.length, 0);
  assert.deepEqual(stopsOf(borne(carried((share) => 120 * eased(share)))), []);
  assert.deepEqual(stopsOf(inTwo.map((sample) => ({ ...sample, borne: false }))), []);
});
