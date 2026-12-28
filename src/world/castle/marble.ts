// The keep's marble: a warm white in soft clouds, fine grey-brown veins running through it and fading out, hairlines off
// them. Painted once, as the first thing that shows it is built, and shared by every stone cut of it.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { marblePixels, MARBLE_SIZE } from './marblePixels';
import { prepare } from './wardPrep';

let made: CanvasTexture | null = null;
let painting: Promise<void> | undefined;

/** Start near the arch alongside the other stone maps. The studio can still build synchronously. */
export function marbleAhead(): Promise<void> {
  return painting ??= prepare('marble').then((image) => {
    paint(image ?? marblePixels());
  });
}

const paint = (image: ImageData): void => {
  const texture = blank();
  (texture.image as HTMLCanvasElement).getContext('2d')!.putImageData(image, 0, 0);
  texture.needsUpdate = true;
};

function blank(): CanvasTexture {
  if (made) return made;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = MARBLE_SIZE;
  made = new CanvasTexture(canvas);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.colorSpace = SRGBColorSpace;
  return made;
}

export function marbleMap(): CanvasTexture {
  if (!made && !painting) paint(marblePixels());
  return blank();
}
