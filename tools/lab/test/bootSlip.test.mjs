// How far a boot on the ground slipped (`page/bootSlip.ts`), on a boot made up for it: rolled over an edge it hasn't,
// slid it has, and the sole's middle line alone, read as it once was, says a rolling boot slides.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mat4, Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { bearingPoints, leastMoved } from '../page/bootSlip.ts';

/** the made-up boot: half as wide as this, its toe and heel this far from the ankle, its sole under it (m) */
const HALF = 0.055, TOE = 0.22, HEEL = 0.1, SOLE = 0.08;
const over = (point) => point.y;

/** Every corner of the boot, the ankle's height and the sole. */
const boot = [];
for (const x of [-HALF, HALF]) {
  for (const y of [-SOLE, 0]) for (const z of [-HEEL, 0, TOE]) boot.push(new Vec3(x, y, z));
}
const middle = Array.from({ length: 33 }, (_, i) => new Vec3(0, -SOLE, -HEEL + i / 100));

/** `points` with the boot tipped `deg` about its outer edge, which stays where it lies on the floor. */
function tipped(points, deg, slid = 0) {
  const turn = new Quat().setFromAxisAngle(new Vec3(0, 0, 1), -deg * Math.PI / 180);
  const edge = new Vec3(HALF, -SOLE, 0);
  const at = new Vec3(HALF + slid, 0, 0).sub(edge.clone().applyQuaternion(turn));
  const matrix = new Mat4().compose(at, turn, new Vec3(1, 1, 1));
  return points.map((point) => point.clone().applyMatrix4(matrix));
}

test('the points that bear on the ground are the sole and its edges, none of the ankle', () => {
  const bearing = bearingPoints(boot);
  assert.ok(bearing.every((point) => point.y === -SOLE));
  assert.equal(bearing.filter((point) => boot.includes(point)).length, 4);
});

test('a flat boot turned on its ball has not slipped', () => {
  const ball = new Vec3(0, 0, 0.15);
  const turnedBy = (points, deg) => {
    const turn = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), deg * Math.PI / 180);
    return points.map((point) => point.clone().sub(ball).applyQuaternion(turn));
  };
  const bearing = bearingPoints(boot);
  assert.ok(leastMoved(turnedBy(bearing, 12), turnedBy(bearing, 0), over) < 0.0006);
  const outline = bearing.filter((point) => boot.includes(point));
  assert.ok(leastMoved(turnedBy(outline, 12), turnedBy(outline, 0), over) > 0.01, 'the canary: its outline alone');
});

test('a boot tipped further about its edge has not slipped', () => {
  const bearing = bearingPoints(boot);
  assert.ok(leastMoved(tipped(bearing, 40), tipped(bearing, 25), over) < 1e-9);
  const asMiddle = leastMoved(tipped(middle, 40), tipped(middle, 25), over);
  assert.ok(asMiddle > 0.005, `the canary: its middle line alone moved ${asMiddle} m`);
});

test('a boot that slides on its edge as it tips has slipped by as much', () => {
  const bearing = bearingPoints(boot);
  const slip = leastMoved(tipped(bearing, 40, 0.02), tipped(bearing, 25), over);
  assert.ok(Math.abs(slip - 0.02) < 1e-9, `${slip}`);
});
