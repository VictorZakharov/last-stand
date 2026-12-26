import type { Node } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { markRoom } from '../roomMarks';
import { restore, type Batch } from './sceneryData';
import type { CastleMats } from './mats';
import type { Raising } from './raising';
import type { Ward } from './ward';

export type Part = 'walls' | 'towers' | 'market' | 'garden';
export type Pieces = Omit<Raising, 'mats'> & { obstacles: Obstacle[]; stretches: Ward['stretches'][number][] };
interface Reply { value?: Batch; cached?: boolean; error?: string }

function request(part: Part): Promise<Reply> {
  return new Promise<Reply>((resolve) => {
    const worker = new Worker(new URL('./scenery.worker.ts', import.meta.url), { type: 'module' });
    const fail = () => {
      clearTimeout(timeout);
      worker.terminate();
      resolve({});
    };
    const timeout = setTimeout(fail, 12000);
    worker.onerror = worker.onmessageerror = fail;
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      clearTimeout(timeout);
      resolve(data); // worker closes after its IndexedDB transaction settles
    };
    worker.postMessage(part);
  }).catch(() => ({}));
}

export type Scenery = (part: Part, parent: Node, mats: CastleMats) =>
  Generator<void | PromiseLike<unknown>, Pieces | null, undefined>;

/** Start the independent batches together. Rejoin in recipe order, retaining shared geometry,
 *  cutaway nodes and obstacle references. Attach only a complete batch, or build it locally. */
export function startScenery(): Scenery {
  const pending = new Map<Part, Promise<void>>();
  const ready = new Map<Part, Reply>();
  for (const part of ['walls', 'towers', 'market', 'garden'] as const) {
    pending.set(part, request(part).then((answer) => { ready.set(part, answer); }));
  }
  return function* (part, parent, mats) {
    // An already settled promise would still cost an extra painted frame.
    if (!ready.has(part)) yield pending.get(part);
    const reply = ready.get(part)!;
    ready.delete(part);
    pending.delete(part);
    try {
      if (!reply.value) throw new Error(reply.error ?? 'Worker unavailable');
      const pieces = yield* restore(reply.value, mats);
      for (const child of [...pieces.group.children]) parent.add(child);
      markRoom('castle', part + (reply.cached ? ' cached' : ' generated'));
      return pieces;
    } catch (error) {
      markRoom('castle', part + ' fallback');
      console.warn('Building castle ' + part + ' locally', error);
      return null;
    }
  };
}
