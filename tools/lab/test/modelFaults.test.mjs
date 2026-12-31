// The flicker a finished model's triangles show (`node/modelFaults.mjs`): two faces in one plane are read by how far
// apart they lie where they overlap, wherever in the room that is.
import assert from 'node:assert/strict';
import test from 'node:test';
import { flickering } from '../node/modelFaults.mjs';

/** which way the first face looks (rad up from the x axis: a stone of a window's arch), how far along its own plane it
 *  lies from the point nearest the room's middle (m), and half its side */
const LOOKS = 0.45;
const ALONG = 7;
const HALF = 0.05;
/** how far the second is set across the first (m: two that share corners are one part, never two in one plane) */
const ASIDE = 0.01;

/** The two triangles of a square about (`x`, `y`), looking `turn` up from the x axis, `aside` along z. */
function square([x, y], turn, look, aside = 0) {
  const [a, b, c, d] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    .map(([u, v]) => [x - u * HALF * Math.sin(turn), y + u * HALF * Math.cos(turn), v * HALF + aside]);
  return [[...a, ...b, ...c], [...a, ...c, ...d]].map((corners) => ({ corners, look }));
}

/** The middle of the first face, moved `out` the way it looks. */
const middle = (out = 0) => [
  -ALONG * Math.sin(LOOKS) + out * Math.cos(LOOKS),
  ALONG * Math.cos(LOOKS) + out * Math.sin(LOOKS),
];

test('two faces in one plane far from the middle flicker', () => {
  const faces = [...square(middle(), LOOKS, 'one'), ...square(middle(), LOOKS, 'two', ASIDE)];
  assert.equal(flickering(faces).length, 1);
});

test('two faces whose planes pass the middle alike, but stand 14 mm apart, do not', () => {
  const lean = 0.002;
  const under = -ALONG * Math.sin(lean);
  const faces = [...square(middle(), LOOKS, 'one'), ...square(middle(under), LOOKS + lean, 'two', ASIDE)];
  assert.equal(flickering(faces).length, 0);
});

test('two faces that lie in one place, their planes 1 mm apart at the middle, do', () => {
  const lean = 0.00014;
  const faces = [...square(middle(), LOOKS, 'one'), ...square(middle(), LOOKS + lean, 'two', ASIDE)];
  assert.equal(flickering(faces).length, 1);
});
