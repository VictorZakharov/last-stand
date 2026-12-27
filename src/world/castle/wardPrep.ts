import type { Relief } from '../ground';
import { markRoom } from '../roomMarks';
import type { Batch } from './sceneryData';

interface Prepared { board: import('../roomPack/pack').PackedValue; decor: 'done'; marble: ImageData; floors: Relief; paint: ImageData[]; knight: import('../chessKnight').Carving }

/** One short-lived worker per job. On a cold offline visit or a refused worker, use the page's own recipe. */
export async function prepare<K extends keyof Prepared>(job: K, receive?: (batch: Batch) => void): Promise<Prepared[K] | null> {
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const note = (state: string) => {
    if (job === 'decor' || job === 'board') markRoom('castleKeep', job + ' worker ' + state);
  };
  try {
    note('started');
    worker = new Worker(new URL('./wardPrep.worker.ts', import.meta.url), { type: 'module' });
    const running = worker;
    return await new Promise<Prepared[K] | null>((resolve) => {
      // Under contention, discarding active workers at five seconds forced all the maps
      // to be painted synchronously on the page just as it was uploading scenery.
      const arm = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { note('timeout'); resolve(null); }, 12000);
      };
      arm();
      let batches = 0;
      running.onerror = running.onmessageerror = () => { note('error'); resolve(null); };
      running.onmessage = ({ data }: MessageEvent<Prepared[K] | Batch | null>) => {
        if (data && typeof data === 'object' && 'nodes' in data) {
          if (++batches === 1) note('first batch');
          arm();
          receive?.(data);
          return;
        }
        // The grid worker closes itself once the cache write settles.
        if (job === 'floors') worker = undefined;
        note(data === null ? 'failed' : 'done');
        resolve(data);
      };
      running.postMessage(job);
    });
  } catch {
    note('refused');
    return null;
  } finally {
    clearTimeout(timer);
    worker?.terminate();
  }
}
