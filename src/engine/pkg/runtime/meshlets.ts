// Meshoptimizer-compatible input. The worker owns the clusterizer and its module.
// Adapted from Last Stand's clusterize.ts (MIT, licenses/last-stand.txt).
interface Meshlets {
  meshlets: Uint32Array;
  meshletCount: number;
  triangles: Uint8Array;
  vertices: Uint32Array;
}

interface Clusterizer {
  buildMeshlets(indices: Uint32Array, positions: Float32Array, stride: number, vertices: number,
    triangles: number): Meshlets;
  computeMeshletBounds(set: Meshlets, positions: Float32Array, stride: number):
    { centerX: number; centerY: number; centerZ: number; radius: number }[];
}

export interface ClusterSource {
  levels: Uint32Array[];
  errors: number[];
  positions: Float32Array;
  joints: ArrayLike<number>;
  weights: ArrayLike<number>;
}

export interface PackedClusters {
  indices: Uint32Array;
  runs: Uint32Array;
  bones: Uint32Array;
  balls: Float32Array;
  levels: Float32Array;
}

// One vote per vertex, not per corner. Keep the first joint to reach the winning count.
function followed(source: ClusterSource, vertices: Uint32Array): number {
  const { joints, weights } = source;
  if (!joints.length) return 0;
  const votes = new Map<number, number>();
  let bone = 0, most = 0;
  for (const vertex of vertices) {
    const first = vertex * 4;
    let best = first;
    for (let at = first + 1; at < first + 4; at++) {
      if (weights[at] > weights[best]) best = at;
    }
    const joint = joints[best];
    const count = (votes.get(joint) ?? 0) + 1;
    votes.set(joint, count);
    if (count > most) { bone = joint; most = count; }
  }
  return bone;
}

/** Build in a worker and transfer all five buffers to add_packed_clusters. A run is its
 *  local corner indices immediately followed by the table of mesh vertices. Offsets in
 *  the output are word offsets. Input triangle offsets are bytes and may include padding. */
export function packClusters(builder: Clusterizer, source: ClusterSource): PackedClusters {
  const { positions } = source;
  const levels = new Float32Array(source.levels.length * 2);
  let count = 0, words = 0;
  const sets = source.levels.map((level, i) => {
    const set = builder.buildMeshlets(level, positions, 3, 128, 128);
    levels[2 * i] = set.meshletCount;
    levels[2 * i + 1] = source.errors[i];
    count += set.meshletCount;
    for (let j = 0; j < set.meshletCount * 4; j += 4) {
      words += set.meshlets[j + 2] + 3 * set.meshlets[j + 3];
    }
    return set;
  });
  const indices = new Uint32Array(words);
  const runs = new Uint32Array(count * 2);
  const bones = new Uint32Array(count);
  const balls = new Float32Array(count * 4);
  let at = 0, id = 0;
  for (const set of sets) {
    const bounds = builder.computeMeshletBounds(set, positions, 3);
    const { meshlets, vertices, triangles } = set;
    for (let i = 0; i < set.meshletCount; i++, id++) {
      const m = i * 4;
      const start = meshlets[m], from = meshlets[m + 1];
      const size = meshlets[m + 2], corners = 3 * meshlets[m + 3];
      if (start + size > vertices.length || from + corners > triangles.length) {
        throw new RangeError('meshlet outside its vertex or triangle stream');
      }
      const table = vertices.subarray(start, start + size);
      runs[2 * id] = at;
      runs[2 * id + 1] = corners;
      indices.set(triangles.subarray(from, from + corners), at);
      indices.set(table, at + corners);
      at += corners + size;
      bones[id] = followed(source, table);
      const ball = bounds[i];
      balls[id * 4] = ball.centerX;
      balls[id * 4 + 1] = ball.centerY;
      balls[id * 4 + 2] = ball.centerZ;
      balls[id * 4 + 3] = ball.radius;
    }
  }
  return { indices, runs, bones, balls, levels };
}
