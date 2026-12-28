// Numeric construction only. The page supplies materials and attaches the meshes.
import type { Geometry } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { earthworks } from './earthworks';
import { sowWard, wardTurf } from './wardTurf';

const buffers: Transferable[] = [];
function pack(geometry: Geometry) {
  const attributes = Object.entries(geometry.attributes).map(([name, { array, itemSize }]) => {
    buffers.push(array.buffer);
    return { name, array, itemSize };
  });
  const index = geometry.index!.array;
  buffers.push(index.buffer);
  return { attributes, index };
}
export type PackedGround = ReturnType<typeof pack>;

function finish<T>(steps: Generator<void, T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

let seeds: Parameters<typeof wardTurf>[1];
self.onmessage = ({ data }: MessageEvent<Obstacle[] | null | 'sow'>) => {
  self.postMessage('started');
  if (data === 'sow') {
    seeds = finish(sowWard());
    return;
  }
  const pieces = data ? finish(wardTurf(data, seeds)).map(pack)
    : finish(earthworks()).map(({ material, geometry }) => ({ material, geometry: pack(geometry) }));
  self.postMessage(pieces, { transfer: buffers });
};
