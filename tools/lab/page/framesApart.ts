// Two frames held to each other pixel by pixel: how many are apart, where and by how much, and that part of both
// pictured side by side (`lab guidewalk`'s still page: `guideOver.ts`, `guideRepack.ts`). A count alone left what
// differed to be guessed: 0.7% of a frame was the eye adapting a step behind the guide, never the guide.
import { tileOf } from './decorShots';
import type { Pictured } from './lab';
import type { Area } from './pixels';

/** a pixel differs where a channel is more than this many levels of 255 apart */
const LEVELS = 3;

/** Two frames' pixels apart by more than `LEVELS`: how many, the box round them and the most any is. */
export interface Apart { count: number; where: Area | null; most: number }

/** Where `after`'s pixels are apart from `before`'s. */
export function pixelsApart(before: ImageData, after: ImageData): Apart {
  let count = 0;
  let most = 0;
  let left = before.width;
  let top = before.height;
  let right = -1;
  let bottom = -1;
  for (let i = 0; i < before.data.length; i += 4) {
    const red = Math.abs(before.data[i] - after.data[i]);
    const green = Math.abs(before.data[i + 1] - after.data[i + 1]);
    const blue = Math.abs(before.data[i + 2] - after.data[i + 2]);
    const levels = Math.max(red, green, blue);
    if (levels <= LEVELS) continue;
    const x = (i / 4) % before.width;
    const y = Math.floor(i / 4 / before.width);
    count++;
    most = Math.max(most, levels);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { count, most, where: count ? { left, top, width: right - left + 1, height: bottom - top + 1 } : null };
}

/** `part` of `frame` as an image of its own. */
function partOf(frame: ImageData, part: Area): ImageData {
  const image = new ImageData(part.width, part.height);
  for (let row = 0; row < part.height; row++) {
    const from = ((part.top + row) * frame.width + part.left) * 4;
    image.data.set(frame.data.subarray(from, from + part.width * 4), row * part.width * 4);
  }
  return image;
}

/** The part `where` of two frames, side by side, each under its name. */
export function bothShown(label: string, one: [string, ImageData], other: [string, ImageData], where: Area): Pictured {
  const tiles = [one, other].map(([view, frame]) => tileOf(partOf(frame, where), view));
  return { label, tiles, notes: [] };
}

/** Where two frames are apart and by how much, as a line says it ('': nowhere). */
export function whereApart({ where, most }: Pick<Apart, 'where' | 'most'>): string {
  if (!where) return '';
  return `, within ${where.width}x${where.height} at ${where.left}, ${where.top}, by ${most} levels at most`;
}
