import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUICK, WEIGHTY, stepVelocity, timeToSlow } from '../../../src/entities/movement.ts';

const RUN = 5.8;
const FRAME = 1 / 60;
const GRAVITY = 9.81;

/** Seconds from `from` until the body goes `share` of the way it is asked to at a run (m/s along x). */
function secondsTo(from, share, footing) {
  const velocity = { x: from, z: 0 };
  let time = 0;
  while (velocity.x < RUN * share && time < 5) {
    stepVelocity(velocity, { x: RUN, z: 0 }, FRAME, footing);
    time += FRAME;
  }
  return time;
}

test('the Warrior changes speed no faster than boots grip stone', () => {
  assert.ok(Math.max(WEIGHTY.push, WEIGHTY.brake) < GRAVITY);
  for (const [from, goal] of [[0, RUN], [RUN, 0], [RUN, -RUN]]) {
    const velocity = { x: from, z: 0 };
    for (let frame = 0; frame < 120; frame++) {
      const before = { ...velocity };
      stepVelocity(velocity, { x: goal, z: 0 }, FRAME, WEIGHTY);
      assert.ok(Math.hypot(velocity.x - before.x, velocity.z - before.z) / FRAME <= GRAVITY);
    }
  }
});

test('a run turned back goes back the way it came, whatever it drifts by', () => {
  for (const footing of [QUICK, WEIGHTY]) {
    const velocity = { x: RUN, z: 0.1 };
    for (let frame = 0; frame < 120; frame++) {
      stepVelocity(velocity, { x: -RUN, z: 0 }, FRAME, footing);
      assert.ok(Math.abs(velocity.z) <= 0.1, `drifting ${velocity.z}`);
    }
  }
});

test('he takes a moment to start, stop and turn back, and never long enough to feel stuck', () => {
  const start = secondsTo(0, 0.9, WEIGHTY);
  const back = secondsTo(-RUN, 0.9, WEIGHTY);
  const stop = timeToSlow({ x: RUN, z: 0 }, { x: 0, z: 0 }, 0.3, 3, { x: 0, z: 0 }, WEIGHTY);
  assert.ok(start > secondsTo(0, 0.9, QUICK) * 1.4 && start < 0.9, `start ${start}`);
  assert.ok(stop > 0.5 && stop < 1, `stop ${stop}`);
  assert.ok(back < 1.6, `turned back ${back}`);
});
