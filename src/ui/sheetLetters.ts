// A sheet's words as outlines (mapSheetArt.ts): a worker has none of the page's fonts, and what's drawn from its shapes no letters. The
// page draws a word large, and the engine walks round it where a pixel is half covered.
import { canvasOf, readCtx2d } from '../core/textures';
import { rustCalls } from '../engine/rustCalls';

/** A word's outlines in its type's size, x from its middle and y down from its line, and how wide it is set. */
export interface Letters { outlines: number[][]; wide: number }

/** the size a word is drawn at to be walked round (px), and the room left round it (of its size) */
const SIZE = 128, ROOM = SIZE * 0.6;

/** The outlines of `text` in `font` (its size said as `px`). */
export function outlinedLetters(text: string, font: string, baseline: CanvasTextBaseline): Letters {
  const engine = rustCalls();
  if (!engine) throw new Error("letters: the engine's module has not loaded yet");
  const set = (c: CanvasRenderingContext2D): CanvasRenderingContext2D =>
    Object.assign(c, { font: font.replace('px', `${SIZE}px`), textAlign: 'center', textBaseline: baseline, fillStyle: '#fff' });
  const wide = set(readCtx2d(canvasOf(1, 1))).measureText(text).width;
  const w = Math.ceil(wide + ROOM * 2), h = Math.ceil(SIZE + ROOM * 2);
  const [x, y] = [w / 2, baseline === 'alphabetic' ? h - ROOM : h / 2];
  const c = set(readCtx2d(canvasOf(w, h)));
  c.fillText(text, x, y);
  const { data } = c.getImageData(0, 0, w, h);
  const told = engine.shapes_outlines(Uint8Array.from({ length: w * h }, (_, pixel) => data[pixel * 4 + 3]), w);
  const outlines: number[][] = [];
  for (let at = 0; at < told.length; at += told[at] + 1) {
    // (from the first pixel's middle to where the word is set)
    outlines.push(Array.from(told.subarray(at + 1, at + 1 + told[at]), (part, k) => (part + 0.5 - (k % 2 ? y : x)) / SIZE));
  }
  return { wide: wide / SIZE, outlines };
}

/** `letters` `size` large at (x, y), added to `path`. */
export function letterOn(path: Path2D, { outlines }: Letters, size: number, x: number, y: number): void {
  for (const outline of outlines) {
    path.moveTo(x + outline[0] * size, y + outline[1] * size);
    for (let k = 2; k < outline.length; k += 2) path.lineTo(x + outline[k] * size, y + outline[k + 1] * size);
    path.closePath();
  }
}
