// Who gets a foe several wait for in a Versus run (src/net/musterRoll.ts): a fair roll, weighed toward those who have
// played the weaker foes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foeWorth, meanWorth, oddsOf, rolled } from '../../../src/net/musterRoll.ts';

const husks = { worth: 60, seconds: 60 };
const boss = { worth: 600, seconds: 60 };

/** How often each of `played` wins over an even spread of rolls. */
function wins(played, rolls = 10000) {
  const won = played.map(() => 0);
  for (let i = 0; i < rolls; i++) won[rolled(played, (i + 0.5) / rolls)]++;
  return won.map((count) => count / rolls);
}

test('a boss is worth far more than any foe, a champion more than its kind, and no foe less than one', () => {
  assert.equal(foeWorth({ boss: {}, cost: 0 }), 10);
  assert.equal(foeWorth({ cost: 4 }), 4);
  assert.equal(foeWorth({ cost: 4 }, true), 6);
  assert.equal(foeWorth({ cost: 0 }), 1);
});

test('players alike have the same chance', () => {
  assert.deepEqual(oddsOf([husks, husks]), [0.5, 0.5]);
  assert.deepEqual(oddsOf([undefined, undefined, undefined, undefined]), [0.25, 0.25, 0.25, 0.25]);
});

test('who played trash is favoured over who played a boss, who still may win', () => {
  const [trash, rich] = wins([husks, boss]);
  assert.ok(trash > 0.9 && trash < 0.92, `${trash}`);
  assert.ok(rich > 0.08, `${rich}`);
});

test('who has played nothing is favoured as who played only the weakest', () => {
  assert.equal(meanWorth(undefined), 1);
  assert.equal(meanWorth({ worth: 0, seconds: 0 }), 1);
  assert.deepEqual(oddsOf([undefined, husks]), [0.5, 0.5]);
});

test('the average is over the time played: a moment in a husk does not wipe out a boss', () => {
  const after = { worth: boss.worth + 5, seconds: boss.seconds + 5 };
  assert.ok(meanWorth(after) > 9);
});

test('every roll falls on someone, and none on nobody', () => {
  assert.equal(rolled([husks, boss], 0), 0);
  assert.equal(rolled([husks, boss], 0.999999), 1);
  assert.equal(rolled([husks], 1), 0);
  assert.equal(rolled([], 0.5), -1);
});
