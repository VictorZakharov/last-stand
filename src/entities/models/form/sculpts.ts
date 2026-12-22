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
let atOnce = AT_ONCE;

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

/** The foes are waited for, under the fight's bar: every kind still queued begun now, a worker each while the device
 *  has cores for them. Three at a time, the last kinds' pieces came 4.8 s after a first visit's Start. */
export function hurrySculpts(): void {
  atOnce = Math.max(AT_ONCE, (navigator.hardwareConcurrency ?? 0) - 2);
  while (queue.length && running < atOnce) begin();
}

/** the next in the queue begun, its place taken as it's let go */
function begin(): void {
  running++;
  queue.shift()!();
}

async function inTurn(work: () => Promise<void>): Promise<void> {
  if (running < atOnce) running++;
  else await new Promise<void>((go) => { queue.push(go); });
  await work();
  running--;
  if (queue.length && running < atOnce) begin();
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
