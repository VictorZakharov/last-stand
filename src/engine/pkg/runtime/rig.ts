// The page supplies local transforms. No scene traversal or temporary matrices per pose.
import { delivery } from './delivery.ts';
import type { SkinPose } from '../bulwark';
interface Local {
  readonly parent: Local | null;
  readonly matrixAutoUpdate: boolean;
  readonly matrixWorldAutoUpdate: boolean;
  readonly position: { x: number; y: number; z: number };
  readonly quaternion: { x: number; y: number; z: number; w: number };
  readonly scale: { x: number; y: number; z: number };
}

export function hierarchy(pose: SkinPose, root: Local, bones: readonly Local[]) {
  const nodes: Local[] = [root], parents: number[] = [];
  const ids = new Map<Local, number>([[root, 0]]);
  function index(node: Local): number {
    const known = ids.get(node);
    if (known !== undefined) return known;
    if (!node.parent) return -1;
    ids.set(node, -1);
    const parent = index(node.parent);
    if (parent < 0) return -1;
    parents.push(parent);
    const id = nodes.length;
    ids.set(node, id);
    nodes.push(node);
    return id;
  }
  const order = bones.map(index);
  if (order.includes(-1) || !pose.hierarchy(parents, order)) return;
  // A reparent or a manually written matrix invalidates this fast path. The host
  // can still supply exact worlds without rebuilding a rig in the middle of a clip.
  return (memory: WebAssembly.Memory, world: ArrayLike<number>): number => {
    const ptr = pose.locals();
    const local = new Float64Array(memory.buffer, ptr, 16 + 10 * parents.length);
    local.set(world);
    let at = 16;
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.parent !== nodes[parents[i - 1]] || !n.matrixAutoUpdate || !n.matrixWorldAutoUpdate) return 0;
      const p = n.position, q = n.quaternion, s = n.scale;
      local[at++] = p.x; local[at++] = p.y; local[at++] = p.z;
      local[at++] = q.x; local[at++] = q.y; local[at++] = q.z; local[at++] = q.w;
      local[at++] = s.x; local[at++] = s.y; local[at++] = s.z;
    }
    return pose.evaluate_locals();
  };
}

interface Transform { readonly elements: ArrayLike<number> }
interface Placed extends Local { readonly matrixWorld: Transform }

// Keep the host's own world calculation for manual transforms. No Wasm view can
// survive a yield, and reading a host matrix may itself trigger a Wasm allocation.
export function palette(Pose: typeof SkinPose, memory: WebAssembly.Memory, root: Placed,
    bones: readonly Placed[], inverses: readonly Transform[], inverseRoot: () => ArrayLike<number>) {
  const pose = new Pose(inverses.flatMap(m => Array.from(m.elements)));
  const local = hierarchy(pose, root, bones);
  const count = bones.length;
  let fallback: Float64Array | undefined;
  return {
    write(out: Float32Array, offset: number) {
      let packed = local?.(memory, root.matrixWorld.elements);
      if (packed) delivery.hierarchies++;
      else {
        fallback ??= new Float64Array((count + 1) * 16);
        fallback.set(inverseRoot());
        for (let i = 0; i < count; i++) fallback.set(bones[i].matrixWorld.elements, (i + 1) * 16);
        const input = pose.input();
        new Float64Array(memory.buffer, input, fallback.length).set(fallback);
        packed = pose.evaluate();
      }
      out.set(new Float32Array(memory.buffer, packed, count * 8), offset);
      delivery.poses++;
    },
    free() { pose.free(); },
  };
}

// Pre-initialisation path for a caller that already has a decomposed transform.
export function writeDual(q: Local['quaternion'], p: Local['position'], out: Float32Array, at: number) {
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  const tx = p.x, ty = p.y, tz = p.z;
  out[at] = qx;
  out[at + 1] = qy;
  out[at + 2] = qz;
  out[at + 3] = qw;
  out[at + 4] = 0.5 * (tx * qw + ty * qz - tz * qy);
  out[at + 5] = 0.5 * (-tx * qz + ty * qw + tz * qx);
  out[at + 6] = 0.5 * (tx * qy - ty * qx + tz * qw);
  out[at + 7] = 0.5 * (-tx * qx - ty * qy - tz * qz);
}
