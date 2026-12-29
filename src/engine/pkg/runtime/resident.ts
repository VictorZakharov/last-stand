// The page keeps synchronous transforms and input queries. Mirror topology once, then send
// the versions of mapped values that changed. Ordered changes outlive superseded pictures.
import type { Engine, Front } from '../bulwark';
import type { Enqueue } from './operations.ts';
import type { Result } from './wire.ts';

export function resident(front: Front, memory: () => ArrayBufferLike, enqueue: Enqueue, result: () => Result | undefined) {
  const branch = front.add_node_branch.bind(front);
  let pulled = 0;
  const scene = () => result()?.scene;
  // Capture the original methods before installing these wrappers on Front.
  const bind = <K extends 'add_node' | 'set_node_parent' | 'drop_node' | 'draw_on_node' | 'set_node_drawn_mesh'
      | 'set_node_drawn_flags' | 'drop_node_drawn' | 'add_skin' | 'drop_skin' | 'outline_node'>(op: K) => {
    const call = front[op].bind(front) as (...args: Parameters<Engine[K]>) => number | void;
    return (...args: Parameters<Engine[K]>) => {
      const id = call(...args);
      enqueue(op, args, typeof id === 'number' ? id : undefined);
      return id;
    };
  };
  return {
    changes(records: number, floats: number, hidden: boolean) {
      const pointer = front.device_changes(records, floats, hidden);
      return new Uint8Array(memory(), pointer, front.prepared_len()).slice();
    },
    methods: {
      add_node: bind('add_node'),
      add_node_branch(parent: number, parents: Uint32Array) {
        const ids = branch(parent, parents);
        enqueue('add_node_branch', [parent, parents, ids]);
        return ids;
      },
      set_node_parent: bind('set_node_parent'),
      drop_node: bind('drop_node'),
      draw_on_node: bind('draw_on_node'),
      set_node_drawn_mesh: bind('set_node_drawn_mesh'),
      set_node_drawn_flags: bind('set_node_drawn_flags'),
      drop_node_drawn: bind('drop_node_drawn'),
      add_skin: bind('add_skin'),
      drop_skin: bind('drop_skin'),
      outline_node: bind('outline_node'),
      nodes_drawn: () => scene()?.nodes ?? new Float32Array(4),
      pool_held: () => scene()?.held ?? new Float64Array(5),
      pool_drawn: () => scene()?.drawn ?? new Uint32Array(5),
      add_clusters(...args: Parameters<Engine['add_clusters']>) {
        enqueue('add_clusters', args);
        return true;
      },
      add_packed_clusters(...args: Parameters<Engine['add_packed_clusters']>) {
        enqueue('add_packed_clusters', args);
        return true;
      },
      add_pulled(...args: Parameters<Engine['add_pulled']>) {
        enqueue('add_pulled', args, ++pulled);
        return pulled;
      },
      bake_diffuse(...args: Parameters<Engine['bake_diffuse']>) {
        enqueue('bake_diffuse', args);
        return true;
      },
      set_instance_mode(mode: number) { enqueue('set_instance_mode', [mode]); },
      set_moving_reuse(on: boolean) { enqueue('set_moving_reuse', [on]); },
      bake_lights(bounds: Float32Array, cell: number, lights: Float32Array, count: number,
        near: number, shelter: Float32Array) {
        if (bounds.length < 6 || shelter.length < 5 || !(cell > 0)) return 0;
        const packet = front.prepare(count, 0, true);
        const data = new Float32Array(memory(), packet, front.prepared_len());
        enqueue('present_lights', [data, bounds, cell, lights, near, shelter]);
        // All steps are ordered before the first picture using the new cache.
        return [0, 1, 2].reduce((n, axis) => n * Math.max(1, Math.ceil((bounds[axis + 3] - bounds[axis]) / cell)), 1);
      },
    },
  };
}
