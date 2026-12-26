// The sheets a foe is judged by: ours beside its reference, one of the whole of it and one of its head.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** the pictures of each sheet, ours and then the reference's, and how high its pictures stand (px) */
const SHEETS = {
  body: { high: 900, ours: ['front', 'quarter', 'side', 'back', 'above'], references: ['quarter', 'sheet'] },
  head: { high: 860, ours: ['face', 'head', 'headside', 'hand'], references: ['face', 'head', 'headside'] },
  // (a villager's alone: from the waist up, and his talk's portrait)
  chest: { high: 860, ours: ['chest', 'portrait'], references: ['chest'] },
};
const GAP = 6;
const LABEL = 30;

/** `pictures` in a row on one sheet, each under its name. */
async function row(pictures, high, out) {
  const images = await Promise.all(pictures.map(async ({ name, from }) => ({ name, image: await loadImage(from) })));
  const widths = images.map(({ image }) => Math.round(image.width * high / image.height));
  const width = widths.reduce((sum, wide) => sum + wide + GAP, -GAP);
  const canvas = createCanvas(width, high + LABEL);
  const context = canvas.getContext('2d');
  context.fillStyle = '#14161b';
  context.fillRect(0, 0, width, high + LABEL);
  context.fillStyle = '#ffffff';
  context.font = 'bold 20px Segoe UI';
  let left = 0;
  images.forEach(({ name, image }, k) => {
    context.fillText(name, left + 8, 22);
    context.drawImage(image, left, LABEL, widths[k], high);
    left += widths[k] + GAP;
  });
  writeFileSync(out, canvas.toBuffer('image/png'));
}

/**
 * A foe's sheets written into `out`, its references (`<view>.png`) from `references` where the folder has them.
 * @param {string} foe
 * @param {Record<string, Buffer>} pictures each view's
 * @returns {Promise<string[]>} the files
 */
export async function writeSheets(foe, pictures, references, out) {
  const shown = Object.entries(SHEETS).filter(([, { ours }]) => ours.some((view) => pictures[view]));
  return Promise.all(shown.map(async ([sheet, { high, ours, references: named }]) => {
    const file = join(out, `${foe}-${sheet}.png`);
    const theirs = named.map((view) => ({ name: `reference: ${view}`, from: join(references, foe, `${view}.png`) }));
    const own = ours.filter((view) => pictures[view]).map((view) => ({ name: view, from: pictures[view] }));
    await row([...own, ...theirs.filter(({ from }) => existsSync(from))], high, file);
    return file;
  }));
}
