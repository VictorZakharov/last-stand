// Pictures as RGB bytes (`Pixels`, resample.mjs) read and written through @napi-rs/canvas, and the few of Pillow's
// operations the icons need on them: a crop, a paste (through a mask too, blended as Pillow rounds it), a blank page.
import { readFile, writeFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { encodeWebp } from '../webp.mjs';

/** @typedef {import('./resample.mjs').Pixels} Pixels */

/**
 * A blank image filled with `colour` (one byte a channel).
 * @param {number} width @param {number} height @param {number[]} colour
 * @returns {Pixels}
 */
export function blank(width, height, colour) {
  const channels = colour.length;
  const data = new Uint8Array(width * height * channels);
  for (let at = 0; at < data.length; at += channels) {
    data.set(colour, at);
  }
  return { width, height, channels, data };
}

/**
 * A picture file as RGB, laid over black as an icon sits: an opaque one as it is (as Pillow's `convert('RGB')` read
 * it), one with see-through parts by its alpha. With its alpha dropped as Pillow drops it, an original painted on a
 * transparent ground (Hollow Star's, shown on white wherever it was opened) read its hidden colours: black, and specks
 * of pure blue in the gaps between its wisps.
 * @param {string} path
 * @returns {Promise<Pixels>}
 */
export async function readRgb(path) {
  const picture = await loadImage(await readFile(path));
  const canvas = createCanvas(picture.width, picture.height);
  const context = canvas.getContext('2d');
  context.fillStyle = '#000';
  context.fillRect(0, 0, picture.width, picture.height);
  context.drawImage(picture, 0, 0);
  return fromImageData(context.getImageData(0, 0, picture.width, picture.height));
}

/**
 * A canvas's RGBA pixels as RGB.
 * @param {{ width: number, height: number, data: Uint8ClampedArray }} imageData
 * @returns {Pixels}
 */
export function fromImageData(imageData) {
  const { width, height, data } = imageData;
  const rgb = new Uint8Array(width * height * 3);
  for (let pixel = 0; pixel < width * height; pixel++) {
    rgb[pixel * 3] = data[pixel * 4];
    rgb[pixel * 3 + 1] = data[pixel * 4 + 1];
    rgb[pixel * 3 + 2] = data[pixel * 4 + 2];
  }
  return { width, height, channels: 3, data: rgb };
}

/**
 * RGB pixels as a canvas's RGBA, opaque.
 * @param {Pixels} image
 * @returns {Uint8ClampedArray}
 */
export function toRgba(image) {
  const rgba = new Uint8ClampedArray(image.width * image.height * 4);
  for (let pixel = 0; pixel < image.width * image.height; pixel++) {
    rgba[pixel * 4] = image.data[pixel * 3];
    rgba[pixel * 4 + 1] = image.data[pixel * 3 + 1];
    rgba[pixel * 4 + 2] = image.data[pixel * 3 + 2];
    rgba[pixel * 4 + 3] = 255;
  }
  return rgba;
}

/**
 * The part of an image from (`left`, `top`), `width` x `height`.
 * @param {Pixels} image @param {number} left @param {number} top @param {number} width @param {number} height
 * @returns {Pixels}
 */
export function crop(image, left, top, width, height) {
  const { channels } = image;
  const data = new Uint8Array(width * height * channels);
  for (let row = 0; row < height; row++) {
    const from = ((top + row) * image.width + left) * channels;
    data.set(image.data.subarray(from, from + width * channels), row * width * channels);
  }
  return { width, height, channels, data };
}

/** Pillow's `DIV255`: a product of two bytes back to a byte, rounded as its paste rounds it. */
function divide255(value) {
  const rounded = value + 128;
  return ((rounded >> 8) + rounded) >> 8;
}

/**
 * `source` pasted into `target` (in place) at (`left`, `top`), through `mask` (one channel, its size) when given:
 * each pixel blended by the mask's byte as Pillow's paste blends it. Pixels off the target are dropped.
 * @param {Pixels} target @param {Pixels} source @param {number} left @param {number} top @param {Pixels} [mask]
 */
export function paste(target, source, left, top, mask) {
  const { channels } = target;
  for (let row = 0; row < source.height; row++) {
    const y = top + row;
    if (y < 0 || y >= target.height) {
      continue;
    }
    for (let column = 0; column < source.width; column++) {
      const x = left + column;
      if (x < 0 || x >= target.width) {
        continue;
      }
      const into = (y * target.width + x) * channels;
      const from = (row * source.width + column) * channels;
      const weight = mask ? mask.data[row * mask.width + column] : 255;
      for (let channel = 0; channel < channels; channel++) {
        const under = target.data[into + channel];
        const over = source.data[from + channel];
        target.data[into + channel] = divide255(under * (255 - weight) + over * weight);
      }
    }
  }
}

/**
 * An RGB image on a canvas of its size, to draw on or encode.
 * @param {Pixels} image
 */
export function canvasOf(image) {
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext('2d');
  const imageData = context.createImageData(image.width, image.height);
  imageData.data.set(toRgba(image));
  context.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Writes an RGB image as a WebP at `quality` (0 to 100), by libwebp at Pillow's method 6 (`tools/webp.mjs`).
 * @param {Pixels} image @param {string} path @param {number} quality
 */
export async function writeWebp(image, path, quality) {
  await writeFile(path, await encodeWebp(toRgba(image), image.width, image.height, quality));
}
