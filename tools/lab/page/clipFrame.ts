// A picture made a clip's frame (`node/sceneFilm.mjs` joins them): smaller, and a JPEG. Whole and as PNGs, a few
// seconds of the screen were more than the browser can hand back in one message.
import { render } from '../../../src/core/renderer';
import type { Lab, Pictured } from './lab';
import { drawnCanvas } from './pixels';

const QUALITY = 0.92;

/** The frame as it stands, `tall` pixels high, copied off the engine's canvas in the task that drew it, far quicker
 *  than the browser's own picture of the page (a clip of 40 s by that one ran past 8 minutes). What the page itself
 *  draws, the loading screen, isn't on it. */
export function frameDrawn(lab: Lab, label: string, tall: number): Pictured {
  const { drawing } = lab;
  lab.drawing = true;
  try {
    render();
    const drawn = drawnCanvas(), canvas = document.createElement('canvas');
    canvas.height = tall;
    canvas.width = 2 * Math.round((drawn.width / drawn.height) * tall / 2);
    const ink = canvas.getContext('2d', { alpha: false })!;
    ink.imageSmoothingQuality = 'high';
    ink.drawImage(drawn, 0, 0, canvas.width, canvas.height);
    const { width, height } = canvas;
    const png = canvas.toDataURL('image/jpeg', QUALITY);
    return { label, tiles: [{ view: 'screen', png, width, height }], notes: [] };
  } finally {
    lab.drawing = drawing;
  }
}

/** `picture`'s one tile, `tall` pixels high. */
export async function asFrame(picture: Pictured, tall: number): Promise<Pictured> {
  const [tile] = picture.tiles;
  // (drawn at that size already, in Node: `headless/drawBody.mjs`)
  if (tile.height === tall && tile.png.startsWith('data:image/jpeg')) return picture;
  const image = new Image();
  image.src = tile.png;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.height = tall;
  canvas.width = Math.round((image.width / image.height) * tall);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { width, height } = canvas;
  return { ...picture, tiles: [{ ...tile, png: canvas.toDataURL('image/jpeg', QUALITY), width, height }] };
}
