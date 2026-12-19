// A geometry's clusters handed to the engine's pool of clustered meshes (Bulwark's gpu/pool.rs, `add_clusters`): the
// game says a geometry's clusters once (a hero's merged slot's levels, `entities/models/heroClusters.ts`), and they
// go over as soon as the geometry has a mesh in the engine, and again each time it's made anew (the engine lets a
// mesh's clusters go with it). From then on the engine draws every record of that mesh its pool can draw (an opaque,
// one-sided material that cuts nothing), each at the level its size on the screen asks, in one draw a material.
import type { Geometry } from './api/index.ts';
import type { Core } from './core';

/** A geometry's clusters as the engine takes them (`entities/models/clusterize.ts`'s `Clusters`). */
export interface MeshClusters {
  indices: Uint32Array;
  runs: Uint32Array;
  bones: Uint32Array;
  balls: Float32Array;
  levels: Float32Array;
}

export class Clustered {
  private asked = new WeakMap<Geometry, MeshClusters>();
  /** the geometries whose mesh the engine took clusters for, and that mesh's id */
  private taken = new WeakMap<Geometry, number>();
  /** the geometries whose clusters the engine refused (past its largest buffer, #1595), drawn as any other since */
  private refusedOnes = new WeakSet<Geometry>();

  constructor(private core: Core) {}

  /** `geometry`'s clusters said (null: none), handed over now where it has mesh `id` (0: none yet). */
  set(geometry: Geometry, clusters: MeshClusters | null, id: number): void {
    if (clusters) this.asked.set(geometry, clusters);
    else this.asked.delete(geometry);
    const had = this.taken.get(geometry);
    if (!clusters && had) {
      this.core.engine.drop_clusters(had);
      this.taken.delete(geometry);
      return;
    }
    if (id) this.handOver(geometry, id);
  }

  /** `geometry`'s mesh `id` made or written again: its clusters, if it has any, handed over to it. */
  handOver(geometry: Geometry, id: number): void {
    const clusters = this.asked.get(geometry);
    if (!clusters) return;
    const { indices, runs, bones, balls, levels } = clusters;
    const took = this.core.engine.add_clusters(id, indices, runs, bones, balls, levels);
    this.core.freshViews();
    if (took) {
      this.taken.set(geometry, id);
      return;
    }
    // Refused (clusters it can't draw, or no room for them): said no more, so the geometry is drawn as any other.
    this.taken.delete(geometry);
    this.asked.delete(geometry);
    this.refusedOnes.add(geometry);
  }

  /** Whether `geometry`'s clusters are said and not refused: once drawn, it's handed over (its mesh made). */
  said(geometry: Geometry): boolean {
    return this.asked.has(geometry);
  }

  /** Whether the engine refused `geometry`'s clusters. */
  refused(geometry: Geometry): boolean {
    return this.refusedOnes.has(geometry);
  }

  /** Whether the engine draws `geometry` by its clusters. */
  drawn(geometry: Geometry): boolean {
    return this.taken.has(geometry);
  }
}
