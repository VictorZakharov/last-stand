import assert from 'node:assert/strict';
import test from 'node:test';
import {
  armouryLoad, COOK, dayBook, DISPATCH, GOODS, KITS, manifest, orderFor, pickupAt, RECEIPT, requisition,
  ROUND, RUNS, SENT, TRANSFER,
} from '../../../src/world/castle/dayBook.ts';
import { equipmentAt, EXCHANGE, quartermaster } from '../../../src/world/castle/quartermaster.ts';

test('dispatch calls both bearers before a single crate leaves the rack', () => {
  for (let i = 0; i < RUNS; i++) {
    const before = quartermaster(i, DISPATCH - 0.01);
    const called = quartermaster(i, DISPATCH);
    assert.match(called.task, /Dispatch/);
    assert.match(called.recent[0].text, /porters/);
    assert.deepEqual(called.stock, before.stock);
    assert.doesNotMatch(quartermaster(i, pickupAt('chest')).task, /Dispatch/);
    assert.equal(quartermaster(i, DISPATCH - 0.01), before);
  }
});

test('Bram revises orders on discovery, never by looking at a future loss', () => {
  const i = 8; // torn flour and a broken oil seal in the same consignment
  const before = quartermaster(i, RECEIPT.sack.weigh - 0.01);
  const split = quartermaster(i, RECEIPT.sack.weigh);
  const rejected = quartermaster(i, RECEIPT.basket.weigh);
  assert.equal(before.stock[1].ordered, 19);
  assert.equal(split.stock[1].ordered, 23);
  assert.equal(before.stock[3].ordered, 5);
  assert.equal(split.stock[3].ordered, 5);
  assert.equal(rejected.stock[3].ordered, 6);
  assert.notDeepEqual(before.orders[2], rejected.orders[2]);
  assert.deepEqual(before.orders.map(o => o.round), [9, 10, 11]);
  assert.ok(before.recent.every(e => !/Torn|refused/.test(e.text)));
  assert.match(split.recent[0].text, /Torn/);
  assert.match(rejected.recent[0].text, /refused/);
  assert.equal(quartermaster(i, RECEIPT.sack.weigh - 1), before);
  assert.deepEqual(quartermaster(i, 0).orders[0], quartermaster(i - 1, COOK).orders[1]);
  assert.equal(quartermaster(0, -1).recent.length, 0);
  assert.equal(quartermaster(0, 0).recent.length, 1);
});

test('orders follow the balance, arrivals agree with the order, and dawn replaces the closed book', () => {
  assert.equal(orderFor(1, 'barrel', 2, 8), 8);
  assert.equal(orderFor(1, 'barrel', 4, 8), 6);
  assert.equal(orderFor(1, 'barrel', 12, 8), 0);
  assert.equal(orderFor(1, 'barrel', 0, 30), SENT.barrel);
  for (let i = 0; i < RUNS; i++) {
    const after = quartermaster(i, RECEIPT.basket.weigh);
    const next = (i + 1) % RUNS;
    assert.equal(after.orders[0].round, next);
    for (const [k, load] of GOODS.entries()) {
      assert.equal(after.stock[k].ordered, manifest(next, load).sent);
      const { meal, other } = requisition(i);
      const b = dayBook(i, COOK)[load];
      const opening = dayBook(i, 0)[load];
      assert.equal(b.cooked - opening.cooked, meal[load]);
      assert.equal(b.other - opening.other, other[load]);
      assert.equal(b.withdrawn - opening.withdrawn, meal[load] + other[load]);
    }
  }
  const closed = quartermaster(RUNS, 0);
  assert.equal(closed, quartermaster(47, ROUND - 0.01));
  assert.equal(closed.orders[0].due, '06:00');
  assert.equal(closed.stock[0].issued, 352);
  // Identical kitchen call, with and without the stable's feed.
  assert.equal(requisition(2).meal.chest, requisition(6).meal.chest);
  assert.equal(manifest(2, 'chest').sent, manifest(6, 'chest').sent + 2);
  assert.equal(manifest(18, 'chest').sent, manifest(6, 'chest').sent + 2);
  assert.equal(quartermaster(0, 0).stock[0].issued, 0);
  assert.equal(dayBook(RUNS, 0).chest.other, 4);
  assert.equal(dayBook(RUNS, 0).sack.other, 4);
  assert.equal(dayBook(RUNS, 0).barrel.other, 4);
  assert.equal(dayBook(RUNS, 0).basket.other, 4);
});

test('every visible tally follows actual stores and withdrawals, including seeks across delayed handovers', () => {
  const marks = GOODS.flatMap(g => [RECEIPT[g].weigh, RECEIPT[g].store + TRANSFER.rack, pickupAt(g)]);
  for (let i = RUNS - 1; i >= 0; i--) {
    for (const mark of marks) for (const t of [mark - 0.001, mark, mark + 0.001]) {
      const page = quartermaster(i, t);
      const book = dayBook(i, t);
      for (const [n, goods] of GOODS.entries()) {
        const line = page.stock[n];
        assert.equal(line.stored, book[goods].stored);
        assert.ok(line.stored >= 0 && line.stored <= 32);
        assert.equal(line.issued, book[goods].withdrawn);
        assert.equal(line.short, Math.max(0, line.target - line.stored));
      }
      for (const line of page.stock) assert.ok(line.ordered >= 0 && line.short >= 0);
    }
  }
});

test('the same quantity is never on a guard, on the hooks and being repaired at once', () => {
  const start = equipmentAt(0, 0);
  const marks = [RECEIPT.chest.store, EXCHANGE.returned, EXCHANGE.issued, EXCHANGE.repaired];
  const capacity = { Swords: 6, Shield: 3, Bracers: 3 };
  for (let i = 0; i < RUNS; i++) {
    for (const m of marks) for (const t of [m - 0.001, m, m + 0.001]) {
      const rack = equipmentAt(i, t);
      const held = t < EXCHANGE.returned || t >= EXCHANGE.issued;
      assert.equal(rack.Swords.issued, held ? 1 : 0);
      assert.equal(rack.Swords.repair, Number(t >= EXCHANGE.returned && t < EXCHANGE.repaired));
      assert.ok(rack.Swords.stored >= 2);
      for (const kit of KITS) {
        const piece = rack[kit];
        const line = quartermaster(i, t).stock.find(s => s.name === kit)!;
        assert.equal(line.stored, piece.stored);
        assert.equal(line.repair, piece.repair);
        assert.equal(line.issued, piece.issued);
        assert.ok(piece.stored >= 0 && piece.stored <= capacity[kit]);
        assert.equal(piece.stored + piece.repair + piece.retired + piece.issued,
          start[kit].stored + start[kit].issued + piece.received);
      }
    }
    const kit = armouryLoad(i);
    if (kit) assert.equal(equipmentAt(i, 104)[kit].stored - equipmentAt(i, 103.99)[kit].stored,
      kit === 'Swords' ? 2 : 1);
  }
  const finish = equipmentAt(RUNS, 0);
  for (const kit of KITS) {
    assert.equal(finish[kit].stored, start[kit].stored);
    assert.equal(finish[kit].received, finish[kit].retired);
  }
});
