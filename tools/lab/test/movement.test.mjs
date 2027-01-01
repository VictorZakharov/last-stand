import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  QUICK, WEIGHTY, paceAtSolid, paceToStop, roomForSolid, slowForProps, stairPace, stepVelocity, timeToSlow,
} from '../../../src/entities/movement.ts';

const RUN = 5.8;
const FRAME = 1 / 60;
const GRAVITY = 9.81;

test('walk a flight in either direction and run past a kerb or a single drop', () => {
  for (const footing of [QUICK, WEIGHTY]) for (const sign of [-1, 1]) {
    const pos = { x: 0, z: 0 };
    for (const height of [0, 0.18, 2.4]) {
      const goal = { x: 6.2 * sign, z: 0 };
      assert.equal(stairPace(goal, pos, footing, x => x > 0 ? height : 0), false);
      assert.equal(goal.x, 6.2 * sign);
    }
    for (const [tread, rise] of [[0.2, 0.2], [2.9 / 12, 0.2], [0.36, 0.24], [0.4, 0.2]]) {
      for (let edge = 0; edge < tread; edge += 0.02) {
        const goal = { x: 0, z: sign * 6.2 };
        const floor = (_x, z) => Math.floor((z + edge) / tread) * rise;
        assert.ok(stairPace(goal, pos, footing, floor));
        assert.ok(goal.z * sign > 0 && goal.z * sign < 2);
        if (tread < 0.25) assert.ok(goal.z * sign < 0.8);
        const careful = { x: 0, z: sign * 0.5 };
        stairPace(careful, pos, footing, floor);
        assert.equal(careful.z, sign * 0.5);
      }
    }
  }
});

test('steps behind the runner cannot shorten the next stride on flat ground', () => {
  for (const sign of [-1, 1]) for (const d of [0.01, 0.4, 0.8, 1.25, 1.6]) {
    const goal = { x: 0, z: RUN };
    const height = (_x, z) => sign * Math.min(0, Math.floor(z / 0.32)) * 0.16;
    assert.equal(stairPace(goal, { x: 0, z: d }, WEIGHTY, height), false);
    assert.equal(goal.z, RUN);
  }
});

test('a held direction brakes to the first circle at walking and running speeds', () => {
  for (const footing of [WEIGHTY, QUICK]) for (const speed of [2, 6.2, 9]) {
    const reach = roomForSolid(speed, footing);
    assert.ok(Math.abs(paceAtSolid(reach, footing) - speed) < 1e-8);
    for (const dt of [1 / 20, FRAME, 1 / 144]) for (const r of [0.15, 2.6]) {
      const pos = { x: -reach - 1, z: 0 }, v = { x: speed, z: 0 };
      const obstacles = [{ x: 5, z: 0, r: 0.6 }, { x: r + 0.35, z: 0, r }];
      for (let time = 0; time < 4; time += dt) {
        const goal = { x: speed, z: 0 };
        slowForProps(goal, pos, 0.35, footing, obstacles, false);
        const previous = v.x;
        stepVelocity(v, goal, dt, footing);
        pos.x += v.x * dt;
        assert.ok(v.x <= previous + 1e-8 && previous - v.x <= footing.brake * dt + 1e-8);
        if (pos.x >= 0) assert.ok(v.x < 0.05, `hit at ${v.x} m/s from ${speed} m/s`);
        assert.ok(pos.x < 0.005, `past the surface by ${pos.x} at ${speed} m/s`);
      }
      assert.ok(Math.abs(pos.x) < 0.05 && v.x < 0.01);
    }
  }
});

test('preserve sliding, steering away, clear passages, seat clearance and separate floors', () => {
  const circle = { x: 0, z: 0, r: 1 };
  const approach = (x, z, dx, dz, obstacle = circle, relaxed) => {
    const goal = { x: dx, z: dz };
    slowForProps(goal, { x, z }, 0.4, WEIGHTY, [obstacle], false, relaxed);
    return goal;
  };
  assert.deepEqual(approach(-1.4, 0, 4, 3), { x: 0, z: 3 });
  assert.deepEqual(approach(-1.4, 0, -5, 0), { x: -5, z: 0 });
  assert.deepEqual(approach(-2, 1.41, 6, 0), { x: 6, z: 0 });
  assert.deepEqual(approach(-2, 0, 6, 0, { ...circle, aloft: true }), { x: 6, z: 0 });
  assert.ok(approach(-1.4, 0, 4, 0, circle, { circles: [circle], r: 0.1 }).x > 0);
});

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

/** How far past a spot `off` m away a body sent to it at `speed` goes, slowed by `pace(left)`, and how far from it
 *  it ends (m). */
function walkedTo(off, speed, footing, step, pace) {
  const velocity = { x: 0, z: 0 };
  let at = -off;
  let past = 0;
  for (let time = 0; time < 6; time += step) {
    const asked = Math.min(speed, pace(Math.abs(at))) * Math.sign(-at);
    stepVelocity(velocity, { x: asked, z: 0 }, step, footing);
    at += velocity.x * step;
    past = Math.max(past, at);
  }
  return { past, end: Math.abs(at) };
}

test('a hero sent to a spot stops on it, whatever his weight, his speed and the frame rate', () => {
  for (const footing of [QUICK, WEIGHTY]) {
    for (const speed of [5.8, 7, 10]) {
      for (const off of [0.5, 1.5, 4, 12]) {
        for (const step of [1 / 144, FRAME, 1 / 20]) {
          const { past, end } = walkedTo(off, speed, footing, step, (left) => paceToStop(left, footing));
          assert.ok(past < 0.05 && end < 0.02, `${speed} m/s from ${off} m: ${past} m past, ${end} m off at the end`);
        }
      }
    }
  }
  // (slowed over his last metre alone, as he was, the Warrior goes a metre past)
  const before = walkedTo(4, 6.2, WEIGHTY, FRAME, (left) => 6.2 * Math.min(1, left));
  assert.ok(before.past > 0.9, `the old walk: ${before.past} m past`);
});

/** How fast a body running at `speed` goes by a corner 6 m ahead, slowed for it by `pace(left)` (m/s). */
function wentBy(speed, footing, step, pace) {
  const velocity = { x: speed, z: 0 };
  for (let left = 6; left > 0; left -= velocity.x * step) {
    stepVelocity(velocity, { x: Math.min(speed, pace(left)), z: 0 }, step, footing);
  }
  return velocity.x;
}

test('a hero comes to a corner at about what he can turn it at, at any weight, speed and frame rate', () => {
  for (const footing of [QUICK, WEIGHTY]) {
    const corner = Math.sqrt(footing.brake * 0.3);
    for (const speed of [5.8, 7, 10]) {
      for (const step of [1 / 144, FRAME, 1 / 20]) {
        const share = wentBy(speed, footing, step, (left) => paceToStop(left, footing, corner)) / corner;
        assert.ok(share > 0.95 && share < 1.3, `from ${speed} m/s at ${share.toFixed(2)} of it`);
      }
    }
  }
  // (slowed as if he braked at 13 m/s², as every hero was, the Warrior overshot a turret's door and stood at its wall)
  const corner = Math.sqrt(WEIGHTY.brake * 0.3);
  const before = wentBy(6.2, WEIGHTY, FRAME, (left) => Math.sqrt(corner ** 2 + 2 * 13 * left));
  assert.ok(before / corner > 1.5, `the old walk: at ${(before / corner).toFixed(2)} of it`);
});
