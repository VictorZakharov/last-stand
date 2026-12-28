// What grows on the land round the castle keeps off what's kept: the garden, the ward, the roads.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GARDEN_LINE } from '../../../src/data/castleGarden.ts';
import { fromWalls } from '../../../src/data/castlePlan.ts';
import { meadowAt, onLand } from '../../../src/world/castle/pass/cover.ts';
import { EDGE, LAND, landHigh, northRoad, passRoad, roadBy, stream } from '../../../src/world/castle/pass/lie.ts';
import { DELIVERY, freightAt } from '../../../src/world/castle/freightRoute.ts';
import { within } from '../../../src/world/castle/plots.ts';

const spots: (readonly [number, number])[] = [];
for (let x = -50; x <= 90; x += 0.75) for (let z = -72; z <= 58; z += 0.75) spots.push([x, z] as const);

test('no meadow grass and no tree stands in the garden or inside the walls', () => {
  const kept = spots.filter(([x, z]) => within(GARDEN_LINE, x, z) || fromWalls(x, z) > 0);
  assert.ok(kept.length > 2000, `${kept.length} spots read`);
  for (const [x, z] of kept) {
    assert.equal(meadowAt(x, z), 0, `grass at ${x}, ${z}`);
    assert.equal(onLand(x, z), false, `a tree at ${x}, ${z}`);
  }
});

test('the meadow is thick under the garden and none of it on the road', () => {
  const thick = spots.filter(([x, z]) => meadowAt(x, z) > 0.9);
  assert.ok(thick.length > 500, `${thick.length} thick spots`);
  for (const [x, z] of spots) if (Math.abs(roadBy(x, z).off) < 2.2) assert.equal(meadowAt(x, z), 0);
});

test('no road and no stream runs in a slot: the ground a dozen metres off it is no wall', () => {
  for (const [name, course] of Object.entries({ stream, passRoad, northRoad })) {
    for (let along = 0; along < course.long; along += 4) {
      const { x, z, dx, dz } = course.at(along);
      if (Math.hypot(x - LAND.x, z - LAND.z) > EDGE) continue;
      const long = Math.hypot(dx, dz) || 1;
      for (const off of [-12, 12]) {
        const wall = landHigh(x - (dz / long) * off, z + (dx / long) * off) - landHigh(x, z);
        assert.ok(wall < 22, `${name} at ${x.toFixed(0)}, ${z.toFixed(0)}: ${wall.toFixed(0)} m up, ${off} m off`);
      }
    }
  }
});

/** where one stands who could see the road: its name, its place and how high his eyes are */
const EYES: readonly (readonly [string, number, number, number])[] = [
  ['the gate roof', 7, 9, 26], ['the west walk', -8, 7.2, 24], ['the far west walk', -24, 7.2, 14],
  ['the east walk', 24, 7.2, 20],
  ['the ward turret', 30, 12, 8], ['the keep roof', -8, 22, -20], ['the bridge', 7, 1.7, 44],
];

test("the merchant's cart comes out from behind the ridge, seen from nowhere as it's put there", () => {
  const begins = freightAt(DELIVERY.begins);
  for (const [name, x, high, z] of EYES) {
    // (its load's top, on its axle and a donkey's length before it)
    for (const [toX, toZ] of [[begins.ax, begins.az], [begins.x, begins.z]]) {
      let hidden = -Infinity;
      for (let share = 0.15; share < 0.98; share += 0.01) {
        const over = high + (2.2 - high) * share;
        hidden = Math.max(hidden, landHigh(x + (toX - x) * share, z + (toZ - z) * share) - over);
      }
      const line = `the line from ${name} to ${toX.toFixed(1)}, ${toZ.toFixed(1)}`;
      assert.ok(hidden > 0.25, `the land stands ${hidden.toFixed(2)} m over ${line}`);
    }
  }
});

test("the road is level under the cart's wheels past the bridge", () => {
  for (let time = DELIVERY.begins; time < DELIVERY.inspection; time += 0.5) {
    const { x, z, yaw } = freightAt(time);
    if (z < 47) continue;
    for (const off of [-0.8, 0, 0.8]) {
      const high = landHigh(x + Math.cos(yaw) * off, z - Math.sin(yaw) * off);
      assert.ok(Math.abs(high) < 0.05, `${high.toFixed(2)} m at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});
