// How deep one hand's fingers read in the other's (page/handsMeet.ts): clear, side by side, and across each other.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { deepInFingers, FINGER_ROUND, FINGERS_MOST, wayBetween } from '../page/handsMeet.ts';

const stretch = (from, to) => ({ from: new Vec3(...from), to: new Vec3(...to) });
const finger = stretch([0, 0, 0], [0, 0.04, 0]);

test('fingers apart are clear of each other', () => {
  assert.equal(deepInFingers([finger], [stretch([0.03, 0, 0], [0.03, 0.04, 0])]), 0);
});

test('fingers pressed side by side pass', () => {
  const beside = stretch([FINGER_ROUND * 2 - 0.002, 0, 0], [FINGER_ROUND * 2 - 0.002, 0.04, 0]);
  const deep = deepInFingers([finger], [beside]);
  assert.ok(deep > 0 && deep < FINGERS_MOST, `${deep}`);
});

test('a finger across another is caught, neither end of it near', () => {
  const across = stretch([-0.05, 0.02, 0], [0.05, 0.02, 0]);
  assert.ok(deepInFingers([finger], [across]) > FINGERS_MOST);
});

test('the way between two stretches end to end is the gap between their ends', () => {
  const beyond = stretch([0, 0.05, 0], [0, 0.09, 0]);
  assert.ok(Math.abs(wayBetween(finger, beyond) - 0.01) < 1e-9);
});
