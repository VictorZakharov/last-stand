// A room's build made again on the page from what its worker packed (#1506, `pack.ts`), a slice of time a piece:
// first every value is walked once (deepest first, so what an instance holds is made before it), each node begun
// empty as it's met (a node's user data may name a node over it); then each container is set to hold what it held,
// made again, and each instance made by its codec, a piece ending once its slice of time has gone.
import { CODEC_BY_TAG, type Codec, type Packed } from './codecs';
import { keepPicture } from '../../core/keptPictures';
import { CANVAS, TAG, type CanvasCrossing, type Envelope, type PackedValue, type PictureKey } from './pack';
import { perfClock } from '../../core/perfClock';

/** how long a piece of the unpacking runs before it lets the frame go (ms by `perfClock`) */
export const UNPACK_SLICE_MS = 3;
/** how many values are made between two reads of the clock (read for each, the clock was a tenth of the unpacking;
 *  at 32, a run of meshes and a map painted among them held a piece to 7 to 9 ms, #1506) */
const READ_EVERY = 4;

/** The page's own picture for a canvas the worker named (a procedural map, by its recipe). */
export type PictureOf = (key: PictureKey) => object;

/** whether `value` is an envelope (`pack.ts`) */
const isEnvelope = (value: object): value is Envelope => TAG in value;
/** whether `value` is a canvas as it crossed */
const isCanvas = (value: object): value is CanvasCrossing => CANVAS in value;

/** The values a container holds, each with the way to set it again. */
function heldBy(container: object): Iterable<Packed> {
  if (Array.isArray(container)) return container;
  if (container instanceof Map) return container.values();
  if (container instanceof Set) return [];
  return Object.values(container as Record<string, Packed>);
}

/** Whether `held` is one of the crossed things made again (made from an envelope, or a picture). */
const madeFrom = (held: unknown, made: Map<object, unknown>): boolean =>
  held !== null && typeof held === 'object' && made.has(held);

/** Each thing `container` holds that was made again put in its place: no closure a thing, as an array of thousands
 *  of numbers made thousands of them in one step of the unpack (#1522). */
function putMade(container: object, made: Map<object, unknown>): void {
  if (Array.isArray(container)) {
    for (let i = 0; i < container.length; i++) if (madeFrom(container[i], made)) container[i] = made.get(container[i]);
    return;
  }
  if (container instanceof Map) {
    for (const [key, value] of container) if (madeFrom(value, made)) container.set(key, made.get(value));
    return;
  }
  const fields = container as Record<string, unknown>;
  for (const key in fields) if (madeFrom(fields[key], made)) fields[key] = made.get(fields[key] as object);
}

/** A value's kind as `UNPACK_SLOWEST` keeps it: its codec's tag, else what holds it and how many (by tens). */
function kindOf(value: object): string {
  if (isEnvelope(value)) return value[TAG];
  const size = Array.isArray(value) ? value.length : value instanceof Set || value instanceof Map ? value.size : -1;
  const what = Array.isArray(value) ? 'array' : value instanceof Set ? 'set' : value instanceof Map ? 'map' : 'object';
  return size < 0 ? what : `${what} of ${10 ** Math.floor(Math.log10(Math.max(size, 1)))}+`;
}

/** `took` (ms) kept as `kind`'s slowest if it is (dev builds). */
function noteSlowest(kind: string, took: number): void {
  if (took > (UNPACK_SLOWEST.get(kind) ?? 0)) UNPACK_SLOWEST.set(kind, took);
}

/** each kind of thing an unpack made (by its codec's tag) and the longest one of it took (ms by `perfClock`), kept
 *  in dev builds alone for a harness (`lab ui --states roomsHeld`): a slice past its time is told by what it made,
 *  emptied by the harness */
export const UNPACK_SLOWEST = new Map<string, number>();

/** A build's value made again on the page, a piece a slice of time (`UNPACK_SLICE_MS`). */
/** the most of the page's time the pictures' copies take in one task (ms by `perfClock`) */
const PICTURES_SLICE_MS = 3;

/** A task's end let go, by a message: a timer's, nested, waits 4 ms at the least, and a picture a timer made the
 *  Homestead's Hall of Records wait 182 ms for its pictures as it opened (#1506). */
const nextTask = (): Promise<void> => new Promise((resolve) => {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => resolve();
  channel.port2.postMessage(null);
});

/** The bitmaps of the canvases a worker painted (`Painted` in pack.ts), in their order, `PICTURES_SLICE_MS` of
 *  copies a task: the page copies each picture's pixels as it's asked, and asked all at once, the Homestead's were a
 *  task of 14 ms as its door was held (#1506). */
export async function picturesOf(crossed: PackedValue): Promise<ImageBitmap[]> {
  const bitmaps: ImageBitmap[] = [];
  let since = perfClock.now();
  for (const { width, height, pixels } of crossed.painted) {
    bitmaps.push(await createImageBitmap(new ImageData(new Uint8ClampedArray(pixels), width, height)));
    if (perfClock.now() - since < PICTURES_SLICE_MS) continue;
    await nextTask();
    since = perfClock.now();
  }
  return bitmaps;
}

export function* unpackSteps(crossed: PackedValue, bitmaps: ImageBitmap[],
  pictureOf: PictureOf): Generator<void, unknown, undefined> {
  const made = new Map<object, unknown>();
  const order: object[] = [];
  const visited = new Set<object>();
  let since = perfClock.now();
  let count = 0;
  const due = (): boolean => ++count % READ_EVERY === 0 && perfClock.now() - since >= UNPACK_SLICE_MS;

  /** what a crossed value is now: an instance made (or begun), a canvas's picture, or itself */
  const now = (value: Packed): unknown => {
    if (value === null || typeof value !== 'object') return value;
    return made.has(value) ? made.get(value) : value;
  };

  // (deepest first, by a stack of our own: a scene's depth would be a call's; mark visited on expansion, not on push,
  // so a shared DAG dependency pushed earlier by an ancestor is still expanded before any later sibling that holds it)
  const stack: { value: object; done: boolean }[] = [{ value: crossed.packed as object, done: false }];
  while (stack.length) {
    const top = stack[stack.length - 1];
    if (top.done) {
      stack.pop();
      order.push(top.value);
      continue;
    }
    const value = top.value;
    if (visited.has(value)) {
      stack.pop();
      continue;
    }
    visited.add(value);
    top.done = true;
    const walked = import.meta.env.DEV ? perfClock.now() : 0;
    if (isCanvas(value)) {
      const index = value[CANVAS];
      made.set(value, index < 0 ? pictureOf(value.picture!) : value.kept ? keepPicture(value.kept, bitmaps[index]) : bitmaps[index]);
      stack.pop();
      continue;
    }
    if (isEnvelope(value)) {
      const codec = CODEC_BY_TAG.get(value[TAG]) as Codec | undefined;
      if (!codec) throw new Error(`no codec for "${value[TAG]}"`);
      if (codec.begin) made.set(value, codec.begin());
    }
    const holds: Iterable<Packed> = isEnvelope(value) ? [value.record] : value instanceof Set ? value : heldBy(value);
    for (const held of holds) {
      const plain = held === null || typeof held !== 'object';
      if (plain || ArrayBuffer.isView(held) || held instanceof ArrayBuffer) continue;
      if (visited.has(held)) continue;
      stack.push({ value: held, done: false });
    }
    if (import.meta.env.DEV) noteSlowest(`walked ${kindOf(value)}`, perfClock.now() - walked);
    if (due()) {
      yield;
      since = perfClock.now();
    }
  }

  for (const value of order) {
    if (isEnvelope(value)) {
      const codec = CODEC_BY_TAG.get(value[TAG])!;
      const from = import.meta.env.DEV ? perfClock.now() : 0;
      if (codec.begin) codec.fill!(made.get(value) as object, value.record);
      else made.set(value, codec.make!(value.record));
      if (import.meta.env.DEV) noteSlowest(value[TAG], perfClock.now() - from);
    } else if (value instanceof Set) {
      const items = [...value];
      value.clear();
      for (const item of items) value.add(now(item));
    } else if (!isCanvas(value)) {
      const from = import.meta.env.DEV ? perfClock.now() : 0;
      putMade(value, made);
      if (import.meta.env.DEV) noteSlowest(`filled ${kindOf(value)}`, perfClock.now() - from);
    }
    if (due()) {
      yield;
      since = perfClock.now();
    }
  }
  return now(crossed.packed);
}
