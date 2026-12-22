// Two shortcuts of a fight's frame give what the long way gives: a mark on the floor written once while it lies whole
// on one level (fx/floorPatch.ts), and a big foe measured against the props of its own square alone
// (world/propSquares.ts).
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const source = (path) => fileURLToPath(new URL(`../../../src/${path}`, import.meta.url));
const LIFT = 0.03;
let floor, ground, squares;

before(async () => {
  const load = async (path) => (await runnerImport(source(path), { configFile: false, logLevel: 'error' })).module;
  [floor, ground, squares] = await Promise.all([
    load('fx/floorPatch.ts'), load('world/ground.ts'), load('world/propSquares.ts'),
  ]);
});

/** a seeded random number in [0, 1), the same every run */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** Each triangle of `patch` as it lies on the floor from (x, z), `scale` across: its corners in the world. */
function trianglesOf(patch, x, z, scale) {
  const points = patch.attributes.position.array;
  const triangles = [];
  for (let at = 0; at < patch.drawRange.count * 3; at += 9) {
    triangles.push([0, 3, 6].map((corner) => ({
      x: x + points[at + corner] * scale,
      y: points[at + corner + 1],
      z: z + points[at + corner + 2] * scale,
    })));
  }
  return triangles;
}

/** a triangle's area seen from above */
function areaFromAbove([a, b, c]) {
  return Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
}

/** How far the mark lies off the floor (m, the worst of its flat pieces' middles) and its area seen from above. */
function laid(patch, x, z, scale) {
  let off = 0;
  let area = 0;
  for (const triangle of trianglesOf(patch, x, z, scale)) {
    const seen = areaFromAbove(triangle);
    area += seen;
    if (seen < 1e-6) continue;
    const middle = { x: 0, y: 0, z: 0 };
    for (const corner of triangle) for (const axis of ['x', 'y', 'z']) middle[axis] += corner[axis] / 3;
    // the mark's levels change `LIFT` outside each step's edge, as it hangs over it
    const near = ground.GROUND_EDGES.some((edge) => (
      Math.abs(Math.max(Math.abs(middle.x), Math.abs(middle.z)) - edge) < LIFT * 2));
    if (!near) off = Math.max(off, Math.abs(middle.y - LIFT - ground.groundHeight(middle.x, middle.z)));
  }
  return { off, area };
}

test('a mark lies on the floor wherever it is taken, on a level or over the steps of the dais', () => {
  const random = seeded(7);
  const patch = floor.floorPatch(0.4, 1, 3, 24);
  floor.lay(patch, 30, 30, LIFT, 1);
  const whole = laid(patch, 30, 30, 1).area;
  assert.ok(whole > 2, 'a ring of an area');
  const heights = new Set();
  for (let place = 0; place < 400; place++) {
    const x = (random() - 0.5) * 24;
    const z = (random() - 0.5) * 24;
    const scale = 0.3 + random() * 4;
    floor.lay(patch, x, z, LIFT, scale);
    const { off, area } = laid(patch, x, z, scale);
    const where = `at (${x.toFixed(2)}, ${z.toFixed(2)}), ${scale.toFixed(2)} across`;
    assert.ok(off < 1e-4, `${where}: ${off.toFixed(3)} m off the floor`);
    assert.ok(Math.abs(area / (whole * scale * scale) - 1) < 1e-3, `${where}: its area whole`);
    heights.add(ground.groundHeight(x, z));
  }
  assert.equal(heights.size, 3, 'it was laid on every level');
});

test('a mark is written again only as it leaves its level', () => {
  const patch = floor.floorPatch(0, 1, 2, 16);
  floor.lay(patch, 20, 20, LIFT, 1);
  const written = patch.attributes.position.version;
  floor.lay(patch, 25, -20, LIFT, 2);
  assert.equal(patch.attributes.position.version, written, 'the same level, another place and size');
  floor.lay(patch, 0, 0, LIFT, 1);
  assert.ok(patch.attributes.position.version > written, 'up on the dais');
});

test('a big foe meets every prop it would meet measured against them all', () => {
  const random = seeded(11);
  const props = Array.from({ length: 60 }, () => ({
    x: (random() - 0.5) * 50, z: (random() - 0.5) * 50, r: 0.3 + random() * 1.4,
  }));
  const near = new squares.PropSquares();
  const touches = (prop, x, z, radius) => Math.hypot(prop.x - x, prop.z - z) < prop.r + radius;
  let met = 0;
  let listed = 0;
  const BODIES = 5000;
  for (let body = 0; body < BODIES; body++) {
    const x = (random() - 0.5) * 56;
    const z = (random() - 0.5) * 56;
    // wider bodies come later, as a boss does: every square is listed again for them
    const radius = 0.7 + (body / BODIES) * random() * 1.8;
    const list = near.near(props, x, z, radius);
    const all = props.filter((prop) => touches(prop, x, z, radius));
    assert.deepEqual(list.filter((prop) => touches(prop, x, z, radius)), all);
    met += all.length;
    listed += list.length;
  }
  assert.ok(met > 500, 'bodies met props');
  assert.ok(listed / BODIES < props.length / 4, `${(listed / BODIES).toFixed(1)} props a body of ${props.length}`);
});
