// A click on Highwarden's large map sends him to what's drawn under it, with the keep's roof on or a floor of it laid
// open.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GARDEN } from '../../../src/data/castleGarden.ts';
import { UPPER } from '../../../src/data/castleKeep.ts';
import { KEEP, KEEP_ROOF, RING, WALLS } from '../../../src/data/castlePlan.ts';
import { isOnRoof } from '../../../src/data/castleRoof.ts';
import { castleSpot, type KeepLevel } from '../../../src/data/castleSpots.ts';

/** a spot of the keep, from its middle */
const inKeep = (level: KeepLevel, x: number, z: number) => castleSpot(level, KEEP.x + x, KEEP.z + z);
/** by the galleries' west side, over the kitchen's row, and the middle of the hall */
const GALLERY = [-5, 2] as const, MID_HALL = [0, -2] as const;

test('the keep is its roof until a floor of it is looked at', () => {
  assert.deepEqual(inKeep('roof', 3, 2), { room: 'castle', x: KEEP.x + 3, z: KEEP.z + 2, floor: KEEP_ROOF });
  assert.deepEqual(inKeep('second', 3, 2), { room: 'castleHigh', x: 3, z: 2, floor: 0 });
  assert.deepEqual(inKeep('ground', 3, 2), { room: 'castleKeep', x: 3, z: 2, floor: 0 });
  assert.deepEqual(inKeep('cellars', 3, 2), { room: 'castleCellars', x: 3, z: 2, floor: 0 });
});

test('from the first floor the hall is seen down into, and is the ground floor', () => {
  assert.equal(inKeep('first', ...GALLERY)?.floor, UPPER.top);
  assert.equal(inKeep('first', ...MID_HALL)?.floor, 0);
  assert.equal(inKeep('first', 12, 5)?.floor, UPPER.top);
  assert.equal(inKeep('first', 0, (UPPER.bridge[0] + UPPER.bridge[1]) / 2)?.floor, UPPER.top);
});

test("a turret is the keep's, on every level", () => {
  const { x, z, r } = KEEP.turret, out = [x + r * 0.6, z + r * 0.6] as const;
  assert.equal(inKeep('second', ...out)?.room, 'castleHigh');
  assert.ok(inKeep('roof', ...out)!.floor > KEEP_ROOF - 1);
});

test('a coned turret is as near as he comes to it on the roof, never the ward under it', () => {
  const { x, z, r } = KEEP.turret;
  for (const [left, out] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    for (const share of [0, 0.3, 0.6]) {
      const spot = inKeep('roof', left * (x + r * share), out * (z + r * share))!;
      assert.ok(isOnRoof(spot.x, spot.z, spot.floor), `${left}, ${out} at ${share}: a part of the ward`);
    }
  }
});

test('round the keep it is the ward on every level: the ground, the walls, the garden', () => {
  for (const level of ['roof', 'second', 'first', 'ground', 'cellars'] as const) {
    assert.deepEqual(castleSpot(level, 0, 6), { room: 'castle', x: 0, z: 6, floor: 0 });
    assert.deepEqual(castleSpot(level, GARDEN.x, GARDEN.z), { room: 'castle', x: GARDEN.x, z: GARDEN.z, floor: 0 });
    // (half way along the first stretch of the ring's walls)
    const [[x0, z0], [x1, z1]] = RING;
    assert.ok(castleSpot(level, (x0 + x1) / 2, (z0 + z1) / 2)!.floor >= WALLS.walk);
  }
});

test('past the walls nobody goes', () => {
  assert.equal(castleSpot('roof', -52, -66), null);
  assert.equal(castleSpot('ground', 78, 38), null);
});
