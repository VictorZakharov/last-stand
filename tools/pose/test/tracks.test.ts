// The pose studio's tracks (tracks.ts), its motions (motion.ts), and an arm's faults (arm.ts): by Node, no page.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { faultsOf, handTwist } from '../arm.ts';
import { readMotion } from '../like.mjs';
import { checkMotion } from '../motion.ts';
import { alignTurns, between, numberAt, stepsCounted, swingAt } from '../tracks.ts';

const MOTIONS = new URL('../motions/', import.meta.url);

test('a track goes through every key, and holds its ends', () => {
  const times = [0, 1, 2.5];
  const values = [0, 4, 6];
  times.forEach((at, k) => assert.ok(Math.abs(numberAt(times, values, at) - values[k]) < 1e-9));
  assert.equal(numberAt(times, values, -1), 0);
  assert.equal(numberAt(times, values, 9), 6);
});

test('it passes a key on its way without stopping, and never past one it turns back at', () => {
  const onWay = [numberAt([0, 1, 2], [0, 1, 2], 0.99), numberAt([0, 1, 2], [0, 1, 2], 1.01)];
  assert.ok(onWay[1] - onWay[0] > 0.015, `it stopped at the key: ${onWay}`);
  for (let t = 0; t <= 3; t += 0.01) {
    const value = numberAt([0, 1, 2, 3], [0, 1, 1, 0], t);
    assert.ok(value <= 1 + 1e-9 && value >= -1e-9, `${value} at ${t}`);
  }
});

test('a swing goes on through a key where one of its numbers turns back, and rests at its ends', () => {
  const [times, places] = [[0, 1, 2], [[0, 0], [1, 1], [0, 2]]];
  const speed = (t: number) => {
    const [before, after] = [swingAt(times, places, t - 0.01), swingAt(times, places, t + 0.01)];
    return Math.hypot(after[0] - before[0], after[1] - before[1]) / 0.02;
  };
  assert.ok(speed(1) > 0.9, `${speed(1)} as it goes through`);
  assert.ok(speed(0) < 0.1);
});

test('a moment between two keys is a share of the way', () => {
  assert.deepEqual(between([0, 2, 4], 3), { from: 1, to: 2, share: 0.5 });
});

test('a turn and its negative are taken as the same turn', () => {
  const turns = [[0, 0, 0, 1], [0, 0, -0.1, -0.99]];
  alignTurns(turns, 0);
  assert.deepEqual(turns[1], [-0, -0, 0.1, 0.99]);
});

test('every motion kept here is sound, and one with a wrong name or keys out of order is refused', () => {
  // (each with what it takes from the motion it's `like`)
  const read = (name: string) => readMotion(fileURLToPath(new URL(name, MOTIONS)));
  for (const name of readdirSync(MOTIONS)) checkMotion(read(name));
  const fire = read('fire-one.json');
  assert.throws(() => checkMotion({ ...fire, armR: [[0, 'nowhere']] }), /no place named nowhere/);
  assert.throws(() => checkMotion({ ...fire, sit: [[1, 0], [0.5, 1]] }), /comes after/);
});

test('an arm twisted behind his back is a fault, and one over the shoulder is none', () => {
  // (the arm that hung the shield in #1688: "when he puts shield behind back he almost breaks his arm")
  assert.deepEqual(faultsOf([77, -71, -76, 90, -84, -60, 13]), ['twisted behind his back']);
  assert.deepEqual(faultsOf([170, 60, 60, 118, -17, 15, 13]), []);
});

test('a hand turned, bent back and bent aside at once is twisted, though each is inside its stop', () => {
  // (the axe held out as he sat down on the log, turned down by the owner: "this twist is not natural")
  const [, , , , ...turns] = [18, 103, 72, 86, 59, -42, -18];
  assert.ok(handTwist(turns) > 0.9, `twisted ${handTwist(turns)}`);
  assert.ok(handTwist([17, -1, -7]) < 0.5);
});

test('steps are counted on, never let fall from one\'s end to none between two frames', () => {
  // (read half way down that fall, his foot was 10 cm up for one frame as he rose with a greataxe)
  const counted = stepsCounted([[7, 0], [7, 0.5], [7, 0.98], [7, 0], [7, 0], [7, 0.6], [7, 0.95], [7, 0]]);
  assert.deepEqual(counted.map(([, step]) => step), [0, 0.5, 0.98, 1, 1, 1.6, 1.95, 2]);
});
