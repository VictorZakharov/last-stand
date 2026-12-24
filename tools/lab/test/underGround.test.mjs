// What the ground hides under it but for a hole (src/world/underGround.ts), on a pit 4 m wide and 6 m long.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Mesh, Node, PerspectiveCamera, Vec3 } from '../../../src/engine/api/index.ts';
import * as shapes from '../../../src/engine/api/shapes/index.ts';
import { hiddenByGround, hideDepths, lieUnder } from '../../../src/world/underGround.ts';

const HOLE = [-2, -6, 2, 0];
/** the pit's stones from `top` down to 3 m */
const below = (top) => new Box3(new Vec3(-2.3, -3, -6.3), new Vec3(2.3, top, 0));

// (3 m up and 20 m off, the line over the near edge meets the far wall 6.3 m on at 0.95 m down)
test('from far off a low eye sees none of the depths, only what lies nearer the ground', () => {
  const eye = new Vec3(0, 3, 20);
  assert.equal(hiddenByGround(eye, HOLE, below(-1)), true);
  assert.equal(hiddenByGround(eye, HOLE, below(-0.9)), false);
});

test('from the edge and from over it the depths are seen', () => {
  assert.equal(hiddenByGround(new Vec3(0, 3, 2), HOLE, below(-1)), false);
  assert.equal(hiddenByGround(new Vec3(0, 12, -3), HOLE, below(-1)), false);
});

test('an eye down in the pit, or a stone over the ground, is never told hidden', () => {
  assert.equal(hiddenByGround(new Vec3(0, -1, 20), HOLE, below(-1)), false);
  assert.equal(hiddenByGround(new Vec3(0, 3, 40), HOLE, below(0.1)), false);
});

test('the depths go out of the frame together: hidden by the ground, or their hole out of the view', () => {
  const made = lieUnder(HOLE), root = new Node();
  const stones = [-2, -5].map((z) => {
    const stone = new Mesh(shapes.box(1, 1, 1));
    stone.position.set(0, -2, z);
    root.add(stone);
    return stone;
  });
  root.updateMatrixWorld(true);
  stones.forEach(made);
  const leftOut = (from, to, all) => {
    const camera = new PerspectiveCamera(50, 1, 0.1, 200), out = [];
    camera.position.set(...from);
    camera.lookAt(new Vec3(...to));
    camera.updateMatrixWorld(true);
    hideDepths(camera, camera.position, (stone) => out.push(stone), all);
    return out.length;
  };
  assert.equal(leftOut([0, 3, 60], [0, 0, 0]), 2);
  assert.equal(leftOut([0, 6, 3], [0, -1, -3]), 0);
  assert.equal(leftOut([0, 6, 3], [0, 6, 30]), 2);
  assert.equal(leftOut([0, 6, 3], [0, -1, -3], true), 2);
});
