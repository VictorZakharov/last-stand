// What the large map's checks share (`uiMapZoom.ts`'s parts): what each has found, and the window read off the screen
// as greys, how sharp and how light a part of it is, and kept to be pictured.
import { boxOf, type Pictured } from './lab';
import { readOpaque } from './pixels';

/** What's found: the lines it prints, what's wrong, and the pictures. */
export interface Finds { lines: string[]; problems: string[]; pictures: Pictured[] }
/** A box of a picture (px). */
export interface PictureBox { left: number; top: number; width: number; height: number }
/** The window's picture, a grey a pixel. */
export interface Read { grey: Float32Array; width: number; height: number; image: ImageData }

/** The window read; it throws where the canvas is empty, as it is once the browser has had its frame. */
export function readGrey(): Read {
  const image = readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });
  const grey = new Float32Array(image.width * image.height);
  for (let at = 0; at < grey.length; at++) {
    grey[at] = (image.data[at * 4] + image.data[at * 4 + 1] + image.data[at * 4 + 2]) / 3;
  }
  if (!grey.some((light) => light > 0)) throw new Error('lab: mapFinds: the window read empty, no frame just drawn');
  return { grey, width: image.width, height: image.height, image };
}

/** How sharp `box` of a picture is, the mean step from a pixel to the next, and how light. */
export function readBox({ grey, width }: Read, box: PictureBox): { sharp: number; light: number } {
  let steps = 0;
  let light = 0;
  for (let y = box.top; y < box.top + box.height; y++) {
    for (let x = box.left + 1; x < box.left + box.width; x++) {
      const at = y * width + x;
      steps += Math.abs(grey[at] - grey[at - 1]);
      light += grey[at];
    }
  }
  const count = Math.max(1, box.height * (box.width - 1));
  return { sharp: steps / count, light: light / count };
}

/** A picture kept, called `label`. */
export function keep({ pictures }: Finds, label: string, { image }: Pick<Read, 'image'>): void {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  const { width, height } = canvas;
  const tile = { view: 'screen' as const, png: canvas.toDataURL('image/png'), width, height };
  pictures.push({ label, tiles: [tile], notes: [] });
}

/** `image` kept, called `label`; none where there is none. */
export function keepImage(finds: Finds, label: string, image: ImageData | null): void {
  if (image) keep(finds, label, { image });
}

/** The window as it stands kept, called `label`. */
export const keepNow = (finds: Finds, label: string): void => keep(finds, label, readGrey());

/** The map's part `selector` on the screen, canvas px. */
export function partOn({ width }: Read, selector: string): PictureBox {
  const { left, top, width: wide, height } = boxOf(document.querySelector(`#vmap ${selector}`)!);
  const share = width / innerWidth;
  return { left: left * share, top: top * share, width: wide * share, height: height * share };
}
