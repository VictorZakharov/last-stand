// `lab photo --gpu-worker`: whether the photo saved is the picture photo mode asked for, of the engine on its worker.
// The page's canvas shows an earlier frame there, photo mode's panel in it, which is what a photo read off it would be.
import type { Pictured } from './lab';

/** how far apart a pixel's channel is for the pixel to count as another (of 255), and the least share of the panel's
 *  box that is another in the photo: the village at dusk under it, in place of its words and its sliders */
const APART = 12;
const OTHER_LEAST = 0.3;
/** the problem of a photo with the panel in it, as it's worded: its canary looks for it */
export const PANEL_IN_PHOTO = "photo mode's panel is in it";

/** A picture's pixels where `box` is on the page, each a frame's pixel. */
async function pixelsIn(picture: Pictured, box: DOMRect | DOMRectReadOnly): Promise<ImageData> {
  const [tile] = picture.tiles;
  const image = new Image();
  image.src = tile.png;
  await image.decode();
  const scale = image.naturalWidth / innerWidth;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(box.width * scale);
  canvas.height = Math.round(box.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, -Math.round(box.left * scale), -Math.round(box.top * scale));
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** The photo beside the screen it was taken from, where the panel is on the screen: a photo is taken without it. */
export async function panelLeftOut(where: string, screen: Pictured, photo: Pictured, box: DOMRect):
  Promise<{ lines: string[]; problems: string[] }> {
  const [shown, saved] = await Promise.all([pixelsIn(screen, box), pixelsIn(photo, box)]);
  let other = 0;
  for (let at = 0; at < shown.data.length; at += 4) {
    if ([0, 1, 2].some((part) => Math.abs(shown.data[at + part] - saved.data[at + part]) > APART)) other++;
  }
  const share = other / (shown.width * shown.height);
  const said = `${(share * 100).toFixed(0)}% of the panel's box is another picture in the photo`;
  return {
    lines: [`${where}: ${said}`],
    problems: share < OTHER_LEAST ? [`${where}: ${said}: ${PANEL_IN_PHOTO}`] : [],
  };
}
