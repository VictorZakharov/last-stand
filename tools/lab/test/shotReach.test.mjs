// What a drawn shot would strike, as an AI hero's brain weighs it (src/combat/shotReach.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { sharesStruck, shotWorth } from '../../../src/combat/shotReach.ts';

const PLAIN = { damage: 100, range: 20, draw: 1, castTime: 1 };
const THROUGH = { ...PLAIN, falloff: [1, 0.8, 0.6, 0.4] };
const FAN = { ...PLAIN, missiles: 5, spread: 0.1 };
/** A foe `far` m ahead, `aside` m to the side. */
const foe = (far, aside = 0) => ({ dx: aside, dz: far, radius: 0.3 });

test('a plain arrow strikes the first foe in its way, once', () => {
  assert.equal(sharesStruck(PLAIN, 0, [foe(8), foe(10)]), 1);
  assert.equal(sharesStruck(PLAIN, 0, [foe(8, 1)]), 0);
});

test('an arrow that goes through deals each foe in line its share, in the order they stand', () => {
  assert.equal(sharesStruck(THROUGH, 0, [foe(12), foe(5), foe(9, 0.1)]), 1 + 0.8 + 0.6);
  const five = [3, 5, 7, 9, 11].map((far) => foe(far));
  assert.ok(Math.abs(sharesStruck(THROUGH, 0, five) - 3.2) < 1e-9);
});

test('a foe behind him, past the range or at the arrow\'s edge is none of its foes', () => {
  assert.equal(sharesStruck(THROUGH, 0, [foe(-4), foe(25), foe(6, 0.29)]), 0);
});

test('a fan is worth its arrows up close, one of them far off', () => {
  assert.equal(sharesStruck(FAN, 0, [foe(1.1)]), 5);
  assert.equal(sharesStruck(FAN, 0, [foe(12)]), 1);
  assert.equal(sharesStruck(FAN, 0, [foe(10), foe(10, 1), foe(10, -1)]), 3);
});

test('a shot\'s worth is what it deals a second, at its full draw', () => {
  assert.equal(shotWorth(PLAIN, 0, [foe(8)]), 50);
  assert.equal(shotWorth({ ...THROUGH, fullBonus: 0.5 }, 0, [foe(8), foe(9)]), 135);
});

test('a piercing shot scores in falloff order even if the bodies arrive in reverse', () => {
  const shot = { ...THROUGH, falloff: [1, 0.125, 0.03] };
  const bodies = [foe(20), foe(18), foe(7), foe(7), foe(0), foe(9, 0.24), foe(21)];
  assert.equal(sharesStruck(shot, 0, bodies), 1 + 0.125 + 0.03 + 0.03);
  assert.equal(sharesStruck(shot, 0, bodies.toReversed()), sharesStruck(shot, 0, bodies));
});
