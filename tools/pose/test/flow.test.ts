// How a piece moves in his hand, read (flow.ts): by Node, no page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { flowsOf, hopsOf, leapsOf, stopsOf, type Sample, type Way } from '../flow.ts';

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

test('a piece that hops on its way to a place is said, and when; one that swings there is not', () => {
  const going = (turned: (share: number) => number) => carried(turned).map((sample) => ({ ...sample, where: 'belt' }));
  const hopped = hopsOf(going((share) => (share < 0.5 ? 20 * share : 40 + 20 * share)));
  assert.equal(hopped.piece.length, 1);
  assert.ok(Math.abs(hopped.piece[0] - 1) < 0.05, `at ${hopped.piece[0]}`);
  assert.deepEqual(hopsOf(going((share) => 120 * eased(share))), { piece: [], fist: [] });
  const landed = hopsOf(going((share) => Math.min(60, 240 * share)));
  assert.deepEqual(landed.piece, [], 'one that lands and stops has not hopped');
});

test('a hand that is elsewhere a frame later is said, and when; one that goes there fast is not', () => {
  const hand = (over: (share: number) => number) => (
    Array.from({ length: 61 }, (_, k) => ({ t: k * STEP, at: [0, over(k / 60), 0] as Way })));
  const [when, ...more] = leapsOf(hand((share) => (share < 0.5 ? 0.3 * share : 0.23 + 0.3 * share)));
  assert.ok(Math.abs(when - 0.5) < 0.05 && !more.length, `at ${when}`);
  assert.deepEqual(leapsOf(hand((share) => 1.6 * eased(share))), []);
});

test('a fist that hops along what it holds is said, one that slides is not, and none is read once it has let go',
  () => {
  const held = (slid: (share: number) => number | undefined) => (
    carried(() => 0).map((sample, k) => ({ ...sample, slid: slid(k / 120) }))
  );
  assert.equal(hopsOf(held((share) => (share < 0.5 ? 0 : -0.09))).fist.length, 1);
  assert.deepEqual(hopsOf(held((share) => -0.09 * eased(share))).fist, []);
  assert.deepEqual(hopsOf(held((share) => (share < 0.5 ? -0.09 : undefined))).fist, []);
});
