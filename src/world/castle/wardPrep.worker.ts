// Transfer the finished height grids and painted pixels once.
import { CLIPPED, hedgePaint } from './hedgePaint';
import { marblePixels } from './marblePixels';
import { surfacePixels, surfaceSize, WARD_PAINT } from './surfaces';
import { wardRelief } from './wardFloors';

self.onmessage = ({ data }: MessageEvent<'marble' | 'floors' | 'paint'>) => {
  if (data === 'paint') {
    if (typeof OffscreenCanvas === 'undefined') return self.postMessage(null);
    const images = WARD_PAINT.map((kind) => {
      const size = surfaceSize(kind);
      const canvas = new OffscreenCanvas(size, size);
      return surfacePixels(kind, canvas.getContext('2d', { willReadFrequently: true })!);
    });
    const { side } = CLIPPED;
    const brush = () => new OffscreenCanvas(side, side).getContext('2d', { willReadFrequently: true })!;
    const colour = brush(), normal = brush();
    hedgePaint(colour, normal);
    images.push(colour.getImageData(0, 0, side, side), normal.getImageData(0, 0, side, side));
    self.postMessage(images, { transfer: images.map((image) => image.data.buffer) });
    return;
  }
  if (data === 'marble') {
    const image = marblePixels();
    self.postMessage(image, { transfer: [image.data.buffer] });
    return;
  }
  const steps = wardRelief();
  let step = steps.next();
  while (!step.done) step = steps.next();
  const relief = step.value;
  self.postMessage(relief, { transfer: [relief.heights.buffer, relief.upper!.heights.buffer] });
};
