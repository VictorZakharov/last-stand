// A rung of the heroes' ladder simplifies a piece with no index of its own: its triangles each their own three
// points, welded by their place first (`welded` in simplifyIndex.ts), give up as many triangles as the same surface
// indexed. Unwelded, the simplifier collapses no edge across a split, and the heaviest pieces of a merged hero kept
// every triangle on the coarsest rung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { LOOK_FLOATS, simplifiedIndex, welded } from '../../../src/entities/models/simplifyIndex.ts';

/** a ball of `rings` by `segments` quads of radius `radius`, each triangle its own three points (as a piece made
 *  flat-shaded is), its points' normals pointing out and its map place its own on the ball's map */
function unindexedBall(rings, segments, radius) {
  const at = (ring, segment) => {
    const up = (ring / rings) * Math.PI;
    const round = (segment / segments) * Math.PI * 2;
    return [radius * Math.sin(up) * Math.cos(round), radius * Math.cos(up), radius * Math.sin(up) * Math.sin(round)];
  };
  const points = [];
  const maps = [];
  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const [a, b, c, d] = [at(ring, segment), at(ring + 1, segment), at(ring + 1, segment + 1), at(ring, segment + 1)];
      points.push(a, b, c, a, c, d);
      const [ua, ub] = [segment / segments, (segment + 1) / segments];
      const [va, vb] = [ring / rings, (ring + 1) / rings];
      maps.push([ua, va], [ua, vb], [ub, vb], [ua, va], [ub, vb], [ub, va]);
    }
  }
  const positions = Float32Array.from(points.flat());
  const looks = new Float32Array(points.length * LOOK_FLOATS);
  points.forEach((point, n) => {
    const length = Math.hypot(...point) || 1;
    looks.set([point[0] / length, point[1] / length, point[2] / length, 1, 1, 1, maps[n][0], maps[n][1]],
      n * LOOK_FLOATS);
  });
  const index = Uint32Array.from(points.map((_, n) => n));
  return { index, positions, looks };
}

const RUNG = { share: 0, error: 0.06, sloppy: 0.06, rung: true };
/** the rung a ball of 0.3 m is simplified by: its parts' cap, 5% of its 0.6 m, under `RUNG`'s error */
const CAPPED = { share: 0, error: 0.03, sloppy: 0.03, rung: true };

test('welding joins the corners each triangle had of its own', async () => {
  await MeshoptSimplifier.ready;
  const ball = unindexedBall(16, 24, 0.3);
  const joined = welded(ball.index, ball.positions, ball.looks);
  assert.equal(joined.index.length, ball.index.length - 24 * 2 * 3, 'the poles\' triangles of no size dropped');
  // (a point a place, but for the map's seam down one side and the poles, each of whose triangles has its own of it)
  assert.ok(joined.back.length <= 15 * 25 + 2 * 25, `${joined.back.length} points kept`);
  assert.equal(new Set(joined.place).size, 15 * 24 + 2, 'a place for each of the ball\'s points');
  assert.equal(joined.positions.length, joined.back.length * 3);
});

test('an unindexed piece gives up half its triangles or more on the coarsest rung', async () => {
  await MeshoptSimplifier.ready;
  const ball = unindexedBall(16, 24, 0.3);
  // (at the error its parts' cap allows the ball, a share of its least side: `partsBySize`)
  const fewer = simplifiedIndex(MeshoptSimplifier, ball.index.slice(), ball.positions, CAPPED, ball.looks);
  assert.ok(fewer, 'a rung made');
  assert.ok(fewer.length / ball.index.length < 0.5, `kept ${(fewer.length / ball.index.length * 100).toFixed(0)}%`);
});

test('canary: not welded, the simplifier gives up nothing worth a rung', async () => {
  await MeshoptSimplifier.ready;
  const ball = unindexedBall(16, 24, 0.3);
  const weights = Array(LOOK_FLOATS).fill(0);
  const [fewer] = MeshoptSimplifier.simplifyWithAttributes(ball.index, ball.positions, 3, ball.looks, LOOK_FLOATS,
    weights, null, 3, RUNG.error, ['ErrorAbsolute', 'Prune']);
  assert.ok(fewer.length / ball.index.length > 0.8, `kept ${(fewer.length / ball.index.length * 100).toFixed(0)}%`);
});
