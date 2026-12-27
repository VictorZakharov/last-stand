// What stands before a body, by its outline (src/world/outline.ts, `Wall.faceAhead`): the walls of a passage he walks
// along are beside him, whichever way the passage lies, and the wall at its end is before him.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { facesBefore } from '../../../src/world/outline.ts';

const RADIUS = 0.4;
const REACH = 3;

/** A box from (x0, z0) to (x1, z1) turned by `turn` about the middle, as an outline. */
function box([x0, x1], [z0, z1], turn) {
  const about = (x, z) => [x * Math.cos(turn) + z * Math.sin(turn), z * Math.cos(turn) - x * Math.sin(turn)];
  const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => about(x, z));
  const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, z]) => about(x, z));
  return { points: new Float32Array(corners.flat()), normals: new Float32Array(sides.flat()) };
}

/** What a body at (x, z) going along (ux, uz) of that turned frame meets of `outlines`; null for nothing. */
function met(outlines, [x, z], [ux, uz], turn) {
  const about = (left, out) => [left * Math.cos(turn) + out * Math.sin(turn), out * Math.cos(turn) - left
    * Math.sin(turn)];
  const [px, pz] = about(x, z);
  const [wayX, wayZ] = about(ux, uz);
  const face = { along: REACH, off: 0, nx: 0, nz: 0 };
  for (const outline of outlines) facesBefore(outline, px, pz, wayX, wayZ, RADIUS, face);
  return face.along < REACH ? face : null;
}

test('the sides of a passage are beside him, whichever way it lies', () => {
  for (const turn of [0, 0.3, 1.1, 2.6, -1.62]) {
    const sides = [box([-3, 3], [1.2, 4], turn), box([-3, 3], [-4, -1.2], turn)];
    for (const across of [-0.75, 0, 0.75]) {
      for (const way of [1, -1]) assert.equal(met(sides, [-1 * way, across], [way, 0], turn), null);
    }
  }
});

test('a wall across his way is before him, by how far its face is off him', () => {
  const wall = [box([2, 3], [-4, 4], 0.7)];
  const face = met(wall, [0, 0], [1, 0], 0.7);
  assert.ok(Math.abs(face.off - (2 - RADIUS)) < 1e-6);
  assert.ok(Math.abs(face.along - (2 - RADIUS)) < 1e-6);
});

test('met aslant, it says how far the face is, not how far along his way', () => {
  const slant = Math.SQRT1_2;
  const face = met([box([1, 3], [-9, 9], 0)], [0, 0], [slant, slant], 0);
  assert.ok(Math.abs(face.off - (1 - RADIUS)) < 1e-6);
  assert.ok(face.along > face.off);
});

test('what he walks away from is not before him', () => {
  assert.equal(met([box([1, 3], [-4, 4], 0)], [0, 0], [-1, 0], 0), null);
});
