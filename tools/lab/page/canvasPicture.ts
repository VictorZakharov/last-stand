// A frame read back as pixels (`canvasLight.ts`) made into a picture for a command's sheet: a check that compares two
// frames shows both where they part, so which of them is wrong is seen and not guessed.
import type { Canvas } from './canvasLight';
import type { Tile } from './lab';

/** `frame` as a picture named `view`: its rows turned over, as the canvas is read from its bottom row up. */
export function pictureOf(view: string, { pixels, width, height }: Canvas): Tile {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const image = new ImageData(width, height);
  for (let row = 0; row < height; row++) {
    for (let channel = 0; channel < width * 4; channel++) {
      image.data[(height - 1 - row) * width * 4 + channel] = Math.round(pixels[row * width * 4 + channel] * 255);
    }
  }
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return { view, png: canvas.toDataURL('image/png'), width, height };
}

/** how much a difference is brought out in `apartPicture` */
const BROUGHT_OUT = 24;

/** How far `other` is from `one`, brought out about a middle grey: brighter where `other` is. */
export function apartPicture(one: Canvas, other: Canvas): Tile {
  const pixels = one.pixels.map((value, at) => (
    at % 4 === 3 ? 1 : Math.min(1, Math.max(0, 0.5 + (other.pixels[at] - value) * BROUGHT_OUT))));
  return pictureOf('apart', { ...one, pixels });
}
