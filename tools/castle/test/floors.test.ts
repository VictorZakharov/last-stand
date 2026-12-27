// The keep's second floor and its cellars (src/data/castleHigh.ts, castleCellars.ts) as plans to be walked, with the
// stairs that join the floors (castleStairs.ts): no two rooms over each other, a doorway square to both its rooms,
// every
// room come to from a stair, and nobody asleep in a passage. The two lower floors' own are keepRooms.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELLAR_PLAN } from '../../../src/data/castleCellars.ts';
import { HIGH_PLAN } from '../../../src/data/castleHigh.ts';
import { DOORWAY, INSIDE } from '../../../src/data/castleKeep.ts';
import type { FloorPlan, PlanRoom } from '../../../src/data/castlePlans.ts';
import { KEEP_PLAN } from '../../../src/data/castleRooms.ts';
import { ARCHES, landingOf } from '../../../src/data/castleStairs.ts';

/** the least clear floor on either side of a doorway's middle, to walk up to it square (m) */
const APPROACH = 1;
/** how far a doorway's edge keeps from a wall that meets its own (m) */
const JAMB = 0.15;

/** each floor's plan, and whether it's its place's upper one */
const FLOORS = {
  cellars: { plan: CELLAR_PLAN, up: false },
  first: { plan: KEEP_PLAN, up: true },
  ground: { plan: KEEP_PLAN, up: false },
  second: { plan: HIGH_PLAN, up: false },
} as const;
const ALONE = [HIGH_PLAN, CELLAR_PLAN] as readonly FloorPlan[];

/** The room each stair of a floor lets out into, by its corner. */
function roomsByStair(floor: keyof typeof FLOORS): Map<string, string | undefined> {
  const { plan, up } = FLOORS[floor];
  const taken = ARCHES[floor].filter(({ way }) => way !== 'privy');
  return new Map(taken.map(({ corner }) => {
    const { x, z } = landingOf(corner, floor);
    return [corner, (plan as FloorPlan).roomAt(x, z, up)?.id];
  }));
}

/** The rooms walked through from one to another. */
function through(plan: FloorPlan, from: string, to: string): string[] {
  const way = plan.way(from, to);
  assert.ok(way, `${plan.name}: no way from the ${from} to the ${to}`);
  return way.flatMap((door) => [...door.rooms]).filter((id) => id !== from && id !== to);
}

test('no two rooms of the second floor or the cellars lie over each other or past the walls', () => {
  assert.equal(HIGH_PLAN.rooms.length, 9);
  assert.ok(CELLAR_PLAN.rooms.length >= 10);
  const apart = (one: PlanRoom, other: PlanRoom): boolean => (
    one.east <= other.west || other.east <= one.west || one.south <= other.north || other.south <= one.north
  );
  for (const { rooms } of ALONE) {
    for (const one of rooms) {
      assert.ok(one.west < one.east && one.north < one.south, `${one.id} has no floor`);
      const isWithin = Math.max(-one.west, one.east) <= INSIDE.x && Math.max(-one.north, one.south) <= INSIDE.z;
      assert.ok(isWithin, `${one.id} is past the walls`);
      for (const other of rooms) assert.ok(other === one || apart(one, other), `${one.id} lies over ${other.id}`);
    }
  }
});

test('every doorway opens between two rooms, square to both, clear of the walls that meet its own', () => {
  for (const plan of ALONE) {
    for (const { x, z, along, thick, rooms: [one, other] } of plan.doors) {
      for (const side of [-1, 1]) {
        const off = side * (thick / 2 + APPROACH);
        for (const edge of [-1, 0, 1]) {
          const beside = edge * (DOORWAY.half + JAMB);
          const at = along === 'x' ? plan.roomAt(x + beside, z + off, false) : plan.roomAt(x + off, z + beside, false);
          assert.equal(at?.id, side < 0 ? one : other, `the doorway from the ${one} to the ${other} meets a wall`);
        }
      }
    }
  }
});

test('each stair lets out into the room its sign names', () => {
  const lets = (floor: keyof typeof FLOORS): Record<string, string | undefined> => (
    Object.fromEntries(roomsByStair(floor))
  );
  assert.deepEqual(lets('cellars'), { southwest: 'ale', northeast: 'gaoler' });
  assert.deepEqual(lets('ground'), { southwest: 'kitchen', northeast: 'council' });
  assert.deepEqual(lets('first'), { southwest: 'linenPassage', northwest: 'riders', northeast: 'chapel' });
  assert.deepEqual(lets('second'), { southwest: 'maids', northwest: 'watch', northeast: 'herGuard' });
});

test('every room of the second floor and the cellars is come to from each of its stairs', () => {
  for (const floor of ['second', 'cellars'] as const) {
    const plan = FLOORS[floor].plan as FloorPlan;
    for (const from of roomsByStair(floor).values()) {
      for (const { id } of plan.rooms) through(plan, from!, id);
    }
  }
});

test("the Marshal's rooms are come to past her guard alone, and nobody's bed is on another's way", () => {
  const plan = HIGH_PLAN as FloorPlan;
  for (const to of ['solar', 'chamber', 'wardrobe', 'bath']) {
    for (const from of ['maids', 'watch', 'star', 'library']) {
      const isGuarded = through(plan, from, to).includes('herGuard');
      assert.ok(isGuarded, `the ${to} is come to from the ${from} with no guard met`);
    }
  }
  // (the bath and the wardrobe are hers, past her own bed)
  for (const { id } of plan.rooms) {
    if (!['bath', 'wardrobe', 'chamber'].includes(id)) assert.ok(!through(plan, 'herGuard', id).includes('chamber'));
    const wakesMaids = id !== 'maids' && through(plan, 'library', id).includes('maids');
    assert.ok(!wakesMaids, `the maids' room is walked through to the ${id}`);
  }
});

test('the cells are past the gaoler, and the ale, the larder and the grain off the vault', () => {
  const plan = CELLAR_PLAN as FloorPlan;
  for (const cell of ['cellNorth', 'cellMiddle', 'cellSouth']) {
    assert.ok(through(plan, 'vault', cell).includes('gaoler'), `the ${cell} is come to with no gaoler met`);
  }
  for (const store of ['ale', 'larder', 'grain']) assert.deepEqual(through(plan, 'vault', store), []);
});
