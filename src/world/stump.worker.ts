// Sculpts the forest's pool of stumps off the main thread while the game loads (world/stump.ts `preloadStump`),
// kept across visits in IndexedDB (`core/kept.ts`, store `'stumps'`).
import { keepAll, kept, useStore } from '../core/kept';
import { POOL, sculptStump, type PackedStump } from './stump';

useStore('stumps');
const KEY = `stumps:${POOL}`;

async function run(): Promise<void> {
  const cached = await kept<PackedStump[]>(KEY).catch(() => undefined);
  if (cached) {
    const buffers = cached.flatMap((s) => [s.positions.buffer, s.normals.buffer, s.uvs.buffer]);
    self.postMessage(cached, { transfer: buffers });
    self.close();
    return;
  }
  const stumps = Array.from({ length: POOL }, (_, k) => sculptStump(k));
  const keeping = keepAll([[KEY, stumps]]);
  const buffers = stumps.flatMap((stump) => [stump.positions.buffer, stump.normals.buffer, stump.uvs.buffer]);
  self.postMessage(stumps, { transfer: buffers });
  await keeping;
  self.close();
}

void run();
