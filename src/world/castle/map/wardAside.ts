// The ward's map painted by a worker (wardPaint.worker.ts), or not at all: it's painted on the page then.
import type { Spot } from '../../../data/castlePlan';
import type { MapPictures, MapSize } from '../../placeMap';

export interface WardAsk extends MapSize { lamps: readonly Spot[] }

/** how long the worker has before it's painted on the page instead (ms): the ward's own workers are at work as he walks in */
const LONGEST_MS = 4000;

/** The ward painted at `size`; null where no worker can. */
export function wardAside(size: MapSize, lamps: readonly Spot[]): Promise<MapPictures | null> {
  return new Promise((resolve) => {
    let worker: Worker | null = null;
    const end = (pictures: MapPictures | null): void => {
      clearTimeout(late);
      worker?.terminate();
      resolve(pictures);
    };
    const late = setTimeout(() => end(null), LONGEST_MS);
    try {
      worker = new Worker(new URL('./wardPaint.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<MapPictures>) => end(data);
      worker.onerror = () => end(null);
      worker.postMessage({ ...size, lamps } satisfies WardAsk);
    } catch {
      end(null);
    }
  });
}
