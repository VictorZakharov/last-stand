// The trees a ray meets foes' bodies by (hullTree.ts), made in a worker as the foes are readied (hullTree.worker.ts):
// on the page a kind's took 11 to 44 ms in one task, a third of what a fight's foes took to build before it. Made on
// the page where there's no worker.
import type { Attribute, Geometry } from '../../engine/api/index.ts';
import { hullTreeOf, type HullTree } from './hullTree.ts';

/** a geometry's numbers as the worker is sent them */
export interface HullSent {
  position: ArrayLike<number>;
  skinIndex: ArrayLike<number> | null;
  skinWeight: ArrayLike<number> | null;
  index: ArrayLike<number> | null;
}
export interface HullAsked { id: number; geometries: HullSent[] }
export interface HullMade { id: number; tree: HullTree }

/** a tree asked of the worker: what it's of, and what takes it */
interface Asked { geometries: readonly Geometry[]; take: (tree: HullTree) => void }

let worker: Worker | null | undefined;
let lastId = 0;
const asked = new Map<number, Asked>();
/** what waits for every tree asked for (`treesCome`) */
let waiting: (() => void)[] = [];

/** A geometry's numbers as they lie, or null where they lie otherwise than the worker reads them. */
function sentOf(geometry: Geometry): HullSent | null {
  const { position, skinIndex, skinWeight } = geometry.attributes as Record<string, Attribute | undefined>;
  const plain = (attribute: Attribute | null | undefined, size: number): boolean =>
    !attribute || (attribute.itemSize === size && !attribute.normalized && attribute.array.length === attribute.count * size);
  if (!position || !plain(position, 3) || !plain(skinIndex, 4) || !plain(skinWeight, 4) || !plain(geometry.index, 1)) return null;
  return {
    position: position.array, skinIndex: skinIndex?.array ?? null, skinWeight: skinWeight?.array ?? null,
    index: geometry.index?.array ?? null,
  };
}

/** What waited for the last of the trees goes on. */
function answered(): void {
  if (asked.size) return;
  const done = waiting;
  waiting = [];
  for (const go of done) go();
}

/** No worker: what it was asked is made here. */
function onThePage(): void {
  worker = null;
  for (const [id, { geometries, take }] of asked) {
    asked.delete(id);
    take(hullTreeOf(...geometries));
  }
  answered();
}

function theWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === 'undefined') return worker = null;
  try {
    worker = new Worker(new URL('./hullTree.worker.ts', import.meta.url), { type: 'module', name: 'hulls' });
  } catch {
    return worker = null;
  }
  worker.onmessage = ({ data }: MessageEvent<HullMade>) => {
    const ask = asked.get(data.id);
    asked.delete(data.id);
    ask?.take(data.tree);
    answered();
  };
  worker.onerror = onThePage;
  return worker;
}

/** The tree of `geometries` (a body's, together) made in the worker and given to `take` as it comes, or made now. */
export function treeAside(geometries: readonly Geometry[], take: (tree: HullTree) => void): void {
  const sent = geometries.map(sentOf);
  const to = sent.every((geometry) => geometry !== null) ? theWorker() : null;
  if (!to) {
    take(hullTreeOf(...geometries));
    return;
  }
  const id = ++lastId;
  asked.set(id, { geometries, take });
  to.postMessage({ id, geometries: sent } as HullAsked);
}

/** Once every tree asked for has come. */
export const treesCome = (): Promise<void> =>
  (asked.size ? new Promise((resolve) => { waiting.push(resolve); }) : Promise.resolve());
