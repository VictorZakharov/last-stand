// How far a hero's trunk leans as he attacks on the move, and how it sways as he runs from side to side
// (`page/strideLean.ts`), on bodies made up for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { judgeLean, judgeSways, leanOf, leantOver, mostAside, swayedOver, swaysOf } from '../page/strideLean.ts';

/** A body whose head is `x` and `z` of its hips and 60 cm over them (m), facing `facing` (rad). */
const body = (x, z = 0, facing = 0) => ({ hips: { x: 1, y: 1, z: 2 }, head: { x: 1 + x, y: 1.6, z: 2 + z }, facing });
const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 0.01, `${value} is not ${wanted}`);

test('a trunk leans ahead and to a side by the way it faces', () => {
  near(leanOf(body(0.6)).left, 45);
  near(leanOf(body(0.6)).ahead, 0);
  near(leanOf(body(0, 0.6)).ahead, 45);
  near(leanOf(body(0.6, 0, Math.PI / 2)).ahead, 45);
  near(leanOf(body(0.6, 0, Math.PI / 2)).left, 0);
});

test('the furthest lean to either side, its frame, and how many are past the limit', () => {
  const { by, at, past } = mostAside([body(0), body(-0.2), body(0.05), body(0.15), body(0, 0.4)], 12);
  near(by, 18.43);
  assert.deepEqual([at, past], [1, 2]);
});

test('leaning too far to a side is a fault only as he attacks, and the planted one is caught', () => {
  const upright = [body(0), body(0.05), body(0, 0.3)];
  assert.equal(judgeLean('he', upright, true).faults.length, 0);
  assert.equal(judgeLean('he', leantOver(upright), true).faults.length, 1);
  assert.equal(judgeLean('he', leantOver(upright), false).faults.length, 0);
});

test('one whose blows throw him about is judged by what his run leans him', () => {
  const struck = [body(0.3), body(-0.25)].map((frame, at) => ({ ...frame, byRun: at ? -4 : 3 }));
  assert.equal(judgeLean('he', struck, true).faults.length, 0);
  assert.equal(judgeLean('he', struck.map((frame) => ({ ...frame, byRun: 8 })), true).faults.length, 1);
  assert.equal(judgeLean('he', leantOver(struck), true).faults.length, 1);
});

/** A body swaying `far` (m, at the head) to either side, there and back in `every` frames. */
const swaying = (far, every, count = 120) =>
  Array.from({ length: count }, (_, at) => body(far * Math.sin((2 * Math.PI * at) / every)));

test('each sway from one side to the other is read, how far and how quickly', () => {
  const sways = swaysOf(swaying(0.1, 40));
  assert.equal(sways.length, 5);
  near(sways[0].by, 2 * 9.462);
  near(sways[0].pace, (2 * 9.462 * 60) / 20);
  assert.equal(sways[0].at, 30);
  assert.equal(swaysOf(Array(60).fill(body(0.1))).length, 0);
});

test('a slow sway passes, a quick one is a fault, and a small quick one is his stride\'s', () => {
  assert.equal(judgeSways('he', swaying(0.15, 96, 240)).faults.length, 0);
  assert.equal(judgeSways('he', swaying(0.15, 36)).faults.length, 1);
  assert.equal(judgeSways('he', swaying(0.03, 20)).faults.length, 0);
});

test('the planted swaying is caught on a body that runs upright', () => {
  assert.equal(judgeSways('he', swayedOver(Array(100).fill(body(0)))).faults.length, 1);
});
