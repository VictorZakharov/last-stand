import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BayQueue, caravanRound, closedFor, deliveryTime, escortDelivery, returningToYard, supplyRound,
} from '../../../src/world/castle/bayQueue.ts';
import {
  COOK, dayBook, FIRST, GOODS, ISSUE, manifest, pantryAt, pickupAt, RECEIPT, ROUND, roundAt, RUNS, TRANSFER,
} from '../../../src/world/castle/dayBook.ts';
import { WaterCrossing } from '../../../src/world/castle/freightCrossing.ts';
import { DELIVERY } from '../../../src/world/castle/freightRoute.ts';
import { mealAt } from '../../../src/world/castle/kitchenIssue.ts';
import { closingAt, millingAt, startOf, unloading } from '../../../src/world/castle/unload.ts';

const hour = (index: number, time: number) => FIRST + (index * ROUND + time) / 3600;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
const stop = startOf('chest') + 18.4;

test('opening another room either side of the yard clock keeps the chest stopped at its gate', () => {
  for (const offset of [0.15, -0.15]) {
    supplyRound(FIRST, false);
    const at = (s: number) => hour(8, stop + s);
    near(supplyRound(at(-1), true).time, stop - 1);
    near(supplyRound(at(12), true).time, stop);
    supplyRound(at(12 + offset));
    const still = supplyRound(at(12.05), true);
    near(still.time, stop);
    assert.ok(still.time < RECEIPT.chest.weigh);
    near(supplyRound(at(12.15), false).time, stop + 0.1);
  }
});

test('previewing the stores after a long frame cannot dismiss the escort waiting for the night crew', () => {
  let clock = 0;
  escortDelivery(() => clock);
  try {
    const held = caravanRound(22, false, 'awaitCrew');
    assert.equal(held.open, true);
    assert.equal(held.time, 0);
    clock = COOK + 90;
    supplyRound(22);
    assert.equal(deliveryTime(), 0);
    assert.deepEqual(caravanRound(22, false, 'awaitCrew'), held);
    clock += 0.05;
    near(caravanRound(22, false).time, 0.05);
    clock += COOK + 90;
    assert.equal(caravanRound(22, false).open, false);
    assert.equal(deliveryTime(), undefined);
  } finally {
    escortDelivery();
  }
});

test('resuming before the dawn crew has arrived keeps the first cart at the shed', () => {
  const at = (s: number) => hour(0, s);
  const resume = 77;
  assert.equal(supplyRound(at(-300), false).open, false);
  // A visitor who was already here at night still sees the walk to work.
  for (const t of [resume, resume + 0.1, resume + 90]) {
    const waiting = supplyRound(at(t), false, 'awaitCrew');
    assert.deepEqual(waiting, roundAt(FIRST));
    assert.deepEqual(supplyRound(at(t)), waiting);
    assert.equal(mealAt(at(t)).index, RUNS - 1);
  }
  const ready = resume + 90;
  near(supplyRound(at(ready + 0.05), false).time, 0.05);
  // The indoor shifts and pantry must follow the delayed departure too.
  for (const t of [54, RECEIPT.chest.store, pantryAt('basket'), COOK]) {
    const now = at(ready + t);
    near(supplyRound(now).time, t);
    assert.equal(mealAt(now).index, t < COOK ? RUNS - 1 : 0);
  }
  // A new visit instead joins the delivery where it already is.
  supplyRound(at(-300), false);
  assert.deepEqual(supplyRound(at(resume), false), roundAt(at(resume)));
});

test('a skipped frame cannot push the chest or descending bar through a waiting visitor', () => {
  for (const t of [stop, startOf('chest') + closingAt(false, 'chest').start + 0.35]) {
    const line = new BayQueue();
    const before = unloading(0, line.sample(t, true));
    const after = unloading(0, line.sample(t + 2.1, true));
    assert.equal(after.u, before.u);
    assert.equal(after.gate, before.gate);
    near(line.sample(t + 2.2, false), t + 0.1);
    near(line.sample(60, false), 60);
    near(line.sample(80, true), 80);
  }
});

test('spending dawn in the stores rejoins the day already in progress, unlike a suspended yard', () => {
  const at = (t: number) => hour(0, t);
  supplyRound(at(-300), false);
  supplyRound(at(75));
  assert.equal(returningToYard(), false);
  const cellar = supplyRound(at(76), 'indoors');
  assert.equal(returningToYard(), true);
  near(supplyRound(at(77)).time, cellar.time + 1);
  assert.equal(returningToYard(), true);
  near(supplyRound(at(77), false).time, cellar.time + 1);
  assert.equal(returningToYard(), false);
});

test('a visitor who stays after the bar shuts still holds the next load on a long frame', () => {
  for (const goods of ['sack', 'barrel', 'basket'] as const) {
    supplyRound(FIRST);
    const start = startOf(goods);
    supplyRound(hour(8, start - 19), true);
    const late = hour(8, COOK + 1);
    near(supplyRound(late, true).time, start + 18.4);
    assert.equal(mealAt(late).index, 7);
  }
});

test('a late basket cannot skip the drover checking the harness or backing out of the bay', () => {
  for (const [index, wait] of [[8, 10], [9, 10], [8, ROUND + 20], [RUNS - 1, 6.5 * 3600]]) {
    const at = (t: number) => hour(index, t) % 24;
    const mark = startOf('basket') + (manifest(index, 'basket').rejected ? 30 : 25.5);
    supplyRound(FIRST);
    near(supplyRound(at(mark), true).time, mark);
    near(supplyRound(at(mark + wait), true).time, mark);
    // The final porter is home at 311. The drover still takes the strap
    // at 319, turns at 328.15 and walks the cart back through the shed.
    const hz = 30;
    for (let frame = 310 * hz; frame <= DELIVERY.gone * hz; frame++) {
      const t = frame / hz;
      const yard = supplyRound(at(t + wait), false);
      assert.equal(yard.index, index);
      near(yard.time, t);
    }
    const owed = Math.max(0, wait - 18);
    for (let t = DELIVERY.gone + wait + 0.25; t < ISSUE + owed; t += 0.25) supplyRound(at(t), false);
    for (const t of [ISSUE, pickupAt('basket'), pantryAt('basket'), COOK - 0.01, COOK]) {
      const visit = at(t + owed);
      const room = supplyRound(visit, 'indoors');
      assert.equal(room.index, index);
      near(room.time, t);
      assert.deepEqual(dayBook(index, room.time), dayBook(index, t));
      assert.equal(mealAt(visit).index, t < COOK ? index - 1 : index);
    }
  }
});

test('basket recovery cannot snap either porter onto a turning mill', () => {
  for (const hz of [24, 30, 60]) for (const wait of [4, 10, 18]) {
    const queue = new BayQueue();
    const stop = startOf('basket') + 30;
    queue.sample(stop, true, true);
    queue.sample(stop + wait, true, true);
    let previous = queue.sample(DELIVERY.gone + wait, false, true);
    near(previous, DELIVERY.gone);
    const turns = [0, 0];
    let recovered = false;
    for (let frame = 1; frame <= 50 * hz; frame++) {
      const now = queue.sample(DELIVERY.gone + wait + frame / hz, false, true);
      if (now - previous > 1) recovered = true;
      for (const i of [0, 1]) {
        const a = millingAt(previous, i), b = millingAt(now, i);
        const grip = b?.grip ?? 0;
        assert.ok(Math.abs(grip - (a?.grip ?? 0)) * hz < 1.1, 'porter ' + i + ' jumped onto the crank at ' + now);
        const turn = (b?.angle ?? 0) - (a?.angle ?? 0);
        if (turn > 0) {
          assert.equal(grip, 1);
          assert.ok(turn * hz < 4.1);
          turns[i] += turn;
        }
      }
      previous = now;
    }
    assert.ok(recovered);
    for (const angle of turns) assert.ok(angle >= 11.9 * Math.PI, 'missing first full spell at the mill');
  }
});

test('basket recovery waits for the reserve transfer and keeps a separate delay on the water crossing', () => {
  const queue = new BayQueue(), lane = new WaterCrossing();
  const yard = (t: number) => queue.sample(t, false, true, lane.brake);
  const mark = startOf('basket') + 30;
  queue.sample(mark, true, true);
  queue.sample(mark + 10, true, true);
  near(yard(321), 311);
  near(yard(321.25), 311.25);
  near(yard(354), 344);
  lane.observe(-24.18, -17.68, true);
  near(yard(361), 344);
  lane.observe(-24.18, -17.68, false);
  for (let i = 1; i <= 8; i++) yard(361 + i / 4);
  const crossing = queue.delay;
  assert.ok(crossing >= 7);
  for (let t = DELIVERY.gone; t <= ISSUE - 24.25; t += 0.25) near(yard(t + crossing + 10), t);
  near(yard(ISSUE - 24 + crossing + 10), ISSUE - 14);
  near(yard(ISSUE + crossing), ISSUE);
});

test('the same basket wait gives the same kitchen clock even when the return is skipped', () => {
  for (const [index, wait] of [[8, 10], [9, 10], [8, ROUND + 20]]) {
    for (const route of ['watch', 'skip', 'stores', 'forecast']) {
      const mark = startOf('basket') + (manifest(index, 'basket').rejected ? 30 : 25.5);
      const owed = Math.max(0, wait - 18);
      const at = (s: number) => hour(index, s + wait);
      supplyRound(FIRST);
      // Enter just before the stop. Only the part spent standing counts.
      supplyRound(hour(index, mark - 0.2), true);
      near(supplyRound(at(mark), true).time, mark);
      near(supplyRound(at(310), false).time, 310);
      if (route === 'watch') {
        near(supplyRound(at(311), false).time, 311);
        near(supplyRound(at(311.25), false).time, 311.25);
      }
      if (route !== 'forecast') near(supplyRound(at(330), route === 'stores' ? 'indoors' : false).time, 330);
      for (const t of [ISSUE, pantryAt('basket'), COOK - 0.01, COOK]) {
        const now = hour(index, t + owed);
        const round = supplyRound(now, route === 'forecast' ? undefined : 'indoors');
        assert.deepEqual(round, { index, time: t, open: true }, route);
        assert.equal(mealAt(now).index, t < COOK ? index - 1 : index);
      }
      if (wait > ROUND) {
        const next = hour(index, COOK + 3 + owed);
        assert.deepEqual(supplyRound(next, false), { index: index + 1, time: 1, open: true }, route);
      }
    }
  }
});

test('separate entry and lowering holds share one basket break', () => {
  for (const rejected of [false, true]) {
    const queue = new BayQueue();
    const entry = startOf('basket') + 18.4;
    const lowering = startOf('basket') + closingAt(rejected, 'basket').start + 0.35;
    queue.sample(entry, true, rejected);
    near(queue.sample(entry + 6, true, rejected), entry);
    near(queue.sample(lowering + 6, false, rejected), lowering);
    near(queue.sample(lowering + 6, true, rejected), lowering);
    near(queue.sample(lowering + 20, true, rejected), lowering);
    near(queue.delay, 2);
    near(queue.projected(ISSUE + 2), ISSUE);
    near(queue.sample(COOK + 2, 'indoors'), COOK);
  }
});

test('a skipped basket break leaves the dawn and water delays on the kitchen clock', () => {
  for (const watch of [false, true]) {
    const queue = new BayQueue(), lane = new WaterCrossing();
    const yard = (t: number) => queue.sample(t, false, true, lane.brake);
    near(queue.sample(7, false, false, 'awaitCrew'), 0);
    near(yard(274), 267);
    near(queue.sample(274, true, true), 267);
    near(queue.sample(284, true, true), 267);
    near(yard(327), 310);
    if (watch) {
      near(yard(328), 311);
      near(yard(328.25), 311.25);
    }
    near(yard(361), 344);
    lane.observe(-24.18, -17.68, true);
    near(yard(366), 344);
    near(queue.delay, 12);
    near(queue.sample(ISSUE + 12, 'indoors'), ISSUE);
    near(queue.sample(COOK + 12, 'indoors'), COOK);
  }
});

test('moving indoors before the cart returns preserves the meal and next delayed departure', () => {
  const wait = ROUND + 20;
  const at = (t: number) => hour(8, t + wait);
  supplyRound(FIRST);
  supplyRound(hour(8, 267), true);
  near(supplyRound(at(267), true).time, 267);
  near(supplyRound(at(311), false).time, 311);
  near(supplyRound(at(311.25), false).time, 311.25);
  near(supplyRound(at(331), 'indoors').time, 331);
  near(supplyRound(at(415)).time, 415);
  assert.equal(mealAt(at(COOK - 18 - 0.01)).index, 7);
  assert.equal(mealAt(at(COOK - 18)).index, 8);
  const next = at(COOK - 18 + 3);
  assert.deepEqual(supplyRound(next), { index: 9, time: 1, open: true });
  assert.deepEqual(supplyRound(next, 'indoors'), { index: 9, time: 1, open: true });
});

test('remaining at the gate between consignments holds the next chest, not the previous meal', () => {
  supplyRound(FIRST);
  supplyRound(hour(8, 350), true);
  const late = hour(9, COOK + 1);
  const next = supplyRound(late, true);
  assert.equal(next.index, 9);
  near(next.time, stop);
  assert.equal(mealAt(late).index, 8);
});

test('the train brakes at the crossing and cannot jump through the carrier on a long frame', () => {
  for (const second of [30, 345]) {
    const at = (offset: number) => hour(8, second + offset);
    // Start a fresh visit for each crossing. A preview cannot reset the brake.
    supplyRound(FIRST - 1, false);
    const steps: number[][] = [];
    const brake = (shown: number, dt: number) => {
      steps.push([shown, dt]);
      return 0.5;
    };
    near(supplyRound(at(0), false, brake).time, second);
    near(supplyRound(at(0.2), false, brake).time, second + 0.1);
    near(supplyRound(at(2.2), false, brake).time, second + 0.1);
    near(supplyRound(at(2.2)).time, second + 0.1);
    near(supplyRound(at(2.4), false, () => 1).time, second + 0.3);
    assert.equal(steps.length, 2);
    near(steps[1][0], second + 0.1);
    near(steps[1][1], 2);
  }
});

// Enter before the bearers arrive. They stop between frames, before the game
// spends several minutes at the gate. Change rooms just after walking away.
function obstruct(index: number, until: number) {
  const at = (seconds: number) => hour(index, seconds);
  supplyRound(FIRST);
  supplyRound(at(75), true);
  near(supplyRound(at(75.5), true).time, stop);
  const still = supplyRound(at(until), true);
  assert.equal(still.index, index);
  near(still.time, stop);
  near(supplyRound(at(until + 0.25), false).time, stop + 0.25);
  return (phase: number) => at(until + phase - stop);
}

test('a late kitchen lift crosses the half hour, then the next team starts at the shed', () => {
  const at = obstruct(8, 1337);
  const before = supplyRound(hour(8, ROUND - 0.05));
  const after = supplyRound(hour(9, 0.05));
  assert.equal(before.index, 8);
  assert.equal(after.index, 8);
  near(after.time - before.time, 0.1);
  assert.equal(mealAt(at(COOK - 0.1)).index, 7);
  assert.equal(mealAt(at(COOK + 0.1)).index, 8);
  const next = supplyRound(at(COOK + 3), false);
  assert.equal(next.index, 9);
  assert.ok(next.time >= 0 && next.time <= 3);
  near(supplyRound(at(COOK + 4)).time, next.time + 1);
  assert.deepEqual(supplyRound(11), roundAt(11));
});

test('returning to a paused carrier cannot undo a cooked meal, even across the next bell', () => {
  for (const late of [false, true]) {
    const water = new WaterCrossing();
    const at = late ? obstruct(8, 1337) : (t: number) => hour(0, t);
    const index = late ? 8 : 0;
    if (!late) {
      supplyRound(FIRST);
      supplyRound(at(280), false, water.brake);
    }
    water.observe(-20, -10, true);
    const served = at(COOK + 1);
    assert.equal(roundAt(served).index, index + Number(late));
    // Keep room ticks the lift before the cook reads its ledger.
    assert.deepEqual(supplyRound(served, 'indoors'), { index, time: COOK + 1, open: true });
    assert.equal(mealAt(served).index, index);
    const home = at(COOK + 1.25);
    const yard = supplyRound(home, false, water.brake);
    assert.equal(mealAt(home).index, index);
    assert.deepEqual(yard, { index, time: COOK + 1.25, open: true });
    if (late) assert.deepEqual(supplyRound(at(COOK + 3), false), { index: 9, time: 1, open: true });
  }
});

test('indoor receipts survive another absence while yard forecasts still respect a live crossing', () => {
  const water = new WaterCrossing();
  const at = (t: number) => hour(2, t);
  supplyRound(FIRST);
  supplyRound(at(25), false, water.brake);
  water.observe(-20, -10, true);
  // Looking ahead from the pump must not release the cart.
  near(supplyRound(at(31)).time, 31);
  near(supplyRound(at(31), false, water.brake).time, 25);
  const arrival = RECEIPT.barrel.store + TRANSFER.rack;
  const cellar = supplyRound(at(arrival + 6), 'indoors');
  near(cellar.time, arrival);
  const yard = supplyRound(at(385), false, water.brake);
  near(yard.time, 379);
  assert.deepEqual(dayBook(yard.index, yard.time).barrel, dayBook(cellar.index, cellar.time).barrel);
});

test('an indoor visit clears stale gate occupancy, then the new visitor holds the next load', () => {
  const at = (t: number) => hour(2, t);
  supplyRound(FIRST);
  supplyRound(at(70), true);
  near(supplyRound(at(76), true).time, stop);
  const delay = 76 - stop;
  near(supplyRound(at(80), 'indoors').time, 80 - delay);
  const next = startOf('sack') + 18.4;
  near(supplyRound(at(next - 5), true).time, next - 5 - delay);
  near(supplyRound(at(next + 5), true).time, next);
  near(supplyRound(at(next + 5.25), false).time, next + 0.25);
});

test('a persistent obstruction cannot erase intervening consignments', () => {
  const at = obstruct(8, ROUND * 2);
  assert.equal(supplyRound(at(COOK - 1)).index, 8);
  assert.equal(supplyRound(at(COOK + 5)).index, 9);
  assert.equal(supplyRound(at(2 * COOK + 10)).index, 10);
  assert.deepEqual(supplyRound(10.5), roundAt(10.5));
});

test('all 24 delayed consignments issue and cook exactly once across room visits', () => {
  // A prolonged blockage leaves every team waiting behind the one before it.
  // The last finishes after midnight, with time to spare before morning.
  const at = obstruct(0, 17 * 3600);
  const marks = GOODS.flatMap(load => [RECEIPT[load].weigh, RECEIPT[load].store + TRANSFER.rack,
    pickupAt(load), pantryAt(load)]).sort((a, b) => a - b);
  for (let i = 0; i < RUNS; i++) {
    for (const t of [...marks, COOK - 0.001, COOK]) {
      const visit = at(i * (COOK + 2) + t) % 24;
      const phase = supplyRound(visit);
      assert.equal(phase.index, i);
      assert.deepEqual(dayBook(phase.index, phase.time), dayBook(i, t));
      assert.equal(mealAt(visit).index, t < COOK ? (i || RUNS) - 1 : i);
      assert.deepEqual(supplyRound(visit, false), phase);
    }
  }
  assert.equal(supplyRound(at(RUNS * (COOK + 2)) % 24).open, false);
});

test('the last basket can land after the yard closes without starting a night shift', () => {
  const at = obstruct(RUNS - 1, 1337);
  const last = supplyRound(18);
  assert.equal(last.index, RUNS - 1);
  assert.equal(last.open, true);
  assert.equal(mealAt(at(COOK - 0.1)).index, RUNS - 2);
  assert.equal(mealAt(at(COOK + 0.1)).index, RUNS - 1);
  assert.equal(supplyRound(at(COOK + 4)).open, false);
  assert.deepEqual(supplyRound(FIRST), roundAt(FIRST));
});

test('a late final requisition survives midnight, then dawn opens a fresh book', () => {
  const at = obstruct(RUNS - 1, 6.5 * 3600 - 60);
  const midnight = supplyRound(0);
  assert.equal(midnight.index, RUNS - 1);
  near(midnight.time, stop + 60);
  assert.equal(mealAt(at(COOK - 0.001) % 24).index, RUNS - 2);
  assert.equal(mealAt(at(COOK) % 24).index, RUNS - 1);
  assert.equal(supplyRound(at(COOK + 2) % 24).open, false);
  assert.deepEqual(supplyRound(FIRST, false), roundAt(FIRST));
});

test('the departing crews keep the same clock at sunset and after a late final handover', () => {
  near(closedFor(supplyRound(17.999)), -1);
  near(closedFor(supplyRound(18)), 0);
  near(closedFor(supplyRound(0.5)), 6.5 * 3600);
  const at = obstruct(RUNS - 1, 6.5 * 3600 - 60);
  const visit = (s: number) => at(COOK + 2 + s) % 24;
  near(closedFor(supplyRound(visit(-0.001))), -1);
  near(closedFor(supplyRound(visit(0))), 0);
  near(closedFor(supplyRound(visit(3), false)), 3);
  near(closedFor(supplyRound(visit(12.25))), 12.25);
  near(closedFor(supplyRound(FIRST)), -1);
  near(closedFor(supplyRound(18.25)), 900);
});
