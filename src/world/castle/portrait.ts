import { kept } from '../../core/kept';
import portraitUrl from './portrait.worker.ts?worker&url';
import { markRoom } from '../roomMarks';
import { keepFace, keepHeadShapes, specKey, type HeadSpec } from './folkHead';
import type { Portrait } from './portrait.worker';

/** One worker per person. A person whose worker is unavailable is painted and sculpted by the build, on
 *  the page (`headSteps`). */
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
      keepFace(head.who, hit.face);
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
      keepFace(head.who, made.face);
      keepHeadShapes(made.shapes);
      return; // the worker finishes its cache write and closes itself
    }
  } catch { /* unsupported module worker */ }
  finally { clearTimeout(deadline); }
  worker?.terminate();
  markRoom('castle', 'portrait fallback ' + head.who);
}
