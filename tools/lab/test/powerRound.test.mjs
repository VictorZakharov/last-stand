// The reading of a cut across: the one that goes round as its arrow says passes, and each way it once failed is told.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roundFaults } from '../page/powerRound.ts';

const tips = (rounds, out = 1.8, high = 1.2) => rounds.map((round, k) => ({ beat: k / 10, round, out, high }));
const whole = [-100, -85, -60, -30, 0, 30, 60, 85, 100];

test('a cut that goes right round passes', () => assert.deepEqual(roundFaults(tips(whole)), []));
test('one from the other side does too', () => assert.deepEqual(roundFaults(tips(whole.map((round) => -round))), []));
test('one that stops in the first body is told', () => {
  assert.match(roundFaults(tips([-100, -60, -20, 4, 6, 8, 40, 90])).join(), /crept/);
});
test('one that ends short is told',
  () => assert.match(roundFaults(tips([-100, -60, -20, 20, 50])).join(), /whole arrow/));
test('one over his shoulder is told', () => {
  const over = tips(whole);
  over[2] = { ...over[2], out: 0.8, high: 2.2 };
  assert.match(roundFaults(over).join(), /came in.*rose/);
});
