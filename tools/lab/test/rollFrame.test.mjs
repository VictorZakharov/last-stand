import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { rollFrame } from '../../../src/entities/eyesFrame.ts';

const degrees = (radians) => (radians * 180) / Math.PI;

test('a weapon rolled half round in the fist keeps to the short way between its two places', () => {
  const from = new Vec3(0.3, 0.6, -0.7).normalize();
  const goal = new Vec3(0.2, 0.5, -0.8).normalize();
  const apart = degrees(from.angleTo(goal));
  let last;
  let before = from.clone();
  for (let step = 0; step <= 20; step++) {
    // the place it goes to rolls a little past half a turn as it fades, where the shorter way round changes sides
    const goalFlat = new Vec3(-1, 0.05 - step * 0.005, 0).addScaledVector(goal, 0).normalize();
    goalFlat.addScaledVector(goal, -goalFlat.dot(goal)).normalize();
    const dir = from.clone();
    const flat = new Vec3(1, 0, 0).addScaledVector(from, -from.x).normalize();
    last = rollFrame(dir, flat, goal, goalFlat, step / 20, last);
    assert.ok(degrees(dir.angleTo(from)) <= apart + 0.1, 'never off the line between the two');
    assert.ok(degrees(dir.angleTo(before)) < 2, 'no leap');
    assert.ok(Math.abs(dir.dot(flat)) < 1e-6, 'its flat square to it');
    before = dir.clone();
    if (step === 20) {
      assert.ok(degrees(dir.angleTo(goal)) < 0.1, 'there at the end');
      assert.ok(degrees(flat.angleTo(goalFlat)) < 0.1, 'turned as it is to be');
    }
  }
});
