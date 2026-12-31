import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roadGaze } from '../../../src/world/castle/freightLook.ts';

test('the driver scans the verge and lead across three road loops without restarting his looks', () => {
  const gaze = roadGaze(), dt = 1 / 60;
  let last = 0, down = 0, side = 0;
  const ends: number[] = [];
  for (let i = 0; i <= 120 * 60; i++) {
    const { angle, hold } = gaze(i * dt, dt, i === 0, 0, 0, Math.PI);
    assert.equal(hold, 0);
    assert.ok(Math.abs(angle - last) <= 2.66 * dt);
    if (i && i % 2400 === 0) {
      assert.ok(Math.abs(angle - last) < 0.01);
      ends.push(angle);
    }
    down = Math.min(down, angle);
    side = Math.max(side, angle);
    last = angle;
  }
  assert.ok(down < -0.55 && side > 0.35 && Math.max(...ends) - Math.min(...ends) > 0.03);
});

test('the waiting driver stays over one shoulder at the rear seam, follows the escort and settles', () => {
  for (const yaw of [0.8, Math.PI, 3.4]) for (const sign of [-1, 1]) {
    const gaze = roadGaze(), dt = 1 / 30;
    let last = 0;
    for (let i = 0; i <= 180; i++) {
      const angle = yaw + sign * (i < 40 ? 2.8 : i < 90 ? Math.PI + 0.25 * Math.sin(i) : -1.2);
      const at = { x: -7 + 9 * Math.sin(angle), z: 5 + 9 * Math.cos(angle) };
      const pose = gaze(i * dt, dt, i === 0, -7, 5, yaw, i < 145 ? at : null);
      assert.ok(Math.abs(pose.angle - last) < 2.66 * dt && Math.abs(pose.turn) < 0.71);
      if (i >= 40 && i < 90) assert.equal(pose.angle, sign * 1.9);
      if (i === 140) assert.ok(Math.abs(pose.angle + sign * 1.2) < 0.001);
      if (i === 180) assert.ok(!pose.hold && Math.abs(pose.angle) < 0.75);
      last = pose.angle;
    }
    assert.equal(gaze(6, 0, false, -7, 5, yaw, { x: 2, z: 11 }).angle, last);
    assert.equal(gaze(0, 0, true, -7, 5, yaw).angle, 0);
  }
});
