// A rung of the ladder simplifies each connected part by no more than a share of its own least size: a staff's band
// by a finer error than the body it's on, or kept whole; a speck smaller than the rung's error every way stays with
// the rung's own, which lets it go (simplifyIndex.ts `partsBySize`, #1589). And a crowd's copy is drawn from the fewer
// of its two ways of being thinned (`simplifiedIndex`, #1677).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partsBySize, simplifiedIndex } from '../../../src/entities/models/simplifyIndex.ts';

/** A box's eight corners and twelve triangles, its sides `size` (m), its corner at `at`, its points from `first`. */
function box(size, at, first) {
  const positions = [];
  for (let corner = 0; corner < 8; corner++) {
    positions.push(at[0] + (corner & 1) * size[0]);
    positions.push(at[1] + ((corner >> 1) & 1) * size[1]);
    positions.push(at[2] + ((corner >> 2) & 1) * size[2]);
  }
  const faces = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1,
    7, 3];
  return { positions, index: faces.map((corner) => corner + first) };
}

/** The boxes as one piece: their points and their triangles. */
function piece(boxes) {
  const positions = [];
  const index = [];
  for (const { size, at } of boxes) {
    const made = box(size, at, positions.length / 3);
    positions.push(...made.positions);
    index.push(...made.index);
  }
  return { positions: Float32Array.from(positions), index: Uint32Array.from(index) };
}

/** The error each group was given, by how many triangles it holds. */
const errorsOf = (groups) => groups.map((group) => [group.index.length / 3, group.error]);

const ERROR = 0.004;

test('a body takes the rung\'s error and a band on it a finer one', () => {
  const { positions, index } = piece([
    { size: [0.3, 0.3, 0.3], at: [0, 0, 0] },
    { size: [0.08, 0.044, 0.08], at: [1, 0, 0] },
  ]);
  // (the band's least side 4.4 cm: 2.2 mm allowed, the error halved once)
  assert.deepEqual(errorsOf(partsBySize(index, positions, ERROR)), [[12, ERROR], [12, ERROR / 2]]);
});

test('a part too small for the error halved three times is kept whole', () => {
  const { positions, index } = piece([{ size: [0.03, 0.005, 0.03], at: [0, 0, 0] }]);
  assert.deepEqual(errorsOf(partsBySize(index, positions, ERROR)), [[12, 0]]);
});

test('every rung halves its error for a part as often as the first rung does', () => {
  // (a strap 2.4 cm thick: 1.2 mm allowed at the first rung's 4 mm, halved twice; held to its 1.2 mm on every rung,
  // the 6 cm rung was kept whole, and no coarser rung gave up more of it than the first)
  const { positions, index } = piece([{ size: [0.3, 0.024, 0.3], at: [0, 0, 0] }]);
  for (const error of [0.004, 0.01, 0.025, 0.06]) {
    assert.deepEqual(errorsOf(partsBySize(index, positions, error)), [[12, error / 4]], `${error}`);
  }
});

test('a speck smaller than the error every way stays with the rung\'s own', () => {
  const { positions, index } = piece([{ size: [0.003, 0.002, 0.003], at: [0, 0, 0] }]);
  assert.deepEqual(errorsOf(partsBySize(index, positions, ERROR)), [[12, ERROR]]);
});

test('parts joined by a shared point are judged as one', () => {
  const { positions, index } = piece([
    { size: [0.3, 0.3, 0.3], at: [0, 0, 0] },
    { size: [0.03, 0.005, 0.03], at: [1, 0, 0] },
  ]);
  const joined = Uint32Array.from(index);
  joined[36] = 0;
  assert.deepEqual(errorsOf(partsBySize(joined, positions, ERROR)), [[24, ERROR]]);
});

/** A simplifier whose two ways leave `fewer` and `sloppy` triangles, whatever they're given. */
const leaving = ({ fewer, sloppy }) => ({
  simplify: () => [new Uint32Array(fewer * 3), 0],
  simplifySloppy: () => [new Uint32Array(sloppy * 3), 0],
  getScale: () => 1,
});
/** the triangles left of a piece of 10,000 aimed at 1,000 */
const leftOf = (ways) => {
  const detail = { share: 0.1, error: 0.02, sloppy: 0.035 };
  return simplifiedIndex(leaving(ways), new Uint32Array(30_000), new Float32Array(9), detail).length / 3;
};

test('a piece that gave up few triangles is thinned by the grid instead', () => {
  assert.equal(leftOf({ fewer: 6000, sloppy: 900 }), 900);
});

test('the grid is not taken where it leaves more than the first way did', () => {
  // (the Barkhide Hulk's bark: 3,800 left the first way, 11,200 by the grid, which was taken)
  assert.equal(leftOf({ fewer: 3800, sloppy: 8000 }), 3800);
});
