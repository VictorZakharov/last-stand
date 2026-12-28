// The castle's plan (src/data/castlePlan.ts) as heights to be walked: every way up climbed, and the walls gone round.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALOFT_FROM, byWall, COURT, FRONT, fromWalls, groundAt, insideRing, KEEP, KEEP_FLOOR, onWatch, POSTERN, RING,
    STEPS, STRETCHES,
  walkAt, WALLS, WAYS_UP, type Spot,
} from '../../../src/data/castlePlan.ts';

/** a body's pace, and the most a step may rise (m) */
const PACE = 0.05;
const RISE = 0.21;

/** The heights a body stands at along `way` from a height it begins at, his floor told by his feet. */
function climbed(way: readonly Spot[], from: number): number[] {
  const heights = [from];
  way.slice(1).forEach(([toX, toZ], leg) => {
    const [fromX, fromZ] = way[leg];
    const paces = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / PACE);
    for (let k = 1; k <= paces; k++) {
      const [x, z] = [fromX + ((toX - fromX) * k) / paces, fromZ + ((toZ - fromZ) * k) / paces];
      const aloft = heights[heights.length - 1] >= ALOFT_FROM;
      heights.push((aloft ? walkAt(x, z) : null) ?? groundAt(x, z));
    }
  });
  return heights;
}

/** The highest step among heights one after another. */
const steepest = (heights: readonly number[]): number => (
  heights.slice(1).reduce((most, height, k) => Math.max(most, Math.abs(height - heights[k])), 0)
);

test('every way up reaches the walk, and comes down again', () => {
  for (const way of WAYS_UP) {
    const up = climbed(way, groundAt(...way[0]));
    assert.equal(up[up.length - 1], WALLS.walk);
    assert.ok(steepest(up) <= RISE, `a step of ${steepest(up).toFixed(2)} m going up`);
    const down = climbed([...way].reverse(), WALLS.walk);
    assert.equal(down[down.length - 1], groundAt(...way[0]));
    assert.ok(steepest(down) <= RISE, `a step of ${steepest(down).toFixed(2)} m coming down`);
  }
});

test('the walk goes all the way round the ring, by steps a body takes', () => {
  const heights = STRETCHES.flatMap((long, nth) => (
    Array.from({ length: Math.floor(long / PACE) }, (_, k) => {
      const { x, z } = byWall(nth, k * PACE, 0.2);
      const height = walkAt(x, z);
      assert.notEqual(height, null, `no walk on stretch ${nth}, ${(k * PACE).toFixed(1)} m along`);
      return height!;
    })
  ));
  assert.ok(steepest(heights) <= RISE, `a step of ${steepest(heights).toFixed(2)} m`);
});

test('the keep stands wholly inside the walls, clear of them', () => {
  const { x, z, half, deep, turret } = KEEP;
  for (const across of [-1, 1]) {
    for (const along of [-1, 1]) {
      assert.ok(fromWalls(x + across * half, z + along * deep) > 3);
      assert.ok(fromWalls(x + across * turret.x, z + along * turret.z) - turret.r > 2.5);
    }
  }
});

test('the courts and the door stand where they should', () => {
  assert.equal(groundAt(0, 10), 0);
  assert.equal(groundAt(0, -5), COURT);
  assert.equal(groundAt(STEPS.x, STEPS.head), COURT);
  assert.equal(groundAt(0, -15), KEEP_FLOOR);
  for (let step = -20; step <= 10; step++) assert.equal(groundAt(KEEP.x, FRONT.wall + step / 10), KEEP_FLOOR);
  assert.ok(insideRing(...RING[0].map((at) => at * 0.9) as [number, number]));
});

test('a watchman stands on the walk, on every stretch', () => {
  STRETCHES.forEach((long, nth) => {
    const { x, z } = onWatch(nth, nth === POSTERN.nth ? 7 : long / 2);
    assert.equal(walkAt(x, z), WALLS.walk);
  });
});
