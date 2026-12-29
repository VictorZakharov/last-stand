// Same kernel for immediate and worker builds. All returned buffers are owned by the caller.
import type { SkinBatch } from '../bulwark';
import type { SkinPart, Streams } from './skin';
import { mergeTriangles } from './triangles.ts';

export function geometry(Batch: typeof SkinBatch, parts: SkinPart[], count: number, channels: number): Streams | undefined {
  const job = new Batch(count, channels);
  try {
    for (const part of parts) {
      const { place, joint, map, position, normal, uv, color, joints, weights } = part;
      const bones = joints instanceof Float32Array ? Uint16Array.from(joints) : joints;
      if (!job.append(place, joint, map ?? [], position, normal, uv ?? [], color ?? [], bones ?? [], weights ?? [])) {
        return;
      }
    }
    return {
      triangles: mergeTriangles(parts, parts.map(p => p.triangles ?? null), count),
      bounds: job.bounds(), position: job.positions(), normal: job.normals(), uv: job.uvs(),
      colour: job.colors(), skinIndex: job.indices(), skinWeight: job.weights(),
    };
  } finally {
    job.free();
  }
}
