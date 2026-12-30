// The way from place to place by the doors between them: the fewest and nearest, and none where there's none.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doorsBetween, type DoorWay, type PlaceSpot } from '../../../src/data/doorWays.ts';

interface Named extends DoorWay { name: string }
const spot = (place: string, x: number, z = 0, floor = 0): PlaceSpot => ({ place, x, z, floor });
/** a door both ways, at `from` in the one and `to` in the other */
const both = (name: string, from: PlaceSpot, to: PlaceSpot): Named[] =>
  [{ name: `${name} in`, from, to }, { name: `${name} out`, from: to, to: from }];

/** a yard, a house of two floors with a near and a far stair between them, its roof, and a shed no door leads to */
const DOORS: Named[] = [
  ...both('gate', spot('yard', 0), spot('hall', 20)),
  ...both('near stair', spot('hall', 10), spot('upstairs', 10)),
  ...both('far stair', spot('hall', 40), spot('upstairs', 40)),
  ...both('hatch', spot('upstairs', 45), spot('roof', 45)),
];
const straight = (one: PlaceSpot, other: PlaceSpot): number => Math.hypot(one.x - other.x, one.z - other.z);
const names = (from: PlaceSpot, to: PlaceSpot, walk = straight): string[] | undefined =>
  doorsBetween(from, to, DOORS, walk)?.map(({ name }) => name);

test('in one place there is no door to take', () => {
  assert.deepEqual(names(spot('hall', 3), spot('hall', 30)), []);
});

test('every door on the way is taken in turn, down from the roof and out', () => {
  assert.deepEqual(names(spot('roof', 46), spot('yard', 8)), ['hatch out', 'far stair out', 'gate out']);
  assert.deepEqual(names(spot('yard', 8), spot('roof', 46)), ['gate in', 'far stair in', 'hatch in']);
});

test('of two stairs the one that makes the way shorter', () => {
  assert.deepEqual(names(spot('hall', 2), spot('upstairs', 4)), ['near stair in']);
  assert.deepEqual(names(spot('hall', 30), spot('upstairs', 38)), ['far stair in']);
});

test('a stair he can not walk to is passed over', () => {
  const blocked = (one: PlaceSpot, other: PlaceSpot): number =>
    (one.place === 'hall' && other.x === 10 ? Infinity : straight(one, other));
  assert.deepEqual(names(spot('hall', 2), spot('upstairs', 4), blocked), ['far stair in']);
});

test('no chain of doors, no way', () => {
  assert.equal(doorsBetween(spot('yard', 0), spot('shed', 0), DOORS, straight), null);
});
