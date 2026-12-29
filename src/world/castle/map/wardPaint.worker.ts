// The ward's map painted off the page (wardAside.ts): on the page it took some 200 ms out of his first steps in the ward.
import { canvasOf, readCtx2d } from '../../../core/textures';
import type { WardAsk } from './wardAside';
import { paintWard, ROUND } from './wardPaint';

/** `from` at half its size. */
function halved(from: HTMLCanvasElement): HTMLCanvasElement {
  const side = Math.ceil(from.width / 2), to = canvasOf(side), c = readCtx2d(to);
  c.imageSmoothingQuality = 'low';
  c.drawImage(from, 0, 0, side, side);
  return to;
}
const taken = (canvas: HTMLCanvasElement): ImageBitmap => (canvas as unknown as OffscreenCanvas).transferToImageBitmap();

self.onmessage = ({ data: { metre, reach, side, lamps } }: MessageEvent<WardAsk>) => {
  const whole = canvasOf(side), c = readCtx2d(whole);
  c.scale(metre, metre);
  c.translate(reach - ROUND.x, reach - ROUND.z);
  for (const _ of paintWard(c, metre, reach, lamps)) { /* (all its steps at once: nothing waits here) */ }
  const half = halved(whole), quarter = halved(half);
  const pictures = [whole, half, quarter].map(taken);
  self.postMessage(pictures, { transfer: pictures });
};
