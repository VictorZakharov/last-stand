// A foe's pictures for a pull request's table (`--table`): a view a row, its before, after and reference a cell each,
// every figure cut out at one scale so that a cell is judged by the foe and not by how far its camera stood.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** a cell (px), and the share of it a whole figure takes */
const CELL = { width: 520, height: 720 };
const FILLED = 0.94;
/** the rows: the view of ours and of the reference, and whether the figure is cut out whole or the picture kept */
const ROWS = [
  { view: 'head', whole: false },
  { view: 'quarter', whole: true },
];
/** how far a pixel's colour is from the picture's backdrop, summed over its channels, for it to be the foe's */
const FROM_BACKDROP = 60;
/** the share of a line's pixels that are the foe's for the line to be part of it: specks aside */
const LINE_SHARE = 0.006;
const QUALITY = 88;

/** The box round what stands before a picture's plain backdrop, `[x, y, width, height]`; the whole picture if none. */
export function figureBox(data, width, height) {
  const columns = new Uint32Array(width);
  const lines = new Uint32Array(height);
  for (let y = 0; y < height; y++) {
    // (the backdrop is shaded down its height: each line is held to its own ends)
    const from = y * width * 4;
    const end = from + (width - 1) * 4;
    for (let x = 0; x < width; x++) {
      const at = from + x * 4;
      let off = 0;
      for (let c = 0; c < 3; c++) off += Math.abs(data[at + c] - (data[from + c] + data[end + c]) / 2);
      if (off < FROM_BACKDROP) continue;
      columns[x]++;
      lines[y]++;
    }
  }
  const ends = (counts, across) => {
    const held = [...counts.keys()].filter((k) => counts[k] > across * LINE_SHARE);
    return held.length ? [held[0], held.at(-1) + 1] : [0, counts.length];
  };
  const [left, right] = ends(columns, height);
  const [top, bottom] = ends(lines, width);
  return [left, top, right - left, bottom - top];
}

/** The backdrop's colour from a column of its pixels: each channel's middle value (a leaf adrift over the column's one
 *  pixel read before framed the Elder Thornheart's cell in its green). */
function backdropOf(column) {
  const middle = (channel) => {
    const values = column.filter((_, k) => k % 4 === channel).sort();
    return values[values.length >> 1];
  };
  return `rgb(${middle(0)}, ${middle(1)}, ${middle(2)})`;
}

/** The picture `file` as a cell, its figure whole and filling it, or its middle. */
async function cell(file, whole) {
  const image = await loadImage(file);
  const { width, height } = image;
  const read = createCanvas(width, height).getContext('2d');
  read.drawImage(image, 0, 0);
  const box = whole ? figureBox(read.getImageData(0, 0, width, height).data, width, height) : [0, 0, width, height];
  const scale = whole
    ? Math.min(CELL.height * FILLED / box[3], CELL.width * FILLED / box[2])
    : Math.max(CELL.height / height, CELL.width / width);
  const canvas = createCanvas(CELL.width, CELL.height);
  const context = canvas.getContext('2d');
  context.fillStyle = backdropOf(read.getImageData(2, 0, 1, height).data);
  context.fillRect(0, 0, CELL.width, CELL.height);
  const middle = [box[0] + box[2] / 2, box[1] + box[3] / 2];
  context.drawImage(image, CELL.width / 2 - middle[0] * scale, CELL.height / 2 - middle[1] * scale,
    width * scale, height * scale);
  return canvas.toBuffer('image/jpeg', QUALITY);
}

/**
 * The cells of `foes` written into `folder`, and `table.md`, whose links `gh pr edit --attach` turns into uploads.
 * @param {string[]} foes
 * @param {{ before: string, after: string, references: string, folder: string }} from the pictures' folders: the
 *   studio's own names in the first two (`<foe>-studio-<view>.png`), `<foe>/<view>.png` in the references'
 * @returns {Promise<string[]>} the cells' files
 */
export async function writeTable(foes, { before, after, references, folder }) {
  mkdirSync(folder, { recursive: true });
  const files = [];
  const lines = ['| Foe | View | Before (main) | After | Reference |', '| --- | --- | --- | --- | --- |'];
  for (const foe of foes) {
    for (const { view, whole } of ROWS) {
      const cells = {
        before: join(before, `${foe}-studio-${view}.png`),
        after: join(after, `${foe}-studio-${view}.png`),
        reference: join(references, foe, `${view}.png`),
      };
      const linked = await Promise.all(Object.entries(cells).map(async ([side, picture]) => {
        if (!existsSync(picture)) return '(none)';
        const name = `${foe}-${view}-${side}.jpg`;
        writeFileSync(join(folder, name), await cell(picture, whole));
        files.push(join(folder, name));
        return `![${foe} ${view}, ${side}](./${name})`;
      }));
      lines.push(`| ${foe} | ${view} | ${linked.join(' | ')} |`);
    }
  }
  writeFileSync(join(folder, 'table.md'), `${lines.join('\n')}\n`);
  return files;
}
