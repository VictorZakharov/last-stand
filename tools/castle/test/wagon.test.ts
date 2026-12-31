import test from 'node:test';
import assert from 'node:assert/strict';
import { EAST_SILL, keepOnRoad, RAIDS, raidPositions, roadClearance, roadHalf, roadSlope, roadX,
  WAGON_START, WAGON_END } from '../../../src/data/wagon.ts';
import { roadBeacons, roadTrees } from '../../../src/data/wagonWoods.ts';
import { atHandover, WagonTrip } from '../../../src/game/wagonTrip.ts';

test('walking back through the arch slows the team without restarting the escort', () => {
  for (const hz of [20, 60, 120]) {
    const w = new WagonTrip();
    const hero = { x: roadX(WAGON_START), z: WAGON_START };
    w.step(1 / hz, hero, true, 0, true);
    for (let i = 0; i < 18 * hz; i++) w.byVillage(1 / hz, 2);
    const waiting = w.z;
    assert.ok(waiting < WAGON_START && waiting > EAST_SILL - 12);
    assert.equal(w.waiting, true);
    assert.equal(w.speed, 0);
    for (let i = 0; i < 3 * hz; i++) w.byVillage(1 / hz, -15);
    assert.equal(w.z, waiting);
    w.step(1 / hz, { x: w.x, z: w.z + 6 }, true, 0);
    assert.ok(w.z < waiting);
    assert.equal(w.encountered, 0);
    w.step(1 / hz, { x: w.x, z: RAIDS[0].z - 1 }, true, 0);
    w.strike();
    for (let i = 0; i < 4 * hz; i++) w.byVillage(1 / hz, 5);
    assert.equal(w.phase, 'ambush');
    assert.equal(w.health, 92);
    assert.equal(w.encountered, 1);
    assert.equal(w.cleared, 0);
  }
});
import {
  caravanRound, deliveryTime, escortDelivery, returningToYard, supplyRound, visibleFreight,
} from '../../../src/world/castle/bayQueue.ts';

for (const fps of [24, 30, 60]) test('escort moving through forest battles at ' + fps + ' fps', () => {
  const w = new WagonTrip();
  const follow = (foes = 0) => w.step(1 / fps, { x: w.x + 2, z: w.z }, true, foes);
  w.step(0.25, w, true, 0, true);
  for (let i = 0; i < fps * 3; i++) w.step(1 / fps, { x: w.x, z: w.z + 13 }, true, 0);
  assert.equal(w.z, WAGON_START);
  for (const raid of RAIDS) {
    for (let i = 0; i < 45 * fps && w.phase !== 'ambush'; i++) follow();
    assert.ok(Math.abs(w.z - raid.z) < 0.1);
    assert.equal(w.phase, 'ambush');
    w.strike();
    for (let i = 0; i < fps * 2; i++) follow(1);
    assert.ok(w.z < raid.z - 2);
    follow();
  }
  assert.equal(w.cleared, 3);
  assert.equal(w.health, 76);
  for (let i = 0; i < 45 * fps; i++) follow();
  assert.equal(w.phase, 'arrival');
  assert.equal(w.z, WAGON_END);
});

test('the merchant waits at 12m and starts again within 7m, even during a fight', () => {
  const w = new WagonTrip();
  w.step(1, w, true, 0, true);
  for (const [distance, waits] of [[13, true], [10, true], [6, false], [10, false]] as const) {
    const at = w.z;
    for (let i = 0; i < 90; i++) w.step(1 / 60, { x: w.x, z: w.z + distance }, true, 0);
    assert.equal(w.waiting, waits);
    if (!waits) assert.ok(w.z < at);
  }
});

test('scouting ahead or moving off to one side never holds the team', () => {
  const w = new WagonTrip();
  w.step(1, w, true, 0, true);
  for (const [x, z] of [[0, -28], [-19, 0], [20, -18]]) {
    const start = w.z;
    for (let i = 0; i < 60; i++) w.step(1 / 60, { x: w.x + x, z: w.z + z }, true, 0);
    assert.ok(!w.waiting && w.z < start);
  }
});

test('loss is final on foot and when the wagon is destroyed', () => {
  for (const escort of [true, false]) {
    const w = new WagonTrip(escort);
    w.step(0.1, w, true, 0, true);
    for (let i = 0; i < 1600 && w.phase !== 'ambush'; i++) {
      w.step(0.05, { x: w.x, z: w.z - 0.25 }, true, 0);
    }
    assert.equal(w.phase, 'ambush');
    for (let i = 0; i < 13; i++) w.strike();
    assert.equal(w.health, escort ? 0 : 100);
    w.step(0.1, w, escort, 1);
    assert.equal(w.phase, 'lost');
    const where = w.z;
    w.step(12, w, true, 0);
    assert.equal(w.phase, 'lost');
    assert.equal(w.z, where);
    assert.equal(w.health, escort ? 0 : 100);
  }
});

test('a fallen escort cannot regain a healthy wagon at the last bend', () => {
  const w = new WagonTrip();
  w.step(0.1, w, true, 0, true);
  for (let i = 0; i < 3000 && w.z > WAGON_END + 1; i++) w.step(0.05, w, true, 0);
  assert.equal(w.cleared, RAIDS.length);
  assert.equal(w.health, 100);
  w.step(0.05, w, false, 0);
  assert.equal(w.phase, 'lost');
  w.step(10, { x: roadX(WAGON_END), z: WAGON_END }, true, 0);
  assert.equal(w.phase, 'lost');
});

test('the forest can be explored well beyond the cart, with a clear lane through the trees', () => {
  for (let z = WAGON_END - 6; z <= WAGON_START + 9; z += 0.2) for (const x of [-36, 36]) {
    const p = { x, z };
    keepOnRoad(p, 0.4);
    assert.ok(Math.abs(p.x - roadX(p.z)) <= roadHalf(p.z) - 0.3999);
    assert.ok(p.z >= WAGON_END - 1.1 && p.z <= 143.6);
  }
  for (const z of [8, 46, 72, 128]) assert.ok(roadHalf(z) > 17);
  assert.deepEqual(roadBeacons.map(b => b.z), [104, 54, 4]);
  for (const { x, z, r } of [...roadTrees, ...roadBeacons]) assert.ok(Math.abs(x - roadX(z)) - r > 5);
});

test('the loaded wagon can steer every bend without a snap or leaving the height grid', ctx => {
  let peak = 0, peakAt = 0, peakChange = 0, previous = 0;
  for (let i = 0; i <= (EAST_SILL - WAGON_END) * 100; i++) {
    const z = EAST_SILL - i / 100;
    assert.ok(Math.abs(roadX(z)) + roadHalf(z) <= 28, 'woodland outside the foot grid at ' + z);
    const slope = roadSlope(z);
    const curve = (roadSlope(z - 0.01) - roadSlope(z + 0.01)) / 0.02 / Math.hypot(1, slope) ** 3;
    if (Math.abs(curve) > peak) peakAt = z;
    peak = Math.max(peak, Math.abs(curve));
    peakChange = Math.max(peakChange, Math.abs(curve - previous));
    previous = curve;
  }
  ctx.diagnostic('Tightest radius ' + (1 / peak).toFixed(2) + ' m at ' + peakAt.toFixed(2));
  ctx.diagnostic('Largest curvature change ' + peakChange.toFixed(4));
  assert.ok(roadSlope(EAST_SILL) < -1 && roadSlope(125) > 0, 'the road must turn into the wood');
  assert.ok(peak < 1 / 6, 'the bend should sweep through the wood with at least 6 m radius');
  assert.ok(peakChange < 0.002, 'donkey lean jumps at the join');
});

test('the diagonal stockade stops both shoulders but the full arch takes a returning hero', () => {
  const sill = roadX(EAST_SILL);
  for (const r of [0.25, 0.38, 0.5]) {
    for (let z = 115; z <= 146; z += 0.125) for (let x = -27; x < 7; x += 0.25) {
      const p = { x, z };
      keepOnRoad(p, r);
      const across = 0.6 * (p.x - sill) + 0.8 * (p.z - EAST_SILL);
      const inside = -0.8 * (p.x - sill) + 0.6 * (p.z - EAST_SILL);
      assert.ok(inside <= 0.501);
      assert.ok(inside <= -r - 0.319 || Math.abs(across) + r <= 2.551, 'into the stockade at ' + x + ',' + z);
      const again = { ...p };
      keepOnRoad(again, r);
      assert.ok(Math.hypot(p.x - again.x, p.z - again.z) < 1e-5, 'repeated shove at ' + x + ',' + z);
    }
    for (const a of [-2.54 + r, -1, 0, 1, 2.54 - r]) {
      for (let i = -50; i <= 8; i++) {
        const depth = i / 40;
        const x = sill + 0.6 * a - 0.8 * depth, z = EAST_SILL + 0.8 * a + 0.6 * depth;
        const p = { x, z };
        keepOnRoad(p, r);
        assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-6, 'snag at ' + a + ',' + depth);
      }
    }
    for (const x of [-30, 30]) {
      let before = { x, z: 120 };
      keepOnRoad(before, r);
      for (let j = 1; j <= 2300; j++) {
        const p = { x, z: 120 + j / 100 };
        keepOnRoad(p, r);
        assert.ok(Math.abs(before.x - p.x) < 0.05, 'bank jumps at ' + x + ',' + p.z);
        before = p;
      }
    }
  }
});

test('the far bank admits only the width between the bridge parapets', () => {
  const middle = roadX(WAGON_END), r = 0.38;
  for (const side of [-1, 1]) {
    const bank = { x: middle + side * 2.5, z: WAGON_END - 0.3 };
    keepOnRoad(bank, r);
    assert.ok(bank.z >= WAGON_END + r);
    for (let i = -9; i <= 9; i++) {
      const x = middle + side * (1.98 - r), z = WAGON_END + i / 10;
      const p = { x, z };
      keepOnRoad(p, r);
      assert.deepEqual(p, { x, z });
    }
  }
});

test('the navigation grid follows the same shoulders, woodland and bridge as a walking body', () => {
  for (let z = WAGON_END - 1.5; z < EAST_SILL + 3; z += 0.25) {
    for (let x = -28; x < 28; x += 0.25) {
      const clearance = roadClearance(x, z);
      const radius = 0.38, p = { x, z };
      keepOnRoad(p, radius);
      const fits = Math.hypot(p.x - x, p.z - z) < 1e-7;
      assert.equal(clearance + 1e-7 >= radius, fits, 'inconsistent passage at ' + x + ',' + z);
    }
  }
});

test('raiders start in front in the woods and the escort draws more enemies', () => {
  for (const [index, raid] of RAIDS.entries()) for (const lead of [-7, 0, 3]) {
    const party = raidPositions(index, raid.z - lead);
    const ordinary = raidPositions(index, raid.z - lead, false);
    assert.ok(ordinary.length < party.length && ordinary.length > 0);
    assert.ok(!ordinary.some(p => p.looting));
    assert.equal(party.filter(p => p.bow).length, raid.bows);
    assert.equal(party.filter(p => p.looting).length, 1);
    for (const p of party) {
      assert.ok(raid.z - lead - p.z >= 24);
      assert.ok(p.z > WAGON_END + 21 && p.z < WAGON_START - 50);
      const inside = { ...p };
      keepOnRoad(inside, 0.4);
      assert.deepEqual(inside, p);
      for (const q of party) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1);
    }
  }
});

test('an off-road visit to the elder does not summon missed bands at his doorstep or the bridge', () => {
  const traveller = new WagonTrip(false);
  traveller.step(1 / 60, { x: -8.05, z: 65.3 }, true, 0);
  assert.equal(traveller.encountered, 0);
  traveller.step(1 / 60, { x: roadX(64.5), z: 64.5 }, true, 0);
  assert.equal(traveller.encountered, 1);
  assert.equal(traveller.raidIndex, 1);
  traveller.step(1 / 60, { x: roadX(12), z: 12 }, true, 0);
  assert.equal(traveller.encountered, 1);
  assert.equal(traveller.phase, 'escort');
  const returning = new WagonTrip(false, true);
  returning.step(1 / 60, { x: roadX(119), z: 119 }, true, 0);
  assert.equal(returning.encountered, 0);
});

test('falling at the bridge before the handover ends the attempt', () => {
  const w = new WagonTrip(false);
  const step = (z: number, alive = true) => w.step(1 / 30, { x: roadX(z), z }, alive, 0);
  for (let z = WAGON_START; z > WAGON_END; z--) step(z);
  step(WAGON_END);
  assert.equal(w.phase, 'arrival');
  step(WAGON_END, false);
  assert.equal(w.phase, 'lost');
  step(WAGON_END);
  assert.equal(w.phase, 'lost');
});

test('live raiders keep attacking a wagon that has reached the bridge before its escort', () => {
  for (const hz of [20, 60, 120]) {
    const w = new WagonTrip();
    const approach = (behind: number, ready = true) => {
      const z = w.z + behind;
      w.step(1 / hz, { x: w.x + 1.3, z }, true, w.encountered === RAIDS.length ? 1 : 0,
        false, ready && atHandover(z));
    };
    w.step(1 / hz, w, true, 0, true);
    for (let i = 0; i < 160 * hz && w.z > WAGON_END; i++) approach(2);
    assert.equal(w.z, WAGON_END);
    approach(2);
    assert.equal(w.phase, 'ambush');
    w.strike();
    assert.equal(w.health, 92);
    approach(0.5);
    assert.equal(w.phase, 'ambush', 'would cross straight back out of the ward on the next frame');
    approach(0, false);
    assert.equal(w.phase, 'ambush', 'a loading ward must not make the load invulnerable');
    approach(5);
    w.strike();
    assert.equal(w.health, 84);
    assert.equal(w.encountered, RAIDS.length);
    assert.equal(w.cleared, RAIDS.length - 1);
    for (const side of [-1, 1]) {
      const lane = { x: w.x + side * 1.3, z: WAGON_END };
      const p = { ...lane };
      keepOnRoad(p, 0.45);
      assert.deepEqual(p, lane, 'can walk beside the axle to the crossing');
      assert.ok(roadClearance(p.x, p.z) >= 0.45);
    }
    approach(0);
    assert.equal(w.phase, 'arrival', 'reaching the ready ward still lets the team escape');
  }
});

test('walking away during the castle load permits another approach without losing progress', () => {
  const w = new WagonTrip(false);
  const walk = (z: number) => w.step(0.05, { x: roadX(z), z }, true, 0);
  for (let z = WAGON_START; z >= WAGON_END; z--) walk(z);
  assert.equal(w.phase, 'arrival');
  walk(WAGON_END + 4);
  assert.equal(w.phase, 'escort');
  walk(WAGON_END);
  assert.equal(w.phase, 'arrival');
});

test('a night escort remains visible while the porters come outside, including on a return visit', () => {
  let clock = -26;
  escortDelivery(() => clock);
  try {
    const seen = () => visibleFreight(caravanRound(23, false, 'awaitCrew'), false);
    assert.equal(seen(), -26);
    clock = -8;
    assert.equal(seen(), -8);
    clock = 2;
    assert.equal(seen(), 0);
    clock = 17;
    assert.equal(seen(), 0);
    clock = 18;
    assert.equal(visibleFreight(caravanRound(23, false), true), 1);
    assert.equal(returningToYard(), false);
    supplyRound(23, 'indoors');
    assert.equal(returningToYard(), true);
  } finally { escortDelivery(); }
});

test('the bridge inspection, porters and cellar see one delivery, even at night', () => {
  let clock = -30.6;
  escortDelivery(() => clock);
  try {
    for (clock of [-30.6, -21, -10, 0, 52, 83, 104]) {
      const yard = caravanRound(22, false);
      assert.equal(yard.index, 0);
      assert.equal(yard.time, clock);
      assert.equal(deliveryTime(), clock);
      assert.deepEqual(yard, supplyRound(22, 'indoors'));
    }
  } finally { escortDelivery(); }
  assert.equal(deliveryTime(), undefined);
  assert.equal(supplyRound(22).open, false);
});

test('walking home meets the bands in reverse and can turn back onto the bridge', () => {
  const w = new WagonTrip(false, true);
  const step = (z: number) => w.step(1 / 60, { x: roadX(z), z }, true, 0);
  step(WAGON_END + 0.5);
  assert.equal(w.encountered, 0);
  assert.equal(w.z, WAGON_END + 0.5);
  for (let z = WAGON_END + 1; z < 130; z++) {
    step(z);
    if (w.phase !== 'ambush') continue;
    const group = raidPositions(RAIDS.length - w.encountered, z, false, true);
    assert.ok(group.every(e => !e.looting && e.z >= z + 24 && e.z < 120));
  }
  assert.equal(w.cleared, RAIDS.length);
  step(WAGON_END);
  assert.equal(w.phase, 'arrival');
});
