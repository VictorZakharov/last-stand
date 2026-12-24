// What a building hides behind it (src/world/behindWalls.ts), on solids and parts small enough to work out by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Mesh, Node, Plane, Vec3 } from '../../../src/engine/api/index.ts';
import * as shapes from '../../../src/engine/api/shapes/index.ts';
import { mulberry } from '../../../src/util.ts';
import { boxFaces, collectBehind, onTheMove, partsBehind, standsElsewhere } from '../../../src/world/behindWalls.ts';

/** A wall 10 m wide, 4 m high and 2 m deep, its middle at the world's. */
const WALL = new Box3(new Vec3(-5, 0, -1), new Vec3(5, 4, 1));
const wall = (openTop = false) => ({ faces: boxFaces(WALL), bounds: WALL, openTop, whole: () => true });

/** An eye 10 m before the wall, 2 m up. */
const EYE = new Vec3(0, 2, 10);

/** A village of balls of over 400 triangles, 1 m across, a name and a place each. */
function village(places) {
  const root = new Node();
  for (const [name, at] of Object.entries(places)) {
    const ball = new Mesh(shapes.sphere(0.5, 24, 16));
    ball.name = name;
    ball.position.set(...at);
    root.add(ball);
  }
  root.updateMatrixWorld(true);
  return root;
}

/** The names of `root`'s parts hidden from `eye` by `solid` (`asked`: its openings and how shadows fall). */
function hiddenNames(solid, root, eye = EYE, asked = {}) {
  const out = new Set();
  collectBehind(solid, eye, partsBehind(root, () => false), out, asked);
  return [...out].map((part) => part.name).sort();
}

// (from 9 m before the wall's face, its 5 m to a side hide 8.06 m at the balls' near side: the edge's reaches 8.3)
test('a closed solid hides what is wholly behind it, and nothing beside, over or before it', () => {
  const root = village({
    behind: [0, 1, -5], beside: [12, 1, -5], edge: [7.8, 1, -5], before: [0, 1, 4],
    over: [0, 8, -5], within: [0, 1, -1],
  });
  assert.deepEqual(hiddenNames(wall(), root), ['behind']);
});

test('what is under the ground is read from the ground up', () => {
  assert.deepEqual(hiddenNames(wall(), village({ sunk: [0, -0.2, -5] })), ['sunk']);
});

test('from beside the solid it hides what is past its side', () => {
  const placed = village({ past: [-9, 1, 0], behind: [0, 1, -5] });
  assert.deepEqual(hiddenNames(wall(), placed, new Vec3(15, 1, 0)), ['past']);
});

test('an eye at the solid or in it hides nothing', () => {
  const root = village({ behind: [0, 1, -5] });
  assert.deepEqual(hiddenNames(wall(), root, new Vec3(0, 2, 1.1)), []);
  assert.deepEqual(hiddenNames(wall(), root, new Vec3(0, 2, 0)), []);
});

test('an open top hides nothing higher than it, a closed one does', () => {
  const root = village({ high: [0, 4.2, -2] });
  const low = new Vec3(0, 0.5, 2);
  assert.deepEqual(hiddenNames(wall(), root, low), ['high']);
  assert.deepEqual(hiddenNames(wall(true), root, low, { seen: () => false }), []);
});

test('what an opening shows stays', () => {
  const root = village({ behind: [0, 1, -5], shown: [2, 1, -5] });
  assert.deepEqual(hiddenNames(wall(true), root, EYE, { seen: (box) => box.max.x > 1 }), ['behind']);
});

test('what throws its shadow out past the solid stays, and casts it', () => {
  // (tops 1.5 m up: under a light 4 m along x for each metre up, their shadows fall 6 m to the side)
  const root = village({ middle: [0, 1, -5], side: [4, 1, -5] });
  assert.deepEqual(hiddenNames(wall(), root, EYE, { fall: { x: 4, z: 0 } }), ['middle']);
  assert.deepEqual(hiddenNames(wall(), root, EYE, { fall: { x: -4, z: 0 } }), ['middle', 'side']);
});

/** Whether the line from `eye` to `point` meets `box`, worked out a side at a time. */
function lineMeets(box, eye, point) {
  let enters = 0, leaves = 1;
  for (const side of ['x', 'y', 'z']) {
    const along = point[side] - eye[side];
    if (Math.abs(along) < 1e-9) {
      if (eye[side] < box.min[side] || eye[side] > box.max[side]) return false;
      continue;
    }
    const first = (box.min[side] - eye[side]) / along, second = (box.max[side] - eye[side]) / along;
    enters = Math.max(enters, Math.min(first, second));
    leaves = Math.min(leaves, Math.max(first, second));
  }
  return enters <= leaves;
}

test('whatever a hidden part shades is hidden with it, however high off the ground it hangs', () => {
  // (4000 balls of 1 m up to 3.5 m off the ground, lights from every side: about half are hidden)
  const random = mulberry(7);
  const between = (from, to) => from + (to - from) * random();
  const slack = new Box3(WALL.min.clone().addScalar(-1e-6), WALL.max.clone().addScalar(1e-6));
  const root = village({ part: [0, 0, 0] });
  const [part] = root.children;
  let hidden = 0;
  for (let turn = 0; turn < 4000; turn++) {
    part.position.set(between(-9, 9), between(0.5, 4), between(-12, -2));
    root.updateMatrixWorld(true);
    standsElsewhere(part);
    const fall = { x: between(-3, 3), z: between(-3, 3) };
    const eye = new Vec3(between(-8, 8), between(1, 5), between(3, 14));
    if (!hiddenNames(wall(), root, eye, { fall }).length) continue;
    hidden++;
    const { x, y, z } = part.position;
    for (let corner = 0; corner < 8; corner++) {
      const height = y + (corner & 1 ? 0.5 : -0.5);
      const shade = new Vec3(x + (corner & 2 ? 0.5 : -0.5) + fall.x * height, 0,
        z + (corner & 4 ? 0.5 : -0.5) + fall.z * height);
      assert.ok(lineMeets(slack, eye, shade), `a shadow in sight: ${JSON.stringify({ at: { x, y, z }, eye, fall })}`);
    }
  }
  assert.ok(hidden > 200, `${hidden} hidden`);
});

test('what throws its shadow into a building with openings stays', () => {
  const root = village({ near: [0, 1, -3], far: [0, 1, -12] });
  const asked = { seen: () => false, fall: { x: 0, z: 2 } };
  assert.deepEqual(hiddenNames(wall(true), root, EYE, asked), ['far']);
  assert.deepEqual(hiddenNames(wall(), root, EYE, { fall: asked.fall }), ['far', 'near']);
});

test('a roof hides what its slopes stand before, not what shows past them', () => {
  // (a ridge along x 8 m up, its slopes down to 4 m at each side: the line to the higher ball's top passes the ridge
  // 8.3 m up)
  const ridge = new Vec3(0, 8, 0);
  const slope = (side) => new Plane().setFromNormalAndCoplanarPoint(new Vec3(0, 5, 4 * side).normalize(), ridge);
  const bounds = new Box3(new Vec3(-5, 0, -5), new Vec3(5, 8, 5));
  const walls = boxFaces(new Box3(bounds.min, new Vec3(5, 100, 5)));
  const house = { faces: [...walls, slope(1), slope(-1)], bounds, openTop: false, whole: () => true };
  const root = village({ middle: [0, 5, -8], over: [0, 10, -8] });
  assert.deepEqual(hiddenNames(house, root, new Vec3(0, 3, 20)), ['middle']);
});

test('a group kept is gone into, one hidden is hidden whole', () => {
  const root = new Node();
  const group = village({ first: [-1, 1, -5], second: [1, 1, -5] });
  group.name = 'group';
  root.add(group);
  root.updateMatrixWorld(true);
  assert.deepEqual(hiddenNames(wall(), root), ['group']);
  const out = new Set();
  collectBehind(wall(), EYE, partsBehind(root, (part) => part === group), out);
  assert.deepEqual([...out].map((part) => part.name).sort(), ['first', 'second']);
});

test('a part said to stand elsewhere is read again, and the group it is in', () => {
  const root = new Node();
  const group = village({ stone: [0, 1, -5], other: [1, 1, -5] });
  group.name = 'group';
  root.add(group);
  root.updateMatrixWorld(true);
  assert.deepEqual(hiddenNames(wall(), root), ['group']);
  const [stone] = group.children;
  stone.position.set(12, 1, -5);
  root.updateMatrixWorld(true);
  standsElsewhere(stone);
  assert.deepEqual(hiddenNames(wall(), root), ['other']);
});

test('a part on the move is never hidden, nor the group it is in, till it stands still again', () => {
  const root = new Node();
  const group = village({ stone: [0, 1, -5], other: [1, 1, -5] });
  group.name = 'group';
  root.add(group);
  root.updateMatrixWorld(true);
  assert.deepEqual(hiddenNames(wall(), root), ['group']);
  const [stone] = group.children;
  onTheMove(stone);
  assert.deepEqual(hiddenNames(wall(), root), ['other']);
  standsElsewhere(stone);
  assert.deepEqual(hiddenNames(wall(), root), ['group']);
});
