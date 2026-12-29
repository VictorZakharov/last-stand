// A picture made a clip's frame (`node/sceneFilm.mjs` joins them): smaller, and a JPEG. Whole and as PNGs, a few
// seconds of the screen were more than the browser can hand back in one message.
import type { Pictured } from './lab';

const QUALITY = 0.92;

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
