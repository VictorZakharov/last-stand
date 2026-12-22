// Every foe's sculpted pieces made in workers as the game loads (form/sculpt.worker.ts, one a kind, a few at once) and
// kept across visits, for the first model of each kind to take (form/lay.ts `sculptSteps`): on the page each was one
// task of a second or more. A kind no worker brought is made on the page as it's first built.
import type { Geometry } from '../../../engine/api/index.ts';
import { unpacked, type PackedPieces } from './packed';

/** the kinds sculpted in pieces, each a folder in models/sculpts/ */
export const SCULPTED_KINDS: string[] = Object.keys(import.meta.glob('../sculpts/*/pieces.ts'))
  .map((path) => path.split('/')[2]);

/** the workers at once: they share the loading's cores with the maps', the heads' and the hands' */
const AT_ONCE = 3;

const made = new Map<string, Map<string, Geometry>>();
const coming = new Map<string, Promise<void>>();
/** the kinds whose worker has answered, with their pieces or without */
const come = new Set<string>();
const queue: (() => void)[] = [];
let running = 0;

/** A kind's pieces a worker made, for the one build that needs them (null if none came). */
export function takeSculpted(kind: string): Map<string, Geometry> | null {
  const pieces = made.get(kind) ?? null;
  made.delete(kind);
  return pieces;
}

/** `kind`'s pieces as a worker made them, for its next build to take. */
export function giveSculpted(kind: string, pieces: PackedPieces): void {
  made.set(kind, new Map(Object.entries(pieces).map(([name, piece]) => [name, unpacked(piece)])));
}

/** `kind`'s pieces made by a worker, once a visit: resolved once they've come, or can't. */
export function sculptReady(kind: string): Promise<void> {
  let ready = coming.get(kind);
  if (!ready) coming.set(kind, ready = SCULPTED_KINDS.includes(kind)
    ? inTurn(() => sculptApart(kind)).then(() => { come.add(kind); }) : Promise.resolve());
  return ready;
}

/** Whether a build of `kind` now finds its pieces made (or has none to wait for): never a task of a second. */
export const sculptCome = (kind: string): boolean => come.has(kind) || !SCULPTED_KINDS.includes(kind);

/** Every kind's, begun. */
export const preloadSculpts = (): Promise<void> => Promise.all(SCULPTED_KINDS.map(sculptReady)).then(() => undefined);

async function inTurn(work: () => Promise<void>): Promise<void> {
  if (running >= AT_ONCE) await new Promise<void>((go) => { queue.push(go); });
  running++;
  await work();
  running--;
  queue.shift()?.();
}

function sculptApart(kind: string): Promise<void> {
  if (typeof Worker === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./sculpt.worker.ts', import.meta.url), { type: 'module', name: kind });
    } catch {
      resolve();
      return;
    }
    // (it ends itself, once its pieces are kept across visits)
    worker.onmessage = (event: MessageEvent<PackedPieces | null>) => {
      if (event.data) giveSculpted(kind, event.data);
      performance.mark(`sculpted ${kind}`);
      resolve();
    };
    worker.onerror = () => {
      worker.terminate();
      resolve();
    };
  });
}
