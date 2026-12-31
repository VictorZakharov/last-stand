// The foe studio's holes and the kit's sealed hollows, each on a ball whose faults are planted: a triangle left out, a
// side cut by the box, another ball within it. And what makes a sculpt
// quick, held to what it is whole: the parts near a
// place alone, and the surface followed from block to block of the grid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Euler, Mat4, Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { joined } from '../../../src/entities/models/form/joined.ts';
import { withoutHollows } from '../../../src/entities/models/form/solid.ts';
import { smoothed, strand } from '../../../src/entities/models/form/strand.ts';
import { ellipsoid } from '../../../src/entities/models/sdf.ts';
import { surfaceNets } from '../../../src/entities/models/surfaceNets.ts';
import { holesIn } from '../../foes/holes.ts';

const CELL = 0.05;
const boxOf = (half) => new Box3(new Vec3(-half, -half, -half), new Vec3(half, half, half));
const ball = (x, y, z) => Math.hypot(x, y, z) - 0.4;
/** a ball with a hollow in its middle, as strands wound over a core leave between them */
const hollowBall = (x, y, z) => Math.max(ball(x, y, z), 0.2 - Math.hypot(x, y, z));

test('a closed skin has no holes', () => {
  const { index, positions } = surfaceNets(ball, boxOf(0.6), CELL);
  assert.deepEqual(holesIn(index, positions, boxOf(0.6), CELL), []);
});

test('a triangle left out is one hole, where it was', () => {
  const { index, positions } = surfaceNets(ball, boxOf(0.6), CELL);
  const holes = holesIn(index.slice(3), positions, boxOf(0.6), CELL);
  assert.equal(holes.length, 1);
  const corner = [0, 1, 2].map((axis) => positions[index[0] * 3 + axis]);
  assert.ok(Math.hypot(...corner.map((v, axis) => v - holes[0].at[axis])) < 2 * CELL);
});

test("a side the net's box cuts is no hole", () => {
  const { index, positions } = surfaceNets(ball, boxOf(0.3), CELL);
  assert.ok(index.length > 0);
  assert.deepEqual(holesIn(index, positions, boxOf(0.3), CELL), []);
});

test('a hollow sealed inside a skin is left out, and the skin kept whole', () => {
  const solid = surfaceNets(ball, boxOf(0.6), CELL);
  const hollow = surfaceNets(hollowBall, boxOf(0.6), CELL);
  assert.ok(hollow.index.length > solid.index.length);
  assert.equal(withoutHollows(hollow).index.length, solid.index.length);
  assert.equal(withoutHollows(solid).index.length, solid.index.length);
});

test('a skin cut open by its box is kept, whichever way its volume reads', () => {
  const cut = surfaceNets(ball, new Box3(new Vec3(0.1, -0.6, -0.6), new Vec3(0.6, 0.6, 0.6)), CELL);
  assert.equal(withoutHollows(cut).index.length, cut.index.length);
});

/** a part laid at `at`, turned, `scale` times its size */
const laid = (shape, blend, at, scale = 1, more = {}) => {
  const turn = new Quat().setFromEuler(new Euler(0.4, 1.1, -0.3));
  const place = new Mat4().compose(new Vec3(...at), turn, new Vec3(scale, scale, scale));
  return { shape, blend, bones: [[0, 1]], frame: new Float64Array(place.invert().elements), ...more };
};
const root = (seed) => strand(smoothed([0, 1, 2, 3, 4].map((i) => [
  0.3 * Math.sin(seed + i), 0.2 * i - 0.4, 0.3 * Math.cos(seed * 2 + i),
]), 8), [0.05, 0.015]);
const BODY = [
  laid(ellipsoid(0, 0, 0, 0.3, 0.4, 0.2), 0.05, [0, 0, 0]),
  laid(root(0), 0.03, [0, 0, 0]),
  laid(root(2), 0.02, [0.1, 0.1, 0], 2.4),
  laid(root(4), 0.02, [0, 0, 0.1], 1, { cut: true }),
  laid(ellipsoid(0, 0, 0, 0.1, 0.05, 0.1), 0.02, [0.2, 0.2, 0.1], 1, { over: true }),
];

test('the parts near a place alone give the distance the whole body does, wherever the surface is near', () => {
  const whole = joined(BODY);
  let read = 0;
  for (let n = 0; n < 4000; n++) {
    const at = [0.7, 1.1, 1.7].map((step, axis) => ((n * step * 0.618 + axis * 0.3) % 1) * 1.6 - 0.8);
    const near = whole.near(...at, 0.05);
    for (const off of [[0, 0, 0], [0.028, -0.028, 0.028], [-0.049, 0, 0]]) {
      const point = at.map((v, axis) => v + off[axis]);
      const d = whole(...point);
      if (Math.abs(d) > 0.03) continue;
      read++;
      assert.equal(near(...point), d);
    }
  }
  assert.ok(read > 500, `only ${read} points near the surface`);
});

test('a surface a rough field calls far is followed from block to block, whole', () => {
  // (three times its true distance: every block the ball's skin runs into but the nearest few reads as far)
  const rough = Object.assign((x, y, z) => ball(x, y, z) * (y > 0 ? 6 : 1), { farShare: 0.8 });
  const { index, positions } = surfaceNets(rough, boxOf(0.6), CELL / 2);
  assert.deepEqual(holesIn(index, positions, boxOf(0.6), CELL / 2), []);
  assert.equal(index.length, surfaceNets(ball, boxOf(0.6), CELL / 2).index.length);
});
