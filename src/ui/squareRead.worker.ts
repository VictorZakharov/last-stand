// A picture off the engine's canvas read back from the graphics card and its light evened out, off the page (`squareRead.ts`).
import { liftedOn } from './evenLight';
import type { SquareAsk, SquareMade } from './squareRead';

self.onmessage = ({ data: { id, snapshot, metre } }: MessageEvent<SquareAsk>) => {
  let picture: ImageBitmap | null = null;
  try {
    const canvas = new OffscreenCanvas(snapshot.width, snapshot.height);
    liftedOn(canvas.getContext('2d', { willReadFrequently: true })!, snapshot, metre);
    picture = canvas.transferToImageBitmap();
  } catch {
    picture = null;
  }
  const made: SquareMade = { id, picture };
  (self as unknown as Worker).postMessage(made, picture ? [picture] : []);
};
