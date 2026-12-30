// A picture's words, which the GPU draws it from (shapePictures.ts), made by the engine of what a painter told (shapeCalls.ts): by a
// worker, or on the page a part at a time where there is none.
import { askedOnce } from '../core/askWorker';
import { rustCalls } from './rustCalls';
import type { ShapesTold } from './shapeCalls';

/** The squares a picture is cut into, and how far past one a pixel may reach (half the largest it's drawn with), in its own units. */
export interface ShapeCells { cell: number; margin: number }
/** What the worker is asked. */
export interface ShapesAsk { told: ShapesTold; cells: ShapeCells }

/** The words of `told` as a worker makes them; null where none can in `longest` ms. */
export const wordsAside = (told: ShapesTold, cells: ShapeCells, longest: number): Promise<Uint32Array | null> =>
  askedOnce(() => new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module', name: 'shapes' }),
    { told, cells } satisfies ShapesAsk, longest);

/** The words of `told` made here, a part of it a step: a few ms each, but for the last, which puts it together. */
export function* wordsHere({ numbers, colours, sizes, pixels }: ShapesTold, { cell, margin }: ShapeCells): Generator<void, Uint32Array, undefined> {
  const calls = rustCalls();
  if (!calls) throw new Error("shapes: the engine's module has not loaded yet");
  const making = new calls.ShapesMaking(numbers, colours, sizes, pixels, cell, margin);
  while (making.step()) yield;
  return making.words();
}
