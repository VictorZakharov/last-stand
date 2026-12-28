import type { Geometry, Mesh, Node } from '../../engine/api/index.ts';
import { casterMaterial } from '../breakableShadows';
import { keepShadowsOnly } from '../culling';
import type { Obstacle } from '../../types';
import { markRoom } from '../roomMarks';
import type { GreenMats } from './gardenMaps';
import { restore, type Batch } from './sceneryData';
import type { CastleMats } from './mats';
import type { Stood } from './pass/planted';
import type { Outcrop } from './pass/rocks';
import type { Raising } from './raising';
import type { Ward } from './ward';

export type Part = 'walls' | 'towers' | 'market' | 'court' | 'mews' | 'woods' | 'garden' | 'terrain' | 'gates' | 'quarters';
export type Pieces = Omit<Raising, 'mats'> & {
  obstacles: Obstacle[];
  stretches: Ward['stretches'][number][];
  fountain?: { basin: Geometry; tiers: Geometry };
  land?: { rocks: Outcrop[]; trees: Stood[] };
  casters?: Mesh[];
  keep?: Node;
  stairs?: { upper: Node; shell: Node }[];
};
interface Reply { value?: Batch; cached?: boolean; error?: string }

/** Reuse the loaded geometry code across batches. Each answer is usable immediately. */
function request(parts: Part[], answer: (part: Part, reply: Reply) => void): void {
  let worker: Worker | undefined;
  const left = new Set(parts);
  const fail = () => {
    clearTimeout(timer);
    worker?.terminate();
    for (const part of left) answer(part, {});
    left.clear();
  };
  // A worker can supply five batches. A slow first load used to discard
  // the last three even while results were arriving normally.
  const idleMs = 12000;
  // Vite serves the worker's import graph module by module on a cold dev
  // boot. Only the initial response gets extra time, never a shipped build.
  let timer = setTimeout(fail, import.meta.env.DEV ? 45000 : idleMs);
  try {
    worker = new Worker(new URL('./scenery.worker.ts', import.meta.url), { type: 'module' });
    worker.onerror = worker.onmessageerror = fail;
    worker.onmessage = ({ data }: MessageEvent<Reply & { part: Part }>) => {
      if (!left.delete(data.part)) return;
      answer(data.part, data);
      clearTimeout(timer);
      if (left.size) timer = setTimeout(fail, idleMs);
    };
    worker.postMessage(parts);
  } catch { fail(); }
}

export type Scenery = (part: Part, parent: Node, mats: CastleMats, green?: GreenMats) =>
  Generator<void | PromiseLike<unknown>, Pieces | null, undefined>;

/** Start the independent batches together. Rejoin in recipe order, retaining shared geometry,
 *  cutaway nodes and obstacle references. Attach only a complete batch, or build it locally. */
export function startScenery(): Scenery {
  const pending = new Map<Part, Promise<void>>();
  const ready = new Map<Part, Reply>();
  const finish = new Map<Part, () => void>();
  const answer = (part: Part, reply: Reply) => {
    ready.set(part, reply);
    finish.get(part)!();
    finish.delete(part);
    markRoom('castle', part + ' received');
  };
  // The builder joins terrain, gates and quarters first, in that order.
  // Give each a worker. The woods are large but aren't joined until the garden.
  const batches: Part[][] = [['terrain', 'woods'], ['gates', 'walls', 'garden'], ['quarters', 'court', 'towers', 'market', 'mews']];
  for (const parts of batches) {
    for (const part of parts) pending.set(part, new Promise<void>((resolve) => finish.set(part, resolve)));
    request(parts, answer);
  }
  return function* (part, parent, mats, green) {
    // An already settled promise would still cost an extra painted frame.
    if (!ready.has(part)) yield pending.get(part);
    const reply = ready.get(part)!;
    ready.delete(part);
    pending.delete(part);
    try {
      if (!reply.value) throw new Error(reply.error ?? 'Worker unavailable');
      const pieces = yield* restore(reply.value, mats, casterMaterial, green);
      if (pieces.casters) keepShadowsOnly(pieces.casters);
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
