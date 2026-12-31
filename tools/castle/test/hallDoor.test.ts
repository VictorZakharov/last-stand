import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HallDoor, HALL_STEP, TAKE_HANDLE, TURN_TO_POST } from '../../../src/world/castle/hallDoor.ts';

const ready = TURN_TO_POST + TAKE_HANDLE;

test('the watch can turn in anticipation, then resume his post if the worker leaves', () => {
  const door = new HallDoor(), worker = {};
  door.wait(worker, 5);
  door.update(10);
  assert.equal(door.attending, 0);
  door.wait(worker, 2);
  door.update(TURN_TO_POST);
  assert.equal(door.attending, TURN_TO_POST);
  door.cancel(worker);
  door.update(TURN_TO_POST);
  assert.equal(door.attending, 0);
  assert.equal(door.open, 0);
});

for (const morning of [true, false]) {
  test('hall door waits for a delayed ' + (morning ? 'arrival' : 'departure'), () => {
    const door = new HallDoor();
    const walk = door.admit(HALL_STEP, morning)!;
    assert.equal(walk.target.at[1], morning ? 14 : HALL_STEP.at[1]);
    assert.equal(door.open, 0);
    door.update(ready);
    assert.equal(door.open, 0);
    assert.equal(door.attending, ready);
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
    assert.equal(walk.finished, morning);
    assert.ok(door.open > 0);
    assert.equal(door.attending, ready);
    assert.equal(door.admit(HALL_STEP, morning), undefined);
    door.update(0.51);
    assert.equal(door.open, 0);
    assert.ok(walk.finished);
    door.update(ready);
    assert.equal(door.attending, 0);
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

test('evening closure overlaps the last stride, with the passage reserved for a stopped walker', () => {
  const door = new HallDoor();
  const trip = door.admit(HALL_STEP, false)!;
  door.update(ready + 2);
  trip.advance(0.7);
  door.update(5);
  assert.equal(door.open, 1);
  trip.advance(0.6);
  door.update(0.5);
  assert.ok(door.open < 1 && !trip.finished);
  door.update(5);
  assert.ok(!trip.finished && !door.admit(HALL_STEP, true));
  trip.advance(0);
  door.update(0.1);
  assert.ok(trip.finished && door.admit(HALL_STEP, true));
});

test('the page can finish at the shelf and get back through the west passage before Nell descends', () => {
  const door = new HallDoor();
  const page = { x: -4.7, z: -4.5 }, nell = { x: -4.86, z: 4.68 };
  assert.equal(door.west(page, true), false);
  for (const z of [0, 3.4, 3.4, 0, -4.5]) {
    page.z = z;
    assert.equal(door.west(nell, true), true);
    assert.equal(door.west(page, true), false);
  }
  page.x = -6.6;
  assert.equal(door.west(page, true), false);
  assert.equal(door.west(nell, true), false);
  page.x = -6.5;
  assert.equal(door.west(page, true), true);
  nell.z = -5.88;
  assert.equal(door.west(nell, true), false);
  assert.equal(door.west(page, true), false);
});

test('a line stalled at the edge of the hall keeps the next two workers from walking into it', () => {
  const door = new HallDoor(), front = {}, second = {}, last = {};
  assert.ok(!door.wait(front, 6.73, 0.1));
  assert.ok(door.wait(second, 7.55, 0.1));
  assert.ok(door.wait(last, 8.37, 0.1));
  assert.ok(!door.wait({}, 12, 0.1));
  door.cancel(front);
  assert.ok(!door.wait(second, 7.55, 0.1));
  assert.ok(door.wait(last, 8.37, 0.1));
  assert.ok(!door.wait(second, 7.25, 0.1));
  assert.ok(!door.wait(last, 8.37, 0.1));
  door.cancel(second);
  door.cancel(last);
  assert.ok(door.admit(HALL_STEP, true));
});

test('the front of a six person line must move before a follower steps forward', () => {
  const door = new HallDoor(), people = Array.from({ length: 6 }, () => ({}));
  assert.ok(!door.wait(people[0], 0.71, 0.25));
  for (let i = 1; i < people.length; i++) assert.ok(door.wait(people[i], 0.71 + i * 0.95, 0.25));
  assert.ok(!door.wait(people[0], 0.32, 0.25));
  assert.ok(!door.wait(people[1], 1.66, 0.25));
  assert.ok(door.wait(people[2], 2.61, 0.25));
});

test('the next worker waits clear of the landing and can change shifts in line', () => {
  const door = new HallDoor(), first = {}, second = {}, last = {};
  assert.ok(!door.wait(first, 1));
  assert.ok(door.wait(second, 0.85));
  assert.ok(!door.wait(last, 2.1));
  assert.ok(door.wait(last, 1.7));
  door.cancel(second);
  assert.ok(door.wait(last, 1.7));
  assert.ok(!door.wait(first, 0.75));
  assert.ok(!door.wait(last, 1.7));
  assert.equal(door.admit(HALL_STEP, true), undefined);
  door.cancel(first);
  assert.ok(!door.wait(last, 0.25));
  assert.ok(door.admit(HALL_STEP, false));
  door.cancel(last);
  assert.ok(door.wait(second, 0.84));
});
