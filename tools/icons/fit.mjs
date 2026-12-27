// How an icon fits the round touch buttons (`border-radius: 50%`, the circle inscribed in the square): the share of
// its light the circle cuts off, the radius inside which nearly all of it lies, and how near its content comes to the
// square's edges. An icon is painted on black, so its light is each pixel's brightest channel over the black.
// (Ported from fit.py, which summed its light in 32-bit floats: the running sum here is rounded to them too.)

/** @typedef {import('./resample.mjs').Pixels} Pixels */

/** a pixel is the icon's light when its brightest channel is over this (the black background's noise isn't) */
export const LIGHT = 24;
/** a pixel counts as content, for its margin to the edges, when brighter than this (a glow's faint fringe doesn't) */
export const CONTENT = 60;
/** the share of an icon's light that must lie within `REACH` of the middle (in half the side: 1 is the circle) */
export const WITHIN = 0.995;
/** Maximum radius of the light in units of half the icon width. */
export const REACH = 1.0;
/** the least margin from the content to the square's edges, as a share of its side */
export const MARGIN = 0.04;
/** a pixel's index fits in this many bits, under its distance's key in one sortable number */
const INDEX_BITS = 2 ** 22;

/**
 * An icon's fit in the round button: the share of its light outside the circle (`cut`), the radius in half the
 * square's side inside which `WITHIN` of it lies (`reach`), and its content's nearest approach to the square's edges
 * as a share of its side (`margin`).
 * @typedef {{ cut: number, reach: number, margin: number }} Fit
 */

/** A share as a percentage with `digits` decimals, as Python's `:.N%` writes it. */
function percent(share, digits) {
  return `${(share * 100).toFixed(digits)}%`;
}

/**
 * What keeps an icon from fitting: a line for each limit it's past.
 * @param {Fit} fit
 * @returns {string[]}
 */
export function problems(fit) {
  const found = [];
  if (fit.reach > REACH + 0.005) {
    const reach = fit.reach.toFixed(2);
    found.push(`${percent(WITHIN, 1)} of its light reaches ${reach} of the radius, past ${REACH.toFixed(2)}`);
  }
  if (fit.margin < MARGIN - 0.002) {
    found.push(`its content comes within ${percent(fit.margin, 1)} of the edges, under ${percent(MARGIN, 0)}`);
  }
  return found;
}

/**
 * The fit as a line.
 * @param {Fit} fit
 */
export function fitLine(fit) {
  const cut = percent(fit.cut, 2).padStart(6);
  const reach = fit.reach.toFixed(2).padStart(4);
  const margin = percent(fit.margin, 1).padStart(5);
  return `cut ${cut}   ${percent(WITHIN, 1)} within ${reach}   margin ${margin}`;
}

/**
 * Each pixel's light: its brightest channel, none where it's the background's black.
 * @param {Pixels} image (RGB)
 * @returns {Uint8Array}
 */
export function lightOf(image) {
  const light = new Uint8Array(image.width * image.height);
  for (let pixel = 0; pixel < light.length; pixel++) {
    const at = pixel * image.channels;
    const brightest = Math.max(image.data[at], image.data[at + 1], image.data[at + 2]);
    light[pixel] = brightest > LIGHT ? brightest : 0;
  }
  return light;
}

/**
 * The content's nearest approach to the square's edges, as a share of its side (half the side with none).
 * @param {Uint8Array} light @param {number} side
 */
export function marginOf(light, side) {
  let nearest = Infinity;
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      if (light[row * side + column] > CONTENT) {
        nearest = Math.min(nearest, column, row, side - 1 - column, side - 1 - row);
      }
    }
  }
  return nearest === Infinity ? 0.5 : nearest / side;
}

/**
 * The lit pixels in order of their distance from the middle, nearest first: each one's squared distance in half
 * pixels and its index packed into one number, so a typed array sorts them.
 * @param {Uint8Array} light @param {number} side
 * @returns {Float64Array}
 */
function byDistance(light, side) {
  const lit = [];
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      const index = row * side + column;
      if (light[index] > 0) {
        const across = 2 * column - (side - 1);
        const down = 2 * row - (side - 1);
        lit.push((across * across + down * down) * INDEX_BITS + index);
      }
    }
  }
  return Float64Array.from(lit).sort();
}

/**
 * A pixel's distance from the square's middle, in half its side.
 * @param {number} index @param {number} side
 */
function distanceOf(index, side) {
  const middle = (side - 1) / 2;
  const column = index % side;
  const row = (index - column) / side;
  return Math.hypot(column - middle, row - middle) / (side / 2);
}

/**
 * The icon's fit in the round button (a square picture).
 * @param {Pixels} image (RGB)
 * @returns {Fit}
 */
export function measure(image) {
  const side = image.width;
  const light = lightOf(image);
  let exact = 0;
  for (const value of light) {
    exact += value;
  }
  if (exact === 0) {
    return { cut: 0, reach: 0, margin: 0.5 };
  }
  const total = Math.fround(exact);
  const order = byDistance(light, side);
  let gathered = 0;
  let reach = 0;
  let reached = false;
  let outside = 0;
  for (const packed of order) {
    const index = packed % INDEX_BITS;
    const distance = distanceOf(index, side);
    if (distance > 1) {
      outside += light[index];
    }
    if (!reached) {
      gathered = Math.fround(gathered + light[index]);
      if (Math.fround(gathered / total) >= WITHIN) {
        reach = distance;
        reached = true;
      }
    }
  }
  return { cut: outside / exact, reach, margin: marginOf(light, side) };
}
