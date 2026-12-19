// A mesh of the game's own made into levels of clusters for Bulwark's virtual geometry (src/engine/clusterLevels.ts):
// what the engine refuses (runs over 384 indices, indices past the vertices, tests out of order) never made, and the
// levels as the cut reads them: each coarser than the one before, its error over the finer's, the coarsest's parent
// none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clusterLevels, NO_PARENT, TEST_FLOATS } from '../../../src/engine/clusterLevels.ts';

/** An open tube 1 m round and 4 m tall, `sides` round and `rings` up, as a trunk is made. */
function tube(sides, rings) {
  const positions = [];
  for (let ring = 0; ring <= rings; ring++) {
    for (let side = 0; side < sides; side++) {
      const turn = side / sides * Math.PI * 2;
      positions.push(Math.cos(turn) * 0.5, ring / rings * 4, Math.sin(turn) * 0.5);
    }
  }
  const index = [];
  for (let ring = 0; ring < rings; ring++) {
    for (let side = 0; side < sides; side++) {
      const a = ring * sides + side, b = ring * sides + (side + 1) % sides;
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  return { positions: Float32Array.from(positions), index: Uint32Array.from(index) };
}

test('a tube made into levels of clusters as the engine takes them', async () => {
  const { positions, index } = tube(64, 40);
  const made = await clusterLevels(positions, index);
  const vertices = positions.length / 3;
  assert.equal(made.levels[0].triangles, index.length / 3, 'the finest level is the mesh itself');
  assert.equal(made.levels[0].error, 0);
  assert.ok(made.levels.length >= 3, `only ${made.levels.length} levels`);
  for (let k = 1; k < made.levels.length; k++) {
    assert.ok(made.levels[k].triangles < made.levels[k - 1].triangles, `level ${k} no coarser`);
    assert.ok(made.levels[k].error > made.levels[k - 1].error, `level ${k}'s error no larger`);
  }
  const runs = made.runs;
  assert.equal(runs.length % 2, 0);
  let covered = 0;
  for (let r = 0; r < runs.length; r += 2) {
    const [first, count] = [runs[r], runs[r + 1]];
    assert.equal(first, covered, 'runs one after another');
    assert.ok(count > 0 && count <= 384 && count % 3 === 0, `a run of ${count}`);
    covered += count;
  }
  assert.equal(covered, made.indices.length, 'the runs cover the indices');
  assert.ok(made.indices.every((i) => i < vertices), 'an index past the vertices');
  const tests = made.tests;
  assert.equal(tests.length, runs.length / 2 * TEST_FLOATS, 'a test a cluster');
  const triangles = made.levels.reduce((sum, level) => sum + level.triangles, 0);
  assert.equal(made.indices.length / 3, triangles, 'every level\'s triangles in the clusters');
  // (as the tests hold them: 32-bit floats)
  const errors = made.levels.map((level) => Math.fround(level.error));
  const numbers = new Set();
  for (let t = 0; t < tests.length; t += TEST_FLOATS) {
    const [error, parent, number] = [tests[t + 12], tests[t + 13], tests[t + 14]];
    if (t) assert.ok(parent <= tests[t - TEST_FLOATS + 13], 'parents\' errors largest first');
    assert.ok(error < parent, 'a cluster\'s error under its parent\'s');
    const level = errors.indexOf(error);
    assert.ok(level >= 0, 'an error no level has');
    assert.equal(parent, errors[level + 1] ?? Math.fround(NO_PARENT), 'its parent the next level\'s, or none');
    numbers.add(number);
  }
  assert.equal(numbers.size, tests.length / TEST_FLOATS, 'each cluster its own number');
});
