// Builds the Homestead's placed furniture off the page (furniture/world/furnitureWorker.ts asks, as the hero holds its door):
// a design took 40 to 80 ms of the page's thread (the owl's mask, the blue tit's 16k strokes, the bread's arcs), a
// frame each while he held E (from the owner: "unacceptable"). Each piece is built as the page would build it
// (`builtPiece`, furniture/world/joinery/joinery.ts), packed (furniture/world/furniturePack.ts) and sent, and kept across visits (core/kept.ts):
// a return reads it back without loading the builders at all. The birds and the fountains move: their animation
// holds the parts it moves, which are here, so it runs here too, posed for the ages the page asks for and sent back
// as their parts' places (`moving`: the parts any age of it moves, found by trying a minute of ages).
import { keepAll, kept, useStore } from '../../core/kept';
import { mapsAsRecipes } from '../../core/textures';
import { mechanisms, type Design, type Mechanism } from '../data/joinery';
import type { Node } from '../../engine/api/index.ts';
import type { PackedPiece } from './furniturePack';
import type { Animate } from './joinery/joineryBuilt';

useStore('furniture');

/** What the page asks: pieces built, or the moving ones posed for their ages. */
export type FurnitureAsk = { load: true } | { build: Design[] } | { pose: [Design, number][] };
/** What it's told: a piece built (its moving parts by their place in the pack's walk), a pose, or a failure. */
export type FurnitureTold =
  | { built: Design; packed: PackedPiece; moving: number[]; ms: number; kept: boolean; spent: Record<string, number> }
  | { poses: [Design, Float32Array<ArrayBuffer>][] }
  | { failed: Design | null; error: string };

// Share the room worker's canvas recipes. The page owns the full maps.
mapsAsRecipes();
// (every picture painted here is read back to be sent: on a canvas the GPU draws, the owl's took 366 ms to read of
// its 376 ms pack, so each is the CPU's, as `readCtx2d` asks on the page)
const context = OffscreenCanvas.prototype.getContext;
OffscreenCanvas.prototype.getContext = function getContext(
  this: OffscreenCanvas, kind: OffscreenRenderingContextId, options?: Record<string, unknown>,
) {
  return context.call(this, kind, kind === '2d' ? { ...options, willReadFrequently: true } : options);
} as typeof context;

/** the version of a design's pack: kept under it (a change to the pack's form makes every design again) */
const KEY = (id: Design) => {
  return `${Object.hasOwn(mechanisms, id) ? 'furniture10' : 'furniture7'}:${id}`;
};
/** the ages tried to find what a design's animation moves (s): its longest cycle and more, a twentieth of a second
 *  apart (a blink is a tenth of a second) */
const TRIED = { until: 60, step: 0.05 };

/** each moving design built here: its animation and its parts, in the pack's order */
const moving = new Map<Design, { animate: Animate; parts: Node[]; moves: number[] }>();
/** the pictures sent so far: sent once */
const sent = new Set<string>();
let builders: Promise<[typeof import('./joinery/joineryBuilt'), typeof import('./furniturePack')]> | null = null;

/** the buffers a pack holds, to transfer it: its geometry's arrays (its pictures' pixels are copied: kept here for
 *  the packs after that hold them, furniture/world/furniturePack.ts) */
function buffersOf(piece: PackedPiece): ArrayBuffer[] {
  const buffers = new Set<ArrayBuffer>();
  for (const geometry of piece.geometries) {
    for (const attribute of geometry.attributes) buffers.add(attribute.array.buffer);
    if (geometry.index) buffers.add(geometry.index.buffer);
  }
  return [...buffers];
}

/** The parts of `contents` in the order its pack has them (a walk, the root itself left out). */
function partsOf(contents: Node): Node[] {
  const parts: Node[] = [];
  contents.traverse((part) => { if (part !== contents) parts.push(part); });
  return parts;
}

const placeOf = (part: Node): number[] => [...part.position.toArray(), ...part.quaternion.toArray(),
  ...part.scale.toArray()];

/** The parts `animate` moves at any age tried, by their index in `parts`. */
function movesOf(parts: Node[], animate: Animate): number[] {
  const still = parts.map(placeOf);
  const moved = new Set<number>();
  for (let age = 0; age < TRIED.until; age += TRIED.step) {
    animate(age);
    parts.forEach((part, at) => {
      if (moved.has(at)) return;
      const now = placeOf(part);
      if (now.some((value, k) => Math.abs(value - still[at][k]) > 1e-7)) moved.add(at);
    });
  }
  return [...moved].sort((a, b) => a - b);
}

/** where a design's time in the worker went, the last built (ms): its builders loaded, built, packed, its moves found */
const spent = { load: 0, build: 0, pack: 0, read: 0, hash: 0, moves: 0 };

/** The builders' code, loaded once: as he comes to the door (`load`), or as the first is built. A return whose packs
 *  were kept never builds, but the page asks as he comes to the door all the same: it can't know. */
function loaded(): Promise<[typeof import('./joinery/joineryBuilt'), typeof import('./furniturePack')]> {
  return builders ??= Promise.all([import('./joinery/joineryBuilt'), import('./furniturePack')]);
}

/** `id` built here and packed, and the parts its animation moves found (kept in `moving` to pose it). */
async function build(id: Design): Promise<{ packed: PackedPiece; moves: number[] }> {
  let at = performance.now();
  const lap = (): number => -at + (at = performance.now());
  const [{ builtPiece }, { packPiece, PACK_SPENT }] = await loaded();
  spent.load = lap();
  const { contents, animate } = builtPiece(id);
  spent.build = lap();
  const packed = packPiece(contents, Object.hasOwn(mechanisms, id) ? id as Mechanism : undefined);
  spent.pack = lap();
  spent.read = PACK_SPENT.read;
  spent.hash = PACK_SPENT.hash;
  PACK_SPENT.read = PACK_SPENT.hash = 0;
  const parts = partsOf(contents);
  const moves = animate ? movesOf(parts, animate) : [];
  spent.moves = lap();
  if (animate) {
    animate(0);
    moving.set(id, { animate, parts, moves });
  }
  return { packed, moves };
}

/** Each of `ids` read back or built, and sent (its pictures not sent before alone), then kept. */
async function buildAll(ids: readonly Design[]): Promise<void> {
  // (every read first: a read waits for each write asked before it, core/kept.ts)
  const start = performance.now();
  const kepts = await Promise.all(ids.map((id) => kept<{ packed: PackedPiece; moves: number[] }>(KEY(id))));
  for (const [index, id] of ids.entries()) {
    const had = kepts[index];
    const from = index ? performance.now() : start;
    try {
      const made = had ?? await build(id);
      // (copied as it's kept, in the call, so its buffers may go on to the page: core/kept.ts puts it at once)
      if (!had) void keepAll([[KEY(id), made]]);
      const packed = { ...made.packed, pictures: made.packed.pictures.filter((p) => !sent.has(p.hash)) };
      for (const picture of packed.pictures) sent.add(picture.hash);
      const told: FurnitureTold = { built: id, packed, moving: made.moves, ms: performance.now() - from, kept: !!had,
        spent: had ? {} : { ...spent } };
      self.postMessage(told, { transfer: buffersOf(packed) });
    } catch (error) {
      const told: FurnitureTold = { failed: id, error: String((error as Error)?.stack ?? error) };
      self.postMessage(told);
    }
  }
}

/** Each moving design asked for posed at its age: its moving parts' places, ten numbers a part, in the order asked
 *  (none for one that doesn't move here: the page lays each answer on the piece asked in its place). */
async function poseAll(asked: readonly [Design, number][]): Promise<void> {
  const poses: [Design, Float32Array<ArrayBuffer>][] = [];
  for (const [id, age] of asked) {
    // (one read back from a visit before is built here to move it: its parts and animation are this worker's)
    if (!moving.has(id)) await build(id);
    const piece = moving.get(id);
    if (!piece) {
      poses.push([id, new Float32Array(0)]);
      continue;
    }
    piece.animate(age);
    const places = new Float32Array(piece.moves.length * 10);
    piece.moves.forEach((at, k) => places.set(placeOf(piece.parts[at]), k * 10));
    poses.push([id, places]);
  }
  const told: FurnitureTold = { poses };
  self.postMessage(told, { transfer: poses.map(([, places]) => places.buffer) });
}

/** the asks, one at a time in the order they came */
let queue = Promise.resolve();
self.onmessage = (event: MessageEvent<FurnitureAsk>) => {
  const ask = event.data;
  queue = queue.then(() => ('load' in ask ? loaded().then(() => undefined)
    : 'build' in ask ? buildAll(ask.build) : poseAll(ask.pose))).catch((error: unknown) => {
    const told: FurnitureTold = { failed: null, error: String((error as Error)?.stack ?? error) };
    self.postMessage(told);
  });
};
