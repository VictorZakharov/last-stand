// The middle square of the engine's frame as a picture the page can draw onto a canvas of its own at no wait: snapshot on
// the graphics card in the task that drew it, and read back in a worker (`squareRead.worker.ts`). Drawn from the engine's
// canvas onto one the page reads, the first read waited for everything the card still had to do: 229 ms on the lent 4080
// laptop as he came into Highwarden's keep, its room just handed over.
import { liftedOn } from './evenLight';

export interface SquareAsk { id: number; snapshot: ImageBitmap; metre: number }
export interface SquareMade { id: number; picture: ImageBitmap | null }

let reader: Worker | null | undefined;
const waiting = new Map<number, (picture: ImageBitmap | null) => void>();
let asked = 0;
function readerNow(): Worker | null {
  if (reader !== undefined) return reader;
  try {
    reader = new Worker(new URL('./squareRead.worker.ts', import.meta.url), { type: 'module' });
    reader.onmessage = ({ data: { id, picture } }: MessageEvent<SquareMade>) => {
      waiting.get(id)?.(picture);
      waiting.delete(id);
    };
    // (a worker that can't be loaded answers nothing: whoever waits goes without, and the next is read on the page)
    reader.onerror = () => {
      reader = null;
      for (const answer of waiting.values()) answer(null);
      waiting.clear();
    };
  } catch {
    reader = null;
  }
  return reader;
}

/** The middle square of what `engine` was last drawn with, `px` a side, `metre` of them a metre, its light evened
 *  out: called in the task that drew it. Null where it can't be read. */
export async function squareRead(engine: HTMLCanvasElement, px: number, metre: number): Promise<CanvasImageSource | null> {
  const side = Math.min(engine.width, engine.height);
  const taken = createImageBitmap(engine, (engine.width - side) / 2, (engine.height - side) / 2, side, side,
    { resizeWidth: px, resizeHeight: px, resizeQuality: 'high' });
  try {
    const snapshot = await taken, worker = readerNow();
    if (!worker) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = px;
      liftedOn(canvas.getContext('2d', { willReadFrequently: true })!, snapshot, metre);
      return canvas;
    }
    const id = ++asked;
    return await new Promise<ImageBitmap | null>((resolve) => {
      waiting.set(id, resolve);
      worker.postMessage({ id, snapshot, metre } satisfies SquareAsk, [snapshot]);
    });
  } catch {
    return null;
  }
}
