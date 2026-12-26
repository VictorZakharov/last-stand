// The keep's marble: a warm white in soft clouds, fine grey-brown veins running through it and fading out, hairlines off
// them. Painted once, as the first thing that shows it is built, and shared by every stone cut of it.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { marblePixels } from './marblePixels';
import { prepare } from './wardPrep';

let made: CanvasTexture | null = null;
let painting: Promise<void> | undefined;

/** Start near the arch alongside the other stone maps. The studio can still build synchronously. */
export function marbleAhead(): Promise<void> {
  return painting ??= prepare('marble').then((image) => {
    if (image) marbleMap(image);
  });
}

export function marbleMap(pixels?: ImageData): CanvasTexture {
  if (made) return made;
  const image = pixels ?? marblePixels();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d')!;
  context.putImageData(image, 0, 0);
  made = new CanvasTexture(canvas);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.colorSpace = SRGBColorSpace;
  return made;
}
