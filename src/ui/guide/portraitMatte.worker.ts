// The guide's portraits matted off the page (`portraitMatte.ts`): the two snapshots read back, matted and handed
// back as one picture, the page's frame never waiting on a read.
import { cutTo, matte, portraitOffset, type MatteAsk, type MatteMade } from './portraitMatte';

/** `snapshot`'s pixels, read off a canvas of the worker's own. */
function pixelsOf(snapshot: ImageBitmap, side: number): ImageData {
  const canvas = new OffscreenCanvas(side, side);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(snapshot, 0, 0);
  snapshot.close();
  return context.getImageData(0, 0, side, side);
}

self.onmessage = (event: MessageEvent<MatteAsk>) => {
  const { id, onBlack, onWhite, side, center, preview, large } = event.data;
  let picture: ImageBitmap | null = null;
  try {
    const dark = pixelsOf(onBlack, side);
    const light = pixelsOf(onWhite, side);
    matte(dark.data, light.data);
    const [x, y, width] = center ? portraitOffset(dark, preview) : [0, 0, side];
    const cut = large ? cutTo(dark) : { x: -x, y: -y, width, height: side };
    const canvas = new OffscreenCanvas(cut.width, cut.height);
    canvas.getContext('2d')!.putImageData(dark, -cut.x, -cut.y);
    picture = canvas.transferToImageBitmap();
  } catch {
    picture = null;
  }
  const made: MatteMade = { id, picture };
  (self as unknown as Worker).postMessage(made, picture ? [picture] : []);
};
