// Transfer the finished height grids and painted pixels once.
import { kept, keepAll } from '../../core/kept';
import { bakeReliefSlopes, type Relief } from '../ground';
import { CLIPPED, hedgePaint } from './hedgePaint';
import { marblePixels } from './marblePixels';
import { surfacePixels, surfaceSize, WARD_PAINT } from './surfaces';
import { wardRelief } from './wardFloors';

self.onmessage = ({ data }: MessageEvent<'board' | 'marble' | 'floors' | 'paint' | 'knight' | 'decor'>) => {
  if (data === 'board') {
    // A cold visit may spend most of a timeout loading the worker and
    // its recipes. Report actual progress, as the decor batches do.
    self.postMessage('loading board');
    void import('./boardWorker').then(({ packBoard }) => {
      self.postMessage('carving board');
      return packBoard();
    }).catch(error => {
      console.warn('Highwarden board worker:', error);
      self.postMessage(null);
    });
    return;
  }
  if (data === 'decor') {
    self.postMessage('loading decor');
    void import('./decorWorker').then(({ collectDecor }) => {
      self.postMessage('making decor');
      collectDecor(({ value, transfer }) => self.postMessage(value, { transfer }));
      self.postMessage('done');
    }).catch(error => {
      console.warn('Highwarden furnishings:', error);
      self.postMessage(null);
    });
    return;
  }
  if (data === 'knight') {
    void import('../chessKnight').then(({ carving }) => {
      const result = carving();
      self.postMessage(result, { transfer: Object.values(result).map(array => array.buffer) });
    }).catch(() => self.postMessage(null));
    return;
  }
  if (data === 'paint') {
    if (typeof OffscreenCanvas === 'undefined') return self.postMessage(null);
    const images = WARD_PAINT.map((kind) => {
      const canvas = new OffscreenCanvas(...surfaceSize(kind));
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
  void floors();
};

async function floors(): Promise<void> {
  // The height grids are deterministic. Save one build's pair, even when the
  // scaffold and its scenery batches change at different times.
  try {
    const key = 'highwarden:floors';
    let relief = await kept<Relief>(key);
    let writing: Promise<void> | undefined;
    if (!relief) {
      const steps = wardRelief();
      let step = steps.next();
      while (!step.done) step = steps.next();
      relief = step.value;
      writing = keepAll([[key, relief]]);
    }
    // Keep only heights on disk. The two derivative grids would double the
    // cache entry, but computing them on first display took a frame on its own.
    bakeReliefSlopes(relief);
    self.postMessage(relief, { transfer: [relief.heights.buffer, relief.upper!.heights.buffer,
      relief.slopeX!.buffer, relief.slopeZ!.buffer] });
    await writing;
  } catch {
    self.postMessage(null);
  } finally {
    self.close();
  }
}
