// Exercise the positions given to the final leg solve. The studio and
// stairs lab separately read the solved bones against the stone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HALL_RUN, HALL_STEPS, STEP_RISE, TERRACE } from '../../../src/data/hallTerrace.ts';
import { hallPace, hallStride, type HallStride } from '../../../src/entities/hallSteps.ts';
import { stepVelocity } from '../../../src/entities/movement.ts';
import type { Joints } from '../../../src/entities/models/rig.ts';

function ascent(hz: number, speed: number) {
  const pos = { x: TERRACE.x, z: TERRACE.stairFoot + 2.8 };
  const velocity = { x: 0, z: -speed };
  const j = { root: { userData: {} }, P: { thighL: 0.46, shinL: 0.44, hipW: 0.2 } } as unknown as Joints;
  const placements = new Map<number, number>();
  let climbing = 0;
  const dt = 1 / hz;
  for (let k = 0; k < hz * 10; k++) {
    const goal = { x: 0, z: -speed };
    hallPace(pos, goal);
    stepVelocity(velocity, goal, dt);
    pos.z += velocity.z * dt;
    hallStride(j, pos, velocity, Math.PI, dt, true);
    const step = j.root.userData.hallStride as HallStride | undefined;
    if (pos.z < TERRACE.front - 1) {
      assert.equal(step, undefined);
      assert.equal(placements.size, HALL_STEPS);
      assert.ok(Math.abs(climbing * dt - (speed === 1 ? 4 : 2.5)) < 2 * dt, 'wrong time on stairs');
      return;
    }
    if (pos.z > TERRACE.stairFoot || pos.z < TERRACE.front) continue;
    climbing++;
    assert.ok(step && step.weight > 0.999, 'stable by the first riser');
    let support = false;
    for (const foot of [step.left, step.right]) {
      const toe = TERRACE.stairFoot - foot.z + 0.24;
      const level = Math.max(0, Math.min(HALL_STEPS, Math.ceil(toe / HALL_RUN - 1e-6)));
      const gap = foot.y - level * STEP_RISE;
      assert.ok(gap > -0.0001, 'toe behind riser ' + level + ' at ' + pos.z + ', ' + gap);
      if (Math.abs(gap) > 1e-7) continue;
      support = true;
      if (level && toe < HALL_STEPS * HALL_RUN) {
        const at = placements.get(level);
        if (at === undefined) placements.set(level, foot.z);
        else assert.ok(Math.abs(foot.z - at) < 0.0001, 'planted foot moved');
      }
    }
    assert.ok(support, 'no foot down');
  }
  assert.fail('missed landing');
}
for (const hz of [30, 60, 120]) for (const speed of [1, 7]) {
  test('Hall ascent at ' + hz + ' Hz heading up at ' + speed + ' m/s', () => ascent(hz, speed));
}

test('Crossing, going down, slow analogue input and passing the flight stay at the requested pace', () => {
  const pos = { x: TERRACE.x, z: TERRACE.front + 1 };
  for (const goal of [{ x: 7, z: 0 }, { x: 0, z: 7 }, { x: 0, z: -0.6 }]) {
    const expected = { ...goal };
    hallPace(pos, goal);
    assert.deepEqual(goal, expected);
  }
  const pass = { x: 0, z: -7 };
  hallPace({ ...pos, x: pos.x + TERRACE.stairHalf + 1 }, pass);
  assert.equal(pass.z, -7);
});

test('Releasing the stick mid-flight gives the legs back to the standing pose', () => {
  const j = { root: { userData: {} }, P: { thighL: 0.46, shinL: 0.44, hipW: 0.2 } } as unknown as Joints;
  const pos = { x: TERRACE.x, z: TERRACE.stairFoot - 4.65 * HALL_RUN };
  for (let i = 0; i < 20; i++) hallStride(j, pos, { x: 0, z: -1 }, Math.PI, 1 / 60, true);
  const stride = j.root.userData.hallStride as HallStride;
  assert.equal(stride.weight, 1);
  for (let i = 0; i < 20; i++) {
    const w: number = stride.weight;
    hallStride(j, pos, { x: 0, z: 0 }, Math.PI, 1 / 60, true);
    assert.ok(w - stride.weight >= 0 && w - stride.weight < 0.11);
  }
  assert.equal(stride.weight, 0);
  hallStride(j, pos, { x: 0, z: -1 }, Math.PI, 1 / 60, true);
  assert.ok(stride.weight > 0 && stride.weight < 0.2);
  hallStride(j, pos, { x: 0, z: 0 }, Math.PI, 1 / 60, false);
  assert.equal(j.root.userData.hallStride, undefined);
});
