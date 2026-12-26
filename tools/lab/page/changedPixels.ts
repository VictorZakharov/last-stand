// tools/lab changedPixels: how many pixels of two pictures of one box differ past a frame's grain (`quest`'s card,
// read with it shown against without it). Pure, so its test runs in Node.

/** how far apart a pixel's channels must be (summed, of 255 each) to count as changed: past a frame's grain */
export const CHANGED_BY = 48;

/** A picture's channels, four a pixel (an `ImageData`'s `data`, or any array of them). */
export interface Pixels { data: ArrayLike<number> }

/** What of a picture is another in the next one of it. */
export interface Apart {
  /** the pixels with a channel off by more than was asked, each by its number (its row's first, from the top left) */
  at: number[];
  /** the most any channel is off by (of 255) */
  most: number;
}

/** The pixels of two pictures of one box with a channel off by over `levels` (of 255). */
export function pixelsApart(one: Pixels, other: Pixels, levels: number): Apart {
  const apart: Apart = { at: [], most: 0 };
  for (let pixel = 0; pixel < one.data.length / 4; pixel++) {
    let off = 0;
    for (let channel = 0; channel < 3; channel++) {
      off = Math.max(off, Math.abs(one.data[pixel * 4 + channel] - other.data[pixel * 4 + channel]));
    }
    if (off > levels) apart.at.push(pixel);
    apart.most = Math.max(apart.most, off);
  }
  return apart;
}

/** The pixels of two pictures of one box that differ past a frame's grain. */
export function changedPixels(one: Pixels, other: Pixels): number {
  let count = 0;
  for (let at = 0; at < one.data.length; at += 4) {
    const apart = Math.abs(one.data[at] - other.data[at]) + Math.abs(one.data[at + 1] - other.data[at + 1])
      + Math.abs(one.data[at + 2] - other.data[at + 2]);
    if (apart > CHANGED_BY) count++;
  }
  return count;
}
