// A foot tapping on the spot once a stopped hero stands (page/stopTaps.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tapsRunning } from '../page/stopTaps.ts';

/** A step of `foot` along x, from and to (m), turning it by `turned` (rad). */
const step = (foot, from, to, turned = 0) => ({ foot, from: { x: from, z: 0 }, to: { x: to, z: 0 }, turned });

test('a stop closed in a step with each foot taps nothing', () => {
  assert.equal(tapsRunning([step(0, -0.04, 0.05), step(1, -0.09, -0.06)]), 0);
});

test('turning on the spot to aim, each foot stepped round where it stands, is no tap', () => {
  assert.equal(tapsRunning([step(0, 0.13, 0.13, 0.5), step(1, -0.11, -0.12, 0.5), step(0, 0.13, 0.13, 0.5)]), 0);
});

test('a foot put down where it stands once is no tap', () => {
  assert.equal(tapsRunning([step(1, 0.1, 0.11), step(0, -0.09, -0.08)]), 1);
});

test('a foot put down where it stood again and again is caught', () => {
  const taps = Array.from({ length: 5 }, () => step(0, 0.05, 0.046));
  assert.equal(tapsRunning([step(0, -0.04, 0.05), ...taps]), 5);
});

test('one foot tapping is caught with the other stepping between', () => {
  assert.equal(tapsRunning([step(0, 0.05, 0.05), step(1, -0.2, 0), step(0, 0.05, 0.05)]), 2);
});
