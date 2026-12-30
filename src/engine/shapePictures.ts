// Pictures kept as the shapes they are drawn from (Bulwark's gpu/shapes.rs; shapesMade.ts makes their words): the page hands the
// engine a picture's words once, and the GPU draws any part of it at any size from them, sharp, with no picture of its pixels kept. The large
// maps are drawn so (ui/villageMapSheet.ts): as pixels, one map brought close was 127 MB.
import { RUST } from './index';
import { overChanged } from './frameChanged';
import { shapesOn } from './rustCalls';

/** What a picture of shapes is told by. Each has a place of its own on the GPU, and holds one picture at a time. */
export const SHAPES = { map: 0 } as const;
export type ShapesId = (typeof SHAPES)[keyof typeof SHAPES];
/** A box: from the left, from the top, how wide, how tall. */
export type Box = readonly [x: number, y: number, w: number, h: number];

const engine = () => RUST.bridge?.handle ?? null;
/** what `call` answers, handed the engine's calls and the engine; null where none draws pictures of shapes */
function asked<Answer>(call: (calls: NonNullable<ReturnType<typeof shapesOn>>, handle: NonNullable<ReturnType<typeof engine>>) => Answer): Answer | null {
  const handle = engine(), calls = shapesOn(handle);
  return handle && calls ? call(calls, handle) : null;
}

/** what each holds, and the engine that has it: another one is given it anew */
const held = new Map<ShapesId, { words: Uint32Array; by: ReturnType<typeof engine> }>();

/** What draws them made ahead, under a loading screen. */
export function shapesReady(): void {
  asked((calls, handle) => calls.shapes_ready(handle));
}

/** the share of one painted a frame while its size changes (`mapPace` in data/quality.ts), and the tiles drawn as a frame last began */
let pace = 0, drawnBefore = 0;
/** whether this device was seen not to keep up with one drawn whole (ui/villageMapPace.ts), and the share it's painted by then */
let slowed = false;
const SLOWED = 1 / 6;

/** The share painted a frame now; 0: all of it. */
export const shapesPace = (): number => pace || (slowed ? SLOWED : 0);

/** One whose size changes is painted a `share` a frame, the rest shown a little stretched; 0: drawn whole from its shapes. */
export function setShapesPace(share: number): void {
  pace = share;
  sayPace();
}

/** This device doesn't keep up with one drawn whole as its size changes, or does again: a harness's. */
export function slowShapes(slow: boolean): void {
  if (slow === slowed) return;
  slowed = slow;
  sayPace();
}
const sayPace = (): void => { asked((calls, handle) => calls.shapes_paced(handle, shapesPace())); };

/** As a frame begins: one that drew more of a picture isn't the last to, so a paused game's next is drawn too. */
export function shapesDrawnOn(): void {
  if (!held.size) return;
  const { drawn } = shapesKept();
  if (drawn !== drawnBefore) overChanged('more of a picture of shapes');
  drawnBefore = drawn;
}

/** `id` is the picture `words` from now on. Whether the engine has it. */
export function putShapes(id: ShapesId, words: Uint32Array): boolean {
  const handle = engine();
  const now = held.get(id);
  if (now?.words === words && now.by === handle) return !!handle;
  if (!asked((calls, by) => calls.shapes_put(by, id, words))) return false;
  sayPace();
  held.set(id, { words, by: handle });
  overChanged('a picture of shapes');
  return true;
}

/** `id` let go, on the GPU too. */
export function dropShapes(id: ShapesId): void {
  if (!held.delete(id)) return;
  asked((calls, handle) => calls.shapes_put(handle, id, new Uint32Array(0)));
  overChanged('a picture of shapes');
}

/** The words `id` holds; null for none. */
export const shapesOf = (id: ShapesId): Uint32Array | null => held.get(id)?.words ?? null;

/**
 * What stands still of them, or is dragged along by whole pixels, the engine draws once and keeps: in 64 px tiles where the
 * labels' atlas has no label, so in no memory of its own (`overlayFree`). What it kept last frame: the tiles shown so, how
 * many there were to show, and how many it has drawn so far. A harness turns it off (`keepShapes`) to hold one to the other.
 */
export function shapesKept(): { shown: number; wanted: number; drawn: number } {
  const [shown, wanted, drawn] = asked((calls, handle) => calls.shapes_kept(handle)) ?? [0, 0, 0];
  return { shown, wanted, drawn };
}

/** Whether what stands still is kept: a harness's. */
export function keepShapes(on: boolean): void {
  asked((calls, handle) => calls.shapes_keep(handle, on));
  overChanged('a picture of shapes kept or not');
}

/** The bytes they hold on the GPU. */
export const shapesBytes = (): number => asked((calls, handle) => calls.shapes_bytes(handle)) ?? 0;
