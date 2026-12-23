// What a hero's swung blow meets (src/combat/blowReach.ts): the cleaves strike by it, an AI hero's brain counts by it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blowMeets, widestSwing } from '../../../src/combat/blowReach.ts';

/** the warrior's Rending Cleave, swung along +z (heading 0) */
const CLEAVE = { range: 3.3, arc: 2.2 };
const RADIUS = 0.4;

test('a foe before him is met out to the blow\'s reach and his own body, no farther', () => {
  assert.equal(blowMeets(CLEAVE, 0, 0, 3.6, RADIUS), true);
  assert.equal(blowMeets(CLEAVE, 0, 0, 3.8, RADIUS), false);
});

test('a foe off to a side is met only within the arc', () => {
  const at = (heading) => blowMeets(CLEAVE, 0, Math.sin(heading) * 2, Math.cos(heading) * 2, RADIUS);
  assert.equal(at(1), true);
  assert.equal(at(-1), true);
  assert.equal(at(1.2), false);
  assert.equal(at(Math.PI), false);
});

const CHOICE = { turns: 5, most: 0.7 };
const FAR = 2.9;
/** a body `FAR` off at a heading */
const at = (heading) => ({ dx: Math.sin(heading) * FAR, dz: Math.cos(heading) * FAR, radius: RADIUS });
const swing = (foe, others, now = null) => widestSwing(CLEAVE, foe, [foe, ...others], now, CHOICE);

test('a swing turns to take in a second foe, and never lets go of its own', () => {
  const { turn, foes } = swing(at(0), [at(1.6)]);
  assert.equal(foes, 2);
  assert.ok(turn >= 0.5 && turn <= 1.1 * CHOICE.most + 1e-9, `turned ${turn}`);
  // (too far round for both: straight at his own)
  assert.deepEqual(swing(at(0), [at(2.4)]), { turn: 0, foes: 1 });
});

test('a swing is kept while no other strikes more, then changed', () => {
  assert.ok(Math.abs(swing(at(0), [at(1.2)], 0.4).turn - 0.4) < 1e-9);
  assert.equal(swing(at(0), [at(-1.2), at(-1.3)], 0.4).foes, 3);
});

test('a foe alone is faced straight, however he swung before', () => {
  for (let heading = 0; heading < 1.1; heading += 0.1) assert.equal(swing(at(heading), [], 0).turn, 0);
});

test('a foe at his elbow is met whichever way he swings', () => {
  assert.equal(blowMeets(CLEAVE, 0, 0, -0.9, RADIUS), true);
  assert.equal(blowMeets(CLEAVE, 0, 0, -1.1, RADIUS), false);
});
