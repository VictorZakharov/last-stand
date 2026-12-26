// A leg's snaps between frames (page/legTurnRead.ts): a joint that turns in one frame what it should over several.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { degreesApart, longestCrossed, snapsOf, turnsBetween, whoseSnap } from '../page/legTurnRead.ts';

/** A turn of `degrees` about x. */
const about = (degrees) => {
  const half = (degrees * Math.PI) / 360;
  return { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) };
};
/** The same turn by its other quaternion. */
const negated = ({ x, y, z, w }) => ({ x: -x, y: -y, z: -z, w: -w });

test('two turns are as far apart as the angle between them, by either quaternion', () => {
  assert.ok(Math.abs(degreesApart(about(10), about(40)) - 30) < 1e-6);
  assert.ok(Math.abs(degreesApart(about(10), negated(about(40))) - 30) < 1e-6);
});

test('the first frame turned nothing', () => {
  const [first, second] = turnsBetween([about(20), about(25)]);
  assert.equal(first, 0);
  assert.ok(Math.abs(second - 5) < 1e-6);
});

test('a fast kick over several frames is no snap', () => {
  const kick = [0, 1, 6, 18, 36, 54, 66, 71, 72, 72].map(about);
  assert.deepEqual(snapsOf('kneeL', kick), []);
});

test('a leg let go of in one frame snaps, at that frame', () => {
  // (the solver's old blend: the pose whole until its weight came to one, then the planted leg)
  const legs = [0, 0.5, 1, 1.5, 2, 24, 24.5, 25, 25.5].map(about);
  const snaps = snapsOf('kneeL', legs);
  assert.equal(snaps.length, 1);
  assert.equal(snaps[0].frame, 5);
  assert.ok(Math.abs(snaps[0].turned - 22) < 1e-6);
});

test('a snap is the pose\'s own where the pose turned as fast, the solver\'s in a leg all its own', () => {
  assert.equal(whoseSnap({ shown: 30, posed: 28, solved: 30, before: 0.5, now: 0.4, stepped: false }), 'the pose\'s');
  assert.equal(whoseSnap({ shown: 30, posed: 2, solved: 30, before: 1, now: 1, stepped: false }), 'the solver\'s');
  assert.equal(whoseSnap({ shown: 30, posed: 2, solved: 30, before: 0.985, now: 0.987, stepped: false }),
    'the solver\'s');
});

test('a snap is the hand-over\'s in a leg part the pose\'s, and in the frame it comes to be all the solver\'s', () => {
  assert.equal(whoseSnap({ shown: 30, posed: 2, solved: 30, before: 0.5, now: 0.45, stepped: false }),
    'the hand-over\'s');
  assert.equal(whoseSnap({ shown: 30, posed: 2, solved: 30, before: 0.998, now: 1, stepped: false }),
    'the hand-over\'s');
});

test('a step that begins in the frame its leg comes to be all the solver\'s is the solver\'s own', () => {
  assert.equal(whoseSnap({ shown: 10, posed: 0, solved: 10, before: 0.998, now: 1, stepped: true }), 'the solver\'s');
  const early = { shown: 10, posed: 0, solved: 10, before: 0.8, now: 0.82, stepped: true };
  assert.equal(whoseSnap(early), 'the hand-over\'s');
});

test('a snap the solver never made is the floor\'s, whose foot is lifted out of it after', () => {
  assert.equal(whoseSnap({ shown: 30, posed: 2, solved: 3, before: 0.1, now: 0.05, stepped: false }), 'the floor\'s');
});

test('legs are crossed for as long as the left foot stands well to the right of the right one', () => {
  assert.deepEqual(longestCrossed([20, 6, -2, -4, 3, 20], [0, 0, 0, 0, 0, 0]), { from: 0, frames: 0, most: 0 });
  const apart = [20, -6, 4, -5, -12, -9, 2, -7];
  const standing = apart.map(() => 0);
  assert.deepEqual(longestCrossed(apart, standing), { from: 3, frames: 3, most: 12 });
  // (walking through its second frame, only what follows is stood)
  const walking = standing.map((pace, frame) => (frame === 4 ? 1.2 : pace));
  assert.deepEqual(longestCrossed(apart, walking), { from: 1, frames: 1, most: 6 });
});
