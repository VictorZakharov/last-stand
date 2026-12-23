// Pictures side by side on one, for a reviewer or for Codex to read at once.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { figureBox } from './table.mjs';

const GAP = 6;
const QUALITY = 90;
/** the room left round what's cropped to (a share of its size) */
const ROOM = 0.06;

/** `images`, all of one size, cropped alike to what stands in any of them. */
function cropped(images) {
  const { width, height } = images[0];
  const boxes = images.map((image) => {
    const context = createCanvas(width, height).getContext('2d');
    context.drawImage(image, 0, 0);
    return figureBox(context.getImageData(0, 0, width, height).data, width, height);
  });
  const left = Math.min(...boxes.map(([x]) => x));
  const top = Math.min(...boxes.map(([, y]) => y));
  const wide = Math.max(...boxes.map(([x, , across]) => x + across)) - left;
  const high = Math.max(...boxes.map(([, y, , down]) => y + down)) - top;
  return images.map((image) => {
    const canvas = createCanvas(Math.round(wide * (1 + 2 * ROOM)), Math.round(high * (1 + 2 * ROOM)));
    canvas.getContext('2d').drawImage(image, wide * ROOM - left, high * ROOM - top);
    return canvas;
  });
}

/**
 * The pictures `files` in rows of `across`, each `high` px high, written as `out` (a PNG or a JPEG by its name).
 * @param {(string | Buffer)[]} files
 * @param {{ high: number, across: number, crop?: boolean }} laid `crop`: to what stands in them, all alike
 * @param {string} out
 */
export async function joined(files, { high, across, crop = false }, out) {
  const loaded = await Promise.all(files.map((file) => loadImage(file)));
  const images = crop ? cropped(loaded) : loaded;
  const wide = (image) => Math.round(image.width * high / image.height);
  const rows = [];
  for (let k = 0; k < images.length; k += across) rows.push(images.slice(k, k + across));
  const width = Math.max(...rows.map((row) => row.reduce((sum, image) => sum + wide(image) + GAP, -GAP)));
  const canvas = createCanvas(width, rows.length * (high + GAP) - GAP);
  const context = canvas.getContext('2d');
  context.fillStyle = '#14161b';
  context.fillRect(0, 0, canvas.width, canvas.height);
  rows.forEach((row, line) => {
    let left = 0;
    for (const image of row) {
      context.drawImage(image, left, line * (high + GAP), wide(image), high);
      left += wide(image) + GAP;
    }
  });
  writeFileSync(out, extname(out) === '.png' ? canvas.toBuffer('image/png') : canvas.toBuffer('image/jpeg', QUALITY));
}
