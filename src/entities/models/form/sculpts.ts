// Every foe's sculpted pieces made in workers as the game loads (form/sculpt.worker.ts, one a kind, a few at once; a
// boss's by several, as its wave nears) and kept across visits, for the first model of each kind to take (form/lay.ts
// `sculptSteps`): on the page each was one task of a second or more. A kind no worker brought is made on the page as
// it's first built.
import type { Geometry } from '../../../engine/api/index.ts';
import { unpacked, type PackedPieces } from './packed';

/** the kinds sculpted in pieces, each a folder in models/sculpts/ */
export const SCULPTED_KINDS: string[] = Object.keys(import.meta.glob('../sculpts/*/pieces.ts'))
  .map((path) => path.split('/')[2]);
/** the bosses sculpted in pieces, each made as its wave nears (`sculptReady`), never with the rest */
export const SCULPTED_BOSSES: string[] = Object.keys(import.meta.glob('../sculpts/bosses/*/pieces.ts'))
  .map((path) => path.split('/')[3]);
const isSculpted = (kind: string): boolean => SCULPTED_KINDS.includes(kind) || SCULPTED_BOSSES.includes(kind);

/** the workers a boss is made by, each a piece at a time: one took 7 to 10 s of a first visit's bar on the Rootmother */
const SHARES = 4;
/** the cores a device has for a boss to be begun behind a fight */
const AHEAD_CORES = 4;
/** the workers at once: they share the loading's cores with the maps', the heads' and the hands' */
const AT_ONCE = 3;
/** the workers at once while they're waited for: the most a wave asks for, a boss and its guards in `SHARES` each.
 *  Every core's worth, 30 a page on a large desktop, was more than Chrome lets a page ask of the dev server at once
 *  (each worker asks for its modules one by one there), and the lab's boot, which readies every boss together, lost
 *  a room's worker or a boss's pieces now and then */
const HURRIED = 12;
let atOnce = AT_ONCE;

const made = new Map<string, Map<string, Geometry>>();
const making = new Map<string, Making>();
/** the kinds whose workers have answered, with their pieces or without */
const come = new Set<string>();
const queue: (() => void)[] = [];
let running = 0;
let piecesBegun = 0;

/** The pieces the workers have begun so far, of every kind: they move on while a boot waits for them. */
export const sculptPiecesBegun = (): number => piecesBegun;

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

/** `kind`'s pieces made apart, once a visit: resolved once they've come, or can't. A boss's are shared out among
 *  `workers`, more of them put on it as they're asked for. */
export function sculptReady(kind: string, workers = SHARES): Promise<void> {
  if (!isSculpted(kind)) return Promise.resolve();
  let now = making.get(kind);
  if (!now) making.set(kind, now = new Making(kind));
  now.share(SCULPTED_BOSSES.includes(kind) ? workers : 1);
  return now.ready;
}

/** `kinds` begun well before they're needed, one worker after another, so a fight being played keeps its cores (none
 *  on a device with few): `sculptReady` puts the rest of its workers on what's still to make. */
export async function sculptAhead(kinds: readonly string[]): Promise<void> {
  if ((navigator.hardwareConcurrency ?? 0) < AHEAD_CORES) return;
  for (const kind of kinds) await sculptReady(kind, 1);
}

/** Whether a build of `kind` now finds its pieces made (or has none to wait for): never a task of a second. */
export const sculptCome = (kind: string): boolean => come.has(kind) || !isSculpted(kind);

/** Every plain foe's, begun. Optional `maxWorkers` throttles silent post-reveal background sculpting so spawning
 *  multiple workers never drops live lobby FPS (`hurrySculpts` immediately raises `atOnce` on Start). */
export const preloadSculpts = (maxWorkers?: number): Promise<void> => {
  if (maxWorkers !== undefined && atOnce === AT_ONCE) atOnce = Math.max(1, maxWorkers);
  return Promise.all(SCULPTED_KINDS.map(sculptReady)).then(() => undefined);
};

/** The foes are waited for, under the fight's bar: every kind still queued begun now, a worker each while the device
 *  has cores for them. Three at a time, the last kinds' pieces came 4.8 s after a first visit's Start. */
export function hurrySculpts(): void {
  atOnce = Math.min(HURRIED, Math.max(AT_ONCE, (navigator.hardwareConcurrency ?? 0) - 2));
  for (const kind of SCULPTED_KINDS) void sculptReady(kind);
  while (queue.length && running < atOnce) begin();
}

/** the next in the queue begun, its place taken as it's let go */
function begin(): void {
  running++;
  queue.shift()!();
}

async function inTurn<Made>(work: () => Promise<Made>): Promise<Made> {
  if (running < atOnce) running++;
  else await new Promise<void>((go) => { queue.push(go); });
  const made = await work();
  running--;
  if (queue.length && running < atOnce) begin();
  return made;
}

/** A kind's pieces being made apart, and the workers on them. */
class Making {
  readonly ready: Promise<void>;
  private readonly shares: Promise<PackedPieces>[] = [];
  private begun = 0;

  constructor(private readonly kind: string) {
    this.share(1);
    this.ready = this.gathered();
  }

  /** `workers` on it from now, if it isn't made: each takes the next piece none has begun. */
  share(workers: number): void {
    if (come.has(this.kind)) return;
    while (this.shares.length < workers) {
      this.shares.push(inTurn(() => sculptApart(this.kind, () => {
        piecesBegun++;
        return this.begun++;
      })));
    }
  }

  private async gathered(): Promise<void> {
    const pieces: PackedPieces = {};
    // (one put on it meanwhile is waited for too)
    for (let i = 0; i < this.shares.length; i++) Object.assign(pieces, await this.shares[i]);
    come.add(this.kind);
    if (Object.keys(pieces).length) giveSculpted(this.kind, pieces);
    performance.mark(`sculpted ${this.kind}`);
  }
}

/** The pieces one worker makes of `kind`, told which is `next` as it asks (none if it can't). */
function sculptApart(kind: string, next: () => number): Promise<PackedPieces> {
  if (typeof Worker === 'undefined') return Promise.resolve({});
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./sculpt.worker.ts', import.meta.url), { type: 'module', name: kind });
    } catch {
      resolve({});
      return;
    }
    // (it ends itself, once its pieces are kept across visits)
    worker.onmessage = ({ data }: MessageEvent<PackedPieces | 'next' | null>) => {
      if (data === 'next') worker.postMessage(next());
      else resolve(data ?? {});
    };
    worker.onerror = () => {
      worker.terminate();
      resolve({});
    };
  });
}
