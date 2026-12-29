import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wayLeft } from '../../../src/entities/wayLeft.ts';

/** His way from one bedroom of the Ember & Oak's to the bed in the next, out by a door and in by the other. */
const TO_THE_BED = [[2.31, 4.06], [3.06, 2.81], [3.06, 2.31], [2.31, 1.31], [1.94, 0.81], [-0.44, 0.81], [-0.56, 1.19],
  [-0.19, 4.06]];
const BESIDE_THE_BED = { x: 0.14, z: 4.32 };
/** What the Warrior averages on that way, his corners in it (m/s, 8.6 m in 4.03 s), and how long he may go without
 *  getting on (s, `SIT.lost`). */
const PACE = 2.1;
const LOST = 4;
const FRAME = 1 / 60;

/** The longest (s) `read` goes without falling by 2 cm, over a walk from `start` along `corners` to `end`. */
function longestWithoutGain(start, corners, end, read) {
  const ahead = [...corners, [end.x, end.z]];
  let [x, z] = start;
  let [best, waited, longest] = [Infinity, 0, 0];
  while (ahead.length) {
    const [toX, toZ] = ahead[0];
    const off = Math.hypot(toX - x, toZ - z);
    const step = Math.min(off, PACE * FRAME);
    if (off > 0) {
      x += ((toX - x) / off) * step;
      z += ((toZ - z) / off) * step;
    }
    if (off - step < 1e-6) ahead.shift();
    const now = read(x, z, ahead);
    waited = now < best - 0.02 ? 0 : waited + FRAME;
    best = waited ? best : now;
    longest = Math.max(longest, waited);
  }
  return longest;
}

test('with no way planned, the way left is straight there', () => {
  assert.equal(wayLeft(0, 0, [], { x: 3, z: 4 }), 5);
});

test('the way left goes through every corner in turn', () => {
  assert.equal(wayLeft(0, 0, [[3, 0], [3, 4]], { x: 0, z: 4 }), 10);
});

test('a walk round by the doors is getting on all the way, though the bed comes no nearer', () => {
  const start = [1.99, 4.79];
  const straight = longestWithoutGain(start, TO_THE_BED, BESIDE_THE_BED,
    (x, z) => Math.hypot(BESIDE_THE_BED.x - x, BESIDE_THE_BED.z - z));
  assert.ok(straight > LOST, `straight there he gains nothing for ${straight.toFixed(1)} s`);
  const along = longestWithoutGain(start, TO_THE_BED, BESIDE_THE_BED,
    (x, z, ahead) => wayLeft(x, z, ahead, BESIDE_THE_BED));
  assert.ok(along < 0.1, `along his way he gains nothing for ${along.toFixed(2)} s`);
});
