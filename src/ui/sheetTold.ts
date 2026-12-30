// What a large map's painter draws, told as the engine makes its shapes from (sheetAside.ts): the painter draws on a canvas that keeps
// what's drawn, not its pixels (engine/shapeCalls.ts). A sheet is told off the page by a worker of its place's (the village's
// villageSheet.worker.ts, Highwarden's world/castle/map/sheet.worker.ts): `answerWith` is all it does.
import { withCanvases, type CanvasMaker } from '../core/canvasMaker';
import { CalledCanvas, CalledPath, ShapeCalls, type ShapesTold } from '../engine/shapeCalls';
import type { FloorPicture, FloorShot, SheetFloor } from '../world/placeMap';
import { drawBareSheet, drawSheetSteps, type SheetPainted, type Words } from './mapSheetArt';

/** the sheet's size in the units it's kept in, whatever it's seen at: about a canvas's px with it lying whole on a laptop's screen */
export const SHEET_UNITS = { w: 1560, h: 1260 } as const;

/** What a worker is asked: the sheet's letters, which the page alone has the face of, and the floor laid in it; or the `bare` parchment. */
export interface SheetAsk { words: Words; floor?: SheetFloor | null; bare?: true }

/** What paints a sheet `w` by `h` on `g`, a part a step. */
export type SheetPainter = (g: CanvasRenderingContext2D, w: number, h: number) => Iterator<void>;
/** What paints the sheet of `painted`, lettered in `words`. */
export const painterOf = (painted: () => SheetPainted, words: Words): SheetPainter =>
  (g, w, h) => drawSheetSteps(g, w, h, painted(), words);

/** `run`, with every canvas and path made in it telling `calls` what's drawn. */
function toldTo<T>({ canvas, Path }: { canvas: CanvasMaker; Path: typeof Path2D }, run: () => T): T {
  const pixels = globalThis.Path2D;
  globalThis.Path2D = Path;
  try {
    return withCanvases(canvas, run);
  } finally {
    globalThis.Path2D = pixels;
  }
}

/** What `draw` draws of a sheet, as the engine is told it; a part a step, the page's own pictures drawn as ever between. */
export function* toldOf(draw: SheetPainter): Generator<void, ShapesTold, undefined> {
  const { w, h } = SHEET_UNITS, calls = new ShapeCalls();
  const canvas = (width: number, height: number): HTMLCanvasElement => new CalledCanvas(calls, width, height) as unknown as HTMLCanvasElement;
  const makers = {
    canvas,
    Path: class extends CalledPath {
      constructor(from?: CalledPath) { super(calls, from); }
    } as unknown as typeof Path2D,
  };
  const sheet = canvas(w, h);
  const steps = toldTo(makers, () => draw(sheet.getContext('2d')!, w, h));
  while (!toldTo(makers, () => steps.next()).done) yield;
  return calls.told();
}

/** `making`'s steps taken at once: what it makes. */
export function madeAtOnce<Made>(making: Generator<void, Made, undefined>): Made {
  for (;;) {
    const { done, value } = making.next();
    if (done) return value;
  }
}

/** Whether there's a picture of `floor`. */
export const isPictured = (floor: SheetFloor): floor is FloorPicture | FloorShot => 'picture' in floor;

/** A floor with its picture as the pixels a sheet keeps of it: a photo is no shape. */
export function floorInPixels(floor: SheetFloor): SheetFloor {
  if (!isPictured(floor)) return floor;
  const { width, height } = floor.picture as ImageBitmap;
  const canvas = new OffscreenCanvas(width, height), c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(floor.picture, 0, 0);
  return { ...floor, picture: c.getImageData(0, 0, width, height) as unknown as CanvasImageSource };
}

/** In the worker: `ask` answered, `painted` handed its floor. */
export function answerWith({ words, floor, bare }: SheetAsk, painted: (floor: SheetFloor | null) => SheetPainted): void {
  const laid = floor ? floorInPixels(floor) : null;
  if (floor && isPictured(floor)) (floor.picture as ImageBitmap).close();
  const told = madeAtOnce(toldOf(bare ? drawBareSheet : painterOf(() => painted(laid), words)));
  self.postMessage(told, { transfer: [told.numbers.buffer, told.sizes.buffer, told.pixels.buffer] });
}
