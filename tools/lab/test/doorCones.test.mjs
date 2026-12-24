// The ways out of a building a line past it may go by (src/world/doorCones.ts), on a house with a doorway before it and
// a window in each side wall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vec3 } from '../../../src/engine/api/index.ts';
import { boxThroughDoor, conesOut, dropCones } from '../../../src/world/doorCones.ts';

/** a house 10 m wide and 20 m deep behind its doorway's wall, a window halfway along each side */
const HOUSE = {
  sill: new Vec3(0, 0, 0), out: new Vec3(0, 0, 1), half: 1, high: 3,
  windows: [
    { sill: new Vec3(5, 1, -10), out: new Vec3(1, 0, 0), half: 1, high: 2 },
    { sill: new Vec3(-5, 1, -10), out: new Vec3(-1, 0, 0), half: 1, high: 2 },
  ],
};

/** Whether a line from `eye` may leave the house by one of its openings toward a box 1 m a side round `at`. */
function leavesToward(eye, at) {
  conesOut(HOUSE, new Vec3(...eye));
  const seen = boxThroughDoor(new Box3(new Vec3(...at).addScalar(-0.5), new Vec3(...at).addScalar(0.5)));
  dropCones();
  return seen;
}

test('a line in by the doorway leaves by no opening straight behind the house', () => {
  assert.equal(leavesToward([0, 2, 10], [0, 1, -30]), false);
});

test('a line in by a side window is not taken to go on through the back wall', () => {
  // (from the west and before the house, through the west window and on: the back wall stands across it)
  assert.equal(leavesToward([-15, 2, 5], [0, 1, -25]), false);
});

test('a line in by one side window leaves by the other', () => {
  assert.equal(leavesToward([-15, 2, -10], [15, 2, -10]), true);
});

test('from beside or behind the house a line leaves by its doorway', () => {
  assert.equal(leavesToward([0, 2, -30], [0, 1, 10]), true);
});
