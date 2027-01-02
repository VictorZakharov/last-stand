import assert from 'node:assert/strict';
import test from 'node:test';
import { armouryStock, GOODS, manifest, RECEIPT, RUNS } from '../../../src/world/castle/dayBook.ts';
import {
  CLERK, docket, grossWeight, handover, inspectorAt, MASS, SESSIONS, WRITING,
} from '../../../src/world/castle/inspection.ts';

test('every docket agrees with the balance and the cellar', () => {
  for (let i = 0; i < RUNS; i++) {
    const lines = docket(i);
    assert.match(lines[0], /^From /);
    for (const [n, load] of GOODS.entries()) {
      const kg = grossWeight(i, load);
      assert.ok(kg > 0 && kg <= MASS[load]);
      assert.ok(lines[[1, 2, 4, 5][n]].endsWith(kg + ' kg'));
    }
    const { split, loss } = manifest(i, 'sack');
    assert.equal(lines[3], split ? 'torn  lost ' + loss : '');
    if (i % 4 !== 3) assert.equal(lines[6], manifest(i, 'basket').rejected ? 'Refused  broken seal' : 'Good order');
  }
});

test('the clerk steps through the corners between the balance, merchant and mills', () => {
  const turns = [
    [41 + 3.2, 41 + 3.95], [41 + 10.29, 41 + 11.3],
    [57.9 + 2.4, 57.9 + 3.2], [57.9 + 8.32, 57.9 + 8.86],
    [292.6 + 3.2, 292.6 + 3.95], [292.6 + 9.25, 292.6 + 10.26],
    [311.7 + 2.4, 311.7 + 3.2], [311.7 + 8.32, 311.7 + 8.86],
    [660 + 4.6, 660 + 5.1], [660 + 11.34, 660 + 12.4],
    [660 + 57.1, 660 + 58.2], [660 + 64.56, 660 + 65],
  ];
  for (const [start, end] of turns) {
    for (const hz of [24, 30, 60]) {
      for (let frame = 0; frame < (end - start) * hz; frame++) {
        const t = start + frame / hz;
        const here = inspectorAt(t);
        const next = inspectorAt(t + 1 / hz);
        const dx = next.x - here.x;
        const dz = next.z - here.z;
        const speed = hz * Math.hypot(dx, dz);
        assert.ok(speed >= 0.075, 'stopped to swivel at ' + t + ' (' + speed + ' m/s)');
        assert.ok(dx * Math.sin(here.yaw) + dz * Math.cos(here.yaw) > 0, 'backed up at ' + t);
      }
    }
  }
});

test('gross weights include the tare, any grain in the catch pan and even a refused load', () => {
  assert.equal(grossWeight(0, 'sack'), 13);
  assert.equal(grossWeight(2, 'basket'), 9);
  assert.equal(grossWeight(5, 'sack'), 12.5);
  assert.equal(grossWeight(5, 'barrel'), 13);
  assert.equal(grossWeight(5, 'basket'), 7);
  assert.equal(grossWeight(3, 'chest'), 24);
});

test('each Ironbridge load travels on the docket and bypasses the kitchen', () => {
  const kits = ['Swords', 'Shield', 'Bracers', 'Swords', 'Shield', 'Bracers'];
  for (let i = 0; i < RUNS; i++) {
    const arms = i % 4 === 3;
    const receipt = manifest(i, 'chest');
    assert.equal(receipt.kit, arms ? kits.shift() : undefined);
    const feed = i === 2 || i === 18;
    assert.equal(receipt.received, arms ? 0 : i % 4 === 2 && !feed ? 18 : 20);
    const lines = docket(i);
    assert.equal(lines[0] === 'From Ironbridge', arms);
    assert.ok(lines[1].startsWith(receipt.kit ?? 'Roots'));
    if (receipt.kit) {
      const lot = i < 12 ? 1 : 2;
      assert.equal(lines[6], receipt.kit + ' lot ' + lot);
      assert.equal(armouryStock(i, 103.999)[receipt.kit], lot - 1);
      assert.equal(armouryStock(i, 104)[receipt.kit], lot);
    }
  }
  assert.equal(kits.length, 0);
  assert.deepEqual(armouryStock(RUNS, 0), { Swords: 2, Shield: 2, Bracers: 2 });
});

test('the clerk can only let go on the desk or when the merchant has both fingers wrapped', () => {
  let passed = 0;
  let last = inspectorAt(0);
  for (let step = 1; step <= 1800 * 60; step++) {
    const t = step / 60;
    const at = inspectorAt(t);
    const move = 60 * Math.hypot(at.x - last.x, at.z - last.z);
    const turn = at.yaw - last.yaw;
    assert.ok(move < 1.35, 'walk ' + move + ' at ' + t);
    assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 60 < 3.2, 'turn ' + turn + ' at ' + t);
    assert.ok(Math.hypot(at.x + 21.837, at.z + 31.118) > 0.82, 'guard ' + t);
    last = at;
    if (t > 330) continue;
    const { merchant, clerk, offer, walk, rest } = handover(t);
    if (offer > 0 && rest < 1) assert.ok(merchant === 1 || clerk === 1, 'unsupported at ' + t);
    if (merchant === 1 && clerk === 1) {
      assert.equal(offer, 1);
      assert.equal(walk, 0);
      assert.equal(move, 0);
      passed++;
    }
    if (SESSIONS.some(session => t >= session.start && t <= session.end)) {
      assert.equal(rest, 1);
      assert.equal(move, 0);
      assert.ok(Math.hypot(at.x - WRITING.x, at.z - WRITING.z) < 0.47);
    }
    for (const load of GOODS) {
      if (t < RECEIPT[load].weigh - 2 || t > RECEIPT[load].weigh + 7.36) continue;
      assert.equal(at.x, CLERK.x);
      assert.equal(at.z, CLERK.z);
    }
  }
  assert.ok(passed > 20);
});
