// A hero's merged slot's levels cut and packed off the page: a slot's five levels are a call of
// several ms, made as his slots settle, which a frame shouldn't carry.
import { MeshoptClusterizer } from 'meshoptimizer/clusterizer';
import { packClusters, type ClusterSource, type PackedClusters } from '../../engine/pkg/runtime/meshlets';

/** A geometry to cut: its id on the page, and what it's cut from (copies, handed over). */
export interface ClusterizeAsked extends ClusterSource {
  id: number;
}

/** A geometry's clusters, by its id (none where cutting it threw, and what it threw). */
export interface ClusterizeMade {
  id: number;
  clusters: PackedClusters | null;
  error?: string;
}

const ready = MeshoptClusterizer.ready;

self.onmessage = async (event: MessageEvent<ClusterizeAsked>) => {
  const id = event.data.id;
  try {
    await ready;
    const clusters = packClusters(MeshoptClusterizer, event.data);
    const made: ClusterizeMade = { id, clusters };
    const buffers = [clusters.indices, clusters.runs, clusters.bones, clusters.balls, clusters.levels];
    (self as unknown as Worker).postMessage(made, buffers.map((array) => array.buffer));
  } catch (error) {
    const made: ClusterizeMade = { id, clusters: null, error: String(error) };
    (self as unknown as Worker).postMessage(made);
  }
};
