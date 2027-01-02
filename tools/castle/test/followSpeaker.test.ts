import assert from 'node:assert/strict';
import test from 'node:test';
import { followSpeaker } from '../../../src/game/followSpeaker.ts';

test('Alder stops less than half a metre past his last route update at the rotunda', () => {
  const old = [61.934, -19.77] as const, now = [62.2, -19.8] as const;
  const goal = { x: 59.984, z: -19.77 };
  assert.ok(Math.hypot(goal.x - now[0], goal.z - now[1]) > 2.1);
  assert.equal(followSpeaker({ x: 55, z: goal.z }, goal, old, now, 2.1), false);
  assert.equal(followSpeaker(goal, goal, old, now, 2.1), true);
  assert.equal(followSpeaker(goal, goal, now, now, 2.1), false);
  assert.equal(followSpeaker(goal, goal, old, [61.72, -19.8], 2.1), false);
  assert.equal(followSpeaker(goal, goal, old, [61.934, -19.45], 2.1), false);
});

test('keep following a worker already on the way to a different post', () => {
  const hero = { x: 1, z: 6 }, goal = { x: 0, z: 2 };
  assert.equal(followSpeaker(hero, goal, [0, 0], [0, -0.51], 2.1), true);
  assert.equal(followSpeaker(hero, goal, [0, 0], [0, -0.02], 2.1), false);
});
