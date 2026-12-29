// A piece's footprint as circles, read from its outline seen from above (src/world/solids.ts, `lab solids`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { circlesOfHull, hullOf, leastBoxOf } from '../../../src/world/solids.ts';

/** The corners of a box `w` by `d` turned `yaw` about (x, z). */
function boxCorners(x, z, w, d, yaw) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => {
    const lx = (sx * w) / 2;
    const lz = (sz * d) / 2;
    return { x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos };
  });
}

/** Whether every point is inside one of the circles (within a hair). */
const covered = (points, circles) => points.every((p) => circles.some((c) => Math.hypot(p.x - c.x, p.z - c.z) <= c.r + 1e-9));

test('the hull of a box and points inside it is the box\'s corners', () => {
  const corners = boxCorners(0, 0, 2, 1, 0);
  const hull = hullOf([...corners, { x: 0, z: 0 }, { x: 0.5, z: 0.2 }]);
  assert.equal(hull.length, 4);
});

test('the least box round a turned box is the box, its long side its length', () => {
  const box = leastBoxOf(hullOf(boxCorners(1, 2, 3, 0.8, 0.6)));
  assert.ok(Math.abs(box.half - 1.5) < 1e-9);
  assert.ok(Math.abs(box.across - 0.4) < 1e-9);
  assert.ok(Math.abs(box.x - 1) < 1e-9 && Math.abs(box.z - 2) < 1e-9);
});

test('a long piece is covered by a row of circles, a round one by one', () => {
  const long = boxCorners(0, 0, 2.2, 0.9, 0.3);
  const row = circlesOfHull(hullOf(long), 0.76);
  assert.ok(row.length >= 2, `${row.length} circles`);
  assert.ok(covered(long, row));
  const square = boxCorners(4, -1, 0.9, 0.8, 1.1);
  const one = circlesOfHull(hullOf(square), 0.76);
  assert.equal(one.length, 1);
  assert.ok(covered(square, one));
  assert.ok(one[0].r < 0.65, `r ${one[0].r}`);
});

test('a circle row reaches no farther than it must past a long piece\'s sides', () => {
  const row = circlesOfHull(hullOf(boxCorners(0, 0, 4, 0.4, 0)), 1);
  for (const circle of row) assert.ok(circle.r <= 0.2 * 1.25 + 1e-9, `r ${circle.r}`);
});

test('a wide piece is cut into strips, its circles reaching no farther past its sides than a row\'s', () => {
  const table = boxCorners(0, 0, 2.2, 1.5, 0.4);
  const circles = circlesOfHull(hullOf(table), 0.8);
  assert.ok(covered(table, circles));
  const strips = Math.ceil(0.75 / 0.45);
  for (const circle of circles) assert.ok(circle.r <= (0.75 / strips) * 1.25 + 1e-9, `r ${circle.r}`);
  const asked = circlesOfHull(hullOf(table), 0.8, 0, true);
  assert.equal(asked.length, 1);
});

test('a piece with trim is kept off between its trim and half of it in from what is drawn', () => {
  const trim = 0.02;
  const [half, across] = [1.115, 0.769];
  const circles = circlesOfHull(hullOf(boxCorners(0, 0, 2 * half, 2 * across, 0)), 0.88, 0, false, trim);
  const reach = Math.max(...circles.map((c) => Math.abs(c.z) + c.r));
  assert.ok(reach <= across - trim / 2 + 1e-9 && reach > across - trim, `reaches ${reach}`);
  assert.ok(covered(boxCorners(0, 0, 2 * (half - trim), 2 * (across - trim), 0), circles));
});
