import assert from 'node:assert/strict';
import test from 'node:test';
import { defects } from '../page/carryLimits.ts';

const relaxed = { flex: -12, radial: 8, twist: -32, shoulder: 0, elbow: 85, grip: 0, bend: 15 };
test('a seated handle cannot disguise a broken wrist or an arm beyond its range', () => {
  assert.deepEqual(defects(relaxed, true), []);
  for (const [issue, pose] of [
    ['wrist', { bend: 87 }], ['wrist', { flex: -65 }], ['wrist', { radial: 29 }],
    ['forearm', { twist: -105 }], ['arm', { elbow: 170 }], ['arm', { shoulder: 8 }],
    ['invalid', { twist: NaN }],
  ]) assert.deepEqual(defects({ ...relaxed, ...pose }, true), [issue]);
});

test('the hand may leave the handle only after releasing it', () => {
  const beside = { ...relaxed, grip: 120 };
  assert.deepEqual(defects(beside, true), ['grip']);
  assert.deepEqual(defects(beside, false), []);
  assert.deepEqual(defects({ ...beside, radial: -51 }, false), ['wrist']);
  assert.deepEqual(defects({ ...relaxed, radial: -30.00001 }, true), []);
});
