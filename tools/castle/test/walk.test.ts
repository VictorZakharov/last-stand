// The floor walked (../walk.ts): an unseen wall found, a piece walked through found, and an honest room clean.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkOver, type Ground } from '../walk.ts';
import { freeSpace, visits } from '../rounds.ts';

test('revisiting the same arch requires leaving it first, even with two copies of the coordinates', () => {
  const arch = [1, 2] as const;
  for (const end of [arch, [1, 2]] as const) {
    const route = visits([arch, [4, 5], end]);
    route.sample(1, 2);
    route.sample(1.08, 2);
    route.sample(1, 2);
    route.sample(4, 5);
    assert.equal(route.reached, 2);
    route.sample(1, 2);
    assert.equal(route.reached, 3);
  }
});

test('a clear pair of stops can still lead through a table on the return', () => {
  const table = { x: 0, z: 0, r: 0.43, h: 0.78, aloft: false };
  const route = [{ at: [-2, 0] }, { at: [0, 2] }, { at: [2, 0] }] as const;
  assert.deepEqual(freeSpace(route, false, [table]), { gap: -0.43, leg: 2, x: 0, z: 0 });
  assert.equal(freeSpace(route, true, [table]).gap, Infinity);
  assert.ok(freeSpace([route[0], route[1], { ...route[2], via: [[0, -2]] }], false, [table]).gap > 0.9);
  assert.equal(freeSpace([{ at: [0, 0] }, { at: [0, 0] }], false, [table]).gap, -0.43);
});

type Spot = { x: number; z: number };
const RADIUS = 0.4;
const HALF = 5;

/** the room's four walls and a table 2 m a side at its middle's east, as triangles seen from above */
function drawn(): Ground['drawn'] {
  const box = (x0: number, z0: number, x1: number, z1: number): Ground['drawn'] => {
    const [a, b, c, d]: Spot[] = [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
    return [[a, b, c], [a, c, d]];
  };
  return [...box(-HALF, -HALF, HALF, -4.8), ...box(-HALF, 4.8, HALF, HALF), ...box(-HALF, -HALF, -4.8, HALF),
    ...box(4.8, -HALF, HALF, HALF), ...box(1, -1, 3, 1)];
}

/** Kept in the walls and off the table, where `table` says it stands. */
const kept = (table = true, wall = 4.8) => (at: Spot): void => {
  const reach = wall - RADIUS;
  at.x = Math.max(-reach, Math.min(reach, at.x));
  at.z = Math.max(-4.8 + RADIUS, Math.min(4.8 - RADIUS, at.z));
  if (table && Math.abs(at.x - 2) < 1 + RADIUS && Math.abs(at.z) < 1 + RADIUS) at.x = 1 - RADIUS;
};

const ground = (resolve: Ground['resolve']): Ground =>
  ({ drawn: drawn(), half: { x: HALF, z: HALF }, from: { x: 0, z: 0 }, radius: RADIUS, resolve });

test('a room kept as it is drawn is clean', () => {
  const { closed, through, open, reached } = walkOver(ground(kept()));
  assert.deepEqual([closed, through], [[], []]);
  assert.equal(open, reached);
});

test('an unseen wall across the room is found', () => {
  const { closed } = walkOver(ground(kept(true, 2)));
  assert.equal(closed.length, 2);
  assert.ok(closed[0].area > 10);
});

test('a table nothing keeps him off is walked through', () => {
  const { through } = walkOver(ground(kept(false)));
  assert.equal(through.length, 1);
  assert.ok(Math.abs(through[0].x - 2) < 0.1);
});

test('a spot he can come to and one he cannot', () => {
  const walked = walkOver(ground(kept(true, 2)));
  assert.ok(walked.comesTo({ x: 1, z: 3 }, 0.5));
  assert.ok(!walked.comesTo({ x: 4, z: 3 }, 0.5));
});

/** A wall across the room's south, 2 m in, with a gap `wide` in its middle, kept off as it's drawn. */
function halved(wide: number): Ground {
  const [near, far] = [2, 2.2];
  const side = (x0: number, x1: number): Ground['drawn'] => [
    [{ x: x0, z: near }, { x: x1, z: near }, { x: x1, z: far }],
    [{ x: x0, z: near }, { x: x1, z: far }, { x: x0, z: far }],
  ];
  const table = kept();
  const resolve = (at: Spot): void => {
    table(at);
    const across = Math.abs(at.x) > wide / 2 - RADIUS;
    if (across && at.z > near - RADIUS && at.z < far + RADIUS) at.z = near - RADIUS;
  };
  const base = ground(resolve);
  return { ...base, drawn: [...base.drawn, ...side(-HALF, -wide / 2), ...side(wide / 2, HALF)] };
}

test('a gap a body squeezes through, too narrow to look open, is told with where it is', () => {
  const { narrow } = walkOver(halved(1));
  assert.equal(narrow.length, 1);
  assert.ok(Math.abs(narrow[0].by.x) < 0.3 && Math.abs(narrow[0].by.z - 2.1) < 0.4);
});

test('a gap wide enough to look open is no fault', () => {
  assert.deepEqual(walkOver(halved(1.5)).narrow, []);
});
