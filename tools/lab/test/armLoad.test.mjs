import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armLoad, jointLoad, Yield } from '../../../src/entities/models/armLoad.ts';

const p = (x, y = 0, z = 0) => ({ x, y, z });
const origin = p(0);

test('doubling horizontal reach doubles weight torque and quadruples inertia', () => {
  const short = jointLoad(origin, p(0.35), 2);
  const long = jointLoad(origin, p(0.7), 2);
  assert.equal(long.torque, short.torque * 2);
  assert.equal(long.inertia, short.inertia * 4);
  for (const sign of [-1, 1]) {
    const vertical = jointLoad(origin, p(0, sign * 0.7), 2);
    assert.equal(vertical.torque, 0);
    assert.equal(vertical.inertia, long.inertia);
  }
});

test('the three joints have different levers, and a supporting hand relieves the first', () => {
  const hold = (two, end) => armLoad('Maul', two, origin, p(0.3), p(0.6), p(end));
  const extended = hold(false, 1.3), close = hold(false, 0.7), shared = hold(true, 1.3);
  assert.ok(extended.shoulder.torque > extended.elbow.torque);
  assert.ok(extended.elbow.torque > extended.wrist.torque);
  assert.ok(extended.handSpeed < close.handSpeed);
  assert.ok(extended.swingSpeed < shared.swingSpeed);
  assert.equal(shared.wrist.torque, extended.wrist.torque / 2);
});

test('the same sustained load settles at the same rate at 30, 60 and 240 Hz', () => {
  const sample = hz => {
    const joint = new Yield();
    for (let i = 0; i < hz / 10; i++) joint.advance(0.8, 1 / hz);
    const held = joint.angle;
    joint.advance(0.8, 0);
    assert.equal(joint.angle, held);
    for (let i = 0; i < hz / 2; i++) joint.advance(0, 1 / hz);
    assert.ok(joint.angle > 0 && joint.angle < 0.005);
    return held;
  };
  const held = sample(60);
  assert.ok(held > 0.3 && held < 0.8);
  for (const hz of [30, 240]) assert.ok(Math.abs(held - sample(hz)) < 1e-9);
});
