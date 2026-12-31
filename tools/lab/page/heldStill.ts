// A view held still, frame after frame at one moment, and what of it flickers: how many pixels, by how much, and on
// which pieces, as the engine says what shows at each (`seen.ts`), with a close-up of it. Two of its frames may be a
// level or two apart (the GPU's own rounding: `WRITING.md`'s Repeatability), and a few pixels a little more: cards of
// hair cross one another within a mesh, and the engine's pool draws its clusters in another order every frame. More is
// a fault, and named, or the next one to meet it starts by looking for it (`herolooks --brims`: his beard's edge).
import type { Lab, Tile } from './lab';
import { pixelsApart, type Apart } from './changedPixels';
import { pieceName } from './heroApart';
import { canvasOf } from './pixels';
import { seenNow } from './seen';

/** how many frames it's held still for, and how far a channel may be off from the first (of 255) */
export const STILL_FRAMES = 12;
/** Quality levels sampled repeatedly at a fixed instant. */
export const STILL_LEVELS = 2;
/** What nobody sees of a view held still: so few pixels off by more than that, none of them by more than so many
 *  levels (of 255). His hair's crossing cards read 1 to 8 pixels, by 3 or 4 levels, on two GPUs, and his beard's edge
 *  66 to 100, by up to 30: the close-ups of both are in the pull request that set these */
const FAINT_MOST = 40;
const SEEN_LEVELS = 8;
/** how many pieces a line names */
const NAMED = 4;
/** a close-up: how far past the pixels it shows, the least it's across, both of the picture's, and drawn how wide */
const CLOSE_ROUND = 16;
const CLOSE_LEAST = 96;
const CLOSE_WIDE = 480;

/** Whether `apart` is more than a view held still may be from frame to frame. */
export const isSeen = (apart: Apart): boolean => apart.at.length > FAINT_MOST || apart.most > SEEN_LEVELS;

/** A view held still: the furthest its frames were from the first, and that frame. */
export interface Still {
  apart: Apart;
  furthest: ImageData;
}

/** The furthest from `before` that `STILL_FRAMES` frames of it are, nothing changed, the browser let go between. */
export async function heldStill(before: ImageData, capture: () => Promise<ImageData>): Promise<Still> {
  const still: Still = { apart: { at: [], most: 0 }, furthest: before };
  for (let frame = 0; frame < STILL_FRAMES; frame++) {
    await window.__labClock.realFrame();
    const now = await capture();
    const apart = pixelsApart(before, now, STILL_LEVELS);
    const further = apart.at.length > still.apart.at.length || (isSeen(apart) && !isSeen(still.apart));
    if (further) Object.assign(still, { apart, furthest: now });
  }
  return still;
}

/** `image` as a sheet's tile, or the square of it `across` wide from (`left`, `top`), larger pixel for pixel. */
function tileFrom(image: ImageData, view: string, left: number, top: number, across: number): Tile {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CLOSE_WIDE;
  const pen = canvas.getContext('2d')!;
  pen.imageSmoothingEnabled = false;
  pen.drawImage(canvasOf(image), left, top, across, across, 0, 0, CLOSE_WIDE, CLOSE_WIDE);
  return { view, png: canvas.toDataURL('image/png'), width: CLOSE_WIDE, height: CLOSE_WIDE };
}

/** Where `still` flickers, close up: the first frame, the furthest from it, and the pixels apart marked in pink. */
export function stillClose(before: ImageData, { apart, furthest }: Still): Tile[] {
  if (!apart.at.length) return [];
  const columns = apart.at.map((pixel) => pixel % before.width);
  const rows = apart.at.map((pixel) => Math.floor(pixel / before.width));
  const [left, right, top, bottom] = [Math.min(...columns), Math.max(...columns), Math.min(...rows), Math.max(...rows)];
  const across = Math.max(CLOSE_LEAST, right - left + CLOSE_ROUND * 2, bottom - top + CLOSE_ROUND * 2);
  const from = [(left + right - across) / 2, (top + bottom - across) / 2].map(place =>
    Math.max(0, Math.round(place))
  );
  const marked = new ImageData(new Uint8ClampedArray(before.data), before.width, before.height);
  for (const pixel of apart.at) marked.data.set([255, 0, 255, 255], pixel * 4);
  const said = `${apart.at.length} pixels, by up to ${apart.most} levels`;
  return [tileFrom(before, 'held still: first', from[0], from[1], across),
    tileFrom(furthest, 'held still: furthest from it', from[0], from[1], across),
    tileFrom(marked, said, from[0], from[1], across)];
}

/** The box `apart`'s pixels lie in, in a picture `width` wide. */
function boxSaid(apart: Apart, width: number): string {
  const columns = apart.at.map((pixel) => pixel % width);
  const rows = apart.at.map((pixel) => Math.floor(pixel / width));
  const span = (places: number[]): string => `${Math.min(...places)} to ${Math.max(...places)}`;
  return `${span(columns)} across, ${span(rows)} down`;
}

/** `apart` as a line says it: its pixels, by how much, where, and what shows there. `capture` draws `before`'s view,
 *  the middle of the canvas at its whole height (`studioPicture`). */
export async function changeSaid(lab: Lab, apart: Apart, before: ImageData, capture: () => unknown): Promise<string> {
  const count = `${apart.at.length} pixels, by up to ${apart.most} levels`;
  if (!apart.at.length) return count;
  const seen = await seenNow(lab, 'all', capture);
  const scale = seen.height / before.height;
  const left = (seen.width / scale - before.width) / 2;
  const by = new Map<string, number>();
  for (const pixel of apart.at) {
    const across = Math.floor((left + (pixel % before.width) + 0.5) * scale);
    const down = Math.floor((Math.floor(pixel / before.width) + 0.5) * scale);
    const mesh = seen.pixel(across, down)?.mesh;
    const name = mesh ? pieceName(lab, mesh) : 'nothing named';
    by.set(name, (by.get(name) ?? 0) + 1);
  }
  const named = [...by].sort((one, other) => other[1] - one[1]).slice(0, NAMED);
  return `${count} (${boxSaid(apart, before.width)}: ${named.map(([name, pixels]) => `${name} ${pixels}`).join(', ')})`;
}
