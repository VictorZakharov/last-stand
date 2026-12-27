// A painted original made into a skill's icon as the game loads it: squared, padded to fit the round touch buttons
// (shrunk onto a larger black square, which is exact on a black background and leaves the art as it was), and written
// as a 384 px square WebP at quality 88 (the largest slot is a tablet's touch attack button, 125 css px; a phone's is
// 93 at three to three and a half device pixels each).
import { blank, crop, paste, readRgb, writeWebp } from './image.mjs';
import { MARGIN, REACH, measure } from './fit.mjs';
import { resizeLanczos } from './resample.mjs';

/** @typedef {import('./resample.mjs').Pixels} Pixels */

/** the icon's side in the game, and its WebP's quality */
export const SIDE = 384;
/** WebP quality for the exported icon. */
export const QUALITY = 88;
/**
 * how far inside the limits an original is padded to: resized to the game's size its glow spreads by a pixel, and
 * padded to the limits exactly an icon came out 1% past them
 */
const SLACK = 0.01;
/**
 * a zoomed original's light faded out from this far from the middle to `FADE.to` (in half the square's side, 1 the
 * round button's circle), eased: its subject enlarged to fill the button, what's past it let go softly, never cut
 */
export const FADE = { from: 0.78, to: 0.97 };

/** Python's `round`: halves to even. */
function roundHalfEven(value) {
  const floor = Math.floor(value);
  const rest = value - floor;
  if (rest !== 0.5) {
    return Math.round(value);
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * The picture's middle square.
 * @param {Pixels} image
 * @returns {Pixels}
 */
export function squared(image) {
  const side = Math.min(image.width, image.height);
  const left = Math.floor((image.width - side) / 2);
  const top = Math.floor((image.height - side) / 2);
  return crop(image, left, top, side, side);
}

/**
 * The square picture's middle enlarged `zoom` times (its middle `1 / zoom` of its side kept), its light faded out to
 * black from `FADE.from` to `FADE.to` of the circle round the middle: Hollow Star's hole and ring filled 0.83 of
 * the button with its wisps reaching the square's edges, and enlarged alone the wisps were cut straight at them, then
 * shrunk back by `padded`. At 1 the picture is kept as it is.
 * @param {Pixels} image @param {number} zoom
 * @returns {Pixels}
 */
export function zoomed(image, zoom) {
  if (zoom === 1) {
    return image;
  }
  const side = Math.round(image.width / zoom);
  const offset = Math.floor((image.width - side) / 2);
  const out = crop(image, offset, offset, side, side);
  const half = side / 2;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const radius = Math.hypot(x + 0.5 - half, y + 0.5 - half) / half;
      const past = Math.min(1, Math.max(0, (radius - FADE.from) / (FADE.to - FADE.from)));
      const kept = 1 - past * past * (3 - 2 * past);
      if (kept === 1) {
        continue;
      }
      const at = (y * side + x) * out.channels;
      for (let channel = 0; channel < 3; channel++) {
        out.data[at + channel] = Math.round(out.data[at + channel] * kept);
      }
    }
  }
  return out;
}

/**
 * How much a square picture is shrunk to fit the round button: `WITHIN` of its light inside `REACH` and its content
 * `MARGIN` clear of the edges; 1 when it fits already.
 * @param {Pixels} image
 */
export function fitScale(image) {
  const fit = measure(image);
  const within = (REACH - SLACK) / Math.max(fit.reach, 1e-6);
  const clear = (0.5 - MARGIN - SLACK) / Math.max(0.5 - fit.margin, 1e-6);
  return Math.min(1, within, clear);
}

/**
 * The square picture shrunk onto black about its middle until it fits the round button; one that fits already is
 * kept as it is.
 * @param {Pixels} image
 * @returns {Pixels}
 */
export function padded(image) {
  const scale = fitScale(image);
  if (scale >= 1) {
    return image;
  }
  const side = image.width;
  const shrunk = roundHalfEven(side * scale);
  const out = blank(side, side, [0, 0, 0]);
  const offset = Math.floor((side - shrunk) / 2);
  paste(out, resizeLanczos(image, shrunk, shrunk), offset, offset);
  return out;
}

/**
 * The icon a painted original makes, at the game's size, its middle enlarged `zoom` times (`zoomed`).
 * @param {string} picture @param {number} [zoom]
 * @returns {Promise<Pixels>}
 */
export async function iconFrom(picture, zoom = 1) {
  const original = await readRgb(picture);
  return resizeLanczos(padded(zoomed(squared(original), zoom)), SIDE, SIDE);
}

/**
 * Writes the icon a painted original makes to `out` (a WebP) and returns it.
 * @param {string} picture @param {string} out @param {number} [zoom]
 * @returns {Promise<Pixels>}
 */
export async function exportIcon(picture, out, zoom = 1) {
  const icon = await iconFrom(picture, zoom);
  await writeWebp(icon, out, QUALITY);
  return icon;
}
