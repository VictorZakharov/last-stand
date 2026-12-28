// A foe thrown off its balance (src/entities/stumble.ts): how far by its bulk and the blow, and that it walks that far.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stumble, stumbleOf, stumbleStun, stumbleTime } from '../../../src/entities/stumble.ts';

const HUSK = { heft: 1, radius: 0.5 };
const BRUTE = { heft: 2.5, radius: 0.9 };
const sent = (foe, strength) => stumbleOf(foe.heft, foe.radius, strength);

test('a small foe goes a few steps, a big one a little on its feet', () => {
  assert.ok(sent(HUSK, 1) > 2 && sent(HUSK, 1) < 3);
  assert.ok(sent(BRUTE, 1) > 0.1 && sent(BRUTE, 1) < 0.6);
});

test('a stronger blow sends it farther and stuns it for longer', () => {
  assert.ok(sent(HUSK, 1) > 2 * sent(HUSK, 0));
  assert.ok(stumbleStun(sent(HUSK, 1), 1) > stumbleStun(sent(HUSK, 0), 0) + 0.7);
});

test('it walks as far as it was sent, and is stunned until it stands', () => {
  const metres = sent(HUSK, 1);
  const stumble = new Stumble({ x: 1, z: 0 }, metres);
  const dt = 1 / 240;
  let walked = 0;
  let took = 0;
  while (!stumble.over) {
    walked += stumble.speed * dt;
    stumble.step(dt);
    took += dt;
  }
  assert.ok(Math.abs(walked - metres) < 0.03, `walked ${walked} of ${metres} m`);
  assert.ok(took < stumbleStun(metres, 1));
  assert.ok(Math.abs(took - stumbleTime(metres)) < 0.01);
  assert.equal(stumble.lean, 0);
});
