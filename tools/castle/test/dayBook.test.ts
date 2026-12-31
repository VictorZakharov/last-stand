import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COOK, dayBook, draw, FIRST, GOODS, ISSUE, manifest, pantryAt, pickupAt, RECEIPT, ROUND, roundAt, RUNS, SENT, TRANSFER,
} from '../../../src/world/castle/dayBook.ts';

test('daily schedule includes the final run, closes overnight and reopens at six', () => {
  assert.deepEqual(roundAt(6), { index: 0, time: 0, open: true });
  assert.deepEqual(roundAt(17.5), { index: 23, time: 0, open: true });
  for (const h of [18, 23.999, 0, 5.99]) assert.equal(roundAt(h).open, false);
});

test('visiting at each transfer mark shows exactly the stock at that mark', () => {
  for (let i = 0; i < RUNS; i++) for (const goods of GOODS) {
    const { weigh, store } = RECEIPT[goods];
    for (const mark of [weigh, store + TRANSFER.rack, pickupAt(goods), pantryAt(goods), COOK]) {
      for (const t of [mark - 0.001, mark, mark + 0.001]) {
        const { index, time } = roundAt(FIRST + (i * ROUND + t) / 3600);
        assert.deepEqual(dayBook(index, time)[goods], dayBook(i, t)[goods], `${i} ${goods} at ${t}s`);
      }
    }
  }
});

test('account for every measure through weighing, cellar receipt, kitchen issue and cooking', () => {
  for (let i = 0; i < RUNS; i++) for (const goods of GOODS) {
    const { weigh, store } = RECEIPT[goods];
    const rack = store + TRANSFER.rack, pickup = pickupAt(goods), pantry = pantryAt(goods);
    const amount = dayBook(i, pantry)[goods].kitchen;
    assert.ok(amount > 0 && pantry < COOK);
    for (const t of [0, weigh - 0.01, weigh, store, rack - 0.01, rack, ISSUE, pickup - 0.01, pickup,
      pantry - 0.01, pantry, COOK - 0.01, COOK, ROUND - 1]) {
      const b = dayBook(i, t)[goods];
      const packed = Array.from({ length: i + 1 }, (_, n) => manifest(n, goods).sent);
      assert.ok(packed.every(q => q >= 0 && q <= SENT[goods]));
      assert.equal(b.sent, packed.reduce((a, q) => a + q, 0));
      assert.equal(b.sent + b.opening, b.lost + b.inTransit + b.stored + b.kitchen + b.cooked + b.other);
      assert.ok(b.stored <= 32, 'the visible tally only has 32 counters');
      assert.equal(b.short, 0);
      assert.equal(b.kitchen, t >= pantry && t < COOK ? amount : 0);
      if (t < rack) assert.ok(!b.lots.some(l => l.round === i));
      const inbound = t < weigh ? manifest(i, goods).sent : t < rack ? manifest(i, goods).received : 0;
      assert.equal(b.inTransit, t >= pickup && t < pantry ? amount : inbound);
    }
  }
  const closed = dayBook(RUNS, 0);
  for (const b of Object.values(closed)) assert.equal(b.stored, b.opening);
  assert.equal(closed.sack.lost, 24);
  assert.equal(closed.basket.lost, 24);
});

test('a split sack and rejected oil do not slip back into the stores on a second visit', () => {
  const atDoor = dayBook(8, RECEIPT.basket.weigh);
  assert.equal(dayBook(8, RECEIPT.basket.weigh - 1).basket.inTransit, SENT.basket);
  const delivered = dayBook(8, 340);
  assert.equal(atDoor.basket.inTransit, 0);
  assert.equal(atDoor.basket.stored, delivered.basket.stored);
  assert.equal(delivered.sack.lots.at(-1)?.amount, 20);
  assert.deepEqual(dayBook(8, 340), delivered);
});

test('the cook draws oldest first and cannot spend the same sack twice', () => {
  const lots = [{ round: 5, amount: 2 }, { round: 6, amount: 4 }];
  assert.equal(draw(lots, 3), 3);
  assert.deepEqual(lots, [{ round: 6, amount: 3 }]);
  assert.equal(draw(lots, 8), 3);
  assert.equal(draw(lots, 1), 0);
});
