// A world-space lunge is already stripped out by cleaveDrive.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { driveOf } from '../page/cleaveSupport.ts';

const point = (z, y = 0) => ({ x: 0, y, z });
function swing(factor) {
  return Array.from({ length: 8 * factor + 1 }, (_, i) => {
    const t = i / (8 * factor);
    return {
      hips: point(0.12 * t), yaw: 0.35 * t,
      shoulders: [point(0.21 * t), point(0)],
      planted: [i < 4 * factor, false],
    };
  });
}

test('the same support interval and motion read alike at both speeds', () => {
  const live = driveOf(swing(1), 1, 1, false);
  assert.ok(live.ok);
  assert.match(live.text, /^67ms/);
  assert.deepEqual(driveOf(swing(4), 1, 4, false), live);
});

test('one boot has to stay down, even when alternating boots cover every sample', () => {
  const steps = swing(1);
  steps.forEach((p, i) => { p.planted = [i % 2 === 0, i % 2 === 1]; });
  assert.equal(driveOf(steps, 1, 1, false).ok, false);
});

test('a belt that catches up at impact is late', () => {
  const steps = swing(4);
  for (const p of steps.slice(0, -1)) p.yaw = 0;
  assert.equal(driveOf(steps, 1, 4, false).ok, false);
});

test('read the attacking shoulder on the low return and keep the hip turn signed', () => {
  const steps = swing(1);
  steps.forEach((p, i) => { p.shoulders[1] = point(0, i * 0.02); });
  assert.equal(driveOf(steps, -1, 1, true).ok, false);
  for (const p of steps) p.yaw *= -1;
  assert.equal(driveOf(steps, -1, 1, false).ok, false);
  assert.ok(driveOf(steps, -1, 1, true).ok);
});
