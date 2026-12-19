// A skinned geometry's levels cut into clusters as Bulwark's pool of clustered meshes takes them (its gpu/pool.rs,
// `add_clusters`): each level (the geometry whole, then its ladder's rungs, `heroLadder.ts`) cut by meshoptimizer into
// clusters of up to 128 triangles, each with the bone most of its corners follow and its ball where it was bound.
// Pure: made on the page or in a worker (`clusterize.worker.ts`).
import type { MeshoptClusterizer as ClusterizerOf } from 'meshoptimizer/clusterizer';

export type Clusterizer = typeof ClusterizerOf;

/** a cluster's most triangles and corners (the engine draws a cluster as 384 corners at most) */
const MOST_TRIANGLES = 128;
const MOST_VERTICES = 128;

/** What a geometry is cut from: each level's index (its own vertices, the finest first), each level's error (m), and
 *  its vertices' places and skin (4 joints and weights a vertex). */
export interface ClustersAsked {
  levels: Uint32Array[];
  errors: number[];
  positions: Float32Array;
  joints: ArrayLike<number>;
  weights: ArrayLike<number>;
}

/** The clusters as `add_clusters` takes them: every level's indices, two numbers a cluster (its first index, how many),
 *  its bone, its ball (four floats), and two numbers a level (its clusters, its error). */
export interface Clusters {
  indices: Uint32Array;
  runs: Uint32Array;
  bones: Uint32Array;
  balls: Float32Array;
  levels: Float32Array;
}

/** The joint that moves vertex `vertex` most. */
function strongestJoint(asked: ClustersAsked, vertex: number): number {
  let best = 0;
  for (let at = 1; at < 4; at++) {
    if (asked.weights[vertex * 4 + at] > asked.weights[vertex * 4 + best]) best = at;
  }
  return asked.joints[vertex * 4 + best];
}

/** The joint most of `corners`' vertices follow. */
function boneOf(asked: ClustersAsked, corners: Uint32Array): number {
  const counts = new Map<number, number>();
  let best = 0;
  let most = 0;
  for (const vertex of corners) {
    const joint = strongestJoint(asked, vertex);
    const count = (counts.get(joint) ?? 0) + 1;
    counts.set(joint, count);
    if (count > most) {
      most = count;
      best = joint;
    }
  }
  return best;
}

/** `asked`'s levels cut into clusters. */
export function clustersOf(clusterizer: Clusterizer, asked: ClustersAsked): Clusters {
  const indices: number[] = [];
  const runs: number[] = [];
  const bones: number[] = [];
  const balls: number[] = [];
  const levels: number[] = [];
  asked.levels.forEach((level, at) => {
    const built = clusterizer.buildMeshlets(level, asked.positions, 3, MOST_VERTICES, MOST_TRIANGLES);
    const bounds = clusterizer.computeMeshletBounds(built, asked.positions, 3);
    for (let cluster = 0; cluster < built.meshletCount; cluster++) {
      const vertexAt = built.meshlets[cluster * 4];
      const triangleAt = built.meshlets[cluster * 4 + 1];
      const vertexCount = built.meshlets[cluster * 4 + 2];
      const triangleCount = built.meshlets[cluster * 4 + 3];
      const own = built.vertices.subarray(vertexAt, vertexAt + vertexCount);
      runs.push(indices.length, triangleCount * 3);
      for (let corner = 0; corner < triangleCount * 3; corner++) {
        indices.push(own[built.triangles[triangleAt + corner]]);
      }
      bones.push(boneOf(asked, own));
      const ball = bounds[cluster];
      balls.push(ball.centerX, ball.centerY, ball.centerZ, ball.radius);
    }
    levels.push(built.meshletCount, asked.errors[at]);
  });
  return {
    indices: Uint32Array.from(indices),
    runs: Uint32Array.from(runs),
    bones: Uint32Array.from(bones),
    balls: Float32Array.from(balls),
    levels: Float32Array.from(levels),
  };
}
