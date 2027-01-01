import assert from 'node:assert/strict';
import test from 'node:test';
import { armouryStock, GOODS, manifest, RECEIPT, RUNS } from '../../../src/world/castle/dayBook.ts';
import {
  CLERK, docket, handover, inspectorAt, MASS, SESSIONS, WRITING,
} from '../../../src/world/castle/inspection.ts';

test('every docket agrees with the balance and the cellar', () => {
  for (let i = 0; i < RUNS; i++) {
    const lines = docket(i);
    assert.match(lines[0], /^From /);
    for (const [n, load] of GOODS.entries()) {
      assert.ok(lines[[1, 2, 4, 5][n]].endsWith(MASS[load] + ' kg'));
    }
    const { split, loss } = manifest(i, 'sack');
    assert.equal(lines[3], split ? 'torn  lost ' + loss : '');
    if (i % 4 !== 3) assert.equal(lines[6], manifest(i, 'basket').rejected ? 'Refused  broken seal' : 'Good order');
  }
});

test('each armoury load travels on the docket and bypasses the kitchen', () => {
  const kits = ['Swords', 'Shield', 'Bracers', 'Swords', 'Shield', 'Bracers'];
  for (let i = 0; i < RUNS; i++) {
    const arms = i % 4 === 3;
    const receipt = manifest(i, 'chest');
    assert.equal(receipt.kit, arms ? kits.shift() : undefined);
    assert.equal(receipt.received, arms ? 0 : 20);
    const lines = docket(i);
    assert.equal(lines[0] === 'From Village forge', receipt.kit === 'Swords');
    assert.equal(lines[0] === 'From Ironbridge', arms && receipt.kit !== 'Swords');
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
