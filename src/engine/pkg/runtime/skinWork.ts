// A device-free Bulwark instance, using the same build already fetched by the page.
import type { Batch } from './skin';
import { geometry } from './geometry';
import type { SkinBatch } from '../bulwark';

export function listen(init: () => Promise<unknown>, Batch: typeof SkinBatch) {
  const ready = init();
  self.onmessage = async ({ data }: MessageEvent<Batch>) => {
    const { id, count, channels, parts } = data;
    try {
      await ready;
      const streams = geometry(Batch, parts, count, channels);
      if (!streams) throw new Error('invalid skin streams');
      self.postMessage({ id, streams }, { transfer: Object.values(streams).map(stream => stream.buffer) });
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  };
}
