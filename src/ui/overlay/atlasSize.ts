// The label texture grows to fit its shelves. A small-screen overflow must not multiply every later DPI change.
const STEP = 512;
export const MIN_SIDE = 2048;
export const MAX_SIDE = 8192;
const rounded = (pixels: number) => Math.ceil(pixels / STEP) * STEP;

/** One failed shelf needs its own height plus a gutter. Keep the largest request until the next repack. */
export function growForShelf(side: number, nextY: number, height: number, gutter: number): number {
  return Math.min(MAX_SIDE, Math.max(side + STEP, rounded(nextY + height + gutter)));
}

/** Reserve the measured shelf floor separately from the temporary area of retained labels. */
export function sideForLabels(ratio: number, floor: number, area = 0): number {
  return Math.min(MAX_SIDE, Math.max(MIN_SIDE, rounded(1536 * ratio), floor, rounded(Math.sqrt(area))));
}
