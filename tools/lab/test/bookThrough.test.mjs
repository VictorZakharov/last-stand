// What goes into the shut book Brother Hollis holds (page/bookThrough.ts): how deep a face is in the book's box.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { crosses, triangleIntoBox } from '../page/bookThrough.ts';

/** a book's half sizes: 5 cm thick, 24 tall, 18 deep */
const HALF = new Vec3(0.025, 0.12, 0.09);

/** A wide level face at a height, as a shelf's board is to the book over it. */
const boardAt = (height) => [new Vec3(-1, height, -1), new Vec3(1, height, -1), new Vec3(0, height, 1)];

const near = (read, wanted) => assert.ok(Math.abs(read - wanted) < 1e-6, `${read}, not ${wanted}`);

test('a board under the book or just touching it is not in it', () => {
  assert.equal(triangleIntoBox(boardAt(-0.2), HALF), 0);
  assert.equal(triangleIntoBox(boardAt(-0.12), HALF), 0);
});

test('a board through the book\'s foot is in it by how far its foot is past the board', () => {
  near(triangleIntoBox(boardAt(-0.1), HALF), 0.02);
});

test('a face standing beside the book, its plane through it, is not in it', () => {
  const beside = [new Vec3(0.3, -1, 0), new Vec3(0.3, 1, 0), new Vec3(0.6, 0, 0)];
  assert.equal(triangleIntoBox(beside, HALF), 0);
});

test('a hand reaching through a panel goes through it, and one before it or past its edge doesn\'t', () => {
  const panel = [new Vec3(0, 0, 0), new Vec3(0, 1, 0), new Vec3(0, 0, 1)];
  assert.equal(crosses(new Vec3(-0.1, 0.2, 0.2), new Vec3(0.1, 0.2, 0.2), ...panel), true);
  assert.equal(crosses(new Vec3(0.1, 0.2, 0.2), new Vec3(-0.1, 0.2, 0.2), ...panel), true);
  assert.equal(crosses(new Vec3(-0.3, 0.2, 0.2), new Vec3(-0.1, 0.2, 0.2), ...panel), false);
  assert.equal(crosses(new Vec3(-0.1, 0.8, 0.8), new Vec3(0.1, 0.8, 0.8), ...panel), false);
});

test('a small face wholly inside the book is in it', () => {
  const inside = [new Vec3(0, 0, 0), new Vec3(0.001, 0, 0), new Vec3(0, 0.001, 0)];
  assert.ok(triangleIntoBox(inside, HALF) > 0.02);
});
