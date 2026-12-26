// The two large grids and the marble map are numeric recipes. Transfer the finished buffers once.
import { marblePixels } from './marblePixels';
import { wardRelief } from './wardFloors';

self.onmessage = ({ data }: MessageEvent<'marble' | 'floors'>) => {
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
