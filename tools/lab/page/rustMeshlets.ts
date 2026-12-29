// Lab only. Re-create the old worker's output BEFORE starting the thread clock.
// The timed region includes wasm-bindgen copies, validation, any repacking and GPU submission.
import type { Engine } from '../../../src/engine/pkg/bulwark';
import { threadMark } from './callbacks.ts';

/** Trace uploads for one fight. Restore the original entry point even when the route fails. */
export function meshletUploads(engine: Engine, path: 'raw' | 'packed') {
  const packed = engine.add_packed_clusters;
  const counts = { uploads: 0, clusters: 0, corners: 0 };
  engine.add_packed_clusters = (mesh, words, spans, bones, balls, levels) => {
    let size = 0;
    for (let i = 1; i < spans.length; i += 2) size += spans[i];
    let indices = words, runs = spans;
    if (path === 'raw') {
      indices = new Uint32Array(size);
      runs = new Uint32Array(spans.length);
      let at = 0;
      for (let i = 0; i < spans.length; i += 2) {
        const start = spans[i], n = spans[i + 1];
        runs[i] = at;
        runs[i + 1] = n;
        for (let j = start; j < start + n; j++) indices[at++] = words[start + n + words[j]];
      }
    }
    const take = path === 'raw' ? engine.add_clusters : packed;
    const label = String(counts.uploads);
    threadMark(label, 'start');
    const accepted = take.call(engine, mesh, indices, runs, bones, balls, levels);
    threadMark(label, 'end');
    if (!accepted) throw new Error('refused ' + path + ' meshlets for ' + mesh);
    counts.uploads++;
    counts.clusters += bones.length;
    counts.corners += size;
    return accepted;
  };
  return { counts, restore() { engine.add_packed_clusters = packed; } };
}
