// The castle's stones asked of workers (world/castleStones.worker.ts), a few at once: each kind's mesh and its levels
// of clusters, and the stone's maps (world/castleMaps.ts), made beside the page as its room is built
// (world/castleRoom.ts).
import type { Clustered } from '../engine/clusterLevels';
import type { StoneKind, StoneMesh } from './castlePieces';

/** A kind made: its mesh, its levels and the triangles it was made with before its finest was kept to what its
 *  surface needs. */
export interface StoneMade { mesh: StoneMesh; made: Clustered; dense: number }
/** The stone's maps: colour and roughness, then slope, cavity and height (`castleMaps.ts`). */
export interface StoneMaps { colour: Uint8Array; relief: Uint8Array }

/** Every kind made and the maps, as many workers at once as the device has threads to spare (two to four); the maps
 *  asked first, the longest job. */
export function makeStones(kinds: readonly StoneKind[]): Promise<{ stones: StoneMade[]; maps: StoneMaps }> {
  const count = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 2));
  const workers = Array.from({ length: Math.min(count, kinds.length) },
    () => new Worker(new URL('./castleStones.worker.ts', import.meta.url), { type: 'module', name: 'castle stones' }));
  const stones: StoneMade[] = new Array(kinds.length);
  let maps: StoneMaps | null = null;
  // (-1 the maps, then each kind)
  let next = -1;
  const work = (worker: Worker): Promise<void> => new Promise((resolve, reject) => {
    const ask = (): void => {
      if (next >= kinds.length) {
        resolve();
        return;
      }
      const at = next++;
      const what = at < 0 ? 'the maps' : `stone ${at}`;
      worker.onmessage = (event: MessageEvent<{ ask: number; error?: string } & StoneMade & StoneMaps>) => {
        if (event.data.error) {
          reject(new Error(`castle: ${what}: ${event.data.error}`));
          return;
        }
        if (at < 0) maps = { colour: event.data.colour, relief: event.data.relief };
        else stones[at] = { mesh: event.data.mesh, made: event.data.made, dense: event.data.dense };
        ask();
      };
      worker.onerror = (event) => reject(new Error(`castle: ${what}: ${event.message}`));
      worker.postMessage(at < 0 ? { ask: at, maps: true } : { ask: at, kind: kinds[at] });
    };
    ask();
  });
  return Promise.all(workers.map(work)).then(() => ({ stones, maps: maps! })).finally(() => {
    for (const worker of workers) worker.terminate();
  });
}
