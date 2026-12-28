// A device-free Bulwark instance, using the same build already fetched by the page.
import type { Batch, Streams } from './skin';
import type { SkinBatch } from '../pkg/bulwark';

export function listen(init: () => Promise<unknown>, Batch: typeof SkinBatch) {
  const ready = init();
  self.onmessage = async ({ data }: MessageEvent<Batch>) => {
    const { id, count, channels, parts } = data;
    let job: SkinBatch | undefined;
    try {
      await ready;
      job = new Batch(count, channels);
      for (const part of parts) {
        const { place, joint, map, position, normal, uv, color, joints, weights } = part;
        if (!job.append(place, joint, map ?? [], position, normal, uv ?? [], color ?? [], joints ?? [], weights ?? [])) {
          throw new Error('invalid skin streams');
        }
      }
      const streams: Streams = { position: job.positions(), normal: job.normals(), uv: job.uvs(),
        colour: job.colors(), skinIndex: job.indices(), skinWeight: job.weights() };
      self.postMessage({ id, streams }, { transfer: Object.values(streams).map(stream => stream.buffer) });
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    } finally {
      job?.free();
    }
  };
}
