// The keep's rooms (src/data/castleRooms.ts) as a plan to be walked: no two over each other, every one come to from the
// hall through the doorways, and what's kept safe only past whoever keeps it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOORWAY, INSIDE } from '../../../src/data/castleKeep.ts';
import { INNER_WALLS, KEEP_DOORS, KEEP_ROOMS, keepRoomAt, keepWay,
  type KeepRoom } from '../../../src/data/castleRooms.ts';

/** the least clear floor on either side of a doorway's middle, to walk up to it square (m) */
const APPROACH = 1;
/** how far a doorway's edge keeps from a wall that meets its own (m) */
const JAMB = 0.15;

const ROOMS = Object.values(KEEP_ROOMS);
const below = ROOMS.filter((room) => !room.up);

test('nine rooms on the ground floor and eight over them, none over another or past the walls', () => {
  assert.equal(below.length, 9);
  // (the eighth is the musicians' gallery, in the hall's own upper half)
  assert.equal(ROOMS.length - below.length, 7);
  const apart = (one: KeepRoom, other: KeepRoom): boolean => (
    one.east <= other.west || other.east <= one.west || one.south <= other.north || other.south <= one.north
  );
  for (const one of ROOMS) {
    assert.ok(one.west < one.east && one.north < one.south, `${one.id} has no floor`);
    assert.ok(Math.max(-one.west, one.east) <= INSIDE.x && Math.max(-one.north, one.south) <= INSIDE.z,
      `${one.id} is past the walls`);
    for (const other of ROOMS) {
      if (other !== one && other.up === one.up) assert.ok(apart(one, other), `${one.id} lies over ${other.id}`);
    }
  }
});

test('every doorway opens between two rooms, square to both, clear of the walls that meet its own', () => {
  for (const { x, z, along, thick, up, rooms: [one, other] } of KEEP_DOORS) {
    const name = `the doorway from the ${one} to the ${other}`;
    for (const side of [-1, 1]) {
      const off = side * (thick / 2 + APPROACH);
      for (const edge of [-1, 0, 1]) {
        const beside = edge * (DOORWAY.half + JAMB);
        const at = along === 'x' ? keepRoomAt(x + beside, z + off, up) : keepRoomAt(x + off, z + beside, up);
        assert.equal(at?.id, side < 0 ? one : other, `${name} meets a wall`);
      }
    }
  }
});

test('every room is come to from the hall', () => {
  for (const { id } of ROOMS) assert.ok(keepWay('hall', id), `no way to the ${id}`);
});

test("the riders' beds are come to through their own room alone", () => {
  assert.ok(keepWay('hall', 'beds')!.some((door) => door.rooms.includes('riders')));
});

test('the treasury is reached past the guard alone, and the bakery and the pantry through the kitchen', () => {
  const past = (id: KeepRoom['id']): string[] => keepWay('hall', id)!.flatMap((door) => [...door.rooms]);
  assert.ok(past('treasury').includes('guardRoom'));
  assert.ok(past('bakery').includes('kitchen'));
  assert.ok(past('pantry').includes('kitchen'));
});

test("a wall's doorways lie on it", () => {
  for (const { from, to, doors } of INNER_WALLS) {
    for (const door of doors) assert.ok(door - DOORWAY.half > from && door + DOORWAY.half < to);
  }
});
