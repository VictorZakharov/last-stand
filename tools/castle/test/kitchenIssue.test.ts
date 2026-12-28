import assert from 'node:assert/strict';
import { test } from 'node:test';
import { supplyRound } from '../../../src/world/castle/bayQueue.ts';
import { COOK, dayBook, FIRST, ISSUE, ROUND, RUNS } from '../../../src/world/castle/dayBook.ts';
import { mealAt } from '../../../src/world/castle/kitchenIssue.ts';

test('the kitchen never uses goods still coming from the cellar', () => {
  for (let index = 0; index < RUNS; index++) {
    const hour = (time: number) => FIRST + (index * ROUND + time) / 3600;
    const previous = index || RUNS;
    for (const t of [0, ISSUE, COOK - 0.01]) assert.equal(mealAt(hour(t)).index, previous - 1);
    const meal = mealAt(hour(COOK));
    assert.equal(meal.index, index);
    const before = dayBook(index, COOK - 1);
    const served = supplyRound(hour(COOK), false);
    const after = dayBook(served.index, served.time);
    assert.deepEqual(mealAt(hour(COOK)), meal);
    assert.equal(meal.crock * after.sack.opening, after.sack.stored);
    for (const [vessel, ingredient] of [
      ['chest', 'roots'], ['sack', 'flour'], ['barrel', 'meat'], ['basket', 'oil'],
    ] as const) assert.equal(meal[ingredient], after[vessel].cooked - before[vessel].cooked);
  }
});

test('a torn sack and rejected oil come out of reserve, including on a repeat visit', () => {
  const hour = FIRST + COOK / 3600;
  assert.equal(mealAt(hour).reserveFlour, 3);
  assert.equal(mealAt(hour).crock, 0.25);
  assert.equal(mealAt(hour + 1).reserveOil, 5);
  assert.equal(mealAt(hour + 0.5).reserveOil, 0);
  assert.equal(mealAt(hour + 0.5).reserveFlour, 0);
  assert.deepEqual([0, 1, 2, 3].map(i => mealAt(hour + i * 0.5).crock), [0.25, 0.5, 0.75, 1]);
  assert.equal(mealAt(hour + 1).oil, 5);
  for (const h of [18, 0, 5, 6]) assert.equal(mealAt(h).index, RUNS - 1);
});
