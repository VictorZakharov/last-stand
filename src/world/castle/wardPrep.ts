import type { Relief } from '../ground';
import type { Batch } from './sceneryData';

interface Prepared { board: import('../roomPack/pack').PackedValue; decor: 'done'; marble: ImageData; floors: Relief; paint: ImageData[]; knight: import('../chessKnight').Carving }

/** One short-lived worker per job. On a cold offline visit or a refused worker, use the page's own recipe. */
export async function prepare<K extends keyof Prepared>(job: K, receive?: (batch: Batch) => void): Promise<Prepared[K] | null> {
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    worker = new Worker(new URL('./wardPrep.worker.ts', import.meta.url), { type: 'module' });
    const running = worker;
    return await new Promise<Prepared[K] | null>((resolve) => {
      // Under contention, discarding active workers at five seconds forced all the maps
      // to be painted synchronously on the page just as it was uploading scenery.
      timer = setTimeout(() => resolve(null), 12000);
      running.onerror = running.onmessageerror = () => resolve(null);
      running.onmessage = ({ data }: MessageEvent<Prepared[K] | Batch | null>) => {
        if (data && typeof data === 'object' && 'nodes' in data) {
          receive?.(data);
          return;
        }
        // The grid worker closes itself once the cache write settles.
        if (job === 'floors') worker = undefined;
        resolve(data);
      };
      running.postMessage(job);
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    worker?.terminate();
  }
}
