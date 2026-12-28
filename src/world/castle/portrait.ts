import { kept } from '../../core/kept';
import { keepWardFace, readyMap } from '../../core/textures';
import portraitUrl from './portrait.worker.ts?worker&url';
import { markRoom } from '../roomMarks';
import { keepHeadShapes, preloadHead, specKey, type HeadSpec } from '../../entities/models/head';
import type { Portrait } from './portrait.worker';

/** One worker per person. Fall back to the normal head and face loaders if this worker is unavailable. */
export async function portrait(head: HeadSpec, detail: number): Promise<void> {
  let worker: Worker | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const name = `${specKey(head)}@${detail}`;
    // The worker's hashed script path is the producer stored by kept.ts. On a hit
    // skip starting, parsing and initializing a sculptor for each individual face.
    const producer = new URL(portraitUrl, location.href).pathname;
    const hit = await kept<Portrait>('ward:' + name, 'heads', producer).catch(() => undefined);
    if (hit) {
      keepWardFace(head.who, hit.face);
      keepHeadShapes(hit.shapes);
      markRoom('castle', 'portrait cached ' + head.who);
      return;
    }
    const making = worker = new Worker(portraitUrl, { type: 'module', name });
    const made = await new Promise<Portrait | null>((resolve) => {
      deadline = setTimeout(() => resolve(null), 15000);
      making.onmessage = (event: MessageEvent<Portrait | null>) => resolve(event.data);
      making.onerror = making.onmessageerror = () => resolve(null);
    });
    if (made) {
      markRoom('castle', 'portrait made ' + head.who);
      keepWardFace(head.who, made.face);
      keepHeadShapes(made.shapes);
      return; // the worker finishes its cache write and closes itself
    }
  } catch { /* unsupported module worker */ }
  finally { clearTimeout(deadline); }
  worker?.terminate();
  markRoom('castle', 'portrait fallback ' + head.who);
  await Promise.all([preloadHead(head, detail), readyMap('face', head.who, 'ward')]);
}
