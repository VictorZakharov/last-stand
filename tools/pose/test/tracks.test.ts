// The pose studio's tracks (tracks.ts), its motions (motion.ts), and an arm's faults (arm.ts): by Node, no page.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { faultsOf } from '../arm.ts';
import { checkMotion, type Motion } from '../motion.ts';
import { alignTurns, between, numberAt } from '../tracks.ts';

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

test('a moment between two keys is a share of the way', () => {
  assert.deepEqual(between([0, 2, 4], 3), { from: 1, to: 2, share: 0.5 });
});

test('a turn and its negative are taken as the same turn', () => {
  const turns = [[0, 0, 0, 1], [0, 0, -0.1, -0.99]];
  alignTurns(turns, 0);
  assert.deepEqual(turns[1], [-0, -0, 0.1, 0.99]);
});

test('every motion kept here is sound, and one with a wrong name or keys out of order is refused', () => {
  const read = (name: string) => JSON.parse(readFileSync(new URL(name, MOTIONS), 'utf8')) as Motion;
  for (const name of readdirSync(MOTIONS)) checkMotion(read(name));
  const fire = read('fire.json');
  assert.throws(() => checkMotion({ ...fire, armR: [[0, 'nowhere']] }), /no place named nowhere/);
  assert.throws(() => checkMotion({ ...fire, sit: [[1, 0], [0.5, 1]] }), /comes after/);
});

test('an arm twisted behind his back is a fault, and one over the shoulder is none', () => {
  // (the arm that hung the shield in #1688: "when he puts shield behind back he almost breaks his arm")
  assert.deepEqual(faultsOf([77, -71, -76, 90, -84, -60, 13]), ['twisted behind his back']);
  assert.deepEqual(faultsOf([170, 60, 60, 118, -17, 15, 13]), []);
});
