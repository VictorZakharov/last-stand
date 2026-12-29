// A device-free Bulwark instance, using the same build already fetched by the page.
import type { Batch } from './skin';
import { geometry } from './geometry';
import type { SkinBatch, pack_mesh } from '../bulwark';
import { loadMesh, type Loaded } from './meshLoad.ts';

export function listen(init: () => Promise<unknown>, Batch: typeof SkinBatch, pack: typeof pack_mesh) {
  const ready = init();
  self.onmessage = async ({ data }: MessageEvent<Batch>) => {
    const { id } = data;
    try {
      await ready;
      let streams, uploads: Loaded[];
      const transfer: ArrayBuffer[] = [];
      if ('meshes' in data) {
        uploads = data.meshes.map(mesh => loadMesh(pack, mesh));
      } else {
        streams = geometry(Batch, data.parts, data.count, data.channels);
        if (!streams) throw new Error('invalid skin streams');
        uploads = [loadMesh(pack, { ...streams, channels: data.channels })];
        for (const stream of Object.values(streams)) transfer.push(stream.buffer);
      }
      for (const upload of uploads) {
        transfer.push(upload.packet.buffer as ArrayBuffer);
        for (const level of upload.levels ?? []) if (level) transfer.push(level.buffer as ArrayBuffer);
      }
      self.postMessage({ id, streams, uploads }, { transfer });
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  };
}
