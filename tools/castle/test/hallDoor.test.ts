import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HallDoor, HALL_STEP } from '../../../src/world/castle/hallDoor.ts';

for (const morning of [true, false]) {
  test('hall door waits for a delayed ' + (morning ? 'arrival' : 'departure'), () => {
    const door = new HallDoor();
    const walk = door.admit(HALL_STEP, morning)!;
    assert.equal(walk.target.at[1], morning ? 14 : HALL_STEP.at[1]);
    assert.equal(door.open, 0);
    door.update(1.49);
    assert.ok(door.open > 0 && door.open < 1 && walk.arrived);
    door.update(0.02);
    assert.equal(door.open, 1);
    assert.ok(!walk.arrived);
    assert.equal(walk.target.at[1], morning ? HALL_STEP.at[1] : 14);
    door.update(12);
    assert.equal(door.open, 1);
    assert.equal(door.admit(HALL_STEP, !morning), undefined);
    walk.arrived = true;
    door.update(1);
    assert.ok(!walk.finished && door.open > 0);
    assert.equal(door.admit(HALL_STEP, morning), undefined);
    door.update(0.51);
    assert.equal(door.open, 0);
    assert.ok(walk.finished);
    assert.ok(door.admit(HALL_STEP, !morning));
  });
}

test('a visitor blocking the first arrival keeps the next worker outside', () => {
  const door = new HallDoor();
  const at = { x: 0.1, z: 10.9 };
  door.onLanding(at);
  door.update(10);
  assert.equal(door.admit(HALL_STEP, true), undefined);
  at.z = 10;
  door.update(0.1);
  assert.ok(door.admit(HALL_STEP, true));
});

test('the next worker waits clear of the landing and can change shifts in line', () => {
  const door = new HallDoor(), first = {}, second = {}, last = {};
  assert.ok(!door.wait(first, 1));
  assert.ok(door.wait(second, 0.85));
  assert.ok(!door.wait(last, 2.1));
  assert.ok(door.wait(last, 1.7));
  door.cancel(second);
  assert.ok(!door.wait(last, 1.7));
  assert.equal(door.admit(HALL_STEP, true), undefined);
  door.cancel(first);
  assert.ok(!door.wait(last, 0.25));
  assert.ok(door.admit(HALL_STEP, false));
  door.cancel(last);
  assert.ok(door.wait(second, 0.84));
});
