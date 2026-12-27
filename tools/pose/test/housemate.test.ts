import assert from 'node:assert/strict';
import test from 'node:test';
import type { Errand } from '../../../src/world/neighbourDay.ts';
import { listening, lookToward } from '../../../src/world/housemate.ts';

const talk = { x: 0.89, z: -0.14, facing: Math.atan2(0.53, 1.28) };
const door = { x: 1.42, z: 1.14, facing: talk.facing + Math.PI };
const bench = { x: 3.62, z: 0, facing: Math.PI / 2 };
const still = { at: 1, duration: 3, seat: false, speed: 0 };
const a: Errand = { ...still, ...door, task: 'wave', id: 'bram', partner: 'nessa', focus: talk };
const b: Errand = { ...still, ...talk, task: 'listen', id: 'nessa', partner: 'bram', focus: door };

test('A wave needs an attentive housemate, even when two residents stand close together', () => {
  assert.ok(listening(a, b) && listening(b, a));
  for (const peer of [
    null, { ...b, partner: undefined }, { ...b, task: 'rest' as const }, { ...b, speed: 0.3 },
    { ...b, facing: b.facing + Math.PI }, { ...b, focus: undefined }, { ...b, z: -3 }, { ...b, z: 1 },
  ]) {
    assert.equal(listening(a, peer), false);
    if (peer) assert.equal(listening(peer, a), false);
  }
});

test('An offer of help needs a target, and both turn the short way to it', () => {
  const reply: Errand = { ...a, task: 'nod' };
  const point: Errand = { ...b, task: 'point', indicated: bench };
  assert.ok(listening(reply, point) && listening(point, reply));
  assert.equal(listening(reply, { ...point, indicated: undefined }), false);
  assert.equal(listening(a, point), false);
  assert.ok(listening(reply, b));
  for (const side of [-1, 1]) {
    const mirror = (p: typeof talk) => ({ ...p, x: side * p.x, facing: side * p.facing });
    assert.ok(Math.abs(lookToward(mirror(door), mirror(talk))) < 1e-8);
    const yaw = lookToward(mirror(door), mirror(bench)) * side;
    assert.ok(yaw < -1 && yaw > -1.5);
    assert.ok(lookToward(mirror(talk), mirror(bench)) * side > 1);
  }
});
