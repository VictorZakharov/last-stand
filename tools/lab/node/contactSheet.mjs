// A contact sheet: pictures in a grid, each captioned, written as one PNG (`node
// tools/lab/node/contactSheet.mjs out.png cols width a.png b.png ...`).
// Used by `lab biomeintro`'s pictures, to read a scene's frames side by side (the
// root's Workflow: pictures to compare stand side by side).
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';

/** the sheet of `files` in `columns` columns of `cell` px each, written to `target` */
export async function contactSheet(target, columns, cell, files) {
  const images = await Promise.all(files.map((file) => loadImage(file)));
  const height = Math.round((cell * images[0].height) / images[0].width);
  const label = 22;
  const rows = Math.ceil(images.length / columns);
  const canvas = createCanvas(columns * cell, rows * (height + label));
  const draw = canvas.getContext('2d');
  draw.fillStyle = '#111';
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.font = '14px sans-serif';
  images.forEach((image, index) => {
    const x = (index % columns) * cell;
    const y = Math.floor(index / columns) * (height + label);
    draw.drawImage(image, x, y + label, cell, height);
    draw.fillStyle = '#ddd';
    draw.fillText(basename(files[index], '.png'), x + 6, y + 16);
  });
  writeFileSync(target, canvas.toBuffer('image/png'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [target, columns, cell, ...files] = process.argv.slice(2);
  await contactSheet(target, Number(columns), Number(cell), files);
}
