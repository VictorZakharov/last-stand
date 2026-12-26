import { keepWardFace, readyMap } from '../../core/textures';
import { markRoom } from '../roomMarks';
import { keepHeadShapes, preloadHead, specKey, type HeadSpec } from '../../entities/models/head';
import type { Portrait } from './portrait.worker';

/** One worker per person. Fall back to the normal head and face loaders if this worker is unavailable. */
export async function portrait(head: HeadSpec, detail: number): Promise<void> {
  let worker: Worker | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const name = `${specKey(head)}@${detail}`;
    const making = worker = new Worker(new URL('./portrait.worker.ts', import.meta.url), { type: 'module', name });
    const made = await new Promise<Portrait | null>((resolve) => {
      deadline = setTimeout(() => resolve(null), 15000);
      making.onmessage = (event: MessageEvent<Portrait | null>) => resolve(event.data);
      making.onerror = making.onmessageerror = () => resolve(null);
    });
    if (made) {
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
