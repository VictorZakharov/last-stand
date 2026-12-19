// A mesh of the game's own as Bulwark's virtual geometry takes it (engine/clustered.ts): its levels made by
// meshoptimizer's simplifier from the mesh itself, each cut into clusters of at most 128 triangles, and each
// cluster's test as the engine's GPU cut reads it (Bulwark's gpu/cut.rs, `TEST_FLOATS`). A level switches as one,
// as the chair field's (PR 1537): every cluster's error is its level's and measured over the whole mesh's ball, so
// the cut picks one level a thing, the finest whose error is under the pixels allowed.
import { MeshoptClusterizer } from 'meshoptimizer/clusterizer';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

/** the cut's test of a cluster (Bulwark's `TEST_FLOATS`) */
export const TEST_FLOATS = 16;
/** a parent's error over this is none: the coarsest level's (Bulwark's `NO_PARENT`) */
export const NO_PARENT = 1e30;
/** a cluster's most vertices and triangles (the engine's runs hold at most 384 indices) */
const CLUSTER = { vertices: 128, triangles: 128 };
/** each level's error asked of the simplifier, a share of the mesh's radius */
const SHARES = [0, 0.002, 0.004, 0.008, 0.016, 0.032, 0.064, 0.128];
/** a level is kept only when it has at most this share of the last kept one's triangles */
const FEWER = 0.85;
/** with its normals: what a normal turned by one (a unit of its own) counts for in a level's error (m). A level that
 *  folds a rounded edge into the faces beside it keeps that edge's corners' normals, bent, over the face: drawn near,
 *  a flat face is shaded as a pillow (the castle's stones: their arrises, rounded a centimetre, gone at the third
 *  level). Weighed in, such a level is counted as coarse as the shading it gets wrong. A shading's error doesn't
 *  shrink with distance as a shape's does: at 0.02 a level bending them half a radian counted a centimetre, was drawn
 *  from 10 m, and a low sun creased every stone of a wall across its face; at 0.1 some creases stayed, at 0.25 faint
 *  ones. */
const NORMAL_WEIGHT = 0.5;

/** What the engine is handed of a mesh: its indices (every level's clusters, a run each), each cluster's run (its
 *  first index and how many), the clusters' tests, those whose parents' errors are largest first; and what each
 *  level is: its triangles and its error (m) */
export interface Clustered {
  indices: Uint32Array;
  runs: Uint32Array;
  tests: Float32Array;
  levels: { triangles: number; error: number }[];
  /** how long the making took once meshoptimizer was ready (ms): one stretch of the thread it runs on */
  workMs: number;
}

interface Ball { x: number; y: number; z: number; r: number }

/** The ball round the corners `indices` name: its middle at their box's. */
export function ballOf(positions: Float32Array, indices: ArrayLike<number>): Ball {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < indices.length; k++) {
    for (let a = 0; a < 3; a++) {
      const v = positions[indices[k] * 3 + a];
      if (v < low[a]) low[a] = v;
      if (v > high[a]) high[a] = v;
    }
  }
  const x = (low[0] + high[0]) / 2, y = (low[1] + high[1]) / 2, z = (low[2] + high[2]) / 2;
  let r = 0;
  for (let k = 0; k < indices.length; k++) {
    const i = indices[k] * 3;
    r = Math.max(r, Math.hypot(positions[i] - x, positions[i + 1] - y, positions[i + 2] - z));
  }
  return { x, y, z, r };
}

/** `positions` (three floats a vertex) under `index` (three a triangle) as levels of clusters; with `normals`
 *  (three floats a vertex), each level's error the shading it gets wrong as well as the shape. */
export async function clusterLevels(positions: Float32Array, index: Uint32Array,
  normals?: Float32Array): Promise<Clustered> {
  await Promise.all([MeshoptClusterizer.ready, MeshoptSimplifier.ready]);
  const began = performance.now();
  const whole = ballOf(positions, index);
  const kept: { error: number; index: Uint32Array }[] = [];
  for (const share of SHARES) {
    if (!share) {
      kept.push({ error: 0, index });
      continue;
    }
    const [fewer, error] = normals
      ? MeshoptSimplifier.simplifyWithAttributes(index, positions, 3, normals, 3,
        [NORMAL_WEIGHT, NORMAL_WEIGHT, NORMAL_WEIGHT], null, 0, share * whole.r, ['ErrorAbsolute', 'Prune'])
      : MeshoptSimplifier.simplify(index, positions, 3, 0, share * whole.r, ['ErrorAbsolute', 'Prune']);
    if (!fewer.length) break;
    if (fewer.length > kept[kept.length - 1].index.length * FEWER) continue;
    // (the error it reached, not the one asked: it stops short of the target where nothing more can go, and a
    // level said coarser than it is is drawn nearer than it should be; never under the finer level's)
    kept.push({ error: Math.max(error, kept[kept.length - 1].error * 1.01, 1e-6), index: fewer });
  }
  const indices: number[] = [], runs: number[] = [], tests: Float32Array[] = [];
  let number = 0;
  kept.forEach((level, at) => {
    const parentError = kept[at + 1]?.error ?? NO_PARENT;
    const buffers = MeshoptClusterizer.buildMeshlets(level.index, positions, 3, CLUSTER.vertices, CLUSTER.triangles);
    for (let m = 0; m < buffers.meshletCount; m++) {
      const meshlet = MeshoptClusterizer.extractMeshlet(buffers, m);
      const run = Array.from(meshlet.triangles, (corner) => meshlet.vertices[corner]);
      runs.push(indices.length, run.length);
      for (const i of run) indices.push(i);
      const own = ballOf(positions, run);
      const test = new Float32Array(TEST_FLOATS);
      // (the ball its error is measured over, its parents' (the same: a level switches as one), its triangles')
      test.set([whole.x, whole.y, whole.z, whole.r, whole.x, whole.y, whole.z, whole.r, own.x, own.y, own.z, own.r]);
      test.set([level.error, parentError, number++], 12);
      tests.push(test);
    }
  });
  // (those whose parents' errors are largest first: the coarsest level's first)
  const order = tests.map((test, i) => ({ test, i })).sort((a, b) => b.test[13] - a.test[13] || a.i - b.i);
  const flat = new Float32Array(tests.length * TEST_FLOATS);
  order.forEach(({ test }, i) => flat.set(test, i * TEST_FLOATS));
  return {
    indices: Uint32Array.from(indices), runs: Uint32Array.from(runs), tests: flat,
    levels: kept.map((level) => ({ triangles: level.index.length / 3, error: level.error })),
    workMs: performance.now() - began,
  };
}
